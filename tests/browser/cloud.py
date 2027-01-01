"""Browser journeys for the cloud (/cloud/): the live figure, worked as a reader would work it. The
counting is already checked in tests/cloud/run.mjs. Run one part with: python cloud.py own
"""
import json
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("CLOUD_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 900}
PHONE = {"width": 390, "height": 844}
OLD = re.compile(r"was last edited on 27 November 2018\. It allows 1,207 actions now, and at most 473 of them are that old\.")


def open_page(browser: Browser, where: str = "", size: dict = DESKTOP, motion: str = "reduce", **kept) -> Page:
    context = browser.new_context(viewport=size, reduced_motion=motion, **kept)
    # A frame's time can be a little before the moment that asked for it. Here it always is.
    context.add_init_script("const own = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (then) => own((time) => then(time - 20));")
    page = context.new_page()
    page.set_default_timeout(15000)
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.goto(f"{BASE}/cloud/{where}", wait_until="load")
    expect(page.locator(".star-ready")).to_be_attached(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    host = BASE.split("/")[2]
    outside = [url for url in page.asked if url.startswith("http") and url.split("/")[2] != host]
    assert not outside, (what, "asked somebody else", outside)
    page.context.close()


def said(page: Page):
    return page.locator("#said")


def crux(page: Page):
    return page.locator("#crux")


def check_words(browser: Browser) -> None:
    """The sentence above the squares, and what a Deny makes of it."""
    page = open_page(browser)
    expect(said(page)).to_have_text(OLD)
    expect(crux(page)).to_have_text("The other 734 were let in without an edit.")
    assert not [url for url in page.asked if "actions.json" in url or "policies.json" in url], "the long lists wait until they are wanted"
    page.click("#deny")
    expect(said(page)).to_contain_text("It refuses 1,207 actions now")
    expect(crux(page)).to_have_text("The other 734 were kept out without an edit.")
    expect(page.locator("#point")).to_contain_text("stronger")
    page.click("#allow")
    expect(said(page)).to_have_text(OLD)

    # Pointing at a square says which action it is, and when it came.
    box = page.locator("#field").bounding_box()
    page.mouse.move(box["x"] + 6, box["y"] + 30)
    expect(page.locator("#point")).to_contain_text(re.compile(r"ec2:\w+.*on the list by 13 September 2019"))
    page.mouse.move(box["x"] + 6, box["y"] + 24 + 15 * 12 + 4)
    expect(page.locator("#point")).to_contain_text("first seen on the list of")
    page.mouse.move(5, 5)
    expect(page.locator("#point")).to_contain_text("One square for each action")
    page.click("#names-of")
    expect(page.locator("#list")).to_have_text(re.compile(r"^On the list by 1 January 2027.*And 134 older ones\.", re.S))

    # The day it was written, by keyboard.
    page.focus("#written")
    page.keyboard.press("End")
    expect(crux(page)).to_have_text("Nothing has been added since.")
    page.keyboard.press("Home")
    expect(crux(page)).to_contain_text("The other 734")
    assert page.get_attribute("#written", "aria-valuetext") == "27 November 2018"
    finish(page, "the words")


def check_own(browser: Browser) -> None:
    """A policy of one's own: lines, JSON, and what is not a policy."""
    page = open_page(browser)
    page.fill("#patterns", "ec2:Describe*\ns3:Get*")
    expect(said(page)).to_have_text(re.compile(r"^if written on 13 September 2019, would allow"))
    expect(page.locator("#name")).to_have_value("")
    for text, want in (("ec2 run", "is not an action"), ("AKIA" + "ABCDEFGHIJKLMNOP", "looks like a key"), ('{"Statement":', "not complete JSON"), ("", "Write a pattern")):
        before = said(page).inner_text()
        page.fill("#patterns", text)
        expect(page.locator("#problem")).to_contain_text(want)
        assert said(page).inner_text() == before, f"{text!r}: the last good answer stays"
    page.fill("#patterns", json.dumps({"Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": "s3:*", "Resource": "*"},
        {"Effect": "Deny", "Action": "s3:Delete*", "Resource": "*", "Condition": {"Bool": {"aws:SecureTransport": "false"}}}]}))
    expect(said(page)).to_contain_text("183")
    expect(page.locator("#problem")).to_contain_text("refuses some things in some cases")
    page.fill("#patterns", json.dumps({"Effect": "Deny", "NotAction": ["iam:*"], "Resource": "*"}))
    expect(page.locator("#deny")).to_have_attribute("aria-pressed", "true")
    expect(said(page)).to_contain_text("refuse")
    page.fill("#patterns", "<img src=x onerror=alert(1)>")
    expect(page.locator("#problem")).to_contain_text("is not an action")
    assert page.locator("#problem img").count() == 0, "what is typed stays text"
    assert not [url for url in page.asked if "AKIA" in url or "Describe" in url], "nothing typed is sent"
    assert "#" not in page.url, "nothing typed goes in the address"
    finish(page, "a policy of one's own")


def check_picks(browser: Browser) -> None:
    """One of Amazon's, by name, from the text and by address. Then a heading by address."""
    page = open_page(browser)
    page.fill("#name", "AmazonS3FullAccess")
    page.keyboard.press("Enter")
    expect(said(page)).to_contain_text("was last edited on 27 September 2021")
    assert page.url.endswith("#AmazonS3FullAccess"), page.url
    page.fill("#name", "Nonsense")
    page.keyboard.press("Enter")
    expect(page.locator("#problem")).to_contain_text("is not one of the 352")
    page.click("[data-policy=PowerUserAccess]")
    expect(said(page)).to_contain_text("12 February 2026")
    expect(crux(page)).to_contain_text("3,652")
    expect(page.locator("#patterns")).to_have_value(re.compile(r"not iam:\*"))
    page.locator(".star-text [data-effect]").click()
    expect(said(page)).to_contain_text("refuses")
    finish(page, "picking")

    page = open_page(browser, "#AdministratorAccess")
    expect(said(page)).to_contain_text("6 February 2015")
    expect(crux(page)).to_contain_text("18,391")
    assert page.evaluate("document.querySelector('#field').clientHeight") <= 560, "24,103 squares fit"
    finish(page, "AdministratorAccess by address")

    page = open_page(browser, "#certain")
    page.wait_for_timeout(300)
    top = page.evaluate("document.querySelector('#certain').getBoundingClientRect().top")
    assert 60 <= top < 300, f"a heading by address lands at {top}"
    finish(page, "a heading by address")


def check_look(browser: Browser) -> None:
    """The squares arrive over time, the colours follow the theme, and it fits every width."""
    shot = "document.querySelector('#field').toDataURL()"
    page = open_page(browser, motion="no-preference")
    page.wait_for_timeout(600)
    early = page.evaluate(shot)
    page.wait_for_timeout(2800)
    assert page.evaluate(shot) != early, "the squares arrive one copy after another"
    finish(page, "filling in")

    seen = set()
    for scheme in ("dark", "light"):
        page = open_page(browser, color_scheme=scheme)
        seen.add(page.evaluate(shot))
        finish(page, scheme)
    assert len(seen) == 2, "each theme has squares of its own colour"

    for width in (320, 390, 768, 1024, 1366, 1920):
        page = open_page(browser, "#PowerUserAccess", {"width": width, "height": 800})
        expect(crux(page)).to_contain_text("3,652")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{width}px scrolls sideways"
        small = page.evaluate("""[...document.querySelectorAll('main button, main input, main summary, main textarea')]
            .filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.height < 24 || box.width < 24); })
            .map((one) => one.id || one.textContent)""")
        assert not small, (width, small)
        finish(page, f"{width}px")


def check_without_script(browser: Browser) -> None:
    """The text, its charts and the first sentence are there without JavaScript."""
    context = browser.new_context(viewport=PHONE, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/cloud/", wait_until="load")
    expect(said(page)).to_have_text(OLD)
    expect(page.locator("noscript p")).to_be_visible()
    assert page.locator(".star-chart svg").count() == 2
    context.close()


CHECKS = {"words": check_words, "own": check_own, "picks": check_picks, "look": check_look, "without": check_without_script}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"cloud: {name} passed")
        browser.close()
