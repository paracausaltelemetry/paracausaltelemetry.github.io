// Where every satellite is. Pure maths: no page and no network, so the page,
// the fetcher and the tests share it.
//
// The list holds each orbit at one shared moment (`at`). From there a
// satellite goes round its ellipse while the bulge of the Earth slowly turns the
// ellipse. That leaves out small wobbles, so a low satellite is usually within
// about 15 km of where it really is on the day of the list. Lengths are in km
// and angles in radians unless a name says otherwise.

export const EARTH = 6378.137;
const MU = 398600.8, RE = 6378.135, J2 = 1.082616e-3, FLAT = 1 / 298.257223563; // WGS72, as the published orbits use
export const GEO = 42164;
export const DAY = 86_400_000, TAU = Math.PI * 2, RAD = Math.PI / 180;
const turn = (angle) => ((angle % TAU) + TAU) % TAU;

// Size and drift of one orbit, from the published numbers (n in turns a day).
export function drift(n, e, i) {
  const rate = n * TAU / 86400; const c = Math.cos(i); const flat = 1 - e * e;
  const bulge = 0.75 * J2 * RE * RE * (3 * c * c - 1) / flat ** 1.5;
  const first = Math.cbrt(MU / rate ** 2); const d1 = bulge / first ** 2;
  const mean = first * (1 - d1 / 3 - d1 * d1 - 134 / 81 * d1 ** 3); const own = rate / (1 + bulge / mean ** 2);
  const a = Math.cbrt(MU / own ** 2); const pull = 1.5 * J2 * (RE / (a * flat)) ** 2 * own * 86400;
  return { a, node: -pull * c, peri: pull * (2 - 2.5 * Math.sin(i) ** 2) }; // radians a day
}

// Moves the published numbers to another moment, `days` later.
export function carry({ n, slow, e, i, node, peri, mean }, days) {
  const by = drift(n, e, i);
  return { n: n + 2 * slow * days, slow, e, i, node: turn(node + by.node * days), peri: turn(peri + by.peri * days), mean: turn(mean + TAU * (n * days + slow * days * days)) };
}

// The list, as columns of whole numbers: see `pack` in scripts/fetch-space-desk.mjs.
export function unpack(data) {
  const names = data.names.split("\n"); const count = names.length; const at = Date.parse(data.at);
  const column = () => new Float64Array(count);
  const sky = { count, at, checked: data.checked, names, ids: new Int32Array(count), n: column(), slow: column(), e: column(), i: column(), node: column(), peri: column(), mean: column(), a: column(), nodeBy: column(), periBy: column(), index: new Map(), place: new Float32Array(count * 3) };
  const codes = data.owners?.split(" "); if (codes) sky.owner = data.owner.map((n) => codes[n]); // a list from before owners were added has none
  let id = 0;
  for (let k = 0; k < count; k += 1) {
    id += data.id[k]; sky.ids[k] = id; sky.index.set(id, k);
    sky.n[k] = data.n[k] / 1e6; sky.slow[k] = data.slow[k] / 1e7; sky.e[k] = data.e[k] / 1e5; sky.i[k] = data.i[k] / 1e3 * RAD; sky.node[k] = data.node[k] / 1e3 * RAD;
    sky.peri[k] = data.peri[k] / 10 * RAD; sky.mean[k] = data.along[k] / 1e3 * RAD - sky.peri[k];
    const by = drift(sky.n[k], sky.e[k], sky.i[k]); sky.a[k] = by.a; sky.nodeBy[k] = by.node; sky.periBy[k] = by.peri;
  }
  return sky;
}

// The turn of the Earth, as an angle.
export function spin(time) {
  const days = (time - 946_728_000_000) / DAY; // from noon on 1 January 2000
  return turn((280.46061837 + 360.98564736629 * days) * RAD);
}

// Where satellite k is, on axes that turn with the Earth: x through 0 degrees
// east on the equator, z through the north pole. Written into `to` at `o`.
export function locate(sky, k, time, to, o = 0, spun = spin(time)) {
  const days = (time - sky.at) / DAY; const e = sky.e[k];
  const slow = Math.abs(days) > 20 ? 0 : sky.slow[k]; // too old to trust the drag
  const mean = turn(sky.mean[k] + TAU * (sky.n[k] * days + slow * days * days));
  let E = mean + e * Math.sin(mean) * (1 + e * Math.cos(mean));
  if (e > 0.01) for (let step = 0; step < 6; step += 1) { const off = (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E)); E -= off; if (off < 1e-9 && off > -1e-9) break; }
  const x = sky.a[k] * (Math.cos(E) - e); const y = sky.a[k] * Math.sqrt(1 - e * e) * Math.sin(E);
  const peri = sky.peri[k] + sky.periBy[k] * days; const node = sky.node[k] + sky.nodeBy[k] * days - spun;
  const cp = Math.cos(peri), sp = Math.sin(peri), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(sky.i[k]);
  const u = x * cp - y * sp, v = x * sp + y * cp;
  to[o] = u * cn - v * ci * sn; to[o + 1] = u * sn + v * ci * cn; to[o + 2] = v * Math.sin(sky.i[k]);
  return to;
}
export function locateAll(sky, time) {
  const spun = spin(time); for (let k = 0; k < sky.count; k += 1) locate(sky, k, time, sky.place, k * 3, spun);
  return sky.place;
}

// The whole ellipse, as it lies over the Earth at this moment.
export function track(sky, k, time, points = 180) {
  const spun = spin(time); const day = 1 / sky.n[k]; const out = new Float32Array((points + 1) * 3);
  for (let p = 0; p <= points; p += 1) locate(sky, k, time + (p / points) * day * DAY, out, p * 3, spun);
  return out;
}

// Where the Sun stands, as a direction on the same turning axes. Good to about
// a hundredth of a degree, which is far finer than one square of the globe.
export function sun(time) {
  const days = (time - 946_728_000_000) / DAY; const g = (357.529 + 0.98560028 * days) * RAD;
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD; const tilt = (23.439 - 0.00000036 * days) * RAD;
  const x = Math.cos(along), y = Math.cos(tilt) * Math.sin(along), z = Math.sin(tilt) * Math.sin(along); const s = spin(time);
  return [x * Math.cos(s) + y * Math.sin(s), y * Math.cos(s) - x * Math.sin(s), z];
}

// Is it in sunlight, or in the shadow of the Earth?
export function lit([x, y, z], [sx, sy, sz]) {
  const along = x * sx + y * sy + z * sz;
  return along > 0 || Math.hypot(x - along * sx, y - along * sy, z - along * sz) > EARTH;
}

// Latitude, longitude and height above the ground, in degrees and km.
export function over([x, y, z]) {
  const flat = Math.hypot(x, y); const e2 = FLAT * (2 - FLAT); let lat = Math.atan2(z, flat); let n = EARTH;
  for (let step = 0; step < 4; step += 1) { n = EARTH / Math.sqrt(1 - e2 * Math.sin(lat) ** 2); lat = Math.atan2(z + n * e2 * Math.sin(lat), flat); }
  const high = Math.abs(lat) > 1.4 ? z / Math.sin(lat) - n * (1 - e2) : flat / Math.cos(lat) - n;
  return { lat: lat / RAD, lon: Math.atan2(y, x) / RAD, height: high };
}

// A spot on the ground, with its own up, east and north.
export function spot(lat, lon) {
  const p = lat * RAD, l = lon * RAD; const e2 = FLAT * (2 - FLAT); const n = EARTH / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  return {
    lat, lon, at: [n * Math.cos(p) * Math.cos(l), n * Math.cos(p) * Math.sin(l), n * (1 - e2) * Math.sin(p)],
    up: [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)], east: [-Math.sin(l), Math.cos(l), 0], north: [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)]
  };
}
const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
// How it looks from that spot: how high (degrees above the horizon), which way
// (degrees clockwise from north) and how far off (km).
export function look(from, places, o = 0) {
  const x = places[o] - from.at[0], y = places[o + 1] - from.at[1], z = places[o + 2] - from.at[2]; const far = Math.hypot(x, y, z);
  return { high: Math.asin(dot(from.up, x, y, z) / far) / RAD, way: (Math.atan2(dot(from.east, x, y, z), dot(from.north, x, y, z)) / RAD + 360) % 360, far };
}
// Quick yes or no, for counting thousands.
export const above = (from, places, o) => dot(from.up, places[o] - from.at[0], places[o + 1] - from.at[1], places[o + 2] - from.at[2]) > 0;

// The next time it climbs `least` degrees above the horizon there, within a day.
export function nextPass(sky, k, from, time, least = 10, hours = 24) {
  const place = [0, 0, 0]; const high = (t) => look(from, locate(sky, k, t, place)).high; const step = Math.min(60_000, DAY / sky.n[k] / 90); const last = time + hours * 3_600_000;
  if (sky.n[k] < 2) return null; // hangs in the same part of the sky for hours
  let t = time; if (high(t) >= least) return { now: true };
  while (t < last && high(t) < least) t += step;
  if (t >= last) return null;
  let low = t - step, up = t; while (up - low > 500) { const mid = (low + up) / 2; if (high(mid) < least) low = mid; else up = mid; }
  let best = { high: -90 }; let end = up;
  for (; high(end) >= least; end += 10_000) { const seen = look(from, locate(sky, k, end, place)); if (seen.high > best.high) best = { ...seen, at: end }; }
  return { now: false, start: up, end, high: best.high, way: best.way };
}

export const speed = (sky, k, distance) => Math.sqrt(MU * (2 / distance - 1 / sky.a[k])); // km a second
