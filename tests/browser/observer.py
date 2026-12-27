"""Browser journeys for the drawings on Observer's pages."""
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


def switch(browser: Browser, width: int, height: int) -> None:
    page = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce").new_page()
    problems: list[str] = []
    page.on("pageerror", lambda error: problems.append(str(error)))

    # A service shows an ordinary connection, and the same records when something is wrong.
    page.goto(f"{BASE}/observer/?id=service-ssh", wait_until="load")
    usual, wrong = page.get_by_role("button", name="A normal day"), page.get_by_role("button", name="Something is wrong")
    expect(usual).to_have_attribute("aria-pressed", "true")
    page.locator(".walk-step").nth(2).click()
    expect(page.locator(".walk-log")).to_contain_text("Accepted publickey")
    expect(page.locator(".walk-log .is-telling")).to_have_count(0)
    wrong.click()
    expect(wrong).to_be_focused()
    expect(page.locator(".walk-count")).to_have_text("Step 3 of 4")
    expect(page.locator(".walk-log")).to_contain_text("Accepted password")
    expect(page.locator(".walk-log .is-telling")).to_have_count(1)
    page.locator(".walk-step").nth(1).click()
    expect(page.locator(".walk-quiet")).to_contain_text("the key has changed")

    # An artefact opens part by part, and shows who read it.
    page.goto(f"{BASE}/observer/?id=artefact-etc-shadow", wait_until="load")
    parts = page.locator(".walk-part")
    expect(parts).to_have_count(8)
    for index in range(8):
        size = parts.nth(index).bounding_box()
        assert size["width"] >= 24 and size["height"] >= 24, (width, "a part is too small to tap", index, size)
    parts.nth(5).click()
    expect(page.locator(".walk-count")).to_have_text("Part 6 of 8")
    page.locator(".walk-next").click()
    page.locator(".walk-next").click()
    expect(page.locator(".walk-next")).to_be_disabled()
    expect(parts.nth(7)).to_have_attribute("aria-current", "true")
    page.get_by_role("button", name="Something is wrong").click()
    expect(page.locator(".walk-log .is-telling")).to_have_count(2)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, "the page scrolls sideways")
    assert problems == [], (width, problems)
    page.context.close()


def journey(browser: Browser, width: int, height: int) -> None:
    page = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce").new_page()
    problems: list[str] = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.goto(f"{BASE}/observer/?id=fundamentals-browser-request", wait_until="load")
    title = page.locator(".observer-card-title")
    expect(page.locator(".walk-step")).to_have_count(12)

    # A step of the journey leads to its own page, which opens here with its title focused and in view.
    page.locator(".walk-step").nth(2).click()
    page.locator(".walk-open").click()
    expect(title).to_have_text("DNS resolution in the browser")
    expect(title).to_be_focused()
    expect(page.locator(".observer-journey")).to_have_text("Step 3 of 12 in From URL to Pixels")
    assert page.url.endswith("id=fundamentals-browser-dns"), (width, page.url)
    top = title.bounding_box()
    header = page.locator("header").first.bounding_box()
    assert header["y"] + header["height"] <= top["y"] < height, (width, "the title is out of view", top, header)

    # Next and Back, by keyboard, then the browser's own Back button.
    page.locator(".observer-turn.is-next").focus()
    page.keyboard.press("Enter")
    expect(title).to_have_text("Local network and encapsulation")
    page.locator(".observer-turn.is-back").click()
    expect(title).to_have_text("DNS resolution in the browser")
    page.go_back()
    expect(title).to_have_text("Local network and encapsulation")

    # The first page has nothing before it, and the last has nothing after it.
    page.goto(f"{BASE}/observer/?id=fundamentals-url-navigation", wait_until="load")
    expect(page.locator(".observer-turn")).to_have_count(1)
    expect(page.locator(".observer-wrong dt")).to_have_count(3)
    page.goto(f"{BASE}/observer/?id=fundamentals-browser-evidence", wait_until="load")
    expect(page.locator(".observer-turn")).to_have_count(1)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, "the page scrolls sideways")
    assert problems == [], (width, problems)
    page.context.close()


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch()
    for size in ((1366, 900), (390, 844)):
        walk(chromium, *size)
        switch(chromium, *size)
        journey(chromium, *size)
    chromium.close()
print("observer: walk, switch and journey ok")
