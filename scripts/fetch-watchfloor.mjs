/*
 * Gets what Watchfloor (/watchfloor/) shows: CISA's list of exploited
 * vulnerabilities, new critical CVEs from NVD, EPSS scores and the headlines
 * of a few threat research feeds. Run every three hours by the watchfloor
 * workflow, which keeps the result on its own branch.
 *
 *   node scripts/fetch-watchfloor.mjs [folder]            default: watchfloor/data
 *   node scripts/fetch-watchfloor.mjs [folder] --scores   also a score file per year
 *
 * One source failing never empties a list: its last saved entries stay.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { KEV_URL, fromKev, readFeed } from "../watchfloor/model.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const OUT = resolve(args.find((a) => !a.startsWith("--")) ?? resolve(ROOT, "watchfloor/data"));
const NOW = new Date();
const DAY = 24 * 60 * 60 * 1000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// Research and alerts only. A feed's links must stay on its own site.
const FEEDS = [
  { id: "cisa", name: "CISA", host: "cisa.gov", url: "https://www.cisa.gov/cybersecurity-advisories/all.xml" },
  { id: "ncsc", name: "NCSC UK", host: "ncsc.gov.uk", url: "https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml" },
  { id: "microsoft", name: "Microsoft", host: "microsoft.com", url: "https://www.microsoft.com/en-us/security/blog/feed/" },
  { id: "google", name: "Google", host: "cloud.google.com", url: "https://cloudblog.withgoogle.com/topics/threat-intelligence/rss/" },
  { id: "talos", name: "Cisco Talos", host: "talosintelligence.com", url: "https://blog.talosintelligence.com/rss/" },
  { id: "unit42", name: "Unit 42", host: "paloaltonetworks.com", url: "https://unit42.paloaltonetworks.com/feed/" },
  { id: "dfir", name: "The DFIR Report", host: "thedfirreport.com", url: "https://thedfirreport.com/feed/" },
  { id: "sentinellabs", name: "SentinelLabs", host: "sentinelone.com", url: "https://www.sentinelone.com/labs/feed/" },
  { id: "sekoia", name: "Sekoia", host: "sekoia.com", url: "https://www.sekoia.com/blog/rss.xml" },
  { id: "securelist", name: "Securelist", host: "securelist.com", url: "https://securelist.com/feed/" }
];

const get = async (url, { tries = 3, as = "text" } = {}) => {
  for (let i = 1; ; i += 1) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; feed reader)" }, signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return as === "bytes" ? Buffer.from(await response.arrayBuffer()) : await response[as]();
    } catch (error) {
      if (i >= tries) throw error;
      await new Promise((done) => setTimeout(done, 4000 * i));
    }
  }
};
const saved = (name) => { const file = resolve(OUT, name); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
const problems = [];
const attempt = async (name, work, fallback) => { try { return await work(); } catch (error) { problems.push(`${name}: ${error.message}`); return fallback; } };

/* ---------- each source ---------- */
const oldKev = saved("kev.json"); const oldLatest = saved("latest.json");

const getKev = async () => {
  const fresh = fromKev(await get(KEV_URL, { as: "json" }));
  // The list only grows. A much shorter one is a broken download.
  if (fresh.entries.length < Math.max(1000, (oldKev?.entries.length ?? 0) * 0.9)) throw new Error(`only ${fresh.entries.length} entries`);
  return fresh;
};

// NVD: critical CVEs published in the last 14 days, by either CVSS version.
const getCriticals = async () => {
  const from = new Date(NOW - 14 * DAY).toISOString().replace("Z", ""); const to = NOW.toISOString().replace("Z", "");
  const found = new Map();
  for (const version of ["cvssV3Severity", "cvssV4Severity"]) {
    const page = await get(`https://services.nvd.nist.gov/rest/json/cves/2.0?${version}=CRITICAL&pubStartDate=${from}&pubEndDate=${to}`, { as: "json" });
    if (!Array.isArray(page.vulnerabilities)) throw new Error("not a list of CVEs");
    for (const { cve } of page.vulnerabilities) {
      if (/reject/i.test(cve.vulnStatus)) continue;
      const scores = Object.entries(cve.metrics ?? {}).filter(([key]) => /^cvssMetricV[34]/.test(key)).sort(([a], [b]) => b.localeCompare(a)).flatMap(([, list]) => list.map((m) => m.cvssData.baseScore));
      const product = cve.affected?.flatMap((a) => a.affectedData ?? []).find((a) => a.product);
      const named = (text) => (/^(n\/a|unknown|unspecified)?$/i.test(text ?? "") ? "" : text.trim().slice(0, 80));
      found.set(cve.id, { id: cve.id, published: cve.published.slice(0, 10), score: Math.max(...scores), vendor: named(product?.vendor), product: named(product?.product), text: (cve.descriptions.find((d) => d.lang === "en")?.value ?? "").replace(/\s+/g, " ").trim().slice(0, 420) });
    }
  }
  return [...found.values()].filter((c) => c.score >= 9).sort((a, b) => b.published.localeCompare(a.published) || b.score - a.score || a.id.localeCompare(b.id));
};

const getScores = async () => {
  const text = gunzipSync(await get("https://epss.empiricalsecurity.com/epss_scores-current.csv.gz", { as: "bytes" })).toString("utf8");
  const scores = new Map(text.split("\n").filter((line) => line.startsWith("CVE-")).map((line) => { const [id, score] = line.split(","); return [id, Math.round(Number(score) * 100)]; }));
  if (scores.size < 200_000) throw new Error(`only ${scores.size} scores`);
  return { date: /score_date:(\d{4}-\d\d-\d\d)/.exec(text)?.[1] ?? null, scores };
};

// Which of our own dossiers a report has something to do with. Names have to match exactly,
// because several (GRAPHITE, BAUXITE) are also ordinary words.
const actors = JSON.parse(readFileSync(resolve(ROOT, "threat-actors/index.json"), "utf8")).actors
  .map((a) => ({ slug: a.slug, names: [...new Set([a.name, ...a.designations.map((d) => d.name)].flatMap((name) => name.split(" / ")).filter((name) => /^[\w-]+( [\w-]+){0,2}$/.test(name)).map((name) => name.replace(/ Team$/, "")))] }));
const about = (words) => actors.filter((a) => a.names.some((name) => new RegExp(`(^|[^A-Za-z0-9])${name}($|[^A-Za-z0-9])`).test(words))).map((a) => a.slug);
const getFeed = async (feed) => {
  const reports = readFeed(await get(feed.url), { source: feed.id, host: feed.host });
  if (!reports.length) throw new Error("no reports in the feed");
  const oldest = isoDay(NOW - 60 * DAY); const today = isoDay(NOW.getTime() + DAY);
  return reports.filter((r) => r.date >= oldest && r.date <= today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15)
    .map(({ words, ...report }) => ({ ...report, actors: about(words) }));
};

/* ---------- put together ---------- */
const [kev, criticals, epss, ...feeds] = await Promise.all([
  attempt("CISA KEV", getKev, oldKev), attempt("NVD", getCriticals, oldLatest?.criticals ?? []), attempt("EPSS", getScores, null),
  ...FEEDS.map((feed) => attempt(feed.name, () => getFeed(feed), oldLatest?.reports.filter((r) => r.source === feed.id) ?? []))
]);
if (!kev) { console.error(`Watchfloor: no list of exploited vulnerabilities, so nothing was written.\n  ${problems.join("\n  ")}`); process.exit(1); }

const oldScores = new Map([...(oldKev?.entries ?? []), ...(oldLatest?.criticals ?? [])].map((e) => [e.id, e.epss]));
const scored = (entry) => { const { epss: _, ...rest } = entry; const score = epss ? epss.scores.get(entry.id) : oldScores.get(entry.id); return score === undefined ? rest : { ...rest, epss: score }; };
const known = new Set(kev.entries.map((e) => e.id));
const checked = NOW.toISOString();
const lines = (list) => `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]`;
const write = (name, text) => { const file = resolve(OUT, name); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };

const reports = [...new Map(feeds.flat().map((r) => [r.url, r])).values()].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
write("kev.json", `{"checked":${JSON.stringify(checked)},"released":${JSON.stringify(kev.released)},"scored":${JSON.stringify(epss?.date ?? oldKev?.scored ?? null)},"entries":${lines(kev.entries.map(scored))}}\n`);
write("latest.json", `{"checked":${JSON.stringify(checked)},"sources":${JSON.stringify(Object.fromEntries(FEEDS.map((f) => [f.id, f.name])))},"criticals":${lines(criticals.map((c) => scored(known.has(c.id) ? { ...c, kev: 1 } : c)))},"reports":${lines(reports)}}\n`);
// Every CVE with a 5% chance or more, a file per year: enough to say "under 5%" about the rest.
if (args.includes("--scores") && epss) {
  const years = {};
  for (const [id, score] of epss.scores) if (score >= 5) { const [, year, number] = id.split("-"); (years[year] ??= {})[number] = score; }
  for (const [year, scores] of Object.entries(years)) write(`epss/${year}.json`, `${JSON.stringify(scores)}\n`);
  write("epss/index.json", `${JSON.stringify({ date: epss.date, years: Object.keys(years).sort() })}\n`);
}
for (const problem of problems) console.warn(`  kept the last copy: ${problem}`);
console.log(`Watchfloor: ${kev.entries.length} exploited, ${criticals.length} new criticals, ${reports.length} reports${epss ? `, ${epss.scores.size} scores from ${epss.date}` : ""}.`);
