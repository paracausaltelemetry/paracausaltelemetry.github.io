import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * One-off, run by hand: turns Natural Earth's 1:50m countries (public domain)
 * into internet-weather/map.json, which says whose land each half degree of
 * the map is. Rows run north to south and west to east from 180 W, and list
 * where each stretch of land starts, where it stops and whose it is. After
 * them come the countries: code, name, the middle of the country and the time
 * zones used there, which is how the page guesses where its reader is.
 * node scripts/build-weather-map.mjs ne_50m_admin_0_countries.geojson
 */
const COLS = 720, NORTH = 84, SOUTH = -56; const ROWS = (NORTH - SOUTH) * 2; const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { features } = JSON.parse(readFileSync(process.argv[2], "utf8"));

// Places Natural Earth keeps apart, or files under its own view of a dispute.
const PART_OF = { Somaliland: "SO", "N. Cyprus": "CY" };
const CRIMEA = (lon, lat) => lon > 32.4 && lon < 36.7 && lat > 44.3 && lat < 46.15; // Ukraine's, as the United Nations has it. Western Sahara is treated the same way below.
// Lands with a code of their own that Natural Earth draws as part of another country. A box
// [west, south, east, north] takes the squares inside it.
const APART = [["GF", "French Guiana", -53.1, 3.9, [-55, 2, -51, 6]], ["GP", "Guadeloupe", -61.4, 16.2, [-62, 15.8, -61, 16.6]], ["MQ", "Martinique", -61, 14.7, [-61.4, 14.3, -60.7, 15]], ["RE", "Réunion", 55.5, -21.1, [55, -21.5, 56, -20.7]], ["YT", "Mayotte", 45.2, -12.8, [44.9, -13.1, 45.4, -12.5]],
  ["GI", "Gibraltar", -5.3, 36.1], ["BQ", "Bonaire", -68.3, 12.2], ["TK", "Tokelau", -171.8, -9.2], ["CX", "Christmas Island", 105.6, -10.5], ["CC", "Cocos Islands", 96.8, -12.2]];
const NAMES = { US: "United States", CN: "China", CZ: "Czechia", BS: "Bahamas", GM: "Gambia", CD: "DR Congo", CG: "Congo", FM: "Micronesia", TL: "Timor-Leste", TR: "Turkey", TF: "French Southern Lands", GS: "South Georgia", AX: "Åland", VI: "US Virgin Islands", CV: "Cape Verde", SH: "St Helena", KN: "St Kitts and Nevis", LC: "St Lucia", VC: "St Vincent and the Grenadines", PM: "St Pierre and Miquelon", BL: "St Barthélemy", MF: "St Martin" };
const RENAMED = [["Asia/Calcutta", "Asia/Kolkata"], ["Asia/Saigon", "Asia/Ho_Chi_Minh"], ["Asia/Katmandu", "Asia/Kathmandu"], ["Asia/Rangoon", "Asia/Yangon"], ["Europe/Kiev", "Europe/Kyiv"], ["Atlantic/Faeroe", "Atlantic/Faroe"], ["America/Godthab", "America/Nuuk"], ["America/Buenos_Aires", "America/Argentina/Buenos_Aires"], ["America/Indianapolis", "America/Indiana/Indianapolis"], ["America/Louisville", "America/Kentucky/Louisville"], ["Pacific/Truk", "Pacific/Chuuk"], ["Pacific/Ponape", "Pacific/Pohnpei"], ["Pacific/Enderbury", "Pacific/Kanton"], ["Africa/Asmera", "Africa/Asmara"], ["America/Coral_Harbour", "America/Atikokan"], ["America/Catamarca", "America/Argentina/Catamarca"], ["America/Cordoba", "America/Argentina/Cordoba"], ["America/Jujuy", "America/Argentina/Jujuy"], ["America/Mendoza", "America/Argentina/Mendoza"]];

const found = new Map(); const shapes = [];
for (const { properties: p, geometry: g } of features) {
  const code = PART_OF[p.NAME] ?? (/^[A-Z]{2}$/.test(p.ISO_A2_EH) ? p.ISO_A2_EH : ""); const parts = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  if (code && code !== "AQ" && !(p.NAME in PART_OF) && (!found.has(code) || p.POP_EST > found.get(code).people)) found.set(code, { code, name: NAMES[code] ?? p.NAME_EN, lon: p.LABEL_X, lat: p.LABEL_Y, people: p.POP_EST });
  shapes.push(...parts.map((rings) => { const ys = rings[0].map(([, y]) => y); return { code, rings, top: Math.max(...ys), foot: Math.min(...ys) }; }));
}
const zonesOf = (code) => { const list = new Intl.Locale(`und-${code}`).getTimeZones?.() ?? []; return [...new Set(list.flatMap((zone) => [zone, ...RENAMED.filter((pair) => pair.includes(zone)).flat()]))].join(" "); };
for (const [code, name, lon, lat] of APART) found.set(code, { code, name, lon, lat });
const countries = [...found.values()].sort((a, b) => a.name.localeCompare(b.name, "en")).map((c) => [c.code, c.name, Math.round(c.lon * 10) / 10, Math.round(c.lat * 10) / 10, zonesOf(c.code)]);
const at = new Map(countries.map(([code], k) => [code, k])); const NOBODY = countries.length;

const grid = new Int16Array(ROWS * COLS).fill(-1);
for (let row = 0; row < ROWS; row += 1) {
  const lat = NORTH - (row + 0.5) / 2;
  for (const { code, rings, top, foot } of shapes) {
    if (lat > top || lat < foot) continue;
    const cuts = [];
    for (const ring of rings) for (let k = 0; k + 1 < ring.length; k += 1) { const [x1, y1] = ring[k], [x2, y2] = ring[k + 1]; if ((y1 > lat) !== (y2 > lat)) cuts.push(x1 + (lat - y1) / (y2 - y1) * (x2 - x1)); }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let col = Math.max(0, Math.ceil((cuts[k] + 180) * 2 - 0.5)); col < COLS && (col + 0.5) / 2 - 180 < cuts[k + 1]; col += 1) grid[row * COLS + col] = at.get(code === "RU" && CRIMEA((col + 0.5) / 2 - 180, lat) ? "UA" : code === "MA" && lat < 27.66 ? "EH" : code) ?? NOBODY;
  }
}
// Too small for the grid: one square of its own, so it can still be picked.
for (const [code, , , , box] of APART) if (box) for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) {
  const lon = (col + 0.5) / 2 - 180, lat = NORTH - (row + 0.5) / 2; if (grid[row * COLS + col] >= 0 && lon > box[0] && lat > box[1] && lon < box[2] && lat < box[3] && grid[row * COLS + col] === at.get("FR")) grid[row * COLS + col] = at.get(code);
}
const seen = new Set(grid); const taken = new Set(); let small = 0;
countries.forEach(([, , lon, lat], k) => { if (!seen.has(k) && lat < NORTH && lat > SOUTH) { let spot = Math.floor((NORTH - lat) * 2) * COLS + Math.floor((lon + 180) * 2); while (taken.has(spot)) spot -= COLS; grid[spot] = k; taken.add(spot); small += 1; } });

const rows = Array.from({ length: ROWS }, (_, row) => { const line = grid.subarray(row * COLS, (row + 1) * COLS); const runs = []; for (let col = 0; col < COLS;) { let end = col + 1; while (end < COLS && line[end] === line[col]) end += 1; if (line[col] >= 0) runs.push(col, end, line[col]); col = end; } return runs; });
const file = `${JSON.stringify({ source: "Natural Earth 1:50m countries, public domain", cols: COLS, north: NORTH, south: SOUTH, countries, rows })}\n`;
writeFileSync(resolve(root, "internet-weather/map.json"), file);
console.log(`Map: ${countries.length} countries (${small} of one square), ${Math.round(file.length / 1024)} KB, ${countries.filter((c) => !c[4]).map((c) => c[1]).join(", ") || "none"} without a time zone`);
