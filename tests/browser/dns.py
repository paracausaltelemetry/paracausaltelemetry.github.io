"""Browser journeys for DNS (/dns/): the five views, with every rule already checked in
tests/dns/run.mjs. Run one part with: python dns.py faked
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("DNS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = "/dns/"
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["Follow a name", "Who can read it", "How it is faked", "Mail", "Hidden messages"]


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{ROOT}{path}", wait_until="load")
    expect(page.locator("body.dns-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.dns-view:visible [data-part="{name}"]')


def pick(page: Page, name: str, which: str) -> None:
    part(page, name).locator(f'[data-id="{which}"]').click()


def check_lookup(browser: Browser) -> None:
    """The steps, the numbers in the drawing and what is remembered agree, for every choice."""
    page = open_page(browser)
    steps = part(page, "steps").locator("button")
    numbers = part(page, "lines").locator("g")
    expect(steps).to_have_count(5)
    pick(page, "names", "alias")
    expect(steps).to_have_count(7)
    expect(steps.nth(0)).to_have_attribute("aria-pressed", "true")  # it starts at the beginning, and goes on by itself
    expect(steps.nth(6)).to_have_attribute("aria-pressed", "true", timeout=9000)
    for k in range(7):
        steps.nth(k).click()
        expect(part(page, "lines").locator("g.is-here")).to_have_text(str(k + 1))
        assert part(page, "shared").locator("li:not(.is-none)").count() == min(k, 5), k
        assert part(page, "yours").locator("li:not(.is-none)").count() == (1 if k == 6 else 0), k
    page.wait_for_timeout(900)
    expect(steps.nth(6)).to_have_attribute("aria-pressed", "true")
    for before, ago, much in (("other", "30", 2), ("you", "30", 0), ("other", "600", 3), ("you", "259200", 7)):
        pick(page, "before", before)
        pick(page, "ago", ago)
        expect(steps).to_have_count(much)
        expect(numbers).to_have_count(much)
    pick(page, "before", "nobody")
    expect(part(page, "ago").locator("button").first).to_be_disabled()
    pick(page, "names", "typo")
    expect(part(page, "yours")).to_contain_text("no such name", timeout=9000)
    expect(page).to_have_url(re.compile("#lookup-typo$"))
    # Every line ends at the server that it is for.
    ends = """() => { const map = document.querySelector('[data-view="lookup"] [data-part="map"]'), top = map.getBoundingClientRect(); return [...map.querySelectorAll('svg path')].map((path) => { const p = path.getPointAtLength(path.getTotalLength()); return [...map.querySelectorAll('[data-box]')].some((box) => { const r = box.getBoundingClientRect(); return p.x >= r.left - top.left - 2 && p.x <= r.right - top.left + 2 && p.y >= r.top - top.top - 2 && p.y <= r.bottom - top.top + 2; }); }); }"""
    for size in (DESKTOP, {"width": 800, "height": 900}, PHONE):
        page.set_viewport_size(size)
        page.wait_for_timeout(120)
        got = page.evaluate(ends)
        assert len(got) == 5 and all(got), (size, got)
    finish(page, "follow a name")


def check_seen(browser: Browser) -> None:
    """What is drawn as readable is what each place is said to know."""
    page = open_page(browser, "#seen-open")
    know = """() => [...document.querySelectorAll('[data-knows]')].filter((node) => !['you', 'site'].includes(node.dataset.knows) && node.querySelectorAll('.is-known').length === 2).map((node) => node.dataset.knows)"""
    reads = """() => [...document.querySelectorAll('.dns-place')].every((place) => { const id = place.dataset.place, open = [...document.querySelectorAll(`.dns-cell.is-open[data-at="${id}"]`)].length > 0; const name = document.querySelector(`[data-knows="${id}"] li:last-child`).classList.contains('is-known'); return !open || name; })"""
    want = {"open": ["network", "provider", "resolver"], "sealed": ["resolver"], "relay": [], "vpn": ["vpn"]}
    for switch in ("hello", "shared"):
        part(page, switch).click()
    for way, who in want.items():
        pick(page, "ways", way)
        assert page.evaluate(know) == who and page.evaluate(reads), (way, page.evaluate(know))
    pick(page, "ways", "sealed")
    part(page, "shared").click()
    assert page.evaluate(know) == ["network", "provider", "resolver"]
    expect(part(page, "pass")).to_contain_text("203.0.113.80")
    expect(part(page, "title")).to_have_text("Three others know where you went")
    expect(page).to_have_url(re.compile("#seen-sealed$"))
    finish(page, "who can read it")


def check_faked(browser: Browser) -> None:
    """A lie turns red what it reaches, each guard stops what it covers, and the signatures are checked for real."""
    page = open_page(browser, "#faked-account")
    red = lambda: page.locator(".dns-spot.is-told").count()
    stops = {"account": "lock", "record": "tidy", "road": "signed", "memory": "signed", "network": "sealed", "computer": None}
    for k, (lie, guard) in enumerate(stops.items()):
        page.locator(f'button[data-spot="{lie}"]').click()
        assert red() == 7 - k, (lie, red())
        expect(part(page, "end")).to_have_class(re.compile("is-in"))
        if guard:
            page.locator(f'[data-guard="{guard}"]').click()
            assert red() == (1 if lie == "road" else 0), (lie, red())
            expect(part(page, "end")).not_to_have_class(re.compile("is-in"))
            page.locator(f'[data-guard="{guard}"]').click()
    for guard in ("lock", "tidy", "signed", "sealed", "padlock"):
        page.locator(f'[data-guard="{guard}"]').click()
    expect(part(page, "end")).to_have_class(re.compile("is-in"))  # nothing helps a computer that is broken into
    page.locator('button[data-spot="memory"]').click()
    expect(part(page, "odds")).to_contain_text("7 seconds")
    expect(part(page, "odds")).to_contain_text("5 days")
    bad = part(page, "chain").locator(".dns-mark.is-bad")
    expect(part(page, "chain").locator("li")).to_have_count(3)
    for change, wrong, said in (("address", 1, "The signature does not fit"), ("resign", 1, "The signature is not the shop's"), ("key", 1, "That is not the shop's key"), ("pointer", 0, "Every signature is good, and it is a lie"), ("nothing", 0, "Every signature is good")):
        pick(page, "changes", change)
        expect(part(page, "caught")).to_have_text(said)
        expect(bad).to_have_count(wrong)
        assert ("198.51.100.66" in part(page, "chain").inner_text()) == (change != "nothing"), change
    finish(page, "how it is faked")


def check_mail(browser: Browser) -> None:
    """The records change with the switches, and the letters with the records."""
    page = open_page(browser, "#mail-fake")
    ends = lambda: [text.strip() for text in part(page, "letters").locator("[data-end]").all_inner_texts()]
    assert ends() == ["Delivered"] * 7
    pick(page, "policy", "reject")
    assert ends() == ["Delivered", "Refused", "Delivered", "Refused", "Refused", "Refused", "Delivered"], ends()
    part(page, "news").click()
    assert ends()[1] == "Delivered"
    expect(part(page, "records").locator("li")).to_have_count(4)
    expect(part(page, "records")).to_contain_text("p=reject")
    part(page, "dkim").click()
    expect(part(page, "news")).to_have_attribute("aria-pressed", "false")
    assert ends() == ["Delivered", "Refused", "Refused", "Refused", "Refused", "Refused", "Delivered"], ends()
    part(page, "spf").click()
    assert ends()[:6] == ["Refused"] * 6
    pick(page, "policy", "none-yet")
    expect(part(page, "records")).to_have_text("Nothing about mail.")
    assert ends() == ["Delivered"] * 7
    for button in part(page, "letters").locator("button").all():
        button.click()
        expect(part(page, "checks").locator("li")).to_have_count(2)
    expect(page).to_have_url(re.compile("#mail-alike$"))
    finish(page, "mail")


def check_hidden(browser: Browser) -> None:
    """The bars are as long as the counts, and a packed name opens again."""
    page = open_page(browser, "#hidden-customers")
    rows = part(page, "hour").locator("button")
    expect(rows).to_have_count(5)
    expect(part(page, "names")).to_contain_text("order 20931")
    expect(part(page, "title")).to_contain_text("36,232 names")
    wide = lambda row: rows.nth(row).locator(".dns-bar em").bounding_box()["width"]
    pick(page, "paces", "rush")
    page.wait_for_timeout(500)
    assert wide(4) > 50 * wide(0), (wide(0), wide(4))
    pick(page, "paces", "drip")
    page.wait_for_timeout(500)
    assert wide(4) < 0.1 * wide(0), (wide(0), wide(4))
    expect(rows.nth(4).locator("i.is-on")).to_have_count(3)
    pick(page, "loads", "password")
    expect(part(page, "names")).to_contain_text("a password of 24 letters")
    rows.nth(3).click()
    expect(rows.nth(3)).to_be_focused()
    expect(rows.nth(3).locator("i.is-on")).to_have_count(3)
    expect(part(page, "names").locator("li")).to_have_count(5)
    expect(page).to_have_url(re.compile("#hidden-password$"))
    finish(page, "hidden messages")


def check_moving(browser: Browser) -> None:
    """Tabs, addresses, the way back, both themes, and no JavaScript."""
    page = open_page(browser)
    for name in VIEWS:
        page.locator(".dns-tabs").get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".dns-tabs [aria-current]")).to_have_text(name)
        expect(page.locator(".dns-view:visible")).to_have_count(1)
    page.go_back()
    expect(page.locator(".dns-tabs [aria-current]")).to_have_text("Mail")
    page.locator('.dns-table a[href$="#faked-road"]').first.click()
    expect(part(page, "title")).to_have_text("The way there is taken over")
    page.goto(f"{BASE}{ROOT}#nothing-here", wait_until="load")
    expect(page.locator(".dns-view:visible")).to_have_count(1)
    finish(page, "moving about")
    page = open_page(browser, "#lookup", color_scheme="light", reduced_motion="reduce")
    pick(page, "names", "alias")
    expect(part(page, "steps").locator("button").nth(6)).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("document.getAnimations().length") == 0
    finish(page, "light, and still")
    context = browser.new_context(java_script_enabled=False)
    plain = context.new_page()
    plain.goto(f"{BASE}{ROOT}", wait_until="load")
    expect(plain.locator(".dns-note")).to_be_visible()
    expect(plain.get_by_role("heading", name="Ones that really happened")).to_be_visible()
    context.close()


# Everything a person can press, and every line of words, at each size.
FAULTS = """() => {
  const faults = [], seen = (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden', wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) faults.push(`page is ${document.documentElement.scrollWidth} wide`);
  for (const node of document.querySelectorAll('.dns-main :is(button, input, summary, a)')) { if (!seen(node)) continue; const r = node.getBoundingClientRect(); if (r.height < 23.5 || r.width < 23.5) faults.push(`small: ${node.textContent || node.id} ${r.width}x${r.height}`); }
  const quiet = (node) => getComputedStyle(node).clipPath !== 'none' || node.closest('.visually-hidden, .dns-table thead') || (node.parentElement && getComputedStyle(node.parentElement).clipPath !== 'none');
  for (const node of document.querySelectorAll('.dns :is(button, b, h3, h4, p, li, dt, dd, code, span, strong, small, em)')) { if (!seen(node) || quiet(node)) continue; if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') faults.push(`cut: ${node.className} ${node.textContent.slice(0, 40)}`); const r = node.getBoundingClientRect(); if (r.right > wide + 1 || r.left < -1) faults.push(`outside: ${node.textContent.slice(0, 40)}`); }
  // Words may not leave the box that they are in.
  for (const box of document.querySelectorAll('.dns :is(.dns-spot, .dns-guard, .dns-box, .dns-box li, .dns-cell, .dns-letters strong, .dns-pick button, .dns-hour button)')) { if (!seen(box)) continue; const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), a = []; while (walk.nextNode()) { if (quiet(walk.currentNode.parentElement)) continue; const words = document.createRange(); words.selectNodeContents(walk.currentNode); a.push(...[...words.getClientRects()].filter((r) => r.width > 1.5)); } const b = box.getBoundingClientRect(); if (a.some((r) => r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1 || r.top < b.top - 1)) faults.push(`spills: ${box.textContent.slice(0, 40)}`); }
  const boxes = [...document.querySelectorAll('.dns-spot, .dns-guard, .dns-none')].filter(seen).map((node) => [node, node.getBoundingClientRect()]); boxes.forEach(([x, a], i) => boxes.slice(i + 1).forEach(([y, b]) => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) faults.push(`over each other: ${x.textContent.slice(0, 20)} and ${y.textContent.slice(0, 20)}`); }));
  const marks = [...document.querySelectorAll('.dns-map svg g rect')].filter(seen).map((node) => node.getBoundingClientRect()); marks.forEach((a, i) => marks.slice(i + 1).forEach((b) => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) faults.push('two numbers are over each other'); }));
  return faults;
}"""


def check_size(browser: Browser, size: dict) -> None:
    page = open_page(browser, "", size, reduced_motion="reduce")
    # Linux sets the words a little wider than Windows does.
    page.add_style_tag(content="body { letter-spacing: 0.012em; }")
    presses = {"Follow a name": "[data-part='names'], [data-part='before'], [data-part='ago']", "Who can read it": "[data-part='ways'], .dns-pick", "How it is faked": ".dns-line, [data-part='changes']", "Mail": "[data-part='policy'], .dns-pick, [data-part='letters']", "Hidden messages": "[data-part='loads'], [data-part='paces'], [data-part='hour']"}
    for tab in VIEWS:
        page.locator(".dns-tabs").get_by_role("link", name=tab, exact=True).click()
        many = page.locator(f".dns-view:visible :is({presses[tab]}) button")
        for k in range(many.count()):
            if not many.nth(k).is_enabled():
                continue
            many.nth(k).click()
            faults = page.evaluate(FAULTS)
            assert not faults, (size, tab, many.nth(k).inner_text(), faults[:6])
    finish(page, str(size))


CHECKS = {
    "lookup": check_lookup, "seen": check_seen, "faked": check_faked, "mail": check_mail, "hidden": check_hidden, "moving": check_moving,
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
