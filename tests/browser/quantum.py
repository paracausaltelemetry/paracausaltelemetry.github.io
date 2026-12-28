"""Browser journeys for Quantum (/quantum/): the five views, with every sum already
checked in tests/quantum/run.mjs. Run one part with: python quantum.py share
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("QUANTUM_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, path: str = "/quantum/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.qt-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.qt-view:visible [data-part="{name}"]')


def counts(page: Page) -> list:
    return [int(text.replace(",", "")) for text in part(page, "counts").locator("li > span:last-child").all_inner_texts()]


def gate(page: Page, name: str) -> None:
    part(page, "gates").get_by_role("button", name=name).click()


def check_one(browser: Browser) -> None:
    """An arrow can be turned, stepped and looked at, and a thousand runs agree with it."""
    page = open_page(browser, reduced_motion="reduce")
    expect(part(page, "tries").get_by_role("button", name="Half and half", exact=True)).to_have_attribute("aria-pressed", "true")
    first = counts(page)
    assert sum(first) == 1000 and all(400 < n < 600 for n in first), first
    page.get_by_role("button", name="Half and half, twice").click()
    expect(page).to_have_url(re.compile("#one-twice$"))
    assert counts(page) == [1000, 0]
    page.get_by_role("button", name="Look in between").click()
    assert all(400 < n < 600 for n in counts(page))
    page.get_by_role("button", name="A hidden sign").click()
    assert counts(page) == [0, 1000]
    # Stepping back through what was done shows the arrow as it was.
    expect(part(page, "trail").locator("li")).to_have_count(4)
    part(page, "trail").get_by_role("button", name="The start").click()
    expect(part(page, "turn")).to_have_value("0")
    part(page, "trail").get_by_role("button", name=re.compile("Step 2")).click()
    expect(part(page, "turn")).to_have_value("315")
    assert page.locator(".qt-dial .is-minus").count() == 1
    # Looking settles it, and it says the same again.
    part(page, "clear").click()
    gate(page, "Half and half")
    gate(page, "Look at it")
    expect(part(page, "words")).to_contain_text("Now it points straight at")
    saw = part(page, "trail").locator("[aria-current]").inner_text()
    gate(page, "Look at it")
    expect(part(page, "trail").locator("[aria-current]")).to_have_text(saw)
    part(page, "undo").click()
    expect(part(page, "trail").locator("li")).to_have_count(3)
    for _ in range(6):
        gate(page, "Swap 0 and 1")
    expect(part(page, "gates").get_by_role("button", name="Swap 0 and 1")).to_be_disabled()
    # Dragged by hand, and with the keys: the squares say how likely each is.
    part(page, "clear").click()
    part(page, "dial").evaluate("node => node.scrollIntoView({ block: 'center', behavior: 'instant' })")
    box = part(page, "dial").bounding_box()
    middle = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.move(middle[0] + 100, middle[1])
    page.mouse.down()
    page.mouse.move(middle[0] + 100, middle[1] - 173.2, steps=4)
    page.mouse.up()
    expect(part(page, "turn")).to_have_value("60")
    expect(part(page, "words")).to_contain_text("the chance of seeing 0 is 25%, and of seeing 1 is 75%")
    areas = page.evaluate("() => ['.qt-zero', '.qt-one'].map((name) => document.querySelector(name).getAttribute('width') ** 2)")
    assert abs(areas[0] - 0.25) < 1e-6 and abs(areas[1] - 0.75) < 1e-6, areas
    part(page, "turn").press("ArrowRight")
    expect(part(page, "turn")).to_have_value("61")
    finish(page, "one")


def check_two(browser: Browser) -> None:
    """Two that are linked always agree, and have no arrow of their own."""
    page = open_page(browser, "/quantum/#two")
    expect(part(page, "words")).to_contain_text("This is entanglement")
    expect(part(page, "arrows").locator(".qt-none")).to_have_count(2)
    expect(part(page, "four").locator(".qt-cell")).to_have_count(4)
    seen = counts(page)
    assert seen[1] == seen[2] == 0 and sum(seen) == 1000 and min(seen[0], seen[3]) > 400, seen
    gate(page, "Look at the second")
    assert re.fullmatch("Second is [01]", part(page, "trail").locator("[aria-current]").inner_text())
    expect(part(page, "four").locator(".qt-cell.is-empty")).to_have_count(3)
    expect(part(page, "arrows").locator(".qt-none")).to_have_count(0)
    page.get_by_role("button", name="Linked, and opposite").click()
    seen = counts(page)
    assert seen[0] == seen[3] == 0, seen
    page.get_by_role("button", name="Linked, and undone").click()
    assert counts(page) == [1000, 0, 0, 0]
    page.get_by_role("button", name="Two separate ones").click()
    assert min(counts(page)) > 180, counts(page)
    # An address opens the same thing, and going back returns to it.
    page.locator('.qt-tabs [data-go="share"]').click()
    expect(page.locator('[data-view="share"]')).to_be_visible()
    page.go_back()
    expect(page.locator('[data-view="two"]')).to_be_visible()
    finish(page, "two")


def check_share(browser: Browser) -> None:
    """With nobody listening the two keys match. With somebody listening a quarter do not."""
    page = open_page(browser, "/quantum/#share")
    expect(part(page, "table").locator("button")).to_have_count(16)
    expect(part(page, "title")).to_have_text(re.compile("^All .* agree$|^Nothing kept yet$"))
    part(page, "lots").click()
    expect(part(page, "count")).to_contain_text("1,016 photons sent")
    expect(part(page, "title")).to_have_text(re.compile("^All .* agree$"))
    assert part(page, "mine").inner_text() == part(page, "yours").inner_text()
    page.get_by_role("button", name="Somebody is listening").click()
    expect(page).to_have_url(re.compile("#share-listened$"))
    part(page, "lots").click()
    expect(part(page, "verdict")).to_have_class(re.compile("is-bad"))
    wrong, kept = [int(n.replace(",", "")) for n in re.findall(r"[\d,]+", part(page, "title").inner_text())]
    assert 0.18 < wrong / kept < 0.32, (wrong, kept)
    assert page.locator(".qt-spy").count() == 16
    # One photon at a time, with the keys.
    cells = part(page, "table").locator("button")
    cells.nth(0).click()
    for i in range(1, 16):
        page.keyboard.press("ArrowRight")
        expect(cells.nth(i)).to_be_focused()
        words, look = part(page, "words").inner_text(), cells.nth(i).get_attribute("class")
        assert ("Somebody has been listening" in words) == ("is-off" in look) and ("throw this one away" in words) == ("is-dropped" in look), (words, look)
    page.get_by_role("link", name="what changes", exact=True).click()
    expect(page.locator('[data-view="change"]')).to_be_visible()
    finish(page, "share")


def check_break(browser: Browser) -> None:
    """Every small key falls in the end, and the private key that comes out works."""
    page = open_page(browser, "/quantum/#break-15-7")
    expect(part(page, "repeats")).to_have_text("It repeats every 4.")
    wanted = {"15": "15 is 3 times 5", "21": "21 is 3 times 7", "33": "33 is 3 times 11", "35": "35 is 5 times 7", "55": "55 is 5 times 11"}
    for key, words in wanted.items():
        part(page, "n").select_option(key)
        expect(part(page, "key")).not_to_have_class(re.compile("is-open"))
        for _ in range(40):
            part(page, "look").click()
            if part(page, "title").inner_text() != "Not this time":
                break
        expect(part(page, "title")).to_have_text(words)
        expect(part(page, "key")).to_have_class(re.compile("is-open"))
        expect(part(page, "unlock")).to_contain_text("back into 2.")
    part(page, "n").select_option("15")
    part(page, "a").select_option("7")
    expect(part(page, "repeats")).to_have_text("It repeats every 4.")
    expect(page).to_have_url(re.compile("#break-15-7$"))
    # With some numbers it never works, and it says why.
    part(page, "n").select_option("33")
    part(page, "a").select_option("2")
    for _ in range(3):
        part(page, "look").click()
        expect(part(page, "title")).to_have_text("Not this time")
    finish(page, "break")


def check_change(browser: Browser) -> None:
    """The two sliders say how long is too late."""
    page = open_page(browser, "/quantum/#change")
    year = page.evaluate("new Date().getFullYear()")
    expect(part(page, "until")).to_have_text(str(year + 15))
    part(page, "secret").fill("30")
    part(page, "change").fill("15")
    expect(part(page, "until")).to_have_text(str(year + 45))
    expect(part(page, "said")).to_contain_text(f"before {year + 45} is too early for you")
    expect(part(page, "sizes").locator("li")).to_have_count(6)
    expect(part(page, "estimates").locator("li")).to_have_count(4)
    part(page, "secret").fill("1")
    part(page, "change").fill("1")
    apart = page.evaluate("() => { const [a, b, c] = ['.qt-now', '.qt-safe', '.qt-until'].map((name) => document.querySelector(name).getBoundingClientRect()); return [b.left - a.right, c.left - b.right]; }")
    assert min(apart) > 0, apart
    page.set_viewport_size(PHONE)
    part(page, "secret").fill("2")
    boxes = page.evaluate("() => [...document.querySelectorAll('.qt-safe, .qt-until, .qt-line li')].map((one) => { const box = one.getBoundingClientRect(); return [box.left, box.right, box.bottom - 18, box.bottom]; })")
    assert not [1 for i, a in enumerate(boxes) for b in boxes[:i] if a[0] < b[1] and b[0] < a[1] and a[2] < b[3] and b[2] < a[3]], boxes
    finish(page, "change")
    # Without JavaScript the table is still there to read.
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/quantum/")
    expect(page.locator(".qt-table")).to_contain_text("ML-KEM")
    expect(page.locator("noscript p, .qt-note").first).to_be_visible()
    context.close()


def check_sizes(browser: Browser) -> None:
    """Nothing sticks out, and everything can be tapped, on any screen."""
    for size in (DESKTOP, {"width": 820, "height": 1180}, {"width": 697, "height": 619}, PHONE, {"width": 320, "height": 640}):
        page = open_page(browser, size=size)
        for path in ("#one", "#one-sign", "#two", "#two-look", "#share", "#share-listened", "#break-55-2", "#change"):
            page.evaluate("(hash) => { location.hash = hash; }", path)
            expect(page.locator(f'[data-view="{path[1:].split("-")[0]}"]')).to_be_visible()
            page.wait_for_timeout(60)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert over <= 0, (size, path, over)
            small = page.evaluate("""() => [...document.querySelectorAll('.qt-main :is(button, select, input, a, summary)')].filter((one) => one.offsetParent && !one.closest('.qt-sources ul')).map((one) => [one, one.getBoundingClientRect()]).filter(([one, box]) => box.width < 24 || box.height < 24).filter(([one]) => !(one.tagName === 'A' && one.closest('p'))).map(([one, box]) => `${one.outerHTML.slice(0, 80)} ${Math.round(box.width)}x${Math.round(box.height)}`)""")
            assert not small, (size, path, small)
            cut = page.evaluate("""() => [...document.querySelectorAll('.qt-view:not([hidden]) :is(button, h3, p, li, span, b, code, td)')].filter((one) => one.offsetParent && !one.querySelector('input') && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline').map((one) => one.outerHTML.slice(0, 120))""")
            assert not cut, (size, path, cut)
        finish(page, f"size {size}")


PARTS = {"one": check_one, "two": check_two, "share": check_share, "break": check_break, "change": check_change, "sizes": check_sizes}


def main() -> None:
    wanted = sys.argv[1:] or list(PARTS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            PARTS[name](browser)
            print(f"{name}: ok")
        browser.close()
    print("Quantum browser journeys passed.")


if __name__ == "__main__":
    main()
