"""Browser journeys for Packets (/packets/): the three views, with every packet
already checked in tests/packets/run.mjs. Run one part with: python packets.py read
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("PACKETS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 768}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, path: str = "/packets/", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, has_touch=size is PHONE, permissions=["clipboard-read", "clipboard-write"], **kept)
    page = context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE}{path}", wait_until="load")
    expect(page.locator("body.pk-ready")).to_be_attached()
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    page.context.close()


def part(page: Page, name: str):
    return page.locator(f'.pk-view:visible [data-part="{name}"]')


def boxes(page: Page) -> list:
    return page.locator('[data-part="packet"] .pk-box > p:first-child > strong').all_text_contents()


def on_the_line(page: Page) -> bool:
    """The square is in the middle of the cell that this stop is about."""
    return page.evaluate("""() => { const d = document.querySelector('.pk-dot').getBoundingClientRect(), c = document.querySelector('.pk-cell[aria-current]').getBoundingClientRect(); const x = d.left + d.width / 2, y = d.top + d.height / 2; return x > c.left && x < c.right && Math.abs(y - (c.top + c.height / 2)) < 2; }""")


def check_follow(browser: Browser) -> None:
    """One message, wrapped, carried and opened, with the real bytes at each stop."""
    page = open_page(browser, reduced_motion="reduce")
    expect(part(page, "count")).to_have_text("1 of 11")
    expect(part(page, "back")).to_be_disabled()
    assert boxes(page) == ["HTTP"] and on_the_line(page)
    for wanted in (["TCP", "HTTP"], ["IPv4", "TCP", "HTTP"], ["Ethernet", "IPv4", "TCP", "HTTP"]):
        part(page, "next").click()
        assert boxes(page) == wanted and on_the_line(page), (boxes(page), wanted)
    expect(part(page, "total")).to_have_text("120 bytes in all, and 62 of them are the message.")
    # A router changes the hardware addresses, the source address and the TTL.
    page.get_by_role("button", name=re.compile("^Router, IP:")).click()
    expect(part(page, "title")).to_have_text("The router changes the envelope")
    assert page.locator('[data-part="packet"] .is-new').all_text_contents() == ["00:00:5e:00:53:a1", "00:00:5e:00:53:a2", "203.0.113.9", "63"]
    assert page.locator('[data-part="sees"] .is-here th').text_content() == "Your own network"
    # Arrow keys carry on from there, and the message is whole at the end.
    page.keyboard.press("ArrowRight")
    expect(page.locator(".pk-cell[aria-current]")).to_be_focused()
    page.keyboard.press("End")
    expect(part(page, "title")).to_have_text("The message arrives")
    expect(part(page, "next")).to_be_disabled()
    assert boxes(page) == ["HTTP"] and on_the_line(page)
    assert part(page, "sees").locator("td:last-child").all_text_contents() == ["Readable"] * 3

    # HTTPS seals the message, and a VPN seals the packet and moves who can tell.
    page.get_by_role("button", name="HTTPS", exact=True).click()
    expect(page).to_have_url(re.compile("#follow-https$"))
    assert part(page, "sees").locator("td:last-child").all_text_contents() == ["Sealed", "Sealed", "Readable"]
    page.get_by_role("button", name="A VPN", exact=True).click()
    expect(page).to_have_url(re.compile("#follow-https-vpn$"))
    expect(part(page, "count")).to_have_text("21 of 21")
    assert part(page, "sees").locator("td:nth-child(3) b").all_text_contents() == ["The VPN server", "The VPN server", "The web site", "The web site", "The web site"]
    page.get_by_role("button", name=re.compile("^Internet, Outer IP:")).click()
    assert boxes(page) == ["Ethernet", "IPv4", "UDP", "WireGuard", "Sealed"] and on_the_line(page)
    page.get_by_role("button", name="HTTPS", exact=True).click()
    expect(part(page, "title")).to_have_text("More routers hand it along")
    assert part(page, "sees").locator("td:last-child").all_text_contents() == ["Sealed", "Sealed", "Readable", "Readable", "Readable"]

    # The packet at this stop can be opened and read.
    page.get_by_role("button", name="Read every byte of it").click()
    expect(page.locator('[data-view="read"]')).to_be_visible()
    assert page.locator('[data-part="layers"] b').all_text_contents() == ["Ethernet", "IPv4", "UDP", "WireGuard", "Sealed"]
    page.go_back()
    expect(page.locator('[data-view="follow"]')).to_be_visible()
    finish(page, "follow")

    # Playing moves it along by itself, and stops when asked.
    page = open_page(browser)
    page.clock.install()
    part(page, "play").click()
    page.clock.run_for(9500)
    expect(part(page, "count")).to_have_text("3 of 11")
    part(page, "play").click()
    page.clock.run_for(20000)
    expect(part(page, "count")).to_have_text("3 of 11")
    expect(part(page, "play")).to_have_text("Play")
    finish(page, "play")


def check_read(browser: Browser) -> None:
    """Every field lights its own bytes, and every byte finds its field."""
    page = open_page(browser, "/packets/#read")
    lit = lambda: page.locator('[data-part="hex"] .is-lit').all_text_contents()
    detail = part(page, "detail")
    expect(detail.locator("h3")).to_contain_text("SYN flag")
    assert lit() == ["02"]
    assert page.locator(".pk-eight .is-own").all_text_contents() == ["1"]
    page.get_by_role("button", name="Copy tcpdump: tcp[13] & 0x02 != 0").click()
    assert page.evaluate("navigator.clipboard.readText()") == "tcp[13] & 0x02 != 0"
    page.get_by_role("button", name="Destination port: 443").click()
    assert lit() == ["01", "bb"]
    expect(detail).to_contain_text("443 is HTTPS")
    page.keyboard.press("ArrowRight")
    expect(page.get_by_role("button", name=re.compile("^Sequence number"))).to_be_focused()
    # Pointing shows a field, and leaving goes back to the picked one.
    page.get_by_role("button", name="Window: 64240").hover()
    expect(detail.locator("h3")).to_contain_text("Window")
    page.locator(".pk-layer h3").hover()
    expect(detail.locator("h3")).to_contain_text("Sequence number")
    # A byte in another layer opens that layer.
    page.locator('[data-part="hex"] i').nth(22).click()
    expect(part(page, "name")).to_have_text("IPv4")
    expect(detail.locator("h3")).to_contain_text("Time to live (TTL)")
    # The words stay on the screen while the fields are picked.
    box = page.locator(".pk-below").bounding_box()
    assert box["y"] + box["height"] <= DESKTOP["height"] + 1 or page.evaluate("getComputedStyle(document.querySelector('.pk-below')).position") == "sticky"

    # At the top of the page those words leave the first fields in sight, however short the window.
    for width, height in ((697, 619), (390, 844), (1366, 768), (1100, 720)):
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("scrollTo(0, 0)")
        above, below = part(page, "fields").bounding_box(), (detail if width < 1024 else page.locator(".pk-below")).bounding_box()
        assert below["y"] >= above["y"] + 120, (width, height, above, below)
    page.set_viewport_size(DESKTOP)

    # Every example opens on the part it is there to show.
    for value, layer in (("hello", "TLS"), ("dns", "DNS"), ("arp", "ARP"), ("vpn", "WireGuard"), ("vxlan", "VXLAN"), ("vlan", "VLAN tag"), ("ipv6", "IPv6")):
        part(page, "which").select_option(value)
        expect(part(page, "name")).to_have_text(layer)
        expect(page).to_have_url(re.compile(f"#read-{value}-"))
    finish(page, "examples")

    # A pasted packet is read here, stays out of the address, and says what is wrong.
    page = open_page(browser, "/packets/#read-own")
    part(page, "bytes").fill("4500 003c 1c46 4000 4006 b1e6 ac10 0a63 ac10 0a0c")
    expect(part(page, "name")).to_have_text("IPv4")
    page.get_by_role("button", name=re.compile("^Header checksum")).click()
    expect(detail_of(page)).to_contain_text("It adds up")
    page.wait_for_timeout(400)
    assert page.url.endswith("#read-own")
    part(page, "bytes").fill("this is not a packet")
    expect(part(page, "note")).to_contain_text("is not a hex digit")
    expect(part(page, "reading")).to_have_class(re.compile("is-stuck"))
    part(page, "bytes").fill("4500 003c 1c46 4000 4006 b1e7 ac10 0a63 ac10 0a0c")
    page.get_by_role("button", name=re.compile("^Header checksum")).click()
    expect(detail_of(page)).to_contain_text("It does not add up")
    finish(page, "pasting")


def detail_of(page: Page):
    return part(page, "detail")


def check_fit(browser: Browser) -> None:
    """What is left for data, with the packets drawn to scale."""
    page = open_page(browser, "/packets/#fit")
    value = lambda name: page.locator(".pk-answer", has=page.locator(".pk-name", has_text=re.compile(f"^{re.escape(name)}$"))).locator(".pk-value")
    expect(value("Data in each packet")).to_contain_text("1460")
    expect(value("Biggest ping, on Windows")).to_contain_text("ping -f -l 1472 example.com")
    page.get_by_role("button", name="WireGuard").click()
    expect(value("MTU for the tunnel")).to_contain_text("1440")
    page.get_by_role("button", name="IPv6").click()
    expect(value("MTU for the tunnel")).to_contain_text("1420")
    expect(value("Biggest ping, on Windows")).to_have_count(0)
    expect(page).to_have_url(re.compile("#fit=1500,6,wireguard,4000$"))
    # The bars are to scale: the data takes its share of the first one.
    bar = page.locator(".pk-bar p").first.bounding_box()["width"]
    room = page.locator(".pk-bar .is-room").first.bounding_box()["width"]
    assert abs(room / bar - 1360 / 1500) < 0.02, (room, bar)
    step = page.locator(".pk-how button").nth(1)
    step.click()
    page.mouse.move(0, 0)
    page.wait_for_timeout(300)
    assert page.locator(".pk-bar .is-room").first.evaluate("(e) => getComputedStyle(e).opacity") == "0.2"
    page.get_by_role("button", name="A photo, 1 MB").click()
    expect(part(page, "key")).to_contain_text("736 packets.")
    expect(page.locator(".pk-more")).to_have_text("and 730 more, the last with 400")
    page.locator("#pk-mtu").fill("900")
    expect(part(page, "note")).to_contain_text("IPv6 needs every link to carry at least 1,280 bytes")
    page.locator("#pk-mtu").fill("1280")
    expect(page.locator(".pk-how .is-watch")).to_contain_text("It will not work.")
    page.locator("#pk-size").fill("2 MB")
    expect(part(page, "key")).to_contain_text("to deliver 2,000,000")
    expect(page).to_have_url(re.compile("#fit=1280,6,wireguard,2000000$"))
    page.reload()
    expect(page.locator("#pk-size")).to_have_value("2,000,000")
    finish(page, "fit")


def check_sizes(browser: Browser) -> None:
    """Nothing sticks out or is too small to press, from the narrowest phone to a desktop."""
    page = open_page(browser, "/packets/", PHONE)
    faults = """() => { const out = [], desk = document.querySelector('.pk').getBoundingClientRect(); for (const e of document.querySelectorAll('.pk *')) { if (!e.offsetParent || e.closest('.visually-hidden, thead')) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > desk.right + 1 || r.left < desk.left - 1)) out.push(['outside', e.className || e.tagName]); if (e.matches('button, select, input, a') && (r.width < 24 || r.height < 24)) out.push(['small', e.getAttribute('aria-label') || e.textContent, r.width, r.height]); if (e.matches('button') && e.scrollWidth > e.clientWidth + 1) out.push(['spills', e.textContent]); } return [document.documentElement.scrollWidth - innerWidth, out.slice(0, 5)]; }"""
    for view in ("follow-https-vpn", "read-syn", "read-hello", "read-vxlan", "fit=1500,4,wireguard,1000000"):
        for width in (320, 390, 520, 700, 768, 820, 890, 1023, 1024, 1087, 1088, 1184, 1366):
            page.set_viewport_size({"width": width, "height": 844})
            page.evaluate("(hash) => { location.hash = hash; }", view)
            page.wait_for_timeout(50)
            over, found = page.evaluate(faults)
            assert over <= 0 and not found, (view, width, over, found)
    # On a phone the words about a field stay in sight under the fields.
    page.set_viewport_size(PHONE)
    page.evaluate("() => { location.hash = 'read-syn'; }")
    page.locator('[data-part="fields"]').evaluate("(e) => e.scrollIntoView({ behavior: 'instant' })")
    box = part(page, "detail").bounding_box()
    assert box["y"] < PHONE["height"] and box["y"] + box["height"] <= PHONE["height"] + 1, box
    finish(page, "sizes")

    # Without scripts the page still says what each header is for.
    context = browser.new_context(java_script_enabled=False, viewport=PHONE)
    page = context.new_page()
    page.goto(f"{BASE}/packets/", wait_until="load")
    assert page.locator(".pk-table tbody tr").count() == 11 and page.locator("noscript").count() == 1
    context.close()


CHECKS = {"follow": check_follow, "read": check_read, "fit": check_fit, "sizes": check_sizes}


def main() -> None:
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"Packets: {name} passed", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
