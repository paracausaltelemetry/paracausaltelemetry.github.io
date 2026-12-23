"""Browser journeys for Watchfloor (/watchfloor/) and ports bingo (/breakpoint/bingo/).

Every outside request is answered here, so nothing depends on GitHub, on
today's threat data or on the date. Run one part with: python watchfloor.py cve
"""
import json
import os
import re
import sys
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("WATCHFLOOR_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}
NOW = "2025-03-20T09:00:00Z"
RAW = "https://raw.githubusercontent.com"


def flaw(number: int, added: str, vendor: str = "Contoso", product: str = "Gate", **more) -> dict:
    cve = f"CVE-2025-{number}"
    return {"id": cve, "vendor": vendor, "product": product, "name": f"{vendor} {product} Flaw {number}", "added": added, "due": "2025-04-10", "text": f"A flaw in {product}.", "epss": number % 100, **more}


KEV = {"checked": "2025-03-20T08:00:00Z", "released": "2025-03-19T00:00:00Z", "scored": "2025-03-19", "entries": [
    flaw(1001, "2025-03-19", "Fortinet", "FortiOS", ransom=1, epss=97), flaw(1002, "2025-03-18", "Citrix", "NetScaler", epss=3), flaw(1003, "2025-03-01"),
    *[flaw(2000 + n, "2025-02-10") for n in range(60)], flaw(3000, "2023-05-01", "Microsoft", "Exchange Server", epss=88)]}
LATEST = {"checked": "2025-03-20T08:00:00Z", "sources": {"cisa": "CISA", "talos": "Cisco Talos"}, "criticals": [
    {"id": "CVE-2025-5001", "published": "2025-03-19", "score": 9.8, "vendor": "Fabrikam", "product": "Mail", "text": "<img src=x onerror=window.hacked=1> in Mail."},
    {"id": "CVE-2025-1001", "published": "2025-03-17", "score": 10, "vendor": "Fortinet", "product": "FortiOS", "text": "A flaw.", "kev": 1, "epss": 97}],
    "reports": [{"source": "talos", "title": "How a group used <b>FortiOS</b>", "url": "https://blog.talosintelligence.com/x/", "date": "2025-03-19", "cves": ["CVE-2025-1001"], "actors": ["bauxite"]}, {"source": "cisa", "title": "Weekly notes", "url": "https://www.cisa.gov/y", "date": "2025-03-18", "cves": [], "actors": []}]}
RECORD = {"cveMetadata": {"cveId": "CVE-2025-1001", "state": "PUBLISHED", "datePublished": "2025-03-10T00:00:00Z"}, "containers": {"cna": {
    "title": "FortiOS login <i>bypass</i>", "descriptions": [{"lang": "en", "value": "<img src=x onerror=window.hacked=1>A login bypass."}],
    "metrics": [{"cvssV3_1": {"version": "3.1", "baseScore": 9.8, "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"}}],
    "affected": [{"vendor": "Fortinet", "product": "FortiOS", "versions": [{"status": "affected", "version": "7.0.0", "lessThanOrEqual": "7.0.16"}]}],
    "problemTypes": [{"descriptions": [{"cweId": "CWE-287", "description": "CWE-287 Improper Authentication"}]}],
    "references": [{"url": "https://fortiguard.example/advisory", "tags": ["vendor-advisory"]}, {"url": "javascript:window.hacked=1"}]}}}


def answer(route, kev=KEV, branch=None, asked=None) -> None:
    """Our own data files and everything on raw.githubusercontent.com."""
    url = route.request.url
    if asked is not None:
        asked.append(url)
    path = urlparse(url).path
    if url.startswith(RAW):
        if "/watchfloor-data/" in path:
            found = (branch or {}).get(path.split("/watchfloor-data/")[1])
        elif "/cisagov/" in path:
            found = {"dateReleased": "2025-03-20T09:00:00Z", "vulnerabilities": [{"cveID": e["id"], "vendorProject": e["vendor"], "product": e["product"], "vulnerabilityName": e["name"], "dateAdded": e["added"], "dueDate": e["due"], "shortDescription": e["text"]} for e in [flaw(9999, "2025-03-20", "Newest", "Thing"), *KEV["entries"]]]}
        else:
            found = RECORD if path.endswith("CVE-2025-1001.json") else None
    else:
        found = kev if path.endswith("kev.json") else LATEST
    route.fulfill(status=200, json=found, headers={"access-control-allow-origin": "*"}) if found is not None else route.fulfill(status=404, body="", headers={"access-control-allow-origin": "*"})


def open_page(browser: Browser, path: str = "/watchfloor/", size: dict = DESKTOP, base: str = BASE, before=None, **kept) -> Page:
    context = browser.new_context(viewport=size, reduced_motion="reduce", locale="en-GB", timezone_id="UTC", accept_downloads=True, has_touch=size is PHONE)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.clock.install(time=NOW)
    page.route("**/watchfloor/data/*.json", lambda route: answer(route, **kept))
    page.route(f"{RAW}/**", lambda route: answer(route, **kept))
    if before:
        page.add_init_script(before)
    page.goto(base + path)
    return page


def ready(page: Page) -> None:
    expect(page.locator("#wf-list .wf-row").first).to_be_visible()


def finish(page: Page, name: str) -> None:
    assert not page.problems, f"{name}: {page.problems}"
    assert page.evaluate("window.hacked") is None, f"{name}: text from outside ran as code"
    wide = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    assert wide <= 0, f"{name}: scrolls sideways by {wide}px"
    page.context.close()


def check_lists(browser: Browser) -> None:
    for name, size in (("desktop", DESKTOP), ("phone", PHONE)):
        page = open_page(browser, size=size)
        ready(page)
        status = page.locator("#wf-status")
        rows = page.locator("#wf-list .wf-row")
        expect(page.locator("#wf-facts")).to_have_text("64 exploited CVEs · checked today at 08:00")
        expect(page.locator("#wf-figures dd")).to_have_text(["2", "3", "2%", "2"])
        expect(page.locator("#wf-figures tbody tr")).to_have_count(12)
        expect(page.locator("#wf-figures tbody tr").last).to_have_text("March 20253 so far")
        expect(status).to_have_text("64 exploited vulnerabilities, newest first.")
        expect(page.locator("#wf-list h3").first).to_have_text("Wednesday, 19 March 2025")
        # Showing more keeps the reader's place.
        expect(rows).to_have_count(40)
        page.click("#wf-more")
        expect(rows).to_have_count(64)
        expect(page.locator("#wf-more")).to_be_hidden()
        assert page.evaluate("[...document.querySelectorAll('.wf-row h4 a')].indexOf(document.activeElement)") == 40
        # Filters.
        chips = page.locator("#wf-filters")
        chips.get_by_role("button", name="7 days").click()
        expect(status).to_have_text("2 exploited vulnerabilities of 64.")
        expect(chips.get_by_role("button", name="7 days")).to_be_focused()
        chips.get_by_role("button", name="Ransomware").click()
        expect(rows).to_have_count(1)
        expect(page.locator('[data-count="exploited"]')).to_have_text("1")
        chips.get_by_role("button", name="Ransomware").click()
        chips.get_by_role("button", name="Any time").click()
        page.select_option("#wf-sort", "likely")
        expect(rows.first).to_contain_text("CVE-2025-1001")
        expect(rows.nth(1)).to_contain_text("CVE-2025-3000")
        # The other lists, by keyboard. Text from outside stays text.
        page.focus("#wf-tab-exploited")
        page.keyboard.press("ArrowRight")
        expect(page.locator("#wf-tab-criticals")).to_be_focused()
        expect(rows).to_have_count(2)
        expect(rows.last if page.locator("#wf-sort").input_value() == "likely" else rows.first).to_contain_text("<img src=x")
        page.keyboard.press("End")
        expect(page.locator("#wf-panel")).to_have_attribute("aria-labelledby", "wf-tab-reports")
        expect(rows.first).to_contain_text("How a group used <b>FortiOS</b>")
        expect(rows.first.get_by_role("link", name=re.compile("Dossier"))).to_have_attribute("href", "/threat-actors/bauxite/")
        expect(rows.first.locator("h4 a")).to_have_attribute("rel", "noopener noreferrer")
        chips.get_by_role("button", name="Names a CVE").click()
        expect(rows).to_have_count(1)
        finish(page, f"lists, {name}")

    page = open_page(browser, path="/watchfloor/?q=netscaler")
    expect(page.locator("#wf-list .wf-row")).to_have_count(1)
    page.keyboard.press("/")
    expect(page.locator("#wf-q")).to_be_focused()
    page.fill("#wf-q", "nothing at all")
    expect(page.locator("#wf-status")).to_have_text("Nothing here matches.")
    page.fill("#wf-q", "")
    with page.expect_download() as download:
        page.get_by_role("button", name="Save as CSV").click()
    with open(download.value.path(), encoding="utf-8-sig") as file:
        lines = file.read().splitlines()
    assert download.value.suggested_filename == "watchfloor-exploited-2025-03-20.csv" and len(lines) == 65 and lines[1].startswith('"CVE-2025-1001","Fortinet"'), lines[:2]
    finish(page, "search and save")


def check_cve(browser: Browser) -> None:
    for name, size in (("desktop", DESKTOP), ("phone", PHONE)):
        asked: list[str] = []
        page = open_page(browser, size=size, asked=asked)
        ready(page)
        dialog = page.locator("#wf-record")
        page.locator("#wf-list .wf-row h4 a").first.click()
        expect(dialog.locator(".wf-todo")).to_have_text("Patch now. Attackers are using it, ransomware groups included.")
        expect(dialog.locator("h2")).to_have_text("FortiOS login <i>bypass</i>")
        expect(dialog.locator("h2")).to_be_focused()
        facts = dialog.locator(".wf-record-facts")
        for text in ("9.8 Critical (CVSS 3.1)", "97% in 30 days", "Yes, listed 19 March 2025", "Yes, known use", "10 April 2025"):
            expect(facts).to_contain_text(text)
        for text in ("Over the network", "up to 7.0.16 from 7.0.0", "CWE-287: Improper Authentication", "How a group used <b>FortiOS</b>", "vendor advisory"):
            expect(dialog).to_contain_text(text)
        assert not [href for href in dialog.locator("a").evaluate_all("all => all.map((a) => a.protocol)") if href not in ("https:", "http:")]
        assert page.evaluate("location.search") == "?cve=CVE-2025-1001"
        box = dialog.bounding_box()
        assert box["y"] >= 0 and box["y"] + box["height"] <= size["height"], box
        # Back, Escape and Close all leave the page where it was, on a clean address.
        page.go_back()
        expect(dialog).to_be_hidden()
        assert page.evaluate("location.search") == ""
        page.locator("#wf-list .wf-row h4 a").first.click()
        expect(dialog).to_be_visible()
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        page.wait_for_function("location.search === ''")
        assert len([url for url in asked if "/cvelistV5/" in url]) == 1, "a record already loaded is not asked for again"
        # A number typed into the search opens it, in or out of the lists.
        page.fill("#wf-q", "cve 2025 7777")
        expect(page.locator("#wf-status")).to_have_text("CVE-2025-7777 is not on this list. Look up CVE-2025-7777")
        page.keyboard.press("Enter")
        expect(dialog.locator(".wf-status")).to_contain_text("There is no public record for this CVE.")
        expect(dialog.get_by_role("link", name="Open it at NVD")).to_have_attribute("href", "https://nvd.nist.gov/vuln/detail/CVE-2025-7777")
        dialog.get_by_role("button", name="Close").click()
        expect(dialog).to_be_hidden()
        finish(page, f"cve, {name}")

    # A shared link opens the record, and closing it stays on the page.
    page = open_page(browser, path="/watchfloor/?cve=CVE-2025-1001")
    expect(page.locator(".wf-record-facts")).to_be_visible()
    page.get_by_role("button", name="Close").click()
    page.wait_for_function("location.search === ''")
    ready(page)
    # Without GitHub, what the lists know is still shown.
    page.unroute(f"{RAW}/**")
    page.route(f"{RAW}/**", lambda route: route.abort())
    page.locator("#wf-list .wf-row h4 a").nth(1).click()
    expect(page.locator("#wf-record")).to_contain_text("A flaw in NetScaler.")
    expect(page.locator("#wf-record .wf-status")).to_contain_text("could not be loaded")
    finish(page, "shared link")


def check_stack(browser: Browser) -> None:
    page = open_page(browser)
    ready(page)
    rows = page.locator("#wf-list .wf-row")
    for vendor in ("fortinet", "Exchange Server", "FORTINET", "  "):
        page.fill("#wf-stack-name", vendor)
        page.press("#wf-stack-name", "Enter")
    expect(page.locator(".wf-chip.is-stack")).to_have_text(["fortinet×", "Exchange Server×"])
    expect(page.locator("#wf-stack")).to_contain_text("1 entry added in the last 30 days")
    expect(rows.first).to_contain_text("In your stack")
    page.click("#wf-only")
    expect(page.locator("#wf-only")).to_be_focused()
    expect(rows).to_have_count(2)
    # The report is in: it does not name Fortinet, but it names one of its CVEs.
    expect(page.locator(".wf-tab-count")).to_have_text(["2", "1", "1"])
    page.reload()
    expect(rows).to_have_count(2)
    page.get_by_role("button", name="Remove Exchange Server from my stack").click()
    expect(rows).to_have_count(1)
    # Something added since the last visit is marked, and stays marked on a reload.
    expect(page.locator(".wf-badge.is-new")).to_have_count(0)
    page.evaluate("""() => { const saved = JSON.parse(localStorage.getItem("watchfloor:v1")); localStorage.setItem("watchfloor:v1", JSON.stringify({ ...saved, only: false, newest: "2025-03-18", visit: Date.now() - 864e5 })); }""")
    for _ in range(2):
        page.reload()
        ready(page)
        expect(page.locator(".wf-badge.is-new")).to_have_count(1)
    finish(page, "stack")


def check_live(browser: Browser) -> None:
    """The deployed address, pointed at the test server: newest data first, then the saved copy."""
    live = f"http://paracausaltelemetry.com:{urlparse(BASE).port}"
    stale = {**KEV, "checked": "2025-03-18T08:00:00Z"}
    scores = {"epss/index.json": {"date": "2025-03-19", "years": ["2025"]}, "epss/2025.json": {"1001": 97}}
    page = open_page(browser, base=live, branch={"kev.json": {**KEV, "entries": KEV["entries"][:2]}, "latest.json": LATEST, **scores})
    ready(page)
    expect(page.locator("#wf-status")).to_have_text("2 exploited vulnerabilities, newest first.")
    finish(page, "live data")
    page = open_page(browser, base=live, kev=stale)
    expect(page.locator("#wf-status")).to_have_text("65 exploited vulnerabilities, newest first.")
    expect(page.locator("#wf-list .wf-row").first).to_contain_text("CVE-2025-9999")
    expect(page.locator("#wf-list .wf-row").nth(1)).to_contain_text("97%")
    finish(page, "refresh stopped")
    page = open_page(browser, base=BASE)
    page.unroute("**/watchfloor/data/*.json")
    page.route("**/watchfloor/data/*.json", lambda route: route.abort())
    page.reload()
    expect(page.locator("#wf-status")).to_contain_text("could not be loaded")
    finish(page, "no data")


def check_ways_in(browser: Browser) -> None:
    page = open_page(browser, path="/")
    page.click("#launch-tab-watchfloor")
    page.fill("#watchfloor-q", "cve-2025-1001")
    page.press("#watchfloor-q", "Enter")
    expect(page.locator(".wf-record-facts")).to_be_visible()
    page.keyboard.press("Escape")
    page.keyboard.press("Control+k")
    page.clock.run_for(500)
    expect(page.locator("#command-palette input")).to_be_focused()
    page.keyboard.type("CVE 2025 1001")
    option = page.locator("#command-results [role=option]").first
    expect(option).to_contain_text("Look up CVE-2025-1001")
    page.keyboard.press("Enter")
    expect(page.locator(".wf-record-facts")).to_be_visible()
    page.goto(f"{BASE}/breakpoint/")
    page.get_by_role("link", name="Ports bingo").click()
    expect(page.locator("#bingo-today")).to_be_visible()
    finish(page, "ways in")


# ---------- ports bingo ----------
def called(page: Page) -> tuple[str, bool]:
    """The square for this call, and whether the card has it."""
    expect(page.locator("#bingo-none:not([aria-disabled])")).to_be_visible()
    port = page.evaluate("""() => { const text = document.querySelector(".bingo-call").textContent; return window.table.find((p) => `${p.port}/${p.proto}` === text || p.clue === text).port; }""")
    cell = f'.bingo-cell[data-port="{port}"]'
    return cell, page.locator(cell).count() > 0


def begin(page: Page, level: str, button: str = "#bingo-today") -> None:
    expect(page.locator("#bingo-caller h2")).to_be_visible()
    page.evaluate("fetch('/breakpoint/bingo/ports.json').then((r) => r.json()).then((j) => { window.table = j.ports; })")
    page.wait_for_function("window.table")
    page.click(f'[data-level="{level}"]')
    page.click(button)


def reply(page: Page, right: bool = True) -> None:
    cell, there = called(page)
    if right:
        page.click(cell) if there else page.click("#bingo-none")
        page.clock.run_for(1200)
    else:
        page.click("#bingo-none") if there else page.locator(".bingo-cell[data-port]:not(.is-marked)").first.click()


def check_bingo(browser: Browser) -> None:
    for name, size in (("desktop", DESKTOP), ("phone", PHONE)):
        page = open_page(browser, path="/breakpoint/bingo/", size=size)
        # Easy, by keyboard alone where it matters: arrows move, Enter marks, N says it is not there.
        begin(page, "easy")
        page.keyboard.press("ArrowDown")
        page.keyboard.press("ArrowRight")
        expect(page.locator(".bingo-cell").nth(4)).to_be_focused()
        page.keyboard.press("ArrowUp")
        page.keyboard.press("ArrowLeft")
        expect(page.locator(".bingo-cell").first).to_be_focused()
        expect(page.locator('[data-level="hard"]')).to_be_disabled()
        wrong, _ = called(page)
        reply(page, right=False)
        expect(page.locator(".bingo-result.is-wrong")).to_be_visible()
        expect(page.locator(".bingo-numbers")).to_contain_text("3 lives")
        expect(page.locator("#bingo-next")).to_be_focused()
        page.keyboard.press("Enter")
        for _ in range(20):
            if page.locator("#bingo-over").count():
                break
            cell, there = called(page)
            if there:
                page.locator(cell).focus()
                page.keyboard.press("Enter")
            else:
                page.keyboard.press("n")
            page.clock.run_for(1200)
        expect(page.locator("#bingo-over")).to_have_text("Full house!")
        expect(page.locator("#bingo-over")).to_be_focused()
        expect(page.locator(".bingo-cell.is-line")).to_have_count(9)
        expect(page.locator(".bingo-missed a")).to_have_count(1)
        missed = re.search(r"\d+", wrong).group(0)
        expect(page.locator(".bingo-missed a")).to_have_attribute("href", f"/observer/?id=port-{missed}")
        saved = page.evaluate("JSON.parse(localStorage.getItem('breakpoint:bingo:v1'))")
        assert saved["won"] == {"easy": 1} and saved["today"]["day"] == "2025-03-20" and saved["best"]["easy"] == saved["today"]["easy"] > 0 and missed in saved["weak"], saved
        expect(page.locator('[data-level="easy"] [data-best]')).to_have_text(re.compile(r"Best \d,\d{3}"))
        # Hard: the clock runs out, and the card and the caller are both on screen.
        begin(page, "hard", "text=Play a random card")
        cell, there = called(page)
        for _ in range(3):
            low = page.evaluate("Math.max(document.querySelector('#bingo-card').getBoundingClientRect().bottom, document.querySelector('#bingo-none, #bingo-next').getBoundingClientRect().bottom)")
            high = page.evaluate("document.querySelector('#bingo-caller').getBoundingClientRect().top")
            assert low <= size["height"] and high >= 0, f"{name}: the game does not fit ({high} to {low})"
            page.clock.run_for(15500)
            if page.locator("#bingo-over").count():
                break
            expect(page.locator(".bingo-result")).to_contain_text("Too late.")
            page.click("#bingo-next")
        expect(page.locator("#bingo-over")).to_have_text("Out of lives.")
        # Without the clock, nothing runs out.
        page.click('[data-level="expert"]')
        page.get_by_label("Play without the clock").check()
        begin(page, "expert")
        page.clock.run_for(60000)
        expect(page.locator(".bingo-numbers")).to_contain_text("2 lives")
        expect(page.locator(".bingo-clock")).to_have_count(0)
        page.click(".bingo-quit")
        expect(page.locator("#bingo-over")).to_have_text("Game over.")
        finish(page, f"bingo, {name}")

    # The homepage shows how far you are, and carries on at the next level.
    page = open_page(browser, path="/", before="localStorage.setItem('breakpoint:bingo:v1', JSON.stringify({ won: { easy: 2 } }))")
    expect(page.locator("#launch-tab-bingo .launch-count")).to_have_text("1/4")
    page.click("#launch-tab-bingo")
    expect(page.locator("#launch-bingo .launch-status")).to_have_text("1 of 4 levels done. Next: Medium")
    page.locator("#launch-bingo [data-go]").click()
    expect(page.locator('[data-level="medium"]')).to_have_attribute("aria-pressed", "true")
    finish(page, "bingo from the homepage")


JOURNEYS = {"lists": check_lists, "cve": check_cve, "stack": check_stack, "live": check_live, "ways-in": check_ways_in, "bingo": check_bingo}


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--host-resolver-rules=MAP paracausaltelemetry.com 127.0.0.1"])
        for journey in sys.argv[1:] or JOURNEYS:
            JOURNEYS[journey](browser)
            print(f"watchfloor: {journey} ok", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
