"""Breakpoint journeys: test input, practise again, warm-ups, the playground, progress, level search, notes and
backup, results staying on screen, locked links, explained errors, the editor's options, suggestions, marked
mistakes, breakpoints, review sessions, moving between tracks on a slow or broken connection, and two tabs."""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE_URL = os.environ.get("BREAKPOINT_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
SHOTS = os.environ.get("BREAKPOINT_SHOTS")
ROOT = Path(__file__).resolve().parents[2]
SIZES = {"desktop": {"width": 1440, "height": 1000}, "phone": {"width": 390, "height": 844}}


TRACKS = {"wu": "warmups", "py": "python", "sh": "bash", "ps": "powershell", "bh": "hunts", "iv": "cases"}


def level(track: str, level_id: str) -> dict:
    data = json.loads((ROOT / "breakpoint" / "levels" / f"{track}.json").read_text(encoding="utf-8"))
    return next(item for item in data["levels"] if item["id"] == level_id)


def shot(page: Page, name: str) -> None:
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / f"{name}.png"))


def open_level(page: Page, level_id: str) -> None:
    page.goto(f"{BASE_URL}/breakpoint/#{level_id}", wait_until="networkidle")
    title = "Playground" if level_id == "play" else level(TRACKS[level_id[:2]], level_id)["title"]
    expect(page.locator(".bp-brief-title")).to_have_text(title)  # not the level that was open before


def saved(page: Page) -> dict:
    page.wait_for_timeout(350)  # typing is saved after a short pause
    return page.evaluate("JSON.parse(localStorage.getItem('breakpoint:v1'))")


def tab(page: Page, name: str):
    return page.get_by_role("tab", name=name, exact=True)


def fits(page: Page) -> None:
    assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
    small = page.evaluate(
        """() => [...document.querySelectorAll('#bp-game button, #bp-game input, #bp-game select, #bp-game textarea')]
          .filter(e => e.offsetParent && (e.getBoundingClientRect().height < 24 || e.getBoundingClientRect().width < 24))
          .map(e => e.id || e.textContent)"""
    )
    assert not small, small


def check_bug_hunt(browser: Browser, size: dict, name: str) -> None:
    hunt = level("hunts", "bh-01")
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(page, "bh-01")
    assert tab(page, "Solution").count() == 0

    # The example hides the bug; the player's own input shows it.
    tab(page, "Test input").click()
    page.get_by_role("button", name="Test this input").click()
    expect(page.locator(".bp-verdict")).to_contain_text("Same result")
    page.get_by_label("Standard input").fill("9 new-admin\n10 ransom-note\n")
    page.get_by_label("Standard input").press("Control+Enter")
    expect(page.locator(".bp-verdict")).to_contain_text("Found one")
    fits(page)
    shot(page, f"{name}-lab")

    # A failed hidden case can be opened, and that counts as help.
    page.locator("#bp-check").click()
    page.get_by_role("button", name="Show this case").first.click()
    expect(page.get_by_label("Standard input")).to_have_value(hunt["cases"][1]["stdin"])
    page.locator("#bp-input").fill(hunt["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_be_visible()
    tab(page, "Solution").click()
    expect(page.locator("#bp-side-body code")).to_contain_text("int(score)")
    shot(page, f"{name}-solution")

    # Practise again hides the answer, and a clean pass clears "with help".
    tab(page, "Brief").click()
    page.get_by_role("button", name="Practise again").click()
    expect(page.locator("#bp-input")).to_have_value(hunt["starter"])
    assert tab(page, "Solution").count() == 0
    page.get_by_role("button", name="Stop and restore my code").click()
    expect(page.locator("#bp-input")).to_have_value(hunt["solution"])
    page.get_by_role("button", name="Practise again").click()
    page.locator("#bp-input").fill(hunt["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_have_text("Solved again.")
    assert page.evaluate("JSON.parse(localStorage.getItem('breakpoint:v1')).solved['bh-01'].assisted") is False
    fits(page)
    assert not errors, errors
    context.close()


def check_stepping(browser: Browser, size: dict, name: str) -> None:
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    open_level(page, "bh-01")
    page.locator("#bp-step").click()
    expect(page.locator("#bp-status")).to_contain_text("Step 1 of")
    expect(page.locator(".bp-step-where")).to_have_text("Line 1 runs next.")
    slider = page.get_by_role("slider", name="Step")
    expect(slider).to_be_focused()
    page.keyboard.press("ArrowRight")
    page.get_by_role("button", name="Next step").click()
    expect(page.locator(".bp-step-where")).to_have_text("Line 4 runs next.")
    # The mark sits on its line, level with the line number.
    offset = page.evaluate(
        """() => {
          const g = document.getElementById('bp-gutter'), s = getComputedStyle(g);
          const want = g.getBoundingClientRect().top + parseFloat(s.paddingTop) + 3 * parseFloat(s.lineHeight);
          return Math.abs(document.getElementById('bp-line-mark').getBoundingClientRect().top - want);
        }"""
    )
    assert offset < 1.5, offset
    page.get_by_role("button", name="Next step").click()
    page.get_by_role("button", name="Next step").click()
    expect(page.locator(".bp-step-vars .is-changed dt").first).to_have_text("score")
    fits(page)
    shot(page, f"{name}-step")
    slider.press("End")
    expect(page.locator(".bp-step-where")).to_have_text("The script has finished.")
    expect(page.locator("#bp-console .bp-out")).to_contain_text("9 new-admin")

    # Editing ends the recording, and a failing line is marked.
    page.locator("#bp-input").fill("a = 1\nb = a / 0\n")
    expect(page.locator("#bp-line-mark")).to_be_hidden()
    page.locator("#bp-step").click()
    page.get_by_role("slider", name="Step").press("End")
    expect(page.locator(".bp-step-where")).to_contain_text("Stopped on line 2: ZeroDivisionError")
    expect(page.locator("#bp-line-mark")).to_have_class("bp-line-mark is-error")
    page.locator("#bp-input").fill("if True\n")
    page.locator("#bp-step").click()
    expect(page.locator("#bp-status")).to_have_text("The script cannot start")

    # The player's own input can be stepped through as well.
    page.locator("#bp-reset").click()
    tab(page, "Test input").click()
    page.get_by_label("Standard input").fill("5 only\n")
    page.get_by_role("button", name="Step through it").click()
    page.get_by_role("slider", name="Step").press("End")
    expect(page.locator("#bp-console .bp-out")).to_have_text("5 only")
    open_level(page, "sh-01")

    # Bash carries on after an error, and a piped loop's changes are lost.
    page.locator("#bp-input").fill("n=0\nnosuch\necho hi | while read -r x; do\n  n=5\ndone\necho $n\ngrep -q z /dev/null\n")
    page.locator("#bp-step").click()
    expect(page.locator("#bp-status")).to_contain_text("Step 1 of")
    slider = page.get_by_role("slider", name="Step")
    for _ in range(4):
        page.keyboard.press("ArrowRight")
    expect(page.locator(".bp-step-where")).to_have_text("Line 3 runs next.")
    expect(page.locator(".bp-step-vars h3").first).to_have_text("Main script, in a subshell")
    expect(page.locator(".bp-step-vars .is-changed dt")).to_have_text("n")
    fits(page)
    shot(page, f"{name}-step-bash")
    slider.press("End")
    expect(page.locator(".bp-step-where")).to_have_text("The script has finished.")
    expect(page.locator("#bp-console .bp-out")).to_contain_text("0")

    # PowerShell stops at the failing line.
    open_level(page, "ps-01")
    page.locator("#bp-input").fill("$list = 1..3 | ForEach-Object {\n  $_ * 2\n}\n$row = @{ Name = 'x'; Tags = $list }\n[int]'abc'\n")
    page.locator("#bp-step").click()
    expect(page.locator("#bp-status")).to_contain_text("Step 1 of")
    page.keyboard.press("ArrowRight")
    expect(page.locator(".bp-step-vars dt").first).to_have_text("$_")
    page.get_by_role("slider", name="Step").press("End")
    expect(page.locator(".bp-step-where")).to_contain_text("Stopped on line 5: Cannot convert")
    expect(page.locator("#bp-line-mark")).to_have_class("bp-line-mark is-error")
    expect(page.locator(".bp-step-vars code").last).to_contain_text("@{Name = 'x'; Tags = @(2, 4, 6)}")
    fits(page)
    shot(page, f"{name}-step-powershell")
    context.close()


def check_learning(browser: Browser, size: dict, name: str) -> None:
    """A beginner level teaches first, then folds the lesson away once solved."""
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(page, "py-01")
    learn = page.locator(".bp-learn")
    expect(learn).to_have_attribute("open", "")
    expect(learn).to_contain_text("It prints:")
    expect(page.locator(".bp-task-title")).to_have_text("Your task")
    fits(page)
    shot(page, f"{name}-learn")
    # The new levels sit between the old ones: py-01 leads to py-55.
    page.locator("#bp-input").fill(level("python", "py-01")["solution"])
    page.locator("#bp-check").click()
    page.get_by_role("button", name="Next: Name the host").click()
    expect(page.locator(".bp-brief-title")).to_have_text("Name the host")
    open_level(page, "py-01")
    expect(learn).not_to_have_attribute("open", "")
    tab(page, "README.md").click()
    expect(page.locator("#bp-side-body")).to_contain_text("New to coding?")
    fits(page)
    shot(page, f"{name}-start-here")
    page.goto(f"{BASE_URL}/breakpoint/manual/#python-loops", wait_until="networkidle")
    expect(page.locator("#python-loops")).to_contain_text("3 ports")
    assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
    shot(page, f"{name}-manual")
    assert not errors, errors
    context.close()


def check_warmups(browser: Browser, size: dict, name: str) -> None:
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    # Predict: the script is read-only, and a wrong line is named without its answer.
    predict = level("warmups", "wu-01")
    expected = predict["cases"][0]["expect"].split("\n")
    open_level(page, "wu-01")
    expect(page.locator("#bp-run")).to_be_hidden()
    expect(page.locator("#bp-step")).to_be_hidden()
    assert not page.locator("#bp-input").is_editable()
    page.locator("#bp-check").click()
    expect(page.locator("#bp-console")).to_contain_text("Type what you think")
    answer = page.get_by_label("What does it print?")
    answer.fill("\n".join([expected[0], "wrong", *expected[2:]]))
    answer.press("Control+Enter")
    expect(page.locator(".bp-verdict")).to_have_text("Line 2 is not right yet.")
    fits(page)
    shot(page, f"{name}-predict")
    page.reload(wait_until="networkidle")
    expect(answer).to_have_value("\n".join([expected[0], "wrong", *expected[2:]]))
    answer.fill("\n".join(expected) + "\n")
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_have_text("Level complete.")
    page.locator("#bp-step").click()
    expect(page.locator(".bp-line-mark, #bp-line-mark").first).to_be_visible()

    # Order: the arrows move a line and keep the focus, and any order that works passes.
    order = level("warmups", "wu-02")
    open_level(page, "wu-02")
    lines = page.locator(".bp-order code")
    assert lines.all_inner_texts() == order["starter"].split("\n")
    page.locator("#bp-check").click()
    expect(page.locator("#bp-check")).to_be_enabled()
    expect(page.locator(".bp-win-title")).to_have_count(0)
    want = order["solution"].split("\n")
    for target, text in enumerate(want):
        while (at := lines.all_inner_texts().index(text)) > target:
            page.locator(".bp-order li").nth(at).get_by_role("button", name=f"Move line {at + 1} up").press("Enter")
            assert page.evaluate("document.activeElement.closest('.bp-order') !== null")
    assert lines.all_inner_texts() == want
    fits(page)
    shot(page, f"{name}-order")
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_have_text("Level complete.")
    page.locator("#bp-step").click()
    expect(page.locator(".bp-order .is-next")).to_have_count(1)
    page.locator("#bp-reset").click()
    assert lines.all_inner_texts() == order["starter"].split("\n")
    if size["width"] > 900:
        page.locator(".bp-order li").nth(0).drag_to(page.locator(".bp-order li").nth(2))
        assert lines.all_inner_texts()[2] == order["starter"].split("\n")[0]

    # Fill in is an ordinary level again.
    open_level(page, "wu-03")
    expect(page.locator("#bp-puzzle")).to_be_hidden()
    page.locator("#bp-input").fill(level("warmups", "wu-03")["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_have_text("Level complete.")
    assert not errors, errors
    context.close()


def check_playground_and_progress(browser: Browser, size: dict, name: str) -> None:
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    # The playground keeps a script for each language, and gives it files, arguments and input.
    open_level(page, "play")
    expect(page.locator("#bp-check")).to_be_hidden()
    expect(page.locator("#bp-hint")).to_be_hidden()
    tab(page, "Files and input").click()
    page.get_by_role("button", name="Add a file").click()
    page.get_by_label("What is in it").fill("alpha\nbeta\n")
    page.get_by_label("Arguments, one per line").fill("two words")
    page.get_by_label("Typed input, read by input() or read").fill("hello")
    page.locator("#bp-input").fill("import sys\nprint(open('notes.txt').read().split(), sys.argv[1:], input())")
    page.locator("#bp-run").click()
    expect(page.locator("#bp-console")).to_contain_text("['alpha', 'beta'] ['two words'] hello")
    page.locator("#bp-step").click()
    expect(page.locator(".bp-step-bar")).to_be_visible()
    fits(page)
    shot(page, f"{name}-playground")
    page.reload(wait_until="networkidle")
    expect(page.locator("#bp-input")).to_have_value("import sys\nprint(open('notes.txt').read().split(), sys.argv[1:], input())")

    # Today's level opens, solving it counts the day, and the progress panel shows it.
    page.goto(f"{BASE_URL}/breakpoint/#wu-01", wait_until="networkidle")
    title = page.locator("#bp-today-go").inner_text()
    page.locator("#bp-today-go").click()
    expect(page.locator(".bp-brief-title")).to_have_text(title)
    page.locator("#bp-surprise").click()
    expect(page.locator(".bp-brief-title")).not_to_have_text(title)
    open_level(page, "wu-01")
    page.get_by_label("What does it print?").fill(level("warmups", "wu-01")["cases"][0]["expect"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-milestone")).to_contain_text("First light")
    expect(page.locator("#bp-streak")).to_have_text("1 day in a row")
    page.locator("#bp-progress-open").click()
    dialog = page.get_by_role("dialog", name="Your progress")
    expect(dialog).to_contain_text("You solved something on 1 day.")
    expect(dialog.locator(".bp-milestones .is-done")).to_have_count(1)
    shot(page, f"{name}-progress")
    assert dialog.evaluate("e => e.scrollWidth <= e.clientWidth")
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(page.locator("#bp-progress-open")).to_be_focused()
    assert not errors, errors
    context.close()


def check_search_notes_and_backup(browser: Browser) -> None:
    count = len(json.loads((ROOT / "breakpoint" / "levels" / "cases.json").read_text(encoding="utf-8"))["levels"])
    context = browser.new_context(viewport={"width": 1600, "height": 1000}, reduced_motion="reduce")
    page = context.new_page()
    open_level(page, "iv-01")
    step = level("cases", "iv-01")
    page.locator('[data-lang="bash"]').click()
    page.locator("#bp-input").fill(step["variants"]["bash"]["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win-title")).to_have_text("Step complete.")
    tab(page, "Solution").click()
    page.locator("#bp-side-body").get_by_role("button", name="PowerShell").click()
    expect(page.locator("#bp-side-body code")).to_have_text(step["variants"]["powershell"]["solution"].strip())

    tab(page, "Notes").click()
    page.get_by_label("Notes for case 1").fill("Ask Priya about the invoice.")
    with page.expect_download() as report:
        page.get_by_role("button", name="Download case report").click()
    text = Path(report.value.path()).read_text(encoding="utf-8")
    assert step["finding"] in text and "Ask Priya" in text and "~~~~bash" in text
    shot(page, "wide-notes")
    page.locator("#bp-progress-open").click()
    with page.expect_download() as saved:
        page.locator("#bp-save").click()
    backup = Path(saved.value.path()).read_bytes()
    page.locator("#bp-progress-close").click()

    page.locator('.bp-track[data-track="python"]').click()
    page.locator("#bp-find").fill("regex")
    expect(page.locator('#map-python [data-level="py-08"]')).to_be_visible()  # by concept, once the track is in
    assert 1 < page.locator("#map-python .bp-level:visible").count() < 54
    fits(page)
    shot(page, "wide-search")
    page.locator("#bp-find").fill("")
    page.locator("#bp-show").select_option("revisit")
    expect(page.locator("#bp-find-none")).to_contain_text("Nothing to revisit")
    page.locator("#bp-show").select_option("all")
    # With the search cleared, only the act in use is unfolded.
    assert page.locator("#map-python .bp-act[open]").count() == 1

    # An error offers the way to its line.
    page.locator("#bp-input").fill("a = 1\nb = a / 0\n")
    page.locator("#bp-run").click()
    page.get_by_role("button", name="Go to line 2").click()
    assert page.locator("#bp-input").evaluate("e => e.value.slice(e.selectionStart, e.selectionEnd)") == "b = a / 0"
    context.close()

    # Another browser picks the progress up.
    context = browser.new_context(viewport={"width": 1600, "height": 1000})
    page = context.new_page()
    page.goto(f"{BASE_URL}/breakpoint/#cases", wait_until="networkidle")
    page.locator("#bp-load-file").set_input_files({"name": "p.json", "mimeType": "application/json", "buffer": backup})
    expect(page.locator("#bp-backup-status")).to_contain_text("1 newly solved level added")
    expect(page.locator('[data-progress="cases"]')).to_contain_text(f"1 of {count}")
    page.locator("#bp-load-file").set_input_files({"name": "p.json", "mimeType": "application/json", "buffer": b"{}"})
    expect(page.locator("#bp-backup-status")).to_contain_text("not a Breakpoint progress file")
    context.close()


def on_screen(page: Page, selector: str) -> None:
    """The element is inside the window, clear of the sticky header."""
    page.wait_for_function(
        """(s) => { const e = document.querySelector(s); if (!e) return false; const b = e.getBoundingClientRect();
          return b.height > 0 && b.top >= document.querySelector('.site-header').getBoundingClientRect().bottom && b.bottom <= innerHeight + 1; }""",
        arg=selector,
        timeout=3000,
    )


def check_layout_and_guidance(browser: Browser, size: dict, name: str) -> None:
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    # Someone new sees the full banner. A failed run lands on screen, is marked, and is explained.
    page.goto(f"{BASE_URL}/breakpoint/", wait_until="networkidle")
    expect(page.locator("#bp-start")).to_have_text("Start playing")
    expect(page.locator(".bp-brief-title")).to_be_visible()
    page.locator("#bp-input").fill('host = "web01"\nprint(hsot)\n')
    page.locator("#bp-run").click()
    expect(page.locator(".bp-explain")).to_contain_text("Did you mean host?")
    on_screen(page, ".bp-explain")
    expect(page.locator("#bp-line-mark")).to_have_class("bp-line-mark is-error")
    fits(page)
    shot(page, f"{name}-explain")
    page.get_by_role("link", name="Read about it in the manual").click()
    expect(tab(page, "README.md")).to_have_attribute("aria-selected", "true")
    page.locator("#bp-input").fill('host = "web01"\n')
    expect(page.locator("#bp-line-mark")).to_be_hidden()

    # Three failed checks offer a hint, and a pass puts Next on screen.
    page.locator("#bp-input").fill('print("one")\nprint("two")\nprint("three")\n')
    for tries in range(1, 4):
        page.locator("#bp-check").click()
        expect(page.locator("#bp-check")).to_be_enabled()
        expect(page.locator(".bp-nudge")).to_have_count(1 if tries == 3 else 0)
    page.locator(".bp-compare summary").click()
    expect(page.locator(".bp-compare .is-in").first).to_contain_text("want")
    page.get_by_role("button", name="Show hint 1").click()
    expect(page.locator("#bp-hint-0")).to_be_focused()
    page.locator("#bp-input").fill(level("python", "py-01")["solution"])
    page.locator("#bp-check").click()
    on_screen(page, ".bp-win .bp-check")
    page.get_by_role("button", name="Next: Name the host").click()

    # Coming back: a slim banner carries on, and a link to a locked level says why it did not open.
    page.goto(f"{BASE_URL}/404.html")
    page.goto(f"{BASE_URL}/breakpoint/", wait_until="networkidle")
    expect(page.locator("#bp-start")).to_have_text("Continue: Name the host")
    expect(page.locator(".bp-hero .eyebrow")).to_be_hidden()
    page.locator("#bp-start").click()
    on_screen(page, ".bp-brief-title")
    page.goto(f"{BASE_URL}/404.html")
    page.goto(f"{BASE_URL}/breakpoint/#py-08", wait_until="networkidle")
    expect(page.locator("#bp-notice")).to_contain_text("“Who knocked?” is locked.")
    expect(page.locator(".bp-brief-title")).to_have_text("Name the host")
    fits(page)
    shot(page, f"{name}-locked")
    page.get_by_role("button", name="Unlock every level").first.click()
    expect(page.locator(".bp-brief-title")).to_have_text("Who knocked?")
    expect(page.locator("#bp-notice")).to_be_hidden()
    page.locator("#bp-input").fill(level("python", "py-08")["solution"])
    page.locator("#bp-check").click()
    expect(page.locator("#bp-start")).to_have_text("Continue: Brute force")
    page.get_by_role("button", name="Previous level").click()
    expect(page.locator(".bp-brief-title")).to_have_text("Status report")

    # The editor closes brackets, and its options are kept.
    editor = page.locator("#bp-input")
    editor.fill("")
    editor.focus()
    page.keyboard.type('print("a")')
    expect(editor).to_have_value('print("a")')
    page.keyboard.press("Enter")
    page.keyboard.type("x = [")
    page.keyboard.press("Enter")
    expect(editor).to_have_value('print("a")\nx = [\n    \n]')
    page.locator("#bp-options-open").click()
    options = page.get_by_role("dialog", name="Editor options")
    before = editor.evaluate("e => parseFloat(getComputedStyle(e).fontSize)")
    options.get_by_label("Large").check()
    options.get_by_label("Close brackets and quotes as I type").uncheck()
    fits(page)
    shot(page, f"{name}-options")
    options.get_by_role("button", name="Close", exact=True).click()
    page.reload(wait_until="networkidle")
    assert editor.evaluate("e => parseFloat(getComputedStyle(e).fontSize)") > before
    editor.fill("")
    editor.focus()
    page.keyboard.type("f(")
    expect(editor).to_have_value("f(")
    assert not errors, errors
    context.close()


def check_typing(browser: Browser, size: dict, name: str) -> None:
    """Suggestions, marked mistakes and breakpoints, all in the editor."""
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(page, "play")
    editor = page.locator("#bp-input")
    offers = page.locator("#bp-suggest li")
    editor.fill("")
    editor.focus()

    # Tab takes the word. Enter still starts a new line, until an arrow key has picked one.
    page.keyboard.type("pri")
    expect(offers.first).to_contain_text("print")
    assert page.evaluate("(() => { const s = document.getElementById('bp-suggest').getBoundingClientRect(), e = document.querySelector('.bp-code-wrap').getBoundingClientRect(); return s.right <= e.right && s.bottom <= e.bottom; })()")
    shot(page, f"{name}-suggest")
    page.keyboard.press("Tab")
    expect(editor).to_have_value("print")
    page.keyboard.type("('a')\ntotal = 1\ntot")
    expect(offers.first).to_contain_text("in your script")
    page.keyboard.press("Enter")
    expect(offers).to_have_count(1)
    expect(page.locator("#bp-suggest")).to_be_hidden()
    expect(editor).to_have_value("print('a')\ntotal = 1\ntot\n")
    page.keyboard.type("tota")
    expect(page.locator("#bp-suggest")).to_be_visible()
    page.keyboard.press("ArrowDown")
    expect(editor).to_have_attribute("aria-activedescendant", "bp-suggest-0")
    page.keyboard.press("Enter")
    expect(editor).to_have_value("print('a')\ntotal = 1\ntot\ntotal")
    # Escape closes the list, and Tab then leaves the editor.
    page.keyboard.press("Enter")
    page.keyboard.type("pr")
    expect(page.locator("#bp-suggest")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#bp-suggest")).to_be_hidden()
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.id") != "bp-input"

    # A line that cannot be read is marked once the player has moved on, and explained. Fixing it clears the mark.
    editor.fill("x = 1\nif x > 0\n    print(x)\ny = 2\nprint(y)")
    wrong = page.locator("#bp-wrong")
    expect(wrong).to_have_text(re.compile(r"^Line 2: This line needs a : at the end\."))
    expect(page.locator("#bp-mistake")).to_have_text("if x > 0")
    assert page.evaluate("Math.abs(document.getElementById('bp-mistake').getBoundingClientRect().top - document.getElementById('bp-mistake-at').getBoundingClientRect().top) < 4")
    fits(page)
    shot(page, f"{name}-mark")
    wrong.get_by_role("button", name="Line 2").click()
    page.keyboard.press("End")
    page.keyboard.type(":")
    expect(wrong).to_be_empty()
    expect(page.locator("#bp-mistake")).to_be_hidden()

    # Breakpoints: click a line number, or press F9. They move with their lines, and Step stops at them.
    editor.fill("total = 0\n\nfor n in [1, 2]:\n    total = total + n\nprint(total)\n")
    page.locator("#bp-gutter").evaluate(
        """g => { const s = getComputedStyle(g), b = g.getBoundingClientRect();
          g.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: b.left + 10, clientY: b.top + parseFloat(s.paddingTop) + 3.5 * parseFloat(s.lineHeight) })); }"""
    )
    expect(page.locator("#bp-status")).to_have_text("Breakpoint on line 4. Press Step to stop there.")
    editor.press("Control+Home")
    page.keyboard.type("# add up\n")
    assert saved(page)["breaks"]["play:python"] == [5]
    page.locator("#bp-step").click()
    expect(page.locator(".bp-step-where")).to_have_text("Line 5 runs next.")
    page.get_by_role("button", name="Next breakpoint").click()
    expect(page.locator(".bp-step-where")).to_have_text("Line 5 runs next.")
    expect(page.locator("#bp-status")).to_have_text(re.compile(r"^Step [2-9] of"))
    page.get_by_role("button", name="Next step").click()
    expect(page.locator("#bp-line-note")).to_have_text("total = 3")
    fits(page)
    shot(page, f"{name}-breakpoint")
    # Each language keeps its own, and they are still there after a reload.
    page.locator('[data-lang="bash"]').click()
    expect(page.locator(".bp-break")).to_have_count(0)
    # Bash names the line where it gave up. The mark, the words and the link all go to the line to fix.
    editor.fill('name=web\necho "hi ${name"\necho "bye ${name}"\necho done\n')
    expect(wrong).to_have_text("Line 2: The ${ is never closed. Put a } at the end of it, as in ${name}.")
    expect(page.locator("#bp-mistake")).to_have_text('echo "hi ${name"')
    page.locator("#bp-run").click()
    expect(page.locator("#bp-console")).to_contain_text("main.sh: line 3: unexpected EOF while looking for matching")
    expect(page.locator("#bp-console")).to_contain_text("on line 2 is never closed")
    page.get_by_role("button", name="Go to line 2").click()
    assert page.evaluate("(e => e.value.slice(0, e.selectionStart).split('\\n').length)(document.getElementById('bp-input'))") == 2
    page.locator('[data-lang="python"]').click()
    expect(page.locator(".bp-break")).to_have_count(1)
    page.reload(wait_until="networkidle")
    expect(page.locator(".bp-break")).to_have_count(1)
    editor.evaluate("e => e.setSelectionRange(10, 10)")
    editor.press("F9")
    expect(page.locator(".bp-break")).to_have_count(2)

    # Both helpers can be turned off, and stay off.
    page.locator("#bp-options-open").click()
    options = page.get_by_role("dialog", name="Editor options")
    options.get_by_label("Suggest words as I type").uncheck()
    options.get_by_label("Mark mistakes as I type").uncheck()
    options.get_by_role("button", name="Close", exact=True).click()
    page.reload(wait_until="networkidle")
    editor.fill("if x\n    y = 1\nz = 2\n")
    editor.press("Control+End")
    page.keyboard.type("pri")
    page.wait_for_timeout(1500)
    expect(page.locator("#bp-suggest")).to_be_hidden()
    expect(wrong).to_be_empty()
    page.keyboard.press("Control+Space")
    expect(offers.first).to_contain_text("print")
    assert not errors, errors
    context.close()


def check_review(browser: Browser, size: dict, name: str) -> None:
    """Old levels come back one after another, from their original code, and the search looks in every track."""
    context = browser.new_context(viewport=size, reduced_motion="reduce")
    context.add_init_script(
        """if (!localStorage.getItem('breakpoint:v1')) { const ago = (days) => Date.now() - days * 864e5;
          localStorage.setItem('breakpoint:v1', JSON.stringify({ solved: { 'py-01': { assisted: false, at: ago(50), lang: 'python' }, 'sh-01': { assisted: false, at: ago(30), lang: 'bash' }, 'py-55': { assisted: true, at: ago(2), lang: 'python' }, 'py-56': { assisted: true, at: ago(0), lang: 'python' } }, code: { 'py-01': '# mine' }, assisted: { 'py-55': true } })); }"""
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(page, "wu-01")
    review = page.locator("#bp-review")
    title = page.locator(".bp-brief-title")
    expect(review).to_have_text("Review 3 levels")
    review.click()
    # Solved with help comes first, then the oldest.
    first = level("python", "py-55")
    expect(title).to_have_text(first["title"])
    expect(page.locator(".bp-again")).to_contain_text("Review, 1 of 3.")
    expect(page.locator("#bp-input")).to_have_value(first["starter"])
    expect(review).to_be_hidden()
    fits(page)
    shot(page, f"{name}-review")
    page.locator("#bp-input").fill(first["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win")).to_contain_text("Review: 1 of 3 done.")
    page.locator(".bp-win").get_by_role("button", name=re.compile("^Next: ")).click()
    expect(page.locator(".bp-again")).to_contain_text("Review, 2 of 3.")
    # It can be left, and picked up later. Skipping a level brings its code back.
    page.reload(wait_until="networkidle")
    open_level(page, "wu-02")
    expect(review).to_have_text("Carry on reviewing (2 of 3)")
    review.click()
    expect(title).to_have_text(level("python", "py-01")["title"])
    page.get_by_role("button", name="Skip").click()
    expect(title).to_have_text(level("bash", "sh-01")["title"])
    assert saved(page)["code"]["py-01"] == "# mine"
    page.locator("#bp-input").fill(level("bash", "sh-01")["solution"])
    page.locator("#bp-check").click()
    expect(page.locator(".bp-win")).to_contain_text("Review finished: 2 solved again without help, 1 skipped.")
    after = saved(page)
    assert after["review"] is None and after["solved"]["sh-01"]["again"] == 1 and after["solved"]["py-55"]["assisted"] is False
    page.get_by_role("button", name=f"Back to {level('warmups', 'wu-01')['title']}").click()
    expect(title).to_have_text(level("warmups", "wu-01")["title"])

    # The search also finds levels in the other tracks, by title or concept.
    if page.locator("#bp-map-toggle").get_attribute("aria-expanded") == "false":
        page.locator("#bp-map-toggle").click()
    page.locator("#bp-find").fill("regex")
    found = page.locator("#bp-elsewhere-list a")
    expect(found).to_have_count(8)
    expect(page.locator("#bp-elsewhere-more")).to_contain_text("more. Add a word")
    page.locator("#bp-find").fill(level("bash", "sh-01")["title"])
    expect(found.first).to_contain_text("Bash")
    fits(page)
    shot(page, f"{name}-search-all")
    page.locator("#bp-find").fill(level("hunts", "bh-01")["title"])
    expect(found).to_have_count(1)
    found.click()
    expect(title).to_have_text(level("hunts", "bh-01")["title"])
    assert not errors, errors
    context.close()


def check_moving(browser: Browser) -> None:
    """Moving about while something is still loading or running never lands on the wrong level."""
    context = browser.new_context(viewport=SIZES["desktop"], reduced_motion="reduce")
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(page, "py-01")
    title = page.locator(".bp-brief-title")
    tracks = {name: page.locator(f'.bp-track[data-track="{name}"]') for name in ["python", "bash", "powershell", "hunts"]}

    # The first choice arrives last: the latest choice is the one that opens.
    held = []
    page.route("**/levels/bash.json*", lambda route: held.append(route))
    tracks["bash"].click()
    expect(page.locator("#bp-loading")).to_contain_text("Loading Bash")
    tracks["powershell"].click()
    expect(title).to_have_text(level("powershell", "ps-01")["title"])
    held[0].continue_()
    page.wait_for_timeout(400)
    expect(title).to_have_text(level("powershell", "ps-01")["title"])
    expect(tracks["powershell"]).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#map-powershell")).to_have_count(1)
    expect(page.locator("#bp-file")).to_have_text("main.ps1")

    # A track that cannot be loaded says so, and can be tried again.
    page.route("**/levels/hunts.json*", lambda route: route.abort())
    tracks["hunts"].click()
    expect(page.locator("#bp-loading")).to_contain_text("Bug hunts could not be loaded.")
    page.unroute("**/levels/hunts.json*")
    page.get_by_role("button", name="Try again").click()
    expect(title).to_have_text(level("hunts", "bh-01")["title"])

    # A check that is still running when the player leaves does not count for the next level.
    open_level(page, "py-01")
    page.locator("#bp-input").fill(level("python", "py-01")["solution"])
    page.evaluate("document.getElementById('bp-check').click(); document.querySelector('[data-level=\"wu-02\"]').click()")
    expect(title).to_have_text(level("warmups", "wu-02")["title"])
    page.wait_for_timeout(500)
    assert "wu-02" not in saved(page)["solved"]
    expect(page.locator(".bp-win")).to_have_count(0)

    # Run turns into Stop while a script is stuck.
    open_level(page, "play")
    run = page.locator("#bp-run")
    page.locator("#bp-input").fill("import re\nre.match('(a+)+$', 'a' * 60 + 'b')\nprint('never')")
    run.click()
    expect(run).to_have_text("Stop")
    run.click()
    expect(page.locator("#bp-status")).to_have_text("Stopped")
    expect(run).to_have_text("Run")
    page.locator("#bp-input").fill("print('again')")
    run.click()
    expect(page.locator("#bp-console .bp-out")).to_have_text("again")

    # A long script scrolls, and its line numbers and colours go with it.
    editor = page.locator("#bp-input")
    editor.fill("\n".join(f"line_{n} = {n}" for n in range(1, 81)))
    editor.press("Control+End")
    page.wait_for_function("document.getElementById('bp-input').scrollTop > 200")
    drift = page.evaluate(
        """() => { const i = document.getElementById('bp-input'), top = (e) => e.getBoundingClientRect().top;
          return Math.abs(top(document.getElementById('bp-highlight')) - top(document.getElementById('bp-lines')));
        }"""
    )
    assert drift < 1.5, drift
    assert not errors, errors
    context.close()


def check_two_tabs(browser: Browser) -> None:
    """Two tabs share one save: neither may undo the other's, and what one does shows in the other."""
    context = browser.new_context(viewport=SIZES["desktop"], reduced_motion="reduce")
    old, new = context.new_page(), context.new_page()
    errors: list[str] = []
    for page in (old, new):
        page.on("pageerror", lambda error: errors.append(str(error)))
    open_level(old, "py-01")
    open_level(new, "py-01")
    solution = level("python", "py-01")["solution"]

    # Solved in one tab: the other shows it, with the code, and typing there does not take it away.
    new.locator("#bp-input").fill(solution)
    new.locator("#bp-check").click()
    expect(new.locator(".bp-win-title")).to_have_text("Level complete.")
    expect(old.locator('[data-progress="python"]')).to_have_text(re.compile(r"^1 of"))
    expect(old.locator("#bp-input")).to_have_value(solution)
    expect(old.locator(".bp-debrief")).to_be_visible()
    expect(tab(old, "Solution")).to_be_visible()
    old.locator("#bp-input").press("Control+End")
    old.locator("#bp-input").type("# mine")
    assert list(saved(old)["solved"]) == ["py-01"]
    expect(new.locator("#bp-input")).to_have_value(re.compile(r"# mine$"))
    expect(new.locator(".bp-win-title")).to_be_visible()  # its results are left alone

    # A solve in each, on different tracks: both are saved, and each tab stays where it was.
    open_level(old, "wu-01")
    old.get_by_label("What does it print?").fill(level("warmups", "wu-01")["cases"][0]["expect"])
    old.locator("#bp-check").click()
    expect(old.locator(".bp-win-title")).to_be_visible()
    open_level(new, "sh-01")
    new.locator("#bp-input").fill(level("bash", "sh-01")["solution"])
    new.locator("#bp-check").click()
    expect(new.locator(".bp-win-title")).to_be_visible()
    state = saved(new)
    assert sorted(state["solved"]) == ["py-01", "sh-01", "wu-01"] and list(state["days"].values()) == [3], state
    expect(old.locator(".bp-brief-title")).to_have_text(level("warmups", "wu-01")["title"])
    expect(old.locator('[data-progress="bash"]')).to_have_text(re.compile(r"^1 of"))

    # The playground's files are not emptied by a tab that only looked at them.
    open_level(old, "play")
    open_level(new, "play")
    for page in (old, new):
        tab(page, "Files and input").click()
    new.get_by_label("Arguments, one per line").fill("kept")
    expect(old.get_by_label("Arguments, one per line")).to_have_value("kept")
    old.locator("#bp-input").fill("print(1)")
    assert saved(old)["play"]["args"] == "kept"
    assert not errors, errors
    context.close()


JOURNEYS = {
    "practice": lambda b: [check_bug_hunt(b, s, n) for n, s in SIZES.items()] + [check_learning(b, s, n) for n, s in SIZES.items()],
    "stepping": lambda b: [check_stepping(b, s, n) for n, s in SIZES.items()],
    "warmups": lambda b: [check_warmups(b, s, n) for n, s in SIZES.items()] + [check_playground_and_progress(b, s, n) for n, s in SIZES.items()],
    "guidance": lambda b: [check_layout_and_guidance(b, s, n) for n, s in {**SIZES, "laptop": {"width": 1366, "height": 768}}.items()] + [check_search_notes_and_backup(b)],
    "typing": lambda b: [check_typing(b, s, n) for n, s in SIZES.items()],
    "review": lambda b: [check_review(b, s, n) for n, s in SIZES.items()],
    "moving": lambda b: [check_moving(b)],
    "tabs": lambda b: [check_two_tabs(b)],
}


def main() -> None:
    """Runs every journey, or only those named on the command line."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for journey in sys.argv[1:] or JOURNEYS:
            JOURNEYS[journey](browser)
        browser.close()
    print("Breakpoint journeys passed")


if __name__ == "__main__":
    main()
