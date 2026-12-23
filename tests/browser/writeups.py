"""Browser journeys for the writeups: search and filters, the attack path and
the contents list.

Run one part with: python writeups.py filters
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("WRITEUPS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1440, "height": 900}
PHONE = {"width": 390, "height": 844}
MACHINE = "/writeups/htb/ethan-bauer/htb-certificate/"
LONGEST = "/writeups/htb/ethan-bauer/htb-darkcorp/"


def open_page(browser: Browser, path: str, size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    return page


def finish(page: Page, name: str) -> None:
    assert page.problems == [], (name, page.problems)
    overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
    assert overflow <= 0, (name, overflow)
    page.context.close()


def titles(page: Page) -> list[str]:
    return page.locator(".writeup-card strong").all_text_contents()


def settle(page: Page) -> None:
    """Waits for a smooth scroll to stop."""
    last = -1
    for _ in range(60):
        page.wait_for_timeout(100)
        now = page.evaluate("scrollY")
        if now == last:
            return
        last = now


def assert_landed(page: Page, name: str) -> None:
    settle(page)
    top = page.evaluate("document.querySelector(':target').getBoundingClientRect().top")
    header = page.evaluate("document.querySelector('.site-header').getBoundingClientRect().bottom")
    assert header <= top <= header + 60, (name, top, header)


def check_filters(browser: Browser) -> None:
    page = open_page(browser, "/writeups/")
    expect(page.locator("#writeup-gallery-count")).to_have_text(re.compile(r"^\d+ writeups$"))
    total = page.locator(".writeup-card").count()
    clear = page.locator("#writeup-gallery-clear")
    expect(clear).to_be_hidden()

    page.click("#writeup-filter-difficulty >> text=Insane")
    insane = page.locator(".writeup-card").count()
    assert 0 < insane < total, insane
    assert set(page.locator(".writeup-card .difficulty-chip").all_text_contents()) == {"insane"}
    page.click("#writeup-filter-system >> text=Linux")
    expect(page.locator(".writeup-gallery-empty")).to_be_visible()
    page.click("#writeup-filter-difficulty >> text=Any")
    linux = page.locator(".writeup-card").count()
    assert all("Linux" in meta for meta in page.locator(".writeup-card-meta").all_text_contents())

    # the search finds writeups about it, then those that only mention it
    page.click("#writeup-gallery-clear")
    assert page.locator(".writeup-card").count() == total
    expect(page.locator("#writeup-gallery-search")).to_be_focused()
    page.keyboard.type("kerberoast")
    divider = page.locator(".writeup-gallery-divider")
    expect(divider).to_have_text(re.compile(r"^Also mentioned in \d+ writeups$"))
    assert "Rebound" in titles(page)[:3], titles(page)
    page.fill("#writeup-gallery-search", "linux")
    assert page.locator(".writeup-card").count() >= linux, "a system is found by its name"

    # the address keeps the choices, through a writeup and back
    page.click("#writeup-filter-difficulty >> text=Hard")
    page.click("#writeup-filter-sort >> text=A-Z")
    expect(page).to_have_url(re.compile(r"\?q=linux&difficulty=hard&sort=title$"))
    shown = titles(page)
    page.route("https://raw.githubusercontent.com/**", lambda route: route.fulfill(body="## Only heading"))
    page.locator(".writeup-card").first.click()
    expect(page.locator("#writeup-reader-section")).to_be_visible()
    page.go_back()
    expect(page.locator("#writeup-gallery")).to_be_visible()
    assert titles(page) == shown
    page.reload()
    expect(page.locator(".writeup-card").first).to_be_visible()
    expect(page.locator("#writeup-gallery-search")).to_have_value("linux")
    expect(page.locator('#writeup-filter-difficulty [aria-pressed="true"]')).to_have_text("Hard")
    page.wait_for_function("(count) => document.querySelectorAll('.writeup-card').length === count", arg=len(shown))
    assert titles(page) == shown
    finish(page, "filters")


def check_path(browser: Browser) -> None:
    for size in (DESKTOP, PHONE):
        page = open_page(browser, LONGEST, size)
        steps = page.locator(".attack-path a")
        assert steps.count() == 11, steps.count()
        tops = [box["y"] for box in (page.locator(".attack-path-leg").first.locator("li").nth(i).bounding_box() for i in range(3))]
        # stairs where there is room, a list going down where there is not
        assert tops == sorted(tops, reverse=size is DESKTOP), tops
        # the images on the way down load late: the page has to keep still
        for step in (10, 4, 7):
            page.evaluate("scrollTo({ top: 0, behavior: 'instant' })")
            steps.nth(step).click()
            assert_landed(page, f"step {step}")
        finish(page, "attack path")
    plain = open_page(browser, "/writeups/thm/blue/thm-juicydetails/")
    assert plain.locator(".attack-path").count() == 0
    finish(plain, "no attack path")


def check_contents(browser: Browser) -> None:
    page = open_page(browser, MACHINE)
    contents = page.locator(".writeup-contents")
    links = contents.locator("nav > ol > li > a")
    expect(links.first).to_be_visible()
    article, beside = page.locator(".markdown-body").bounding_box(), contents.locator("nav").bounding_box()
    assert beside["x"] >= article["x"] + article["width"], "the list sits beside the article"
    target = links.nth(links.count() - 2)
    target.click()
    assert_landed(page, "contents")
    expect(target).to_have_attribute("aria-current", "location")
    assert contents.locator("[aria-current]").count() == 1
    expect(target).to_be_in_viewport()
    # the ids baked in are the ones the page's script would give
    same = page.evaluate("""async () => {
      const html = await (await fetch(location.pathname)).text();
      const baked = new DOMParser().parseFromString(html, 'text/html');
      const ids = (root) => [...root.querySelectorAll('.markdown-body :is(h1,h2,h3,h4,h5)')].map((heading) => heading.id).join();
      return ids(baked) === ids(document);
    }""")
    assert same
    finish(page, "contents beside")

    page = open_page(browser, MACHINE, PHONE)
    expect(page.locator(".writeup-contents nav")).to_be_hidden()
    page.click(".writeup-contents summary")
    page.locator(".writeup-contents a").last.click()
    assert_landed(page, "contents on a phone")
    finish(page, "contents folded")

    context = browser.new_context(viewport=DESKTOP, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}{MACHINE}")
    page.click(".writeup-contents summary")
    page.locator(".writeup-contents nav > ol > li > a").nth(3).click()
    expect(page.locator(":target")).to_have_count(1)
    context.close()


def check_reader(browser: Browser) -> None:
    page = open_page(browser, "/writeups/")
    body = "\n\n".join(["## Reverse shell", "## Compromising sara.b", "## Wireshark analysis", "## ADCS", "## Golden Certificate attack"]).replace("\n\n", "\n\n" + "Some text.\n\n" * 30)
    page.route("https://raw.githubusercontent.com/**", lambda route: route.fulfill(body=body))
    page.goto(f"{BASE}/writeups/?path=HTB/ethan-bauer/htb-certificate.md")
    steps = page.locator(".attack-path a")
    expect(steps).to_have_count(5)
    steps.nth(3).click()
    assert_landed(page, "reader")
    expect(page.locator(".writeup-toc .is-active")).to_have_text("ADCS")
    expect(page.locator("#writeup-reader-section")).to_be_visible()
    # the reader's own headings and lists do not bend the stairs
    page.evaluate("scrollTo({ top: 0, behavior: 'instant' })")
    tops = [steps.nth(i).bounding_box()["y"] for i in range(5)]
    rises = {round(a - b) for a, b in zip(tops, tops[1:])}
    assert len(rises) == 1 and rises.pop() > 10, tops
    finish(page, "reader")


JOURNEYS = {"filters": check_filters, "path": check_path, "contents": check_contents, "reader": check_reader}


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for journey in sys.argv[1:] or JOURNEYS:
            JOURNEYS[journey](browser)
            print(f"writeups: {journey} ok", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
