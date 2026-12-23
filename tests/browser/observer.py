"""Browser journeys for Observer's attack walk-throughs."""
import os

from playwright.sync_api import Browser, expect, sync_playwright

BASE = os.environ.get("OBSERVER_BASE_URL", "http://127.0.0.1:8765").rstrip("/")


def walk(browser: Browser, width: int, height: int) -> None:
    page = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce").new_page()
    problems: list[str] = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.goto(f"{BASE}/observer/?id=attack-kerberoasting", wait_until="load")
    steps = page.locator(".walk-step")
    expect(steps).to_have_count(5)
    expect(page.locator(".walk-count")).to_have_text("Step 1 of 5")

    # The page opens with its title in view, not behind the site header.
    page.wait_for_timeout(900)
    title = page.locator(".observer-card-title").first.bounding_box()
    header = page.locator("header").first.bounding_box()
    assert title["y"] >= header["y"] + header["height"], (width, "the title is behind the header", title, header)

    # Next walks to the end, then hands the keyboard to Back.
    for number in range(2, 6):
        page.locator(".walk-next").click()
        expect(page.locator(".walk-count")).to_have_text(f"Step {number} of 5")
        expect(steps.nth(number - 1)).to_have_attribute("aria-current", "step")
    expect(page.locator(".walk-next")).to_be_disabled()
    expect(page.locator(".walk-button").first).to_be_focused()

    # A step can be opened by itself, and shows the record it leaves or says there is none.
    steps.nth(1).focus()
    page.keyboard.press("Enter")
    expect(page.locator(".walk-log-head")).to_contain_text("event 4769")
    expect(page.locator(".walk-log .is-telling")).to_have_count(2)
    steps.nth(3).click()
    expect(page.locator(".walk-leaves")).to_contain_text("nothing")
    expect(page.locator(".walk-log")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, "the page scrolls sideways")
    assert problems == [], (width, problems)
    page.context.close()


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch()
    for size in ((1366, 900), (390, 844)):
        walk(chromium, *size)
    chromium.close()
print("observer: walk ok")
