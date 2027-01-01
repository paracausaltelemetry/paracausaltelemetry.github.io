"""Opens cancelled certificates with six programs, for Certificates (/certificates/). One-off, run by
hand on Windows, with the packages `cryptography` and `playwright`:

    python scripts/measure-revoked.py <folder> pages   # the authorities' test pages, and 113 well-known sites
    python scripts/measure-revoked.py <folder> lists   # the lists of cancelled certificates: 15 MB, each once
    python scripts/measure-revoked.py <folder> open    # every page with every program, about half an hour
    python scripts/measure-revoked.py <folder>         # counts, and writes the two files

The folder is for working in and must be outside the site. Every authority has to keep three test pages for
each of its roots: one valid, one that has run out and one that was cancelled (Baseline Requirements, 2.2).
Mozilla publishes their addresses, from the Common CA Database (CDLA-Permissive 2.0), which asks for credit:
the page and certificates/licences.txt give it. The browsers are started with clean profiles of their own
inside the folder, never the ones on the computer, and get their own lists first. `lists` stops asking a
server at its first refusal. Both it and `open` keep what they have, so they can be run again to carry on.

The last step writes certificates/measured.json and slipped.pem. Only the counts of the lists go in there.
Then read the page's text through, put the numbers in it right, and only then change the checks in
scripts/build-certificates.mjs. Set MEASURED below to when `open` ran.
"""
import asyncio
import collections
import datetime as dt
import hashlib
import html
import json
import pathlib
import re
import socket
import ssl
import struct
import subprocess
import sys
import time
import urllib.request
import warnings
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

from cryptography import x509
from cryptography.hazmat.primitives import serialization
from cryptography.x509.oid import ExtensionOID

MEASURED = "2027-01-01T20:30Z"
REPORT = "https://ccadb.my.salesforce-sites.com/mozilla/IncludedCACertificateReport"
AGENT = {"User-Agent": "Mozilla/5.0"}
CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"
EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
FIREFOX = "C:/Program Files/Mozilla Firefox/firefox.exe"
CURL = "C:/Windows/System32/curl.exe"  # the one that comes with Windows, which uses Windows' own checks
PROGRAMS = ["chrome", "edge", "firefox", "curl", "python", "node"]
WHY = {"none given": "", "superseded": "replaced", "cessation_of_operation": "closed", "affiliation_changed": "changed", "key_compromise": "key", "privilege_withdrawn": "withdrawn"}
# Shorter names for the drawing. Anybody else goes by their own.
SHORT = {"GlobalSign nv-sa": "GlobalSign", "Asseco Data Systems S.A.": "Asseco (Certum)", "Deutsche Telekom Security GmbH": "Deutsche Telekom", "Google Trust Services LLC": "Google Trust Services", "SECOM Trust Systems Co., Ltd.": "SECOM", "TrustAsia Technologies, Inc.": "TrustAsia", "Taiwan-CA Inc. (TWCA)": "Taiwan-CA", "Telia Company": "Telia", "BEIJING CERTIFICATE AUTHORITY Co., Ltd.": "Beijing Certificate Authority", "Certainly LLC": "Certainly", "Cybertrust Japan / JCSI": "Cybertrust Japan", "Government of Spain, Fábrica Nacional de Moneda y Timbre (FNMT)": "FNMT, Spain's mint", "IdenTrust Services, LLC": "IdenTrust", "Internet Security Research Group": "Let's Encrypt", "iTrusChina Co., Ltd.": "iTrusChina", "Microsec Ltd.": "Microsec", "Microsoft Corporation": "Microsoft", "Shanghai Electronic Certification Authority Co., Ltd.": "Shanghai Electronic Certification Authority", "Autoridad de Certificacion Firmaprofesional": "Firmaprofesional", "Autoridad de Certificación (ANF AC)": "ANF AC", "China Financial Certification Authority (CFCA)": "China Financial Certification Authority", "Disig, a.s.": "Disig", "Government of Hong Kong (SAR), Hongkong Post, Certizen": "Hongkong Post", "Government of Spain, Autoritat de Certificació de la Comunitat Valenciana (ACCV)": "ACCV, in Valencia", "Government of Turkey, Kamu Sertifikasyon Merkezi (Kamu SM)": "Kamu SM, in Turkey", "Izenpe S.A.": "Izenpe", "Krajowa Izba Rozliczeniowa S.A. (KIR)": "KIR, in Poland", "NAVER Cloud Trust Services": "NAVER", "SwissSign AG": "SwissSign"}
SITES = """google.com youtube.com facebook.com instagram.com whatsapp.com wikipedia.org reddit.com x.com linkedin.com tiktok.com
pinterest.com discord.com twitch.tv telegram.org signal.org microsoft.com apple.com amazon.com amazon.co.uk netflix.com spotify.com
adobe.com github.com gitlab.com cloudflare.com openai.com claude.ai dropbox.com zoom.us slack.com bbc.co.uk theguardian.com ft.com
nytimes.com reuters.com aljazeera.com lemonde.fr spiegel.de elpais.com cnn.com economist.com thetimes.com www.gov.uk www.nhs.uk
www.parliament.uk www.police.uk www.ncsc.gov.uk www.metoffice.gov.uk www.gov.scot www.gov.wales www.europa.eu www.un.org www.who.int
www.nato.int www.cern.ch www.nasa.gov www.whitehouse.gov www.cisa.gov www.irs.gov www.bund.de www.gouv.fr www.canada.ca
www.australia.gov.au www.govt.nz www.india.gov.in www.barclays.co.uk www.hsbc.co.uk www.lloydsbank.com www.natwest.com
www.santander.co.uk www.nationwide.co.uk monzo.com www.starlingbank.com www.revolut.com www.paypal.com www.visa.com
www.mastercard.com www.bankofengland.co.uk www.federalreserve.gov www.ecb.europa.eu www.jpmorganchase.com www.stripe.com
www.swift.com www.tesco.com www.sainsburys.co.uk www.johnlewis.com www.argos.co.uk www.marksandspencer.com www.ikea.com
www.ebay.co.uk www.booking.com www.airbnb.co.uk www.britishairways.com www.easyjet.com www.ryanair.com www.nationalrail.co.uk
www.tfl.gov.uk www.royalmail.com www.dhl.com www.ox.ac.uk www.cam.ac.uk www.mit.edu www.stanford.edu www.ethz.ch www.bl.uk
www.nature.com www.redcross.org www.amnesty.org www.icrc.org www.bt.com www.vodafone.co.uk www.ee.co.uk www.o2.co.uk www.sky.com""".split()

here, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(__file__).resolve().parent.parent / "certificates"
load = lambda name: json.loads((here / name).read_text("utf8"))
save = lambda name, what: (here / name).write_text(json.dumps(what, ensure_ascii=False, indent=0), "utf8")
stamp = lambda when: when.strftime("%Y-%m-%dT%H:%MZ")
spki = lambda cert: hashlib.sha256(cert.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).digest()
kept = lambda address: here / "crls" / (hashlib.sha1(address.encode()).hexdigest() + ".crl")
warnings.filterwarnings("ignore")  # some of the test certificates bend the rules, and that is not what is asked here


def get(address):
    with urllib.request.urlopen(urllib.request.Request(address, headers=AGENT), timeout=60) as answer:
        return answer.read(30_000_000)


def sent(host, port=443):
    """The certificates that a site hands over, without judging them."""
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.check_hostname, context.verify_mode = False, ssl.CERT_NONE
    context.set_ciphers("DEFAULT@SECLEVEL=0")
    with socket.create_connection((host, port), 15) as line, context.wrap_socket(line, server_hostname=host) as safe:
        return [bytes(one) for one in safe.get_unverified_chain()]


def pages():
    """Mozilla's report says where the three test pages of each root are. Then what the cancelled ones send."""
    text = get(REPORT).decode("utf8", "replace")
    text = re.sub(r"(?s)<script\b.*?</script>", "", text)
    cells = lambda row: [html.unescape(re.sub(r"<[^>]+>", "", one)).strip() for one in re.findall(r"(?s)<t[dh].*?</t[dh]>", row)]
    rows = [cells(row) for row in re.findall(r"(?s)<tr.*?</tr>", text)]
    head = next(row for row in rows if "Test Website - Revoked" in row)
    roots = [dict(zip(head, row)) for row in rows if len(row) == len(head) and row != head and "Websites" in row[head.index("Trust Bits")]]
    sets = {}
    for kind in ("valid", "expired", "revoked"):
        found = sets.setdefault(kind, {})
        for root in roots:
            address = root[f"Test Website - {kind.capitalize()}"].strip()
            if address:
                address = address if "://" in address else f"https://{address}"
                place = urlparse(address)
                found.setdefault(place.netloc + place.path.rstrip("/"), {"url": address, "by": root["Owner"]})
    save("sets.json", sets)

    def one(key):
        place = urlparse(sets["revoked"][key]["url"])
        try:
            return key, [cert.hex() for cert in sent(place.hostname, place.port or 443)]
        except OSError as error:
            return key, str(error)[:120]

    def note(key):  # what the site staples: its own copy of the authority's answer
        place = urlparse(sets["revoked"][key]["url"])
        ask = ["openssl", "s_client", "-connect", f"{place.hostname}:{place.port or 443}", "-servername", place.hostname, "-status"]
        try:
            said = subprocess.run(ask, input=b"", capture_output=True, timeout=25).stdout.decode("utf8", "replace")
        except subprocess.TimeoutExpired:
            return key, None
        find = lambda name: (re.search(rf"{name}: (.+)", said) or [None, None])[1]
        return key, {"status": find("Cert Status"), "signed": find("This Update"), "until": find("Next Update")}

    def site(host):
        try:
            cert = x509.load_der_x509_certificate(sent(host)[0])
            return [host.removeprefix("www."), stamp(cert.not_valid_before_utc), stamp(cert.not_valid_after_utc)]
        except OSError:
            return None

    with ThreadPoolExecutor(8) as pool:
        save("chains.json", dict(pool.map(one, sets["revoked"])))
        save("notes.json", dict(pool.map(note, sets["revoked"])))
        save("sites.json", sorted(filter(None, pool.map(site, SITES)), key=lambda one: one[2]))
    print({kind: len(found) for kind, found in sets.items()}, len(load("sites.json")), "sites")


def leaf(chain):
    return x509.load_der_x509_certificate(bytes.fromhex(chain[0]))


def points(cert):
    try:
        return [name.value for one in cert.extensions.get_extension_for_oid(ExtensionOID.CRL_DISTRIBUTION_POINTS).value for name in one.full_name or [] if name.value.startswith("http")]
    except x509.ExtensionNotFound:
        return []


def lists():
    """Each list once, one at a time from any one server."""
    (here / "crls").mkdir(exist_ok=True)
    servers = collections.defaultdict(list)
    for address in sorted({address for chain in load("chains.json").values() if isinstance(chain, list) for address in points(leaf(chain))}):
        servers[urlparse(address).hostname].append(address)

    def one(addresses):
        for address in addresses:
            if kept(address).exists():
                continue
            try:
                kept(address).write_bytes(get(address))
            except OSError as error:
                print("  no answer:", address, error)
                if getattr(error, "code", 0) in (403, 429):
                    return
            time.sleep(0.2)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(one, servers.values()))
    files = list((here / "crls").iterdir())
    print(len(files), "lists,", round(sum(file.stat().st_size for file in files) / 1e6, 1), "MB")


def close(running):
    """A browser is several programs, and the one that was started may not be the one in charge. Nobody else's is touched."""
    subprocess.run(["taskkill", "/T", "/F", "/PID", str(running.pid)], capture_output=True)


async def chromium(name, program, port, sets):
    """Chrome or Edge, with a clean profile, once its own list has arrived."""
    from playwright.async_api import async_playwright
    profile, done = here / f"{name}-profile", {}
    running = subprocess.Popen([program, "--headless=new", f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check", "--disable-sync", f"--remote-debugging-port={port}", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as play:
            for _ in range(30):
                try:
                    browser = await play.chromium.connect_over_cdp(f"http://127.0.0.1:{port}")
                    break
                except Exception:  # not up yet
                    await asyncio.sleep(1)
            context, gate = browser.contexts[0], asyncio.Semaphore(6)
            # Its list comes with its other parts a few minutes after the start, and this button asks for it now.
            page = await context.new_page()
            await page.goto("chrome://components")
            await page.wait_for_timeout(1500)
            await page.evaluate("() => { const look = (root) => { for (const one of root.querySelectorAll('*')) { if (one.id === 'hfnkpimlhhgieaddgfemjhofmfblmnib') { one.click(); return true; } if (one.shadowRoot && look(one.shadowRoot)) return true; } return false; }; return look(document); }")
            for _ in range(150):
                if list(profile.glob("CertificateRevocation/*/crl-set")):
                    break
                await page.wait_for_timeout(2000)
            else:
                raise SystemExit(f"{name} did not get its list")
            await page.wait_for_timeout(5000)
            await page.close()

            async def one(kind, key, address):
                async with gate:
                    page = await context.new_page()
                    try:
                        await page.goto(address, timeout=25000, wait_until="commit")
                        said = "opened"
                    except Exception as error:
                        said = (re.search(r"net::\w+", str(error)) or [str(error)[:80]])[0]
                    done.setdefault(kind, {})[key] = said
                    await page.close()
            await asyncio.gather(*(one(kind, key, page["url"]) for kind, found in sets.items() for key, page in found.items()))
            done["version"] = f"{'Chrome' if name == 'chrome' else 'Edge'} {browser.version.split('.')[0]}"
            await browser.close()
    finally:
        close(running)
    save(f"run-{name}.json", done)


class Fox:
    """Just enough of Marionette, the way in that Firefox keeps for tests."""
    def __init__(self):
        self.line, self.count = socket.create_connection(("127.0.0.1", 2828), 60), 0
        self.read()
        self.version = self.ask("WebDriver:NewSession", {"capabilities": {"alwaysMatch": {"acceptInsecureCerts": False}}})["capabilities"]["browserVersion"]

    def read(self):
        size, body = b"", b""
        while (one := self.line.recv(1)) != b":":
            size += one
        while len(body) < int(size):
            body += self.line.recv(int(size) - len(body))
        return json.loads(body)

    def ask(self, what, more):
        self.count += 1
        body = json.dumps([0, self.count, what, more]).encode()
        self.line.sendall(str(len(body)).encode() + b":" + body)
        answer = self.read()
        if answer[2]:
            raise RuntimeError(answer[2]["error"])
        return answer[3]


def firefox(sets):
    profile, done = here / "firefox-profile", {}
    profile.mkdir(exist_ok=True)
    (profile / "user.js").write_text('user_pref("remote.prefs.recommended", false);\nuser_pref("browser.aboutwelcome.enabled", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\nuser_pref("toolkit.telemetry.enabled", false);\nuser_pref("app.update.auto", false);\n')
    running = subprocess.Popen([FIREFOX, "-no-remote", "-headless", "-profile", str(profile), "-marionette"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(30):
            try:
                fox = Fox()
                break
            except ConnectionError:  # not up yet
                time.sleep(1)
        for _ in range(450):  # its list, and the small ones that go on top, which it asks for in its own time
            if (profile / "security_state" / "crlite.filter").exists() and list(profile.glob("security_state/*.delta")):
                break
            time.sleep(2)
        else:
            raise SystemExit("Firefox did not get its list")
        time.sleep(20)
        fox.ask("WebDriver:SetTimeouts", {"pageLoad": 15000, "script": 5000})
        for kind, found in sets.items():
            for key, page in found.items():
                said = "opened"
                try:
                    fox.ask("WebDriver:Navigate", {"url": page["url"]})
                except RuntimeError as error:
                    said = str(error)[:60]
                try:
                    script = "try { return [document.documentURI, document.getFailedCertSecurityInfo().errorCodeString]; } catch { return [document.documentURI, null]; }"
                    where, code = fox.ask("WebDriver:ExecuteScript", {"script": script, "args": [], "sandbox": "default", "newSandbox": True})["value"]
                    said = code or (where[:60] if where.startswith("about:") else said)
                except RuntimeError:
                    pass
                done.setdefault(kind, {})[key] = said
        done["version"] = f"Firefox {fox.version.split('.')[0]}"
        fox.ask("WebDriver:DeleteSession", {})
    finally:
        close(running)
    save("run-firefox.json", done)


NODE = "const r = require('https').get(process.argv[1], { timeout: 20000 }, () => { console.log('opened'); process.exit(); }); r.on('timeout', () => { console.log('timeout'); process.exit(); }); r.on('error', (e) => { console.log(e.code || e.message); process.exit(); });"
PYTHON = "import sys, urllib.request, urllib.error\ntry: urllib.request.urlopen(urllib.request.Request(sys.argv[1], headers={'User-Agent': 'Mozilla/5.0'}), timeout=20); print('opened')\nexcept urllib.error.HTTPError: print('opened')\nexcept Exception as e: print(getattr(getattr(e, 'reason', None), 'verify_message', None) or str(e)[:90])"
RUN = {"curl": lambda address: [CURL, "-s", "-o", "NUL", "-m", "25", "-w", "%{http_code} %{errormsg}", address], "node": lambda address: ["node", "-e", NODE, address], "python": lambda address: [sys.executable, "-c", PYTHON, address]}


def small(name, sets):
    """The programs without a window, each with the settings it comes with."""
    def one(job):
        kind, key, address = job
        try:
            said = subprocess.run(RUN[name](address), capture_output=True, text=True, timeout=40).stdout.strip()
        except subprocess.TimeoutExpired:
            said = "timeout"
        return kind, key, "opened" if name == "curl" and re.match(r"[1-9]\d\d ?", said) else said[:150]
    done = {kind: {} for kind in sets}
    with ThreadPoolExecutor(8) as pool:
        for kind, key, said in pool.map(one, [(kind, key, page["url"]) for kind, found in sets.items() for key, page in found.items()]):
            done[kind][key] = said
    ask = lambda *words: subprocess.run(words, capture_output=True, text=True).stdout
    done["version"] = {"curl": lambda: f"curl {'.'.join(ask(CURL, '--version').split()[1].split('.')[:2])}, as it comes with Windows", "node": lambda: f"Node.js {ask('node', '-v').strip()[1:].split('.')[0]}", "python": lambda: f"Python {sys.version_info.major}.{sys.version_info.minor}"}[name]()
    save(f"run-{name}.json", done)


def open_all():
    sets = load("sets.json")
    way = {"chrome": lambda: asyncio.run(chromium("chrome", CHROME, 9333, sets)), "edge": lambda: asyncio.run(chromium("edge", EDGE, 9334, sets)), "firefox": lambda: firefox(sets)}
    for name in PROGRAMS:
        if not (here / f"run-{name}.json").exists():
            way.get(name, lambda: small(name, sets))()
    for name in PROGRAMS:
        done = load(f"run-{name}.json")
        print(done["version"], {kind: sum(said == "opened" for said in done[kind].values()) for kind in sets}, "opened")


def known(path):
    """A CRLSet: a heading, then for each authority's key its cancelled numbers, one after another."""
    raw, found = path.read_bytes(), {}
    size = struct.unpack("<H", raw[:2])[0]
    at = 2 + size
    while at < len(raw):
        key, many = raw[at:at + 32], struct.unpack("<I", raw[at + 32:at + 36])[0]
        at += 36
        for _ in range(many):
            found.setdefault(key, set()).add(raw[at + 1:at + 1 + raw[at]].lstrip(b"\0"))
            at += 1 + raw[at]
        found.setdefault(key, set())
    return {"version": path.parent.name, "bytes": len(raw), "numbers": sum(map(len, found.values())), "issuers": len(found)}, found


def count():
    sets, chains, notes, runs = load("sets.json"), load("chains.json"), load("notes.json"), {name: load(f"run-{name}.json") for name in PROGRAMS}
    about, chrome = known(next((here / "chrome-profile").glob("CertificateRevocation/*/crl-set")))
    about_edge, _ = known(next((here / "edge-profile").glob("CertificateRevocation/*/crl-set")))
    keys = collections.defaultdict(set)  # an authority's name, and the keys it signs with
    for chain in chains.values():
        for one in chain if isinstance(chain, list) else []:
            cert = x509.load_der_x509_certificate(bytes.fromhex(one))
            keys[cert.subject.public_bytes()].add(spki(cert))
    off, seen, every, have, size, many = {}, set(), collections.Counter(), collections.Counter(), 0, 0
    for address in sorted({address for chain in chains.values() if isinstance(chain, list) for address in points(leaf(chain))}):
        if not kept(address).exists():
            print("  not fetched:", address)
            continue
        raw = kept(address).read_bytes()
        crl = (x509.load_der_x509_crl if raw[:1] == b"0" else x509.load_pem_x509_crl)(raw)
        issuer, size, many = crl.issuer.public_bytes(), size + len(raw), many + 1
        for one in crl:
            try:
                why = WHY.get(one.extensions.get_extension_for_class(x509.CRLReason).value.reason.name, "")
            except x509.ExtensionNotFound:
                why = ""
            off[address, one.serial_number] = one.revocation_date_utc, why
            if (issuer, one.serial_number) in seen:
                continue
            seen.add((issuer, one.serial_number))
            every[why] += 1
            number = one.serial_number.to_bytes(20, "big").lstrip(b"\0")
            have[why] += any(number in chrome.get(key, ()) for key in keys[issuer])

    def did(name, key):
        said = runs[name]["revoked"][key]
        # Windows says CERT_E_REVOCATION_FAILURE when it got no answer: that is not being told.
        return "o" if said == "opened" else "r" if re.search(r"REVOKED|CRYPT_E_REV", said) and "CERT_E_REVOCATION" not in said else "x"
    found, left = [], []
    for key, page in sets["revoked"].items():
        cert = leaf(chains[key]) if isinstance(chains[key], list) else None
        gone = next((off[address, cert.serial_number] for address in points(cert) if (address, cert.serial_number) in off), None) if cert else None
        if not gone:
            left.append(key)
            continue
        status = (notes[key] or {}).get("status")
        found.append({"url": page["url"], "by": SHORT.get(page["by"], page["by"]), "from": stamp(cert.not_valid_before_utc), "off": stamp(gone[0]), "to": stamp(cert.not_valid_after_utc), "why": gone[1], "note": status if status in ("good", "revoked") else "", "did": "".join(did(name, key) for name in PROGRAMS)})
    found.sort(key=lambda one: (one["to"], one["from"]))
    slipped = [(key, page) for key, page in sets["revoked"].items() if runs["curl"]["revoked"][key] == "opened" and key not in left]
    print(len(found), "confirmed; left out", left, "; past curl:", [key for key, _ in slipped])
    when = lambda text: stamp(dt.datetime.strptime(text, "%b %d %H:%M:%S %Y GMT")) if text else ""
    key, page = slipped[0]
    (out / "slipped.pem").write_text(ssl.DER_cert_to_PEM_cert(bytes.fromhex(chains[key][0])), "ascii", newline="\n")
    done = {
        "measured": MEASURED, "programs": [[name, runs[name]["version"]] for name in PROGRAMS], "asked": len(sets["revoked"]),
        "expired": {"asked": len(sets["expired"]), "opened": sum(said == "opened" for name in PROGRAMS for said in runs[name]["expired"].values())},
        "lists": {"count": many, "bytes": size, "cancelled": len(seen), "reasons": [[why, all_, have[why]] for why, all_ in every.most_common()]},
        "chrome": about, "edge": about_edge, "firefox": {"bytes": (here / "firefox-profile/security_state/crlite.filter").stat().st_size},
        "slip": {"url": page["url"], "signed": when(notes[key]["signed"]), "until": when(notes[key]["until"])}, "pages": found, "sites": load("sites.json")
    }
    text = json.dumps(done, ensure_ascii=False, separators=(",", ":")).replace('{"url"', '\n{"url"').replace('"sites":[', '\n"sites":[')
    (out / "measured.json").write_text(text + "\n", "utf8", newline="\n")
    for name in PROGRAMS:
        marks = collections.Counter(one["did"][PROGRAMS.index(name)] for one in found)
        print(f"  {name}: {marks['o']} let in of {marks['o'] + marks['r']} judged")


{"pages": pages, "lists": lists, "open": open_all, "": count}[sys.argv[2] if len(sys.argv) > 2 else ""]()
