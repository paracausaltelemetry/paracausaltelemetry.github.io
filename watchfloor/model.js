// What Watchfloor knows about a vulnerability, with no page and no network, so
// the page, scripts/fetch-watchfloor.mjs and tests/watchfloor share one copy.

const DAY = 24 * 60 * 60 * 1000;

/* ---------- CVE numbers ---------- */
// "cve 2024 3400" and "CVE-2024-3400" are the same thing. Null if it is not one.
export const cveId = (text) => {
  const found = /^\s*cve[\s_-]*(\d{4})[\s_-]+(\d{4,})\s*$/i.exec(text ?? "");
  return found ? `CVE-${found[1]}-${found[2]}` : null;
};
export const cveIdsIn = (text) => [...new Set([...String(text).matchAll(/\bCVE-(\d{4})-(\d{4,})\b/gi)].map((m) => `CVE-${m[1]}-${m[2]}`))];
// The CVE Program keeps one file per CVE, in folders of a thousand.
export const recordUrl = (id) => {
  const [, year, number] = id.split("-");
  return `https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/${year}/${number.slice(0, -3)}xxx/${id}.json`;
};

/* ---------- CISA's list of exploited vulnerabilities ---------- */
export const KEV_URL = "https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json";
const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
export const fromKev = (raw) => ({
  released: raw.dateReleased,
  entries: raw.vulnerabilities.map((v) => ({
    id: v.cveID, vendor: clean(v.vendorProject), product: clean(v.product), name: clean(v.vulnerabilityName), added: v.dateAdded, due: v.dueDate,
    ...(v.knownRansomwareCampaignUse === "Known" ? { ransom: 1 } : {}), text: clean(v.shortDescription)
  })).sort((a, b) => b.added.localeCompare(a.added) || b.id.localeCompare(a.id, "en", { numeric: true }))
});
// CISA's own copy can be newer than the saved one, but has no chance-of-attack scores.
export const mergeKev = (saved, fresh) => {
  const scores = new Map(saved.entries.map((e) => [e.id, e.epss]));
  return { ...saved, released: fresh.released, entries: fresh.entries.map((e) => (scores.get(e.id) === undefined ? e : { ...e, epss: scores.get(e.id) })) };
};

/* ---------- the lists ---------- */
export const productOf = (e) => (e.product.toLowerCase().startsWith(e.vendor.toLowerCase()) ? e.product : [e.vendor, e.product].filter(Boolean).join(" "));
export const longDate = (date, options = { day: "numeric", month: "long", year: "numeric" }) => new Date(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
export const several = (n, one, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
const lower = (entry) => [entry.id, entry.vendor, entry.product, entry.name, entry.text, entry.title, entry.source, entry.about, ...(entry.cves ?? [])].filter(Boolean).join(" ").toLowerCase();
export const daysAgo = (date, now) => Math.floor((Date.parse(now) - Date.parse(date)) / DAY);
// Names in the stack match whole words, so "Go" does not match "Google".
// A dot stays in "node.js" and ".NET" but not at the end of a sentence.
const bare = (text) => ` ${text} `.toLowerCase().replace(/[^\p{L}\p{N}.+#]+/gu, " ").replace(/\.+(?= )/g, "");
export const inStack = (entry, stack) => {
  if (!stack.length) return false;
  const text = bare([entry.vendor, entry.product, entry.name, entry.title, entry.about, entry.vendor ? "" : entry.text].filter(Boolean).join(" "));
  return stack.some((name) => { const words = bare(name); return words.trim() && text.includes(words); });
};
export const pick = (entries, { query = "", days = 0, ransom = false, stack = null, only = null, sort = "new", now, dateOf = (e) => e.added }) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = entries.filter((e) => (!days || daysAgo(dateOf(e), now) < days) && (!ransom || e.ransom) && (!stack || inStack(e, stack)) && (!only || only(e)) && (!words.length || ((text) => words.every((w) => text.includes(w)))(lower(e))));
  return sort === "likely" ? [...found].sort((a, b) => (b.epss ?? -1) - (a.epss ?? -1)) : found;
};
// How many were added in each of the last months, oldest first.
export const byMonth = (entries, now, months = 12) => {
  const [year, month] = now.split("-").map(Number);
  const keys = Array.from({ length: months }, (_, i) => new Date(Date.UTC(year, month - months + i, 1)).toISOString().slice(0, 7));
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const e of entries) if (e.added.slice(0, 7) in counts) counts[e.added.slice(0, 7)] += 1;
  return keys.map((key) => ({ month: key, count: counts[key] }));
};

/* ---------- a CVSS vector in plain words ---------- */
const YES = { H: "Fully", L: "Partly", N: "No" };
const REACH = { N: "Over the network", A: "From the same local network", L: "From the machine itself", P: "By touching the device" };
const LOGIN = { N: "None", L: "An ordinary account", H: "An admin account" };
const QUESTIONS = {
  3: [["AV", "Reached", REACH], ["AC", "Difficulty", { L: "Easy to repeat", H: "Needs the right conditions" }], ["PR", "Login needed", LOGIN], ["UI", "User action", { N: "None", R: "Someone has to be tricked" }], ["C", "Can read data", YES], ["I", "Can change data", YES], ["A", "Can take it offline", YES], ["S", "Spreads further", { C: "Yes, beyond the weak part", U: "No" }]],
  4: [["AV", "Reached", REACH], ["AC", "Difficulty", { L: "Easy to repeat", H: "Has to get past defences" }], ["AT", "Set-up", { N: "Works on any set-up", P: "Needs a certain set-up" }], ["PR", "Login needed", LOGIN], ["UI", "User action", { N: "None", P: "Someone has to be using it", A: "Someone has to be tricked" }], ["VC", "Can read data", YES], ["VI", "Can change data", YES], ["VA", "Can take it offline", YES]]
};
export const explainVector = (vector = "") => {
  const version = /^CVSS:([34])/.exec(vector)?.[1]; if (!version) return [];
  const parts = Object.fromEntries(vector.split("/").slice(1).map((part) => part.split(":")));
  return QUESTIONS[version].flatMap(([key, label, answers]) => (answers[parts[key]] ? [{ label, value: answers[parts[key]] }] : []));
};
export const severity = (score) => (score >= 9 ? "Critical" : score >= 7 ? "High" : score >= 4 ? "Medium" : score > 0 ? "Low" : "None");

/* ---------- a CVE record, as the CVE Program publishes it ---------- */
const httpUrl = (text) => { try { const url = new URL(text); return /^https?:$/.test(url.protocol) ? url.href : null; } catch { return null; } };
const english = (list) => (list ?? []).find((d) => /^en/i.test(d.lang ?? "en"))?.value ?? list?.[0]?.value ?? "";
const NOTHING = /^(n\/a|unspecified|unknown|-|\*|0)?$/i;
const versionText = (v) => {
  const from = NOTHING.test(v.version ?? "") ? "" : ` from ${v.version}`;
  if (v.lessThan && !NOTHING.test(v.lessThan)) return `before ${v.lessThan}${from}`;
  if (v.lessThanOrEqual && !NOTHING.test(v.lessThanOrEqual)) return `up to ${v.lessThanOrEqual}${from}`;
  return from ? v.version : "";
};
export const readRecord = (json) => {
  const cna = json.containers?.cna ?? {}; const adp = json.containers?.adp ?? []; const all = [cna, ...adp];
  // The newest CVSS version wins; between two scores of one version, the vendor's own comes first.
  const scores = all.flatMap((c) => (c.metrics ?? []).flatMap((m) => ["cvssV4_0", "cvssV3_1", "cvssV3_0"].flatMap((key) => (m[key]?.baseScore === undefined ? [] : [{ score: m[key].baseScore, version: m[key].version ?? key.slice(5).replace("_", "."), vector: m[key].vectorString ?? "" }]))));
  const best = scores.sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null;
  const options = all.flatMap((c) => c.metrics ?? []).find((m) => m.other?.type === "ssvc")?.other.content?.options;
  const ssvc = options ? Object.assign({}, ...options) : null;
  const weaknesses = new Map(all.flatMap((c) => c.problemTypes ?? []).flatMap((p) => p.descriptions ?? []).filter((d) => d.cweId).map((d) => [d.cweId, clean(d.description).replace(/^CWE-\d+:?\s*/, "")]));
  const affected = (cna.affected?.length ? cna.affected : adp.flatMap((a) => a.affected ?? [])).map((a) => ({
    name: [a.vendor, a.product].map(clean).filter((x) => !NOTHING.test(x)).join(" "),
    versions: [...new Set((a.versions ?? []).filter((v) => v.status === "affected").map(versionText).filter(Boolean))]
  })).filter((a) => a.name);
  const products = new Map(); for (const a of affected) products.set(a.name, [...new Set([...(products.get(a.name) ?? []), ...a.versions])]);
  const links = new Map(); for (const r of all.flatMap((c) => c.references ?? [])) { const url = httpUrl(r.url); if (url && (!links.has(url) || r.tags?.length)) links.set(url, (r.tags ?? []).filter((t) => /^(vendor-advisory|patch|exploit|mitigation|third-party-advisory|technical-description)$/.test(t))); }
  const worth = (tags) => (tags.some((t) => t === "vendor-advisory" || t === "patch" || t === "mitigation") ? 0 : tags.length ? 1 : 2);
  return {
    id: json.cveMetadata?.cveId, withdrawn: json.cveMetadata?.state === "REJECTED", published: json.cveMetadata?.datePublished?.slice(0, 10), updated: json.cveMetadata?.dateUpdated?.slice(0, 10),
    title: clean(cna.title), text: clean(english(cna.descriptions) || english(cna.rejectedReasons)), score: best?.score ?? null, scoreVersion: best?.version ?? null, vector: best?.vector ?? "",
    exploitation: ssvc?.Exploitation ?? null, automatable: ssvc?.Automatable ?? null,
    weaknesses: [...weaknesses].map(([id, name]) => ({ id, name })), products: [...products].map(([name, versions]) => ({ name, versions })),
    links: [...links].map(([url, tags]) => ({ url, tags })).sort((a, b) => worth(a.tags) - worth(b.tags))
  };
};

/* ---------- what to do about it ---------- */
// EPSS as a reader would say it. The top scores round to 100, but nothing is certain.
export const chance = (epss) => (epss === undefined || epss === null ? null : epss < 1 ? "under 1%" : epss > 99 ? "over 99%" : `${epss}%`);

// A rule of thumb from public facts only: being attacked beats likely to be
// attacked, which beats a high score. Each answer comes with its reason.
export const priority = ({ withdrawn, kev, epss, score, exploitation, automatable }) => {
  if (withdrawn) return { level: "none", title: "Nothing to do", why: "This CVE was withdrawn." };
  if (kev) return { level: "now", title: "Patch now", why: `Attackers are using it${kev.ransom ? ", ransomware groups included" : ""}.` };
  if (exploitation === "active") return { level: "now", title: "Patch now", why: "CISA has seen attackers using it." };
  if (epss >= 50) return { level: "soon", title: "Patch this week", why: `Its chance of being attacked in the next 30 days is ${chance(epss)}.` };
  if (score >= 9 && automatable === "yes") return { level: "soon", title: "Patch this week", why: "It is critical, and attacks on it can be automated." };
  if (epss >= 10) return { level: "watch", title: "Patch soon", why: `Its chance of being attacked in the next 30 days is ${chance(epss)}.` };
  if (score >= 9) return { level: "watch", title: "Patch soon", why: "It is critical, but nobody is known to be using it." };
  if (exploitation === "poc") return { level: "watch", title: "Patch soon", why: "Code that exploits it is public." };
  if (score === null || score === undefined) return { level: "none", title: "Not scored yet", why: "There is no public score to go on. Read the vendor's advisory." };
  return { level: "normal", title: "Normal patching", why: "Nobody is known to be using it, and an attack is unlikely." };
};

/* ---------- taking it elsewhere ---------- */
const oneLine = (text) => clean(text).replace(/([\\`*_[\]<>|])/g, "\\$1");
export const ticket = (record, { kev, epss, url }) => {
  const todo = priority({ ...record, kev, epss });
  return [
    `## ${record.id}: ${oneLine(record.title || kev?.name || record.products[0]?.name || "no title")}`, "",
    `- **Priority:** ${todo.title}. ${todo.why}`,
    `- **Score:** ${record.score === null ? "not scored" : `${record.score} ${severity(record.score)} (CVSS ${record.scoreVersion})`}`,
    ...(epss === undefined || epss === null ? [] : [`- **Chance of attack in 30 days (EPSS):** ${chance(epss)}`]),
    ...(kev ? [`- **On CISA's exploited list since:** ${kev.added}${kev.ransom ? ", used in ransomware attacks" : ""}`] : []),
    ...(record.products.length ? [`- **Affected:** ${record.products.slice(0, 5).map((p) => oneLine(`${p.name}${p.versions.length ? ` (${p.versions.slice(0, 4).join("; ")})` : ""}`)).join(", ")}`] : []),
    "", oneLine(record.text), "", ...record.links.slice(0, 3).map((l) => `- ${l.url}`), `- ${url}`, ""
  ].join("\n");
};
// A cell that starts like a formula would run when the file is opened in a spreadsheet.
const cell = (value) => { const text = String(value ?? ""); return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`; };
export const toCsv = (columns, rows) => `${[columns.map(([name]) => cell(name)), ...rows.map((row) => columns.map(([, value]) => cell(value(row))))].map((line) => line.join(",")).join("\r\n")}\r\n`;

/* ---------- threat reports, from RSS and Atom feeds ---------- */
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
const decode = (text) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => { if (name) return NAMED[name] ?? all; const code = hex ? parseInt(hex, 16) : Number(dec); return code > 31 && code < 0x110000 ? String.fromCodePoint(code) : ""; });
const field = (item, name) => { const found = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(item)?.[1] ?? ""; const raw = /<!\[CDATA\[([\s\S]*?)\]\]>/.exec(found); return raw ? raw[1] : decode(found); };
const plain = (html) => clean(decode(html.replace(/<[^>]*>/g, " ")));
export const readFeed = (xml, { source, host }) => [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].flatMap(([item]) => {
  const url = httpUrl(clean(field(item, "link")) || /<link[^>]*href="([^"]+)"/i.exec(item)?.[1] || "");
  const when = new Date(clean(field(item, "pubDate") || field(item, "published") || field(item, "updated") || field(item, "dc:date")));
  const title = plain(field(item, "title")).slice(0, 220);
  // Only the publisher's own pages: a feed is somebody else's text, so it does not get to choose where links go.
  if (!title || !url?.startsWith("https://") || !(new URL(url).hostname === host || new URL(url).hostname.endsWith(`.${host}`)) || Number.isNaN(when.getTime())) return [];
  return [{ source, title, url, date: when.toISOString().slice(0, 10), cves: cveIdsIn(item).slice(0, 12), words: plain(`${field(item, "title")} ${field(item, "description")} ${field(item, "summary")} ${field(item, "content:encoded")} ${field(item, "content")}`) }];
});
