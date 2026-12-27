import os
import re
from playwright.sync_api import sync_playwright, expect


BASE = os.environ.get("THREAT_ACTOR_BASE_URL", "http://127.0.0.1:8765")


def settle(page, path):
    print(f"Checking {path}", flush=True)
    page.goto(f"{BASE}{path}", wait_until="networkidle")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1440, "height": 1000}, color_scheme="dark")
    page = context.new_page()
    console_errors = []
    page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
    page.on("pageerror", lambda error: console_errors.append(str(error)))

    # There is no hub page: the homepage section is the only route into the
    # dossiers, and it renders one card per published profile.
    settle(page, "/")
    section = page.locator("#threat-actors:not([hidden])")
    section.wait_for(timeout=10_000)
    expect(page.get_by_role("heading", name="Threat actors", exact=True)).to_be_visible()
    expect(page.locator("#actor-list a")).to_have_count(21)
    expect(page.locator("#actor-list a", has_text="BAUXITE")).to_have_count(1)
    page.locator("#actor-list a", has_text="BAUXITE").click()
    expect(page).to_have_url(f"{BASE}/threat-actors/bauxite/")

    # Global search loads the threat-actor index alongside the Blue Team index.
    page.get_by_role("button", name="Search").click()
    command_input = page.locator("#command-palette input")
    command_input.fill("BAUXITE")
    # The palette also offers "Search the links for …", which repeats
    # the query, so match the dossier by its label.
    expect(page.get_by_role("option", name=re.compile(r"^BAUXITE"))).to_be_visible()
    command_input.press("Escape")

    # Every dossier opens on its first event, with its names, its techniques and both Navigator layers.
    dossiers = {
        # slug: (name, events, names, enterprise techniques, ICS techniques)
        "akira": ("Akira", 5, 6, 13, 0),
        "apt28": ("APT28", 9, 7, 11, 0),
        "apt29": ("APT29", 9, 7, 12, 0),
        "apt41": ("APT41", 8, 4, 12, 0),
        "apt42": ("APT42", 8, 7, 11, 0),
        "bauxite": ("BAUXITE", 5, 3, 7, 8),
        "cyberav3ngers": ("CyberAv3ngers", 7, 8, 8, 17),
        "flax-typhoon": ("Flax Typhoon", 5, 4, 11, 0),
        "graphite": ("GRAPHITE", 5, 5, 10, 1),
        "kamacite": ("KAMACITE", 7, 2, 10, 4),
        "kimsuky": ("Kimsuky", 9, 6, 12, 0),
        "lazarus": ("Lazarus Group", 8, 8, 12, 0),
        "muddywater": ("MuddyWater", 8, 7, 11, 0),
        "mustang-panda": ("Mustang Panda", 8, 7, 11, 0),
        "qilin": ("Qilin", 7, 6, 14, 0),
        "salt-typhoon": ("Salt Typhoon", 6, 6, 11, 0),
        "sandworm-team": ("Sandworm Team", 10, 8, 11, 11),
        "scattered-spider": ("Scattered Spider", 8, 6, 12, 0),
        "the-gentlemen": ("The Gentlemen", 6, 6, 14, 0),
        "turla": ("Turla", 9, 7, 11, 0),
        "volt-typhoon": ("Volt Typhoon", 6, 7, 10, 2),
    }
    for slug, (name, events, names, enterprise, ics) in dossiers.items():
        settle(page, f"/threat-actors/{slug}/")
        expect(page.locator("h1")).to_have_text(name)
        expect(page.locator(".event")).to_have_count(events)
        expect(page.locator(".event:visible")).to_have_count(1)
        expect(page.locator(".axis a")).to_have_count(events)
        expect(page.locator(".name")).to_have_count(names)
        expect(page.locator("#techniques-enterprise .technique")).to_have_count(enterprise)
        expect(page.locator("#techniques-ics .technique")).to_have_count(ics)
        for group in ("enterprise", "ics") if ics else ("enterprise",):
            page.locator(f"#techniques-{group} summary").click()
            expect(page.locator(f"#techniques-{group}").get_by_role("link", name="Download Navigator layer")).to_have_attribute("href", f"/threat-actors/data/{slug}-{group}-navigator.json")
        expect(page.get_by_role("link", name="Download actor JSON")).to_have_attribute("href", f"/threat-actors/data/{slug}.json")
        expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", f"https://paracausaltelemetry.com/threat-actors/{slug}/")

    # A dossier with a timeline: one event at a time, from the buttons, the dots, a link elsewhere on the page, or the address.
    settle(page, "/threat-actors/sandworm-team/")
    expect(page.locator("h1", has_text="Sandworm Team")).to_be_visible()
    shown = page.locator(".event:visible")
    expect(page.locator(".event")).to_have_count(10)
    expect(shown).to_have_count(1)
    expect(shown).to_have_id("ukraine-power-2015")
    expect(page.get_by_role("button", name="Back", exact=True)).to_be_disabled()
    page.get_by_role("button", name="Next", exact=True).click()
    expect(shown).to_have_id("ukraine-power-2016")
    expect(page).to_have_url(f"{BASE}/threat-actors/sandworm-team/#ukraine-power-2016")
    expect(page.locator(".steps [role=status]")).to_have_text("2 of 10")
    last = page.locator(".axis a").last
    last.focus()
    page.keyboard.press("Enter")
    expect(shown).to_have_id("fake-jobs-2026")
    expect(last).to_have_attribute("aria-current", "true")
    expect(page.locator(".axis a[aria-current]")).to_have_count(1)
    expect(page.get_by_role("button", name="Next", exact=True)).to_be_disabled()
    page.locator("#tool-notpetya .seen a").click()
    expect(shown).to_have_id("notpetya-2017")
    expect(shown.locator("h3")).to_be_in_viewport()
    expect(page.locator(".technique:visible")).to_have_count(0)
    page.locator("#techniques-ics summary").click()
    expect(page.locator(".technique:visible")).to_have_count(11)
    expect(page.locator("#techniques-ics").get_by_role("link", name="Download Navigator layer")).to_be_visible()
    # An address with an event in it opens there, and a reload keeps the reader's place.
    linked = context.new_page()
    settle(linked, "/threat-actors/sandworm-team/#industroyer2-2022")
    expect(linked.locator(".event:visible")).to_have_id("industroyer2-2022")
    expect(linked.locator(".event:visible h3")).to_be_in_viewport()
    linked.locator("#names").evaluate("(node) => node.scrollIntoView({ behavior: 'instant' })")
    linked.reload(wait_until="networkidle")
    expect(linked.locator(".event:visible")).to_have_id("industroyer2-2022")
    expect(linked.locator("#names-title")).to_be_in_viewport()
    linked.close()

    # BAUXITE only overlaps with CyberAv3ngers, and its old indicators can't be clicked or copied as live addresses.
    settle(page, "/threat-actors/bauxite/")
    expect(page.locator(".dossier-aka")).to_contain_text("Overlaps with CyberAv3ngers")
    expect(page.locator(".indicator")).to_have_count(6)
    expect(page.get_by_text("159[.]100[.]6[.]69", exact=True)).to_be_visible()
    expect(page.get_by_text("159.100.6.69", exact=True)).to_have_count(0)
    page.locator(".dossier-aka").get_by_role("link", name="CyberAv3ngers").click()
    expect(page).to_have_url(f"{BASE}/threat-actors/cyberav3ngers/")

    # Theme and keyboard-visible controls remain wired through the shared shell.
    page.locator("#theme-toggle").click()
    expect(page.locator("body")).to_have_class(re.compile(r"light-mode"))
    page.locator(".actor-dossier-nav a").first.focus()
    expect(page.locator(".actor-dossier-nav a").first).to_be_focused()

    # Nothing runs off the side of a phone.
    mobile = context.new_page()
    mobile.set_viewport_size({"width": 390, "height": 844})
    for slug in dossiers:
        settle(mobile, f"/threat-actors/{slug}/")
        assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"{slug} overflows the mobile viewport"
    mobile.close()

    # Without JavaScript every event is on the page, and the dots still lead to them.
    plain = browser.new_context(viewport={"width": 390, "height": 844}, java_script_enabled=False)
    plain_page = plain.new_page()
    settle(plain_page, "/threat-actors/sandworm-team/")
    expect(plain_page.locator(".event:visible")).to_have_count(10)
    plain.close()

    assert not console_errors, f"console errors: {console_errors}"
    context.close()

    reduced = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    reduced_page = reduced.new_page()
    settle(reduced_page, "/threat-actors/bauxite/")
    expect(reduced_page.locator(".event:visible")).to_have_count(1)
    reduced.close()
    browser.close()

print("Threat actor browser QA passed")
