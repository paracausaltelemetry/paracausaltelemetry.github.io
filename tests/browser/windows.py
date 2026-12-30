"""Browser journeys for Inside Windows (/windows/): the four views, with every rule already
checked in tests/windows/run.mjs. Run one part with: python windows.py logs
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("WINDOWS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, path: str = "/windows/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.lx-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.lx-view:visible [data-part="{name}"]')


def button(page: Page, name: str, words: str):
    return part(page, name).get_by_role("button", name=words, exact=True)


def rows(page: Page) -> list:
    return part(page, "tree").locator(".lx-name").all_inner_texts()


def row(page: Page, start: str):
    return part(page, "tree").get_by_role("button", name=re.compile(f"^\\d+, {re.escape(start)}, "))


def check_running(browser: Browser) -> None:
    """The processes come and go as they should, and a parent that has ended is shown as gone."""
    page = open_page(browser)
    assert rows(page)[0] == "System" and "explorer.exe" not in rows(page) and len(rows(page)) == 17, rows(page)
    expect(part(page, "next")).to_be_disabled()
    expect(part(page, "about").locator("h3")).to_have_text("services.exe")
    assert part(page, "tree").locator(".is-on .lx-name").all_inner_texts() == ["wininit.exe", "services.exe"]
    assert part(page, "tree").locator(".is-lost").count() == 4
    # Played from the start: nothing is running, and then it fills up.
    part(page, "play").click()
    expect(part(page, "title")).to_have_text("Before Windows")
    expect(part(page, "empty")).to_be_visible()
    expect(part(page, "play")).to_have_text("Pause")
    part(page, "next").click()
    part(page, "next").click()
    expect(part(page, "play")).to_have_text("Play")
    assert rows(page) == ["System", "Registry"], rows(page)
    # The desktop is left without a parent, and says whose child it was.
    button(page, "tries", "Sign in").click()
    expect(page).to_have_url(re.compile("#running-signin$"))
    part(page, "next").click()
    part(page, "next").click()
    expect(part(page, "about").locator("h3")).to_have_text("explorer.exe")
    expect(part(page, "about")).to_contain_text("userinit.exe (5204), which has ended")
    expect(part(page, "gone")).to_have_text("Gone: userinit.exe (5204)")
    # One name, two sets of rights.
    button(page, "tries", "Run as administrator").click()
    part(page, "next").click()
    for _ in range(2):
        page.keyboard.press("ArrowRight")
    expect(part(page, "about").locator("h3")).to_have_text("regedit.exe")
    expect(part(page, "about")).to_contain_text("An administrator's")
    expect(part(page, "tree").locator(".lx-dot.is-admin")).to_have_count(1)
    row(page, "explorer.exe").click()
    expect(row(page, "explorer.exe")).to_be_focused()
    expect(part(page, "about")).to_contain_text("Ordinary")
    # The bad attachment leads back to Word, and in the end to nothing.
    button(page, "tries", "A bad attachment").click()
    part(page, "next").click()
    part(page, "next").click()
    lit = part(page, "tree").locator(".is-on .lx-name").all_inner_texts()
    assert lit == ["explorer.exe", "WINWORD.EXE", "powershell.exe", "updater.exe"], lit
    part(page, "next").click()
    assert part(page, "tree").locator(".is-on .lx-name").all_inner_texts() == ["updater.exe"]
    # Its settings lead to the files, by way of an address with the slashes turned round.
    row(page, "services.exe").click()
    part(page, "about").get_by_role("link", name="HKLM\\SYSTEM\\CurrentControlSet\\Services").click()
    expect(page).to_have_url(re.compile("#files/HKLM/SYSTEM/CurrentControlSet/Services$"))
    expect(part(page, "about").locator("h3")).to_have_text("HKLM\\SYSTEM\\CurrentControlSet\\Services")
    page.go_back()
    expect(page.locator('[data-view="running"]')).to_be_visible()
    finish(page, "running")


def check_files(browser: Browser) -> None:
    """Who you are decides what you may open, and the registry is only there while its files are open."""
    page = open_page(browser, "/windows/#files")
    thing = lambda path: part(page, "map").get_by_role("button", name=re.compile(f"^{re.escape(path)}: "))
    marks = lambda path: "".join(thing(path).locator(".lx-marks i").all_inner_texts())
    sam, mine, run = "C:\\Windows\\System32\\config\\SAM", "C:\\Users\\r.lopez\\Downloads", "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run"
    assert (marks(sam), marks(mine), marks(run)) == ("--", "RW", "R-")
    button(page, "people", "m.chen").click()
    assert (marks(sam), marks(mine)) == ("--", "--")
    button(page, "people", "adm.wong").click()
    expect(part(page, "about").locator(".is-aside")).to_have_count(1)
    expect(part(page, "about").locator(".is-on")).to_have_count(0)
    expect(part(page, "about")).to_contain_text("Started with Run as administrator, it would.")
    button(page, "people", "adm.wong, as administrator").click()
    assert (marks(sam), marks(mine), marks(run)) == ("RW", "RW", "RW")
    expect(part(page, "about").locator(".is-on")).to_have_count(1)
    thing("HKLM\\SAM\\SAM").click()
    expect(part(page, "about")).to_contain_text("That is enough to let themselves in")
    button(page, "people", "SYSTEM").click()
    assert marks("HKLM\\SAM\\SAM") == "RW"
    assert marks("C:\\Documents and Settings") == "-W", "a no to listing it, and only to that"
    # The parts of the registry come and go, and the signpost follows whoever is asking.
    joined = lambda: page.locator(".wn-lab path").count()
    assert joined() == 6
    button(page, "steps", "Sign adm.wong in too").click()
    assert joined() == 7
    button(page, "steps", "Ask as somebody else").click()
    expect(page.locator(".wn-sign")).to_contain_text("adm.wong is asking")
    button(page, "steps", "Switch it off").click()
    assert joined() == 0
    expect(part(page, "said")).to_contain_text("there is no registry")
    expect(button(page, "steps", "Switch it off")).to_be_disabled()
    button(page, "steps", "Start again").click()
    assert joined() == 6
    # A log leads to what is written in it.
    thing("C:\\Windows\\System32\\winevt\\Logs\\System.evtx").click()
    part(page, "about").get_by_role("link", name="See what goes in it").click()
    expect(page.locator('[data-view="logs"]')).to_be_visible()
    expect(part(page, "place").locator("h3")).to_have_text("System")
    finish(page, "files")


def check_logs(browser: Browser) -> None:
    """A record is made only when somebody asks for it, and clearing a log leaves a mark."""
    page = open_page(browser, "/windows/#logs")
    place = lambda name: part(page, "places").get_by_role("button", name=re.compile(f"^{re.escape(name)} "))
    records = lambda: part(page, "place").locator(".lx-lines li")
    expect(records()).to_have_count(1)
    expect(records()).to_contain_text("4624")
    expect(part(page, "policy")).to_have_text("asks for this")
    part(page, "place").get_by_role("button", name="What if somebody clears it?").click()
    expect(part(page, "left")).to_contain_text("1 of the 2 things recorded is still in System.")
    expect(part(page, "left")).to_contain_text("a 1102 in Security")
    expect(place("Security")).to_contain_text("cleared")
    # Out of the box a command is not recorded, and the line stops at the audit policy.
    button(page, "tries", "Run a command").click()
    expect(page).to_have_url(re.compile("#logs-command$"))
    expect(part(page, "left")).to_be_hidden()
    expect(part(page, "place").locator("h3")).to_have_text("ConsoleHost_history.txt")
    expect(page.locator(".wn-flow path.is-stopped")).to_have_count(1)
    expect(part(page, "missed")).to_contain_text("4688")
    button(page, "options", "Ask for more in the audit policy").click()
    expect(page.locator(".wn-flow path.is-stopped")).to_have_count(0)
    expect(part(page, "missed")).to_be_hidden()
    expect(part(page, "place").locator("h3")).to_have_text("Security")
    expect(records()).to_contain_text("ipconfig")
    button(page, "options", "Ask for more in the audit policy").click()
    # A task leaves nothing at all.
    button(page, "tries", "Add a task").click()
    expect(part(page, "places").locator(".is-on")).to_have_count(0)
    expect(part(page, "place")).to_contain_text("Nothing about this is written here.")
    for words in ("Install Sysmon", "Send a copy elsewhere"):
        button(page, "options", words).click()
    button(page, "tries", "A bad attachment").click()
    expect(place("Sysmon")).to_contain_text("3 records")
    place("Another computer").click()
    expect(records()).to_have_count(4)
    assert part(page, "place").locator("button").count() == 0, "out of reach"
    # Every line starts and ends at a box, whichever thing happened.
    for one in part(page, "tries").get_by_role("button").all():
        one.click()
        ends = page.evaluate("""() => { const flow = document.querySelector('.lx-flow'), all = flow.getBoundingClientRect(); const boxes = [...flow.querySelectorAll('[data-node]')].filter((n) => n.offsetWidth).map((n) => n.getBoundingClientRect()); const near = (p) => boxes.some((r) => p.x + all.left > r.left - 3 && p.x + all.left < r.right + 3 && p.y + all.top > r.top - 3 && p.y + all.top < r.bottom + 3); return [...flow.querySelectorAll('path')].map((path) => near(path.getPointAtLength(0)) && near(path.getPointAtLength(path.getTotalLength()))); }""")
        assert ends and all(ends), (one.inner_text(), ends)
    finish(page, "logs")


def check_tools(browser: Browser) -> None:
    """Each question has a command, what it prints, and what would be wrong."""
    page = open_page(browser, "/windows/#tools", permissions=["clipboard-read", "clipboard-write"])
    expect(part(page, "command")).to_contain_text("Get-CimInstance Win32_Process")
    expect(part(page, "admin")).to_be_visible()
    expect(part(page, "odd")).to_be_hidden()
    normal = part(page, "screen").locator("span").count()
    button(page, "state", "Something is wrong").click()
    assert part(page, "screen").locator("span").count() == normal + 6
    expect(part(page, "screen").locator(".is-odd")).to_have_count(5)
    expect(part(page, "odd")).to_contain_text("PowerShell has Word as its parent")
    for one in part(page, "asks").get_by_role("button").all():
        one.click()
        expect(part(page, "ask")).to_have_text(one.inner_text())
        assert part(page, "screen").locator(".is-odd").count() >= 1, one.inner_text()
    expect(page).to_have_url(re.compile("#tools-defender$"))
    expect(part(page, "admin")).to_be_hidden()
    button(page, "state", "As it should be").click()
    expect(part(page, "screen").locator(".is-odd")).to_have_count(0)
    part(page, "copy").click()
    expect(part(page, "copied")).to_have_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()").strip().startswith("Get-MpComputerStatus | ")
    finish(page, "tools")


def check_phone(browser: Browser) -> None:
    """What is said about a row opens under it, and closes again."""
    page = open_page(browser, "/windows/#running-signin", PHONE)
    expect(page.locator(".lx-about-one:visible")).to_have_count(0)
    row(page, "lsass.exe").tap()
    expect(part(page, "tree").locator("li", has=page.locator(".lx-about-one")).locator(".lx-name")).to_have_text("lsass.exe")
    row(page, "lsass.exe").tap()
    expect(page.locator(".lx-about-one:visible")).to_have_count(0)
    page.goto(f"{BASE}/windows/#tools")
    part(page, "choose").select_option(label="Who is signed in now?")
    expect(part(page, "command")).to_have_text("quser")
    page.goto(f"{BASE}/windows/#logs-remote")
    expect(part(page, "place").locator(".lx-lines li")).to_have_count(3)
    page.goto(f"{BASE}/windows/#files/C:/Program%20Files%20(x86)")
    expect(part(page, "about").locator("h3")).to_have_text("C:\\Program Files (x86)")
    # An address that means nothing opens the page all the same.
    page.goto(f"{BASE}/windows/?again#files%")
    expect(page.locator('[data-view="running"]')).to_be_visible()
    finish(page, "phone")


def check_sizes(browser: Browser) -> None:
    """Nothing sticks out, and everything can be tapped, on any screen."""
    for size in (DESKTOP, {"width": 960, "height": 700}, {"width": 697, "height": 619}, PHONE, {"width": 320, "height": 640}):
        page = open_page(browser, size=size)
        for path in ("#running", "#running-open", "#running-admin", "#files/C:/ProgramData/Microsoft/Windows/Start%20Menu/Programs/StartUp", "#files/HKLM/SAM/SAM", "#logs-signin", "#logs-remote", "#logs-usb", "#tools", "#tools-signins", "#tools-marked"):
            page.evaluate("(hash) => { location.hash = hash; }", path)
            expect(page.locator(f'[data-view="{re.split("[-/]", path[1:])[0]}"]')).to_be_visible()
            if path == "#logs-usb":
                for words in ("Ask for more in the audit policy", "Install Sysmon", "Send a copy elsewhere"):
                    button(page, "options", words).click()
            if path == "#files/HKLM/SAM/SAM":
                button(page, "steps", "Sign adm.wong in too").click()
            if path == "#tools":
                button(page, "state", "Something is wrong").click()
            if path == "#running-open":
                part(page, "next").click()
                part(page, "tree").get_by_role("button").nth(-3).click()
            page.wait_for_timeout(60)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert over <= 0, (size, path, over)
            small = page.evaluate("""() => [...document.querySelectorAll('.lx-main :is(button, select, input, a, summary)')].filter((one) => one.offsetParent && !one.closest('.lx-sources ul')).map((one) => [one, one.getBoundingClientRect()]).filter(([one, box]) => box.width < 24 || box.height < 24).filter(([one]) => !(one.tagName === 'A' && one.closest('p'))).map(([one, box]) => `${one.outerHTML.slice(0, 80)} ${Math.round(box.width)}x${Math.round(box.height)}`)""")
            assert not small, (size, path, small)
            # Names in the list of processes may be cut short: all of it is said when a row is opened.
            cut = page.evaluate("""() => [...document.querySelectorAll('.lx-view:not([hidden]) :is(button, h3, p, li, span, b, code, dt, dd)')].filter((one) => one.offsetParent && !one.closest('.lx-screen') && !one.matches('.lx-user, .lx-name, .wn-inside') && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline').map((one) => one.outerHTML.slice(0, 120))""")
            assert not cut, (size, path, cut)
            # No box pokes out of the frame.
            out = page.evaluate("""() => { const edge = document.querySelector('.lx').getBoundingClientRect().right; return [...document.querySelectorAll('.lx-view:not([hidden]) :is(button, li, p, dl)')].filter((one) => one.offsetParent && !one.closest('.lx-screen') && one.getBoundingClientRect().right > edge - 8).map((one) => one.outerHTML.slice(0, 120)); }""")
            assert not out, (size, path, out)
        finish(page, f"size {size}")


PARTS = {"running": check_running, "files": check_files, "logs": check_logs, "tools": check_tools, "phone": check_phone, "sizes": check_sizes}


def main() -> None:
    wanted = sys.argv[1:] or list(PARTS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            PARTS[name](browser)
            print(f"{name}: ok")
        browser.close()
    print("Inside Windows browser journeys passed.")


if __name__ == "__main__":
    main()
