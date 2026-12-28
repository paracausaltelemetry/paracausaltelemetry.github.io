"""Browser journeys for Space desk (/space-desk/), the live globe of satellites.

The pages are read from the served folder, so the saved list is used and nothing
is asked of the network. Run some with: python space_desk.py stories find
"""
import json
import mimetypes
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("SPACE_DESK_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = Path(__file__).resolve().parents[2]
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
LIST = "**/space-desk/data/satellites.json"
# How many canvas pixels are not the background, and a rough print of the picture.
PICTURE = """() => { const c = document.querySelector('#sd-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0, print = 0;
  for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 40) { ink += 1; print = (print * 31 + k) % 1000003; } return { ink, print }; }"""


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, before=None, ready: bool = True, **kept) -> Page:
    kept.setdefault("timezone_id", "Europe/London")
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    if before:
        before(page)
    page.goto(f"{BASE}/space-desk/{path}", wait_until="load")
    if ready:
        expect(page.locator("#sd-wait")).to_be_hidden(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def settle(page: Page) -> None:
    """Let the camera come to rest."""
    page.wait_for_timeout(1700)


def number(text: str) -> int:
    return int(text.replace(",", ""))


def check_views(browser: Browser) -> None:
    page = open_page(browser)
    counts = page.locator(".sd-families .sd-count")
    caption = page.locator("#sd-caption")
    total = number(re.match(r"[\d,]+", caption.inner_text())[0])
    world = [number(text) for text in counts.all_inner_texts()]
    assert sum(world) == total > 10_000, (total, world)
    page.wait_for_timeout(3300)
    seen = {"low": page.evaluate(PICTURE)}
    assert seen["low"]["ink"] > 20_000, seen
    for name, words in (("The high ring", "35,786 km"), ("Your sky", "above London now")):
        tab = page.get_by_role("button", name=name, exact=True).first
        tab.click()
        expect(tab).to_have_attribute("aria-pressed", "true")
        expect(caption).to_contain_text(words)
        settle(page)
        seen[name] = page.evaluate(PICTURE)
    assert len({one["print"] for one in seen.values()}) == 3, seen
    # Over one city, the groups count what is above it.
    here = [number(text) for text in counts.all_inner_texts()]
    assert abs(sum(here) - number(re.match(r"[\d,]+", caption.inner_text())[0])) <= 6 and sum(here) < total / 4, here
    # One group at a time stands out, and a second press lets it go.
    page.get_by_role("button", name="Low orbits").click()
    settle(page)
    group = page.locator("[data-family=starlink]")
    group.click()
    expect(group).to_have_attribute("aria-pressed", "true")
    page.locator("[data-family=nav]").click()
    expect(group).to_have_attribute("aria-pressed", "false")
    expect(caption).to_contain_text("20,000 km")
    page.locator("[data-family=nav]").click()
    expect(page.locator(".sd-families [aria-pressed=true]")).to_have_count(0)
    # Everything is in one window, and nothing sticks out of it.
    box = page.locator("#desk").bounding_box()
    assert box["y"] + box["height"] <= DESKTOP["height"] + 1, box
    for part in (".sd-place", ".sd-foot"):
        inner = page.locator(part).bounding_box()
        assert inner["y"] + inner["height"] <= box["y"] + box["height"] + 1, (part, inner, box)
    finish(page, "views")


def check_stories(browser: Browser) -> None:
    page = open_page(browser)
    links = page.locator("#sd-list a[href^='#']")
    assert links.count() == 12
    ids = [href[1:] for href in links.evaluate_all("all => all.map((a) => a.getAttribute('href'))")]
    links.first.click()
    for k, name in enumerate(ids):
        story = page.locator(f"#{name}")
        expect(story).to_be_visible()
        expect(page.locator(".sd-story:visible")).to_have_count(1)
        assert page.url.endswith(f"#{name}")
        live = story.locator(".sd-now")
        expect(live).to_be_visible()
        assert len(live.inner_text()) > 20 and not re.search("NaN|undefined|null|no longer", live.inner_text()), (name, live.inner_text())
        assert page.evaluate("document.activeElement.closest('.sd-story')?.id") == name, name
        flags = story.locator(".sd-owner img").evaluate_all("all => Promise.all(all.map(async (img) => { await img.decode(); return img.naturalWidth; }))")
        assert (name == "ring" and not flags) or (flags and set(flags) == {80}), (name, flags)
        page.wait_for_timeout(150)
        if k < 11:
            story.locator(".sd-next").click()
    page.go_back()
    expect(page.locator(f"#{ids[-2]}")).to_be_visible()
    page.locator("#sd-back").click()
    expect(page.locator("#sd-list")).to_be_visible()
    expect(page.locator(".sd-story:visible")).to_have_count(0)
    finish(page, "stories")
    # A story opens by its address, at the top of the page. An unknown one opens the list.
    page = open_page(browser, "#luch-5x")
    expect(page.locator("#luch-5x h2")).to_be_in_viewport()
    expect(page.locator("#luch-5x .sd-now")).to_contain_text("nearest neighbour now is")
    assert page.evaluate("scrollY") == 0
    settle(page)
    before = page.evaluate(PICTURE)
    box = page.locator("#sd-canvas").bounding_box()
    page.mouse.move(box["x"] + 300, box["y"] + 60)
    page.mouse.down()
    page.mouse.move(box["x"] + 150, box["y"] + 60, steps=5)
    page.mouse.up()
    page.wait_for_timeout(300)
    assert page.evaluate(PICTURE)["print"] != before["print"], "the close-up slides"
    finish(page, "story by address")
    for odd in ("#nothing", "#sat-999999999", "#sat-1<b>", "#%E0"):
        page = open_page(browser, odd)
        expect(page.locator("#sd-list")).to_be_visible()
        finish(page, odd)


def check_find(browser: Browser) -> None:
    page = open_page(browser)
    box = page.locator("#sd-q")
    box.fill("hubble")
    page.keyboard.press("ArrowDown")
    expect(page.locator("#sd-found button").first).to_be_focused()
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile("#sat-20580$"))
    expect(page.locator("#sd-one-name")).to_have_text("Hubble Space Telescope")
    facts = page.locator("#sd-one-facts dd").all_inner_texts()
    assert len(facts) == 5 and all(facts) and re.match(r"4\d\d km", facts[0]) and re.search("km/h", facts[1]), facts
    expect(page.locator("#sd-found button")).to_have_count(0)
    # Its owner, with a flag that has loaded.
    owner = page.locator("#sd-one-owner")
    expect(owner).to_have_text(re.compile(r"Owner\s+United States$"))
    assert owner.locator("img").evaluate_all("all => Promise.all(all.map(async (img) => { await img.decode(); return [new URL(img.src).pathname, img.naturalWidth, img.width, img.alt]; }))") == [["/space-desk/flags/us.webp", 80, 20, ""]]
    # Enter takes the best match. One with a story leads to it.
    box.fill("iss")
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile("#sat-25544$"))
    expect(owner.locator("img")).to_have_count(5)
    page.locator("#sd-one-story a").click()
    expect(page.locator("#iss")).to_be_visible()
    expect(page.locator("#iss .sd-owner img")).to_have_count(5)
    box.fill("zzzz")
    expect(page.locator("#sd-found")).to_contain_text("Nothing by that name")
    page.keyboard.press("Escape")
    expect(page.locator("#sd-found li")).to_have_count(0)
    # A dot can be pressed: the picked one is in the middle, so press there.
    page.goto(f"{BASE}/space-desk/#sat-20580")
    settle(page)
    page.locator("#sd-back").click()
    settle(page)
    canvas = page.locator("#sd-canvas").bounding_box()
    page.get_by_role("button", name="Your sky", exact=True).click()
    settle(page)
    for step in range(60):
        page.mouse.click(canvas["x"] + canvas["width"] / 2 - 120 + step * 4, canvas["y"] + canvas["height"] * 0.83)
        if "#sat-" in page.url:
            break
    expect(page.locator("#sd-one")).to_be_visible()
    finish(page, "find")


def check_controls(browser: Browser) -> None:
    page = open_page(browser, timezone_id="Asia/Tokyo")
    expect(page.locator("#sd-place option:checked")).to_have_text("Tokyo")
    expect(page.locator("#sd-guess")).to_have_text("Guessed from your clock.")
    page.locator("#sd-place").select_option(label="Sydney")
    expect(page.locator("#sd-guess")).to_be_empty()
    page.get_by_role("button", name="Your sky", exact=True).click()
    expect(page.locator("#sd-caption")).to_contain_text("above Sydney now")
    page.reload()
    expect(page.locator("#sd-wait")).to_be_hidden(timeout=15000)
    expect(page.locator("#sd-place option:checked")).to_have_text("Sydney")
    assert not [url for url in page.asked if not url.startswith(BASE) and not url.startswith("data:")], "the city stays in the browser"
    # Time: faster, then back to now.
    page.wait_for_timeout(3200)
    clock = page.locator("#sd-clock")
    live = clock.inner_text()
    page.locator("[data-rate='600']").click()
    page.wait_for_timeout(2500)
    fast = clock.inner_text()
    assert fast[:16] != live[:16], (live, fast)
    page.locator("[data-rate='1']").click()
    page.wait_for_timeout(2200)
    # The clock is redrawn once a second, so give it time to catch up at the turn of a minute.
    page.wait_for_function("() => document.querySelector('#sd-clock').innerText.includes(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))", timeout=5000)
    # The globe turns with the arrow keys and by dragging, and the page still scrolls over it.
    canvas = page.locator("#sd-canvas")
    before = page.evaluate(PICTURE)["print"]
    canvas.focus()
    for _ in range(3):
        page.keyboard.press("ArrowRight")
    page.wait_for_timeout(300)
    turned = page.evaluate(PICTURE)["print"]
    assert turned != before
    box = canvas.bounding_box()
    page.mouse.move(box["x"] + 200, box["y"] + 200)
    page.mouse.wheel(0, 300)
    page.wait_for_timeout(300)
    assert page.evaluate("scrollY") > 0, "the wheel scrolls the page"
    page.evaluate("document.querySelector('#theme-toggle, .theme-toggle, [data-theme-toggle]')?.click()")
    finish(page, "controls")


def check_outside(browser: Browser) -> None:
    """Names come from outside: shown as text, never run. And the list may not arrive."""
    def poisoned(page: Page) -> None:
        def answer(route):
            data = json.loads(route.fetch().text())
            names = data["names"].split("\n")
            names[0] = "<img src=x onerror=alert(1)>"
            route.fulfill(json={**data, "names": "\n".join(names)})
        page.route(LIST, answer)
        page.on("dialog", lambda dialog: page.problems.append("a dialog opened"))
    page = open_page(browser, before=poisoned)
    page.locator("#sd-q").fill("onerror")
    button = page.locator("#sd-found button").first
    expect(button).to_contain_text("<img src=x")
    button.click()
    expect(page.locator("#sd-one-name")).to_contain_text("<img src=x")
    assert page.locator(".sd-desk img:not([src^='/space-desk/flags/'])").count() == 0
    finish(page, "names are text")

    page = open_page(browser, "#iss", ready=False, before=lambda page: page.route(LIST, lambda route: route.fulfill(status=503, body="")))
    expect(page.locator("#sd-wait")).to_contain_text("could not be loaded")
    expect(page.locator("#iss h2")).to_be_visible()
    page.locator("#sd-back").click()
    expect(page.locator("#sd-list")).to_be_visible()
    page.locator("#sd-q").fill("iss")
    page.get_by_role("button", name="Your sky", exact=True).click()
    page.wait_for_timeout(400)
    page.problems = [one for one in page.problems if "503" not in one]
    finish(page, "no list")

    # A satellite in a story may leave the list one day.
    def gone(page: Page) -> None:
        def answer(route):
            data = json.loads(route.fetch().text())
            at = data["names"].split("\n").index("ISS (ZARYA)")
            data["id"][at] -= 1
            data["id"][at + 1] += 1
            route.fulfill(json=data)
        page.route(LIST, answer)
    page = open_page(browser, "#iss", before=gone)
    expect(page.locator("#iss .sd-now")).to_contain_text("no longer on the list")
    finish(page, "gone")

    # A list from before owners were added still works, and says nothing about them.
    def plain(page: Page) -> None:
        page.route(LIST, lambda route: route.fulfill(json={key: value for key, value in json.loads(route.fetch().text()).items() if not key.startswith("owner")}))
    page = open_page(browser, "#sat-20580", before=plain)
    expect(page.locator("#sd-one-name")).to_have_text("Hubble Space Telescope")
    expect(page.locator("#sd-one-owner")).to_be_hidden()
    finish(page, "no owners")

    old = "2020-01-01T00:00:00.000Z"
    page = open_page(browser, before=lambda page: page.route(LIST, lambda route: route.fulfill(json={**json.loads(route.fetch().text()), "checked": old})))
    expect(page.locator("#sd-age")).to_contain_text("may be well off")
    finish(page, "old list")


def check_quiet(browser: Browser) -> None:
    page = open_page(browser, reduced_motion="reduce")
    now = page.evaluate("new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })")
    page.wait_for_timeout(300)
    assert now in page.locator("#sd-clock").inner_text(), "with less motion it starts at now"
    page.locator("#sd-list a[href='#ka-sat']").click()
    page.wait_for_timeout(400)
    first = page.evaluate(PICTURE)["print"]
    page.wait_for_timeout(150)
    assert first and page.locator("#ka-sat").is_visible()
    finish(page, "less motion")

    page = open_page(browser, java_script_enabled=False, ready=False)
    assert page.locator(".sd-story:visible").count() == 12, "every story can be read without scripts"
    assert page.locator(".sd-story .sd-sources a").count() >= 12
    finish(page, "no scripts")


def check_phone(browser: Browser) -> None:
    page = open_page(browser, size=PHONE)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    small = page.evaluate("""() => [...document.querySelectorAll('.sd-desk button, .sd-desk a, .sd-desk select, .sd-desk input, .sd-desk summary')].filter((el) => el.checkVisibility())
      .map((el) => [el.textContent.trim().slice(0, 20), el.getBoundingClientRect()]).filter(([, box]) => box.width < 24 || box.height < 24).map(([text]) => text)""")
    assert not small, small
    # The globe stays in sight above the story being read.
    page.locator("#sd-list a[href='#iss']").click()
    page.wait_for_timeout(1900)
    globe, head, header = (page.locator(one).bounding_box() for one in (".sd-stage", "#iss h2", ".site-header"))
    assert head["y"] >= globe["y"] + globe["height"] - 1 and head["y"] < PHONE["height"] - 80, (globe, head)
    assert globe["y"] >= header["y"] + header["height"] - 2, (globe, header)
    page.locator("#sd-back").click()
    page.wait_for_timeout(900)
    expect(page.locator("#sd-list h2")).to_be_in_viewport()
    page.locator("#sd-canvas").tap(position={"x": 180, "y": 150})
    finish(page, "phone")


def check_live(browser: Browser) -> None:
    """On the real address the newer list comes from the data branch, and the site's own copy stands in for it."""
    live = re.sub(r"//[^:/]+", "//paracausaltelemetry.com", BASE)
    policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.github.com https://raw.githubusercontent.com"
    for there in (True, False):
        page = browser.new_context(viewport=DESKTOP, reduced_motion="reduce").new_page()
        page.problems, asked = [], []
        page.on("pageerror", lambda error: page.problems.append(str(error)))
        page.on("console", lambda message: page.problems.append(message.text) if "Security Policy" in message.text else None)

        def answer(route):
            asked.append(route.request.url)
            if not there:
                return route.fulfill(status=404, body="")
            data = json.loads((ROOT / "space-desk/data/satellites.json").read_text(encoding="utf-8"))
            data["names"] = data["names"].replace("ISS (ZARYA)", "FROM THE BRANCH")
            return route.fulfill(json=data, headers={"access-control-allow-origin": "*"})
        page.route("https://raw.githubusercontent.com/**", answer)

        def site(route):
            path = urlparse(route.request.url).path
            file = ROOT / path.strip("/") / ("index.html" if path.endswith("/") else "")
            kind = {".js": "text/javascript", ".html": "text/html; charset=utf-8"}.get(file.suffix) or mimetypes.guess_type(file.name)[0] or "application/octet-stream"
            route.fulfill(body=file.read_bytes(), headers={"content-type": kind, "content-security-policy": policy})
        page.route(f"{live}/**", site)
        page.goto(f"{live}/space-desk/", wait_until="load")
        expect(page.locator("#sd-wait")).to_be_hidden(timeout=15000)
        page.locator("#sd-q").fill("25544")
        expect(page.locator("#sd-found button")).to_have_text("From THE Branch" if there else "International Space Station")
        assert asked == ["https://raw.githubusercontent.com/paracausaltelemetry/paracausaltelemetry.github.io/space-desk-data/satellites.json"], asked
        finish(page, f"live, branch {'there' if there else 'missing'}")


def check_ways_in(browser: Browser) -> None:
    page = browser.new_context(viewport=DESKTOP).new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.goto(f"{BASE}/", wait_until="load")
    page.locator("#launch-space-desk a", has_text="See your sky").click()
    expect(page).to_have_url(re.compile(r"/space-desk/#sky$"))
    expect(page.locator("[data-view=sky]")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#sd-caption")).to_contain_text("above", timeout=15000)
    page.goto(f"{BASE}/field-guides/satcom/")
    page.locator("main a[href='/space-desk/']").first.click()
    expect(page.locator(".sd-desk")).to_be_visible()
    page.keyboard.press("Control+k")
    page.keyboard.type("luch")
    page.wait_for_timeout(400)
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile(r"/space-desk/#luch-5x$"))
    expect(page.locator("#luch-5x h2")).to_be_visible()
    finish(page, "ways in")


JOURNEYS = {
    "views": check_views, "stories": check_stories, "find": check_find, "controls": check_controls,
    "outside": check_outside, "quiet": check_quiet, "phone": check_phone, "live": check_live, "ways-in": check_ways_in,
}


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--host-resolver-rules=MAP paracausaltelemetry.com 127.0.0.1"])
        for journey in sys.argv[1:] or JOURNEYS:
            JOURNEYS[journey](browser)
            print(f"space desk: {journey} ok", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
