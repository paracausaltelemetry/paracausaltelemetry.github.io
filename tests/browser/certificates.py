"""Browser journeys for Certificates (/certificates/): the figure and the certificate reader, worked as
a reader would work them. The counts and what the reader says are already checked in
tests/certificates/run.mjs. Run one part with: python certificates.py figure
"""
import os
import pathlib
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("CERTIFICATES_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 900}
PHONE = {"width": 390, "height": 844}
REAL = (pathlib.Path(__file__).resolve().parents[2] / "certificates/slipped.pem").read_text("ascii")


def open_page(browser: Browser, where: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, reduced_motion="reduce", **kept)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.goto(f"{BASE}/certificates/{where}", wait_until="load")
    expect(page.locator("body.ct-ready")).to_be_attached(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    host = BASE.split("/")[2]
    outside = [url for url in page.asked if url.startswith("http") and url.split("/")[2] != host]
    assert not outside, (what, "asked somebody else", outside)
    page.context.close()


def limit(page: Page, step: int) -> None:
    page.focus("#limit")
    page.keyboard.press("Home")
    for _ in range(step):
        page.keyboard.press("ArrowRight")


def drawn(page: Page, kind: str) -> int:
    return page.locator(f"#lines g.is-{kind}").count()


def check_figure(browser: Browser) -> None:
    """Each program lets in its own, and a shorter limit takes the red away."""
    page = open_page(browser)
    crux, rest, how = page.locator("#crux"), page.locator("#rest"), page.locator("#how")
    for value, words, red, grey in (("chrome", "76 of the 83", 76, 7), ("edge", "88 of the 93", 88, 5), ("firefox", "23 of the 102", 23, 79), ("curl", "1 of the 96", 1, 95), ("python", "93 of the 93", 93, 0), ("node", "104 of the 104", 104, 0)):
        page.select_option("#with", value)
        expect(crux).to_have_text(words)
        assert (drawn(page, "o"), drawn(page, "r")) == (red, grey), value
        assert how.inner_text().endswith("."), value
    page.select_option("#with", "chrome")
    expect(rest).to_have_text("Between them they have 6,417 days left to run.")
    wide = lambda: page.evaluate("[...document.querySelectorAll('#lines g.is-o rect + rect')].reduce((sum, one) => sum + Number(one.getAttribute('width')), 0)")
    full = wide()
    limit(page, 3)
    expect(rest).to_have_text("At 47 days, 34 of those would have run out already, leaving 1,172 days between the rest.")
    expect(page.locator("#much")).to_have_text("47 days: allowed from 15 March 2029.")
    assert wide() < full * 0.25, (full, wide())
    limit(page, 4)
    expect(rest).to_contain_text("leaving 91 days between the rest")
    # The words in the text put the figure on what they are about.
    page.get_by_role("button", name="One page").click()
    expect(page.locator("#with")).to_have_value("curl")
    told = page.locator("#told")
    expect(told).to_contain_text("DigiCert")
    expect(told).to_contain_text("Let in by Chrome, Edge, Firefox, curl, Python and Node.js.")
    page.get_by_role("button", name="Bring the limit down to 47 days").click()
    expect(page.locator("#with")).to_have_value("chrome")
    expect(page.locator("#limit")).to_have_value("3")
    assert page.url.endswith("/certificates/"), page.url
    finish(page, "figure")


def check_lines(browser: Browser) -> None:
    """Point at a line to see whose it is, press to keep it, and the keys work as well."""
    page = open_page(browser)
    lines, told = page.locator("#lines"), page.locator("#told")
    lines.scroll_into_view_if_needed()
    box = lines.bounding_box()
    at = lambda row: (box["x"] + box["width"] * 0.6, box["y"] + box["height"] * (row + 0.5) / 106)
    page.mouse.move(*at(40))
    page.mouse.move(*at(41))
    first = told.inner_text()
    assert "runs until" in first and page.locator("#lines g.is-held").count() == 1, first
    page.mouse.move(*at(70))
    second = told.inner_text()
    assert second != first
    page.mouse.click(*at(70))
    page.mouse.move(*at(90))
    assert told.inner_text() == second, "a press keeps it"
    link = told.get_by_role("link", name="Try it in your own browser")
    assert re.match(r"https://", link.get_attribute("href")) and link.get_attribute("rel") == "noopener noreferrer"
    page.mouse.click(*at(70))
    page.mouse.move(*at(90))
    assert told.inner_text() != second, "a second press lets go"
    lines.focus()
    page.keyboard.press("Home")
    expect(lines).to_have_attribute("aria-valuenow", "1")
    page.keyboard.press("ArrowUp")
    expect(lines).to_have_attribute("aria-valuenow", "1")
    page.keyboard.press("End")
    expect(lines).to_have_attribute("aria-valuenow", "106")
    expect(lines).to_have_attribute("aria-valuetext", re.compile("runs until 15 July 2027$"))
    finish(page, "lines")

    page = open_page(browser, "", PHONE, has_touch=True)
    page.locator("#lines").scroll_into_view_if_needed()
    page.locator("#lines").tap(position={"x": 200, "y": 210})
    expect(page.locator("#told a")).to_be_visible()
    finish(page, "touch")


def check_read(browser: Browser) -> None:
    """The example, a pasted one, and what is wrong with one that cannot be read."""
    page = open_page(browser)
    shown, note = page.locator("#read-out"), page.locator("#read-note")
    expect(shown.locator(".lapse-who")).to_have_text(re.compile("^digicert-tls-ecc-p384-root-g5-revoked.* vouched for by DigiCert G5 TLS ECC SHA384 2021 CA1, from 31 December 2026 to 29 January 2027.$"))
    assert "null" not in shown.inner_text()
    row = shown.locator("details", has=page.get_by_text("Serial number", exact=True))
    row.locator("summary").click()
    expect(row.locator("p")).to_contain_text("what goes on the list if it is cancelled")
    page.select_option("#read-which", "own")
    expect(page.locator("#read-text")).to_be_focused()
    expect(note).to_contain_text("Paste a certificate to begin.")
    for bad, words in (("hello", "does not look like"), (REAL[:300], "The end is missing."), ("-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----", "There is a private key in there."), ("<img src=x onerror=alert(1)>", "does not look like")):
        page.fill("#read-text", bad)
        expect(note).to_contain_text(words)
        expect(shown).to_have_class(re.compile("is-stuck"))
    page.fill("#read-text", REAL + REAL)
    expect(note).to_be_hidden()
    expect(shown).to_contain_text("The next one you pasted did not sign it.")
    assert page.locator("main img").count() == 0, "what is pasted stays text"
    assert page.url.endswith("/certificates/"), page.url
    page.select_option("#read-which", "slipped")
    expect(page.locator("#read-paste")).to_be_hidden()
    expect(shown).not_to_contain_text("The next one you pasted")
    finish(page, "reading")

    # A slow example never lands on top of what somebody has pasted since.
    context = browser.new_context(viewport=DESKTOP)
    page = context.new_page()
    waiting = []
    context.route(re.compile(r"slipped\.pem"), lambda route: waiting.append(route))
    page.goto(f"{BASE}/certificates/", wait_until="load")
    expect(page.locator("body.ct-ready")).to_be_attached()
    page.select_option("#read-which", "own")
    waiting[0].continue_()
    page.wait_for_timeout(300)
    expect(page.locator("#read-note")).to_contain_text("Paste a certificate to begin.")
    context.close()

    # The launcher's link, and the addresses that the old page had.
    for where, which, lands in (("#read-own", "own", True), ("#read", "slipped", True), ("#read-site", "slipped", True), ("#check-late", "slipped", False), ("#sign", "slipped", False), ("#date", "slipped", None)):
        page = open_page(browser, where)
        expect(page.locator("#read-which")).to_have_value(which)
        page.wait_for_timeout(250)
        top = page.evaluate("document.getElementById('read').getBoundingClientRect().top")
        if lands is None:
            assert 60 <= page.evaluate("document.getElementById('date').getBoundingClientRect().top") < 400, where
        else:
            assert (60 <= top < 400) == lands and (lands or page.evaluate("scrollY") == 0), (where, top)
        finish(page, where)


def check_look(browser: Browser) -> None:
    """It fits every width, in both themes, and every control can be pressed with a thumb."""
    for width in (320, 390, 700, 1023, 1024, 1366, 1920):
        page = open_page(browser, "", {"width": width, "height": 800}, color_scheme="dark" if width % 4 else "light")
        height = page.locator(".lapse-say").first.bounding_box()["height"]
        for value, step in (("chrome", 0), ("chrome", 3), ("firefox", 4), ("curl", 0), ("node", 4)):
            page.select_option("#with", value)
            limit(page, step)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{width}px {value} scrolls sideways"
            assert abs(page.locator(".lapse-say").first.bounding_box()["height"] - height) < 50, (width, value, "the drawing jumps")
        page.locator("#lines").focus()
        page.keyboard.press("End")
        page.select_option("#read-which", "own")
        small = page.evaluate("""[...document.querySelectorAll('main button, main input, main select, main textarea, main summary, #told a')]
            .filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.height < 24 || box.width < 24); })
            .map((one) => one.id || one.textContent)""")
        assert not small, (width, small)
        over = page.evaluate("""[...document.querySelectorAll('.lapse-live *, .lapse-tool *, .lapse-known *')].filter((one) => { const box = one.getBoundingClientRect(); return box.width && box.right > innerWidth + 1 && !one.closest('.visually-hidden'); }).map((one) => one.className || one.tagName)""")
        assert not over, (width, over[:6])
        finish(page, f"{width}px")


def check_without(browser: Browser) -> None:
    """The text and the drawings are there without JavaScript, and the reader works without the counts."""
    context = browser.new_context(viewport=PHONE, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/certificates/", wait_until="load")
    expect(page.locator("#crux")).to_have_text("76 of the 83")
    assert (drawn(page, "o"), drawn(page, "r"), drawn(page, "x")) == (76, 7, 23)
    expect(page.locator("noscript p").first).to_be_visible()
    expect(page.locator(".lapse-chart svg")).to_be_visible()
    context.close()

    context = browser.new_context(viewport=DESKTOP)
    context.route(re.compile(r"measured\.json"), lambda route: route.abort())
    page = context.new_page()
    page.goto(f"{BASE}/certificates/", wait_until="load")
    expect(page.locator("#told")).to_contain_text("did not arrive")
    page.select_option("#read-which", "own")
    page.fill("#read-text", REAL)
    expect(page.locator("#read-out")).to_contain_text("vouched for by DigiCert")
    context.close()


CHECKS = {"figure": check_figure, "lines": check_lines, "read": check_read, "look": check_look, "without": check_without}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"certificates: {name} passed")
        browser.close()
