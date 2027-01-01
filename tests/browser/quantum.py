"""Browser journeys for Quantum (/quantum/): the figure worked as a reader would work it, and the line
about the reader's own visit. The chances are already checked in tests/quantum/run.mjs, and here the
dice are held to them. Run one part with: python quantum.py figure
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("QUANTUM_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 900}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, where: str = "", size: dict = DESKTOP, calm: bool = True) -> Page:
    context = browser.new_context(viewport=size, reduced_motion="reduce" if calm else "no-preference")
    # A frame's time can be a little before the moment that asked for it. Here it always is.
    context.add_init_script("const own = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (then) => own((time) => then(time - 20));")
    page = context.new_page()
    page.set_default_timeout(8000)
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.goto(f"{BASE}/quantum/{where}", wait_until="load")
    expect(page.locator("body.qt-ready")).to_be_attached(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    host = BASE.split("/")[2]
    outside = [url for url in page.asked if url.startswith("http") and url.split("/")[2] != host]
    assert not outside, (what, "asked somebody else", outside)
    page.context.close()


def put(page: Page, lock: str, when: str = "after", slip: int = 0) -> None:
    for name, value in (("lock", lock), ("when", when), ("slip", str(slip))):
        page.select_option(f"#{name}", value)


def ink(page: Page, name: str) -> int:
    """How many dots of the drawing are in this colour."""
    return page.evaluate("""(name) => {
      const field = document.getElementById('field'), probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      probe.fillStyle = getComputedStyle(document.body).getPropertyValue(name); probe.fillRect(0, 0, 1, 1); const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
      const all = field.getContext('2d').getImageData(0, 0, field.width, field.height).data; let many = 0;
      for (let i = 0; i < all.length; i += 4) if (all[i + 3] > 120 && Math.abs(all[i] - r) + Math.abs(all[i + 1] - g) + Math.abs(all[i + 2] - b) < 40) many += 1;
      return many; }""", name)


def check_figure(browser: Browser) -> None:
    """The sentence says how often a look does it, and the looks agree with it."""
    page = open_page(browser)
    crux, count = page.locator("#crux"), page.locator("#count")
    for lock, slip, words in (("15", 0, "50 times in 100"), ("15", 3, "42 times in 100"), ("21", 0, "28 times in 100"), ("21", 1, "23 times in 100"), ("21", 2, "8 times in 100"), ("21", 3, "6 times in 100, as a guess would")):
        put(page, lock, "after", slip)
        expect(crux).to_have_text(f"gives the key away {words}")
        for _ in range(10):
            page.click("#look-more")
        expect(count).to_contain_text("Of 1,000 looks")
        won = int(re.search(r"looks, ([\d,]+)", count.inner_text())[1].replace(",", "")) / 10
        # Five in a hundred either way is more than three times as far as chance should take a thousand looks.
        assert abs(won - int(words.split()[0])) < 5.5, (lock, slip, won)
    put(page, "none")
    expect(crux).to_have_text("tells you nothing")
    page.click("#look")
    expect(count).to_have_text("1 look, and nothing learned.")
    expect(page.locator("#run")).to_contain_text("nothing to spoil")
    put(page, "21", "now")
    expect(crux).to_have_text("gives you one step, picked by chance")
    page.click("#look-more")
    expect(count).to_have_text("100 looks, and nothing learned.")
    expect(page.locator("#told b")).to_contain_text("It came out as step")
    finish(page, "figure")


def check_answers(browser: Browser) -> None:
    """Every answer can be reached with the keyboard, and says what it is worth."""
    page = open_page(browser)
    field, told = page.locator("#field"), page.locator("#told")
    field.focus()
    page.keyboard.press("Home")
    expect(told).to_contain_text("It is no use.")
    said = {0: told.inner_text()}
    for at in range(1, 128):
        page.keyboard.press("ArrowRight")
        said[at] = told.inner_text()
        assert field.get_attribute("aria-valuenow") == str(at), at
    page.keyboard.press("ArrowRight")
    expect(field).to_have_attribute("aria-valuenow", "127")
    assert not [at for at, words in said.items() if not re.search(rf"^Answer {at}\n", words) or re.search(r"undefined|NaN|\bnull\b", words)], said
    assert "so the rhythm is 6" in said[21] and "They share 3 and 7 with 21" in said[21] and "The key is open." in said[21], said[21]
    assert "because 2/6 looks just the same" in said[43], said[43]
    assert "and 12 steps do come back to 1. But that is 2 times round" in said[11], said[11]
    assert "The rhythm is 6, but 18 steps come back to 1 as well. Halfway leaves 8" in said[7], said[7]
    assert sum("The key is open." in words for words in said.values()) > 4
    # The mouse reads them too, and only when it is really moved.
    box = field.bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + 60)
    first = told.inner_text()
    page.mouse.move(box["x"] + box["width"] * 0.7, box["y"] + 60)
    assert told.inner_text() != first
    finish(page, "answers")


def check_drawing(browser: Browser) -> None:
    """Red is for what gives the key away, and for nothing else."""
    page = open_page(browser)
    for lock, when, slip, red in (("21", "after", 0, True), ("15", "after", 0, True), ("none", "after", 0, False), ("21", "now", 0, False)):
        put(page, lock, when, slip)
        have = ink(page, "--signal")
        assert (have > 40) is red, (lock, when, have)
        assert ink(page, "--text") > 40, (lock, when)
    put(page, "21")
    expect(page.locator("#marks span")).to_have_text(["0", "1/6", "2/6", "3/6", "4/6", "5/6"])
    dark = ink(page, "--signal")
    page.evaluate("document.body.classList.toggle('light-mode')")
    page.wait_for_timeout(200)
    assert dark > 40 and ink(page, "--signal") > 40, "the drawing did not change with the theme"
    finish(page, "drawing")

    # Without a wish for less movement, the arrows begin straight and then take their own turns.
    page = open_page(browser, calm=False)
    page.locator("#field").scroll_into_view_if_needed()
    page.wait_for_timeout(1800)
    still = page.evaluate("document.getElementById('field').toDataURL()")
    page.wait_for_timeout(400)
    assert still == page.evaluate("document.getElementById('field').toDataURL()"), "it never comes to rest"
    page.select_option("#lock", "15")
    page.wait_for_timeout(250)
    moving = page.evaluate("document.getElementById('field').toDataURL()")
    page.wait_for_timeout(1500)
    assert moving != page.evaluate("document.getElementById('field').toDataURL()"), "it did not move"
    finish(page, "movement")


def check_words(browser: Browser) -> None:
    """The words in the text set the figure, and the older addresses still lead somewhere."""
    page = open_page(browser)
    links = page.locator("a.turn-see")
    assert links.count() >= 6, links.count()
    for at in range(links.count()):
        one = links.nth(at)
        name = one.inner_text()
        want = one.evaluate("(one) => ({ ...one.dataset })")
        one.click()
        expect(page.locator("#lock")).to_have_value(want.get("lock") or "21")
        expect(page.locator("#when")).to_have_value(want.get("when") or "after")
        expect(page.locator("#slip")).to_have_value(want.get("slip") or "0")
        top = page.evaluate("document.getElementById('figure').getBoundingClientRect().top")
        assert 0 <= top < 160, (name, top)
    assert page.url.endswith("/quantum/"), page.url
    for was, now in (("one", "all"), ("two-same", "all"), ("share-listened", "left-out"), ("break-55-2", "figure"), ("change", "do")):
        page.evaluate("(to) => { scrollTo(0, 0); location.hash = to; }", was)
        page.wait_for_timeout(120)
        top = page.evaluate("(id) => document.getElementById(id).getBoundingClientRect().top", now)
        end = page.evaluate("scrollY + innerHeight >= document.documentElement.scrollHeight - 2")
        assert 0 <= top < 200 or end, (was, now, top)
    finish(page, "words")


def check_visit(browser: Browser) -> None:
    """How the reader's own visit was sealed: from one line of the answer, and never their address."""
    for kind, words in (("X25519MLKEM768", "your browser and ours agreed on X25519MLKEM768"), ("X25519", "This page came to you the old way, by X25519."), (None, None)):
        context = browser.new_context(viewport=DESKTOP, ignore_https_errors=True)

        def serve(route):
            url = route.request.url.split("site.test", 1)[1]
            if url.startswith("/cdn-cgi/trace"):
                route.fulfill(status=200 if kind else 404, content_type="text/plain", body=f"fl=1\nip=203.0.113.77\nts=1\ntls=TLSv1.3\nkex={kind}\n" if kind else "")
            else:
                got = context.request.get(f"{BASE}{url}")
                route.fulfill(status=got.status, headers={"content-type": got.headers.get("content-type", "")}, body=got.body())

        context.route("https://site.test/**", serve)
        page = context.new_page()
        page.goto("https://site.test/quantum/", wait_until="load")
        expect(page.locator("body.qt-ready")).to_be_attached(timeout=15000)
        if words:
            expect(page.locator("#visit")).to_contain_text(words)
        else:
            page.wait_for_timeout(300)
            expect(page.locator("#visit")).to_be_hidden()
        assert "203.0.113.77" not in page.content(), "the reader's address is on the page"
        assert page.evaluate("JSON.stringify({ ...localStorage })").count("203.0.113") == 0
        context.close()


def check_look(browser: Browser) -> None:
    """Nothing runs off the side, nothing jumps, and everything is large enough to hit."""
    for width in (320, 390, 768, 1366, 1920):
        page = open_page(browser, size={"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        small = page.evaluate("[...document.querySelectorAll('main button, main select, #field')].filter((one) => { const box = one.getBoundingClientRect(); return box.width < 24 || box.height < 24; }).map((one) => one.id)")
        assert not small, (width, small)
        where = lambda: page.evaluate("document.getElementById('essay').getBoundingClientRect().top + scrollY")
        was = where()
        for lock, when, slip in (("15", "after", 2), ("none", "after", 0), ("21", "now", 0), ("21", "after", 3)):
            put(page, lock, when, slip)
            page.click("#look-more")
            assert abs(where() - was) < 2, (width, lock, when, slip, where() - was)
        over = page.evaluate("[...document.querySelectorAll('#marks span')].filter((one) => { const box = one.getBoundingClientRect(); return box.left < 0 || box.right > innerWidth; }).length")
        assert not over, (width, over)
        finish(page, f"{width}px")


def check_without(browser: Browser) -> None:
    """The text and the charts are there without JavaScript."""
    context = browser.new_context(viewport=PHONE, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/quantum/", wait_until="load")
    expect(page.locator("#crux")).to_have_text("gives the key away 28 times in 100")
    expect(page.locator("noscript p").first).to_be_visible()
    expect(page.locator("#visit")).to_be_hidden()
    assert page.locator("main svg circle").count() == 6
    assert page.locator("#essay h2").count() == 8
    context.close()


CHECKS = {"figure": check_figure, "answers": check_answers, "drawing": check_drawing, "words": check_words, "visit": check_visit, "look": check_look, "without": check_without}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"quantum: {name} passed")
        browser.close()
