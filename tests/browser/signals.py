"""Browser journeys for Invisible signals (/signals/): the four views, with every rule already
checked in tests/signals/run.mjs. Run one part with: python signals.py gps
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("SIGNALS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
STOPS = ["Door badges", "Bank cards and passports", "Hospital pagers", "Ships", "Emergency radio", "Car keys and tyres", "Phones and fake masts", "Aircraft", "GPS", "Bluetooth", "Wi-Fi", "Keys that measure distance", "Satellite links"]
IDS = ["badge", "cards", "pagers", "ships", "tetra", "keys", "phones", "aircraft", "gps", "bluetooth", "wifi", "uwb", "satellites"]


def open_page(browser: Browser, path: str = "/signals/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.sg-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.sg-view:visible [data-part="{name}"]')


def button(page: Page, name: str, words: str):
    return part(page, name).get_by_role("button", name=words, exact=True)


def lit(page: Page, name: str) -> int:
    """How many dots are on, in a drawing on a canvas."""
    return part(page, name).evaluate("one => { const d = one.getContext('2d').getImageData(0, 0, one.width, one.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n += 1; return n; }")


def check_dial(browser: Browser) -> None:
    """The dial goes from stop to stop by button, key, drag and click, and the address follows."""
    page = open_page(browser)
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    expect(part(page, "name")).to_have_text(STOPS[0])
    expect(part(page, "back")).to_be_disabled()
    expect(part(page, "hold")).to_have_text("Let it run")
    assert lit(page, "canvas") > 100
    for number, name in enumerate(STOPS):
        expect(part(page, "name")).to_have_text(name)
        expect(part(page, "count")).to_have_text(f"{number + 1} of {len(STOPS)}")
        expect(part(page, "screen")).to_have_attribute("aria-valuenow", str(number + 1))
        assert part(page, "asks").locator("dt").all_inner_texts() == ["Read it?", "Follow you by it?", "Fake it?", "Drown it out?", "What helps"]
        expect(part(page, "hidden")).to_be_visible(visible=name == "GPS")
        if number < len(STOPS) - 1:
            part(page, "next").click()
    expect(part(page, "next")).to_be_disabled()
    expect(part(page, "back")).to_be_focused()
    page.wait_for_url("**/signals/#dial-satellites")
    screen = part(page, "screen")
    screen.focus()
    for key, name in (("Home", STOPS[0]), ("ArrowRight", STOPS[1]), ("PageUp", STOPS[4]), ("ArrowLeft", STOPS[3]), ("End", STOPS[12])):
        page.keyboard.press(key)
        expect(part(page, "name")).to_have_text(name)
    part(page, "screen").press("Home")
    box = screen.bounding_box()
    across, down = box["x"] + box["width"] / 2, box["y"] + 60
    page.mouse.move(across, down)
    page.mouse.down()
    page.mouse.move(across - 120, down, steps=4)
    assert part(page, "hz").inner_text() not in ("125 kHz", "13.56 MHz")
    page.mouse.move(across - 260, down, steps=4)
    page.mouse.up()
    expect(part(page, "hz")).to_have_text("13.56 MHz")
    page.mouse.click(across + 400, down)
    expect(part(page, "name")).to_have_text(STOPS[2])
    page.goto(f"{BASE}/signals/#dial-gps")
    part(page, "asks").get_by_role("button", name="Try it").click()
    expect(page.locator('.sg-view[data-view="gps"]')).to_be_visible()
    expect(button(page, "states", "Jammed")).to_have_attribute("aria-pressed", "true")
    page.go_back()
    expect(part(page, "name")).to_have_text("GPS")
    finish(page, "dial")


def check_moving(browser: Browser) -> None:
    """The air moves by itself, holds still when asked, and slides rather than jumps."""
    page = open_page(browser, "/signals/#dial-wifi")
    picture = "one => one.toDataURL()"
    first = part(page, "canvas").evaluate(picture)
    page.wait_for_timeout(700)
    assert part(page, "canvas").evaluate(picture) != first
    part(page, "hold").click()
    expect(part(page, "hold")).to_have_text("Let it run")
    still = part(page, "canvas").evaluate(picture)
    page.wait_for_timeout(500)
    assert part(page, "canvas").evaluate(picture) == still
    part(page, "next").click()
    expect(part(page, "hz")).to_have_text("7.99 GHz")
    page.evaluate("document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'")
    page.wait_for_timeout(100)
    assert part(page, "canvas").evaluate(picture) != still
    finish(page, "moving")


def check_carry(browser: Browser) -> None:
    """What two listeners can match, before and after it is put right."""
    page = open_page(browser, "/signals/#carry")
    same = page.locator(".sg-rows .is-same h4")
    assert same.all_inner_texts() == ["Older headphones", "Your car's tyres"]
    expect(part(page, "sum")).to_have_class(re.compile("is-red"))
    part(page, "rows").get_by_role("button", name="Get newer ones").click()
    expect(part(page, "rows").get_by_role("button", name="Get newer ones")).to_be_focused()
    assert same.all_inner_texts() == ["Your car's tyres"]
    button(page, "things", "Your car's tyres").click()
    expect(same).to_have_count(0)
    expect(part(page, "sum")).not_to_have_class(re.compile("is-red"))
    button(page, "ears", "Right beside you").click()
    assert same.all_inner_texts() == ["Door badge"]
    button(page, "things", "Phone, on its network").click()
    assert same.all_inner_texts() == ["Door badge"]
    button(page, "ears", "With a fake phone mast").click()
    assert same.all_inner_texts() == ["Door badge", "Phone, on its network"]
    part(page, "rows").get_by_role("button", name="Get a newer card").click()
    expect(page.locator(".sg-rows .is-shut h4")).to_have_text("Door badge")
    for one in page.locator(".sg-rows li").all():
        first, second = one.locator(".sg-heard code").all_inner_texts() or ["", " "]
        assert (first == second) == (one.get_attribute("class") in ("is-same", "is-shut")), one.inner_text()
    finish(page, "carry")


def check_gps(browser: Browser) -> None:
    """The receiver finds itself, is drowned out, and is led into the river."""
    page = open_page(browser, "/signals/#gps")
    expect(part(page, "title")).to_have_text("You are here")
    expect(part(page, "slider")).to_be_hidden()
    expect(part(page, "hills").locator("li")).to_have_count(6)
    expect(part(page, "signs").locator(".is-red")).to_have_count(0)
    button(page, "states", "Jammed").click()
    page.wait_for_url("**/signals/#gps-jammed")
    slide = part(page, "slide")
    slide.fill("0")
    expect(part(page, "told")).to_have_text("20 km")
    expect(part(page, "title")).to_have_text("Still working, with 6 of 6")
    slide.fill("7")
    expect(part(page, "told")).to_have_text("500 metres")
    expect(part(page, "title")).to_have_text("No place at all")
    expect(part(page, "hills").locator(".is-lost")).to_have_count(6)
    expect(part(page, "verdict")).to_have_class(re.compile("is-red"))
    button(page, "states", "Faked").click()
    slide.fill("0")
    expect(part(page, "title")).to_have_text("Nothing looks wrong")
    slide.focus()
    page.keyboard.press("End")
    expect(part(page, "title")).to_have_text("840 metres out")
    expect(part(page, "words")).to_contain_text("in the river")
    assert part(page, "signs").locator(".is-red dt").all_inner_texts() == ["Is it too loud?", "Are they all as loud as each other?", "Is there a second peak?", "Does anything else disagree?"]
    finish(page, "gps")


def check_read(browser: Browser) -> None:
    """Every example is read, pointing lights both sides, and a pasted message stays here."""
    page = open_page(browser, "/signals/#read")
    expect(part(page, "what")).to_have_text("An aircraft says where it is")
    expect(part(page, "parts").locator("li").first).to_contain_text("55.2005° north, 4.1015° east")
    part(page, "parts").locator("li").first.hover()
    expect(part(page, "text").locator(".is-on")).to_have_count(2)
    part(page, "text").locator("span").nth(1).hover()
    expect(part(page, "parts").locator(".is-on")).to_contain_text("D1B2C3")
    options = part(page, "which").locator("option").all()
    for value in [one.get_attribute("value") for one in options][:-1]:
        part(page, "which").select_option(value)
        assert part(page, "parts").locator("li").count() >= 3, value
        assert part(page, "notes").locator("li").count() >= 1, value
    part(page, "paste").click()
    typed = part(page, "typed")
    expect(typed).to_be_focused()
    expect(part(page, "note")).to_have_text("Paste a message first.")
    asked = []
    page.on("request", lambda one: asked.append(one.url))
    typed.fill("8D4840D6202CC371C32CE0576098")
    expect(part(page, "what")).to_have_text("An aircraft says who it is")
    expect(part(page, "parts")).to_contain_text("KLM1023")
    typed.fill("hello there")
    expect(part(page, "note")).to_have_class(re.compile("is-wrong"))
    expect(part(page, "reading")).to_be_hidden()
    page.wait_for_timeout(400)
    assert page.url.endswith("/signals/#read-own") and not asked, (page.url, asked)
    finish(page, "read")


def check_phone(browser: Browser) -> None:
    """The dial can be tapped, and going back lands on the same stop."""
    page = open_page(browser, "/signals/#dial-ships", PHONE)
    expect(part(page, "name")).to_have_text("Ships")
    part(page, "screen").tap(position={"x": 340, "y": 60})
    expect(part(page, "name")).to_have_text("Emergency radio")
    part(page, "next").tap()
    expect(part(page, "name")).to_have_text("Car keys and tyres")
    page.wait_for_url("**/signals/#dial-keys")
    page.locator('.sg-tabs [data-go="gps"]').tap()
    expect(part(page, "title")).to_have_text("You are here")
    assert part(page, "map").bounding_box()["width"] > 300
    page.go_back()
    expect(part(page, "name")).to_have_text("Car keys and tyres")
    finish(page, "phone")


OVERLAPS = """() => {
  const boxes = (selector) => [...document.querySelectorAll(selector)].filter((n) => n.offsetParent).map((n) => { const range = document.createRange(); range.selectNodeContents(n); return [n.textContent, range.getBoundingClientRect()]; });
  const clash = []; for (const group of ['.sg-names button', '.sg-scale span', '.sg-hills p > *', '.sg-moves > *', '.sg-places > div', '.sg-heard > code', '.sg-says :is(b, em)']) { const all = boxes(group); all.forEach(([a, x], i) => all.slice(i + 1).forEach(([b, y]) => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) clash.push(`${a} / ${b}`); })); }
  const small = [...document.querySelectorAll('.sg-main :is(button, select, textarea, summary, .sg-tabs a, .sg-table a)')].filter((n) => n.offsetParent).map((n) => [n.textContent.slice(0, 20), n.getBoundingClientRect()]).filter(([, r]) => r.width < 24 || r.height < 24).map(([t, r]) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`);
  const desk = document.querySelector('.sg').getBoundingClientRect(); const out = [...document.querySelectorAll('.sg-view:not([hidden]) *')].filter((n) => n.offsetParent && !n.closest('.visually-hidden, .sg-dial')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.right > desk.right + 1 || r.left < desk.left - 1); }).map((n) => `${n.tagName} ${n.textContent.slice(0, 24)}`);
  const cut = [...document.querySelectorAll('.sg-view:not([hidden]) button')].filter((n) => n.offsetParent && n.scrollWidth > n.clientWidth + 1).map((n) => `cut: ${n.textContent}`);
  return [...clash, ...small, ...out.slice(0, 5), ...cut, ...(document.documentElement.scrollWidth > innerWidth ? ['the page scrolls sideways'] : [])];
}"""


def sizes(browser: Browser, widths: tuple) -> None:
    for width in widths:
        page = open_page(browser, size={"width": width, "height": 900})
        # A little wider than it is drawn here, as another computer may draw it.
        page.add_style_tag(content=".sg-main { letter-spacing: 0.012em; }")
        page.emulate_media(reduced_motion="reduce")
        views = [f"dial-{one}" for one in IDS] + ["carry", "gps", "gps-jammed", "gps-faked"] + [f"read-{one}" for one in ("flight", "place", "speed", "ship", "tag", "headphones", "network", "open", "goodbye", "own")]
        for hash_ in views:
            page.goto(f"{BASE}/signals/#{hash_}")
            expect(page.locator(f'.sg-view[data-view="{hash_.split("-")[0]}"]')).to_be_visible()
            page.wait_for_timeout(90)
            if hash_ == "carry":
                page.evaluate("for (const one of document.querySelectorAll('.sg-acts [aria-pressed=false]')) one.click()")
            found = page.evaluate(OVERLAPS)
            assert not found, (width, hash_, found)
        finish(page, f"{width} wide")


def check_small(browser: Browser) -> None:
    """Nothing overlaps, is cut off or is too small to tap on a phone."""
    sizes(browser, (320, 390))


def check_middle(browser: Browser) -> None:
    """Nor on a tablet."""
    sizes(browser, (640, 768))


def check_wide(browser: Browser) -> None:
    """Nor on a wider screen."""
    sizes(browser, (1024, 1366, 1920))


CHECKS = {"dial": check_dial, "moving": check_moving, "carry": check_carry, "gps": check_gps, "read": check_read, "phone": check_phone, "small": check_small, "middle": check_middle, "wide": check_wide}


def main() -> int:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for name in wanted:
                CHECKS[name](browser)
                print(f"PASS {name}: {CHECKS[name].__doc__.strip()}")
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
