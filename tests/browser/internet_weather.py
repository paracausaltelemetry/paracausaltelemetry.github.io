"""Browser journeys for Internet weather (/internet-weather/), the live map.

Radar's part of the page is given invented answers here (see
tests/internet-weather/radar.mjs), and the scans are the saved ones. Nothing is
asked of the network. Run some with: python internet_weather.py views country
"""
import json
import mimetypes
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("INTERNET_WEATHER_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = Path(__file__).resolve().parents[2]
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
RADAR = "**/internet-weather/data/weather.json"
SCANS = "**/internet-weather/data/scans.json"
# The invented answers, read by the same rules as the refresh job's.
MAKE = """import { answers } from "./tests/internet-weather/radar.mjs"; import * as m from "./internet-weather/model.js"; const a = answers(), at = new Date().toISOString(), t = "attacks/layer7/top/";
console.log(JSON.stringify({ outages: { at, list: m.readOutages(a["annotations/outages"]) }, attacks: { at, from: m.readShares(a[t + "locations/origin"], "origin"), to: m.readShares(a[t + "locations/target"], "target"), paths: m.readPaths(a[t + "attacks"]) }, routes: { at, list: m.readRoutes(a["bgp/hijacks/events"]) } }));"""
WEATHER = json.loads(subprocess.run(["node", "--input-type=module", "-e", MAKE], cwd=ROOT, capture_output=True, check=True).stdout.decode("utf-8"))
# How many canvas pixels of each strong colour there are, and a rough print of the picture.
PICTURE = """() => { const c = document.querySelector('#iw-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0, blue = 0, coral = 0, print = 0;
  for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 90) { ink += 1; print = (print * 31 + k) % 1000003; if (d[k + 2] > d[k] + 70) blue += 1; if (d[k] > d[k + 2] + 70) coral += 1; } return { ink, blue, coral, print }; }"""


def open_page(browser: Browser, path: str = "", size: dict = DESKTOP, before=None, ready: bool = True, weather=WEATHER, **kept) -> Page:
    kept.setdefault("timezone_id", "Europe/London")
    kept.setdefault("color_scheme", "dark")
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.route(RADAR, lambda route: route.fulfill(json=weather) if weather else route.fulfill(status=404, body=""))
    if before:
        before(page)
    page.goto(f"{BASE}/internet-weather/{path}", wait_until="load")
    if ready:
        expect(page.locator("#iw-wait")).to_be_hidden(timeout=15000)
        page.wait_for_timeout(1100)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def tab(page: Page, name: str) -> None:
    page.locator(".iw-tabs").get_by_role("link", name=name, exact=True).click()
    page.wait_for_timeout(1100)


def check_views(browser: Browser) -> None:
    page = open_page(browser)
    caption = page.locator("#iw-caption")
    heads = page.locator("#iw-forecast dt")
    assert heads.all_inner_texts() == ["Outages", "Attacks", "Routes", "Scans", "The United Kingdom"], heads.all_inner_texts()
    expect(page.locator("#iw-forecast dd").first).to_contain_text("Iran, by government order")
    seen = {"Today": page.evaluate(PICTURE)}
    assert seen["Today"]["ink"] > 15_000 and seen["Today"]["blue"] > 150 and seen["Today"]["coral"] > 150, seen
    for name, words, title in (("Outages", "Flickering countries", "Offline now"), ("Attacks", "land on a country", "Web attacks"), ("Routes", "lost its addresses", "Suspected hijacks"), ("Scans", "normal day", "What is being knocked on")):
        tab(page, name)
        expect(page).to_have_url(re.compile(f"#{name.lower()}$"))
        expect(page.locator(f".iw-tabs a[href$='#{name.lower()}']")).to_have_attribute("aria-current", "true")
        assert page.locator(".iw-tabs [aria-current]").count() == 1
        expect(caption).to_contain_text(words)
        expect(page.locator(".iw-panel:visible h2")).to_have_text(title)
        assert page.locator(".iw-panel:visible").count() == 1
        seen[name] = page.evaluate(PICTURE)
    assert len({one["print"] for one in seen.values()}) == 5, seen
    # Only outages and rising ports are coral, and only attacks are blue.
    assert seen["Outages"]["blue"] < 60 < seen["Outages"]["coral"], seen
    assert seen["Attacks"]["coral"] < 60 and seen["Attacks"]["blue"] > 5000, seen
    assert seen["Routes"]["blue"] < 60 and seen["Routes"]["coral"] < 60, seen
    # The lists say the same as the picture.
    tab(page, "Outages")
    now = page.locator("#iw-on li")
    assert now.count() == 4
    expect(now.first).to_contain_text("Cuba")
    expect(now.last).to_contain_text("Example Cable Co")
    assert page.locator("#iw-over li").count() == 2
    tab(page, "Attacks")
    expect(page.locator("#iw-top li").first).to_have_text(re.compile("United States.*18%", re.S))
    before = page.evaluate(PICTURE)["print"]
    page.get_by_role("button", name="Coming from").click()
    expect(page.locator("#iw-top li").nth(1)).to_have_text(re.compile("Germany.*9.1%", re.S))
    expect(caption).to_contain_text("come from a country")
    page.wait_for_timeout(300)
    assert page.evaluate(PICTURE)["print"] != before
    # Back and forward follow the tabs.
    page.go_back()
    expect(page.locator(".iw-panel:visible h2")).to_have_text("Offline now")
    finish(page, "views")


def check_country(browser: Browser) -> None:
    page = open_page(browser)
    canvas = page.locator("#iw-canvas")
    box = canvas.bounding_box()
    # Where Iran is on a map that fills the canvas's width: 53 degrees east, 33 north.
    fit = min(box["width"] / 288, box["height"] / 140)
    spot = {"x": box["width"] / 2 + 53 * 0.8 * fit, "y": box["height"] / 2 - (33 - 14) * fit}
    canvas.hover(position=spot)
    expect(page.locator("#iw-tip")).to_have_text(re.compile("^Iran.*by government order$", re.S))
    canvas.hover(position={"x": box["width"] / 2 - 35 * 0.8 * fit, "y": box["height"] / 2 - (40 - 14) * fit})
    expect(page.locator("#iw-tip")).to_be_hidden()
    wide = page.evaluate(PICTURE)["coral"]
    canvas.click(position=spot)
    expect(page).to_have_url(re.compile("#country-ir$"))
    name = page.locator("#iw-name")
    expect(name).to_have_text("Iran")
    expect(name).to_be_focused()
    expect(page.locator("#iw-country")).to_contain_text("The whole country, by government order. Since")
    expect(page.locator("#iw-country a[target=_blank]")).to_have_attribute("href", "https://example.org/an-outage")
    expect(page.locator("#iw-caption")).to_have_text("None of the busiest attack paths of the last day start or end here.")
    world = page.get_by_role("button", name="Whole world")
    expect(world).to_be_visible()
    page.wait_for_timeout(1100)
    # Closer in, Iran is bigger.
    assert page.evaluate(PICTURE)["coral"] > wide * 1.3, (wide, page.evaluate(PICTURE))
    world.click()
    expect(page.locator(".iw-panel:visible h2")).to_have_text("The forecast")
    expect(world).to_be_hidden()
    # From a list, and back to that list.
    tab(page, "Attacks")
    page.locator("#iw-top a").nth(5).click()
    expect(name).to_have_text("United Kingdom")
    expect(page.locator("#iw-country")).to_contain_text("4.3% land here (number 6 in the world)")
    expect(page.locator("#iw-country")).to_contain_text("The busiest paths in from abroad: Netherlands, India, United States.")
    expect(page.locator("#iw-caption")).to_contain_text("Streams arriving and leaving")
    expect(page.locator(".iw-tabs [aria-current]")).to_have_text("Attacks")
    back = page.get_by_role("link", name="Back to attacks")
    back.click()
    expect(page.locator(".iw-panel:visible h2")).to_have_text("Web attacks")
    # An address nobody could have meant shows today.
    for odd in ("#country-zz", "#%E0", "#nothing"):
        page.goto(f"{BASE}/internet-weather/{odd}")
        expect(page.locator(".iw-panel:visible h2")).to_have_text("The forecast")
    finish(page, "country")
    # The smallest places can be opened by their address.
    page = open_page(browser, "#country-sg")
    expect(page.locator("#iw-name")).to_have_text("Singapore")
    finish(page, "small country")


def check_here(browser: Browser) -> None:
    for zone, country, line in (("Asia/Tokyo", "Japan", "Japan"), ("America/Chicago", "United States", "The United States")):
        page = open_page(browser, timezone_id=zone)
        expect(page.locator("#iw-here option:checked")).to_have_text(country)
        expect(page.locator("#iw-guess")).to_have_text("Guessed from your clock.")
        expect(page.locator("#iw-forecast dt").last).to_have_text(line)
        finish(page, zone)
    page = open_page(browser, timezone_id="Etc/UTC")
    assert page.locator("#iw-here").input_value() == ""
    assert page.locator("#iw-forecast dt").count() == 4
    page.locator("#iw-here").select_option("CU")
    expect(page.locator("#iw-forecast dt").last).to_have_text("Cuba")
    expect(page.locator("#iw-forecast dd").last).to_contain_text("One outage reported")
    page.reload()
    expect(page.locator("#iw-here option:checked")).to_have_text("Cuba")
    expect(page.locator("#iw-guess")).to_have_text("")
    # The choice stays here.
    assert all(urlparse(url).netloc == urlparse(BASE).netloc and "cuba" not in url.lower() for url in page.asked), page.asked
    finish(page, "here")


def check_scans(browser: Browser) -> None:
    page = open_page(browser, "#scans")
    rows = page.locator("#iw-ports li")
    assert rows.count() == 12
    counts = [int(re.search(r"([\d,]+) addresses", text)[1].replace(",", "")) for text in rows.all_inner_texts()]
    assert counts == sorted(counts, reverse=True), counts
    expect(page.locator("#iw-level")).to_contain_text(re.compile("alert level is (green|yellow|orange|red)"))
    expect(page.locator("#iw-age")).to_contain_text("For ")
    known = page.locator("#iw-ports a").first
    port = re.search(r"port\+(\d+)$", known.get_attribute("href"))[1]
    known.click()
    expect(page).to_have_url(re.compile(r"/observer/\?q=port"))
    expect(page.locator("main")).to_contain_text(re.compile(f"Port {port}\\b"))
    page.context.close()


VOICES = """(() => { const said = window.__said = []; let voices = VOICE_LIST; class U { constructor(text) { this.text = text; } }
  const queue = []; let busy = false, halted = 0; const next = () => { const u = queue.shift(); if (!u) { busy = false; return; } busy = true; const run = halted; said.push(u.text); u.onstart?.(); setTimeout(() => { if (run !== halted) return; u.onend?.(); next(); }, 650); };
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U }); Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, addEventListener() {}, speak(u) { queue.push(u); if (!busy) next(); }, cancel() { halted += 1; queue.length = 0; busy = false; } } }); })()"""


def check_reading(browser: Browser) -> None:
    def with_voices(names):
        return lambda page: page.add_init_script(VOICES.replace("VOICE_LIST", json.dumps(names)))
    # A voice that would send the words away is not used.
    page = open_page(browser, before=with_voices([{"name": "Far", "lang": "en-GB", "localService": False}, {"name": "Autre", "lang": "fr-FR", "localService": True}]))
    expect(page.locator("#iw-read")).to_be_hidden()
    finish(page, "no voice")
    page = open_page(browser, before=with_voices([{"name": "US", "lang": "en-US", "localService": True}, {"name": "Near", "lang": "en-GB", "localService": True}]))
    button = page.locator("#iw-read")
    button.click()
    expect(button).to_have_text("Stop")
    # The map follows the words, and the forecast stays on the page.
    page.wait_for_function("document.querySelector('.iw-line.is-read dt')?.textContent === 'Attacks'", timeout=5000)
    expect(page.locator("#iw-caption")).to_contain_text("land on a country")
    expect(page.locator("#iw-forecast")).to_be_visible()
    expect(button).to_have_text("Read it out", timeout=9000)
    said = page.evaluate("window.__said")
    assert len(said) == 6 and said[0].startswith("Internet weather for ") and said[1].startswith("Outages. ") and said[5].startswith("The United Kingdom. "), said
    expect(page.locator(".iw-line.is-read")).to_have_count(0)
    expect(page.locator("#iw-caption")).to_contain_text("Flickering countries have an internet outage")
    # Stopping stops it, and so does going somewhere else.
    button.click()
    button.click()
    expect(button).to_have_text("Read it out")
    button.click()
    tab(page, "Scans")
    page.wait_for_timeout(700)
    assert len(page.evaluate("window.__said")) <= 9
    expect(page.locator("#iw-caption")).to_contain_text("normal day")
    finish(page, "reading")


def check_outside(browser: Browser) -> None:
    # Words from outside stay words.
    bad = json.loads(json.dumps(WEATHER))
    bad["outages"]["list"][0]["text"] = bad["outages"]["list"][0]["scope"] = "<img src=x onerror=alert(1)>"
    bad["routes"]["list"][0]["by"][1] = "<script>alert(1)</script>"
    page = open_page(browser, "#country-ir", weather=bad)
    expect(page.locator("#iw-country")).to_contain_text("<img src=x")
    tab(page, "Routes")
    expect(page.locator("#iw-events")).to_contain_text("<script>alert(1)</script>")
    assert page.locator(".iw-desk img, .iw-side script").count() == 0
    finish(page, "outside words")
    # One source missing: the other still works, and the page says so.
    page = open_page(browser, weather=None)
    assert page.locator("#iw-forecast dt").all_inner_texts() == ["Scans"]
    expect(page.locator("#iw-caption")).to_contain_text("could not be loaded")
    tab(page, "Scans")
    assert page.locator("#iw-ports li").count() == 12
    for name in ("Outages", "Attacks", "Routes"):
        tab(page, name)
    page.problems = [one for one in page.problems if "404" not in one]
    finish(page, "no radar")
    # One part missing, or a file with nothing in it yet, is never told as a quiet day.
    for weather, caption in (({"source": "Cloudflare Radar"}, "The map could not be loaded. The port scans still work."), ({"attacks": WEATHER["attacks"]}, "The outages could not be loaded.")):
        page = open_page(browser, weather=weather)
        expect(page.locator("#iw-caption")).to_have_text(caption)
        assert "Outages" not in page.locator("#iw-forecast dt").all_inner_texts()
        assert "outage" not in page.locator("#iw-forecast").inner_text().lower()
        tab(page, "Outages")
        expect(page.locator("#iw-on")).to_have_text("The outages could not be loaded.")
        tab(page, "Routes")
        expect(page.locator("#iw-events")).to_have_text("The hijacks could not be loaded.")
        page.goto(f"{BASE}/internet-weather/#country-ir")
        expect(page.locator("#iw-country")).to_contain_text("The outages could not be loaded.")
        finish(page, "part missing")
    page = open_page(browser, before=lambda page: page.route(SCANS, lambda route: route.fulfill(status=503, body="")))
    assert page.locator("#iw-forecast dt").count() == 4
    tab(page, "Scans")
    expect(page.locator("#iw-ports")).to_contain_text("could not be loaded")
    page.problems = [one for one in page.problems if "503" not in one]
    finish(page, "no scans")
    page = open_page(browser, ready=False, before=lambda page: page.route("**/internet-weather/map.json*", lambda route: route.fulfill(status=503, body="")))
    expect(page.locator("#iw-wait")).to_contain_text("could not be loaded")
    page.problems = [one for one in page.problems if "503" not in one]
    finish(page, "no map")
    # Nothing wrong anywhere is a page too.
    page = open_page(browser, "#outages", weather={**WEATHER, "outages": {**WEATHER["outages"], "list": []}, "routes": {**WEATHER["routes"], "list": []}})
    expect(page.locator("#iw-on")).to_have_text("None reported.")
    expect(page.locator("#iw-caption")).to_have_text("Nobody has an outage reported right now.")
    assert page.evaluate(PICTURE)["coral"] < 60
    tab(page, "Today")
    expect(page.locator("#iw-caption")).to_have_text("The streams are web attacks, from where they came to who they were aimed at.")
    finish(page, "fair")
    # Old lists say how old they are.
    page = open_page(browser, "#attacks", weather={**WEATHER, "attacks": {**WEATHER["attacks"], "at": "2026-01-02T10:00:00Z"}})
    expect(page.locator("#iw-age")).to_have_text("Last refreshed on 2 January")
    finish(page, "old")
    # Without JavaScript the page says so, and where the data is from.
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/internet-weather/")
    assert "needs JavaScript" in page.locator(".iw-intro").inner_text()
    expect(page.locator(".iw-about")).to_contain_text("Cloudflare Radar")
    expect(page.locator(".iw-side")).to_be_hidden()
    context.close()


def check_quiet(browser: Browser) -> None:
    # Asked for less movement: a still picture that shows the same things.
    page = open_page(browser, reduced_motion="reduce")
    for name in ("", "#scans", "#routes"):
        page.goto(f"{BASE}/internet-weather/{name}")
        page.wait_for_timeout(600)
        first = page.evaluate(PICTURE)
        page.wait_for_timeout(500)
        assert first == page.evaluate(PICTURE) and first["ink"] > 9000, (name, first)
    finish(page, "still")
    page = open_page(browser)
    first = page.evaluate(PICTURE)["print"]
    page.wait_for_timeout(300)
    assert first != page.evaluate(PICTURE)["print"]
    # Light mode has its own colours, straight away.
    page.locator("[data-theme-toggle], .theme-toggle").first.click()
    page.wait_for_timeout(300)
    light = page.evaluate(PICTURE)
    assert light["blue"] > 150 and light["coral"] > 150, light
    finish(page, "light")


def check_phone(browser: Browser) -> None:
    page = open_page(browser, size=PHONE)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    small = page.evaluate("[...document.querySelectorAll('.iw-main :is(a, button, select)')].filter(e => e.offsetParent && !e.closest('p')).map(e => [e.textContent.slice(0, 20), e.getBoundingClientRect()]).filter(([, r]) => r.width < 24 || r.height < 24).map(([t]) => t)")
    assert not small, small
    # The map stays in sight while the words move under it.
    page.locator("#iw-forecast dt").last.evaluate("(e) => scrollBy(0, e.getBoundingClientRect().top - 500)")
    page.wait_for_timeout(300)
    stage = page.locator(".iw-stage").bounding_box()
    assert 0 <= stage["y"] < 200, stage
    page.evaluate("scrollTo(0, 0)")
    tab(page, "Outages")
    page.locator("#iw-on a").nth(1).click()
    page.wait_for_timeout(1300)
    title, stage = page.locator("#iw-name").bounding_box(), page.locator(".iw-stage").bounding_box()
    assert stage["y"] + stage["height"] <= title["y"] < PHONE["height"], (title, stage)
    tab(page, "Scans")
    assert page.evaluate(PICTURE)["ink"] > 3000
    finish(page, "phone")


POLICY = "default-src 'self'; script-src 'self' 'sha256-HASH'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.github.com https://raw.githubusercontent.com"


def check_live(browser: Browser) -> None:
    """As it is on the real site: under its security policy, reading the data branch."""
    import base64
    import hashlib
    live = "https://paracausaltelemetry.com"
    theme = re.search(r"<body>\s*<script>(.*?)</script>", (ROOT / "internet-weather/index.html").read_text(encoding="utf-8"), re.S)[1]
    policy = POLICY.replace("HASH", base64.b64encode(hashlib.sha256(theme.encode()).digest()).decode())
    for branch in (True, False):
        def before(page: Page) -> None:
            page.unroute(RADAR)

            def answer(route):
                name = route.request.url.rsplit("/", 1)[1]
                if not branch:
                    route.abort()
                else:
                    route.fulfill(headers={"access-control-allow-origin": "*"}, json=WEATHER if name == "weather.json" else json.loads((ROOT / "internet-weather/data/scans.json").read_text(encoding="utf-8")))

            def site(route):
                path = urlparse(route.request.url).path
                file = ROOT / (path.strip("/") + ("/index.html" if path.endswith("/") else ""))
                if path.endswith("/data/weather.json"):
                    route.fulfill(json=WEATHER)
                elif file.is_file():
                    route.fulfill(body=file.read_bytes(), content_type=mimetypes.guess_type(file.name)[0] or "application/octet-stream", headers={"content-security-policy": policy} if file.suffix == ".html" else {})
                else:
                    route.fulfill(status=404, body="")
            page.route(f"{live}/**", site)
            page.route("https://raw.githubusercontent.com/**", answer)
        context = browser.new_context(viewport=DESKTOP, timezone_id="Europe/London", color_scheme="dark")
        page = context.new_page()
        page.problems, page.asked = [], []
        page.on("pageerror", lambda error: page.problems.append(str(error)))
        page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
        page.on("request", lambda request: page.asked.append(request.url))
        page.route(RADAR, lambda route: route.continue_())
        before(page)
        page.goto(f"{live}/internet-weather/")
        expect(page.locator("#iw-wait")).to_be_hidden(timeout=15000)
        assert page.locator("#iw-forecast dt").count() == 5
        asked = [url for url in page.asked if "raw.githubusercontent.com" in url]
        assert sorted(url.split("/", 5)[5] for url in asked) == ["internet-weather-data/scans.json", "internet-weather-data/weather.json"], asked
        assert {urlparse(url).netloc for url in page.asked} == {"paracausaltelemetry.com", "raw.githubusercontent.com"}, page.asked
        page.problems = [one for one in page.problems if branch or "ERR_FAILED" not in one]
        finish(page, f"live, branch {branch}")


def check_ways_in(browser: Browser) -> None:
    context = browser.new_context(viewport=DESKTOP)
    page = context.new_page()
    page.goto(f"{BASE}/")
    page.locator("#launch-tab-internet-weather").click()
    panel = page.locator("#launch-internet-weather")
    expect(panel).to_be_visible()
    assert panel.locator("a").evaluate_all("all => all.map(a => a.getAttribute('href'))") == ["/internet-weather/", "/internet-weather/#scans"]
    page.keyboard.press("Control+k")
    page.keyboard.type("internet outages")
    first = page.locator("[role=option]").first
    expect(first).to_contain_text("Internet outages")
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile("/internet-weather/#outages$"))
    context.close()


CHECKS = {"views": check_views, "country": check_country, "here": check_here, "scans": check_scans, "reading": check_reading, "outside": check_outside, "quiet": check_quiet, "phone": check_phone, "live": check_live, "ways-in": check_ways_in}


def main() -> None:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"internet weather: {name} ok")
        browser.close()


if __name__ == "__main__":
    main()
