/*
 * Internet weather's rules, words, map and refresh script. Everything from
 * Radar is invented here, in the shape its documentation gives (radar.mjs).
 * node tests/internet-weather/run.mjs
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as model from "../../internet-weather/model.js";
import { answers } from "./radar.mjs";

process.env.TZ = "America/New_York"; // far from UTC, so that a time read as local shows
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../.."); const text = (path) => readFileSync(resolve(ROOT, path), "utf8"); const json = (path) => JSON.parse(text(path));
let checks = 0, failures = 0;
const expect = (name, ok) => { checks += 1; if (!ok) { failures += 1; console.error(`  FAIL ${name}`); } }; const same = (name, got, want) => { checks += 1; if (JSON.stringify(got) !== JSON.stringify(want)) { failures += 1; console.error(`  FAIL ${name}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } }; const fails = (name, work) => { let failed = false; try { work(); } catch { failed = true; } expect(name, failed); };
const { DAY, HOUR } = model; const NOW = Date.parse("2026-12-23T16:00:00Z"); const T = "attacks/layer7/top/";

/* ---------- the map ---------- */
const map = model.readMap(json("internet-weather/map.json")); const ports = json("internet-weather/ports.json"); const at = (lon, lat) => { const k = model.landAt(map, lon, lat); return k < 0 ? "sea" : map.countries[k]?.code ?? "nobody"; };
// Places anyone can look up, all well inside their countries.
for (const [place, lon, lat, code] of [["London", -0.4, 51.6, "GB"], ["Belfast", -6.6, 54.6, "GB"], ["Dublin", -7, 53.3, "IE"], ["Paris", 2.3, 48.8, "FR"], ["Kyiv", 30.5, 50.4, "UA"], ["Simferopol", 34.1, 45, "UA"], ["Tehran", 51.4, 35.7, "IR"], ["Kansas", -98, 38.5, "US"], ["Anchorage", -150, 62, "US"], ["Sydney", 150.5, -33.6, "AU"], ["Nairobi", 36.8, -1.2, "KE"], ["Hargeisa", 44, 9.5, "SO"], ["Laayoune", -13, 27, "EH"], ["Marrakesh", -8, 31.6, "MA"], ["Taipei", 121.4, 24.9, "TW"], ["Hong Kong", 114.1, 22.4, "HK"], ["Singapore", 103.8, 1.35, "SG"], ["Cayenne", -53, 4, "GF"], ["Santiago", -70.6, -33.5, "CL"], ["Oslo", 10, 60.5, "NO"], ["Siberia", 100, 60, "RU"], ["the mid Atlantic", -35, 40, "sea"], ["the Indian Ocean", 80, -20, "sea"]]) same(`${place} is in the right place`, at(lon, lat), code);
expect("every country can be found on the map", map.countries.every((c) => c.squares > 0) && map.countries.length > 230); same("no country is listed twice", new Set(map.countries.map((c) => c.code)).size, map.countries.length);
expect("no name has lost its accents", map.countries.every((c) => /^[\p{L}' .-]+$/u.test(c.name)));
same("the reader's country comes from the clock", ["Europe/London", "America/New_York", "Asia/Kolkata", "Asia/Calcutta", "Europe/Kyiv", "Australia/Perth", "America/Argentina/Buenos_Aires", "Etc/UTC", ""].map((zone) => model.hereFrom(map, zone)), ["GB", "US", "IN", "IN", "UA", "AU", "AR", "", ""]);
same("names in a sentence", ["GB", "FR", "US", "ZZ"].map((code) => model.inText(map, code)), ["the United Kingdom", "France", "the United States", "ZZ"]);

/* ---------- reading Radar ---------- */
const raw = answers(NOW); const weather = { outages: { at: "", list: model.readOutages(raw["annotations/outages"]) }, attacks: { from: model.readShares(raw[`${T}locations/origin`], "origin"), to: model.readShares(raw[`${T}locations/target`], "target"), paths: model.readPaths(raw[`${T}attacks`]) }, routes: { list: model.readRoutes(raw["bgp/hijacks/events"]) } };
{
  const { list } = weather.outages; same("outages kept, without the one on a platform", list.map((o) => o.id), ["901", "902", "903", "904", "905", "906"]); same("an outage", list[2], { id: "903", from: "2026-12-21T16:00Z", to: null, where: ["TZ"], cause: "CABLE_CUT", type: "REGIONAL", scope: "Dar es Salaam", nets: [], text: "An invented outage for the tests.", link: "https://example.org/an-outage" });
  same("only an https link is kept", list[5].link, ""); same("a network's name and country", list[3].nets, [[64496, "Example Cable Co", "US"]]);
  const noPlace = structuredClone(raw["annotations/outages"]); noPlace.result.annotations[3].locations = []; same("an outage with no country uses its network's", model.readOutages(noPlace)[3].where, ["US"]);
  same("shares, biggest first", [weather.attacks.from[0], weather.attacks.to[5], weather.attacks.paths[1]], [["US", 21.43], ["GB", 4.31], ["US", "CN", 3.1]]);
  same("only sure hijacks, newest first", weather.routes.list.map((e) => e.id), [1, 2, 3]); same("a hijack, with its time read as UTC", weather.routes.list[1], { id: 2, at: "2026-12-21T16:00Z", by: [64498, "Example Hosting", "NL"], of: [[64499, "Example University", "ZA"]], ranges: 2, first: "198.51.100.0/24", score: 9 });
  for (const [what, work] of [["outages", () => model.readOutages({ result: {} })], ["shares", () => model.readShares({ result: { top_1: [] } }, "origin")], ["paths", () => model.readPaths({})], ["routes", () => model.readRoutes({ result: null })]]) fails(`${what}: an answer in another shape is refused`, work);
  same("an answer in a slightly different shape loses only the odd rows", model.readShares({ result: { top_0: [{ originCountryAlpha2: "GB", value: "2" }, { originCountryAlpha2: "??", value: "3" }, { value: "1" }, { originCountryAlpha2: "FR", value: "x" }] } }, "origin"), [["GB", 2]]);
}

/* ---------- reading the scans ---------- */
const quiet = (day, times = 1) => ({ day: `2026-12-${String(day).padStart(2, "0")}`, sources: 100_000 * times, reports: 5_000_000, ports: [[443, 20_000 * times, 600], [22, 15_000 * times, 600], [23, 9000 * times, 600], [9999, 8000 * times, 40], [445, 600 * times, 600], [70, 200 * times, 600]] });
{
  const days = [8, 9, 10, 11, 12, 13].map((d) => quiet(d, d % 2 ? 1 : 3)); const today = quiet(14); today.ports[2][1] = 27_000; const read = model.readScans({ level: "green", days: [...days, today] });
  same("a port at three times its usual stands out", [read.rising.map((p) => p.port), read.rising[0].usual, read.rising[0].times], [[23], 9000, 3]); expect("a port only a few sensors saw is left out", !read.ports.some((p) => p.port === 9999));
  same("twice the sensors is not twice the scanning", model.readScans({ days: [...days, quiet(14, 2)] }).ports.map((p) => p.times), [1, 1, 1, 1, 1]); same("too few days to say what is normal", [model.readScans({ days: [quiet(1), today] }).rising, model.readScans({ days: [quiet(1), today] }).ports[0].usual], [[], 0]);
  const fresh = quiet(14); fresh.ports.splice(3, 0, [31337, 5000, 600]); same("a port that was never on the list is rising", model.readScans({ days: [...days, fresh] }).rising[0].port, 31337);
  const many = (extra) => ({ ...quiet(14), ports: [...Array.from({ length: 20 }, (_, k) => [100 + k, 9000 - k * 100, 600]), extra] }); const crowd = [...Array(6)].map(() => many([7000, 700, 600])); same("the biggest riser is always shown", model.readScans({ days: [...crowd, many([7000, 2100, 600])] }).ports.map((p) => p.port).at(-1), 7000);
  same("no days at all", [model.readScans(null), model.readScans({ days: [] })], [null, null]);
  const answer = { ...Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, { rank: k + 1, targetport: k, records: 9, targets: 5, sources: 100 - k }])), date: "2026-12-22", limit: 60 }; const got = model.readPorts(answer, "2026-12-22"); same("port 0 is dropped", [got.length, got[0]], [59, [1, 99, 5]]); fails("another day's answer is refused", () => model.readPorts(answer, "2026-12-21")); fails("a short answer is refused", () => model.readPorts({ 0: answer[0], date: "2026-12-22" }, "2026-12-22"));
}

/* ---------- the forecast ---------- */
{
  const days = [8, 9, 10, 11, 12, 13].map((d) => quiet(d)); const today = quiet(14); today.ports[2][1] = 18_000; const scans = { days: [...days, today] }; const say = (more) => model.forecast({ weather, scans, map, ports, here: "GB", now: NOW, ...more }).map((l) => `${l.head}: ${l.text}`);
  same("the forecast", say(), [
    "Outages: Cuba, after a power cut; Iran, by government order; Tanzania, after a cable cut. One smaller outage, on a single network.", "Attacks: Strongest out of the United States and Germany. Landing hardest on the United States and China.",
    "Routes: Three suspected hijacks in the past day. The latest took addresses from a network in Chile.", "Scans: Heaviest on port 443 (HTTPS). Port 23 (Telnet) rising, at twice its usual.", "The United Kingdom: No outages reported, and 4.3% of attacks land here."
  ]);
  same("a fair day", say({ weather: { outages: { list: [] }, routes: { list: [] } }, scans: { days: [...days, quiet(14)] } }), ["Outages: None reported. Fair.", "Routes: No suspected hijacks in the past day. Settled.", "Scans: Heaviest on port 443 (HTTPS). Nothing far from its usual.", "The United Kingdom: No outages reported."]);
  const flood = quiet(14); flood.ports[2][1] = 27_000; same("the busiest port is the one rising", say({ scans: { days: [...days, flood] } })[3], "Scans: Heaviest on port 23 (Telnet), at three times its usual.");
  same("a list that was cut short says so", say({ weather: { routes: { ...weather.routes, more: true } } })[0], "Routes: Over three suspected hijacks in the past day. The latest took addresses from a network in Chile.");
  same("a missing list is not told as a quiet day", [say({ weather: { attacks: weather.attacks } }).at(-1), say({ weather: { source: "Cloudflare Radar" } }).length], ["The United Kingdom: 4.3% of attacks land here.", 1]);
  same("only the scans came", say({ weather: null }).length, 1); same("nothing came", say({ weather: null, scans: null }), []); same("nobody knows where the reader is", say({ here: "" }).length, 4);
  const five = { outages: { list: ["FR", "DE", "ES", "IT", "PT"].map((code, k) => ({ ...weather.outages.list[0], id: String(k), where: [code] })) } }; expect("a long list is cut short", /; and two more\.$/.test(say({ weather: five })[0]));
  const told = model.reportOn({ weather, map, code: "GB", now: NOW }); same("one country's report", [told.name, told.on.length, told.over.length, told.to, told.toRank, told.from, told.fromRank, told.gets, told.sends, told.routes.length], ["United Kingdom", 0, 1, 4.31, 6, 2.4, 11, [["NL", 1.4], ["IN", 1.1], ["US", 0.9]], [["US", 0.5]], 0]);
  same("a hijack is on both countries' pages", ["NL", "ZA", "FR"].map((code) => model.reportOn({ weather, map, code, now: NOW }).routes.length), [1, 1, 0]);
}

/* ---------- words ---------- */
same("how long", [10 * 60_000, HOUR, 5 * HOUR, 30 * HOUR, 2 * DAY, 19 * DAY].map(model.long), ["ten minutes", "60 minutes", "five hours", "30 hours", "two days", "19 days"]);
same("shares", [21.43, 4.31, 0.4, 0.04].map(model.percent), ["21%", "4.3%", "0.4%", "under 0.1%"]); same("against the usual", [[3, 5], [2, 5], [1.3, 5], [1, 5], [0.6, 5], [12, 5], [1, 0]].map(([times, usual]) => model.versus({ times, usual })), ["three times its usual", "twice its usual", "30% above its usual", "about its usual", "40% below its usual", "12 times its usual", ""]);
same("every cause Radar documents has words", ["BLOCKING", "CABLE_CUT", "CYBERATTACK", "DNS", "FIRE", "GOVERNMENT_DIRECTED", "MAINTENANCE", "MECHANICAL", "MILITARY_ACTION", "MISCONFIGURATION", "NATURAL_DISASTER", "NETWORK_PROBLEM", "POWER_OUTAGE", "SOFTWARE", "TECHNICAL_PROBLEM", "UNKNOWN", "WEATHER"].filter((cause) => !(cause in model.CAUSES)), []); same("a cause nobody has heard of", model.because("SQUIRREL"), "cause not known");
same("when it was", [model.span(weather.outages.list[0], NOW), model.span(weather.outages.list[4], NOW)], ["Since 4 December, 19 days", "17 December, for four hours"]);
same("how old it is", [["2026-12-23T15:40:00Z"], ["2026-12-23T11:00:00Z"], ["2026-12-20T11:00:00Z"], [undefined]].map(([when]) => { const { text: words, old } = model.age(when, NOW); return [words, old]; }), [["Refreshed in the last hour", false], ["Refreshed five hours ago", false], ["Last refreshed on 20 December", true], ["", true]]);

/* ---------- the streams ---------- */
{
  const place = (code) => model.countryOf(map, code); const ends = (a, b) => { const c = model.curve(place(a), place(b)); return [...model.along(c, 0), ...model.along(c, 1)].map((v) => Math.round(v)); }; const of = (code) => [Math.round(place(code).lon * model.NARROW), Math.round(place(code).lat)];
  same("a stream runs from one country to the other", ends("US", "GB"), [...of("US"), ...of("GB")]); const [, , x] = ends("US", "JP"); expect("and goes the short way, over the edge of the map", x < of("US")[0] && x + 360 * model.NARROW - of("JP")[0] < 2); const [out, back] = [["US", "GB"], ["GB", "US"]].map(([a, b]) => model.along(model.curve(place(a), place(b)), 0.5)); expect("two ways between the same places lie apart", Math.hypot(out[0] - back[0], out[1] - back[1]) > 1);
}

/* ---------- the saved lists ---------- */
{
  const saved = json("internet-weather/data/scans.json"); const read = model.readScans(saved); expect("the saved scans are a run of days", saved.days.length >= 10 && saved.days.every((d, k) => !k || Date.parse(d.day) > Date.parse(saved.days[k - 1].day)) && saved.days.every((d) => d.ports.length >= 50 && d.sources > 10_000)); expect("and can be compared", read.compared >= 5 && read.ports.length === 12);
  const file = "internet-weather/data/weather.json"; const real = existsSync(resolve(ROOT, file)) ? text(file) : ""; expect("nothing invented is in the saved lists", !/\b(6449[6-9]|645[01]\d)\b|Example |example\.org/.test(real) && !/invented/.test(real)); if (/"(outages|attacks|routes)":/.test(real)) { const { outages, attacks, routes } = JSON.parse(real); expect("the saved Radar list is whole", Array.isArray(outages.list) && attacks.from.length > 10 && attacks.to.length > 10 && attacks.paths.length > 10 && Array.isArray(routes.list)); }
}

/* ---------- the page ---------- */
const page = text("internet-weather/index.html"); const script = text("internet-weather/weather-page.js"); same("every part the script looks for is on the page", [...new Set([...script.matchAll(/\$\("([\w-]+)"\)/g)].map((m) => m[1]))].filter((id) => !page.includes(`id="${id}"`)), []);
expect("no em dashes", ![page, script, text("internet-weather/model.js"), text("internet-weather/content/ports.json")].some((s) => s.includes("\u2014"))); expect("nothing from outside is written as HTML", !/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(script)); expect("both sources and their licences are on the page", ["radar.cloudflare.com", "isc.sans.edu", "licenses/by-nc/4.0/", "licenses/by-nc-sa/4.0/"].every((s) => page.includes(s)));
same("every file agrees on the version", [...new Set([page, script, text("internet-weather/map.js")].flatMap((s) => [...s.matchAll(/(?:internet-weather\/[\w-]+|\.\/(?:model|map))\.(?:js|css|json)\?v=(\w+)/g)].map((m) => m[1])))].length, 1);

/* ---------- the refresh script ---------- */
{
  const folder = mkdtempSync(join(tmpdir(), "iw-")); const hook = join(folder, "hook.mjs"); const data = join(folder, "data"); const list = (name) => existsSync(join(data, name)) ? JSON.parse(readFileSync(join(data, name), "utf8")) : null; const KEY = "test-key-never-shown";
  const run = ({ radar = "ok(path)", storm = "ok2(path)", key = KEY, start = null } = {}) => {
    rmSync(data, { recursive: true, force: true }); if (start) { spawnSync(process.execPath, ["-e", `require("fs").mkdirSync(${JSON.stringify(data)})`]); for (const [name, value] of Object.entries(start)) writeFileSync(join(data, name), JSON.stringify(value)); }
    writeFileSync(hook, `import { answers } from ${JSON.stringify(new URL("./radar.mjs", import.meta.url).href)}; const all = answers(); const asked = [];
      const reply = (body, status = 200) => new Response(JSON.stringify(body), { status }); const ok = (path) => reply(all[path]); const day = (k) => new Date(Date.now() - k * 86400000).toISOString().slice(0, 10);
      const ok2 = (path) => path === "infocon" ? reply({ status: "green" }) : path.startsWith("dailysummary") ? reply(Array.from({ length: 20 }, (_, k) => ({ date: day(k), records: 9e6, sources: 180000, targets: 900 }))) : reply({ ...Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, { targetport: k + 1, sources: 9000 - k, targets: 400, records: 1 }])), date: path.split("/").at(-1) });
      globalThis.fetch = async (url, options) => { const { hostname, pathname, search } = new URL(url); const path = pathname.replace("/client/v4/radar/", "").replace("/api/", ""); asked.push([hostname, path, search, JSON.stringify(options.headers)]); return hostname === "api.cloudflare.com" ? ${radar} : ${storm}; };
      process.on("exit", () => console.log("ASKED" + JSON.stringify(asked)));`);
    const done = spawnSync(process.execPath, ["--import", `file://${hook.replaceAll("\\", "/").replace(/^(?=\w:)/, "/")}`, resolve(ROOT, "scripts/fetch-internet-weather.mjs"), data], { encoding: "utf8", env: { ...process.env, PAUSE: "0", RADAR_TOKEN: key } }); const [say, asked] = done.stdout.split("ASKED"); return { code: done.status, say: say + done.stderr, asked: JSON.parse(asked) };
  };
  const all = run(); const storm = all.asked.filter(([host]) => host === "isc.sans.edu"), radar = all.asked.filter(([host]) => host === "api.cloudflare.com"); same("a first run", [all.code, radar.length, storm.length, list("scans.json").days.length, list("weather.json").outages.list.length, list("weather.json").attacks.paths.length, list("weather.json").routes.list.length], [0, 5, 17, 15, 6, 25, 3]);
  expect("the key goes to Cloudflare, in a header, and nowhere else", radar.every(([, , search, headers]) => headers.includes(KEY) && !search.includes(KEY)) && storm.every((one) => !one.join().includes(KEY)) && !all.say.includes(KEY) && !JSON.stringify([list("scans.json"), list("weather.json")]).includes(KEY)); expect("SANS is told whose job it is", storm.every(([, , , headers]) => headers.includes("+https://paracausaltelemetry.com") && !headers.includes("@")));
  expect("each file says whose it is", list("scans.json").licence === "CC BY-NC-SA 4.0" && list("weather.json").licence === "CC BY-NC 4.0"); same("nothing half written is left", readdirSync(data).sort(), ["scans.json", "weather.json"]);
  const first = { "scans.json": list("scans.json"), "weather.json": list("weather.json") }; const again = run({ start: first }); same("an hour later, SANS is only asked for its alert level", again.asked.filter(([host]) => host === "isc.sans.edu").map(([, path]) => path), ["infocon"]);
  const kept = { ...first, "weather.json": { ...first["weather.json"], routes: { at: "before", list: [] } } }; const part = run({ start: kept, radar: 'path.startsWith("bgp") ? reply({ success: false, errors: [{ message: "busy" }] }, 500) : ok(path)' }); same("a part that fails keeps what it had", [part.code, list("weather.json").routes.at, list("weather.json").outages.at !== first["weather.json"].outages.at], [0, "before", true]); expect("and says why", /::warning::Internet weather, routes: HTTP 500 busy/.test(part.say));
  const odd = run({ start: kept, radar: 'path.includes("attacks") ? reply({ success: true, result: { top_0: [] } }) : ok(path)' }); same("an empty list of attacks is not believed", [odd.code, list("weather.json").attacks], [0, first["weather.json"].attacks]);
  const paged = (short) => `path.startsWith("bgp") ? (() => { const page = Number(new URL(url).searchParams.get("page")); const [event] = all[path].result.events; const many = page < ${short} ? 100 : 7; return reply({ success: true, result: { ...all[path].result, events: Array.from({ length: many }, (_, k) => ({ ...event, id: page * 1000 + k })) } }); })() : ok(path)`;
  const long = run({ radar: paged(3) }); same("every page of hijacks is asked for", [long.asked.filter(([, path]) => path.startsWith("bgp")).length, list("weather.json").routes.list.length, list("weather.json").routes.more], [3, 207, false]); expect("and only the last day's", long.asked.filter(([, path]) => path.startsWith("bgp")).every(([, , search]) => search.includes("dateRange=1d")));
  const flood = run({ radar: paged(99) }); same("but not for ever", [flood.asked.filter(([, path]) => path.startsWith("bgp")).length, list("weather.json").routes.list.length, list("weather.json").routes.more], [5, 500, true]);
  const none = run({ key: "" }); same("without a key, the scans still come", [none.code, none.asked.some(([host]) => host === "api.cloudflare.com"), list("scans.json").days.length, list("weather.json")], [0, false, 15, null]); expect("and the job says the key is missing", /::warning::.*no RADAR_TOKEN/.test(none.say));
  const busy = run({ storm: 'asked.filter(([host]) => host === "isc.sans.edu").length > 5 ? reply({}, 429) : ok2(path)' }); same("SANS says stop, so it stops, and keeps the days it had", [busy.code, busy.asked.filter(([host]) => host === "isc.sans.edu").length, list("scans.json").days.length], [0, 6, 3]);
  const down = run({ start: first, radar: "reply({}, 503)", storm: "reply({}, 503)" }); same("when nothing works the job fails and the lists stay", [down.code, down.asked.length, list("weather.json"), list("scans.json")], [1, 4, first["weather.json"], first["scans.json"]]);
  rmSync(folder, { recursive: true, force: true });
}

console.log(`Internet weather: ${checks} checks, ${failures} failed`); if (failures) process.exit(1);
