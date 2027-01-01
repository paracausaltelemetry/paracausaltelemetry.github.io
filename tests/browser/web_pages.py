"""Browser journeys for how a web page works (/web-pages/): the five views, with every rule already checked in
tests/web-pages/run.mjs, and put to a real browser in web_pages_real.py. Run one part with: python web_pages.py sites
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("WEB_PAGES_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = "/web-pages/"
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["Opening a page", "Who checks", "From another site", "A stranger's script", "What the site says"]


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    # A frame's time can be a little before the moment that asked for it. Here it always is.
    context.add_init_script("const own = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (then) => own((time) => then(time - 20));")
    page = context.new_page()
    page.set_default_timeout(8000)
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{ROOT}{path}", wait_until="load")
    expect(page.locator("body.web-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.web-view:visible [data-part="{name}"]')


def pick(page: Page, name: str, which: str) -> None:
    part(page, name).locator(f'[data-id="{which}"]').click()


def flip(page: Page, which: str) -> None:
    page.locator(f'.web-view:visible button[data-flip="{which}"]').click()


def at(page: Page, when: int) -> None:
    part(page, "time").evaluate("(node, when) => { node.value = when; node.dispatchEvent(new Event('input')); }", when)


def check_load(browser: Browser) -> None:
    """The line, the bars and the small page say the same, at every moment."""
    page = open_page(browser)
    expect(part(page, "play")).to_have_text("Pause")
    expect(part(page, "play")).to_have_text("Play again", timeout=12000)
    expect(part(page, "now")).to_contain_text("That is all of it.")
    part(page, "play").click()
    expect(part(page, "play")).to_have_text("Pause")
    part(page, "play").click()
    expect(part(page, "play")).to_have_text("Play")
    window, button = part(page, "window"), page.locator(".web-button").first
    for when, there in ((0, False), (945, False), (950, True)):
        at(page, when)
        assert window.locator(".web-shop-words").is_visible() == there, when
    look = "node => [getComputedStyle(node).backgroundColor, getComputedStyle(node).fontFamily]"
    before = button.evaluate(look)
    at(page, 1260)
    after = button.evaluate(look)
    assert before[0] != after[0] and "Georgia" in before[1] and "Georgia" not in after[1], (before, after)
    # The end of a bar is where the line stands when that file has come.
    for name, when in (("photo", 1093), ("style", 950), ("pay", 687)):
        at(page, when)
        row = part(page, "files").locator(f'[data-id="{name}"]')
        ends = row.evaluate("node => { const lane = node.querySelector('.web-lane'), box = lane.getBoundingClientRect(), bar = lane.querySelector('.is-come').getBoundingClientRect(); return [bar.right - box.left, parseFloat(getComputedStyle(lane, '::after').left)]; }")
        assert abs(ends[0] - ends[1]) < 2.6, (name, ends)
    thumb = page.evaluate("() => { const input = document.querySelector('#web-time').getBoundingClientRect(), lane = document.querySelector('.web-lane').getBoundingClientRect(); return [input.left + 12 - lane.left, input.right - 12 - lane.right]; }")
    assert max(map(abs, thumb)) < 1.5, thumb
    flip(page, "slow"); flip(page, "wait")
    expect(part(page, "title")).to_contain_text("after 3.")
    expect(part(page, "say")).to_contain_text("another company's script")
    flip(page, "others")
    expect(page.locator('.web-view:visible [data-flip="slow"]')).to_be_disabled()
    expect(part(page, "files").locator("button:visible")).to_have_count(6)
    expect(part(page, "told")).to_contain_text("One company was asked")
    flip(page, "again")
    expect(page.locator(".web-lane em:visible")).to_have_count(4)
    pick(page, "files", "basket")
    expect(part(page, "from")).to_have_text("https://shop.example/basket")
    expect(page).to_have_url(re.compile("#load-basket$"))
    finish(page, "opening a page")


def check_checks(browser: Browser) -> None:
    """What was changed gets through, and the one check that is missing stops it."""
    page = open_page(browser, "#checks")
    for name, need in (("price", "price"), ("number", "amount"), ("points", "points"), ("order", "owner"), ("remove", "role")):
        pick(page, "tries", name)
        expect(part(page, "sent").locator(".is-changed")).to_have_count(1)
        expect(part(page, "receipt")).to_have_class(re.compile("is-bad"))
        expect(part(page, "checks").locator(".is-missing")).to_have_attribute("data-flip", need)
        flip(page, need)
        expect(part(page, "receipt")).not_to_have_class(re.compile("is-bad"))
        expect(part(page, "missing")).to_be_hidden()
        flip(page, need)
    pick(page, "tries", "none")
    expect(part(page, "sent").locator(".is-changed")).to_have_count(0)
    expect(part(page, "answer")).to_have_text("Sold")
    box = page.get_by_label("What is sent as number")
    box.fill("")
    box.press_sequentially("-3")
    expect(box).to_be_focused()
    expect(part(page, "title")).to_have_text("The shop pays you £27.00")
    box.fill("two")
    expect(part(page, "answer")).to_have_text("Breaks")
    pick(page, "tries", "order")
    page.get_by_label("The number in the address").fill("1042")
    expect(part(page, "title")).to_have_text("Your own order")
    finish(page, "who checks")


def check_sites(browser: Browser) -> None:
    """The pipes, the answers and the words agree, for every request."""
    page = open_page(browser, "#sites")
    expect(part(page, "title")).to_have_text("The stranger has your account")
    told = """() => { const view = document.querySelector('[data-view=sites]'), state = (id) => /is-(past|stop|none)/.exec(view.querySelector(`[data-track=${id}]`).className)[1], rows = [...view.querySelectorAll('[data-part=steps] > div')].map((row) => [row.querySelector('dt').firstChild.data, row.querySelector('b').textContent]); return { sent: state('sent'), cookie: state('cookie'), read: state('read'), rows, bad: view.querySelector('[data-part=trip]').classList.contains('is-bad') }; }"""
    for start in ("stranger", "blog", "own"):
        pick(page, "froms", start)
        for what in ("form", "link", "frame", "picture", "read", "write"):
            pick(page, "asks", what)
            got = page.evaluate(told)
            rows = {name.split(" ")[-1].rstrip("?") if "answer" in name else name.split(" ")[1]: yes for name, yes in got["rows"]}
            assert (rows["it"] == "Yes") == (got["sent"] == "past"), got
            if got["sent"] == "past":
                assert (rows["your"] == "Yes") == (got["cookie"] == "past") and (rows["answer"] == "Yes") == (got["read"] == "past"), got
            else:
                assert got["cookie"] == got["read"] == "none" and len(got["rows"]) == 1, got
            assert start == "stranger" or not got["bad"], got
    pick(page, "froms", "stranger"); pick(page, "asks", "form")
    for group, which in (("browsers", "chrome"), ("cookies", "strict")):
        pick(page, group, which)
        expect(part(page, "trip")).not_to_have_class(re.compile("is-bad"))
        pick(page, "browsers", "safari")
    pick(page, "cookies", "none")
    expect(part(page, "trip")).to_have_class(re.compile("is-bad"))
    flip(page, "asks")
    expect(part(page, "title")).to_have_text("Sent, and refused")
    pick(page, "asks", "read"); pick(page, "browsers", "chrome"); pick(page, "readers", "named")
    expect(part(page, "title")).to_have_text("The stranger reads your orders")
    pick(page, "asks", "frame"); flip(page, "frames")
    expect(part(page, "title")).to_have_text("An empty frame")
    finish(page, "from another site")


def check_stranger(browser: Browser) -> None:
    """What is typed is shown, read and judged, and never run, fetched or made part of the page."""
    page = open_page(browser, "#stranger")
    asked = []
    page.on("request", lambda request: asked.append(request.url))
    expect(part(page, "title")).to_have_text("It runs for everybody who looks")
    for which in ("some", "all", "clean"):
        pick(page, "ways", which)
        expect(part(page, "reach").locator(".is-bad")).to_have_count(0)
    pick(page, "ways", "raw")
    expect(part(page, "reach").locator(".is-bad")).to_have_count(4)
    flip(page, "http")
    expect(part(page, "reach").locator(".is-bad")).to_have_count(3)
    flip(page, "policy")
    expect(part(page, "tree").locator(".is-held")).to_have_count(1)
    flip(page, "policy")
    for text in ("<img src=/nope.gif onerror='window.ran = 1'><script>window.ran = 1</script>", "<svg onload='window.ran = 1'><iframe srcdoc='<script>parent.ran = 1</script>'></iframe>", "<a href='javascript:window.ran=1'>x</a><form action=https://free-mugs.example/><input name=p autofocus onfocus='window.ran = 1'><button>go</button></form><style>body{display:none}</style>", "</p></div></section><h1>out", "<b>" * 130):
        part(page, "typed").fill(text)
        for which in ("raw", "some", "all", "clean"):
            pick(page, "ways", which)
        assert page.evaluate("window.ran") is None, text
        assert page.evaluate("document.querySelectorAll('[data-part=seen] :is(img, script, iframe, a, form, input, button, svg, style), [data-part=tree] :is(img, script, iframe, a, form, input, svg, style), [data-part=line] :not(code, mark)').length") == 0, text
        expect(page.locator("h1")).to_have_count(1)
    pick(page, "places", "box")
    expect(part(page, "typed")).to_have_value('" autofocus onfocus="hello()')
    pick(page, "ways", "some")
    expect(part(page, "title")).to_have_text("It runs for everybody who looks")
    pick(page, "ways", "all")
    expect(part(page, "title")).to_have_text("It is only text")
    assert not [url for url in asked if not url.startswith(f"{BASE}/")] and not [url for url in asked if "nope" in url], asked
    for which, many in (("page", 4), ("hash", 0), ("frame", 0), ("gone", 0)):
        pick(page, "lets", which)
        expect(part(page, "paying").locator("li.is-bad")).to_have_count(many)
    expect(part(page, "guest")).to_be_hidden()
    finish(page, "a stranger's script")


def check_says(browser: Browser) -> None:
    """The examples, something pasted, and the lines that this site really sent."""
    page = open_page(browser, "#says")
    rows = part(page, "rows").locator("li")
    for which, many in (("careful", 0), ("looks", 6), ("bare", 5)):
        pick(page, "examples", which)
        expect(part(page, "rows").locator(".is-open")).to_have_count(many)
    box = part(page, "pasted")
    box.fill("Cookie: session=abc")
    expect(part(page, "title")).to_have_text("This cannot be read")
    expect(part(page, "would")).to_be_hidden()
    box.fill("default-src 'self'; script-src 'self' https://cdn.example")
    expect(rows).to_have_count(1)
    part(page, "to").fill("https://cdn.example/a.js")
    expect(part(page, "yes")).to_have_text("Yes.")
    part(page, "kind").select_option("picture")
    expect(part(page, "yes")).to_have_text("No.")
    part(page, "to").fill("http://")
    expect(part(page, "because")).to_have_text("That is not an address.")
    box.fill("x-test: <img src=x onerror=window.ran=1>\nset-cookie: <b>a</b>=1; Secure")
    assert page.evaluate("window.ran") is None and page.locator(".web-rows :is(img)").count() == 0
    box.fill("")
    expect(part(page, "title")).to_have_text("Nothing to read yet")
    page.route("**/web-pages/", lambda route: route.fulfill(status=200, headers={"x-content-type-options": "nosniff", "content-security-policy": "script-src 'self'; frame-ancestors 'none'"}, body="") if route.request.method == "HEAD" else route.fallback())
    pick(page, "examples", "this")
    expect(part(page, "rows").locator(".is-shut")).to_have_count(4)
    expect(box).to_have_value(re.compile("nosniff"))
    page.wait_for_timeout(400)
    assert page.url.endswith("#says"), page.url
    finish(page, "what the site says")


def check_moving(browser: Browser) -> None:
    """Tabs, addresses, the way back, both themes, and no JavaScript."""
    page = open_page(browser)
    for name in VIEWS:
        page.locator(".web-tabs").get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".web-tabs [aria-current]")).to_have_text(name)
        expect(page.locator(".web-view:visible")).to_have_count(1)
    page.go_back()
    expect(page.locator(".web-tabs [aria-current]")).to_have_text("A stranger's script")
    page.locator('.web-table a[href$="#checks-order"]').first.click()
    expect(part(page, "title")).to_have_text("Somebody else's order")
    page.goto(f"{BASE}{ROOT}#nothing-here", wait_until="load")
    expect(page.locator(".web-view:visible")).to_have_count(1)
    finish(page, "moving about")
    page = open_page(browser, "#let", color_scheme="light", reduced_motion="reduce")
    expect(page.locator(".web-tabs [aria-current]")).to_have_text("A stranger's script")
    expect(page.get_by_role("heading", name="And a script that was let in")).to_be_in_viewport()
    page.locator(".web-tabs").get_by_role("link", name="Opening a page").click()
    expect(part(page, "now")).to_contain_text("That is all of it.")
    assert page.evaluate("document.getAnimations().length") == 0
    finish(page, "light, and still")
    context = browser.new_context(java_script_enabled=False)
    plain = context.new_page()
    plain.goto(f"{BASE}{ROOT}", wait_until="load")
    expect(plain.locator(".web-note")).to_be_visible()
    expect(plain.get_by_role("heading", name="Ones that really happened")).to_be_visible()
    context.close()


# Everything a person can press, and every line of words, at each size.
FAULTS = """() => {
  const faults = [], seen = (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden', wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) faults.push(`page is ${document.documentElement.scrollWidth} wide`);
  for (const node of document.querySelectorAll('.web-main :is(button, textarea, summary, a, input, select)')) { if (!seen(node)) continue; const r = node.getBoundingClientRect(); if (r.height < 23.5 || r.width < 23.5) faults.push(`small: ${node.textContent || node.id} ${r.width}x${r.height}`); }
  const quiet = (node) => getComputedStyle(node).clipPath !== 'none' || node.closest('.visually-hidden, .web-table thead') || (node.parentElement && getComputedStyle(node.parentElement).clipPath !== 'none');
  for (const node of document.querySelectorAll('.web :is(button, b, h3, h4, p, li, dt, dd, code, span, strong, small, em)')) { if (!seen(node) || quiet(node)) continue; if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') faults.push(`cut: ${node.className} ${node.textContent.slice(0, 40)}`); const r = node.getBoundingClientRect(); if (r.right > wide + 1 || r.left < -1) faults.push(`outside: ${node.textContent.slice(0, 40)}`); }
  // Words may not leave the box that they are in.
  for (const box of document.querySelectorAll('.web :is(.web-file, .web-play, .web-button, .web-page button, .web-sent p, .web-pick button, .web-receipt, .web-end, .web-gate, .web-steps > div, .web-tree p, .web-seen, .web-reach li, .web-paying li, .web-guest, .web-rows li, .web-tabs a)')) { if (!seen(box)) continue; const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), a = []; while (walk.nextNode()) { if (quiet(walk.currentNode.parentElement)) continue; const words = document.createRange(); words.selectNodeContents(walk.currentNode); a.push(...[...words.getClientRects()].filter((r) => r.width > 1.5)); } const b = box.getBoundingClientRect(); if (a.some((r) => r.left < b.left - 2 || r.right > b.right + 2 || r.bottom > b.bottom + 3 || r.top < b.top - 3)) faults.push(`spills: ${box.textContent.slice(0, 40)}`); }
  const apart = (all, what) => { const boxes = [...document.querySelectorAll(all)].filter((node) => seen(node) && !quiet(node)).map((node) => [node, node.getBoundingClientRect()]); boxes.forEach(([x, a], i) => boxes.slice(i + 1).forEach(([y, b]) => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) faults.push(`over each other: ${x.textContent.slice(0, 20)} and ${y.textContent.slice(0, 20)}`); })); };
  apart('.web-end, .web-gate, .web-tracks > h3'); apart('.web-steps > div, .web-sets > *'); apart('.web-three > div, .web-reach li'); apart('.web-page button > *'); apart('.web-rows h4 > *, .web-rows p'); apart('.web-window, .web-fall, .web-told');
  // The seconds under the bars may not run together, and the pipes end at the boxes.
  const marks = [...document.querySelectorAll('.web-ticks span')].filter(seen).map((node) => node.getBoundingClientRect()); marks.forEach((a, i) => { if (i && a.left < marks[i - 1].right + 2) faults.push('two marks run together'); });
  const [page, shop] = ['.web-end.is-page', '.web-end.is-shop'].map((one) => document.querySelector(one).getBoundingClientRect()); if (page.width) for (const track of document.querySelectorAll('.web-track')) { const [a, b] = [...track.querySelectorAll('.web-run')].map((one) => one.getBoundingClientRect()), across = page.right < shop.left; const ends = across ? [a.left - page.right, b.right - shop.left] : [a.top - page.bottom, b.bottom - shop.top]; if (ends.some((gap) => Math.abs(gap) > 2)) faults.push(`a pipe ends in the air: ${track.dataset.track} ${ends}`); }
  return faults;
}"""


def check_size(browser: Browser, size: dict) -> None:
    page = open_page(browser, "", size, reduced_motion="reduce")
    # Linux sets the words a little wider than Windows does.
    page.add_style_tag(content="body { letter-spacing: 0.012em; }")
    presses = {"Opening a page": "[data-part='how'], [data-part='files']", "Who checks": ".web-hands", "From another site": ".web-choices, .web-sets", "A stranger's script": ".web-choices", "What the site says": ".web-choices"}
    for tab in VIEWS:
        page.locator(".web-tabs").get_by_role("link", name=tab, exact=True).click()
        many = page.locator(f".web-view:visible :is({presses[tab]}) button")
        k = -1
        while (k := k + 1) < many.count():  # some of them come and go as others are pressed
            if not many.nth(k).is_enabled() or not many.nth(k).is_visible():
                continue
            many.nth(k).click()
            faults = page.evaluate(FAULTS)
            assert not faults, (size, tab, many.nth(k).inner_text(), faults[:6])
    finish(page, str(size))


CHECKS = {
    "load": check_load, "checks": check_checks, "sites": check_sites, "stranger": check_stranger, "says": check_says, "moving": check_moving,
    "phone": lambda b: check_size(b, PHONE), "small": lambda b: check_size(b, {"width": 320, "height": 700}), "middle": lambda b: check_size(b, {"width": 640, "height": 900}),
    "tablet": lambda b: check_size(b, {"width": 768, "height": 1024}), "narrow": lambda b: check_size(b, {"width": 1000, "height": 800}), "laptop": lambda b: check_size(b, {"width": 1340, "height": 800}), "wide": lambda b: check_size(b, {"width": 1920, "height": 1080}),
}


def main() -> None:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"PASS {name}")
        browser.close()


if __name__ == "__main__":
    main()
