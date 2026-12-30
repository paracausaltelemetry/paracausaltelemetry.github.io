"""Browser journeys for VMs and containers (/vms-and-containers/): the five views, with every
rule already checked in tests/vms-and-containers/run.mjs. Run one part with:
python vms_and_containers.py out
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("VMS_AND_CONTAINERS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = "/vms-and-containers/"
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
VIEWS = ["Side by side", "In a VM", "In a container", "In an image", "Getting out"]


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{ROOT}{path}", wait_until="load")
    expect(page.locator("body.vc-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.vc-view:visible [data-part="{name}"]')


def button(page: Page, name: str, words: str):
    return part(page, name).get_by_role("button", name=words, exact=True)


def check_side(browser: Browser) -> None:
    """Each way has one wall, the line stops at it, and any layer can be asked about."""
    page = open_page(browser)
    walls = {"No walls": "One set of files", "Containers": "Linux", "Guarded containers": "Linux", "Virtual machines": "Hypervisor", "Containers in small VMs": "Hypervisor", "A VM in a window": "VirtualBox", "Docker on a laptop": "Linux", "Windows itself": "Hyper-V"}
    assert part(page, "ways").get_by_role("button").all_inner_texts() == list(walls)
    for way, wall in walls.items():
        button(page, "ways", way).click()
        expect(part(page, "name")).to_have_text(way)
        solid = part(page, "stack").locator(".is-wall")
        expect(solid).to_have_count(1)
        assert wall in solid.inner_text(), (way, solid.inner_text())
        expect(part(page, "facts").locator(".is-wall-fact b")).to_have_text(solid.inner_text())
        expect(part(page, "layer").locator("b")).to_have_text(solid.inner_text())
        page.wait_for_timeout(420)
        # The line goes into the wall, and no further.
        gone = page.evaluate("""() => { const box = document.querySelector('[data-view="side"] [data-part="stack"]'), wall = box.querySelector('.is-wall').getBoundingClientRect(), over = box.querySelector('.is-over').getBoundingClientRect(); return over.top >= wall.top - 2 && over.bottom <= wall.bottom && over.left >= wall.left && over.right <= wall.right }""")
        assert gone, way
    expect(page).to_have_url(re.compile("#side-windows$"))
    button(page, "ways", "Virtual machines").click()
    part(page, "stack").get_by_role("button", name="The computer").click()
    expect(part(page, "layer").locator("b")).to_have_text("The computer")
    finish(page, "side by side")


def check_vm(browser: Browser) -> None:
    """The memory goes through both tables, and payroll's is never reached."""
    page = open_page(browser, "#vm-read")
    lit = """() => ['pages', 'table', 'real'].map((name) => document.querySelector(`[data-part="${name}"] .is-on`)?.textContent ?? null)"""
    assert page.evaluate(lit) == ["2", "3", "3"]
    expect(part(page, "stops")).to_have_text("The VM never stops")
    button(page, "acts", "Reach for payroll's memory").click()
    slider = page.get_by_label("The number they write")
    slider.focus()
    page.keyboard.press("Home")
    for number in range(16):
        expect(part(page, "told")).to_have_text(f"Page {number}")
        found, on = part(page, "found").inner_text(), page.locator('[data-part="real"] .is-on')
        if number < 6:
            assert "the shop's own" in found and "is-shop" in on.get_attribute("class"), (number, found)
        else:
            assert "Nothing there" in found and on.count() == 0, (number, found)
        page.keyboard.press("ArrowRight")
    free = page.locator('[data-part="real"] .is-free').count()
    button(page, "acts", "Use a new piece of memory").click()
    expect(page.locator('[data-part="real"] .is-free')).to_have_count(free - 1)
    expect(part(page, "stops")).to_have_text("The VM stops for a moment")
    expect(part(page, "try")).to_be_hidden()
    for act in part(page, "acts").get_by_role("button").all():
        act.click()
        expect(act).to_have_attribute("aria-pressed", "true")
        assert part(page, "steps").locator("li").count() >= 2 and page.locator('.vc-view:visible svg path').count() >= 4
    button(page, "acts", "Be copied").click()
    expect(part(page, "files")).to_contain_text("shop.vmem")
    expect(page).to_have_url(re.compile("#vm-copy$"))
    finish(page, "in a VM")


def check_container(browser: Browser) -> None:
    """Walls go up and down, and the answers follow."""
    page = open_page(browser, "#container")
    answers = lambda: part(page, "can").locator("b").all_inner_texts()
    expect(button(page, "presets", "As Docker comes")).to_have_attribute("aria-pressed", "true")
    assert answers() == ["No"] * 5 + ["Yes"] * 2
    button(page, "presets", "An ordinary program").click()
    assert answers() == ["Yes"] * 7 and part(page, "wall").locator(".is-up").count() == 0
    button(page, "presets", "Every wall").click()
    assert answers() == ["No"] * 6 + ["Yes"]
    button(page, "presets", "Privileged").click()
    expect(part(page, "verdict")).to_contain_text("root in here is root out there")
    # One wall is changed by hand: no set is pressed, and what it is gets explained.
    page.locator(".vc-brick", has_text="Its own users").click()
    expect(page.locator(".vc-brick", has_text="Its own users")).to_have_attribute("aria-pressed", "true")
    expect(part(page, "about")).to_contain_text("User namespace")
    expect(part(page, "wall").locator("li", has_text="Its own users").locator(".vc-out")).to_have_text("user 231072")
    assert part(page, "presets").locator('[aria-pressed="true"]').count() == 0
    expect(page).to_have_url(re.compile("#container$"))
    finish(page, "in a container")


def check_image(browser: Browser) -> None:
    """A real image: what is built again, what is refused, and the key that was never gone."""
    page = open_page(browser, "#image-written")
    slabs = part(page, "layers").locator("li:not(.is-setting):not(.is-own) > button")
    digests = lambda: part(page, "layers").locator("li:not(.is-setting):not(.is-own) > button .vc-slab code").all_inner_texts()
    expect(slabs).to_have_count(6)
    first, name = digests(), part(page, "name").locator("code").inner_text()
    assert len(set(first)) == 6 and all(re.fullmatch("[0-9a-f]{12}", one) for one in [*first, name]), first
    expect(part(page, "layers").locator("strong")).to_have_text("not-a-real-key-7f3a91c2")
    expect(part(page, "seen").locator(".is-red")).to_contain_text("still in 3")
    button(page, "changes", "Change the shop").click()
    expect(part(page, "layers").locator(".is-new")).to_have_count(1)
    assert [a == b for a, b in zip(first, digests())] == [True] * 5 + [False] and part(page, "name").locator("code").inner_text() != name
    button(page, "changes", "Update Debian").click()
    expect(part(page, "layers").locator(".is-new")).to_have_count(6)
    button(page, "changes", "Keep the key out").click()
    expect(part(page, "title")).to_have_text("The key was never in it")
    assert part(page, "layers").locator(".is-leak").count() == 0 and part(page, "seen").locator(".is-red").count() == 0
    button(page, "changes", "Run it").click()
    expect(part(page, "layers").locator(".is-own")).to_have_count(1)
    assert digests() == first
    button(page, "changes", "Change one byte").click()
    expect(part(page, "layers").locator(".is-broken")).to_have_count(1)
    expect(part(page, "seen")).to_have_text("Nothing. It was never started.")
    button(page, "changes", "Move the name").click()
    expect(part(page, "name")).to_contain_text(f"It was {name}")
    slabs.nth(1).click()
    expect(slabs.nth(1)).to_have_attribute("aria-expanded", "true")
    expect(page).to_have_url(re.compile("#image-name$"))
    finish(page, "in an image")


def check_out(browser: Browser) -> None:
    """All thirty-six squares: the colour, the words and the drawing say the same thing."""
    page = open_page(browser, "#out-container-kernel")
    cells = part(page, "grid").get_by_role("button")
    expect(cells).to_have_count(36)
    ends = {"is-out": "gets out", "is-some": "depends", "is-in": "stays in", "is-none": "not there"}
    for cell in cells.all():
        cell.click()
        end = cell.get_attribute("class")
        expect(cell).to_have_attribute("aria-pressed", "true")
        words = part(page, "title").inner_text()
        assert words.endswith(ends[end]) and end in part(page, "title").get_attribute("class"), (end, words)
        reached = part(page, "drawing").locator('[data-box]:is(.is-red, .is-some):not([data-box="shop"])').count()
        assert bool(reached) == (end in ("is-out", "is-some")), (words, reached)
        assert part(page, "drawing").locator("svg .is-held").count() == int(end == "is-in"), words
        assert (part(page, "drawing").locator("svg path").count() > 0) == (end != "is-none"), words
    expect(page).to_have_url(re.compile("#out-vm-key$"))
    finish(page, "getting out")


def check_moving(browser: Browser) -> None:
    """Tabs, addresses, the way back, the keyboard, both themes, and no JavaScript."""
    page = open_page(browser)
    for name in VIEWS:
        page.locator(".vc-tabs").get_by_role("link", name=name, exact=True).click()
        expect(page.locator(".vc-tabs [aria-current]")).to_have_text(name)
        expect(page.locator(".vc-view:visible")).to_have_count(1)
    page.go_back()
    expect(page.locator(".vc-tabs [aria-current]")).to_have_text("In an image")
    page.locator('.vc-table a[href$="#out-vm-controls"]').click()
    expect(part(page, "title")).to_have_text("The controls: gets out")
    page.goto(f"{BASE}{ROOT}#nothing-here", wait_until="load")
    expect(page.locator(".vc-view:visible")).to_have_count(1)
    finish(page, "moving about")
    page = open_page(browser, "#vm-send", color_scheme="light", reduced_motion="reduce")
    assert page.evaluate("document.getAnimations().length") == 0
    finish(page, "light, and still")
    context = browser.new_context(java_script_enabled=False)
    plain = context.new_page()
    plain.goto(f"{BASE}{ROOT}", wait_until="load")
    expect(plain.locator(".vc-note")).to_be_visible()
    expect(plain.get_by_role("heading", name="Ones that really happened")).to_be_visible()
    context.close()


# Everything a person can press, and every line of words, at each size.
FAULTS = """() => {
  const faults = [], seen = (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden', wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) faults.push(`page is ${document.documentElement.scrollWidth} wide`);
  for (const node of document.querySelectorAll('.vc-main :is(button, input, summary, a)')) { if (!seen(node)) continue; const r = node.getBoundingClientRect(); if (r.height < 23.5 || r.width < 23.5) faults.push(`small: ${node.textContent || node.id} ${r.width}x${r.height}`); }
  for (const node of document.querySelectorAll('.vc :is(button, b, h3, h4, p, li, dt, dd, th, code, span, em, label)')) { if (!seen(node) || node.closest('.visually-hidden')) continue; if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') faults.push(`cut: ${node.className} ${node.textContent.slice(0, 40)}`); const r = node.getBoundingClientRect(); if (r.right > wide + 1 || r.left < -1) faults.push(`off the side: ${node.textContent.slice(0, 40)}`); }
  const row = [...document.querySelectorAll('.vc-grid thead th span')].filter(seen).map((node) => node.getBoundingClientRect()); row.forEach((a, i) => { const b = row[i + 1]; if (b && a.right > b.left) faults.push('the names of the homes run into each other'); });
  return faults;
}"""


def check_size(browser: Browser, size: dict) -> None:
    page = open_page(browser, "", size)
    # Linux sets the words a little wider than Windows does.
    page.add_style_tag(content="body { letter-spacing: 0.012em; }")
    for tab in VIEWS:
        page.locator(".vc-tabs").get_by_role("link", name=tab, exact=True).click()
        picks = page.locator(".vc-view:visible :is([data-part='ways'], [data-part='acts'], [data-part='presets'], [data-part='changes']) button")
        for pick in picks.all():
            pick.click()
            expect(pick).to_have_attribute("aria-pressed", "true")
            faults = page.evaluate(FAULTS)
            assert not faults, (size, tab, pick.inner_text(), faults[:6])
        if not picks.count():
            for home in ("container", "guarded", "small", "vm"):
                for road in ("kernel", "powers", "key"):
                    page.locator(f'[data-home="{home}"][data-road="{road}"]').click()
                    faults = page.evaluate(FAULTS)
                    assert not faults, (size, tab, home, road, faults[:6])
    finish(page, str(size))


CHECKS = {
    "side": check_side, "vm": check_vm, "container": check_container, "image": check_image, "out": check_out, "moving": check_moving,
    "phone": lambda b: check_size(b, PHONE), "small": lambda b: check_size(b, {"width": 320, "height": 700}), "middle": lambda b: check_size(b, {"width": 640, "height": 900}),
    "tablet": lambda b: check_size(b, {"width": 768, "height": 1024}), "narrow": lambda b: check_size(b, {"width": 1000, "height": 800}), "wide": lambda b: check_size(b, {"width": 1920, "height": 1080}),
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
