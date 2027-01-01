"""Browser journeys for Bitboard (/bitboard/): the figure, the map and the five converters, worked as
a reader would work them. The sums are already checked in tests/bitboard/run.mjs. Run one part with:
python bitboard.py figure
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("BITBOARD_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 900}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, where: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, reduced_motion="reduce", timezone_id="Europe/London", permissions=["clipboard-read", "clipboard-write"], **kept)
    page = context.new_page()
    page.set_default_timeout(15000)
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.goto(f"{BASE}/bitboard/{where}", wait_until="load")
    expect(page.locator(".cut-ready")).to_be_attached(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    host = BASE.split("/")[2]
    outside = [url for url in page.asked if url.startswith("http") and url.split("/")[2] != host]
    assert not outside, (what, "asked somebody else", outside)
    page.context.close()


def answer(page: Page, where: str, name: str):
    return page.locator(f"#{where} > div", has=page.locator("dt", has_text=re.compile(f"^{re.escape(name)}$"))).locator("button")


def in_view(page: Page, name: str) -> None:
    page.wait_for_timeout(250)
    top = page.evaluate("(id) => document.getElementById(id).getBoundingClientRect().top", name)
    assert 60 <= top < 400, f"#{name} lands at {top}"


def check_figure(browser: Browser) -> None:
    """The box, the cut and the answers all move the same address."""
    page = open_page(browser)
    said, crux, verdict = page.locator("#said"), page.locator("#crux"), page.locator("#verdict")
    expect(said).to_have_text("is in a block of 65,536 that Hetzner announces.")
    expect(verdict).to_contain_text("because 24 bits beat the 16 of Hetzner's /16")
    assert not [url for url in page.asked if "map.bin" in url], "the map waits until it is near"
    assert len([url for url in page.asked if "/routes/" in url]) == 1, "only the routes that begin with 162"
    page.focus("#cut")
    for key, words in (("ArrowRight", "longer than /24"), ("Home", "would change nothing here")):
        page.keyboard.press(key)
        expect(verdict).to_contain_text(words)
    expect(page.locator("#typed")).to_have_value("162.55.80.10/0")
    page.fill("#typed", "8.8.8.8")
    expect(crux).to_have_text("Nobody can be more exact than that.")
    expect(page.locator("#bars li b")).to_have_text(["Level 3 Communications", "Level 3 Communications", "Google"])
    expect(page).to_have_url(re.compile(r"#subnet=8\.8\.8\.8$"))
    page.fill("#typed", "10.0.0.300/8")
    expect(page.locator("#board")).to_have_class(re.compile("is-stale"))
    page.keyboard.press("Enter")
    expect(said).to_contain_text("cannot be read")
    page.fill("#typed", "<img src=x onerror=alert(1)>")
    page.keyboard.press("Enter")
    assert page.locator("#said img").count() == 0, "what is typed stays text"

    # Pressing an answer copies it.
    page.fill("#typed", "192.168.10.77/26")
    expect(page.locator("#board")).not_to_have_class(re.compile("is-stale"))
    expect(answer(page, "sums", "For machines")).to_have_text("192.168.10.65 to 192.168.10.126")
    answer(page, "sums", "Mask").click()
    expect(page.locator("#copied")).to_have_text("Copied the mask.")
    assert page.evaluate("navigator.clipboard.readText()") == "255.255.255.192"

    page.fill("#typed", "2a01:4f8:12::9/56")
    expect(crux).to_contain_text("/48")
    expect(answer(page, "sums", "Networks of /64")).to_have_text("256")
    assert page.get_attribute("#cut", "max") == "128"
    finish(page, "the figure")


def check_cutting(browser: Browser) -> None:
    """Two addresses, a range, and a network in pieces, from the text and by their older addresses."""
    page = open_page(browser)
    page.locator('.cut-text [data-ask="10.20.0.0/24 for 50, 20, 10, 2"]').click()
    expect(page.locator("#crux")).to_have_text("140 of its 256 addresses are left over.")
    expect(page.locator(".cut-pieces li")).to_have_count(7)
    expect(page.locator("#board")).to_be_hidden()
    in_view(page, "subnet")
    page.get_by_role("button", name="Copy the list of blocks").click()
    expect(page.locator("#copied")).to_contain_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()").splitlines()[0] == "10.20.0.0/26"
    page.locator('[data-ask="192.168.10.77/24, 192.168.10.200"]').click()
    expect(page.locator("#verdict")).to_contain_text("same network")
    page.locator('[data-ask="192.168.10.77/26, 192.168.10.200"]').click()
    expect(page.locator("#verdict")).to_contain_text("two networks")
    finish(page, "cutting, from the text")
    for where, words in (("#same=10.0.0.5/24,10.0.1.9", "have the same first 23 bits."), ("#split=10.9.0.0/24:25,26,26", "makes 3 networks."), ("#range", "is 16 addresses."), ("#subnet=10.20.0.0/24+into+4", "makes 4 networks.")):
        page = open_page(browser, where)
        expect(page.locator("#said")).to_have_text(words)
        in_view(page, "subnet")
        finish(page, where)


def check_map(browser: Browser) -> None:
    """Pointing at the map names a block, pressing looks it up, and it follows the theme."""
    page = open_page(browser)
    page.locator("#map").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#map').getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255")
    shot = "document.querySelector('#map').toDataURL()"
    dark = page.evaluate(shot)
    page.evaluate("document.body.classList.toggle('light-mode')")
    page.wait_for_timeout(200)
    assert page.evaluate(shot) != dark, "each theme has a map of its own colour"
    box = page.locator("#map").bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.4)
    expect(page.locator("#point")).to_contain_text(re.compile(r"^\d+\.\d+\.0\.0/16\."))
    block = page.locator("#point").inner_text().split(".0.0/16")[0]
    page.mouse.down()
    page.mouse.up()
    expect(page.locator("#typed")).to_have_value(f"{block}.0.1")
    finish(page, "the map")


def check_numbers(browser: Browser) -> None:
    """One number four ways: turning a bit over moves all of them, and a digit lights its own bits."""
    page = open_page(browser, "#number=443")
    in_view(page, "number")
    expect(page.locator("#number-quads .cut-digit")).to_have_text(["0", "1", "B", "B"])
    expect(page.locator("#number-trios .cut-trio b")).to_have_text(["0", "0", "0", "6", "7", "3"])
    page.get_by_role("button", name="Bit 2, worth 4").click()
    expect(page.locator("#number-typed")).to_have_value("447")
    expect(page.locator("#number-sum strong")).to_have_text("447")
    expect(page.locator("#number-key")).to_have_text("This bit is on, so its 4 is part of the total.")
    last = page.locator("#number-quads .cut-digit").last
    last.click()
    expect(last).to_have_attribute("aria-pressed", "true")
    page.mouse.move(5, 5)
    expect(page.locator("#number-quads .cut-cell.is-lit")).to_have_count(4)
    expect(page.locator("#number-key")).to_have_text("F is 1111: 8 + 4 + 2 + 1 = 15.")
    page.select_option("#number-base", "hex")
    expect(page.locator("#number-typed")).to_have_value("0x447")
    page.fill("#number-typed", "0xC0A80A4D")
    expect(answer(page, "number-sums", "As an IPv4 address")).to_have_text("192.168.10.77")
    page.select_option("#number-width", "8")
    expect(page.locator("#number-said")).to_contain_text("does not fit in 8 bits")
    page.fill("#number-typed", "-1")
    expect(page.locator("#number-said")).to_contain_text("It is kept as 255")
    page.fill("#number-typed", "zz")
    expect(page.locator("#number ~ .cut-tool").first).to_have_class(re.compile("is-stuck"))
    page.fill("#number-typed", "65535")
    page.locator("#number-quads .cut-cell").first.focus()
    page.keyboard.press("End")
    page.keyboard.press("Space")
    expect(page.locator("#number-typed")).to_have_value("0x65534")
    assert page.wait_for_timeout(400) or page.url.endswith("#number=0x65534"), page.url
    finish(page, "numbers")


def check_text(browser: Browser) -> None:
    """Three spellings, the other forms, and nothing of it in the address."""
    page = open_page(browser, "#text")
    in_view(page, "text")
    expect(page.locator(".cut-spelling")).to_have_text(["cGFzc3dvcm", "Bhc3N3b3Jk", "wYXNzd29yZ"])
    page.fill("#text-typed", "dwBoAG8AYQBtAGkA")
    page.get_by_role("button", name="Read it as Base64").click()
    expect(answer(page, "text-sums", "Text")).to_have_text("whoami")
    expect(page.locator("#text-said")).to_contain_text("UTF-16")
    page.select_option("#text-form", "text")
    page.fill("#text-typed", "http://evil.example.com/a")
    expect(answer(page, "text-sums", "Safe to share")).to_have_text("hxxp://evil[.]example[.]com/a")
    page.fill("#text-typed", "<b>é</b>")
    expect(answer(page, "text-sums", "Base64")).to_have_text("PGI+w6k8L2I+")
    page.wait_for_timeout(400)
    assert "evil" not in page.url and not [url for url in page.asked if "evil" in url or "whoami" in url], "the text stays here"
    page.fill("#text-typed", "")
    expect(answer(page, "text-sums", "Base64")).to_have_text("Nothing yet")
    finish(page, "text")


def check_rest(browser: Browser) -> None:
    """Sizes, dates and permissions."""
    page = open_page(browser, "#size=1TB@100Mbit/s")
    in_view(page, "size")
    expect(page.locator("#size-said")).to_contain_text("takes 22 hours")
    expect(page.locator("#size-windows")).to_contain_text("931.3 GiB")
    page.fill("#size-typed", "1.44 MB")
    expect(answer(page, "size-sums", "Bytes")).to_have_text("1,440,000")
    page.fill("#size-typed", "lots")
    expect(page.locator("#size-said")).to_contain_text("unit")

    page.locator('[data-ask="757382400"]').click()
    expect(page.locator("#time-said")).to_contain_text("1 January 2025")
    page.get_by_role("button", name="Unix seconds", exact=True).click()
    expect(page.locator("#time-said")).to_contain_text("Saturday, 1 January 1994 at 00:00:00 UTC, if it is Unix seconds.")
    page.fill("#time-typed", "2026-07-01 12:00")
    expect(page.locator("#time-said")).to_contain_text("13:00:00")
    expect(page.locator("#time-clocks li").first.locator("button")).to_have_text("1782907200")
    page.click("#time-now")
    expect(answer(page, "time-sums", "From now")).to_have_text(re.compile("Right now|ago"))

    page.locator('[data-ask="077"]').click()
    expect(page.locator("#mode-said")).to_contain_text("The owner can do nothing with it.")
    page.get_by_role("button", name="Owner: read").click()
    expect(page.locator("#mode-typed")).to_have_value("477")
    expect(answer(page, "mode-sums", "As ls shows it")).to_have_text("-r--rwxrwx")
    page.fill("#mode-typed", "drwxrwxrwt")
    expect(page.locator("#mode-kind")).to_have_value("folder")
    expect(answer(page, "mode-sums", "Digits")).to_have_text("1777")
    expect(page.locator("[data-digit]")).to_have_text(["1", "7", "7", "7"])
    finish(page, "sizes, dates and permissions")


def check_look(browser: Browser) -> None:
    """It fits every width, in both themes, and every control can be pressed with a thumb."""
    for width in (320, 390, 768, 1024, 1366, 1920):
        scheme = "dark" if width % 4 else "light"
        for where in ("", "#subnet=10.20.0.0/24+for+50,+20,+10,+2", "#subnet=2a01:4f8:12::9/56"):
            page = open_page(browser, where, {"width": width, "height": 800}, color_scheme=scheme)
            page.fill("#number-typed", "18446744073709551615")
            page.fill("#text-typed", "A much longer line of text, to see what becomes of it in the boxes underneath the drawing")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{width}px {where} scrolls sideways"
            small = page.evaluate("""[...document.querySelectorAll('main button, main input, main select, main textarea')]
                .filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.height < 24 || box.width < 24); })
                .map((one) => one.id || one.textContent)""")
            assert not small, (width, where, small)
            over = page.evaluate("""[...document.querySelectorAll('.cut-tool *, .cut-live *')].filter((one) => { const box = one.getBoundingClientRect(); return box.width && box.right > innerWidth + 1 && !one.closest('.visually-hidden') && getComputedStyle(one).position !== 'absolute'; }).map((one) => one.className || one.tagName)""")
            assert not over, (width, where, over[:6])
            finish(page, f"{width}px {where}")


def check_without_script(browser: Browser) -> None:
    """The text, two charts and the first sentence are there without JavaScript."""
    context = browser.new_context(viewport=PHONE, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/bitboard/", wait_until="load")
    expect(page.locator("#said")).to_have_text("is in a block of 65,536 that Hetzner announces.")
    expect(page.locator("noscript p").first).to_be_visible()
    expect(page.locator("#number")).to_be_visible()
    context.close()


CHECKS = {"figure": check_figure, "cutting": check_cutting, "map": check_map, "numbers": check_numbers, "text": check_text, "rest": check_rest, "look": check_look, "without": check_without_script}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"bitboard: {name} passed")
        browser.close()
