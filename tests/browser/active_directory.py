"""Browser journeys for Active Directory (/active-directory/): the five views, with every rule
already checked in tests/active-directory/run.mjs. Run one part with:
python active_directory.py way
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("ACTIVE_DIRECTORY_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = "/active-directory/"
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["The list", "The rules", "The copies", "The neighbours", "The way up"]


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    # A frame's time can be a little before the moment that asked for it. Here it always is.
    context.add_init_script("const own = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (then) => own((time) => then(time - 20));")
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{ROOT}{path}", wait_until="load")
    expect(page.locator("body.dir-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.dir-view:visible [data-part="{name}"]')


def pick(page: Page, name: str, which: str) -> None:
    part(page, name).locator(f'[data-id="{which}"]').click()


def check_list(browser: Browser) -> None:
    """What each person may change is marked, and the record says the same."""
    page = open_page(browser)
    chips = part(page, "map").locator("button")
    solid = part(page, "map").locator("button.is-mine")
    expect(chips).to_have_count(31)
    expect(solid).to_have_count(1)
    expect(solid).to_have_text("Server team")
    pick(page, "who", "p.nair")
    helped = solid.all_inner_texts()
    assert "r.lopez" in helped and "adm.wong" not in helped and "Server team" not in helped, helped
    for one in helped:
        part(page, "map").get_by_role("button", name=one, exact=True).click()
        expect(part(page, "holders").locator(".is-mine")).to_contain_text("p.nair")
    pick(page, "who", "adm.wong")
    expect(solid).to_have_count(31)
    pick(page, "who", "r.lopez")
    for chip in chips.all():
        chip.click()
        expect(chip).to_have_attribute("aria-pressed", "true")
        expect(part(page, "name")).to_have_text(chip.inner_text())
        assert part(page, "fields").locator("dt").count() >= 2, chip.inner_text()
    pick(page, "map", "krbtgt")
    expect(part(page, "fields").locator(".is-hidden, .dir-sealed").first).to_contain_text("Hidden")
    expect(page).to_have_url(re.compile("#list-krbtgt$"))
    finish(page, "the list")


def check_rules(browser: Browser) -> None:
    """One policy wins each setting, the line joins it to the answer, and the two switches move things."""
    page = open_page(browser, "#rules-fs01")
    answers = lambda: [text.split(": ")[-1].strip() for text in part(page, "ends").locator("button").all_text_contents()]
    joined = """() => { const box = document.querySelector('[data-view="rules"] [data-part="drawing"]'), top = box.getBoundingClientRect(); return [...box.querySelectorAll('.is-won')].map((cell) => { const r = cell.getBoundingClientRect(), x = r.left + r.width / 2 - top.left, y = r.bottom - top.top; return [...box.querySelectorAll('svg path')].some((path) => { const p = path.getPointAtLength(0); return Math.abs(p.x - x) < 3 && Math.abs(p.y - y) < 3; }); }); }"""
    assert answers() == ["Off", "5 min", "Blocked", "Off", "12"]
    for target, much in (("ws-0412", 5), ("kiosk1", 6), ("dc1", 5), ("fs01", 6)):
        pick(page, "targets", target)
        expect(part(page, "rows").locator("li")).to_have_count(much)
        for switch in ("enforce", "block", "enforce", "block"):
            part(page, switch).click()
            page.wait_for_timeout(330)
            assert part(page, "rows").locator(".is-won").count() == 5 and all(page.evaluate(joined)), (target, switch, page.evaluate(joined))
    part(page, "enforce").click()
    expect(part(page, "rows").locator("li").last).to_contain_text("Company standard")
    assert answers() == ["On", "15 min", "Blocked", "On", "12"]
    expect(part(page, "title")).to_have_text("Firewall on FS01: on")
    pick(page, "ends", "password")
    expect(part(page, "title")).to_contain_text("Shortest password on FS01: 12")
    part(page, "rows").get_by_role("button", name=re.compile("Old finance app")).click()
    expect(part(page, "title")).to_have_text("Old finance app")
    expect(part(page, "say")).to_contain_text("may change it")
    expect(page).to_have_url(re.compile("#rules-fs01-password$"))
    finish(page, "the rules")


def check_copies(browser: Browser) -> None:
    """What each domain controller says at a moment is what its bar shows there."""
    page = open_page(browser, "#copies-leaver")
    says = lambda: [part(page, "lanes").locator(f'[data-state="{name}"]').inner_text() for name in ("dc1", "dc2", "dc3")]
    assert says() == ["Turned away", "Turned away", "Still lets them in"]
    slider = part(page, "time")
    slider.focus()
    page.keyboard.press("End")
    assert says() == ["Turned away"] * 3
    page.keyboard.press("Home")
    assert says() == ["Turned away", "Still lets them in", "Still lets them in"]
    pick(page, "links", "now")
    page.wait_for_timeout(1700)
    assert says() == ["Turned away"] * 3, says()
    pick(page, "stories", "password")
    expect(part(page, "offices")).to_be_hidden()
    pick(page, "stories", "both")
    pick(page, "links", "slow")
    page.wait_for_timeout(1700)
    ends = says()
    assert len(set(ends)) == 1 and "0199" in ends[0], ends
    part(page, "twice").click()
    page.wait_for_timeout(1700)
    ends = says()
    assert len(set(ends)) == 1 and "0151" in ends[0], ends
    pick(page, "stories", "copy")
    given = part(page, "safe").locator(".is-given")
    for asker, many in (("dc2", 17), ("sync01", 17), ("adm.wong", 17), ("r.lopez", 0)):
        pick(page, "askers", asker)
        expect(given).to_have_count(many)
    pick(page, "stories", "stolen")
    expect(given).to_have_count(17)
    part(page, "kept").click()
    expect(given).to_have_count(3)
    expect(page).to_have_url(re.compile("#copies-stolen$"))
    finish(page, "the copies")


def check_others(browser: Browser) -> None:
    """Every place and every choice: what falls is red, and nothing red points at what stands."""
    page = open_page(browser, "#others-corp")
    states = lambda: {name: page.locator(f'[data-place="{name}"]').get_attribute("class").split("is-")[-1] for name in ("corp", "factory", "partner", "cloud")}
    assert states() == {"corp": "taken", "factory": "all", "partner": "none", "cloud": "all"}
    pick(page, "cloud", "apart")
    pick(page, "back", "off")
    pick(page, "trust", "both")
    for place in ("corp", "factory", "partner", "cloud"):
        page.locator(f'[data-place="{place}"] button').click()
        got = states()
        assert got[place] == "taken", got
        assert (part(page, "lines").locator(".is-red").count() > 0) == any(one in ("all", "some") for one in got.values()), got
    pick(page, "trust", "none")
    page.locator('[data-place="partner"] button').click()
    assert states() == {"corp": "none", "factory": "none", "partner": "taken", "cloud": "none"}
    expect(part(page, "lines").locator(".is-red")).to_have_count(0)
    expect(page).to_have_url(re.compile("#others-partner$"))
    finish(page, "the neighbours")


def check_way(browser: Browser) -> None:
    """The drawing, the numbers and the list are the same way, and cutting it finds the next one."""
    page = open_page(browser, "#way-t.berg")

    def same() -> int:
        steps, numbers = part(page, "steps").locator("li").count(), part(page, "lines").locator(".is-step").count()
        assert steps == numbers, (steps, numbers)
        red = part(page, "bands").locator(".is-red").count()
        assert red == steps + 1 if steps else "No way up" in part(page, "title").inner_text(), (red, steps)
        assert ("is-red" in part(page, "bands").locator('[data-node="corp"]').get_attribute("class")) == bool(steps)
        return steps

    assert same() == 3
    seen = [3]
    while part(page, "steps").locator("li button").count():
        part(page, "steps").locator("li button").first.click()
        seen.append(same())
    assert seen[-1] == 0 and all(b == 0 or b >= a for a, b in zip(seen, seen[1:])), seen
    expect(part(page, "title")).to_be_focused()
    part(page, "undo").click()
    expect(part(page, "undo")).to_be_hidden()
    assert same() == 3
    for start, steps in (("p.nair", 3), ("fs01", 2)):
        pick(page, "starts", start)
        assert same() == steps, start
    for fix in ("top", "apart"):
        pick(page, "fixes", fix)
    assert same() == 0
    expect(page).to_have_url(re.compile("#way-fs01$"))
    finish(page, "the way up")


def check_moving(browser: Browser) -> None:
    """Tabs, addresses, the way back, both themes, and no JavaScript."""
    page = open_page(browser)
    for name in VIEWS:
        page.locator(".dir-tabs").get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".dir-tabs [aria-current]")).to_have_text(name)
        expect(page.locator(".dir-view:visible")).to_have_count(1)
    page.go_back()
    expect(page.locator(".dir-tabs [aria-current]")).to_have_text("The neighbours")
    page.locator('.dir-table a[href$="#copies-copy"]').first.click()
    expect(part(page, "title")).to_have_text("DC1 hands over everything")
    page.goto(f"{BASE}{ROOT}#nothing-here", wait_until="load")
    expect(page.locator(".dir-view:visible")).to_have_count(1)
    finish(page, "moving about")
    page = open_page(browser, "#way", color_scheme="light", reduced_motion="reduce")
    pick(page, "fixes", "rights")
    assert page.evaluate("document.getAnimations().length") == 0
    finish(page, "light, and still")
    context = browser.new_context(java_script_enabled=False)
    plain = context.new_page()
    plain.goto(f"{BASE}{ROOT}", wait_until="load")
    expect(plain.locator(".dir-note")).to_be_visible()
    expect(plain.get_by_role("heading", name="Ones that really happened")).to_be_visible()
    context.close()


# Everything a person can press, and every line of words, at each size.
FAULTS = """() => {
  const faults = [], seen = (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden', wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) faults.push(`page is ${document.documentElement.scrollWidth} wide`);
  for (const node of document.querySelectorAll('.dir-main :is(button, input, summary, a)')) { if (!seen(node)) continue; const r = node.getBoundingClientRect(); if (r.height < 23.5 || r.width < 23.5) faults.push(`small: ${node.textContent || node.id} ${r.width}x${r.height}`); }
  for (const node of document.querySelectorAll('.dir :is(button, b, h3, h4, p, li, dt, dd, th, code, span, em, label, strong)')) { if (!seen(node) || node.closest('.visually-hidden, .dir-bar')) continue; if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') faults.push(`cut: ${node.className} ${node.textContent.slice(0, 40)}`); const r = node.getBoundingClientRect(); if (r.right > wide + 1 || r.left < -1) faults.push(`off the side: ${node.textContent.slice(0, 40)}`); }
  for (const [one, inside] of [['.dir-band li', 'span'], ['.dir-says, .dir-ends button', null], ['.dir-safe li', 'span']]) for (const box of document.querySelectorAll(one)) { if (!seen(box)) continue; const words = document.createRange(); const hidden = box.querySelector(':scope > .visually-hidden'); words.selectNodeContents(inside ? box.querySelector(inside) : box); if (hidden) words.setStartAfter(hidden); const a = [...words.getClientRects()].filter((x) => x.width > 2), b = box.getBoundingClientRect(); if (a.some((x) => x.left < b.left - 0.5 || x.right > b.right + 0.5)) faults.push(`over the edge: ${box.textContent}`); }
  const names = [...document.querySelectorAll('.dir-axis span')].filter(seen).map((node) => node.getBoundingClientRect()); names.forEach((a, i) => { const b = names[i + 1]; if (b && a.right > b.left) faults.push('the times run into each other'); });
  const rows = [...document.querySelectorAll('.dir-lane:not(.is-axis):not(.is-time)')].filter(seen); for (const row of rows) { const a = row.querySelector('h3').getBoundingClientRect(), b = row.querySelector('[data-state]').getBoundingClientRect(), c = row.querySelector('.dir-bar').getBoundingClientRect(); if (a.bottom > c.top + 1 && a.right > c.left) faults.push('a name is over its bar'); if (a.right > b.left && a.bottom > b.top && b.bottom > a.top) faults.push('a name runs into what it says'); }
  return faults;
}"""


def check_size(browser: Browser, size: dict) -> None:
    page = open_page(browser, "", size)
    # Linux sets the words a little wider than Windows does.
    page.add_style_tag(content="body { letter-spacing: 0.012em; }")
    groups = "[data-part='who'], [data-part='targets'], [data-part='stories'], [data-part='askers'], [data-part='starts'], [data-part='trust']"
    for tab in VIEWS:
        page.locator(".dir-tabs").get_by_role("link", name=tab, exact=True).click()
        for one in page.locator(f".dir-view:visible :is({groups}) button").all():
            if not one.is_visible():
                continue
            one.click()
            faults = page.evaluate(FAULTS)
            assert not faults, (size, tab, one.inner_text(), faults[:6])
            for switch in page.locator(".dir-view:visible .dir-choices .dir-switch, .dir-view:visible .dir-told .dir-switch").all():
                if switch.is_visible():
                    switch.click()
                    faults = page.evaluate(FAULTS)
                    assert not faults, (size, tab, one.inner_text(), switch.inner_text(), faults[:6])
        if tab == "The list":
            for which in ("r.lopez", "corp", "f-office", "svc-backup"):
                pick(page, "map", which)
                faults = page.evaluate(FAULTS)
                assert not faults, (size, which, faults[:6])
        if tab == "The copies":
            for story in ("copy", "stolen", "both", "leaver"):
                pick(page, "stories", story)
                faults = page.evaluate(FAULTS)
                assert not faults, (size, story, faults[:6])
    finish(page, str(size))


CHECKS = {
    "list": check_list, "rules": check_rules, "copies": check_copies, "others": check_others, "way": check_way, "moving": check_moving,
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
