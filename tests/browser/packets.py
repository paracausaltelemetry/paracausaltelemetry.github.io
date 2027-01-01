"""Browser journeys for Packets (/packets/): the figure, the packet reader and the sizes, worked as a
reader would work them. The lengths, the packets and the sums are already checked in
tests/packets/run.mjs. Run one part with: python packets.py figure
"""
import os
import re
import sys

from playwright.sync_api import Browser, Page, expect, sync_playwright

BASE = os.environ.get("PACKETS_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
DESKTOP = {"width": 1366, "height": 900}
PHONE = {"width": 390, "height": 844}


def open_page(browser: Browser, where: str = "", size: dict = DESKTOP, **kept) -> Page:
    context = browser.new_context(viewport=size, reduced_motion="reduce", permissions=["clipboard-read", "clipboard-write"], **kept)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.problems, page.asked = [], []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on("console", lambda message: page.problems.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: page.asked.append(request.url))
    page.goto(f"{BASE}/packets/{where}", wait_until="load")
    expect(page.locator("body.pk-ready")).to_be_attached(timeout=15000)
    return page


def finish(page: Page, what: str) -> None:
    assert not page.problems, (what, page.problems)
    host = BASE.split("/")[2]
    outside = [url for url in page.asked if url.startswith("http") and url.split("/")[2] != host]
    assert not outside, (what, "asked somebody else", outside)
    page.context.close()


def piece(page: Page, name: str, label: str = ""):
    return page.locator(f'.seal-label[aria-label^="{label}"]' if label else "#read-tape").get_by_role("button", name=re.compile(f"^{name}: ")).first


def lit(page: Page) -> str:
    return page.locator(".seal-piece.is-lit > span").inner_text()


def check_figure(browser: Browser) -> None:
    """A page is named by its length, and hidden by filling it up."""
    page = open_page(browser)
    said, crux = page.locator("#said"), page.locator("#crux")
    expect(said).to_contain_text("it is 12,888 bytes long.")
    expect(crux).to_have_text("No other page on the site is.")
    page.fill("#first", "depression")
    expect(page.locator("#found li").first).to_be_visible()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(page.locator("#first")).to_have_value("Depression in adults")
    expect(said).to_contain_text("6,858 bytes")
    page.locator("#next button").first.click()
    expect(crux).to_have_text("Only one page on the site can be where you are now.")
    page.focus("#pad")
    for _ in range(4):
        page.keyboard.press("ArrowRight")
    expect(page.locator("#much")).to_contain_text("the next 128 bytes, which adds 0.8%")
    expect(crux).to_have_text("You could be on any of 22 pages.")
    page.locator("#back button").click()
    expect(crux).to_have_text("So are 115 other pages.")
    # The words in the text put the figure on what they are about, and leave the address alone.
    page.locator("[data-pad='1024']").first.click()
    expect(page.locator("#much")).to_contain_text("1,024")
    page.fill("#first", "zzzz")
    expect(page.locator("#found")).to_contain_text("No page has that in its title.")
    page.keyboard.press("Escape")
    expect(page.locator("#first")).to_have_value("Asthma")
    page.fill("#first", "<img src=x onerror=alert(1)>")
    assert page.locator("main img").count() == 0, "what is typed stays text"
    assert page.url.endswith("/packets/"), page.url
    finish(page, "figure")


def check_read(browser: Browser) -> None:
    """Every byte is there once, and every field says what it is."""
    page = open_page(browser)
    told, said = page.locator(".seal-told"), page.locator("#read-said")
    expect(said).to_have_text("Anybody it passes can read 59 of its 1,514 bytes, and the rest is sealed.")
    expect(told.locator(".seal-big")).to_contain_text("Length 12,914 bytes")
    page.select_option("#read-which", "syn")
    expect(page).to_have_url(re.compile("#read-syn$"))
    expect(told.locator(".seal-big")).to_contain_text("SYN flag")
    assert page.locator(".seal-bits i").count() == 8 and page.locator(".seal-bits i.is-on").count() == 1
    expect(told).to_contain_text("Not set: CWR, ECE, URG, ACK, PSH, RST, FIN.")
    told.get_by_role("button", name=re.compile("tcpdump filter")).click()
    expect(page.locator("#copied")).to_contain_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()") == "tcp[13] & 0x02 != 0"
    # Pressing holds one, pointing shows another, and leaving goes back to the one that is held.
    piece(page, "Destination port").click()
    expect(told).to_contain_text("443")
    page.keyboard.press("ArrowRight")
    assert lit(page) == "Sequence number" and page.evaluate("document.activeElement.matches('.is-lit')")
    piece(page, "Window").hover()
    assert lit(page) == "Window"
    page.locator("#read-said").hover()
    expect(page.locator(".seal-piece.is-lit > span")).to_have_text("Sequence number")
    assert page.locator('.seal-piece[tabindex="0"]').count() == 1, "one stop for the tab key"
    # Every example has all of its bytes, and only sealed ones hide them.
    for value, sealed in (("hello", False), ("vpn", True), ("dns", False), ("arp", False), ("vxlan", False), ("page", True)):
        page.select_option("#read-which", value)
        assert bool(page.locator(".seal-piece.is-sealed").count()) == sealed, value
        assert all(text.strip() for text in page.locator(".seal-piece > b").all_inner_texts()), value
    finish(page, "reading")

    # Links in the text and older addresses open what they name.
    page = open_page(browser)
    page.get_by_role("link", name="a browser's first words to a secure site").click()
    expect(told := page.locator(".seal-told")).to_contain_text("www.example.com")
    page.select_option("#read-which", "ping")
    page.wait_for_timeout(350)
    page.get_by_role("link", name="a browser's first words to a secure site").click()
    expect(told).to_contain_text("www.example.com")
    finish(page, "links in the text")
    for where, which, name in (("#read-vxlan-vxlan", "vxlan", "Network"), ("#read-http-ethernet", "http", "Destination"), ("#follow-https-vpn", "vpn", None), ("#follow", "http", None), ("#read-arp-arp", "arp", None), ("#read-nothing", "own", None)):
        page = open_page(browser, where)
        expect(page.locator("#read-which")).to_have_value(which)
        page.wait_for_timeout(250)
        top = page.evaluate("document.getElementById('read-tool').getBoundingClientRect().top")
        assert 60 <= top < 400, (where, top)
        assert name is None or lit(page) == name, (where, lit(page))
        finish(page, where)


def check_paste(browser: Browser) -> None:
    """A pasted packet is read here, stays out of the address, and says what is wrong."""
    page = open_page(browser, "#read-own")
    said, told = page.locator("#read-said"), page.locator(".seal-told")
    expect(said).to_have_text("Paste one below.")
    page.fill("#read-bytes", "4500 003c 1c46 4000 4006 b1e6 ac10 0a63 ac10 0a0c")
    expect(said).to_contain_text("It is 20 bytes long")
    piece(page, "Header checksum").click()
    expect(told).to_contain_text("It adds up")
    page.fill("#read-bytes", "this is not a packet")
    expect(said).to_contain_text("is not a hex digit")
    expect(page.locator("#read-apart")).to_have_class(re.compile("is-stuck"))
    page.fill("#read-bytes", "4500 003c 1c46 4000 4006 b1e7 ac10 0a63 ac10 0a0c")
    piece(page, "Header checksum").click()
    expect(told).to_contain_text("It does not add up")
    # Another example and back again: what was pasted is still there.
    page.select_option("#read-which", "syn")
    expect(page.locator("#read-own")).to_be_hidden()
    page.select_option("#read-which", "own")
    expect(page.locator("#read-bytes")).to_be_focused()
    expect(said).to_contain_text("It is 20 bytes long")
    page.wait_for_timeout(350)
    assert page.url.endswith("#read-own"), page.url
    finish(page, "pasting")


def check_fit(browser: Browser) -> None:
    """What is left for the message, with the packets drawn to scale."""
    page = open_page(browser, "#fit")
    said = page.locator("#fit-said")
    value = lambda name: page.locator("#fit-sums > div", has=page.locator("dt", has_text=re.compile(f"^{re.escape(name)}$"))).locator("button")
    expect(said).to_have_text("That takes 3 packets, and 120 bytes of labels.")
    expect(value("Most data in a packet (MSS)")).to_have_text("1460")
    page.select_option("#fit-tunnel", "wireguard")
    expect(value("MTU to give the tunnel")).to_have_text("1440")
    page.select_option("#fit-six", "6")
    expect(value("MTU to give the tunnel")).to_have_text("1420")
    expect(value("To test it from Windows")).to_have_count(0)
    expect(page).to_have_url(re.compile("#fit=1500,6,wireguard,4000$"))
    bar, room = (page.locator(where).first.bounding_box()["width"] for where in ("#fit-bars li", "#fit-bars b"))
    assert abs(room / bar - 1360 / 1500) < 0.02, (room, bar)
    page.fill("#fit-size", "2 MB")
    expect(said).to_contain_text("1,471 packets")
    expect(page.locator("#fit-bars .is-more")).to_contain_text("and 1,466 more, the last with 800")
    page.fill("#fit-mtu", "1280")
    expect(said).to_contain_text("will not work")
    page.fill("#fit-mtu", "900")
    expect(said).to_contain_text("1,280")
    expect(page.locator("#fit-drawn")).to_have_class(re.compile("is-stuck"))
    page.fill("#fit-size", "")
    page.fill("#fit-mtu", "1,500")
    expect(page.locator("#fit-drawn")).to_have_class(re.compile("is-stuck"))
    finish(page, "sizes")

    page = open_page(browser, "#fit=1280,6,vxlan,2000000")
    expect(page.locator("#fit-size")).to_have_value("2,000,000")
    expect(page.locator("#fit-tunnel")).to_have_value("vxlan")
    page.get_by_role("link", name="A single byte").click()
    expect(page.locator("#fit-said")).to_have_text("That fits in one packet, with 40 bytes of labels.")
    page.get_by_role("link", name="through WireGuard").click()
    expect(page.locator("#fit-said")).to_have_text("That fits in one packet, with 100 bytes of labels.")
    finish(page, "sizes from the address")


def check_look(browser: Browser) -> None:
    """It fits every width, in both themes, and every control can be pressed with a thumb."""
    for width in (320, 390, 700, 800, 1023, 1024, 1366, 1920):
        scheme = "dark" if width % 4 else "light"
        page = open_page(browser, "", {"width": width, "height": 800}, color_scheme=scheme)
        page.locator("#next button").first.click()
        for which, size in (("hello", "1"), ("vxlan", "4,000"), ("vpn", "1,234,567,890"), ("dns", "1,500")):
            page.select_option("#read-which", which)
            page.fill("#fit-size", size)
            page.select_option("#fit-tunnel", "ipsec" if which == "vpn" else "none")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{width}px {which} scrolls sideways"
            small = page.evaluate("""[...document.querySelectorAll('main button, main input, main select, main textarea')]
                .filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.height < 24 || box.width < 24); })
                .map((one) => one.id || one.textContent)""")
            assert not small, (width, which, small)
            over = page.evaluate("""[...document.querySelectorAll('.seal-tool *, .seal-live *')].filter((one) => { const box = one.getBoundingClientRect(); return box.width && box.right > innerWidth + 1 && !one.closest('.visually-hidden'); }).map((one) => one.className || one.tagName)""")
            assert not over, (width, which, over[:6])
        # The words about a field are beside it, or right under its line.
        piece(page, "Protocol", "IPv4").click()
        page.wait_for_timeout(60)
        words, field = page.locator(".seal-told").bounding_box(), page.locator(".seal-piece.is-lit").bounding_box()
        assert 0 <= words["y"] < 800 and (words["x"] >= field["x"] + field["width"] if width >= 1024 else 0 <= words["y"] - field["y"] - field["height"] < 60), (width, words, field)
        finish(page, f"{width}px")


def check_without(browser: Browser) -> None:
    """The text, the chart and the first sentence are there without JavaScript, and the tools work without the list."""
    context = browser.new_context(viewport=PHONE, java_script_enabled=False)
    page = context.new_page()
    page.goto(f"{BASE}/packets/", wait_until="load")
    expect(page.locator("#said")).to_contain_text("it is 12,888 bytes long.")
    expect(page.locator("noscript p").first).to_be_visible()
    expect(page.locator("#essay svg").first).to_be_visible()
    context.close()

    context = browser.new_context(viewport=DESKTOP)
    context.route(re.compile(r"pages\.json"), lambda route: route.abort())
    page = context.new_page()
    page.goto(f"{BASE}/packets/", wait_until="load")
    expect(page.locator("#much")).to_contain_text("did not arrive")
    page.select_option("#read-which", "syn")
    expect(page.locator(".seal-told")).to_contain_text("SYN flag")
    page.select_option("#fit-tunnel", "gre")
    expect(page.locator("#fit-sum")).to_contain_text("GRE")
    context.close()


CHECKS = {"figure": check_figure, "read": check_read, "paste": check_paste, "fit": check_fit, "look": check_look, "without": check_without}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(CHECKS)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name in wanted:
            CHECKS[name](browser)
            print(f"packets: {name} passed")
        browser.close()
