"""Browser journeys for the two drawings in the industrial guide that can be worked:
the ways through a plant, and the small controller. The bytes themselves are checked
in tests/field-guides/run.mjs. Run one part with: python field_guides.py levels
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("FIELD_GUIDES_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
SMALL = {"width": 320, "height": 640}


def open_page(browser: Browser, size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}/field-guides/ics/", wait_until="load")
    if kept.get("java_script_enabled", True):
        expect(page.locator(".gv-levels.is-live")).to_be_attached()
        expect(page.locator(".gv-modbus.is-live")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def fits(page: Page, what: str) -> None:
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    assert over <= 0, (what, over)


def check_levels(browser: Browser) -> None:
    """Each way shows its own steps, numbers its boxes and joins them with lines."""
    for size in (DESKTOP, PHONE):
        page = open_page(browser, size, reduced_motion="reduce")
        figure = page.locator(".gv-levels")
        buttons = figure.locator(".lv-picker button")
        assert buttons.count() == 6
        for index in range(6):
            button = buttons.nth(index)
            button.click()
            expect(button).to_have_attribute("aria-pressed", "true")
            way = figure.locator(".lv-way:visible")
            expect(way).to_have_count(1)
            expect(way.locator(".lv-title")).to_have_text(button.inner_text())
            steps = way.locator("li").count()
            assert figure.locator(".lv-number").count() == steps
            assert figure.locator(".lv-leg").count() == steps - 1
            # a line that passes a level keeps out of its boxes
            crossed = page.evaluate("""() => {
              const frame = document.querySelector('.lv-lines').getBoundingClientRect(), hit = [];
              const boxes = [...document.querySelectorAll('.lv-box')].map((box) => [box.dataset.box, box.getBoundingClientRect()]);
              document.querySelectorAll('.lv-leg').forEach((leg, number) => {
                const length = leg.getTotalLength();
                for (let i = 0; i <= 100; i += 1) { const p = leg.getPointAtLength(length * i / 100), x = p.x + frame.left, y = p.y + frame.top;
                  for (const [name, box] of boxes) if (x > box.left + 1 && x < box.right - 1 && y > box.top + 1 && y < box.bottom - 1) hit.push(`${number + 1}: ${name}`); }
              });
              return [...new Set(hit)];
            }""")
            assert crossed == [], (button.inner_text(), crossed)
        fits(page, f"levels {size}")
        finish(page, "levels")


def check_modbus(browser: Browser) -> None:
    """A read, a refusal and an order change the bytes, and the order changes the plant."""
    page = open_page(browser, reduced_motion="reduce")
    figure = page.locator(".gv-modbus")
    said = figure.locator(".mb-said")
    question, answer = (figure.locator(f'[data-row="{name}"] .mb-parts') for name in ("question", "answer"))
    figure.get_by_role("button", name="Read the pump speed").click()
    expect(said).to_contain_text("says 55")
    expect(question).to_have_attribute("aria-label", re.compile("01 03 00 28 00 01: "))
    expect(answer).to_have_attribute("aria-label", re.compile("01 03 02 00 37: "))
    figure.get_by_role("button", name="Read register 900").click()
    expect(said).to_contain_text("refuses")
    expect(answer).to_have_attribute("aria-label", re.compile("01 83 02: "))
    slider = figure.get_by_role("slider", name="Set the pump speed")
    slider.focus()
    slider.press("End")
    expect(question).to_have_attribute("aria-label", re.compile("01 06 00 28 00 64: "))
    expect(said).to_contain_text("overflow")
    expect(figure.locator("[data-alarm]")).to_have_text("Overflowing")
    slider.press("Home")
    expect(figure.locator("[data-level]")).to_have_text("Tank 0%")
    figure.get_by_role("button", name="Read the tank level").click()
    expect(said).to_contain_text("says 0")
    finish(page, "modbus")


def check_moving(browser: Browser) -> None:
    """With motion on, the tank fills over a few seconds, and rests when out of sight."""
    page = open_page(browser)
    figure = page.locator(".gv-modbus")
    figure.scroll_into_view_if_needed()
    figure.get_by_role("slider").press("End")
    expect(figure.locator("[data-alarm]")).to_have_text("Overflowing", timeout=15000)
    turning = "document.querySelector('[data-blades]').getAttribute('transform')"
    before = page.evaluate(turning)
    page.wait_for_function(f"before => {turning} !== before", arg=before)
    page.evaluate("scrollTo(0, 0)")
    page.wait_for_timeout(400)
    still = page.evaluate(turning)
    page.wait_for_timeout(300)
    assert page.evaluate(turning) == still, "it goes on turning out of sight"
    finish(page, "moving")


def check_plain(browser: Browser) -> None:
    """Without JavaScript every way and the first question are there, and nothing is too wide."""
    page = open_page(browser, java_script_enabled=False)
    assert page.locator(".lv-way:visible").count() == 6
    expect(page.locator(".mb-first")).to_contain_text("register 41")
    finish(page, "plain")
    for scheme in ("dark", "light"):
        page = open_page(browser, SMALL, color_scheme=scheme)
        fits(page, f"320 {scheme}")
        small = page.evaluate("""() => [...document.querySelectorAll('.gv-levels button, .gv-modbus button, .gv-modbus input')]
          .map((one) => one.getBoundingClientRect()).filter((box) => box.width < 24 || box.height < 24).length""")
        assert small == 0, small
        finish(page, scheme)


CHECKS = {"levels": check_levels, "modbus": check_modbus, "moving": check_moving, "plain": check_plain}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"ok {name}")
        browser.close()
