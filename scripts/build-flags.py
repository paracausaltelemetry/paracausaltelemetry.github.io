"""Space desk's flags: small WebP pictures made from the SVGs of flag-icons.

One-off, run by hand:  python scripts/build-flags.py <folder of SVGs>
The folder holds the 4x3 flags of https://github.com/lipis/flag-icons (MIT) that
space-desk/owners.js names, and the project's LICENSE file, which is kept beside
the pictures. Needs Playwright and Pillow.
"""
import io
import re
import shutil
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "space-desk" / "flags"
SIZE = (80, 60)  # four times the size on the page, for sharp screens

source = Path(sys.argv[1])
text = (ROOT / "space-desk" / "owners.js").read_text(encoding="utf-8")
wanted = sorted(set(re.findall(r': "[^"]* ([a-z]{2})"', text)) | set(re.findall(r'"([a-z]{2}|arab)"', text)))
missing = [flag for flag in wanted if not (source / f"{flag}.svg").exists()]
if missing:
    sys.exit(f"No picture for: {', '.join(missing)}")
OUT.mkdir(exist_ok=True)
for old in OUT.glob("*.webp"):
    old.unlink()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_context(viewport={"width": SIZE[0] * 4, "height": SIZE[1] * 4}, java_script_enabled=False).new_page()
    for flag in wanted:
        page.set_content(f"<style>*{{margin:0}}svg{{display:block;width:100vw;height:100vh}}</style>{(source / f'{flag}.svg').read_text(encoding='utf-8')}")
        big = Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert("RGBA")
        small = big.resize(SIZE, Image.LANCZOS)
        small.save(OUT / f"{flag}.webp", lossless=True, quality=100, method=6)
    browser.close()
shutil.copyfile(source / "LICENSE", OUT / "LICENSE.txt")
print(f"{len(wanted)} flags, {sum(file.stat().st_size for file in OUT.glob('*.webp')) // 1024} KB")
