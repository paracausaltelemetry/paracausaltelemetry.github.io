"""Browser journeys for DNS (/dns/): the live figure, the table and a typed name, with the sums
already checked in tests/dns/run.mjs. The resolver is stood in for, so nothing here asks Google.
"""
import json
import os
import re
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("DNS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
KIND = {"A": 1, "NS": 2, "DS": 43}
# A made-up shop: two servers of its own, and one that is named in somebody else's domain.
SAYS = {
    "example/NS": ["ns.nic.example."], "test/NS": ["ns.nic.test."], "example/DS": ["1 13 2 00"],
    "shop.example/NS": ["a.shop.example.", "b.shop.example.", "c.host.test."], "host.test/NS": ["a.host.test."],
    "www.shop.example/A": ["192.0.2.10"],
}


def resolver(asked: list):
    def answer(route) -> None:
        query = parse_qs(urlparse(route.request.url).query)
        name, kind = query["name"][0], query["type"][0]
        asked.append((name, route.request.headers.get("referer")))
        records = [{"name": f"{name}.", "type": KIND[kind], "data": data} for data in SAYS.get(f"{name}/{kind}", [])]
        status = 3 if name.startswith("nobody.") else 0
        route.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"Status": status, "Answer": records}))
    return answer


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, answers=None, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.route("https://dns.google/**", answers or resolver(page.asked))
    page.goto(f"{BASE}/dns/{path}", wait_until="load")
    expect(page.locator("html.rest-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def check_figure(browser: Browser) -> None:
    """It opens on the WHO and CERN. Lying reddens what it reaches, and going quiet loses nothing."""
    page = open_page(browser)
    say, then, tree = page.locator(".rest-say"), page.locator("#then"), page.locator("#tree")
    expect(say).to_contain_text("can involve 18 servers, run by seven organisations. Any one of them could forge the answer. None of them alone could make the name disappear.")
    expect(then).to_contain_text("www.who.int can be forged, in about one fresh lookup in five. CERN runs one of the five servers for who.int.")
    expect(then).to_contain_text("who.int is unsigned")
    assert tree.locator("li.is-false .rest-zone").all_inner_texts() == ["who.int", "www.who.int", "cern.ch"]
    assert tree.locator("path.is-false").count() == 1
    page.locator("#who button", has_text="ICANN").click()
    expect(then).to_contain_text("ICANN runs three of the six servers for .int.")
    page.locator("#act-quiet").click()
    expect(then).to_contain_text("www.who.int can still be found.")
    assert tree.locator(".is-false, .is-lost").count() == 0
    # Google runs every server for its own zone, so its silence is the end of it.
    page.locator('.rest-try [data-name="www.google.com"]').click()
    expect(page.locator("#act-quiet")).to_have_attribute("aria-pressed", "true")
    page.locator("#who button", has_text="Google").click()
    expect(then).to_contain_text("www.google.com cannot be found.")
    expect(tree.locator("li.is-name")).to_have_class(re.compile("is-lost"))
    expect(page).to_have_url(re.compile(r"#www\.google\.com$"))
    assert not page.asked, page.asked
    finish(page, "the figure")


def check_table(browser: Browser) -> None:
    """Every one of the thirty draws, says the same as its row, and fits the window."""
    page = open_page(browser)
    words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
    rows = page.locator(".rest-thirty tbody tr")
    expect(rows).to_have_count(30)
    for name, servers, forge, _, lose in rows.evaluate_all("all => all.map((row) => [...row.cells].map((cell) => cell.textContent.trim()))"):
        page.evaluate("name => document.querySelector(`tr [data-name='${name}']`).click()", name)
        expect(page.locator("#name")).to_have_value(name)
        expect(page.locator("#servers")).to_have_text(servers)
        assert page.locator("#who .is-forge").count() == int(forge), (name, forge)
        assert page.locator("#who button span:last-child", has_text="lost").count() == int(lose), (name, lose)
        organisations = page.locator("#who li").count()
        expect(page.locator("#people")).to_have_text(f"{words[organisations] if organisations <= 10 else organisations} organisations")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
    assert page.evaluate("document.querySelector('#live').getBoundingClientRect().top < innerHeight")
    finish(page, "the table")


def check_typed(browser: Browser) -> None:
    """A typed name is asked about, tidied up first, and only when the reader says so."""
    page = open_page(browser, "#www.shop.example")
    note = page.locator("#note")
    expect(note).to_have_text("The map shows www.who.int. Press the button to look up www.shop.example.")
    assert not page.asked  # a link alone asks nobody
    page.locator(".rest-go").click()
    expect(note).to_have_text(re.compile(r"^Looked up just now, with \d+ questions\.$"))
    expect(page.locator(".rest-say")).to_contain_text("can involve 6 servers, run by four organisations.")
    assert sorted(page.locator("#who b").all_inner_texts()) == ["host.test", "nic.example", "nic.test", "shop.example"]
    assert page.asked and all(sent is None for _, sent in page.asked), page.asked
    box = page.locator("#name")
    box.fill("HTTPS://WWW.Shop.Example/basket?x=1")
    box.press("Enter")
    expect(box).to_have_value("www.shop.example")
    for typed, said in (("nobody.shop.example", "There is no such name. The map still shows www.shop.example."), ("<b>no</b>", "Type a name such as www.example.org."), ("plain", "Type a name such as www.example.org.")):
        box.fill(typed)
        box.press("Enter")
        expect(note).to_have_text(said)
    finish(page, "a typed name")

    page = open_page(browser, answers=lambda route: route.abort())
    page.locator("#name").fill("www.shop.example")
    page.locator("#name").press("Enter")
    expect(page.locator("#note")).to_contain_text("The resolver could not be reached, so only the thirty measured names will work.")
    page.locator('.rest-try [data-name="www.cam.ac.uk"]').click()
    expect(page.locator("#people")).to_have_text("11 organisations")
    page.context.close()


def check_reading(browser: Browser) -> None:
    """Without JavaScript the essay is whole. On a phone nothing is too wide or too small to press."""
    context = browser.new_context(java_script_enabled=False, viewport=DESKTOP)
    page = context.new_page()
    page.goto(f"{BASE}/dns/")
    expect(page.locator("h1")).to_have_text("CERN can answer for the World Health Organization")
    expect(page.locator(".rest-text h2")).to_have_count(8)
    expect(page.locator(".rest-thirty tbody tr")).to_have_count(30)
    context.close()
    for size, scheme in ((PHONE, "light"), ({"width": 320, "height": 700}, "dark"), ({"width": 1100, "height": 800}, "dark")):
        page = open_page(browser, "#www.cam.ac.uk", size, color_scheme=scheme)
        expect(page.locator("#people")).to_have_text("11 organisations")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), size
        small = page.evaluate("[...document.querySelectorAll('main button, main input')].filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.height < 24 || box.width < 24); }).map((one) => one.outerHTML)")
        assert not small, (size, small)
        finish(page, str(size))
    page = open_page(browser, "#signatures")
    assert page.locator("#signatures").evaluate("one => Math.abs(one.getBoundingClientRect().top) < innerHeight"), "the address goes to its heading"
    finish(page, "a heading in the address")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch()
    for check in (check_figure, check_table, check_typed, check_reading):
        check(chromium)
        print(f"{check.__name__} passed")
    chromium.close()
