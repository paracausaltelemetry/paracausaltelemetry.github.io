"""Cross-template browser audit for public Paracausal Telemetry routes."""

from __future__ import annotations

import json
import os
from urllib.parse import urlparse

from playwright.sync_api import Error, sync_playwright


BASE_URL = os.environ.get("SITE_SWEEP_BASE_URL", "http://127.0.0.1:8878").rstrip("/")

ROUTES = (
    "/#top",
    "/writeups/",
    # A generated writeup article: the main product, and the surface where a
    # missing gutter or an oversized tap target actually costs a reader.
    "/writeups/thm/blue/thm-juicydetails/",
    # A machine writeup: the attack path, and a contents list.
    "/writeups/htb/ethan-bauer/htb-darkcorp/",
    "/observer/",
    # Breakpoint: level map, editor, console, and the long field manual.
    "/breakpoint/",
    "/breakpoint/#sh-01",
    "/breakpoint/manual/",
    "/breakpoint/bingo/",
    # Watchfloor: figures, filters and a long list.
    "/watchfloor/",
    "/watchfloor/wall/",
    "/outbreaks/",
    # Space desk: the globe, one story, and the sky.
    "/space-desk/",
    "/space-desk/#ka-sat",
    "/space-desk/#sky",
    # Internet weather: the map, the gauges and one country.
    "/internet-weather/",
    "/internet-weather/#scans",
    "/internet-weather/#country-gb",
    # Bitboard: every view, as each has a drawing of its own.
    "/bitboard/",
    "/bitboard/#subnet=2001:db8:12::9/56",
    "/bitboard/#same",
    "/bitboard/#split",
    "/bitboard/#range",
    "/bitboard/#number=0xC0A80A4D",
    "/bitboard/#number=0xDEADBEEFCAFE1234",
    "/bitboard/#text",
    "/bitboard/#size",
    "/bitboard/#time=757382400",
    "/bitboard/#mode",
    # Packets: the longest journey, a layer with flags, a layer as a list, and a tunnel.
    "/packets/",
    "/packets/#follow-https-vpn",
    "/packets/#read-syn",
    "/packets/#read-hello",
    "/packets/#read-vxlan",
    "/packets/#read-ipv6",
    "/packets/#fit=1500,4,wireguard,4000",
    # Certificates: a chain that holds, one with a gap, the ladder, and a page of fields.
    "/certificates/",
    "/certificates/#check-gap",
    "/certificates/#sign",
    "/certificates/#get",
    "/certificates/#read-site",
    # Quantum: every view, with a listener, and the largest small key.
    "/quantum/#one-sign",
    "/quantum/#two",
    "/quantum/#share-listened",
    "/quantum/#break-55-2",
    "/quantum/#change",
    # Inside Linux: a sign-in, one file, a log with every place showing, and a tool.
    "/linux/#running-signin",
    "/linux/#files/etc/shadow",
    "/linux/#logs-sudo",
    "/linux/#tools-ps",
    # Inside Windows: a bad attachment, the longest path, a log with every place showing, and the widest table.
    "/windows/#running-bad",
    "/windows/#files/HKLM/SAM/SAM",
    "/windows/#logs-usb",
    "/windows/#tools",
    # Signing in: the most columns, the longest journey, the grid, every switch on, and a long token.
    "/signing-in/#follow-code-middle",
    "/signing-in/#follow-other",
    "/signing-in/#stops",
    "/signing-in/#after-nopass-listen-change-disable",
    "/signing-in/#read-id",
    "/signals/",
    "/signals/#dial-gps",
    "/signals/#carry",
    "/signals/#gps-jammed",
    "/signals/#gps-faked",
    "/signals/#read-place",
    # VMs and containers: the most columns, the whole memory, every wall down, a refused layer, and the longest way round.
    "/vms-and-containers/#side-laptop",
    "/vms-and-containers/#vm-reach",
    "/vms-and-containers/#container-program",
    "/vms-and-containers/#image-byte",
    "/vms-and-containers/#out-vm-key",
    # Active Directory: the fullest record, the longest set of rules, the slow copies, a fallen domain, and a way up.
    "/active-directory/#list-r.lopez",
    "/active-directory/#rules-kiosk1",
    "/active-directory/#copies-leaver",
    "/active-directory/#others-corp",
    "/active-directory/#way-t.berg",
    # DNS: the longest way round, a VPN, a lie that gets through, the letters, and a hidden message.
    "/dns/#lookup-alias",
    "/dns/#seen-vpn",
    "/dns/#faked-memory",
    "/dns/#mail-list",
    "/dns/#hidden-mailbox",
    # The cloud: whose job, a refusal, a supplier's way in, everything a key opens, and what was written down.
    "/cloud/#job-system",
    "/cloud/#rights-dev-log",
    "/cloud/#open-supplier",
    "/cloud/#stolen-code",
    "/cloud/#log-copy",
    # Web pages: one file, another person's order, a stranger who reads, a quote that gets out, and a careless site.
    "/web-pages/#load-count",
    "/web-pages/#checks-order",
    "/web-pages/#sites-stranger-read",
    "/web-pages/#stranger-box-quote",
    "/web-pages/#says-looks",
    # Links: collection switcher, sticky category bar, filter and a long
    # link list, on its default collection and on Red Teaming.
    "/links/",
    "/links/#red-team",
    # Talks hub: the shared page hero and the talk cards.
    "/talks/",
    # Field guide: contents rail, wide tables and long query blocks.
    "/field-guides/google-secops/",
    # Themed guide with SVG diagrams, anatomy strips and term cards.
    "/field-guides/aws/",
    "/field-guides/crowdstrike/",
    "/field-guides/ms-graph/",
    "/field-guides/satcom/",
    "/field-guides/defender-sentinel/",
    "/field-guides/query-translator/",
    "/field-guides/windows-events/",
    "/field-guides/entra-signins/",
    "/field-guides/cloudflare/",
    "/field-guides/elastic/",
    "/field-guides/kubernetes/",
    # The plant to follow a way through, and the controller to talk to.
    "/field-guides/ics/",
    "/threat-actors/bauxite/",
    # Operation Heatmap: the interactive training exercise. Dense tool-output
    # panels and three question forms: the surfaces most at risk of a tiny
    # tap target or an overflow regression.
    "/activity/",
    "/activity/investigate/",
    "/activity/exposure/",
    # Part 4 expert challenge: wide artefact cards and a long encoded blob.
    "/activity/expert/",
)

PRESENTATIONS = (
    ("desktop-dark", {"width": 1440, "height": 1000}, "dark"),
    ("mobile-light", {"width": 390, "height": 844}, "light"),
    ("compact-dark", {"width": 320, "height": 568}, "dark"),
)


def is_same_origin(url: str) -> bool:
    expected = urlparse(BASE_URL)
    actual = urlparse(url)
    return (actual.scheme, actual.netloc) == (expected.scheme, expected.netloc)


def audit_page(page, route: str) -> dict:
    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []

    page.on(
        "console",
        lambda message: console_errors.append(message.text) if message.type == "error" else None,
    )
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on(
        "requestfailed",
        lambda request: failed_requests.append(
            f"{request.method} {request.url}: {request.failure}"
        )
        if is_same_origin(request.url)
        else None,
    )

    try:
        response = page.goto(
            f"{BASE_URL}{route}",
            wait_until="commit",
            timeout=15_000,
        )
        page.locator("main").wait_for(state="attached", timeout=10_000)
    except Error as error:
        return {
            "route": route,
            "findings": [f"navigation failed: {error}"],
            "metrics": {},
        }
    page.wait_for_timeout(500)

    metrics = page.evaluate(
        """() => {
          const visible = (element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          };
          const labelFor = (element) => {
            if (element.getAttribute("aria-label")?.trim()) return true;
            if (element.getAttribute("aria-labelledby")?.trim()) return true;
            if (element.textContent?.trim()) return true;
            if (element instanceof HTMLInputElement && element.value?.trim()) return true;
            if (element.id && document.querySelector(`label[for="${CSS.escape(element.id)}"]`)) return true;
            return Boolean(element.closest("label"));
          };
          const interactive = Array.from(document.querySelectorAll("a[href], button, input, select, textarea"))
            .filter(visible);
          const targetSized = interactive.filter((element) => {
            if (!(element instanceof HTMLAnchorElement)) return true;
            if (element.matches(".heading-anchor, .credential-row-link")) return true;
            if (element.closest("nav, [role='navigation']")) return true;
            return getComputedStyle(element).display !== "inline";
          });
          return {
            lang: document.documentElement.lang,
            title: document.title.trim(),
            description: document.querySelector('meta[name="description"]')?.content.trim() || "",
            mainCount: document.querySelectorAll("main").length,
            visibleH1Count: Array.from(document.querySelectorAll("h1")).filter(visible).length,
            horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            brokenImages: Array.from(document.images)
              .filter((image) => visible(image) && image.complete && image.naturalWidth === 0)
              .map((image) => image.currentSrc || image.src),
            unnamedInteractive: interactive
              .filter((element) => !labelFor(element))
              .map((element) => element.outerHTML.slice(0, 180)),
            emptyLinks: Array.from(document.querySelectorAll('a[href=""], a:not([href])'))
              .filter(visible)
              .map((element) => element.outerHTML.slice(0, 180)),
            tinyTargets: targetSized
              .map((element) => {
                const rect = element.getBoundingClientRect();
                return { element: element.outerHTML.slice(0, 140), width: rect.width, height: rect.height };
              })
              .filter((item) => item.width < 24 || item.height < 24),
            mobileDockHeight: window.innerWidth <= 960
              ? document.querySelector(".header-actions")?.getBoundingClientRect().height || 0
              : 0,
            headerVisible: Boolean(Array.from(document.querySelectorAll("header")).find(visible)),
            footerVisible: Boolean(Array.from(document.querySelectorAll("footer")).find(visible)),
          };
        }"""
    )

    findings: list[str] = []
    if response is None or response.status >= 400:
        findings.append(f"HTTP status {response.status if response else 'unknown'}")
    if metrics["lang"] != "en":
        findings.append(f"document language is {metrics['lang']!r}")
    if not metrics["title"]:
        findings.append("missing document title")
    if not metrics["description"]:
        findings.append("missing meta description")
    if metrics["mainCount"] != 1:
        findings.append(f"expected one main landmark, found {metrics['mainCount']}")
    if metrics["visibleH1Count"] != 1:
        findings.append(f"expected one visible h1, found {metrics['visibleH1Count']}")
    if metrics["horizontalOverflow"] > 1:
        findings.append(f"horizontal overflow of {metrics['horizontalOverflow']}px")
    if metrics["brokenImages"]:
        findings.append(f"broken images: {metrics['brokenImages']}")
    if metrics["unnamedInteractive"]:
        findings.append(f"unnamed controls: {metrics['unnamedInteractive']}")
    if metrics["emptyLinks"]:
        findings.append(f"empty links: {metrics['emptyLinks']}")
    if metrics["tinyTargets"]:
        examples = "; ".join(
            f"{item['width']:.1f}x{item['height']:.1f} {item['element']}"
            for item in metrics["tinyTargets"][:3]
        )
        findings.append(
            f"{len(metrics['tinyTargets'])} targets below 24px ({examples})"
        )
    if metrics["mobileDockHeight"] > 100:
        findings.append(
            f"mobile navigation dock is {metrics['mobileDockHeight']:.1f}px high"
        )
    if console_errors:
        findings.append(f"console errors: {console_errors}")
    if page_errors:
        findings.append(f"page errors: {page_errors}")
    if failed_requests:
        findings.append(f"failed same-origin requests: {failed_requests}")

    return {"route": route, "findings": findings, "metrics": metrics}


def main() -> None:
    results: list[dict] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        for name, viewport, color_scheme in PRESENTATIONS:
            context = browser.new_context(viewport=viewport, color_scheme=color_scheme)
            for route in ROUTES:
                print(f"Auditing {name} {route}", flush=True)
                page = context.new_page()
                result = audit_page(page, route)
                result["presentation"] = name
                results.append(result)
                page.close()
            context.close()
        browser.close()

    failures = [result for result in results if result["findings"]]
    print(
        json.dumps(
            [
                {
                    "presentation": result["presentation"],
                    "route": result["route"],
                    "findings": result["findings"],
                }
                for result in failures
            ],
            indent=2,
        )
    )
    print(f"Audited {len(results)} route presentations; {len(failures)} reported findings.")
    raise SystemExit(1 if failures else 0)


if __name__ == "__main__":
    main()
