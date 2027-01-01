"""Shared shell, mobile navigation and curated homepage regression checks."""

from __future__ import annotations

import datetime
import os
import re

from playwright.sync_api import Browser, Page, expect, sync_playwright


BASE_URL = os.environ.get("FOUNDATION_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
CORE_NAV = ["Home", "Writeups", "CPTS", "Links", "Talks"]
# A generated writeup article. These pages carry the full shell and now load
# the reader enhancements, so they are the right surface for the menu checks.
ARTICLE = "/writeups/thm/blue/thm-juicydetails/"


def assert_no_overflow(page: Page) -> None:
    assert page.evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth"
    )


def assert_core_navigation(page: Page, active: str | None) -> None:
    nav = page.locator(".site-header .site-nav")
    assert nav.locator(":scope > a").all_text_contents() == CORE_NAV
    assert page.locator(".site-header .brand-mark svg").count() == 1
    current = nav.locator('[aria-current="page"]')
    if active is None:
        assert current.count() == 0
    else:
        assert current.count() == 1
        assert current.text_content() == active


def check_protected_home_hero_and_sequence(browser: Browser) -> None:
    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = context.new_page()
    page.goto(f"{BASE_URL}/#top", wait_until="networkidle")

    # No entry splash: the page is the first thing a visitor sees.
    assert page.locator("#splash").count() == 0

    hero = page.locator("main#top > section.hero.hero-cta")
    assert hero.count() == 1
    card = hero.locator(":scope > .hero-card#hero-card")
    assert card.count() == 1
    assert card.locator(":scope > canvas.hero-dither#hero-dither[aria-hidden='true']").count() == 1
    copy = card.locator(":scope > .hero-copy")
    assert copy.locator(":scope > h1#hero-title").text_content() == "Paracausal Telemetry."
    assert copy.locator(":scope > .hero-actions#hero-actions").count() == 1
    assert copy.locator("#hero-actions > a").all_text_contents() == [
        "Read writeups",
        "Launch",
    ]

    card_box = card.bounding_box()
    copy_box = copy.bounding_box()
    canvas_box = card.locator("#hero-dither").bounding_box()
    assert card_box and copy_box and canvas_box
    assert abs(card_box["width"] - canvas_box["width"]) <= 2.1
    assert abs(card_box["height"] - canvas_box["height"]) <= 2.1
    assert copy_box["x"] >= card_box["x"] and copy_box["y"] >= card_box["y"]

    # The writeups section ships visible with placeholder cards (no layout shift);
    # its list drops aria-busy once the real cards are in.
    page.locator("#latest:not([hidden]) #latest-list:not([aria-busy])").wait_for(timeout=10_000)
    page.locator("#threat-actors #actor-list").wait_for(timeout=10_000)
    assert page.locator(".is-placeholder").count() == 0
    section_ids = page.locator("main#top > section.section").evaluate_all(
        "sections => sections.map(section => section.id)"
    )
    assert section_ids == ["launch", "latest", "threat-actors", "talks", "field-guides", "cpts"]

    # Observer and Watchfloor are plain forms that hand a query to their page:
    # nothing of either is fetched here, so the homepage stays light.
    forms = page.locator("#launch form.launch-find")
    assert forms.evaluate_all("all => all.map((f) => [f.getAttribute('action'), f.method, f.querySelectorAll('input[name=q]').length])") == [["/watchfloor/", "get", 1], ["/observer/", "get", 1]]
    assert page.locator("#observer-results, #observer-suggestions").count() == 0

    # Threat actors: one line per published dossier, straight into the dossier.
    cards = page.locator("#actor-list a")
    assert cards.count() == 21
    hrefs = cards.evaluate_all("cards => cards.map(card => card.getAttribute('href'))")
    assert all(href.startswith("/threat-actors/") and href.endswith("/") for href in hrefs)
    assert "/threat-actors/bauxite/" in hrefs

    # No contact surface and no public profile links anywhere on the page.
    assert page.locator("#contact, #munro").count() == 0
    assert page.locator('a[href^="mailto:"]').count() == 0
    assert page.locator(
        'a[href*="linkedin.com"], a[href*="tryhackme.com"], a[href*="hackthebox.com"], a[href*="credly.com"]'
    ).count() == 0
    # The culled pages leave no links behind.
    assert page.locator(
        'a[href^="/projects/"], a[href^="/design/"], a[href^="/credentials/"]'
    ).count() == 0
    assert page.locator(".tools-teaser-section, .presence-section").count() == 0
    assert_core_navigation(page, "Home")
    assert_no_overflow(page)
    context.close()


def check_home_hero_with_reduced_motion(browser: Browser) -> None:
    """The hero copy fades in from nothing, so it must still show with the fade switched off."""
    context = browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
    page = context.new_page()
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    # A see-through parent hides its children too, so count every parent's opacity.
    shown = page.locator("#hero-title, #hero-actions > a").evaluate_all(
        """elements => elements.map(element => {
            let opacity = 1;
            for (let node = element; node; node = node.parentElement) opacity *= getComputedStyle(node).opacity;
            return [element.textContent, element.checkVisibility({ visibilityProperty: true }), opacity];
        })"""
    )
    assert shown == [["Paracausal Telemetry.", True, 1], ["Read writeups", True, 1], ["Launch", True, 1]], shown
    # The fade also starts 24px low. The copy must not be left there.
    shift = page.locator(".hero-copy").evaluate("copy => getComputedStyle(copy).transform")
    assert shift == "none", shift
    context.close()


def check_launcher(browser: Browser) -> None:
    """A board of tiles for the games, exercises and tools, with saved progress."""
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    problems = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    # Things to play, things to use, then how things work, each under its own name.
    boards = page.locator("#launcher .launch-board")
    assert boards.evaluate_all("all => all.map((b) => [document.getElementById(b.getAttribute('aria-labelledby')).textContent, ...[...b.querySelectorAll('h4')].map((h) => h.textContent)])") == [
        ["Games and activities", "Breakpoint", "Ports bingo", "Operation Heatmap", "Outbreaks"],
        ["Utilities", "Internet weather", "Space desk", "Watchfloor", "Observer", "Bitboard"],
        ["How it works", "Packets", "Certificates", "Quantum", "Inside Linux", "Inside Windows", "Signing in", "Invisible signals", "VMs and containers", "Active Directory", "DNS", "The cloud", "Web pages"],
    ]
    assert page.locator(".launch-tracks .launch-track").all_text_contents() == ["Python", "Warm-ups", "Bash", "Bug hunts", "PowerShell", "Investigations"]
    resume = page.locator("#launch-resume")
    assert not resume.is_visible() and page.locator("#launcher .is-started").count() == 0

    # Every window is drawn, and stands still once its few seconds are up.
    page.locator("#launch-internet-weather").scroll_into_view_if_needed()
    blank = """() => [...document.querySelectorAll('#launcher canvas')].filter((c) => !c.width || !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)).map((c) => c.parentElement.dataset.view)"""
    page.wait_for_function(f"!({blank})().length")
    page.mouse.move(0, 0)
    page.wait_for_timeout(5000)
    picture = "() => document.querySelector('#launch-space-desk canvas').toDataURL()"
    still = page.evaluate(picture)
    page.wait_for_timeout(300)
    assert page.evaluate(picture) == still
    # Pointing at a tile sets it moving again.
    page.locator("#launch-space-desk h4").hover()
    page.wait_for_timeout(300)
    assert page.evaluate(picture) != still

    # Anywhere on a tile opens it, except where it has another link of its own.
    box = page.locator("#launch-space-desk .launch-view").bounding_box()
    page.mouse.click(box["x"] + 40, box["y"] + 40)
    page.wait_for_url("**/space-desk/")

    # The launcher and the exercise must agree on the number of tasks.
    page.goto(f"{BASE_URL}/activity/", wait_until="networkidle")
    total = page.locator("[data-tq-count]").first.inner_text().split("/")[1]
    page.evaluate("""() => {
        localStorage.setItem("breakpoint:v1", JSON.stringify({ track: "bash", solved: { "sh-01": {}, "sh-02": {} } }));
        localStorage.setItem("pt_heatmap_q", JSON.stringify({ state: { name: "a", x: "b" }, done: { name: "a", x: "old" } }));
        localStorage.setItem("pt_heatmap_q3", JSON.stringify({ state: { bonus: "a" }, done: { bonus: "a" } }));
    }""")
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    # It carries on after sh-02, and does not go back to sh-39, which was added before it.
    assert resume.get_attribute("href") == "/breakpoint/#sh-50"
    assert resume.locator("strong").inner_text().startswith("Bash: ")
    bash = page.locator('.launch-tracks [data-launch="bash"]')
    assert bash.get_attribute("href") == "/breakpoint/#sh-50"
    assert re.fullmatch(r"2 of \d+", bash.locator(".launch-count").inner_text())
    assert page.locator('.launch-tracks [data-launch="python"]').get_attribute("href") == "/breakpoint/#python"
    heatmap = page.locator("#launch-heatmap")
    assert heatmap.locator(".launch-count").inner_text() == f"1 of {total}"
    assert heatmap.locator(".launch-verb").inner_text() == "Continue"
    assert heatmap.locator(".launch-open").get_attribute("href") == "/activity/#part-1"
    assert not problems, problems
    context.close()

    # Asked to keep still, it does, pointed at or not.
    context = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    page = context.new_page()
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    page.locator("#launch-space-desk").scroll_into_view_if_needed()
    page.wait_for_function(f"!({blank})().length")
    still = page.evaluate(picture)
    page.locator("#launch-space-desk h4").hover()
    page.wait_for_timeout(300)
    assert page.evaluate(picture) == still
    context.close()

    # On a phone the hero's Launch button lands clear of the sticky header.
    context = browser.new_context(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    page = context.new_page()
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    page.locator("#hero-actions > a", has_text="Launch").click()
    page.wait_for_timeout(1200)
    assert page.locator("#launch-title").bounding_box()["y"] >= page.locator(".site-header").bounding_box()["height"]
    assert_no_overflow(page)
    context.close()


def check_navigation_states(browser: Browser) -> None:
    cases = (
        ("/#top", "Home"),
        ("/writeups/", "Writeups"),
        (ARTICLE, "Writeups"),
        ("/links/", "Links"),
        ("/links/#red-team", "Links"),
        ("/talks/", "Talks"),
        ("/talks/fake-people-real-consequences/", "Talks"),
        ("/observer/", None),
        ("/field-guides/google-secops/", None),
        ("/threat-actors/bauxite/", None),
    )
    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = context.new_page()
    for route, active in cases:
        page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
        assert_core_navigation(page, active)
        # The footer gives the year it is, whenever the page was built.
        expect(page.locator(".footer-note span").last).to_have_text(str(datetime.date.today().year))
    context.close()


def check_writeup_article_reading(browser: Browser) -> None:
    """The article pages are the product: readable and enhanced at any width."""
    for width, height in ((320, 568), (390, 844), (1440, 1000)):
        context = browser.new_context(viewport={"width": width, "height": height})
        page = context.new_page()
        page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")

        body = page.locator(".markdown-body")
        assert body.count() == 1
        # A real gutter on both sides: the prose used to run to the screen edge.
        box = body.bounding_box()
        assert box and box["x"] >= 8
        assert box["x"] + box["width"] <= width - 8

        # Enhancements the static pages previously shipped without.
        assert page.locator(".markdown-body .heading-anchor").count() > 0
        assert page.locator(".markdown-body .writeup-code-block").count() > 0
        assert page.locator(".markdown-body .writeup-code-copy").count() > 0
        # Code scrolls inside its own box rather than widening the page.
        assert page.evaluate(
            "[...document.querySelectorAll('.markdown-body pre')]"
            ".every(pre => getComputedStyle(pre).overflowX !== 'visible')"
        )
        # theme.js is running, so the mobile layer actually applies.
        assert page.evaluate("document.body.classList.contains('mobile-lite')") == (width <= 960)
        assert_no_overflow(page)
        context.close()


def check_writeup_article_theme_toggle(browser: Browser) -> None:
    """The baked header's theme toggle was inert on these pages; it works now."""
    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = context.new_page()
    page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
    before = page.evaluate("document.body.classList.contains('light-mode')")
    # The page's own scroll bar belongs to <html>, so that has to follow the theme too.
    scroll_bar = "getComputedStyle(document.documentElement).colorScheme"
    assert page.evaluate(scroll_bar) == ("light" if before else "dark"), "the scroll bar does not match the theme"
    page.locator("#theme-toggle").click()
    page.wait_for_timeout(100)
    assert page.evaluate("document.body.classList.contains('light-mode')") is not before
    assert page.evaluate(scroll_bar) == ("dark" if before else "light"), "the scroll bar did not change with the theme"
    assert page.evaluate("document.cookie.includes('pt_theme=')")
    context.close()


def check_search(browser: Browser) -> None:
    """Ctrl+K reaches Observer and Breakpoint, puts typing mistakes right, and keeps its results on screen."""
    for size in ({"width": 1366, "height": 768}, {"width": 390, "height": 844}):
        context = browser.new_context(viewport=size)
        page = context.new_page()
        page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
        page.keyboard.press("Control+k")
        box = page.get_by_role("combobox", name="Search site")
        options = page.get_by_role("option")
        assert options.first.inner_text().startswith("Home")

        box.fill("smb")
        expect(options).to_have_count(10)
        assert page.locator(".command-panel").evaluate("e => e.getBoundingClientRect().bottom <= innerHeight")
        box.press("ArrowUp")  # round to the last result, which scrolls into view
        last = page.locator(".command-item.is-active")
        expect(last).to_contain_text("Search the links")
        expect(last).to_be_in_viewport(ratio=0.95)
        expect(page.locator(".command-note")).to_be_empty()

        box.fill("nmpa")
        expect(page.locator(".command-note")).to_have_text("Nothing for “nmpa”. Showing “nmap”.")
        expect(options.first).to_contain_text("Nmap")
        assert_no_overflow(page)

        box.fill("T1059")
        expect(options.first).to_contain_text("cmd.exe and batch execution")
        box.press("Enter")
        page.wait_for_url("**/observer/?id=ref-windows-cmd-exe-and-batch-execution")
        page.keyboard.press("Control+k")
        page.get_by_role("combobox", name="Search site").fill("night shift")
        expect(page.get_by_role("option").first).to_contain_text("Breakpoint level")
        page.get_by_role("option").first.click()
        page.wait_for_url("**/breakpoint/#py-01")
        context.close()


def check_search_when_slow(browser: Browser) -> None:
    """Letters typed straight after Ctrl+K all count, and Enter waits for the lists."""
    for what, slow, wait in (
        ("frame", "const f = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (c) => setTimeout(() => f(c), 400);", 600),
        ("lists", "const f = window.fetch.bind(window); window.fetch = async (...a) => { if (String(a[0]).endsWith('index.json')) await new Promise((d) => setTimeout(d, 1500)); return f(...a); };", 0),
    ):
        context = browser.new_context(viewport={"width": 1366, "height": 768})
        page = context.new_page()
        page.add_init_script(slow)
        page.goto(f"{BASE_URL}/links/", wait_until="load")
        page.keyboard.press("Control+k")
        page.keyboard.type("luch")
        assert page.locator(".command-input").input_value() == "luch", what
        page.wait_for_timeout(wait)
        page.keyboard.press("Enter")
        expect(page).to_have_url(re.compile(r"/space-desk/#luch-5x$"))
        context.close()


def click_outside_open_menu(page: Page) -> None:
    """Press the pointer on the article, just below the open header.

    Clicking main at a fixed corner was flaky in CI: the header is still
    unfolding when the click starts, so Playwright's hit-test lands on the
    header, and its retries scroll main into view (smoothly, as the page asks)
    until that corner sits under the sticky header for good. Wait for the fold
    to finish, then press a point that is provably main and not the header.
    """
    # Transitions only: the brand mark's radar pulse is an infinite animation.
    page.wait_for_function(
        "!document.querySelector('.site-header').getAnimations({ subtree: true })"
        ".some(animation => animation instanceof CSSTransition)"
    )
    point = page.evaluate(
        """() => {
          const header = document.querySelector('.site-header').getBoundingClientRect();
          const main = document.querySelector('main').getBoundingClientRect();
          return { x: main.left + 8, y: Math.max(header.bottom, main.top) + 8 };
        }"""
    )
    assert page.evaluate(
        """({ x, y }) => {
          const target = document.elementFromPoint(x, y);
          return !!target?.closest('main') && !target.closest('.site-header');
        }""",
        point,
    )
    page.mouse.click(point["x"], point["y"])


def check_mobile_menu(browser: Browser) -> None:
    for width, height in ((320, 568), (390, 844), (768, 1024), (844, 390)):
        context = browser.new_context(viewport={"width": width, "height": height})
        page = context.new_page()
        page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
        toggle = page.locator(".site-menu-toggle")
        assert toggle.is_visible()
        assert toggle.get_attribute("aria-label") == "Open site menu"
        assert toggle.bounding_box()["height"] >= 44
        assert page.locator("#site-menu").get_attribute("inert") == ""

        toggle.focus()
        page.keyboard.press("Enter")
        assert toggle.get_attribute("aria-expanded") == "true"
        assert page.locator("#site-menu").get_attribute("inert") is None
        assert page.get_by_role("button", name="Search").is_visible()
        assert page.locator("#theme-toggle").is_visible()
        page.locator(".site-nav a:focus").wait_for(state="visible")
        assert page.evaluate("document.activeElement?.closest('.site-nav') !== null")
        assert_no_overflow(page)

        page.keyboard.press("Escape")
        assert toggle.get_attribute("aria-expanded") == "false"
        assert toggle.evaluate("element => document.activeElement === element")

        toggle.click()
        assert toggle.get_attribute("aria-expanded") == "true"
        click_outside_open_menu(page)
        assert toggle.get_attribute("aria-expanded") == "false"
        context.close()

    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
    toggle = page.locator(".site-menu-toggle")
    toggle.click()
    page.set_viewport_size({"width": 1200, "height": 800})
    page.wait_for_timeout(100)
    assert toggle.is_hidden()
    assert page.locator("#site-menu").get_attribute("inert") is None
    assert page.locator("#site-menu").get_attribute("aria-hidden") == "false"
    context.close()


def check_no_javascript_navigation(browser: Browser) -> None:
    context = browser.new_context(
        java_script_enabled=False, viewport={"width": 390, "height": 844}
    )
    page = context.new_page()

    page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
    # The header paints collapsed; without scripting the Menu control is a
    # plain #site-menu link and :target opens the nav.
    toggle = page.locator("a.site-menu-toggle")
    assert toggle.is_visible()
    # Same height as the scripted header, so upgrading it shifts nothing.
    js_context = browser.new_context(viewport={"width": 390, "height": 844})
    js_page = js_context.new_page()
    js_page.goto(f"{BASE_URL}{ARTICLE}", wait_until="networkidle")
    assert js_page.locator("button.site-menu-toggle").count() == 1
    assert js_page.locator(".site-header").bounding_box()["height"] == (
        page.locator(".site-header").bounding_box()["height"]
    )
    js_context.close()
    assert toggle.bounding_box()["height"] >= 44
    assert page.locator(".site-header .site-nav").is_hidden()
    toggle.click()
    page.wait_for_timeout(300)
    assert page.locator(".site-header .site-nav").is_visible()
    assert_core_navigation(page, "Writeups")
    # Still readable without scripting: gutters come from CSS, not from JS.
    box = page.locator(".markdown-body").bounding_box()
    assert box and box["x"] >= 8
    assert_no_overflow(page)

    # The Observer form is plain HTML, so it still reaches the results page.
    page.goto(f"{BASE_URL}/#launch", wait_until="networkidle")
    # No drawings without scripting, so no empty windows either.
    assert page.locator("#launcher .launch-view:visible").evaluate_all("all => all.map((v) => v.dataset.view)") == ["code", "bingo"]
    page.locator("#observer-q").fill("4625")
    page.locator("#launch form[action='/observer/'] button[type=submit]").click()
    page.wait_for_url("**/observer/?q=4625")
    context.close()


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        check_protected_home_hero_and_sequence(browser)
        check_home_hero_with_reduced_motion(browser)
        check_launcher(browser)
        check_navigation_states(browser)
        check_writeup_article_reading(browser)
        check_writeup_article_theme_toggle(browser)
        check_search(browser)
        check_search_when_slow(browser)
        check_mobile_menu(browser)
        check_no_javascript_navigation(browser)
        browser.close()
    print("Foundation and homepage browser checks passed.")


if __name__ == "__main__":
    main()
