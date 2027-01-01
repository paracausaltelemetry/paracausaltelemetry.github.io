import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GUARDS, LIES, LINE, TAMPER } from "../dns/faked.js";
import { LOADS, PACES, SIGNS } from "../dns/hidden.js";
import { AGO, BEFORE, NAMES, ZONES } from "../dns/lookup.js";
import { LETTERS, POLICIES } from "../dns/mail.js";
import { WAYS } from "../dns/seen.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * DNS (/dns/): how a name becomes an address. Who is asked, who can read it on the way, how an
 * answer is faked and what stops it, who may send mail in a name, and how messages are hidden
 * in names. wire.js, lookup.js, seen.js, faked.js, mail.js and hidden.js hold the rules and the
 * words: none of them has a page, so the tests can check them. dns-page.js draws. This writes
 * dns/index.html and index.json, the Ctrl+K entries. Run `node scripts/build-dns.mjs`; CI runs
 * it with --check and fails if the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/dns/";
const V = "dn3"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["lookup", "Follow a name"], ["seen", "Who can read it"], ["faked", "How it is faked"], ["mail", "Mail"], ["hidden", "Hidden messages"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="dns-view" data-view="${id}" aria-labelledby="dns-title-${id}" hidden>
            <h2 class="visually-hidden" id="dns-title-${id}">${title}</h2>
            ${inside}
          </section>`;
/** A row of buttons, one of them pressed. */
const pick = (name, part, items) => `<div class="dns-pick" data-pick="${part}"><h3 id="dns-${part}">${name}</h3><div role="group" aria-labelledby="dns-${part}" data-part="${part}">${items.map(([id, label, more]) => `<button type="button" data-id="${id}" aria-pressed="false">${label}${more ? `<small>${more}</small>` : ""}</button>`).join("")}</div></div>`;
const flip = (part, name, what) => `<button type="button" class="dns-switch" data-part="${part}" aria-pressed="false">${name}${what ? `<small>${what}</small>` : ""}</button>`;
const lines = '<svg data-part="lines" aria-hidden="true"></svg>';
const column = (id) => LINE.findIndex((one) => one.id === id) + 1;

const VIEWS = [
  view("lookup", "Follow a name", `<div class="dns-choices">${pick("Which name?", "names", NAMES.map((one) => [one.id, one.name, one.what]))}${pick("Who asked for it before you?", "before", BEFORE)}${pick("How long ago?", "ago", AGO)}</div>
            <div class="dns-lookup">
              <div class="dns-map" data-part="map">
                ${lines}
                <div class="dns-box" data-box="you"><h3>Your computer</h3><p>What it remembers</p><ul data-part="yours"></ul></div>
                <div class="dns-box" data-box="resolver"><h3>The resolver</h3><p>What it remembers</p><ul data-part="shared"></ul></div>
                <div class="dns-servers">${ZONES.map((one) => `<div class="dns-box is-server" data-box="${one.id}"><h3>${one.name}</h3><p>${one.what}</p></div>`).join("")}</div>
              </div>
              <div class="dns-told">
                <div aria-live="polite"><h3 class="dns-title" data-part="title">Three servers are asked</h3><p data-part="say"></p></div>
                <ol class="dns-steps" data-part="steps"></ol>
                <p class="dns-point" data-part="more"></p>
              </div>
            </div>`),
  view("seen", "Who can read it", `<div class="dns-choices">${pick("How do you ask?", "ways", WAYS.map((one) => [one.id, one.name, one.what]))}
              <div class="dns-pick"><h3 id="dns-also">When the browser then goes there</h3><div role="group" aria-labelledby="dns-also">${flip("hello", "Its first message is sealed too", "called Encrypted Client Hello")}${flip("shared", "Many sites share the address", "so it gives nothing away")}</div></div>
            </div>
            <div class="dns-verdict" aria-live="polite"><h3 class="dns-title" data-part="title">Three others know where you went</h3><p data-part="say"></p></div>
            <div class="dns-pass" data-part="pass"></div>
            <ul class="dns-key"><li class="is-open">Can be read here</li><li class="is-sealed">Sealed</li><li class="is-fact">It knows this</li></ul>`),
  view("faked", "How it is faked", `<p class="dns-ask">An answer comes to you along this line. Pick the place where a stranger puts in a lie, then what the shop, the resolver and you do about it.</p>
            <div class="dns-line" data-part="line">
              ${LINE.map((one, k) => `<${one.id === "browser" ? "div" : 'button type="button" aria-pressed="false"'} class="dns-spot" data-spot="${one.id}" style="--k:${k + 1}"><b>${one.name}</b><span>${one.what}</span></${one.id === "browser" ? "div" : "button"}>`).join("\n              ")}
              ${GUARDS.map((one) => `<button type="button" class="dns-switch dns-guard${one.id === "padlock" ? " is-low" : ""}" data-guard="${one.id}" style="--from:${column(one.from)};--to:${column(one.to) + 1}" aria-pressed="false">${one.name}<small>${one.what}</small></button>`).join("\n              ")}
              <p class="dns-none" style="--from:${column("computer")}">Nothing here helps your computer. Keep harmful programs out.</p>
            </div>
            <div class="dns-lie" aria-live="polite">
              <div><h3 class="dns-title" data-part="title">${LIES.find((one) => one.id === "network").title}</h3><p class="dns-who">Who gets the lie: <b data-part="who"></b></p><p data-part="say"></p><p data-part="real"></p></div>
              <div class="dns-end" data-part="end"><h3 class="dns-title" data-part="ends">Your browser opens the wrong page</h3><p data-part="why"></p><div data-part="guess" hidden><h4>How hard is it to guess?</h4><p>A false answer has to carry the same number as the question, and come back to the same port. With 7,000 tries a second, an even chance takes:</p><ul class="dns-guess" data-part="odds"></ul></div></div>
            </div>
            <div class="dns-signed">
              <h3 class="dns-title">How signed records catch it</h3>
              ${pick("What does the stranger change?", "changes", TAMPER)}
              <div class="dns-signs">
                <ol class="dns-chain" data-part="chain"></ol>
                <div class="dns-told" aria-live="polite"><h3 data-part="caught">Every signature is good</h3><p data-part="how"></p><p class="dns-point">These are real keys and signatures, made by your browser just now. About four in ten people have a resolver that checks them, and many names are not signed at all.</p></div>
              </div>
            </div>`),
  view("mail", "Mail", `<div class="dns-choices">
              <div class="dns-pick"><h3 id="dns-says">What the shop puts in DNS</h3><div role="group" aria-labelledby="dns-says">${flip("spf", "Which server sends its mail", "called SPF")}${flip("dkim", "The key it signs mail with", "called DKIM")}${flip("news", "One for its newsletter company", "a second DKIM key")}</div></div>
              ${pick("And if a letter fits neither? This is DMARC", "policy", POLICIES)}
            </div>
            <p class="dns-count" data-part="advice" role="status"></p>
            <div class="dns-mail">
              <div><h3>Seven letters arrive</h3><ul class="dns-letters" data-part="letters">${LETTERS.map((one) => `<li><button type="button" data-id="${one.id}" aria-pressed="false"><span>${one.name}<small>${one.real ? "Real" : "Not the shop"}</small></span><strong data-end>Delivered</strong></button></li>`).join("")}</ul></div>
              <div class="dns-told" aria-live="polite">
                <h3 class="dns-title" data-part="title">${LETTERS[0].name}</h3>
                <div class="dns-envelope" data-part="envelope"></div>
                <ul class="dns-checks" data-part="checks"></ul>
                <p data-part="why"></p>
              </div>
            </div>
            <div class="dns-records"><h3>The shop's records, as they stand</h3><ul data-part="records"></ul></div>`),
  view("hidden", "Hidden messages", `<div class="dns-choices">${pick("What is taken?", "loads", LOADS.map(([id, name]) => [id, name]))}${pick("How fast?", "paces", PACES.map(([id, name]) => [id, name]))}</div>
            <div class="dns-hidden">
              <div>
                <h3>One computer, for an hour</h3>
                <div class="dns-heads" aria-hidden="true"><span>Names it asked for, by domain</span>${SIGNS.map((one) => `<span>${one.name}</span>`).join("")}</div>
                <ul class="dns-hour" data-part="hour"></ul>
                <ul class="dns-key"><li class="is-open">A new name</li><li class="is-again">A name it asked for before</li></ul>
                <dl class="dns-signs-key">${SIGNS.map((one) => `<div><dt>${one.name}</dt><dd>${one.what}</dd></div>`).join("")}</dl>
              </div>
              <div class="dns-told" aria-live="polite">
                <h3 class="dns-title" data-part="title">It takes 87 names, and 1 minute</h3>
                <p data-part="say"></p>
                <h3 class="dns-row-name" data-part="row">status-sync.example</h3>
                <p data-part="about"></p>
                <div data-part="names" class="dns-names"></div>
              </div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const here = (id, name) => `<a href="${PATH}#${id}">${name}</a>`;
const cve = (id) => `<a href="/watchfloor/?cve=${id}">${id}</a>`;
const KINDS = [
  ["A and AAAA", "The address of a computer. AAAA is for the longer kind, IPv6."],
  ["CNAME", `Another name for the same thing. The resolver starts again with that one: ${here("lookup-alias", "follow one")}.`],
  ["NS", "Which servers answer for a name. This is how each part of a name points to the next."],
  ["MX", "Which servers take in its mail."],
  ["TXT", `Any words. SPF, DKIM and DMARC are kept here: ${here("mail", "see what they do")}. So are the proofs that cloud companies ask for.`],
  ["SRV", `Where a service is. It is how Windows finds a domain controller, so <a href="/active-directory/">Active Directory</a> does not work without DNS.`],
  ["HTTPS", "How a browser should call a website, and the key for sealing its first message."],
  ["CAA", `Which companies may make a <a href="/certificates/">certificate</a> for the name.`],
  ["DS, DNSKEY and RRSIG", `What a parent says about a key, the key, and a signature: ${here("faked", "see them checked")}.`],
  ["PTR", "The other way round, from an address to a name. Whoever has the address writes it, so it proves nothing."],
  ["SOA", "Who looks after the name, and how long others may remember that something is not there."]
];
const HAPPENED = [
  ["Four resolvers, one flaw", `July 2026, ${cve("CVE-2026-11721")}`, "Resolvers may use one signed answer to work out others. Somebody with a single signed name could plant lies about names next to it. BIND, Unbound, PowerDNS and Knot Resolver were mended together.", here("faked-memory", "The resolver's memory")],
  ["APT28 and small routers", "2025 and 2026", "They changed which resolver the routers gave out. A few people were then sent to a false Outlook sign-in, and it only worked on those who clicked past the browser's warning.", `${here("faked-network", "Your network")}, and <a href="/threat-actors/apt28/">APT28</a>`],
  ["Amazon's cloud", "October 2025", "Two parts of the program that looks after its DNS got in each other's way, and left an empty record for one database. Much of its cloud in one region leans on that database.", here("lookup-typo", "When there is no answer")],
  ["SubdoMailing", "2024", "More than 8,000 forgotten names of well-known brands were taken over and used to send spam, which passed SPF and DMARC.", `${here("faked-record", "The shop's records")} and ${here("mail", "Mail")}`],
  ["Facebook", "October 2021", "A mistake cut its data centres off. Its DNS servers noticed, and took themselves off the internet, as they were built to. Its engineers' own tools needed DNS as well.", here("lookup-site", "Follow a name")],
  ["SolarWinds", "2020", "The back door asked for names that had the victim's own name packed into them. The answers told it whether to go on.", here("hidden", "Hidden messages")],
  ["Sea Turtle", "2017 to 2019", "They got in at the companies that sell and run names, and changed where about 40 organisations pointed. They then got real certificates.", here("faked-account", "The owner's account")],
  ["Part of Amazon's DNS", "April 2018", "For two hours another network said that Amazon's DNS servers were on its side. It answered for one website only, where people keep cryptocurrency.", `${here("faked-road", "The way there")}, and <a href="/internet-weather/">hijacks today</a>`],
  ["Dyn", "October 2016", "A flood of traffic, some of it from cameras and recorders that had been taken over, hit a company that answers for others. Twitter and Spotify were hard to reach, though nothing was wrong with them.", here("lookup-site", "Follow a name")]
];
const DO = [
  ["Guard the account where the name was bought", "Whoever is in it can move your website and your mail, and get a real certificate.", "A second step to sign in, few people, and a lock on the name. For the names that matter most, ask for a registry lock, which takes a call to undo."],
  ["Take the name down before the service", "A name that points to nothing can be taken by the next customer.", "Keep a list of names that point to somebody else's cloud, and look at it every month."],
  ["Let computers ask your own resolver, and no other", "It is the one place to see and stop things. A program that brings its own resolver goes round it.", "Shut ports 53 and 853 to the outside, and block the well-known addresses that do it over HTTPS. Windows 11 can also be told to go only where a trusted resolver has sent it."],
  ["Keep the names that were asked for", "Most break-ins ask for a name sooner or later, and this is where it can be found afterwards.", "Keep who asked, when and for what. Then look for domains that only one computer asks for."],
  ["Say who may send your mail", "Without it, anybody can write as you.", "SPF, then DKIM for everybody who sends for you, then DMARC with <code>p=none</code>. Read the reports for some weeks before you go on."],
  ["Do it for names that send no mail, too", "They are yours, so they look real.", "<code>v=spf1 -all</code> and <code>p=reject</code>. Nothing can be lost, so there is no reason to wait."],
  ["Keep your DNS servers in different places", "If they all go at once, so do you.", "Two companies, or at least two networks. And make sure that you can get at them when your own names do not work."],
  ["Before a move, shorten the time", "Others may remember the old address for as long as you said.", "Set it to five minutes a day or two before, and back to an hour or more when all is well."]
];
const WATCH = [
  ["Long names, never the same twice, that one computer asks for", "Something is being carried out.", `${observer("attack-dns-tunnelling", "DNS tunnelling")} and ${observer("sysmon-22", "Sysmon event 22")}`],
  ["Questions to a resolver that is not yours", "A program that brings its own, or a changed setting.", `${observer("port-53", "Port 53")}, ${observer("port-853", "port 853")} and ${observer("service-encrypted-dns", "encrypted DNS")}`],
  ["A program that has no business on the internet, looking up names", "It may be calling home.", observer("sysmon-22", "Sysmon event 22")],
  ["A router or a server that gives out a resolver you do not know", "Everybody behind it is being sent the wrong way.", `${observer("attack-dhcp-spoofing", "DHCP spoofing")} and ${observer("service-dhcp", "DHCP")}`],
  ["A certificate for your name that you did not ask for", "Somebody controls the name, or a part of it.", '<a href="/certificates/">Certificates</a>'],
  ["Many false answers to one question", "Somebody is guessing.", observer("attack-dns-cache-poisoning", "DNS cache poisoning")],
  ["A letter from your boss that fits neither check", "It is not from your boss.", observer("attack-business-email-compromise", "Business email compromise")]
];
const RFC = (number) => `https://www.rfc-editor.org/rfc/rfc${number}`, MITRE = "https://attack.mitre.org", LEARN = "https://learn.microsoft.com/en-us";
const SOURCES = [
  ["How DNS works (RFC 1034)", RFC(1034)], ["Its messages (RFC 1035)", RFC(1035)], ["Remembering that there is no such name (RFC 2308)", RFC(2308)], ["Asking for no more than is needed (RFC 9156)", RFC(9156)], ["The root's servers", "https://root-servers.org/"], ["The root's own list, with its times", "https://www.internic.net/domain/root.zone"],
  ["Questions over HTTPS (RFC 8484)", RFC(8484)], ["Questions over TLS (RFC 7858)", RFC(7858)], ["Through a relay (RFC 9230)", RFC(9230)], ["Sealing the browser's first message (RFC 9849)", RFC(9849)], ["The HTTPS record (RFC 9460)", RFC(9460)], ["What Cloudflare puts on the outside", "https://developers.cloudflare.com/ssl/edge-certificates/ech/"], ["How Chrome chooses (Chromium)", "https://www.chromium.org/developers/dns-over-https/"], ["Only where a trusted resolver has sent it (Microsoft)", `${LEARN}/windows/security/operating-system-security/network-security/zero-trust-dns/`],
  ["Guessing an answer, with the sums (RFC 5452)", RFC(5452)], ["The flaw of 2008 (CERT/CC)", "https://www.kb.cert.org/vuls/id/800113"], ["Signed records (RFC 4033)", RFC(4033)], ["Their format (RFC 4034)", RFC(4034)], ["The kind of key used here (RFC 6605)", RFC(6605)], ["The root's new key, October 2026 (ICANN)", "https://www.icann.org/en/announcements/details/icann-reports-root-zone-ksk-rollover-completed-as-planned-15-10-2026-en"], ["How many have a resolver that checks (APNIC)", "https://blog.apnic.net/2026/10/21/rolling-the-root-key-what-happened/"], ["Locks on a name (ICANN)", "https://www.icann.org/resources/pages/epp-status-codes-2014-06-16-en"], ["Forgotten names (Microsoft)", `${LEARN}/azure/security/fundamentals/subdomain-takeover`], ["What a certificate company has to check (CA/Browser Forum)", "https://cabforum.org/working-groups/server/baseline-requirements/requirements/"],
  ["SPF (RFC 7208)", RFC(7208)], ["DKIM (RFC 6376)", RFC(6376)], ["DMARC, new in May 2026 (RFC 9989)", RFC(9989)], ["What Gmail asks of senders", "https://support.google.com/a/answer/81126"], ["What Outlook asks of senders", "https://techcommunity.microsoft.com/blog/microsoftdefenderforoffice365blog/strengthening-email-ecosystem-outlook%E2%80%99s-new-requirements-for-high%E2%80%90volume-senders/4399730"],
  ["Letters for five bits (RFC 4648)", RFC(4648)], ["DNS used to carry messages (MITRE ATT&amp;CK)", `${MITRE}/techniques/T1071/004/`], ["Names that are asked for once (Elastic)", "https://www.elastic.co/blog/plight-end-tunnel"], ["Long names, and what looks like them (Elastic)", "https://www.elastic.co/docs/reference/security/prebuilt-rules/rules/network/command_and_control_dns_tunneling_long_labels"], ["Letting out only what has to go (MITRE ATT&amp;CK)", `${MITRE}/mitigations/M1037/`],
  ["Finding a domain controller (Microsoft)", `${LEARN}/troubleshoot/windows-server/networking/verify-srv-dns-records-have-been-created`], ["The CAA record (RFC 8659)", RFC(8659)], ["Servers in different places (RFC 2182)", RFC(2182)],
  ["CVE-2026-11721 in BIND (ISC)", "https://kb.isc.org/docs/cve-2026-11721"], ["The same flaw in Unbound (NLnet Labs)", "https://nlnetlabs.nl/downloads/unbound/CVE-2026-44690.txt"], ["APT28 and routers (NCSC)", "https://www.ncsc.gov.uk/news/apt28-exploit-routers-to-enable-dns-hijacking-operations"], ["Amazon, October 2025", "https://aws.amazon.com/message/101925/"], ["SubdoMailing (Guardio)", "https://guard.io/labs/subdomailing-thousands-of-hijacked-major-brand-subdomains-found-bombarding-users-with-millions"], ["Facebook, October 2021 (Meta)", "https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/"], ["SolarWinds and its names (Mandiant)", "https://cloud.google.com/blog/topics/threat-intelligence/sunburst-additional-technical-details"], ["Sea Turtle (Cisco Talos)", "https://blog.talosintelligence.com/seaturtle/"], ["Amazon's DNS, April 2018 (Cloudflare)", "https://blog.cloudflare.com/bgp-leaks-and-crypto-currencies/"], ["Dyn, October 2016 (Krebs on Security)", "https://krebsonsecurity.com/2016/10/ddos-on-dyn-impacts-twitter-spotify-reddit/"], ["DNSChanger (CSO)", "https://www.csoonline.com/article/533318/data-protection-fbi-disrupts-search-hijack-gang-after-14-million-fraud.html"]
];

const url = `${SITE}${PATH}`;
const description = "How a name becomes an address, drawn: follow one as it is looked up, see who can read it, how answers are faked and what stops it, who may send mail as you, and messages hidden in names.";
const heading = "DNS: how a name is found, read, faked and used";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "DNS", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows, kind = "") => `<table class="dns-table${kind}"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${heading} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${heading}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />
    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="${PATH}dns.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#names">Skip to the drawings</a>
    <div class="page-shell">
      ${renderHeader({ label: "DNS", current: "" })}
      <main class="dns-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">DNS</span></nav>
        <div class="dns" id="names">
          <header class="dns-intro">
            <h1>DNS<span class="signal-stop">.</span></h1>
            <p>Before anything opens, a name has to be turned into an address. Others do that for you, and you believe what they say. So it matters who is asked, who listens, and who answers.</p>
          </header>
          <nav class="dns-tabs" aria-label="DNS">${TABS.map(([id, name]) => `<a href="${PATH}#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="dns-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="dns-below" aria-labelledby="dns-kinds">
          <h2 id="dns-kinds">What a name can say</h2>
          ${table(["Record", "What it holds"], KINDS)}
        </section>
        <section class="dns-below" aria-labelledby="dns-really">
          <h2 id="dns-really">Ones that really happened</h2>
          ${table(["Name", "When", "What it was", "See"], HAPPENED, " is-four")}
        </section>
        <section class="dns-below" aria-labelledby="dns-do">
          <h2 id="dns-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="dns-below" aria-labelledby="dns-watch">
          <h2 id="dns-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="dns-below" aria-labelledby="dns-private">
          <h2 id="dns-private">What is real here</h2>
          <p>The shop and everybody round it are made up, and their names and addresses are set aside for examples. The rules are real: who is asked and for how much, how long each answer is kept, how mail is judged, and how much fits into a name. So are the messages, the keys and the signatures. Two days is what the root gives, and the shop chose the other times. Nothing you do here is sent anywhere, and no name is looked up.</p>
          <details class="dns-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}dns-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "DNS", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("DNS", "How a name is found, read, faked and used, drawn", "", ["domain name system", "name lookup", "dns lookup", "name resolution", "dns security", "domain name", "nameserver"]),
  entry("Follow a name", "Who is asked, in which order, and who remembers", "lookup", ["recursive resolver", "authoritative server", "root server", "dns cache", "ttl", "time to live", "cname", "nxdomain", "negative caching", "qname minimisation"]),
  entry("Who can read which sites you visit", "Your network, your provider, the resolver, a VPN", "seen", ["doh", "dot", "dns over https", "dns over tls", "dns privacy", "oblivious doh", "odoh", "encrypted client hello", "ech", "sni", "vpn privacy"]),
  entry("How a DNS answer is faked", "Six places to put in a lie, and five things that stop it", "faked", ["dns hijacking", "dns spoofing", "dns hijack", "kaminsky", "hosts file", "registrar", "registry lock", "sea turtle", "rogue dns server"]),
  entry("Subdomain takeover", "A forgotten name that somebody else moves into", "faked-record", ["dangling dns", "dangling cname", "subdomailing", "subdomain hijacking"]),
  entry("DNSSEC", "Signed records, checked in your browser", "faked-road", ["dnskey", "rrsig", "ds record", "chain of trust", "signed zone", "ksk", "zsk"]),
  entry("SPF, DKIM and DMARC", "Who may send mail as you, with seven letters to judge", "mail", ["spf", "dkim", "dmarc", "spf dkim dmarc", "email authentication", "email spoofing", "p=reject", "p=none", "alignment", "dmarc policy"]),
  entry("Messages hidden in names", "How much fits, how long it takes, and what shows", "hidden", ["dns exfiltration", "exfiltration over dns", "dns tunnel detection", "base32", "covert channel"])
];

let stale = false;
for (const [file, content] of [["dns/index.html", page], ["dns/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-dns.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`DNS: ${NAMES.length} names, ${WAYS.length} ways to ask, ${LIES.length} lies and ${LETTERS.length} letters${CHECK ? ", up to date" : ""}`);
