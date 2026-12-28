"""Browser journeys for Certificates (/certificates/): the four views, with every
certificate already checked in tests/certificates/run.mjs. Run one part with:
python certificates.py read
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("CERTIFICATES_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, path: str = "/certificates/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, permissions=["clipboard-read", "clipboard-write"], **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.ct-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.ct-view:visible [data-part="{name}"]')


def patterns(page: Page) -> list:
    """Each certificate, from the root down: the pattern it was signed with, and its own."""
    return page.evaluate("() => [...document.querySelectorAll('.ct-chain .ct-card')].map((card) => [...card.querySelectorAll('.ct-pattern')].map((svg) => svg.classList.contains('is-unknown') ? '?' : svg.innerHTML))")


def check_check(browser: Browser) -> None:
    """A chain is checked as a browser checks one, and the picture agrees with the verdict."""
    page = open_page(browser)
    expect(part(page, "title")).to_have_text("The page opens")
    expect(part(page, "steps").locator(".is-yes")).to_have_count(8)
    chain = patterns(page)
    assert len(chain) == 4 and chain[0][0] == chain[1][0] and chain[1][1] == chain[2][0] and chain[2][1] == chain[3][0], chain
    assert len({chain[0][0], chain[1][1], chain[2][1]}) == 3, "every key has its own pattern"
    # The line between two cards joins the two patterns that belong together.
    gaps = page.evaluate("""() => [...document.querySelectorAll('.ct-chain .is-joined')].map((card) => { const line = getComputedStyle(card, '::before'), box = card.getBoundingClientRect(); const mine = card.querySelector('.ct-pattern').getBoundingClientRect(); const middle = box.right - 1 - parseFloat(line.right) - parseFloat(line.width) / 2; return Math.abs(middle - (mine.left + mine.width / 2)); })""")
    assert len(gaps) == 3 and max(gaps) < 2, gaps
    # Another address, and the wrong clock, each fail for their own reason.
    part(page, "address").fill("mail.example.com")
    expect(part(page, "code")).to_have_text("NET::ERR_CERT_COMMON_NAME_INVALID")
    expect(part(page, "steps").locator("[aria-expanded=true]")).to_contain_text("It is for this address")
    part(page, "address").fill("https://example.com/some/page")
    expect(part(page, "title")).to_have_text("The page opens")
    part(page, "address").fill("not an address")
    expect(part(page, "note")).to_contain_text("Type a web address")
    part(page, "address").fill("www.example.com")
    part(page, "days").fill("90")
    expect(part(page, "code")).to_have_text("NET::ERR_CERT_DATE_INVALID")
    page.get_by_role("button", name="Put it right").click()
    expect(part(page, "title")).to_have_text("The page opens")
    part(page, "days").fill("-45")
    expect(part(page, "words")).to_contain_text("A wrong clock is far more common")
    # Every case, one after another, with what went wrong opened for you.
    wanted = {"wild": None, "late": "It is in date", "name": "It is for this address", "letter": "Each one is signed by the next", "selfmade": "It ends at one you already have", "unknown": "It ends at one you already have", "gap": "Each one is signed by the next", "byOther": "Each signer is allowed to sign", "copied": "The server has the private key", "withdrawn": "It has not been withdrawn", "unlogged": "It is in the public logs", "company": None}
    for case, failed in wanted.items():
        page.get_by_role("button", name="Try the next").click()
        expect(part(page, "case")).to_have_value(case)
        expect(page).to_have_url(re.compile(f"#check-{case}$"))
        expect(part(page, "verdict")).to_have_class(re.compile("is-bad" if failed else "is-good"))
        if failed:
            expect(part(page, "steps").locator(".is-no [aria-expanded=true]")).to_contain_text(failed)
        unknown = sum(card.count("?") for card in patterns(page))
        assert unknown == (1 if case in ("letter", "gap", "copied") else 0), (case, unknown)
    page.get_by_role("button", name="Try the next").click()
    expect(part(page, "case")).to_have_value("well")
    # Any of them can be opened and read.
    page.get_by_role("button", name="Read Example Issuing CA, byte by byte").click()
    expect(page.locator('[data-view="read"]')).to_be_visible()
    expect(part(page, "answers")).to_contain_text("Example Issuing CA")
    page.go_back()
    expect(page.locator('[data-view="check"]')).to_be_visible()
    finish(page, "check")

    page = open_page(browser, "/certificates/#check-gap")
    expect(part(page, "title")).to_have_text("The browser stops")
    assert page.locator(".ct-device.is-apart").count() == 1
    finish(page, "a case by its address")


def check_sign(browser: Browser) -> None:
    """The signature opens to the hash, and any change shows."""
    page = open_page(browser, "/certificates/#sign")
    path = lambda name: part(page, name).locator("path").first.get_attribute("d")
    expect(part(page, "title")).to_have_text("It is yours, and nobody has changed it")
    assert path("hash") == path("opened") == path("arrived")
    page.get_by_role("button", name="Change one letter on the way").click()
    expect(part(page, "title")).to_have_text(re.compile(r"^\d+ of the 256 squares are different$"))
    many = int(part(page, "title").text_content().split()[0])
    assert 80 < many < 176, many
    assert path("hash") == path("opened")
    expect(page.locator("#ct-came")).to_have_value("Pay Sam 110 pounds")
    page.get_by_role("button", name="Put it right").click()
    expect(part(page, "title")).to_have_text("It is yours, and nobody has changed it")
    page.get_by_role("button", name="Sign it with somebody else's key").click()
    expect(part(page, "title")).to_have_text("You did not sign this")
    expect(part(page, "about")).to_have_text("Only noise: not a hash at all")
    page.locator("#ct-text").fill("abc")
    expect(part(page, "answers")).to_contain_text("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    finish(page, "sign")


def check_get(browser: Browser) -> None:
    """Twelve steps, each with the real thing made at it."""
    page = open_page(browser, "/certificates/#get", reduced_motion="reduce")
    expect(part(page, "count")).to_have_text("1 of 12")
    part(page, "next").click()
    part(page, "next").click()
    expect(part(page, "title")).to_have_text("The CA sets a test")
    page.locator(".ct-rung").nth(6).click()
    expect(part(page, "title")).to_have_text("The web site sends its public key")
    page.keyboard.press("ArrowDown")
    expect(page.locator(".ct-rung").nth(7)).to_be_focused()
    page.keyboard.press("End")
    expect(part(page, "next")).to_be_disabled()
    # An arrow runs from the one who speaks to the one who is spoken to.
    ends = page.evaluate("""() => { const party = (name) => { const r = document.querySelector(`[data-party=${name}] svg`).getBoundingClientRect(); return r.left + r.width / 2; }; const line = document.querySelectorAll('.ct-rung')[7].querySelector('i').getBoundingClientRect(); return [Math.abs(line.left - party('ca')), Math.abs(line.right - party('logs'))]; }""")
    assert max(ends) < 2, ends
    page.locator(".ct-rung").nth(6).click()
    page.get_by_role("button", name="Read the request, byte by byte").click()
    expect(page.locator('[data-view="read"]')).to_be_visible()
    expect(part(page, "groups")).to_contain_text("What it asks for")
    finish(page, "get")
    page = open_page(browser, "/certificates/#get")
    page.clock.install()
    part(page, "play").click()
    page.clock.run_for(10500)
    expect(part(page, "count")).to_have_text("3 of 12")
    part(page, "play").click()
    page.clock.run_for(20000)
    expect(part(page, "count")).to_have_text("3 of 12")
    finish(page, "play")


def check_read(browser: Browser) -> None:
    """Every field lights its own bytes, and every byte finds its field."""
    page = open_page(browser, "/certificates/#read")
    lit = lambda: "".join(part(page, "hex").locator(".is-lit").all_text_contents())
    detail = part(page, "detail")
    expect(detail.locator("h3")).to_contain_text("Version")
    assert lit() == "a003020102"
    page.get_by_role("button", name=re.compile("^Subject: CN=www.example.com")).click()
    assert bytes.fromhex(lit()).endswith(b"www.example.com")
    page.get_by_role("button", name=re.compile("^What it allows")).click()
    page.get_by_role("button", name=re.compile("^Names it is for")).click()
    expect(detail).to_contain_text("The list a browser looks in")
    page.keyboard.press("ArrowRight")
    expect(page.get_by_role("button", name=re.compile("^How the owner was checked"))).to_be_focused()
    # A byte that belongs to another part opens it, and stays under the mouse.
    byte = part(page, "hex").locator("i").nth(20)
    byte.scroll_into_view_if_needed()
    page.wait_for_timeout(700)
    before = byte.bounding_box()["y"]
    byte.click()
    expect(detail.locator("h3")).to_contain_text("Serial number")
    assert abs(byte.bounding_box()["y"] - before) < 2, (before, byte.bounding_box())
    # What is copied is a real certificate.
    page.get_by_role("button", name=re.compile("^Copy As text")).click()
    text = page.evaluate("navigator.clipboard.readText()").replace("\r\n", "\n")
    assert text.startswith("-----BEGIN CERTIFICATE-----\nMII") and text.endswith("-----END CERTIFICATE-----\n")
    # At the top of the page the words leave the first fields in sight, however short the window.
    for width, height in ((697, 619), (390, 844), (1366, 768), (1100, 720)):
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(60)
        above, below = part(page, "fields").bounding_box(), (detail if width < 1024 else page.locator(".ct-below")).bounding_box()
        assert below["y"] >= above["y"] + 120, (width, height, above, below)
    page.set_viewport_size(DESKTOP)
    for value, words in (("middle", "This is a CA"), ("root", "It vouches for itself"), ("wild", "It has a star in it"), ("draft", "This is a draft"), ("selfmade", "It runs for 365 days"), ("request", "Nothing stands out")):
        part(page, "which").select_option(value)
        expect(part(page, "notices")).to_contain_text(words)
        expect(page).to_have_url(re.compile(f"#read-{value}$"))
    # Pasted ones are read here, stay out of the address, and say what is wrong.
    page.get_by_role("button", name="Paste your own").click()
    part(page, "text").fill(text)
    expect(part(page, "answers")).to_contain_text("www.example.com and example.com")
    page.wait_for_timeout(400)
    assert page.url.endswith("#read-own")
    part(page, "text").fill(text + text)
    expect(part(page, "several").locator("button")).to_have_count(2)
    expect(part(page, "several")).to_contain_text("Not signed by the next")
    part(page, "text").fill(text[:200])
    expect(part(page, "note")).to_contain_text("The end is missing")
    expect(part(page, "reading")).to_have_class(re.compile("is-stuck"))
    part(page, "text").fill("-----BEGIN PRIVATE KEY-----\nMII=\n-----END PRIVATE KEY-----")
    expect(part(page, "note")).to_contain_text("a private key should never be pasted anywhere")
    finish(page, "read")


def check_sizes(browser: Browser) -> None:
    """Nothing sticks out or is too small to press, from the narrowest phone to a desktop."""
    page = open_page(browser, "/certificates/", PHONE)
    faults = """() => { const out = [], desk = document.querySelector('.ct').getBoundingClientRect(); for (const e of document.querySelectorAll('.ct *')) { if (!e.offsetParent || e.closest('.visually-hidden, thead')) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > desk.right + 1 || r.left < desk.left - 1)) out.push(['outside', e.className || e.tagName]); if (e.matches('button, select, input, a') && (r.width < 24 || r.height < 24)) out.push(['small', e.getAttribute('aria-label') || e.textContent, r.width, r.height]); if (e.matches('button:not(.ct-rung), .ct-tabs a') && e.scrollWidth > e.clientWidth + 1) out.push(['spills', e.textContent]); } return [document.documentElement.scrollWidth - innerWidth, out.slice(0, 5)]; }"""
    for view in ("check-byOther", "check-company", "sign", "get", "read-site", "read-middle"):
        for width in (320, 390, 520, 640, 700, 768, 820, 1023, 1024, 1100, 1366):
            page.set_viewport_size({"width": width, "height": 844})
            page.evaluate("(hash) => { location.hash = hash; }", view)
            page.wait_for_timeout(70)
            over, found = page.evaluate(faults)
            assert over <= 0 and not found, (view, width, over, found)
    finish(page, "sizes")

    # Without scripts the page still says what the files are, and what to watch for.
    context = browser.new_context(java_script_enabled=False, viewport=PHONE)
    page = context.new_page()
    page.goto(f"{BASE}/certificates/", wait_until="load")
    assert page.locator(".ct-table tbody tr").count() == 9 and page.locator("noscript").count() == 1
    context.close()


CHECKS = {"check": check_check, "sign": check_sign, "get": check_get, "read": check_read, "sizes": check_sizes}


def main() -> None:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"Certificates: {name} passed", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
