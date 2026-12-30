"""Browser journeys for Signing in (/signing-in/): the four views, with every rule already
checked in tests/signing-in/run.mjs. Run one part with: python signing_in.py after
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("SIGNING_IN_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
WAYS = ["A password", "Password and code", "Password and phone", "A passkey", "Another account", "Windows (Kerberos)", "Windows (NTLM)"]


def open_page(browser: Browser, path: str = "/signing-in/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.si-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.si-view:visible [data-part="{name}"]')


def button(page: Page, name: str, words: str):
    return part(page, name).get_by_role("button", name=words, exact=True)


def has(page: Page, who: str) -> list:
    return part(page, "holds").locator("li", has=page.locator("h4", has_text=re.compile(f"^{who}$"))).get_by_role("button").all_inner_texts()


def to_the_end(page: Page) -> None:
    while part(page, "next").is_enabled():
        part(page, "next").click()


def check_follow(browser: Browser) -> None:
    """Each way is told to its end, with and without a thief, and the address follows."""
    page = open_page(browser)
    expect(part(page, "title")).to_have_text("You open your mail")
    expect(part(page, "back")).to_be_disabled()
    assert part(page, "ways").get_by_role("button").all_inner_texts() == WAYS
    for way in WAYS:
        for middle in (False, True):
            button(page, "ways", way).click()
            if (part(page, "middle").get_attribute("aria-pressed") == "true") != middle:
                part(page, "middle").click()
            expect(part(page, "middle")).to_have_attribute("aria-pressed", str(middle).lower())
            expect(part(page, "count")).to_have_text(re.compile(r"^1 of \d$"))
            assert page.locator(".si-party.is-thief").count() == int(middle), way
            to_the_end(page)
            # The thief is in only where it says so, and holds the thing that let them in.
            ended = part(page, "end").inner_text()
            assert ("thief is in" in ended) == ("is-thief" in part(page, "end").get_attribute("class")), ended
            stolen = [thing for thing in has(page, "Fake site|The thief") if re.search("ookie|Session", thing)]
            assert bool(stolen) == ("thief is in" in ended), (way, middle, stolen)
    expect(page).to_have_url(re.compile("#follow-ntlm-middle$"))
    finish(page, "all seven ways")

    page = open_page(browser, "/signing-in/#follow-code-middle")
    assert has(page, "Phone") == ["Code secret"] and has(page, "Fake site") == [] and has(page, "Web site") == ["Hash of it", "Code secret"]
    # The arrow keys go through the drawing, and a click goes to any step.
    page.locator(".si-rung").first.focus()
    page.keyboard.press("ArrowDown")
    expect(part(page, "title")).to_have_text("You type your password")
    assert has(page, "Fake site") == ["Password"]
    expect(part(page, "holds").locator(".is-new")).to_have_text(["Password"])
    page.keyboard.press("End")
    assert has(page, "Fake site") == ["Password", "Code", "Cookie"]
    page.keyboard.press("Home")
    assert has(page, "Fake site") == []
    page.get_by_role("button", name="Step 7: The thief gets the cookie").click()
    expect(page.locator(".si-rung[aria-current]")).to_have_attribute("aria-label", "Step 7: The thief gets the cookie")
    # Anything that somebody holds says what it is, and leads to what a theft of it is worth.
    thief = part(page, "holds").locator(".is-thief")
    thief.get_by_role("button", name="Cookie").click()
    expect(part(page, "about")).to_contain_text("Whoever sends it is you")
    assert "null" not in part(page, "about").inner_text()
    thief.get_by_role("button", name="Cookie").click()
    expect(part(page, "about")).to_be_hidden()
    thief.get_by_role("button", name="Password").click()
    part(page, "about").get_by_role("link").click()
    expect(part(page, "rows").locator("[aria-expanded=true]")).to_contain_text("The password")
    expect(page).to_have_url(re.compile("#after$"))
    page.go_back()
    expect(part(page, "title")).to_have_text("You follow a link in an email")
    # A cookie that was given out can be read.
    page.get_by_role("button", name="Step 7: The thief gets the cookie").click()
    part(page, "read").click()
    expect(part(page, "what")).to_have_text("A cookie, as a site sets it")
    finish(page, "the steps")

    # Play goes on by itself, and stops when it is told to.
    page = open_page(browser, "/signing-in/#follow-passkey")
    page.clock.install()
    part(page, "play").click()
    expect(part(page, "play")).to_have_text("Pause")
    page.clock.run_for(5100)
    expect(part(page, "count")).to_have_text("2 of 6")
    part(page, "play").click()
    page.clock.run_for(9000)
    expect(part(page, "count")).to_have_text("2 of 6")
    part(page, "play").click()
    page.clock.run_for(30000)
    expect(part(page, "count")).to_have_text("6 of 6")
    expect(part(page, "play")).to_have_text("Play")
    finish(page, "play")


def check_stops(browser: Browser) -> None:
    """The grid can be clicked and walked, and says why for every square."""
    page = open_page(browser, "/signing-in/#stops")
    expect(part(page, "answer")).to_have_text("Gets in")
    assert part(page, "grid").get_by_role("button").count() == 48
    part(page, "grid").get_by_role("button", name="Live fake page, A passkey: Stopped").click()
    expect(part(page, "answer")).to_have_text("Stopped")
    expect(part(page, "words")).to_contain_text("for another one")
    expect(page).to_have_url(re.compile("#stops-middle-passkey$"))
    page.keyboard.press("ArrowLeft")
    expect(part(page, "answer")).to_have_text("Gets in")
    page.keyboard.press("ArrowUp")
    expect(part(page, "answer")).to_have_text("Stopped")
    page.keyboard.press("Home")
    expect(part(page, "kind")).to_have_text("A password")
    for _ in range(9):
        page.keyboard.press("ArrowDown")
    expect(part(page, "attack")).to_contain_text("rings the help desk")
    expect(part(page, "answer")).to_have_text("Sometimes")
    assert page.locator(".si-grid [aria-pressed=true]").count() == 1 and page.locator(".si-grid [tabindex='0']").count() == 1
    part(page, "on").click()
    expect(part(page, "sum")).to_contain_text("Nobody has done anything yet")
    finish(page, "the grid")
    page = open_page(browser, "/signing-in/#stops-sim-text")
    expect(part(page, "kind")).to_have_text("A password and a code by text message")
    finish(page, "one square, by its address")


def left(page: Page) -> dict:
    return dict(part(page, "rows").locator("li").evaluate_all("all => all.map((li) => [li.querySelector('b').textContent, li.querySelector('.si-left').textContent])"))


def check_after(browser: Browser) -> None:
    """Every button changes what it should, and says why the others did not."""
    page = open_page(browser, "/signing-in/#after")
    assert left(page)["The password"] == "No end" and left(page)["A ticket to get tickets (TGT)"] == "7 days"
    expect(part(page, "reset")).to_be_hidden()
    button(page, "since", "r.lopez changes the password").click()
    now = left(page)
    assert now["The password"] == "5 minutes" and now["A refresh token"] == "Stops now" and now["A ticket to get tickets (TGT)"] == "7 days", now
    expect(page.locator(".si-why:visible")).to_contain_text("r.lopez changes the password: no help.")
    button(page, "before", "Signed in without a password").click()
    assert left(page)["A refresh token"] == "No end"
    expect(page).to_have_url(re.compile("#after-nopass-change$"))
    button(page, "before", "Credential Guard").click()
    assert left(page)["The hash that Windows keeps"] == "Never got away" and left(page)["A ticket for one server"] == "10 hours"
    for name in ["An admin resets it, twice", "Revoke the sessions", "Disable the account", "Reset krbtgt, twice"]:
        button(page, "since", name).click()
    expect(part(page, "sum")).to_have_text("You have pressed everything. Tomorrow one of these still works: another site's own cookie.")
    # A bar is as long as it says: none for what never got away, all the way for what has no end.
    page.wait_for_timeout(600)
    wide = part(page, "rows").locator("li").evaluate_all("all => Object.fromEntries(all.map((li) => [li.querySelector('b').textContent, li.querySelector('i').getBoundingClientRect().width / li.querySelector('.si-bar').getBoundingClientRect().width]))")
    assert wide["The hash that Windows keeps"] == 0 and wide["Another site's own cookie"] > 0.99 and 0.45 < wide["A ticket for one server"] < 0.53, wide
    part(page, "reset").click()
    assert left(page)["The password"] == "No end" and page.locator(".si-acts [aria-pressed=true]").count() == 0
    # The marks stand where the bars end.
    page.wait_for_timeout(600)
    ends = page.evaluate("""() => { const bar = [...document.querySelectorAll('.si-rows li')].find((li) => li.textContent.startsWith('A ticket to get tickets')).querySelector('i').getBoundingClientRect().right; const mark = [...document.querySelectorAll('.si-marks span')].find((s) => s.textContent === '7 days').getBoundingClientRect(); return bar - (mark.left + mark.right) / 2; }""")
    assert abs(ends) < 2, ends
    finish(page, "after a theft")


def check_read(browser: Browser) -> None:
    """The examples are read, a pasted one is read and stays here, and nonsense is explained."""
    page = open_page(browser, "/signing-in/#read-id")
    expect(part(page, "what")).to_have_text("An ID token, signed with an elliptic curve key")
    token = part(page, "text").inner_text()
    sent = []
    page.on("request", lambda request: sent.append(request.url))
    for value, words in [("access", "An access token, signed with an elliptic curve key"), ("app", "An access token, for an app by itself, signed with an elliptic curve key"), ("forged", "A token (JWT), signed by nobody"), ("cookie", "A cookie, as a site sets it"), ("weak", "A cookie, as a site sets it")]:
        part(page, "which").select_option(value)
        expect(part(page, "what")).to_have_text(words)
        expect(page).to_have_url(re.compile(f"#read-{value}$"))
    assert part(page, "notices").locator(".is-watch").count() == 3
    page.get_by_role("button", name="Paste your own").click()
    expect(part(page, "typed")).to_be_focused()
    expect(part(page, "note")).to_have_text("Paste a token or a cookie to read it.")
    part(page, "typed").fill(f"Bearer {token}")
    expect(part(page, "what")).to_have_text("An ID token, signed with an elliptic curve key")
    part(page, "typed").fill("hello")
    expect(part(page, "note")).to_contain_text("This is not a token")
    expect(part(page, "reading")).to_be_hidden()
    # Whatever is inside is shown as text.
    part(page, "typed").fill("eyJhbGciOiJub25lIn0.eyJuYW1lIjoiPGltZyBzcmM9eCBvbmVycm9yPWFsZXJ0KDEpPiJ9.")
    expect(part(page, "claims")).to_contain_text("<img src=x onerror=alert(1)>")
    assert page.locator(".si-open img").count() == 0
    page.wait_for_timeout(350)
    expect(page).to_have_url(re.compile("#read-own$"))
    assert not sent, sent
    finish(page, "reading")


def check_phone(browser: Browser) -> None:
    """On a phone the drawing and the words both fit, and everything can be tapped."""
    page = open_page(browser, "/signing-in/#follow-push-middle", PHONE)
    part(page, "next").tap()
    expect(part(page, "title")).to_have_text("You type your password")
    page.locator('.si-tabs a[data-go="after"]').tap()
    button(page, "since", "Disable the account").tap()
    assert left(page)["The password"] == "Stops now"
    page.locator('.si-tabs a[data-go="stops"]').tap()
    part(page, "grid").get_by_role("button", name="Guess it, A password: Gets in").tap()
    expect(part(page, "answer")).to_have_text("Gets in")
    finish(page, "a phone")


OVERLAPS = """() => {
  const boxes = (selector) => [...document.querySelectorAll(selector)].filter((n) => n.offsetParent).map((n) => { const range = document.createRange(); range.selectNodeContents(n); return [n.textContent, range.getBoundingClientRect()]; });
  const clash = []; for (const group of ['.si-rung span', '.si-party b', '.si-marks span', '.si-grid thead span']) { const all = boxes(group); all.forEach(([a, x], i) => all.slice(i + 1).forEach(([b, y]) => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) clash.push(`${a} / ${b}`); })); }
  const small = [...document.querySelectorAll('.si-main :is(button, select, textarea, summary, .si-tabs a, .si-table a)')].filter((n) => n.offsetParent).map((n) => [n.textContent.slice(0, 20), n.getBoundingClientRect()]).filter(([, r]) => r.width < 24 || r.height < 24).map(([t, r]) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`);
  const desk = document.querySelector('.si').getBoundingClientRect(); const out = [...document.querySelectorAll('.si-view:not([hidden]) *')].filter((n) => n.offsetParent && !n.closest('.visually-hidden')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.right > desk.right + 1 || r.left < desk.left - 1); }).map((n) => `${n.tagName} ${n.textContent.slice(0, 24)}`);
  const cut = [...document.querySelectorAll('.si-view:not([hidden]) button')].filter((n) => n.offsetParent && n.scrollWidth > n.clientWidth + 1).map((n) => `cut: ${n.textContent}`);
  return [...clash, ...small, ...out.slice(0, 5), ...cut, ...(document.documentElement.scrollWidth > innerWidth ? ['the page scrolls sideways'] : [])];
}"""


def sizes(browser: Browser, widths: tuple) -> None:
    for width in widths:
        page = open_page(browser, "/signing-in/", {"width": width, "height": 800})
        page.add_style_tag(content=".si-main { letter-spacing: 0.012em; }")  # Text is a little wider on Linux than on Windows.
        for way in WAYS:
            button(page, "ways", way).click()
            for _ in range(2):
                part(page, "middle").click()
                expect(part(page, "count")).to_have_text(re.compile(r"^1 of \d$"))
                to_the_end(page)
                found = page.evaluate(OVERLAPS)
                assert not found, (width, way, found)
        for hash_ in ("stops", "after-guard-change", "read-id", "read-weak", "read-own"):
            page.goto(f"{BASE}/signing-in/#{hash_}")
            expect(page.locator(f'.si-view[data-view="{hash_.split("-")[0]}"]')).to_be_visible()
            page.wait_for_timeout(120)
            found = page.evaluate(OVERLAPS)
            assert not found, (width, hash_, found)
        finish(page, f"{width} wide")


def check_small(browser: Browser) -> None:
    """Nothing overlaps, is cut off or is too small to tap on a phone or a tablet."""
    sizes(browser, (320, 390, 640, 768))


def check_wide(browser: Browser) -> None:
    """Nor on a wider screen."""
    sizes(browser, (1024, 1366, 1920))


CHECKS = {"follow": check_follow, "stops": check_stops, "after": check_after, "read": check_read, "phone": check_phone, "small": check_small, "wide": check_wide}


def main() -> int:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for name in wanted:
                CHECKS[name](browser)
                print(f"PASS {name}: {CHECKS[name].__doc__.strip()}")
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
