"""Asks a real browser (Chromium) the same questions as the rules on /web-pages/, and compares the
answers: which cookies go along and who may read what (web-pages/sites.js), what a policy lets in
(web-pages/headers.js), and what runs of something that was typed (web-pages/stranger.js).
Everything is served from this computer. Run one part with: python web_pages_real.py cookies
"""
import json
import os
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import Browser, sync_playwright

BASE = os.environ.get("WEB_PAGES_BASE_URL", "http://127.0.0.1:8765").rstrip("/")
HOSTS = {"own": "shop.localhost", "blog": "blog.shop.localhost", "stranger": "free-mugs.localhost"}
SEEN = {}
LOCK = threading.Lock()
PIXEL = bytes.fromhex("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b")
COOKIES = {"unset": "", "lax": "; SameSite=Lax", "strict": "; SameSite=Strict", "none": "; SameSite=None"}


class Shop(BaseHTTPRequestHandler):
    """The shop, its blog and the stranger. The address says how the shop is set up: /try/<number>/<readers>/<guards>/..."""

    def log_message(self, *_):
        pass

    def answer(self, code=200, kind="text/html", body=b"<!doctype html><title>x</title><p>x", **more):
        self.send_response(code)
        for name, value in {"Content-Type": kind, "Content-Length": str(len(body)), "Cache-Control": "no-store", **more}.items():
            self.send_header(name.replace("_", "-"), value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def handle_one(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length:
            self.rfile.read(length)
        sign_in = re.match(r"/sign-in/(\w+)$", self.path)
        if sign_in:
            return self.answer(Set_Cookie=f"session=1; Path=/; Secure; HttpOnly{COOKIES[sign_in[1]]}")
        ask = re.match(r"/try/(\d+)/(\w+)/(\w+)/(\w+)$", self.path)
        if not ask:
            return self.answer()
        number, readers, guards, what = ask.groups()
        origin, more = self.headers.get("Origin"), {}
        if origin and readers != "nobody":
            more["Access_Control_Allow_Origin"] = origin if readers == "named" else "*"
            more["Access_Control_Allow_Credentials"] = "true"
            more["Access_Control_Allow_Methods"] = "PUT"
            more["Access_Control_Allow_Headers"] = "content-type"
        if "frames" in guards:
            more["Content_Security_Policy"] = "frame-ancestors 'self'"
        if self.command == "OPTIONS":
            return self.answer(204, body=b"", **more)
        cookie = "session=1" in (self.headers.get("Cookie") or "")
        refused = "asks" in guards and self.command in ("POST", "PUT") and self.headers.get("Sec-Fetch-Site") != "same-origin"
        with LOCK:
            SEEN[number] = {"sent": True, "cookie": cookie, "done": cookie and not refused}
        if refused:
            return self.answer(403, **more)
        if what == "picture":
            return self.answer(kind="image/gif", body=PIXEL, **more)
        return self.answer(body=b"<!doctype html><title>shop</title><p id=it>yours", **more)

    do_GET = do_POST = do_PUT = do_OPTIONS = handle_one


def check_cookies(browser: Browser) -> None:
    """Every kind of request, from each page, with each cookie: is it sent, with the cookie, and may it be read?"""
    server = ThreadingHTTPServer(("127.0.0.1", 0), Shop)
    port = server.server_port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    rules = browser.new_page()
    rules.goto(f"{BASE}/web-pages/", wait_until="commit")
    number, wrong, count = 0, [], 0
    for cookie in COOKIES:
        context = browser.new_context()
        page = context.new_page()
        page.goto(f"http://{HOSTS['own']}:{port}/sign-in/{cookie}")
        for start, host in HOSTS.items():
            for what in ("picture", "frame", "read", "write", "form", "link"):
                for readers in ("nobody", "named", "all") if what in ("read", "write") else ("nobody",):
                    for guards in {"frame": ("x", "frames"), "write": ("x", "asks"), "form": ("x", "asks")}.get(what, ("x",)):
                        number += 1
                        url = f"http://{HOSTS['own']}:{port}/try/{number}/{readers}/{guards}/{what}"
                        if page.url != f"http://{host}:{port}/start":
                            page.goto(f"http://{host}:{port}/start")
                        if what in ("form", "link"):
                            with page.expect_navigation(url=url):
                                page.evaluate("""([url, form]) => { const node = document.createElement(form ? 'form' : 'a'); if (form) { node.method = 'post'; node.action = url; document.body.append(node); node.submit(); } else { node.href = url; document.body.append(node); node.click(); } }""", [url, what == "form"])
                            read = False
                        else:
                            read = page.evaluate("""async ([url, what]) => {
                                if (what === 'picture' || what === 'frame') { const node = document.createElement(what === 'frame' ? 'iframe' : 'img'); await new Promise((done) => { node.onload = node.onerror = done; node.src = url; document.body.append(node); }); return what === 'frame' ? (() => { try { return Boolean(node.contentDocument?.getElementById('it')); } catch { return false; } })() : false; }
                                try { const got = await fetch(url, { credentials: 'include', ...(what === 'write' ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}) }); return got.ok && (await got.text()).includes('yours'); } catch { return false; }
                            }""", [url, what])
                        with LOCK:
                            got = SEEN.pop(str(number), {"sent": False, "cookie": False, "done": False})
                        want = rules.evaluate("""async ([from, ask, cookie, readers, guards]) => { const m = await import('/web-pages/sites.js'); const got = m.play(from, ask, { cookie, browser: 'chrome', readers }, new Set(guards === 'x' ? [] : [guards])); return { sent: got.sent, cookie: got.cookie, done: got.done, soon: Boolean(m.cookieGoes(from, ask, { cookie, browser: 'chrome' }).soon), read: got.read, framed: got.framed }; }""", [start, what, cookie, readers, guards])
                        # The cookie is new here, so the gap of two minutes is open.
                        if want.pop("soon"):
                            want["cookie"], want["done"] = True, guards != "asks"
                        framed = want.pop("framed", None)
                        got["read"] = read
                        if what == "frame":
                            want["read"] = start == "own" and bool(framed)
                        count += 1
                        if want != got:
                            wrong.append((start, what, cookie, readers, guards, "rules", want, "browser", got))
        context.close()
    server.shutdown()
    assert not wrong, f"{len(wrong)} of {count} differ:\n" + "\n".join(map(str, wrong[:12]))
    print(f"cookies and readers: {count} requests, and the browser did what the rules say")


POLICIES = [
    "default-src 'self'", "default-src 'none'; img-src *", "script-src 'self' https://cdn.example", "script-src https://*.cdn.example; img-src 'self' data:", "default-src https:", "script-src http://cdn.example/lib/; connect-src 'self'", "script-src https://cdn.example/lib/a.js; form-action 'self'", "script-src https://cdn.example:8443; img-src https://cdn.example:*", "default-src 'self'; connect-src wss://cdn.example https://api.example; form-action https://api.example/in",
    "script-src 'unsafe-inline' https:", "script-src 'nonce-abc' 'unsafe-inline'", "script-src 'strict-dynamic' 'nonce-abc' https: 'self'", "script-src 'self' 'unsafe-eval'; frame-src https://pay.example", "default-src 'self' cdn.example; style-src 'self' 'unsafe-inline'; child-src https://pay.example", "img-src HTTPS://CDN.example/Pics/", "default-src *", "script-src 'none'; script-src *", "font-src 'self'; frame-ancestors 'none'",
]
ADDRESSES = ["https://shop.example/a.js", "https://cdn.example/lib/a.js", "https://cdn.example/lib/b/c.js", "https://a.cdn.example/a.js", "https://cdn.example:8443/a.js", "http://cdn.example/lib/a.js", "https://api.example/in", "https://pay.example/x", "https://blog.shop.example/a.js", "https://cdn.example/Pics/a.png"]
PROBE = """async ([kind, address]) => {
  const stopped = []; const note = (event) => stopped.push(event.effectiveDirective); document.addEventListener('securitypolicyviolation', note);
  const wait = (node, set) => new Promise((done) => { node.onload = node.onerror = () => done(); set(); document.body.append(node); setTimeout(done, 900); });
  const make = { script: 'script', picture: 'img', style: 'link', frame: 'iframe' }[kind];
  if (make) { const node = document.createElement(make); if (kind === 'style') node.rel = 'stylesheet'; await wait(node, () => { node[kind === 'style' ? 'href' : 'src'] = address; }); }
  if (kind === 'data') await fetch(address, { mode: 'no-cors' }).catch(() => 0);
  if (kind === 'font') await new FontFace('x' + Math.random(), `url(${address})`).load().catch(() => 0);
  if (kind === 'form') { const frame = document.createElement('iframe'); frame.name = 'f' + Math.random(); document.body.append(frame); const form = document.createElement('form'); form.method = 'post'; form.action = address; form.target = frame.name; document.body.append(form); form.submit(); await new Promise((done) => setTimeout(done, 60)); }
  await new Promise((done) => setTimeout(done, 15)); document.removeEventListener('securitypolicyviolation', note);
  return stopped.filter((one) => (kind === 'form' ? one === 'form-action' : one !== 'form-action')).length > 0;
}"""


def check_policy(browser: Browser) -> None:
    """Eighteen policies, and what each lets a page fetch or run."""
    context = browser.new_context()
    page, rules = context.new_page(), browser.new_page()
    rules.goto(f"{BASE}/web-pages/", wait_until="commit")
    state = {"policy": ""}

    def serve(route):
        address = route.request.url
        if address == "https://shop.example/":
            body = "<!doctype html><body><script>window.inline = 1</script><img src='data:,' onerror='window.tag = 1'><script nonce='abc'>window.marked = 1</script>"
            return route.fulfill(status=200, content_type="text/html", headers={"Content-Security-Policy": state["policy"]}, body=body)
        kind = route.request.resource_type
        return route.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*"}, content_type={"script": "text/javascript", "stylesheet": "text/css", "document": "text/html"}.get(kind, "image/gif"), body=PIXEL if kind == "image" else "")

    context.route("**/*", serve)
    wrong, count = [], 0
    for policy in POLICIES:
        state["policy"] = policy
        page.goto("https://shop.example/")
        page.wait_for_timeout(30)
        ran = page.evaluate("() => ({ script: Boolean(window.inline), tag: Boolean(window.tag) })")
        want = rules.evaluate("async (text) => { const m = await import('/web-pages/headers.js'), p = m.readPolicy(text); return { script: m.inline(p, 'script').yes, tag: m.inline(p, 'tag').yes }; }", policy)
        images = rules.evaluate("async (text) => { const m = await import('/web-pages/headers.js'), p = m.readPolicy(text); return m.may(p, 'picture', 'data:,', 'https://shop.example/').yes; }", policy)
        count += 1
        if ran["script"] != want["script"] or (images and ran["tag"] != want["tag"]):
            wrong.append((policy, "in the page", "rules", want, "browser", ran))
        # A page on HTTPS fetches no script or style without it, and asks for a picture over HTTPS whatever its address says.
        asks = [[kind, address] for kind in ("script", "picture", "style", "data", "frame", "font", "form") for address in ADDRESSES if kind == "picture" or not address.startswith("http:")]
        stopped = page.evaluate(f"async (asks) => {{ const probe = {PROBE}, all = []; for (const one of asks) all.push(await probe(one)); return all; }}", asks)
        answers = rules.evaluate("async ([text, asks]) => { const m = await import('/web-pages/headers.js'), p = m.readPolicy(text); return asks.map(([kind, address]) => m.may(p, kind, address.replace(/^http:/, 'https:'), 'https://shop.example/')); }", [policy, asks])
        for one, no, may in zip(asks, stopped, answers):
            count += 1
            # What a marked script fetches may run with 'strict-dynamic', and a probe is fetched by one that is not.
            if may["yes"] == no and not may.get("strict"):
                wrong.append((policy, *one, "rules", may, "browser stopped it", no))
    context.close()
    assert not wrong, f"{len(wrong)} of {count} differ:\n" + "\n".join(map(str, wrong[:12]))
    print(f"policies: {count} questions, and the browser answers as the rules do")


def check_scripts(browser: Browser) -> None:
    """Each example, in both places and all four ways, in a real page: does hello() run?"""
    context = browser.new_context()
    page, rules = context.new_page(), browser.new_page()
    rules.goto(f"{BASE}/web-pages/", wait_until="commit")
    plans = rules.evaluate("""async () => {
      const m = await import('/web-pages/stranger.js'), tree = (node) => [...node.childNodes].filter((one) => one.nodeType < 4).map((one) => (one.nodeType === 3 ? { text: one.data } : { tag: one.localName, attrs: Object.fromEntries([...one.attributes].map((a) => [a.name, a.value])), kids: tree(one) })), parse = (html) => tree(new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html').body), all = [];
      const more = { text: ["<svg onload=hello()>", "<details open ontoggle=hello()>x</details>", "<iframe srcdoc='<script>parent.hello()</script>'></iframe>", "<script type='text/plain'>hello()</script>", "<SCRIPT TYPE='module'>hello()</SCRIPT>", "<b onclick=hello()>x</b>", "<img src=x onerror=''>", "<textarea><script>hello()</script></textarea>", "<style>x{}</style>", "a < b > c", "<!-- <script>hello()</script> -->", "<a href=' java\\tscript:hello()'>x</a>", "<script src='/mine.js'></script>"], box: ["' autofocus onfocus='hello()", "\\" onclick=\\"hello()", "a & b < c"] };
      for (const place of ['text', 'box']) for (const text of [...m.EXAMPLES[place].map((one) => one[2]), ...more[place]]) for (const [way] of m.WAYS) for (const policy of [false, true]) { const line = m.line(text, place, way, parse).join(''), got = m.judge(parse(line), new Set(policy ? ['policy'] : [])); all.push({ text, place, way, policy, line, now: got.runs.some((one) => one.when === 'at once') }); }
      return all;
    }""")
    state = {}

    def serve(route):
        address = route.request.url
        if address == "https://shop.example/mugs":
            head = {"Content-Security-Policy": "script-src 'self' 'nonce-ours'"} if state["policy"] else {}
            return route.fulfill(status=200, content_type="text/html", headers=head, body=f"<!doctype html><body><script nonce='ours'>window.ran = 0; window.hello = () => {{ window.ran += 1; }};</script>{state['line']}")
        if address.endswith(".js"):
            return route.fulfill(status=200, content_type="text/javascript", body="hello()")
        return route.fulfill(status=404, body="")

    context.route("**/*", serve)
    wrong = []
    for plan in plans:
        state.update(plan)
        page.goto("https://shop.example/mugs", wait_until="load")
        if plan["now"]:
            try:
                page.wait_for_function("window.ran > 0", timeout=1500)
            except Exception:
                pass
        else:
            page.wait_for_timeout(25)
        if bool(page.evaluate("window.ran")) != plan["now"]:
            wrong.append({**plan, "browser": page.evaluate("window.ran")})
    context.close()
    assert not wrong, f"{len(wrong)} of {len(plans)} differ:\n" + "\n".join(json.dumps(one) for one in wrong[:12])
    print(f"what was typed: {len(plans)} pages, and the browser ran what the rules say")


CHECKS = {"cookies": check_cookies, "policy": check_policy, "scripts": check_scripts}


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--host-resolver-rules=MAP *.localhost 127.0.0.1"])
        for name in sys.argv[1:] or CHECKS:
            CHECKS[name](browser)
        browser.close()
    print("The rules on /web-pages/ are the browser's own.")


if __name__ == "__main__":
    main()
