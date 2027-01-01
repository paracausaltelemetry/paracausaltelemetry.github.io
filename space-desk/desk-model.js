// What Space desk says about the satellites: which group each belongs to, what
// is true of each story right now, and how to find one by name. No page here.
import { DAY, EARTH, GEO, RAD, above, lit, locate, look, nextPass, over, speed, sun } from "./orbit.js?v=sd17";

export const FAMILIES = [
  ["starlink", "Starlink"], ["net", "Other networks"], ["nav", "Navigation"], ["watch", "Watching the Earth"], ["ring", "The high ring"], ["rest", "Everything else"]
];
const NAMES = [
  ["starlink", /^STARLINK/],
  ["nav", /^(NAVSTAR|GPS|BEIDOU|QZS|IRNSS|NVS-|CENTISPACE)|GALILEO|GLONASS/],
  ["net", /^(ONEWEB|KUIPER|AMAZON|QIANFAN|HULIANWANG|GUOWANG|O3B|GEESAT|RASSVET|IRIDIUM|GLOBALSTAR|ORBCOMM|GONETS|TIANQI|KINEIS|CONNECTA|LYNK|BLUEBIRD|BLUEWALKER|SPACEBEE|ASTROCAST|FOSSASAT|HOTSAT-?LINK|STARSHIELD)/],
  ["watch", /^(YAOGAN|FLOCK|SKYSAT|ICEYE|JILIN|GAOFEN|CAPELLA|UMBRA|WORLDVIEW|LEGION|GEOEYE|PLEIADES|SPOT|SENTINEL|LANDSAT|NUSAT|HAWK|LEMUR|SUPERVIEW|GAOJING|QPS|STRIX|TIANHUI|IRIDE|GLOBAL-|BRO-|PIESAT|GRUS|CARTOSAT|RESOURCESAT|RISAT|EOS-|KOMPSAT|SAR-?LUPE|COSMO|TERRASAR|TANDEM|PAZ|RADARSAT|RCM|KANOPUS|RESURS|ZIYUAN|ZY-|HAIYANG|HY-|YUNHAI|FENGYUN|NOAA|METEOR-M|METOP|TIANMU|TOMORROW|SUOMI|DMSP|CBERS|AQUA|AURA|TERRA$|GRACE|SWOT|JASON|PELICAN|TANAGER|SATELLOGIC|DRAGONFLY|HYPSO|GHOST|CSO|HELIOS|OFEQ|TIANTUO|LUOJIA|BEIJING|CHAOHU|XIGUANG|SITRO|KONDOR)/]
];
export const inRing = (sky, k) => Math.abs(sky.a[k] - GEO) < 450 && sky.e[k] < 0.05 && sky.i[k] < 20 * RAD;
export function family(sky, k) {
  if (inRing(sky, k)) return "ring";
  return NAMES.find(([, name]) => name.test(sky.names[k]))?.[0] ?? "rest";
}
export function sortFamilies(sky) {
  const keys = FAMILIES.map(([key]) => key); const of = new Uint8Array(sky.count); const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (let k = 0; k < sky.count; k += 1) { const key = family(sky, k); of[k] = keys.indexOf(key); counts[key] += 1; }
  return { of, counts };
}

/* ---------- words ---------- */
export const number = (n) => Math.round(n).toLocaleString("en-GB");
const WAYS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const toward = (way) => WAYS[Math.round(way / 45) % 8];
export const longitude = (lon) => `${Math.abs(lon).toFixed(1)}° ${lon < 0 ? "W" : "E"}`;
export const position = ({ lat, lon }) => `${Math.abs(lat).toFixed(0)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(0)}° ${lon < 0 ? "W" : "E"}`;
export const lap = (minutes) => minutes < 180 ? `${Math.round(minutes)} minutes` : minutes > 1430 && minutes < 1442 ? "23 hours 56 minutes" : `${(minutes / 60).toFixed(1).replace(/\.0$/, "")} hours`;
const SMALL = /^(II|III|IV|VI|VII|GX|KA|EKS|SES|ABS|NSS|ISS|CSS|HST|AMC|USA|GPS|QZS|SDA|FM\d+|PRN)$/;
// CelesTrak writes names in capitals. "EUTELSAT 10B" reads better as "Eutelsat 10B".
const CALLED = { HST: "Hubble Space Telescope", "CSS (TIANHE)": "Tiangong space station", "ISS (ZARYA)": "International Space Station" };
export const nice = (name) => CALLED[name] ?? name.replace(/[A-Z]{4,}/g, (word) => SMALL.test(word) ? word : word[0] + word.slice(1).toLowerCase());
export const clock = (time) => new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const day = (time) => new Date(time).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/* ---------- counting ---------- */
export const matching = (sky, name) => { const found = []; for (let k = 0; k < sky.count; k += 1) if (name.test(sky.names[k])) found.push(k); return found; };
export const ring = (sky) => { const found = []; for (let k = 0; k < sky.count; k += 1) if (inRing(sky, k)) found.push(k); return found; };
export function countAbove(sky, list, from, time) { const at = [0, 0, 0]; return list.filter((k) => above(from, locate(sky, k, time, at), 0)).length; }

// The closest others in the ring: `[k, km]`, nearest first.
export function neighbours(sky, k, time, most = 3) {
  const at = locate(sky, k, time, [0, 0, 0]); const other = [0, 0, 0]; const found = [];
  for (const j of ring(sky)) { if (j === k) continue; locate(sky, j, time, other); found.push([j, Math.hypot(other[0] - at[0], other[1] - at[1], other[2] - at[2])]); }
  return found.sort((a, b) => a[1] - b[1]).slice(0, most);
}

/* ---------- one satellite ---------- */
// What to say about seeing it from the reader's spot.
export function fromHere(sky, k, place, time) {
  const seen = look(place, locate(sky, k, time, [0, 0, 0]));
  if (seen.high > 0) return `${Math.max(1, Math.round(seen.high))}° above the horizon now, in the ${toward(seen.way)}`;
  if (sky.n[k] < 2) return "Below the horizon";
  const next = nextPass(sky, k, place, time);
  if (!next || next.now) return "Not above 10° in the next day";
  const when = new Date(next.start).toDateString() === new Date(time).toDateString() ? clock(next.start) : `${clock(next.start)} tomorrow`;
  return `Next at ${when}, up to ${Math.round(next.high)}° high in the ${toward(next.way)}`;
}
export function describe(sky, k, time) {
  const at = locate(sky, k, time, [0, 0, 0]); const below = over(at);
  return { height: `${number(below.height)} km`, speed: `${number(speed(sky, k, Math.hypot(...at)) * 3600)} km/h`, lap: lap(1440 / sky.n[k]), over: inRing(sky, k) ? `The equator at ${longitude(below.lon)}` : position(below), lat: below.lat, lon: below.lon };
}

/* ---------- the stories ---------- */
export const SETS = { starlink: /^STARLINK/, gps: /^NAVSTAR/, galileo: /GALILEO/, iridium: /^IRIDIUM/ };
export const members = (sky, set) => set === "ring" ? ring(sky) : matching(sky, SETS[set]);
const gone = "It is no longer on the list of working satellites.";

// The live line under each story. `place` is a spot with a name.
export function now(story, sky, place, time) {
  const list = story.set ? members(sky, story.set) : []; const k = story.sat ? sky.index.get(story.sat) : undefined;
  if (story.sat && k === undefined) return gone;
  if (story.set && !list.length) return "None of them are on the list of working satellites.";
  const up = () => countAbove(sky, list, place, time); const at = k === undefined ? null : describe(sky, k, time);
  switch (story.id) {
    case "iss": return `It is ${at.height} up, over ${at.over}. From ${place.name}: ${lower(fromHere(sky, k, place, time))}.`;
    case "fltsatcom-8": return `Still up, and now over the equator at ${longitude(at.lon)}. It is ${look(place, locate(sky, k, time, [0, 0, 0])).high > 0 ? "above" : "below"} the horizon from ${place.name}.`;
    case "iridium": return `${up()} of the ${list.length} Iridium satellites are above ${place.name} now.`;
    case "gps": return `${up()} of the ${list.length} GPS satellites are above ${place.name} now. A receiver needs four.`;
    case "les-5": return lit(locate(sky, k, time, [0, 0, 0]), sun(time)) ? "It is in sunlight now, so it has the power to talk." : "It is in the Earth's shadow now, so it has no power to talk.";
    case "ka-sat": return `Still at work over the equator at ${longitude(at.lon)}.`;
    case "starlink": return `${number(list.length)} are up, ${Math.round(list.length / sky.count * 100)}% of all working satellites. ${number(up())} are above ${place.name} now.`;
    case "anik-f1r": return `It is still up there, over the equator at ${longitude(at.lon)}, drifting ${(sky.i[k] / RAD).toFixed(1)}° north and south each day.`;
    case "luch-5x": { const [[j, km] = []] = neighbours(sky, k, time, 1); return j === undefined ? `Parked at ${longitude(at.lon)}.` : `Its nearest neighbour now is ${nice(sky.names[j])}, about ${number(km < 100 ? Math.max(5, Math.round(km / 5) * 5) : Math.round(km / 50) * 50)} km away.`; }
    case "hotbird": { const near = ring(sky).filter((j) => j !== k && Math.abs(describe(sky, j, time).lon - at.lon) < 0.6).length; return `Parked at ${longitude(at.lon)}, with ${near === 1 ? "one other" : `${near} others`} within half a degree.`; }
    case "galileo": return `${up()} of the ${list.length} Galileo satellites are above ${place.name} now.`;
    case "ring": return `${number(list.length)} working satellites are in the ring. ${number(up())} are above ${place.name} now.`;
    default: throw new Error(`no live line for ${story.id}`);
  }
}
const lower = (text) => text[0].toLowerCase() + text.slice(1);

/* ---------- finding one ---------- */
const ALSO = [[/^HUBBLE/, "HST"], [/^TIANGONG/, "CSS"], [/^GPS/, "NAVSTAR"], [/^SPACESTATION|^INTERNATIONALSPACE/, "ISS"], [/^VIASAT9A|^KASAT/, "EUTELSATKASAT"]];
const squash = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
export function find(sky, words, most = 7) {
  let want = squash(words); if (!want) return [];
  for (const [said, called] of ALSO) if (said.test(want)) want = want.replace(said, called);
  sky.plain ??= sky.names.map(squash);
  const byId = /^\d{1,9}$/.test(want) ? sky.index.get(Number(want)) : undefined; const found = [];
  for (let k = 0; k < sky.count; k += 1) { const at = sky.plain[k].indexOf(want); if (at >= 0 && k !== byId) found.push([sky.plain[k] === want ? -1 : at ? 1 : 0, sky.plain[k].length, k]); }
  found.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return [...(byId === undefined ? [] : [byId]), ...found.map(([, , k]) => k)].slice(0, most);
}

/* ---------- places and age ---------- */
// The nearest listed city to what the browser's clock is set to.
export function guess(places, zone, offset) {
  const exact = places.find((p) => p.zones.includes(zone)); if (exact) return exact;
  const lon = -offset / 4; return places.reduce((best, p) => Math.abs(p.lon - lon) < Math.abs(best.lon - lon) ? p : best);
}
export function age(checked, time) {
  const days = (time - Date.parse(checked)) / DAY;
  return { days, rough: days > 3, text: days < 1 ? "Orbits from today" : days < 2 ? "Orbits from yesterday" : `Orbits from ${Math.floor(days)} days ago${days > 3 ? ", so low satellites may be well off" : ""}` };
}

/* ---------- the camera ---------- */
// Looking at the globe from above (lon, lat): right, up and toward the reader.
export function axes(lon, lat) {
  const l = lon * RAD, p = lat * RAD; const cl = Math.cos(l), sl = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
  return { right: [-sl, cl, 0], up: [-sp * cl, -sp * sl, cp], front: [cp * cl, cp * sl, sp] };
}
// How many pixels a km gets so that the view fits a box of w by h.
export const VIEWS = { low: 1.33, middle: 4.5, ring: 7.05, near: 0.62 };
export const scaleFor = (view, w, h) => Math.min(w, h) / 2 / (VIEWS[view] * EARTH);
// The sky as a disc: overhead in the middle, the horizon at the rim. Looking up
// with north at the top puts east on the left.
export const onDome = ({ high, way }, r) => { const out = r * (1 - high / 90); return [-Math.sin(way * RAD) * out, -Math.cos(way * RAD) * out]; };
