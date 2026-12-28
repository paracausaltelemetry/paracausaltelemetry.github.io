"""Browser journeys for Bitboard (/bitboard/): every view, with the sums already
checked in tests/bitboard/run.mjs. Run one part with: python bitboard.py subnets
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("BITBOARD_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["subnet", "same", "split", "range", "number", "text", "size", "time", "mode"]


def open_page(browser: Browser, path: str = "/bitboard/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, timezone_id="Europe/London", permissions=["clipboard-read", "clipboard-write"], **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.bb-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def answer(page: Page, name: str):
    return page.locator(".bb-view:visible .bb-answer", has=page.locator(".bb-name", has_text=re.compile(f"^{re.escape(name)}$"))).locator(".bb-value")


def note(page: Page):
    return page.locator('.bb-view:visible [data-part="note"]')


def check_subnets(browser: Browser) -> None:
    """The box, the switches, the slider and the map all move the same network."""
    page = open_page(browser)
    expect(answer(page, "Network")).to_have_text("192.168.10.64/26")
    page.locator("#bb-address").fill("10.4.77.9/21")
    expect(answer(page, "Network")).to_have_text("10.4.72.0/21")
    expect(page).to_have_url(re.compile(r"#subnet=10\.4\.77\.9/21$"))
    # The last bit of the third number is worth 1, so 77 becomes 76.
    page.get_by_role("button", name="The third number, worth 1", exact=True).click()
    expect(page.locator("#bb-address")).to_have_value("10.4.76.9/21")
    slider = page.get_by_role("slider", name="Size")
    slider.focus()
    page.keyboard.press("ArrowRight")
    expect(answer(page, "Network")).to_have_text("10.4.76.0/22")
    expect(slider).to_have_attribute("aria-valuetext", "/22")
    page.get_by_role("button", name="Block after").click()
    expect(answer(page, "Network")).to_have_text("10.4.80.0/22")
    page.locator('[data-part="map"] i').first.click()
    expect(answer(page, "Network")).to_have_text("10.4.0.0/22")
    # The line on the slider meets the line on the board.
    edge = page.locator('[data-part="mask"] .is-edge').bounding_box()["x"]
    track = page.locator('[data-part="mask"]').bounding_box()
    assert abs(edge - (track["x"] + track["width"] * 22 / 32)) < 1.5

    # The switches are one stop for the Tab key, and the arrows move along them.
    first = page.locator('[data-view="subnet"] .bb-cell').first
    first.focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("End")
    expect(page.locator('[data-view="subnet"] .bb-cell').last).to_be_focused()
    page.keyboard.press("Space")
    expect(page.locator("#bb-address")).to_have_value("10.4.0.8/22")

    # A step lights its part of the board, and lets go again.
    step = page.locator('.bb-view:visible .bb-how button').nth(1)
    step.click()
    expect(step).to_have_attribute("aria-pressed", "true")
    page.mouse.move(0, 0)
    page.wait_for_timeout(300)
    dim = "(all) => all.map((c) => getComputedStyle(c).opacity)"
    assert page.locator('[data-view="subnet"] .bb-cell').first.evaluate("(c) => getComputedStyle(c).opacity") == "0.22"
    assert page.locator('[data-view="subnet"] .bb-cell').last.evaluate("(c) => getComputedStyle(c).opacity") == "1"
    step.click()
    page.mouse.move(0, 0)
    page.wait_for_timeout(300)
    assert set(page.locator('[data-view="subnet"] .bb-cell').evaluate_all(dim)) == {"1"}

    # Pressing an answer copies it.
    answer(page, "Mask").click()
    assert page.evaluate("navigator.clipboard.readText()") == "255.255.252.0"
    expect(page.locator("#bb-said")).to_have_text("Copied.")

    # IPv6 uses the same board, a hex digit to a square.
    page.get_by_role("button", name="An IPv6 address").click()
    expect(answer(page, "Network")).to_have_text("2001:db8:12::/56")
    assert page.locator('[data-part="digits"] i').count() == 32

    # Something that cannot be read says why, and the last good board stays, dimmed.
    page.locator("#bb-address").fill("10.4.77.900/21")
    expect(note(page)).to_contain_text("stops at 255")
    expect(answer(page, "Network")).to_have_text("2001:db8:12::/56")
    page.locator("#bb-address").fill("2026-12-28 18:06")
    page.get_by_role("button", name="Open it in Dates").click()
    expect(page.locator('[data-part="says"]')).to_contain_text("28 December 2026 at 18:06:00 UTC")
    finish(page, "subnets")


def check_networks(browser: Browser) -> None:
    """Comparing two addresses, cutting a network up, and covering a range."""
    page = open_page(browser, "/bitboard/#same")
    expect(page.locator('[data-view="same"] [data-part="verdict"]')).to_contain_text("Yes.")
    page.get_by_role("button", name="The same two, as a /26").click()
    expect(page.locator('[data-view="same"] [data-part="verdict"]')).to_contain_text("No.")
    page.reload()
    expect(page.locator("#bb-two")).to_have_value("192.168.10.200")

    page.get_by_role("link", name="Cut one up").click()
    rows = page.locator(".bb-pieces li")
    expect(rows).to_have_count(4)
    page.get_by_role("button", name="Halve 10.20.0.0/25").click()
    expect(rows).to_have_count(5)
    expect(page.get_by_role("button", name="Halve 10.20.0.0/26")).to_be_focused()
    page.get_by_role("button", name="Join 10.20.0.0/26 to its other half").click()
    expect(rows).to_have_count(4)
    page.locator("#bb-teams").fill("50, 20, 10, 2")
    page.get_by_role("button", name="Fit", exact=True).click()
    expect(rows.first).to_contain_text("Team of 50")
    assert page.locator('[data-view="split"] .bb-strip i').count() == rows.count()
    page.locator("#bb-teams").fill("400")
    page.get_by_role("button", name="Fit", exact=True).click()
    expect(note(page)).to_contain_text("does not fit")

    page.get_by_role("link", name="A range").click()
    expect(page.locator('[data-view="range"] [data-part="count"]')).to_have_text("5 blocks cover exactly those 16 addresses.")
    page.locator('[data-view="range"] [data-part="copy-all"]').click()
    assert page.evaluate("navigator.clipboard.readText()").splitlines() == ["10.0.0.5/32", "10.0.0.6/31", "10.0.0.8/29", "10.0.0.16/30", "10.0.0.20/32"]
    # A whole range pasted into the first box fills both.
    page.locator("#bb-from").fill("10.0.0.0 - 10.0.0.255")
    expect(page.locator("#bb-to")).to_have_value("10.0.0.255")
    expect(answer(page, "256 addresses")).to_have_text("10.0.0.0/24")
    page.go_back()
    expect(page.locator('[data-view="split"]')).to_be_visible()
    finish(page, "networks")


def check_numbers(browser: Browser) -> None:
    page = open_page(browser, "/bitboard/#number")
    expect(answer(page, "Hex")).to_have_text("0x01BB")
    page.get_by_role("button", name="Bit 9, worth 512").click()
    expect(page.locator("#bb-number")).to_have_value("955")
    page.locator("#bb-number").fill("0xC0A80A4D")
    expect(answer(page, "As an IPv4 address")).to_have_text("192.168.10.77")
    assert page.locator('[data-view="number"] .bb-cell').count() == 32
    page.locator('[data-part="base"]').get_by_role("button", name="Binary").click()
    expect(page.locator("#bb-number")).to_have_value("0b11000000101010000000101001001101")
    page.locator('[data-part="width"]').get_by_role("button", name="8", exact=True).click()
    expect(note(page)).to_contain_text("does not fit in 8 bits")
    # 11000000 is a number in every base, so the buttons say which is meant.
    page.locator("#bb-number").fill("11000000")
    expect(answer(page, "Decimal")).to_have_text("192")
    page.locator('[data-part="base"]').get_by_role("button", name="Decimal").click()
    expect(answer(page, "Decimal")).to_have_text("11,000,000")
    finish(page, "numbers")


def check_text(browser: Browser) -> None:
    page = open_page(browser, "/bitboard/#text")
    box = page.locator("#bb-text")
    box.fill("Man!")
    expect(page.locator('[data-part="four"] i')).to_have_text(["T", "W", "F", "u"])
    page.get_by_role("button", name="Next").click()
    expect(page.locator('[data-part="four"] i')).to_have_text(["I", "Q", "=", "="])
    expect(page.locator('[data-part="where"]')).to_have_text("Byte 4 of 4")
    # An encoded PowerShell command is noticed, and read as the two-byte text it is.
    box.fill("dwBoAG8AYQBtAGkA")
    page.get_by_role("button", name="Read it as Base64").click()
    expect(answer(page, "Text")).to_have_text("whoami")
    expect(note(page)).to_contain_text("UTF-16")
    page.locator('[data-part="form"]').get_by_role("button", name="Text").click()
    box.fill("https://login.example.com/a.php")
    expect(answer(page, "Safe to share").first).to_contain_text("hxxps://login[.]example[.]com/a.php")
    # What was typed is shown as text, never run, and stays out of the address.
    box.fill('<img src=x onerror="document.title=1">')
    page.wait_for_timeout(400)
    assert page.locator(".bb-view img").count() == 0 and page.title().startswith("Bitboard")
    assert page.url.endswith("#text"), page.url
    page.goto(f"{BASE}/bitboard/#text=%3Cb%3Ehi%3C%2Fb%3E")
    page.reload()
    expect(box).to_have_value("<b>hi</b>")
    finish(page, "text")


def check_rest(browser: Browser) -> None:
    """Sizes, dates and permissions."""
    page = open_page(browser, "/bitboard/#size")
    expect(page.locator('[data-part="low-says"]')).to_contain_text("931.3 GiB")
    expect(page.locator('[data-part="takes"]')).to_contain_text("22 hours")
    page.locator("#bb-speed").fill("1 Gbit/s")
    expect(page.locator('[data-part="takes"]')).to_contain_text("2 hours 13 minutes")
    page.locator("#bb-size").fill("100 mb")
    expect(note(page)).to_have_text("Read as megabytes, not bits.")

    page.get_by_role("link", name="Dates").click()
    page.locator("#bb-time").fill("757382400")
    expect(page.locator('[data-part="says"]')).to_contain_text("1 January 2025")
    page.get_by_role("button", name="Unix seconds, 1994").click()
    expect(page.locator('[data-part="says"]')).to_contain_text("1 January 1994")
    page.locator("#bb-time").fill("2026-07-01 12:00")
    expect(note(page)).to_contain_text("read as UTC")
    expect(page.locator('[data-part="says"]')).to_contain_text("13:00:00 BST")
    page.get_by_role("button", name="Copy Windows FILETIME").click()
    assert page.evaluate("navigator.clipboard.readText()") == "134273808000000000"

    page.get_by_role("link", name="Permissions").click()
    page.get_by_role("button", name="Special: setuid").click()
    expect(answer(page, "As ls shows it")).to_have_text("-rwxr-xr-x")
    page.get_by_role("button", name="Everyone else: write").click()
    expect(page.locator("#bb-mode")).to_have_value("757")
    expect(page.locator('[data-view="mode"] .is-watch')).to_have_count(1)
    page.locator("#bb-mode").fill("drwxrwxrwt")
    expect(page.locator('[data-part="kind"] [aria-pressed="true"]')).to_have_text("File")
    page.locator('[data-part="kind"]').get_by_role("button", name="Folder").click()
    expect(page.locator('[data-view="mode"] .is-watch')).to_have_count(0)
    finish(page, "the rest")


def check_sizes(browser: Browser) -> None:
    """Every view fits a phone, a tablet and a desktop, with room to press everything."""
    for size in (PHONE, {"width": 320, "height": 640}, {"width": 800, "height": 1000}, DESKTOP):
        page = open_page(browser, size=size)
        for view in VIEWS:
            page.goto(f"{BASE}/bitboard/#{view}")
            expect(page.locator(f'[data-view="{view}"]')).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (size, view)
            small = page.locator(f'[data-view="{view}"]').locator("button, input, textarea").evaluate_all("(all) => all.filter((b) => b.getClientRects().length && (b.getBoundingClientRect().width < 24 || b.getBoundingClientRect().height < 24)).map((b) => b.textContent)")
            assert not small, (size, view, small)
            out = page.locator(f'[data-view="{view}"]').evaluate("(root) => { const box = root.getBoundingClientRect(); return [...root.querySelectorAll('button, .bb-value, .bb-says, .bb-line')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().right > box.right + 1).map((b) => b.textContent.slice(0, 30)); }")
            assert not out, (size, view, out)
            if view == "time":  # the bars are only worth looking at on one scale
                tracks = page.locator(".bb-track").evaluate_all("(all) => all.map((t) => { const b = t.getBoundingClientRect(); return `${Math.round(b.left)} ${Math.round(b.width)}`; })")
                assert len(set(tracks)) == 1, (size, tracks)
        finish(page, str(size))
    # Without JavaScript the table of sizes is still there.
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/bitboard/")
    expect(page.get_by_role("row", name="/26 255.255.255.192 64")).to_be_visible()
    context.close()


CHECKS = {"subnets": check_subnets, "networks": check_networks, "numbers": check_numbers, "text": check_text, "rest": check_rest, "sizes": check_sizes}

if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name, check in CHECKS.items():
            if len(sys.argv) < 2 or name in sys.argv[1:]:
                check(browser)
                print(f"  {name}: ok")
        browser.close()
    print("Bitboard browser journeys passed.")
