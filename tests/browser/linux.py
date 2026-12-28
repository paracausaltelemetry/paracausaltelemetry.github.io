"""Browser journeys for Inside Linux (/linux/): the four views, with every rule already
checked in tests/linux/run.mjs. Run one part with: python linux.py logs
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("LINUX_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, path: str = "/linux/", size: dict = DESKTOP, **kept) -> Page:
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
    """The processes come and go as they should, and every line leads back to number 1."""
    page = open_page(browser)
    assert rows(page)[0] == "systemd" and "sshd" not in rows(page) and len(rows(page)) == 16, rows(page)
    expect(part(page, "next")).to_be_disabled()
    # Played from the start: nothing is running, and then it fills up.
    part(page, "play").click()
    expect(part(page, "title")).to_have_text("Before Linux")
    expect(part(page, "empty")).to_be_visible()
    expect(part(page, "play")).to_have_text("Pause")
    part(page, "next").click()
    part(page, "next").click()
    expect(part(page, "play")).to_have_text("Play")
    assert rows(page) == ["systemd", "[kthreadd]", "[kworker]"], rows(page)
    # Signing in: from root, by way of an account that can do nothing, to alex.
    button(page, "tries", "Sign in over SSH").click()
    expect(page).to_have_url(re.compile("#running-signin$"))
    part(page, "next").click()
    expect(row(page, "sshd: [net]").locator(".lx-user")).to_have_text("sshd")
    for _ in range(3):
        page.keyboard.press("ArrowRight")
    expect(part(page, "next")).to_be_disabled()
    assert "sshd: [net]" not in rows(page) and rows(page)[-4] == "bash", rows(page)
    lit = part(page, "tree").locator(".is-on .lx-name").all_inner_texts()
    assert lit == ["systemd", "sshd", "sshd: [priv]", "sshd: alex@pts/0", "bash"], lit
    row(page, "cron").click()
    expect(part(page, "about").locator("h3")).to_have_text("cron")
    expect(row(page, "cron")).to_be_focused()
    assert part(page, "tree").locator(".is-on .lx-name").all_inner_texts() == ["systemd", "cron"]
    # A command is a copy of the shell, then another program with the same number, then a zombie, then gone.
    button(page, "tries", "Run a command").click()
    assert rows(page).count("bash") == 2
    number = part(page, "tree").locator("[aria-pressed=true] .lx-pid").inner_text()
    part(page, "next").click()
    expect(row(page, "ls").locator(".lx-pid")).to_have_text(number)
    part(page, "next").click()
    expect(part(page, "tree").locator(".is-ended")).to_have_count(1)
    part(page, "next").click()
    expect(part(page, "gone")).to_have_text(f"Gone: ls ({number})")
    button(page, "tries", "Leave something running").click()
    part(page, "next").click()
    row(page, "backup.sh").click()
    expect(part(page, "about").locator("dd").nth(2)).to_have_text("systemd (1)")
    # Its program and settings lead to the files.
    row(page, "cron").click()
    part(page, "about").get_by_role("link", name="/etc/crontab").click()
    expect(page).to_have_url(re.compile("#files/etc/crontab$"))
    expect(part(page, "about").locator("h3")).to_have_text("/etc/crontab")
    page.go_back()
    expect(page.locator('[data-view="running"]')).to_be_visible()
    finish(page, "running")


def check_files(browser: Browser) -> None:
    """Who you are decides what you may open, and a file lives as long as something leads to it."""
    page = open_page(browser, "/linux/#files")
    marks = lambda path: "".join(part(page, "map").locator(f'button[value="{path}"] .lx-marks i').all_inner_texts())
    assert (marks("/etc/shadow"), marks("/var/log/auth.log"), marks("/home/alex/.bash_history")) == ("---", "r--", "rw-")
    button(page, "people", "root").click()
    assert (marks("/etc/shadow"), marks("/var/log/auth.log")) == ("rw-", "rw-")
    button(page, "people", "www-data").click()
    assert (marks("/etc/shadow"), marks("/var/log/auth.log"), marks("/home/alex/.bash_history"), marks("/tmp")) == ("---", "---", "---", "rwx")
    part(page, "map").locator('button[value="/home/alex/.bash_history"]').click()
    expect(part(page, "about")).to_contain_text("The folder /home/alex does not let them through")
    part(page, "map").locator('button[value="/var/log/auth.log"]').click()
    expect(part(page, "about").locator(".lx-mode .is-on b")).to_have_text("---")
    button(page, "people", "alex").click()
    expect(part(page, "about").locator(".lx-mode .is-on")).to_contain_text("group adm")
    expect(page).to_have_url(re.compile("#files/var/log/auth.log$"))
    # Two names, a shortcut and a program: it goes when the last of them lets go.
    for words in ("Give it a second name", "Make a shortcut", "Open it in a program", "Delete a name"):
        button(page, "steps", words).click()
    expect(page.locator(".lx-lab .is-broken")).to_have_count(1)
    expect(part(page, "inode")).to_contain_text("Names: 1")
    button(page, "steps", "Delete a name").click()
    expect(part(page, "said")).to_contain_text("It has no name left")
    expect(button(page, "steps", "Delete a name")).to_be_disabled()
    button(page, "steps", "Close the program").click()
    expect(part(page, "bytes")).to_have_class(re.compile("is-free"))
    button(page, "steps", "Start again").click()
    expect(part(page, "inode")).to_contain_text("Names: 1")
    part(page, "about").get_by_role("link", name="See what goes in it").click()
    expect(page.locator('[data-view="logs"]')).to_be_visible()
    expect(part(page, "place").locator("h3")).to_have_text("auth.log")
    finish(page, "files")


def check_logs(browser: Browser) -> None:
    """Each thing that happens is written where it should be, and wiping a file shows what is left."""
    page = open_page(browser, "/linux/#logs")
    place = lambda name: part(page, "places").get_by_role("button", name=re.compile(f"^{re.escape(name)} "))
    lines = lambda: part(page, "place").locator(".lx-lines code")
    expect(lines()).to_have_count(4)
    expect(place("wtmp")).to_contain_text("1 line")
    assert part(page, "wires").locator("path.is-lit").count() == 8
    place("auth.log").click()
    expect(lines().first).to_contain_text("2026-11-20T14:02:11")
    expect(part(page, "place")).to_contain_text("auth,authpriv.*")
    part(page, "place").get_by_role("button", name="What if somebody empties it?").click()
    expect(part(page, "left")).to_contain_text("It is all still in the journal, syslog and wtmp.")
    expect(place("auth.log")).to_contain_text("emptied")
    place("The journal").click()
    part(page, "place").get_by_role("button", name="What if somebody empties it?").click()
    expect(part(page, "left")).to_contain_text("2 of the 5 things recorded are still in syslog and wtmp.")
    # A command leaves nothing, until somebody has asked for it.
    button(page, "tries", "Run a command").click()
    expect(page).to_have_url(re.compile("#logs-command$"))
    expect(part(page, "left")).to_be_hidden()
    expect(part(page, "place").locator("h3")).to_have_text(".bash_history")
    button(page, "options", "Record every command (auditd)").click()
    expect(part(page, "place").locator("h3")).to_have_text("audit.log")
    expect(lines().nth(1)).to_contain_text('a0="ls"')
    button(page, "options", "Send a copy elsewhere").click()
    button(page, "tries", "Plug in USB").click()
    expect(place("Another computer")).to_contain_text("3 lines")
    place("Another computer").click()
    assert part(page, "place").locator("button").count() == 0, "out of reach"
    # Every line that is lit starts and ends at a box.
    ends = page.evaluate("""() => { const flow = document.querySelector('.lx-flow'), all = flow.getBoundingClientRect(); const boxes = [...flow.querySelectorAll('[data-node]')].filter((n) => n.offsetWidth).map((n) => n.getBoundingClientRect()); const near = (p) => boxes.some((r) => p.x + all.left > r.left - 3 && p.x + all.left < r.right + 3 && p.y + all.top > r.top - 3 && p.y + all.top < r.bottom + 3); return [...flow.querySelectorAll('path')].map((path) => near(path.getPointAtLength(0)) && near(path.getPointAtLength(path.getTotalLength()))); }""")
    assert ends and all(ends), ends
    finish(page, "logs")


def check_tools(browser: Browser) -> None:
    """Each question has a command, what it prints, and what would be wrong."""
    page = open_page(browser, "/linux/#tools", permissions=["clipboard-read", "clipboard-write"])
    expect(part(page, "command")).to_have_text("ps -eo user:16,pid,ppid,args --forest")
    expect(part(page, "odd")).to_be_hidden()
    normal = part(page, "screen").locator("span").count()
    button(page, "state", "Something is wrong").click()
    assert part(page, "screen").locator("span").count() == normal + 3
    expect(part(page, "screen").locator(".is-odd")).to_have_count(3)
    expect(part(page, "odd")).to_contain_text("A shell under the web server")
    part(page, "asks").get_by_role("button").first.click()
    expect(page).to_have_url(re.compile("#tools-who$"))
    expect(part(page, "ask")).to_have_text("Who is signed in now?")
    for one in part(page, "asks").get_by_role("button").all():
        one.click()
        expect(part(page, "ask")).to_have_text(one.inner_text())
        assert part(page, "screen").locator(".is-odd").count() >= 1, one.inner_text()
    button(page, "state", "As it should be").click()
    expect(part(page, "screen").locator(".is-odd")).to_have_count(0)
    part(page, "copy").click()
    expect(part(page, "copied")).to_have_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()").strip() == "cat /etc/crontab /etc/cron.d/*"
    finish(page, "tools")


def check_phone(browser: Browser) -> None:
    """What is said about a row opens under it, and closes again."""
    page = open_page(browser, "/linux/#running-signin", PHONE)
    expect(page.locator(".lx-about-one:visible")).to_have_count(0)
    row(page, "cron").tap()
    expect(part(page, "tree").locator("li", has=page.locator(".lx-about-one")).locator(".lx-name")).to_have_text("cron")
    row(page, "cron").tap()
    expect(page.locator(".lx-about-one:visible")).to_have_count(0)
    page.goto(f"{BASE}/linux/#tools")
    part(page, "choose").select_option(label="Who has failed to sign in?")
    expect(part(page, "command")).to_have_text("sudo lastb -n 3")
    page.goto(f"{BASE}/linux/#logs-sudo")
    expect(part(page, "place").locator(".lx-lines li")).to_have_count(6)
    finish(page, "phone")


def check_sizes(browser: Browser) -> None:
    """Nothing sticks out, and everything can be tapped, on any screen."""
    for size in (DESKTOP, {"width": 820, "height": 1180}, {"width": 697, "height": 619}, PHONE, {"width": 320, "height": 640}):
        page = open_page(browser, size=size)
        for path in ("#running", "#running-sudo", "#running-leave", "#running-shell", "#files/home/alex/.ssh/authorized_keys", "#logs-signin", "#logs-usb", "#logs-account", "#tools-ps", "#tools-open", "#tools-changed"):
            page.evaluate("(hash) => { location.hash = hash; }", path)
            expect(page.locator(f'[data-view="{re.split("[-/]", path[1:])[0]}"]')).to_be_visible()
            if path == "#logs-usb":
                for words in ("Record every command (auditd)", "Send a copy elsewhere"):
                    button(page, "options", words).click()
            if path == "#tools-ps":
                button(page, "state", "Something is wrong").click()
            if path == "#running-sudo":
                part(page, "next").click()
                part(page, "tree").get_by_role("button").nth(-6).click()
            page.wait_for_timeout(60)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert over <= 0, (size, path, over)
            small = page.evaluate("""() => [...document.querySelectorAll('.lx-main :is(button, select, input, a, summary)')].filter((one) => one.offsetParent && !one.closest('.lx-sources ul')).map((one) => [one, one.getBoundingClientRect()]).filter(([one, box]) => box.width < 24 || box.height < 24).filter(([one]) => !(one.tagName === 'A' && one.closest('p'))).map(([one, box]) => `${one.outerHTML.slice(0, 80)} ${Math.round(box.width)}x${Math.round(box.height)}`)""")
            assert not small, (size, path, small)
            cut = page.evaluate("""() => [...document.querySelectorAll('.lx-view:not([hidden]) :is(button, h3, p, li, span, b, code, td)')].filter((one) => one.offsetParent && !one.querySelector('input') && !one.closest('.lx-screen') && !one.matches('.lx-user') && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline').map((one) => one.outerHTML.slice(0, 120))""")
            assert not cut, (size, path, cut)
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
    print("Inside Linux browser journeys passed.")


if __name__ == "__main__":
    main()
