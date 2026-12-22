"""Breakpoint journeys: test input, practise again, level search, notes and backup."""

from __future__ import annotations

import json
import os
from pathlib import Path

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE_URL = os.environ.get("BREAKPOINT_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
SHOTS = os.environ.get("BREAKPOINT_SHOTS")
ROOT = Path(__file__).resolve().parents[2]


def level(track: str, level_id: str) -> dict:
    data = json.loads((ROOT / "breakpoint" / "levels" / f"{track}.json").read_text(encoding="utf-8"))
    return next(item for item in data["levels"] if item["id"] == level_id)


def shot(page: Page, name: str) -> None:
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / f"{name}.png"))


def open_level(page: Page, level_id: str) -> None:
    page.goto(f"{BASE_URL}/breakpoint/#{level_id}", wait_until="networkidle")
    expect(page.locator(".bp-brief-title")).to_be_visible()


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
    page.goto(f"{BASE_URL}/breakpoint/#sh-01", wait_until="networkidle")
    expect(page.locator("#bp-file")).to_have_text("main.sh")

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


def check_search_notes_and_backup(browser: Browser) -> None:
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
    with page.expect_download() as saved:
        page.locator("#bp-save").click()
    backup = Path(saved.value.path()).read_bytes()

    page.locator('.bp-track[data-track="python"]').click()
    page.locator("#bp-find").fill("regex")
    assert 1 < page.locator("#map-python .bp-level:visible").count() < 54
    fits(page)
    shot(page, "wide-search")
    page.locator("#bp-find").fill("")
    page.locator("#bp-show").select_option("revisit")
    expect(page.locator("#bp-find-none")).to_contain_text("Nothing to revisit")
    page.locator("#bp-show").select_option("all")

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
    expect(page.locator('[data-progress="cases"]')).to_contain_text("1 of 18")
    page.locator("#bp-load-file").set_input_files({"name": "p.json", "mimeType": "application/json", "buffer": b"{}"})
    expect(page.locator("#bp-backup-status")).to_contain_text("not a Breakpoint progress file")
    context.close()


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        check_bug_hunt(browser, {"width": 1440, "height": 1000}, "desktop")
        check_bug_hunt(browser, {"width": 390, "height": 844}, "phone")
        check_stepping(browser, {"width": 1440, "height": 1000}, "desktop")
        check_learning(browser, {"width": 1440, "height": 1000}, "desktop")
        check_stepping(browser, {"width": 390, "height": 844}, "phone")
        check_learning(browser, {"width": 390, "height": 844}, "phone")
        check_search_notes_and_backup(browser)
        browser.close()
    print("Breakpoint journeys passed")


if __name__ == "__main__":
    main()
