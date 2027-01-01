"""Browser journeys for Outbreaks (/outbreaks/), the malware museum.

Time is moved on by the test, so nothing waits for an exhibit to play out.
Run one part with: python outbreaks.py stopping
"""
import json
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("OUTBREAKS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
# What to press, in order, to set each one off and then stop it.
PATHS = {
    "cascade": ["Wait a few minutes", "Clean the file"],
    "aids": ["Install the disk", "Run the free cure"],
    "ambulance": ["Run a program", "Delete the infected files"],
    "casino": ["Wait for 15 August", "Switch off, use a backup"],
    "happy99": ["Open the greeting", "Lock the network file", "Send an email"],
    "iloveyou": ["Open the attachment", "Show file extensions"],
    "sql-slammer": ["Release the worm", "Block UDP port 1434"],
    "blaster": ["Go online", "Run shutdown -a"],
    "stuxnet": ["Plug in the USB stick", "Check the rotors yourself"],
    "industroyer": ["Wait until midnight", "Close the breakers by hand"],
    "wannacry": ["Leave it for later", "Register the web address"],
    "notpetya": ["Install the update", "Pull the plug"],
}


def open_page(browser: Browser, path: str = "/outbreaks/", size: dict = DESKTOP, clock: bool = False, saved=None, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    if saved is not None:
        page.add_init_script(f"if (!localStorage.getItem('outbreaks:v1')) localStorage.setItem('outbreaks:v1', {json.dumps(saved)})")
    if clock:
        page.clock.install()
    page.goto(f"{BASE}{path}", wait_until="load")
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def press(page: Page, label: str) -> None:
    """Press a button once the exhibit offers it, moving time on until it does."""
    button = page.locator("#ob-buttons button", has_text=label)
    for _ in range(40):
        if button.count():
            break
        page.clock.run_for(1000)
    button.click()


def shot(page: Page) -> str:
    return page.evaluate("document.getElementById('ob-screen').toDataURL()")


def check_stopping(browser: Browser) -> None:
    """Every outbreak can be set off and stopped, and the visitor's marks are kept."""
    page = open_page(browser, clock=True)
    expect(page.locator("#ob-count")).to_have_text("0 of 12 stopped")
    for number, (exhibit, labels) in enumerate(PATHS.items(), 1):
        page.locator(f'[data-exhibit-link="{exhibit}"]').click()
        expect(page.locator(f"#{exhibit}")).to_be_visible()
        assert page.locator(".ob-exhibit:visible").count() == 1, exhibit
        assert page.locator("#ob-buttons").get_by_text("Start again").count() == 0, exhibit
        still = shot(page)
        for label in labels:
            press(page, label)
            if label == labels[0]:
                page.clock.run_for(3000)
                assert shot(page) != still, f"{exhibit}: the screen never changed"
        mark = page.locator(f'[data-exhibit-link="{exhibit}"] .ob-mark')
        for _ in range(30):
            if mark.inner_text():
                break
            page.clock.run_for(1000)
        expect(mark).to_have_text("Stopped")
        expect(page.locator("#ob-count")).to_have_text("All 12 stopped" if number == 12 else f"{number} of 12 stopped")
    page.get_by_role("button", name="Start again").click()
    expect(page.locator("#ob-buttons button").first).to_have_text("Install the update")
    expect(page.locator('[data-exhibit-link="notpetya"] .ob-mark')).to_have_text("Stopped")
    page.reload()
    expect(page.locator("#ob-count")).to_have_text("All 12 stopped")
    page.goto(f"{BASE}/")
    expect(page.locator("#launch-outbreaks .launch-count")).to_have_text("All 12 done")
    finish(page, "stopping")


def check_addresses(browser: Browser) -> None:
    """Each exhibit has an address, Back works, and the page lands in the right place."""
    for exhibit in ("cascade", "sql-slammer", "notpetya"):
        page = open_page(browser, f"/outbreaks/#{exhibit}", size={"width": 1440, "height": 900})
        # The page glides to the exhibit. A click in its last few frames makes Chromium glide on, and nobody is that quick.
        page.evaluate("new Promise((done) => { let last = -1, still = 0; const look = setInterval(() => { still = scrollY === last ? still + 1 : 0; last = scrollY; if (still > 5) { clearInterval(look); done(); } }, 50); })")
        page.get_by_role("button", name=PATHS[exhibit][0]).click()
        page.wait_for_timeout(1200)
        screen = page.locator("#ob-screen").bounding_box()
        header = page.locator(".site-header").bounding_box()
        assert screen["y"] + screen["height"] <= 900 and screen["y"] > header["height"], (exhibit, screen)
        assert page.locator(f'[data-exhibit-link="{exhibit}"]').bounding_box()["y"] >= header["height"], exhibit
        finish(page, exhibit)

    page = open_page(browser, "/outbreaks/#stuxnet")
    expect(page).to_have_title(re.compile("^Stuxnet: Outbreaks"))
    assert "centrifuges" in page.locator("#ob-screen").get_attribute("aria-label")
    page.locator("#stuxnet .ob-next").click()
    expect(page.locator("#industroyer")).to_be_visible()
    assert page.url.endswith("#industroyer")
    page.go_back()
    expect(page.locator("#stuxnet")).to_be_visible()
    expect(page.locator('[data-exhibit-link="stuxnet"]')).to_have_attribute("aria-current", "true")
    assert page.locator('[aria-current="true"][data-exhibit-link]').count() == 1
    finish(page, "addresses")

    # An address that is not an exhibit, and saved data that is not ours.
    for saved in ("not json", '{"stopped":"cascade"}', '{"stopped":["gone","cascade"]}'):
        page = open_page(browser, "/outbreaks/#%3Cimg%3E", saved=saved)
        expect(page.locator("#cascade")).to_be_visible()
        expect(page.locator("#ob-count")).to_have_text("1 of 12 stopped" if "gone" in saved else "0 of 12 stopped")
        finish(page, saved)


def check_keyboard(browser: Browser) -> None:
    """Focus never falls off the page when the buttons change."""
    page = open_page(browser, "/outbreaks/#blaster", clock=True)
    page.locator('[data-exhibit-link="wannacry"]').focus()
    page.keyboard.press("Enter")
    expect(page.locator("#wannacry")).to_be_visible()
    page.get_by_role("button", name="Leave it for later").focus()
    page.keyboard.press("Enter")
    expect(page.get_by_role("button", name="Register the web address")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.get_by_role("button", name="Start again")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.get_by_role("button", name="Leave it for later")).to_be_focused()
    expect(page.locator("#ob-said")).to_have_attribute("role", "status")
    # The siren is off until it is asked for.
    page.locator('[data-exhibit-link="ambulance"]').click()
    siren = page.get_by_role("button", name="Siren")
    expect(siren).to_have_attribute("aria-pressed", "false")
    siren.click()
    expect(siren).to_have_attribute("aria-pressed", "true")
    finish(page, "keyboard")


def check_falling(browser: Browser) -> None:
    """Cascade can be let loose on the page, and every way out puts the page back."""
    page = open_page(browser)
    words = page.locator("main").inner_text()
    for way in ("button", "Escape", "scroll", "resize"):
        page.get_by_role("button", name="Let it loose on this page").click()
        back = page.get_by_role("button", name="Put the letters back")
        expect(back).to_be_focused()
        assert page.locator("canvas.ob-fall").count() == 1
        page.wait_for_timeout(500)
        if way == "button":
            back.click()
        elif way == "Escape":
            page.keyboard.press("Escape")
        elif way == "scroll":
            page.mouse.wheel(0, 200)
        else:
            page.set_viewport_size({"width": 1200, "height": 768})
        expect(page.locator("canvas.ob-fall")).to_have_count(0)
        expect(back).to_have_count(0)
        assert "ob-fallen" not in page.evaluate("document.body.className"), way
        page.evaluate("scrollTo({ top: 0, behavior: 'instant' })")
        page.wait_for_timeout(150)
    assert page.locator("main").inner_text() == words
    finish(page, "falling")


def check_calm(browser: Browser) -> None:
    """With reduced motion the screen moves twice a second, and the page never falls."""
    page = open_page(browser, reduced_motion="reduce")
    assert page.get_by_role("button", name="Let it loose on this page").count() == 0
    page.get_by_role("button", name="Wait a few minutes").click()
    changes = page.evaluate("""async () => {
        const canvas = document.getElementById("ob-screen"); let last = canvas.toDataURL(); let changes = 0; const end = performance.now() + 2600;
        while (performance.now() < end) { await new Promise((done) => setTimeout(done, 40)); const now = canvas.toDataURL(); if (now !== last) { changes += 1; last = now; } }
        return changes;
    }""")
    assert 1 <= changes <= 6, changes
    page.get_by_role("button", name="Clean the file").click()
    expect(page.locator('[data-exhibit-link="cascade"] .ob-mark')).to_have_text("Stopped", timeout=15000)
    finish(page, "calm")


def check_without_script(browser: Browser) -> None:
    """All twelve stories can be read with JavaScript off."""
    page = open_page(browser, java_script_enabled=False)
    assert page.locator(".ob-exhibit:visible").count() == 12
    expect(page.locator("#ob-screen")).to_be_hidden()
    page.context.close()


def check_phone(browser: Browser) -> None:
    """Nothing is cut off or too small to tap, on either theme."""
    for width in (320, 390):
        for scheme in ("light", "dark"):
            page = open_page(browser, "/outbreaks/#notpetya", size=PHONE if width == 390 else {"width": 320, "height": 640}, color_scheme=scheme, reduced_motion="reduce")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            chosen = page.locator('[data-exhibit-link="notpetya"]').bounding_box()
            assert 0 <= chosen["x"] and chosen["x"] + chosen["width"] <= width, chosen
            small = page.locator(".ob-page a:visible, .ob-page button:visible, .ob-page summary:visible, #outbreaks a:visible, #outbreaks button:visible, #outbreaks summary:visible").evaluate_all(
                "els => els.map(e => [e.textContent.trim(), e.getBoundingClientRect()]).filter(([, b]) => b.width < 24 || b.height < 24).map(([t, b]) => [t, b.width, b.height])")
            assert not small, small
            finish(page, f"phone {width} {scheme}")


def check_ways_in(browser: Browser) -> None:
    """The homepage launcher, search and other pages lead here."""
    page = open_page(browser, "/", saved='{"stopped":["cascade","aids"]}')
    expect(page.locator("#launch-resume")).to_have_attribute("href", "/outbreaks/#ambulance")
    panel = page.locator("#launch-outbreaks")
    expect(panel.locator(".launch-count")).to_have_text("2 of 12")
    expect(panel.locator(".launch-open")).to_have_attribute("href", "/outbreaks/#ambulance")
    page.keyboard.press("Control+k")
    page.keyboard.type("iloveyou")
    page.wait_for_timeout(400)
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile(r"/outbreaks/#iloveyou$"))
    expect(page.locator("#iloveyou")).to_be_visible()
    finish(page, "ways in")


JOURNEYS = {
    "stopping": check_stopping, "addresses": check_addresses, "keyboard": check_keyboard, "falling": check_falling,
    "calm": check_calm, "without-script": check_without_script, "phone": check_phone, "ways-in": check_ways_in,
}


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--host-resolver-rules=MAP paracausaltelemetry.com 127.0.0.1"])
        for journey in sys.argv[1:] or JOURNEYS:
            JOURNEYS[journey](browser)
            print(f"outbreaks: {journey} ok", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
