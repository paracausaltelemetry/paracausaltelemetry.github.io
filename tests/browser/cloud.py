"""Browser journeys for the cloud (/cloud/): the five views, with every rule already checked in
tests/cloud/run.mjs. Run one part with: python cloud.py stolen
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("CLOUD_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = "/cloud/"
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["Whose job", "Who may do what", "Left open", "A stolen key", "What is written down"]


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{ROOT}{path}", wait_until="load")
    expect(page.locator("body.cloud-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.cloud-view:visible [data-part="{name}"]')


def pick(page: Page, name: str, which: str) -> None:
    part(page, name).locator(f'[data-id="{which}"]').click()


def flip(page: Page, which: str) -> None:
    page.locator(f'.cloud-view:visible button[data-flip="{which}"]').click()


def check_job(browser: Browser) -> None:
    """The row that is picked says the same as the words beside it."""
    page = open_page(browser)
    rows = part(page, "stacks").locator("button")
    expect(rows).to_have_count(9)
    seen = []
    for k in range(9):
        rows.nth(k).click()
        words = rows.nth(k).locator("i span").all_inner_texts()
        many = words.count("Yours")
        seen.append(many)
        assert words == ["Yours"] * many + ["Theirs"] * (4 - many), words
        expect(part(page, "parts").locator("div")).to_have_count(1 if many == 4 else 2)
        expect(part(page, "stacks").locator('[aria-pressed="true"]')).to_have_count(1)
    assert seen == [4, 4, 4, 3, 2, 2, 1, 1, 1], seen
    expect(page).to_have_url(re.compile("#job-building$"))
    pick(page, "stacks", "settings")
    part(page, "more").get_by_role("link").click()
    expect(page.locator(".cloud-tabs [aria-current]")).to_have_text("Left open")
    finish(page, "whose job")


def check_rights(browser: Browser) -> None:
    """A request goes as far as the gate that stops it, and the policy of any gate can be read."""
    page = open_page(browser, "#rights-server-read")
    gates = page.locator(".cloud-gate")
    answer = part(page, "short")
    past = lambda: [("is-past" in gates.nth(k).get_attribute("class")) for k in range(4)]
    expect(answer).to_have_text("Allowed")
    assert past() == [True] * 4
    pick(page, "asks", "wipe")
    expect(answer).to_have_text("Refused")
    assert past() == [True, True, False, False], past()
    expect(page.locator(".cloud-gate.is-stop")).to_have_count(1)
    pick(page, "people", "dev")
    expect(answer).to_have_text("Allowed")
    flip(page, "keep")
    expect(answer).to_have_text("Refused")
    expect(part(page, "text").locator("pre.is-here")).to_contain_text('"Deny"')
    flip(page, "keep")
    pick(page, "asks", "rights")
    flip(page, "ceiling")
    expect(page.locator(".cloud-gate.is-stop")).to_have_attribute("data-gate", "ceiling")
    pick(page, "people", "books")
    pick(page, "asks", "read")
    expect(answer).to_have_text("Refused")
    flip(page, "share")
    expect(answer).to_have_text("Allowed")
    page.get_by_role("button", name="The company's limits").click()
    expect(part(page, "paper")).to_have_text("The company's limits")
    expect(page).to_have_url(re.compile("#rights-books-read$"))
    # The reader: the examples, one that is typed, one that is broken, and one with a key in it.
    for button in part(page, "examples").locator("button").all():
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        assert part(page, "plain").locator("ol > li").count() >= 1
        assert not re.search("undefined|null|false", part(page, "plain").inner_text()), button.inner_text()
    typed = part(page, "typed")
    typed.fill('{"Statement":{"Effect":"Allow","Principal":"*","Action":"s3:GetObject","Resource":"arn:aws:s3:::<img src=x onerror=alert(1)>/*"}}')
    expect(part(page, "plain")).to_contain_text("Anybody on the internet may do this")
    assert part(page, "plain").locator("img").count() == 0
    typed.fill('{"Statement":')
    expect(part(page, "plain").locator("ol")).to_have_count(0)
    typed.fill("")
    expect(part(page, "plain")).to_have_text("Nothing to read yet.")
    assert "Statement" not in page.url
    finish(page, "who may do what")


def check_open(browser: Browser) -> None:
    """What is drawn red is what gets in, and the guard that stops it is where the lane ends."""
    page = open_page(browser, "#open-file")
    ends = lambda: part(page, "lanes").locator("[data-end]").all_inner_texts()
    same = """() => [...document.querySelectorAll('[data-try]')].every((button) => { const id = button.dataset.try, cells = [...document.querySelectorAll(`[data-cell$=" ${id}"]`)], stops = cells.filter((cell) => cell.classList.contains('is-stop')); const end = document.querySelector(`[data-end="${id}"]`).classList.contains('is-in'); return end ? !stops.length && cells.every((cell) => cell.classList.contains('is-through')) : stops.length === 1; })"""
    assert ends() == ["Stopped", "Stopped", "Gets in"]
    page.locator('button[data-start="old"]').click()
    assert ends() == ["Gets in"] * 3, ends()
    for guard, left in (("lists", 2), ("block", 1), ("short", 0)):
        flip(page, guard)
        expect(page.locator(f'button[data-flip="{guard}"]:visible')).to_be_focused()
        assert ends().count("Gets in") == left and page.evaluate(same), (guard, ends())
    for thing, hurry in (("database", "Works"), ("supplier", "Works")):
        pick(page, "things", thing)
        assert ends() == ["Works"] + ["Stopped"] * (len(ends()) - 1) and page.evaluate(same), (thing, ends())
        part(page, "starts").locator("button").nth(1).click()
        assert ends()[0] == hurry and "Gets in" in ends() and page.evaluate(same), (thing, ends())
    page.locator('button[data-try="inside"]').click()
    expect(part(page, "try")).to_contain_text("supplier")
    flip(page, "gone")
    assert set(ends()) == {"Stopped"}
    expect(page).to_have_url(re.compile("#open-supplier$"))
    finish(page, "left open")


def check_stolen(browser: Browser) -> None:
    """The lines end at what is open, and the bars at what is over."""
    page = open_page(browser, "#stolen-code")
    things = page.locator(".cloud-things li.is-in")
    lines = part(page, "lines").locator("path")
    touch = """() => { const map = document.querySelector('.cloud-map'), top = map.getBoundingClientRect(), paths = [...map.querySelectorAll('svg path:not(.is-step)')]; return [...map.querySelectorAll('li.is-in')].every((thing) => { const r = thing.getBoundingClientRect(); return paths.filter((path) => { const p = path.getPointAtLength(path.getTotalLength()); return Math.abs(p.x - (r.left - top.left)) < 2 && p.y > r.top - top.top && p.y < r.bottom - top.top; }).length === 1; }); }"""
    expect(things).to_have_count(7)
    expect(lines).to_have_count(8)
    assert page.evaluate(touch)
    flip(page, "pass")
    expect(part(page, "steps")).to_contain_text("The website")
    assert page.evaluate(touch)
    flip(page, "tight")
    expect(things).to_have_count(1)
    expect(part(page, "steps").locator("div")).to_have_count(0)
    flip(page, "tight")
    flip(page, "pass")
    over = part(page, "bars").locator("li.is-over")
    for step, ended in (("password", 0), ("off", 1), ("refuse", 2), ("revoke", 3), ("clean", 5)):
        flip(page, step)
        expect(over).to_have_count(ended)
    expect(part(page, "left")).to_have_text("Nothing of theirs works any more")
    pick(page, "keys", "server")
    expect(things).to_have_count(4)
    expect(over).to_have_count(0)
    pick(page, "keys", "laptop")
    expect(things).to_have_count(7)
    page.wait_for_timeout(500)
    wide = [part(page, "bars").locator("em").nth(k).bounding_box()["width"] for k in range(3)]
    assert wide[0] < wide[1] < wide[2], wide
    flip(page, "tight")
    expect(page.locator('.cloud-view:visible button[data-flip="clean"]')).to_be_disabled()
    expect(page).to_have_url(re.compile("#stolen-laptop$"))
    finish(page, "a stolen key")


def check_log(browser: Browser) -> None:
    """What is hatched is found nowhere, and the number in the words is the number of the others."""
    page = open_page(browser, "#log")
    rows = part(page, "hour").locator("button")
    names = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "All"]
    expect(rows).to_have_count(10)
    for step in ("", "trail", "files", "above", "network", "alarm"):
        if step:
            flip(page, step)
        for when in ("late", "week"):
            pick(page, "when", when)
            lost = part(page, "hour").locator("button.is-lost").count()
            expect(part(page, "title")).to_contain_text(names[10 - lost])
            assert lost == sum(rows.nth(k).locator("i.is-there").count() == 0 for k in range(10)), (step, when)
    assert lost == 2, lost
    flip(page, "trail")
    for other in ("files", "above"):
        expect(page.locator(f'button[data-flip="{other}"]:visible')).to_have_attribute("aria-pressed", "false")
    pick(page, "hour", "user")
    expect(part(page, "real")).to_contain_text("CreateUser")
    expect(page).to_have_url(re.compile("#log-user$"))
    finish(page, "what is written down")


def check_moving(browser: Browser) -> None:
    """Tabs, addresses, the way back, both themes, and no JavaScript."""
    page = open_page(browser)
    for name in VIEWS:
        page.locator(".cloud-tabs").get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".cloud-tabs [aria-current]")).to_have_text(name)
        expect(page.locator(".cloud-view:visible")).to_have_count(1)
    page.go_back()
    expect(page.locator(".cloud-tabs [aria-current]")).to_have_text("A stolen key")
    page.locator('.cloud-table a[href$="#open-supplier"]').first.click()
    expect(part(page, "title")).to_have_text("Only the supplier gets in")
    page.goto(f"{BASE}{ROOT}#nothing-here", wait_until="load")
    expect(page.locator(".cloud-view:visible")).to_have_count(1)
    finish(page, "moving about")
    page = open_page(browser, "#read", color_scheme="light", reduced_motion="reduce")
    expect(page.locator(".cloud-tabs [aria-current]")).to_have_text("Who may do what")
    expect(page.get_by_role("heading", name="Read one of yours")).to_be_in_viewport()
    assert page.evaluate("document.getAnimations().length") == 0
    finish(page, "light, and still")
    context = browser.new_context(java_script_enabled=False)
    plain = context.new_page()
    plain.goto(f"{BASE}{ROOT}", wait_until="load")
    expect(plain.locator(".cloud-note")).to_be_visible()
    expect(plain.get_by_role("heading", name="Ones that really happened")).to_be_visible()
    context.close()


# Everything a person can press, and every line of words, at each size.
FAULTS = """() => {
  const faults = [], seen = (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden', wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) faults.push(`page is ${document.documentElement.scrollWidth} wide`);
  for (const node of document.querySelectorAll('.cloud-main :is(button, textarea, summary, a)')) { if (!seen(node)) continue; const r = node.getBoundingClientRect(); if (r.height < 23.5 || r.width < 23.5) faults.push(`small: ${node.textContent || node.id} ${r.width}x${r.height}`); }
  const quiet = (node) => getComputedStyle(node).clipPath !== 'none' || node.closest('.visually-hidden, .cloud-table thead') || (node.parentElement && getComputedStyle(node.parentElement).clipPath !== 'none');
  for (const node of document.querySelectorAll('.cloud :is(button, b, h3, h4, p, li, dt, dd, code, span, strong, small, em)')) { if (!seen(node) || quiet(node)) continue; if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') faults.push(`cut: ${node.className} ${node.textContent.slice(0, 40)}`); const r = node.getBoundingClientRect(); if (r.right > wide + 1 || r.left < -1) faults.push(`outside: ${node.textContent.slice(0, 40)}`); }
  // Words may not leave the box that they are in.
  for (const box of document.querySelectorAll('.cloud :is(.cloud-heads > div, .cloud-what, .cloud-layer i, .cloud-gate, .cloud-says, .cloud-answer b, .cloud-try, .cloud-guard, .cloud-end, .cloud-card, .cloud-things li, .cloud-tops span, .cloud-pick button, .cloud-marks span, .cloud-tabs a)')) { if (!seen(box)) continue; const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), a = []; while (walk.nextNode()) { if (quiet(walk.currentNode.parentElement)) continue; const words = document.createRange(); words.selectNodeContents(walk.currentNode); a.push(...[...words.getClientRects()].filter((r) => r.width > 1.5)); } const b = box.getBoundingClientRect(); if (a.some((r) => r.left < b.left - 2 || r.right > b.right + 2 || r.bottom > b.bottom + 3 || r.top < b.top - 3)) faults.push(`spills: ${box.textContent.slice(0, 40)}`); }
  const apart = (all, what) => { const boxes = [...document.querySelectorAll(all)].filter((node) => seen(node) && !quiet(node)).map((node) => [node, node.getBoundingClientRect()]); boxes.forEach(([x, a], i) => boxes.slice(i + 1).forEach(([y, b]) => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) faults.push(`over each other: ${x.textContent.slice(0, 20)} and ${y.textContent.slice(0, 20)}`); })); };
  apart('.cloud-try, .cloud-guard, .cloud-end, .cloud-goal'); apart('.cloud-card, .cloud-things li'); apart('.cloud-heads > div'); apart('.cloud-gate > :not(.cloud-wire)');
  // The words of the time marks: a row of them may not run together.
  const marks = [...document.querySelectorAll('.cloud-marks span')].filter(seen).map((node) => { const words = document.createRange(); words.selectNodeContents(node); return words.getBoundingClientRect(); }); marks.forEach((a, i) => { if (i && a.left < marks[i - 1].right + 2) faults.push('two marks run together'); });
  // A bar is never hidden by the strip above it.
  for (const cell of document.querySelectorAll('.cloud-cell:is(.is-shut, .is-open)')) { if (!seen(cell)) continue; const guard = document.querySelector(`.cloud-guard[data-flip="${cell.dataset.cell.split(' ')[0]}"]`); if (!guard) continue; const g = guard.getBoundingClientRect(), c = cell.getBoundingClientRect(); if (g.right > c.left + 2 && g.bottom > c.bottom - 24) faults.push(`hidden bar: ${cell.dataset.cell}`); }
  return faults;
}"""


def check_size(browser: Browser, size: dict) -> None:
    page = open_page(browser, "", size, reduced_motion="reduce")
    # Linux sets the words a little wider than Windows does.
    page.add_style_tag(content="body { letter-spacing: 0.012em; }")
    presses = {"Whose job": ".cloud-stacks", "Who may do what": ".cloud-choices, .cloud-path, [data-part='examples']", "Left open": "[data-part='things'], [data-part='starts'], .cloud-lanes", "A stolen key": ".cloud-pick", "What is written down": ".cloud-choices, [data-part='hour']"}
    for tab in VIEWS:
        page.locator(".cloud-tabs").get_by_role("link", name=tab, exact=True).click()
        many = page.locator(f".cloud-view:visible :is({presses[tab]}) button")
        k = -1
        while (k := k + 1) < many.count():  # some of them come and go as others are pressed
            if not many.nth(k).is_enabled():
                continue
            many.nth(k).click()
            faults = page.evaluate(FAULTS)
            assert not faults, (size, tab, many.nth(k).inner_text(), faults[:6])
    finish(page, str(size))


CHECKS = {
    "job": check_job, "rights": check_rights, "open": check_open, "stolen": check_stolen, "log": check_log, "moving": check_moving,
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
