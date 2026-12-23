// Checks what Watchfloor makes of its sources, on small made-up samples in the
// shape each source uses, and that the saved copies in the repo are usable.
// Run: node tests/watchfloor/run.mjs
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readScores } from "../../scripts/lib/epss.mjs";
import { byMonth, chance, cveId, cveIdsIn, daysAgo, explainVector, fromKev, inStack, mergeKev, pick, priority, productOf, readFeed, readRecord, recordUrl, severity, ticket, toCsv } from "../../watchfloor/model.js";
import * as wall from "../../watchfloor/wall/wall-model.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
let checks = 0; let failures = 0;
const expect = (what, ok) => { checks += 1; if (!ok) { failures += 1; console.error(`  FAIL ${what}`); } };
const same = (what, got, want) => expect(`${what}: got ${JSON.stringify(got)}`, JSON.stringify(got) === JSON.stringify(want));

/* ---------- CVE numbers ---------- */
for (const [typed, id] of [["CVE-2024-3400", "CVE-2024-3400"], [" cve 2024 3400 ", "CVE-2024-3400"], ["cve_2021_44228", "CVE-2021-44228"], ["CVE-2026-1234567", "CVE-2026-1234567"], ["CVE-2024-34", null], ["CVE-2024-3400 exploit", null], ["2024-3400", null], ["", null], [null, null]]) same(`"${typed}"`, cveId(typed), id);
same("CVEs in a text, each once", cveIdsIn("CVE-2024-3400, cve-2024-3400 and CVE-2021-44228."), ["CVE-2024-3400", "CVE-2021-44228"]);
same("where a record is kept", [recordUrl("CVE-2024-3400"), recordUrl("CVE-2026-145459")].map((url) => url.split("/cves/")[1]), ["2024/3xxx/CVE-2024-3400.json", "2026/145xxx/CVE-2026-145459.json"]);

/* ---------- the exploited list ---------- */
const flaw = (cveID, vendorProject, product, dateAdded, more = {}) => ({ cveID, vendorProject, product, dateAdded, dueDate: "2025-04-01", vulnerabilityName: `${vendorProject} ${product} Vulnerability`, shortDescription: `A flaw in\n ${product}.`, knownRansomwareCampaignUse: "Unknown", ...more });
const kev = fromKev({ dateReleased: "2025-03-20T10:00:00Z", vulnerabilities: [flaw("CVE-2025-0999", "Google", "Chrome", "2025-03-18"), flaw("CVE-2025-1000", "Fortinet", "FortiOS", "2025-03-18", { knownRansomwareCampaignUse: "Known" }), flaw("CVE-2024-5000", "The Go Project", "Go", "2025-02-01"), flaw("CVE-2020-1111", "Microsoft", "Exchange Server", "2024-01-15")] });
same("newest first, then by number", kev.entries.map((e) => e.id), ["CVE-2025-1000", "CVE-2025-0999", "CVE-2024-5000", "CVE-2020-1111"]);
expect("ransomware is only marked when it is known, and text is on one line", kev.entries[0].ransom === 1 && !("ransom" in kev.entries[1]) && kev.entries[0].text === "A flaw in FortiOS.");
kev.entries[0].epss = 40; kev.entries[2].epss = 90;
const newer = mergeKev({ ...kev, checked: "then" }, fromKev({ dateReleased: "2025-03-21T10:00:00Z", vulnerabilities: [flaw("CVE-2025-2000", "Cisco", "ASA", "2025-03-21"), flaw("CVE-2025-1000", "Fortinet", "FortiOS", "2025-03-18")] }));
expect("CISA's newer copy keeps the scores already known", newer.entries.length === 2 && newer.entries[0].epss === undefined && newer.entries[1].epss === 40 && newer.checked === "then" && newer.released.startsWith("2025-03-21"));

const now = "2025-03-20T09:00:00Z"; const ids = (options) => pick(kev.entries, { now, ...options }).map((e) => e.id.slice(4));
same("days are whole", [daysAgo("2025-03-20", now), daysAgo("2025-03-19", now), daysAgo("2025-03-13", now)], [0, 1, 7]);
same("the last 7 days", ids({ days: 7 }), ["2025-1000", "2025-0999"]);
same("ransomware only", ids({ ransom: true }), ["2025-1000"]);
same("every word must match", [ids({ query: "forti flaw" }), ids({ query: "forti chrome" }), ids({ query: "CVE-2020-1111" })], [["2025-1000"], [], ["2020-1111"]]);
same("most likely first, unscored last", ids({ sort: "likely" }), ["2024-5000", "2025-1000", "2025-0999", "2020-1111"]);
expect("sorting leaves the list itself alone", kev.entries[0].id === "CVE-2025-1000");
same("a stack matches whole names", [ids({ stack: ["Go"] }), ids({ stack: ["exchange server", "FORTIOS"] }), ids({ stack: ["Exchange Online"] })], [["2024-5000"], ["2025-1000", "2020-1111"], []]);
expect("an empty stack matches nothing, and neither do bare symbols", !inStack(kev.entries[0], []) && !inStack(kev.entries[0], ["--"]));
expect("dots inside a name count", inStack({ title: "A flaw in Node.js, and in .NET." }, [".net"]) && inStack({ title: "Patch Node.js." }, ["node.js"]) && !inStack({ title: "A flaw in ASP.NET" }, [".net"]));
expect("a CVE with no vendor is matched by its text", inStack({ vendor: "", text: "A flaw in Contoso Gateway." }, ["contoso gateway"]) && !inStack({ vendor: "Other", product: "Thing", text: "Works with Contoso Gateway." }, ["contoso gateway"]));
const months = byMonth(kev.entries, "2025-03-20", 12);
same("twelve months, across the new year", [months.length, months[0].month, months.at(-1), months.at(-2).count], [12, "2024-04", { month: "2025-03", count: 2 }, 1]);

/* ---------- scores in words ---------- */
same("a CVSS 3 vector", explainVector("CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:L/A:N").map((x) => x.value), ["Over the network", "Easy to repeat", "None", "Someone has to be tricked", "Fully", "Partly", "No", "Yes, beyond the weak part"]);
same("a CVSS 4 vector", explainVector("CVSS:4.0/AV:L/AC:H/AT:P/PR:H/UI:P/VC:H/VI:N/VA:L/SC:N/SI:N/SA:N").map((x) => x.value), ["From the machine itself", "Has to get past defences", "Needs a certain set-up", "An admin account", "Someone has to be using it", "Fully", "No", "Partly"]);
same("anything else is left out", [explainVector("AV:N/AC:L/Au:N/C:P/I:P/A:P"), explainVector(""), explainVector(undefined)], [[], [], []]);
same("bands", [9, 8.9, 6.9, 3.9, 0].map(severity), ["Critical", "High", "Medium", "Low", "None"]);
same("chances", [undefined, null, 0, 0.4, 12, 99, 100].map(chance), [null, null, "under 1%", "under 1%", "12%", "99%", "over 99%"]);

/* ---------- one record ---------- */
const metric = (key, version, baseScore) => ({ [key]: { version, baseScore, vectorString: `CVSS:${version}/AV:N` } });
const raw = {
  cveMetadata: { cveId: "CVE-2025-1000", state: "PUBLISHED", datePublished: "2025-03-10T00:00:00Z", dateUpdated: "2025-03-12T00:00:00Z" },
  containers: {
    cna: {
      title: "Login  bypass", descriptions: [{ lang: "es", value: "Hola" }, { lang: "en-GB", value: "A login\nbypass." }], metrics: [metric("cvssV3_1", "3.1", 9.8)],
      problemTypes: [{ descriptions: [{ cweId: "CWE-287", description: "CWE-287 Improper Authentication" }, { description: "no number" }] }],
      affected: [{ vendor: "Contoso", product: "Gate", versions: [{ status: "affected", version: "1.0", lessThan: "1.5" }, { status: "affected", version: "2.0", lessThanOrEqual: "2.3" }, { status: "affected", version: "0", lessThan: "0.9" }, { status: "affected", version: "3.1" }, { status: "unaffected", version: "4" }] }, { vendor: "n/a", product: "n/a", versions: [] }],
      references: [{ url: "https://blog.example/post" }, { url: "javascript:alert(1)" }, { url: "https://contoso.example/advisory", tags: ["vendor-advisory", "x_refsource"] }, { url: "not a link" }]
    },
    adp: [{ metrics: [metric("cvssV3_1", "3.1", 7), { other: { type: "ssvc", content: { options: [{ Exploitation: "poc" }, { Automatable: "yes" }] } } }], references: [{ url: "https://blog.example/post", tags: ["exploit"] }] }]
  }
};
const record = readRecord(raw);
same("the basics", [record.id, record.withdrawn, record.published, record.title, record.text], ["CVE-2025-1000", false, "2025-03-10", "Login bypass", "A login bypass."]);
same("the vendor's own score comes before another of the same version", [record.score, record.scoreVersion], [9.8, "3.1"]);
same("CISA's view", [record.exploitation, record.automatable], ["poc", "yes"]);
same("versions in words", record.products, [{ name: "Contoso Gate", versions: ["before 1.5 from 1.0", "up to 2.3 from 2.0", "before 0.9", "3.1"] }]);
same("weaknesses", record.weaknesses, [{ id: "CWE-287", name: "Improper Authentication" }]);
same("only web links, the vendor's first", record.links, [{ url: "https://contoso.example/advisory", tags: ["vendor-advisory"] }, { url: "https://blog.example/post", tags: ["exploit"] }]);
const four = structuredClone(raw); four.containers.adp[0].metrics.unshift(metric("cvssV4_0", "4.0", 8.1)); same("a CVSS 4 score comes before 3.1", [readRecord(four).score, readRecord(four).scoreVersion], [8.1, "4.0"]);
const gone = readRecord({ cveMetadata: { cveId: "CVE-2025-1", state: "REJECTED" }, containers: { cna: { rejectedReasons: [{ lang: "en", value: "Not a flaw." }] } } });
same("a withdrawn CVE says why", [gone.withdrawn, gone.text, gone.score, gone.products, gone.links], [true, "Not a flaw.", null, [], []]);
expect("an empty record does not break the page", readRecord({}).score === null && readRecord({ containers: {} }).title === "");

/* ---------- what to do ---------- */
for (const [facts, title] of [
  [{ withdrawn: true, kev: {}, score: 10 }, "Nothing to do"], [{ kev: {}, score: 4 }, "Patch now"], [{ exploitation: "active", score: 5 }, "Patch now"], [{ epss: 50, score: 5 }, "Patch this week"], [{ score: 9, automatable: "yes" }, "Patch this week"],
  [{ epss: 10, score: 5 }, "Patch soon"], [{ score: 9.1, automatable: "no" }, "Patch soon"], [{ score: 6, exploitation: "poc" }, "Patch soon"], [{ score: null }, "Not scored yet"], [{ score: 7.5, epss: 1, exploitation: "none" }, "Normal patching"]
]) same(JSON.stringify(facts), priority(facts).title, title);
expect("ransomware is part of the reason", /ransomware/.test(priority({ kev: { ransom: 1 } }).why) && !/ransomware/.test(priority({ kev: {} }).why));

const text = ticket({ ...record, text: "Uses <img src=x> and [a](b)." }, { kev: { added: "2025-03-18", ransom: 1 }, epss: 100, url: "https://paracausaltelemetry.com/watchfloor/?cve=CVE-2025-1000" });
expect("a ticket has the decision, the facts and the links", ["## CVE-2025-1000: Login bypass", "Patch now", "9.8 Critical", "over 99%", "2025-03-18, used in ransomware", "before 1.5 from 1.0", "https://contoso.example/advisory", "?cve=CVE-2025-1000"].every((part) => text.includes(part)));
expect("nothing in a ticket turns into markup", text.includes("\\<img src=x\\>") && text.includes("\\[a\\](b)"));
same("a spreadsheet cannot be made to run a formula", toCsv([["A", (r) => r.a], ["B", (r) => r.b]], [{ a: "=1+1", b: 'say "hi"' }, { a: "@x", b: undefined }, { a: "-2", b: "a,b" }]), '"A","B"\r\n"\'=1+1","say ""hi"""\r\n"\'@x",""\r\n"\'-2","a,b"\r\n');

/* ---------- feeds ---------- */
const from = { source: "demo", host: "vendor.example" };
const rss = readFeed(`<rss><channel><title>Feed</title>
  <item><title><![CDATA[Actor <b>uses</b> CVE-2025-1000 &amp; more]]></title><link>https://blog.vendor.example/a</link><pubDate>Tue, 18 Mar 2025 10:00:00 GMT</pubDate><description>&lt;p&gt;Also CVE-2024-5000&lt;/p&gt;</description></item>
  <item><title>Elsewhere</title><link>https://evil.example/a</link><pubDate>Tue, 18 Mar 2025 10:00:00 GMT</pubDate></item>
  <item><title>Lookalike</title><link>https://notvendor.example/a</link><pubDate>Tue, 18 Mar 2025 10:00:00 GMT</pubDate></item>
  <item><title>Script</title><link>javascript:alert(1)</link><pubDate>Tue, 18 Mar 2025 10:00:00 GMT</pubDate></item>
  <item><title>No date</title><link>https://vendor.example/b</link></item></channel></rss>`, from);
same("RSS: only the publisher's own dated pages", rss.map((r) => [r.title, r.url, r.date, r.cves]), [["Actor uses CVE-2025-1000 & more", "https://blog.vendor.example/a", "2025-03-18", ["CVE-2025-1000", "CVE-2024-5000"]]]);
const atom = readFeed(`<feed><entry><title type="html">A &#8220;new&#8221; report</title><link rel="alternate" href="https://vendor.example/c"/><published>2025-03-19T08:00:00Z</published><summary>Text</summary></entry></feed>`, from);
same("Atom works too", atom.map((r) => [r.title, r.url, r.date]), [["A “new” report", "https://vendor.example/c", "2025-03-19"]]);
same("a page that is not a feed gives nothing", readFeed("<html><body>Not found</body></html>", from), []);

/* ---------- EPSS ---------- */
same("only proper CVE numbers and chances are read, as a year becomes a file name", [...readScores("#model_version:v1,score_date:2025-03-19\ncve,epss,percentile\nCVE-2024-3400,0.94321,0.99\nCVE-2025-1000,0.00043,0.1\r\nCVE-2025-1001,8.5e-05,0.1\nCVE-../../evil-1,0.9,0.9\nCVE-2024/../x-3400,0.9,0.9\nCVE-__proto__-3400,0.9,0.9\nCVE-2024-3401,7,0.9\nCVE-2024-3402,,\n")], [["CVE-2024-3400", 94], ["CVE-2025-1000", 0], ["CVE-2025-1001", 0]]);

/* ---------- the copies in the repo ---------- */
const saved = read("watchfloor/data/kev.json"); const latest = read("watchfloor/data/latest.json"); const onSite = read("watchfloor/on-site.json");
const date = /^\d{4}-\d\d-\d\d$/;
expect("the saved exploited list is whole", saved.entries.length > 1500 && Date.parse(saved.checked) > 0 && saved.entries.every((e) => cveId(e.id) === e.id && date.test(e.added) && date.test(e.due) && e.vendor && e.name && e.text) && saved.entries.every((e, i, all) => !i || all[i - 1].added >= e.added));
expect("most of it has a chance of attack", saved.entries.filter((e) => e.epss >= 0 && e.epss <= 100).length > saved.entries.length * 0.9);
expect("the saved criticals are critical", latest.criticals.length && latest.criticals.every((e) => cveId(e.id) === e.id && e.score >= 9 && date.test(e.published) && e.text));
const actors = new Set(read("threat-actors/index.json").actors.map((a) => a.slug));
expect("the saved reports link out safely and name dossiers that exist", latest.reports.length > 20 && latest.reports.every((r) => r.url.startsWith("https://") && r.title && date.test(r.date) && latest.sources[r.source] && r.cves.every((id) => cveId(id) === id) && r.actors.every((slug) => actors.has(slug))));
expect("no report text is kept, only headlines", latest.reports.every((r) => !("words" in r)));
expect("pages listed for a CVE are this site's own", Object.keys(onSite).length > 20 && Object.entries(onSite).every(([id, pages]) => cveId(id) === id && pages.every(([label, href]) => label && href.startsWith("/"))));

/* ---------- the wall screen ---------- */
{
  const at = "2025-03-20T09:00:00Z";
  const e = (id, vendor, product, date, more = {}) => ({ id, vendor, product, name: `${vendor} ${product} SQL Injection Vulnerability`, added: date, due: "2025-04-10", text: "", ...more });
  same("how long ago", ["2025-03-20", "2025-03-19", "2025-03-15", "2025-03-13"].map((d) => wall.ago(d, at)), ["today", "yesterday", "5 days ago", "on 13 March"]);
  same("just after midnight, yesterday is yesterday", wall.ago("2025-03-19", "2025-03-20T00:01:00Z"), "yesterday");
  for (const [name, vendor, product, want] of [
    ["Apple iOS and iPadOS SQL Injection Vulnerability", "Apple", "iOS and iPadOS", "SQL injection"], ["ServiceNow AI Platform Unsafe Reflection Vulnerability", "ServiceNow", "ServiceNow AI Platform", "Unsafe reflection"],
    ["Barracuda Email Security Gateway OS Command Injection Vulnerability", "Barracuda Networks", "Email Security Gateway (ESG)", "OS command injection"], ["Gladinet CentreStack Use of Hard-coded Cryptographic Key Vulnerability", "Gladinet", "CentreStack", "Use of hard-coded cryptographic key"],
    ["Microsoft Windows Server-Side Request Forgery (SSRF) Vulnerability", "Microsoft", "Windows", "Server-side request forgery (SSRF)"], ["Something Else Entirely", "Contoso", "Gate", "Something else entirely"], ["", "Contoso", "Gate", ""]
  ]) same(`the flaw in "${name}"`, wall.flawOf({ name, vendor, product }), want);
  expect("long names are cut at a word", wall.shorten("Cisco Secure Firewall Adaptive Security Appliance (ASA) Software and Secure Firewall", 60) === "Cisco Secure Firewall Adaptive Security Appliance (ASA)…" && wall.shorten("Short", 60) === "Short");
  const real = read("watchfloor/data/kev.json").entries;
  expect("every real name fits, and every real flaw has a kind", real.every((x) => wall.shorten(productOf(x), 60).length <= 61 && wall.flawOf(x).length > 0));

  const entries = [e("CVE-2025-9", "Mitel", "MiCollab", "2025-03-18"), e("CVE-2025-8", "Mitel", "MiCollab", "2025-03-18", { ransom: 1, name: "Mitel MiCollab OS Command Injection Vulnerability" }), e("CVE-2025-7", "Apple", "macOS", "2025-03-17"), e("CVE-2025-6", "Mitel", "MiCollab", "2025-03-01")];
  const groups = wall.group(entries, ["mitel"]);
  same("flaws in one product on one day are one story", groups.map((g) => [g.name, g.entries.length, g.yours, g.ransom]), [["Mitel MiCollab", 2, true, true], ["Apple macOS", 1, false, false], ["Mitel MiCollab", 1, true, false]]);
  same("and are summed up", [wall.say(groups[0]), wall.say(groups[1])], ["2 flaws: SQL injection and OS command injection", "SQL injection"]);
  expect("a quiet week still has something to show", wall.latest([e("CVE-2020-1", "A", "B", "2020-01-01")], [], at).length === 1 && wall.latest([], [], at).length === 0);

  const lists = { kev: { entries }, latest: { sources: { cisa: "CISA" }, criticals: [{ id: "CVE-2025-50", vendor: "Mitel", product: "MiVoice", published: "2025-03-19", score: 9.8, text: "" }, { id: "CVE-2025-9", vendor: "Mitel", product: "MiCollab", published: "2025-03-19", score: 9.9, text: "" }], reports: [{ source: "cisa", title: "Mitel under fire", url: "https://www.cisa.gov/x", date: "2025-03-19", cves: [] }] } };
  const news = wall.stackNews(lists, ["Mitel"], at);
  same("what is yours, most serious first, each once", news.items.map((i) => [i.kind, i.id]), [["attack", "CVE-2025-9"], ["attack", "CVE-2025-8"], ["attack", "CVE-2025-6"], ["critical", "CVE-2025-50"], ["report", "https://www.cisa.gov/x"]]);
  same("the bar", wall.stackLine(news, at), { hit: true, title: "In your stack", text: "Mitel MiCollab: 2 flaws under attack, added 2 days ago, and 1 other product" });
  const calmer = wall.stackNews(lists, ["Mitel"], at, ["CVE-2025-9", "CVE-2025-8", "CVE-2025-50"]);
  expect("marked as seen, the bar goes quiet but the list stays", !wall.stackLine(calmer, at).hit && calmer.items.length === 5);
  expect("a report alone never turns the bar red", !wall.stackLine(wall.stackNews({ ...lists, kev: { entries: [] }, latest: { ...lists.latest, criticals: [] } }, ["Mitel"], at), at).hit);
  expect("no stack, no bar", wall.stackNews(lists, [], at) === null);

  const many = Array.from({ length: 9 }, (_, i) => ({ name: `G${i}`, yours: i === 5 || i === 6 || i === 8 }));
  const rounds = Array.from({ length: 8 }, (_, round) => wall.views({ groups: many, reports: 12, stacked: true, round }));
  expect("every round has the newest flaw first, then every kind of view", rounds.every((r) => r[0].group.name === "G0" && ["flaw", "stack", "reports", "months", "makers"].every((kind) => r.some((v) => v.kind === kind))));
  same("every flaw this week gets its turn", new Set(rounds.flatMap((r) => r.filter((v) => v.group).map((v) => v.group.name))).size, 9);
  for (const [fits, total] of [[5, 111], [3, 111], [4, 7], [1, 2]]) {
    const seen = []; let from = 0; do { seen.push(...Array.from({ length: Math.min(fits, total - from) }, (_, i) => from + i)); from = wall.nextHeadline(from, Math.min(fits, total - from), total); } while (from);
    expect(`no headline is skipped when ${fits} of ${total} fit`, seen.length >= Math.min(15, total) && seen.every((n, i) => n === i));
  }
  expect("nothing is shown twice in a round", rounds.every((r) => { const names = r.filter((v) => v.group).map((v) => v.group.name); return new Set(names).size === names.length; }));
  same("with no stack, reports or flaws", wall.views({ groups: [], reports: 0, stacked: false }).map((v) => v.kind), ["months", "makers"]);

  const month = (name, count) => ({ month: name, count });
  same("a record month", wall.monthsSay([month("2025-01", 4), month("2025-02", 9), month("2025-03", 12)]), { title: "12 added so far in March", note: "Already the busiest month in a year. February had 9." });
  same("an ordinary month", wall.monthsSay([month("2025-01", 14), month("2025-02", 9), month("2025-03", 2)]).note, "February had 9. The busiest month was January, with 14.");
  same("after a record month", wall.monthsSay([month("2025-01", 4), month("2025-02", 9), month("2025-03", 2)]).note, "February had 9, the most in a year.");
  const who = wall.makers(real, "2026-12-23T09:00:00Z");
  expect("the makers are counted over the same months as the chart", who.total === byMonth(real, "2026-12-23").reduce((sum, m) => sum + m.count, 0) && who.rows.length === 8 && who.rows.every((r, i) => !i || r.ids.length <= who.rows[i - 1].ids.length));

  same("what has arrived since", wall.added([{ id: "a" }], [{ id: "b" }, { id: "a" }]).map((x) => x.id), ["b"]);
  same("old data says so", [wall.freshness("2025-03-20T08:00:00Z", at), wall.freshness("2025-03-19T09:00:00Z", at)], [{ late: false, hours: 1 }, { late: true, hours: 24 }]);
  const stack = ["Node.js", "Cisco ASA", "C++, really", "50% & more #1"];
  same("a stack survives the address", wall.stackFrom(wall.stackTo(stack)), ["Node.js", "Cisco ASA", "C++ really", "50% & more #1"]);
  same("other addresses", [wall.stackFrom(""), wall.stackFrom("#x"), wall.stackFrom("#stack="), wall.stackFrom("#stack=a,,a, b ")], [null, null, [], ["a", "b"]]);

  // Every square has its own place, inside the plot, at any size of screen.
  const clear = (places, w, h) => places.every((p) => p.x >= -0.01 && p.y >= -0.01 && p.x + p.size <= w + 0.01 && p.y + p.size <= h + 0.01) && new Set(places.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`)).size === places.length;
  for (const [w, h] of [[1805, 352], [3286, 324], [349, 381], [1284, 55], [280, 20], [3700, 900]]) {
    const { places, cell } = wall.pile(1863, w, h);
    expect(`the pile fits ${w} by ${h}`, places.length === 1863 && clear(places, w, h));
    expect(`and its squares do not touch at ${w} by ${h}`, places.every((p, i) => !i || p.x === places[i - 1].x || p.x - places[i - 1].x >= cell * 0.99));
    for (const upright of [true, false]) { const drawn = wall.bars([20, 0, 53, 1], w, h, upright); expect(`${upright ? "columns" : "rows"} fit ${w} by ${h}`, clear(drawn.flatMap((b) => b.places), w, h) && drawn.map((b) => b.places.length).join() === "20,0,53,1"); }
  }
  expect("the newest square is on top of the last column", (({ places }) => places.at(-1).x === Math.max(...places.map((p) => p.x)))(wall.pile(1863, 1805, 352)));
  expect("nothing to draw is not an error", wall.pile(0, 100, 100).places.length === 0 && wall.pile(5, 0, 0).places.length === 0 && wall.bars([0, 0], 100, 100, true).length === 2);
}

console.log(`Watchfloor: ${checks} checks, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
