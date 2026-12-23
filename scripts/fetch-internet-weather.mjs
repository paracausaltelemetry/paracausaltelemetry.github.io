import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DAY, readOutages, readPaths, readPorts, readRoutes, readShares, rowsOf } from "../internet-weather/model.js";

/*
 * Internet weather's two lists. Run every hour by
 * .github/workflows/internet-weather.yml:
 *   node scripts/fetch-internet-weather.mjs <folder>
 *
 * weather.json: outages, blocked web attacks and suspected route hijacks, from
 *   Cloudflare Radar (CC BY-NC 4.0). Needs a key that can read Radar and
 *   nothing else, in RADAR_TOKEN.
 * scans.json: which ports the Internet Storm Center's sensors saw knocked on,
 *   a day at a time (CC BY-NC-SA 4.0). Asked once a day, plus the alert level.
 *   Its API page asks for a way to reach us in the User-Agent, and for five
 *   minutes' quiet after a 429, so any refusal ends its turn until the next run.
 *
 * A part that fails keeps what it had. The job fails only if nothing worked.
 */
const folder = process.argv[2]; if (!folder) { console.error("Say which folder to write to."); process.exit(2); }
const RADAR = "https://api.cloudflare.com/client/v4/radar", STORM = "https://isc.sans.edu/api"; const KEEP = 15, PORTS = 100, PAGE = 100, PAGES = 5;
const now = new Date(); const day = (ms) => new Date(ms).toISOString().slice(0, 10); const rest = (ms) => new Promise((done) => setTimeout(done, Number(process.env.PAUSE ?? ms)));
mkdirSync(folder, { recursive: true });
const read = (name) => { const file = resolve(folder, name); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
const save = (name, value) => { const file = resolve(folder, name); writeFileSync(`${file}.new`, `${JSON.stringify(value)}\n`); renameSync(`${file}.new`, file); };
const problems = []; let worked = 0;
const attempt = async (name, work) => { try { await work(); worked += 1; } catch (error) { problems.push(`${name}: ${error.message}`); } };

/* ---------- Cloudflare Radar ---------- */
const token = (process.env.RADAR_TOKEN ?? "").trim();
const radar = async (path, query) => {
  const answer = await fetch(`${RADAR}/${path}?${new URLSearchParams({ format: "JSON", ...query })}`, { headers: { authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(40_000) });
  const body = await answer.json().catch(() => ({})); if (!answer.ok || body.success !== true) throw new Error(`HTTP ${answer.status} ${(body.errors ?? []).map((e) => e.message).join("; ")}`.trim());
  return body;
};
const weather = { source: "Cloudflare Radar", licence: "CC BY-NC 4.0", ...read("weather.json") }; const at = now.toISOString();
if (!token) problems.push("Radar: there is no RADAR_TOKEN");
else {
  await attempt("outages", async () => { weather.outages = { at, list: readOutages(await radar("annotations/outages", { dateRange: "30d", limit: 200 })) }; });
  await attempt("attacks", async () => {
    const top = "attacks/layer7/top"; const last = { dateRange: "1d" }; const [from, to, paths] = [await radar(`${top}/locations/origin`, { ...last, limit: 100 }), await radar(`${top}/locations/target`, { ...last, limit: 100 }), await radar(`${top}/attacks`, { ...last, limit: 60, limitPerLocation: 10 })];
    const next = { at, from: readShares(from, "origin"), to: readShares(to, "target"), paths: readPaths(paths) }; if (!next.from.length || !next.to.length || !next.paths.length) throw new Error("an empty list"); weather.attacks = next;
  });
  // There are about fifty a day, but a bad day has many more: ask until a page comes back short.
  await attempt("routes", async () => {
    const all = { events: new Map(), asn_info: [] }; let more = true;
    for (let page = 1; more && page <= PAGES; page += 1) {
      const { result } = await radar("bgp/hijacks/events", { dateRange: "1d", minConfidence: 8, page, per_page: PAGE, sortBy: "TIME", sortOrder: "DESC" });
      if (!Array.isArray(result?.events)) throw new Error("no list of route events"); for (const event of result.events) all.events.set(event.id, event); all.asn_info.push(...(result.asn_info ?? [])); more = result.events.length >= PAGE;
    }
    weather.routes = { at, list: readRoutes({ result: { events: [...all.events.values()], asn_info: all.asn_info } }), more };
  });
  if (worked) save("weather.json", weather);
}

/* ---------- the Internet Storm Center ---------- */
const storm = async (path) => {
  const answer = await fetch(`${STORM}/${path}?json`, { headers: { "user-agent": "internet-weather (+https://paracausaltelemetry.com)" }, redirect: "error", signal: AbortSignal.timeout(40_000) });
  if (answer.status !== 200) throw new Error(`HTTP ${answer.status}`); return answer.json();
};
await attempt("scans", async () => {
  const scans = { source: "SANS Internet Storm Center", licence: "CC BY-NC-SA 4.0", days: [], ...read("scans.json") };
  scans.level = String((await storm("infocon")).status ?? "").replace(/[^a-z]/g, "").slice(0, 10); scans.at = at; save("scans.json", scans);
  // A day's reports go on arriving after it ends, so yesterday is asked for from noon.
  const last = now.getTime() - (now.getUTCHours() < 12 ? 2 : 1) * DAY; const have = new Set(scans.days.map((d) => d.day)); const missing = Array.from({ length: KEEP }, (_, k) => day(last - (KEEP - 1 - k) * DAY)).filter((d) => !have.has(d));
  if (!missing.length) return;
  await rest(1500); const totals = new Map(rowsOf(await storm(`dailysummary/${missing[0]}/${missing.at(-1)}`)).map((row) => [row.date, row]));
  try {
    for (const wanted of missing.reverse()) { // the newest first, in case it is cut short
      const total = totals.get(wanted); if (!total) continue;
      await rest(2500); scans.days.push({ day: wanted, sources: Number(total.sources), reports: Number(total.records), ports: readPorts(await storm(`topports/sources/${PORTS}/${wanted}`), wanted) });
    }
  } finally { scans.days = scans.days.sort((a, b) => a.day < b.day ? -1 : 1).slice(-KEEP); save("scans.json", scans); }
});

for (const problem of problems) console.log(`::warning::Internet weather, ${problem}`);
if (!worked) { console.error("Internet weather: nothing could be fetched. The last lists are kept."); process.exit(1); }
console.log(`Internet weather: ${weather.outages?.list.length ?? 0} outages, ${weather.attacks?.paths.length ?? 0} paths, ${weather.routes?.list.length ?? 0} route events, ${read("scans.json")?.days.length ?? 0} days of scans`);
