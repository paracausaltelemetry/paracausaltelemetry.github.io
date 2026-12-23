// Internet weather's rules and words: reading the two sources, working out what
// is unusual, and writing the forecast. No page and no network, so the page,
// the refresh job and the tests all share it.

export const HOUR = 3_600_000, DAY = 24 * HOUR;
export const VIEWS = ["today", "outages", "attacks", "routes", "scans"];

/* ---------- the map ---------- */
export const NARROW = 0.8; // a degree of longitude is drawn this wide against one of latitude, which suits 37 degrees north and south
export function readMap({ cols, north, south, countries, rows }) {
  const of = new Int16Array(cols * rows.length).fill(-1); const size = new Uint32Array(countries.length + 1);
  rows.forEach((runs, row) => { for (let k = 0; k < runs.length; k += 3) { of.fill(runs[k + 2], row * cols + runs[k], row * cols + runs[k + 1]); size[runs[k + 2]] += runs[k + 1] - runs[k]; } });
  const list = countries.map(([code, name, lon, lat, zones], k) => ({ code, name, lon, lat, zones: zones ? zones.split(" ") : [], squares: size[k] }));
  return { cols, rows: rows.length, north, south, of, countries: list, byCode: new Map(list.map((c, k) => [c.code, k])) };
}
export const landAt = (map, lon, lat) => { const col = Math.floor((lon + 180) / 360 * map.cols), row = Math.floor((map.north - lat) / (map.north - map.south) * map.rows); return col < 0 || row < 0 || col >= map.cols || row >= map.rows ? -1 : map.of[row * map.cols + col]; };
export const countryOf = (map, code) => map.countries[map.byCode.get(code)] ?? null;
export const nameOf = (map, code) => countryOf(map, code)?.name ?? code;
const THE = new Set(["US", "GB", "AE", "NL", "PH", "BS", "MV", "SC", "CF", "DO", "KM", "MH", "SB", "KY", "TC", "VG", "VI", "FO", "FK", "CK", "CC", "MP", "IM", "GM"]);
export const inText = (map, code) => `${THE.has(code) ? "the " : ""}${nameOf(map, code)}`;
export const hereFrom = (map, zone) => map.countries.find((c) => zone && c.zones.includes(zone))?.code ?? "";

/* ---------- Cloudflare Radar ---------- */
const CODE = /^[A-Z]{2}$/; const words = (value, most) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
const when = (value) => { if (!value) return null; const text = String(value); const at = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(text) ? text : `${text}Z`); return Number.isFinite(at) ? new Date(at).toISOString().slice(0, 16) + "Z" : null; };
const list = (value, what) => { if (!Array.isArray(value)) throw new Error(`no ${what} in the answer`); return value; };
const network = (asn, name, code) => [Number(asn), words(name, 60), CODE.test(code ?? "") ? code : ""];
export const TYPES = { NATIONWIDE: 3, REGIONAL: 2, NETWORK: 1 };

export function readOutages({ result }) {
  return list(result?.annotations, "outages").filter((o) => o.outage?.outageType in TYPES && (o.eventType ?? "OUTAGE") === "OUTAGE").map((o) => {
    const nets = (o.asnsDetails ?? []).map((n) => network(n.asn, n.name, n.location?.code ?? n.locations?.code)); const places = (o.locations ?? []).filter((code) => CODE.test(code));
    return {
      id: words(o.id, 20), from: when(o.startDate), to: when(o.endDate), where: [...new Set(places.length ? places : nets.map((n) => n[2]).filter(Boolean))], cause: words(o.outage.outageCause, 30) || "UNKNOWN", type: o.outage.outageType,
      scope: words(o.scope, 90), nets: nets.slice(0, 4), text: words(o.description, 400), link: /^https:\/\/[^\s"<>]+$/.test(o.linkedUrl ?? "") ? o.linkedUrl : ""
    };
  }).filter((o) => o.id && o.from && o.where.length);
}
export const readShares = ({ result }, side) => list(result?.top_0, `${side} countries`).map((row) => [row[`${side}CountryAlpha2`], Math.round(Number(row.value) * 100) / 100]).filter(([code, share]) => CODE.test(code ?? "") && share > 0).sort((a, b) => b[1] - a[1]);
export const readPaths = ({ result }) => list(result?.top_0, "paths").map((row) => [row.originCountryAlpha2, row.targetCountryAlpha2, Math.round(Number(row.value) * 100) / 100]).filter(([from, to, share]) => CODE.test(from ?? "") && CODE.test(to ?? "") && share > 0).sort((a, b) => b[2] - a[2]);
export function readRoutes({ result }) {
  const known = new Map((result?.asn_info ?? []).map((n) => [Number(n.asn), n])); const whose = (asn, code) => network(asn, known.get(Number(asn))?.org_name, known.get(Number(asn))?.country_code ?? code);
  return list(result?.events, "route events").filter((e) => e.confidence_score >= 8).map((e) => ({ id: Number(e.id), at: when(e.min_hijack_ts), by: whose(e.hijacker_asn, e.hijacker_country), of: (e.victim_asns ?? []).slice(0, 3).map((asn, k) => whose(asn, e.victim_countries?.[k])), ranges: (e.prefixes ?? []).length, first: words(e.prefixes?.[0], 45), score: e.confidence_score }))
    .filter((e) => e.id && e.at && e.by[0] && e.of.length && e.of.every(([asn]) => asn !== e.by[0])).sort((a, b) => a.at < b.at ? 1 : -1);
}

/* ---------- the Internet Storm Center ---------- */
export const rowsOf = (answer) => Object.entries(answer).filter(([key]) => /^\d+$/.test(key)).map(([, row]) => row);
export function readPorts(answer, day) {
  if (answer.date !== day) throw new Error(`asked for ${day} and was given ${answer.date}`);
  const ports = rowsOf(answer).map((row) => [row.targetport, row.sources, row.targets].map(Number)).filter(([port, sources, targets]) => port > 0 && port < 65_536 && sources > 0 && targets > 0);
  if (ports.length < 50) throw new Error(`only ${ports.length} ports for ${day}`);
  return ports.sort((a, b) => b[1] - a[1]);
}
const median = (values) => { const order = [...values].sort((a, b) => a - b); const mid = order.length >> 1; return order.length % 2 ? order[mid] : (order[mid - 1] + order[mid]) / 2; };
// The last day's busiest ports, each against its own normal share of all the
// addresses seen. Shares, because the number of sensors changes from day to day.
export function readScans(scans, most = 12) {
  const days = scans?.days ?? []; const today = days.at(-1); if (!today) return null;
  const wide = Math.max(...today.ports.map(([, , targets]) => targets)) * 0.3; const past = days.slice(0, -1).filter((d) => d.sources > 0 && d.ports.length);
  const share = (day, port) => (day.ports.find(([p]) => p === port)?.[1] ?? day.ports.at(-1)[1] / 2) / day.sources; // off the end of that day's list: call it half of the last one
  const ports = today.ports.filter(([, , targets]) => targets >= wide).map(([port, sources]) => {
    const usual = past.length >= 5 ? median(past.map((day) => share(day, port))) * today.sources : 0; return { port, sources, usual: Math.round(usual), times: usual ? sources / usual : 1 };
  });
  const rising = past.length >= 5 ? ports.filter((p) => p.times >= 1.5 && p.sources >= Math.max(300, today.sources / 200)).sort((a, b) => b.times - a.times) : [];
  const top = ports.slice(0, most); const odd = rising.find((p) => !top.includes(p)); if (odd) top[top.length - 1] = odd; // always show the biggest riser
  return { day: today.day, sources: today.sources, reports: today.reports, level: scans.level ?? "", ports: top.sort((a, b) => b.sources - a.sources), rising, compared: past.length >= 5 ? past.length : 0 };
}

/* ---------- words ---------- */
export const CAUSES = {
  BLOCKING: "blocking", CABLE_CUT: "a cable cut", CYBERATTACK: "a cyberattack", DNS: "a DNS fault", FIRE: "a fire", GOVERNMENT_DIRECTED: "government order", MAINTENANCE: "maintenance", MECHANICAL: "a mechanical fault", MILITARY_ACTION: "military action", MISCONFIGURATION: "a wrong setting", NATURAL_DISASTER: "a natural disaster",
  NETWORK_PROBLEM: "a network fault", POWER_OUTAGE: "a power cut", SOFTWARE: "a software fault", TECHNICAL_PROBLEM: "a technical fault", UNKNOWN: "", WEATHER: "bad weather"
};
export const because = (cause) => { const why = CAUSES[cause]; return why ? cause === "GOVERNMENT_DIRECTED" ? `by ${why}` : `after ${why}` : "cause not known"; };
export const number = (n) => Math.round(n).toLocaleString("en-GB");
export const percent = (share) => share >= 10 ? `${Math.round(share)}%` : share >= 0.1 ? `${Math.round(share * 10) / 10}%` : "under 0.1%";
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]; export const count = (n) => SMALL[n] ?? number(n);
export const join = (items) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
export const big = (text) => text.charAt(0).toUpperCase() + text.slice(1); const many = (n, one, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;
export const dayName = (at, zone) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: zone });
export const long = (ms) => ms < 90 * 60_000 ? many(Math.max(1, Math.round(ms / 60_000 / 10) * 10), "minute") : ms < 36 * HOUR ? many(Math.round(ms / HOUR), "hour") : many(Math.round(ms / DAY), "day");
export const times = (x) => x >= 9.5 ? `${Math.round(x)} times` : x >= 2.75 ? `${count(Math.round(x))} times` : x >= 1.85 ? "twice" : `${Math.round((x - 1) * 100)}% above`;
export const versus = ({ times: x, usual }) => !usual ? "" : x >= 1.85 ? `${times(x)} its usual` : x >= 1.15 ? `${times(x)} its usual` : x <= 0.85 ? `${Math.round((1 - x) * 100)}% below its usual` : "about its usual";

/* ---------- outages ---------- */
export const isOn = (o, now) => !o.to || Date.parse(o.to) > now;
export function sortOutages(outages, now) {
  const rank = (o) => [isOn(o, now) ? 1 : 0, isOn(o, now) ? TYPES[o.type] : 0, Date.parse(o.to ?? o.from)]; const sorted = [...outages].sort((a, b) => { const x = rank(a), y = rank(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
  return { on: sorted.filter((o) => isOn(o, now)), over: sorted.filter((o) => !isOn(o, now)) };
}
export const span = (o, now) => isOn(o, now) ? `Since ${dayName(o.from)}, ${long(now - Date.parse(o.from))}` : `${dayName(o.from)}, for ${long(Math.max(600_000, Date.parse(o.to) - Date.parse(o.from)))}`;
export const reach = (o) => o.type === "NATIONWIDE" ? "The whole country" : o.type === "NETWORK" ? o.nets[0]?.[1] || o.scope || "One network" : o.scope || "One region";

/* ---------- the forecast ---------- */
// One line for each part of the map, and one for where the reader is.
export function forecast({ weather, scans, map, ports = {}, here = "", now }) {
  const lines = []; const say = (view, head, text) => lines.push({ view, head, text });
  if (weather?.outages) {
    const { on } = sortOutages(weather.outages.list, now); const wide = on.filter((o) => o.type !== "NETWORK"); const places = [...new Map(wide.map((o) => [o.where[0], o])).values()];
    const told = places.slice(0, 3).map((o) => `${inText(map, o.where[0])}${o.where.length > 1 ? ` and ${count(o.where.length - 1)} more` : ""}, ${because(o.cause)}`); const rest = places.length - told.length; const nets = on.length - wide.length;
    say("outages", "Outages", !on.length ? "None reported. Fair." : `${told.length ? `${big(told.join("; "))}${rest ? `; and ${count(rest)} more` : ""}.` : ""}${nets ? ` ${big(many(nets, told.length ? "smaller outage" : "outage"))}, each on a single network.` : ""}`.trim().replace("each on a single network", nets === 1 ? "on a single network" : "each on a single network"));
  }
  if (weather?.attacks) {
    const [a, b] = weather.attacks.from, [c, d] = weather.attacks.to; const pair = (x, y) => join([x, y].filter(Boolean).map(([code]) => inText(map, code)));
    if (a && c) say("attacks", "Attacks", `Strongest out of ${pair(a, b)}. Landing hardest on ${pair(c, d)}.`);
  }
  if (weather?.routes) { const { list: all, more } = weather.routes; const last = all[0]; say("routes", "Routes", last ? `${more ? "Over " : ""}${more ? many(all.length, "suspected hijack") : big(many(all.length, "suspected hijack"))} in the past day. The latest took addresses from ${last.of[0][2] ? `a network in ${inText(map, last.of[0][2])}` : `AS${last.of[0][0]}`}.` : "No suspected hijacks in the past day. Settled."); }
  const read = readScans(scans);
  if (read) {
    const name = (p) => `port ${p.port}${ports[p.port]?.[0] ? ` (${ports[p.port][0]})` : ""}`; const up = read.rising[0];
    say("scans", "Scans", up && up.port === read.ports[0].port ? `Heaviest on ${name(up)}, at ${times(up.times)} its usual.` : `Heaviest on ${name(read.ports[0])}. ${up ? `${big(name(up))} rising, at ${times(up.times)} its usual.` : "Nothing far from its usual."}`);
  }
  const mine = here && map.byCode.has(here) ? reportOn({ weather, map, code: here, now }) : null;
  // Only what was loaded: a missing list is not a quiet day.
  const known = mine ? [weather?.outages ? mine.on.length ? `${many(mine.on.length, "outage")} reported` : "no outages reported" : "", mine.to ? `${percent(mine.to)} of attacks land here` : ""].filter(Boolean) : [];
  if (known.length) say("here", big(inText(map, here)), `${big(known.join(", and "))}.`);
  return lines;
}
export function reportOn({ weather, map, code, now }) {
  const { on, over } = sortOutages((weather?.outages?.list ?? []).filter((o) => o.where.includes(code)), now); const share = (side) => weather?.attacks?.[side].find(([c]) => c === code)?.[1] ?? 0; const rank = (side) => (weather?.attacks?.[side].findIndex(([c]) => c === code) ?? -1) + 1;
  const paths = weather?.attacks?.paths ?? []; const partner = (mine, other) => paths.filter((p) => p[mine] === code && p[other] !== code).slice(0, 3).map((p) => [p[other], p[2]]);
  return { code, name: nameOf(map, code), on, over, from: share("from"), to: share("to"), fromRank: rank("from"), toRank: rank("to"), sends: partner(0, 1), gets: partner(1, 0), routes: (weather?.routes?.list ?? []).filter((e) => e.by[2] === code || e.of.some((n) => n[2] === code)) };
}

/* ---------- how old it is ---------- */
export function age(at, now) {
  const hours = (now - Date.parse(at)) / HOUR; if (!Number.isFinite(hours)) return { text: "", old: true };
  return { text: hours < 1 ? "Refreshed in the last hour" : hours < 36 ? `Refreshed ${many(Math.round(hours), "hour")} ago` : `Last refreshed on ${dayName(at)}`, old: hours > 24 };
}

/* ---------- the streams on the map ---------- */
// A curve from one country to another, bent towards the pole so that streams in
// opposite directions do not lie on top of each other.
export function curve(a, b) {
  let dx = (b.lon - a.lon) * NARROW; const dy = b.lat - a.lat; const across = Math.abs(dx); if (across > 180 * NARROW) dx += dx > 0 ? -360 * NARROW : 360 * NARROW; // the short way, over the edge of the map
  const far = Math.hypot(dx, dy); const lift = Math.min(38, far * 0.28); const aside = lift * 0.3 / (far || 1);
  return { x0: a.lon * NARROW, y0: a.lat, x1: a.lon * NARROW + dx / 2 - dy * aside, y1: a.lat + dy / 2 + dx * aside + lift * (0.35 + 0.45 * across / (across + Math.abs(dy) + 1)), x2: a.lon * NARROW + dx, y2: b.lat, far };
}
export const along = ({ x0, y0, x1, y1, x2, y2 }, t) => { const s = 1 - t; return [s * s * x0 + 2 * s * t * x1 + t * t * x2, s * s * y0 + 2 * s * t * y1 + t * t * y2]; };
