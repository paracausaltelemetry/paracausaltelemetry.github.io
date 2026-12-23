#!/usr/bin/env node
// Draws the made-up town behind Operation Heatmap's window on the homepage
// launcher, and the runs through it. One-off, run by hand: the result is
// js/launcher-town.js. No real place is involved.
//
// The river, the main roads and the park are laid out by hand. Side streets
// then grow from the main roads the way real ones do: they leave at about a
// right angle, bend a little, stop where they meet another street, and some
// just end. The runs are shortest routes along the result.
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOX = [-15, -45, 445, 270]; // left, top, right, bottom: the widest and the tallest window both fit inside
const random = ((a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(Number(process.argv[2]) || 5);
const between = (low, high) => low + random() * (high - low);

/* ---------- laid out by hand ---------- */
// A smooth line through a few points, as points about four apart.
const curve = (stops, closed = false) => {
  const at = (k) => closed ? stops[(k + stops.length) % stops.length] : stops[Math.max(0, Math.min(stops.length - 1, k))]; const out = [];
  for (let k = 0; k < stops.length - (closed ? 0 : 1); k++) {
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; const steps = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    for (let s = 0; s < steps; s++) { const t = s / steps; out.push([0, 1].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t))); }
  }
  if (!closed) out.push(stops.at(-1)); else out.push(out[0]);
  return out;
};
const beside = (line, off) => line.map((p, k) => { const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / d * off, p[1] + (b[0] - a[0]) / d * off]; });

const river = curve([[352, -80], [330, -30], [338, 20], [312, 62], [322, 104], [298, 146], [252, 172], [232, 214], [244, 262], [222, 350]]);
const mains = [
  curve([[-40, 128], [30, 118], [84, 126], [140, 108], [196, 104], [250, 112], [318, 94], [380, 104], [440, 88], [520, 98]]), // the high road, over the bridge
  curve([[120, -80], [128, -20], [116, 40], [140, 108], [150, 158], [136, 214], [152, 270], [146, 350]]), // north to south
  curve([[-40, 30], [20, 44], [70, 30], [116, 40], [176, 26], [236, 40], [286, 18], [336, -4], [400, 6], [520, -26]]),
  curve([[380, 104], [392, 150], [372, 196], [388, 250], [376, 350]]),
  curve([[150, 158], [190, 168], [232, 214], [290, 226], [372, 196], [440, 206], [520, 186]]) // the other bridge
];
const park = curve([[168, 116], [206, 113], [244, 120], [262, 132], [250, 152], [226, 160], [196, 158], [164, 146], [158, 128]], true);
const paths = [
  beside(river, 9).filter(([, y]) => y > -70 && y < 330), // the towpath
  curve([[150, 140], [172, 134], [196, 142], [222, 134], [246, 142], [268, 152], [288, 141]]),
  curve([[196, 104], [198, 122], [196, 142], [204, 156], [206, 176], [204, 192]]),
  curve([[222, 134], [232, 122], [250, 112]]), curve([[172, 134], [178, 118], [180, 105]])
];

/* ---------- grown ---------- */
const lines = [...mains.map((points) => ({ points, kind: "main" })), ...paths.map((points) => ({ points, kind: "path" }))];
const cross = (p, q, r, s) => { const [ax, ay, bx, by] = [q[0] - p[0], q[1] - p[1], s[0] - r[0], s[1] - r[1]]; const d = ax * by - ay * bx; if (Math.abs(d) < 1e-9) return null; const t = ((r[0] - p[0]) * by - (r[1] - p[1]) * bx) / d, u = ((r[0] - p[0]) * ay - (r[1] - p[1]) * ax) / d; return t > 1e-6 && t <= 1 && u >= 0 && u <= 1 ? { t, at: [p[0] + ax * t, p[1] + ay * t] } : null; };
// The nearest place on a line, and how far off it is.
const close = (p, line) => { let best = { d: Infinity }; for (let k = 1; k < line.length; k++) { const [a, b] = [line[k - 1], line[k]]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); const at = [a[0] + dx * t, a[1] + dy * t]; const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d < best.d) best = { d, at }; } return best; };
const away = (p, line) => close(p, line).d;
const inside = (p, ring) => { let odd = false; for (let k = 1; k < ring.length; k++) { const [a, b] = [ring[k - 1], ring[k]]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; };
const off = ([x, y]) => x < BOX[0] || y < BOX[1] || x > BOX[2] || y > BOX[3];

const STEP = 4, ROOM = 12;
const grow = (from, heading, parent, depth) => {
  const points = [from]; const bend = random() < 0.35 ? between(-0.07, 0.07) : between(-0.018, 0.018); const long = depth === 1 ? between(46, 120) : depth === 2 ? between(26, 80) : between(14, 40);
  for (let gone = 0; gone < long; gone += STEP) {
    const p = points.at(-1); heading += bend + between(-0.03, 0.03); let next = [p[0] + Math.cos(heading) * STEP, p[1] + Math.sin(heading) * STEP]; let met = null;
    // Look a little further than one step, so that a street meets the next one instead of stopping just short.
    const reach = [p[0] + Math.cos(heading) * STEP * 2.4, p[1] + Math.sin(heading) * STEP * 2.4];
    for (const line of lines) { if (line === parent && gone === 0) continue; if (line.kind === "path") continue; for (let k = 1; k < line.points.length; k++) { const hit = cross(p, reach, line.points[k - 1], line.points[k]); if (hit && (!met || hit.t < met.t)) met = hit; } }
    if (met) { points.push(met.at); points.met = true; break; }
    if (away(next, river) < 13 || inside(next, park) || away(next, park) < 3) break;
    if (gone >= STEP * 2) { // too near another street to go on: join it if it lies ahead, or end here
      const near = lines.filter((line) => line !== parent && line.kind !== "path").map((line) => close(next, line.points)).filter(({ d }) => d < ROOM).sort((a, b) => a.d - b.d)[0];
      if (near) { const turn = Math.atan2(near.at[1] - p[1], near.at[0] - p[0]) - heading; if (Math.cos(turn) > 0.6) { points.push(near.at); points.met = true; } break; }
    }
    points.push(next); if (off(next)) break;
  }
  return points;
};
let front = mains.map((points) => ({ line: lines.find((l) => l.points === points), depth: 1 }));
while (front.length) {
  const coming = [];
  for (const { line, depth } of front) {
    for (const side of [1, -1]) {
      let wait = between(8, 22);
      for (let k = 1; k < line.points.length - 1; k++) {
        const [a, b] = [line.points[k - 1], line.points[k]]; wait -= Math.hypot(b[0] - a[0], b[1] - a[1]); if (wait > 0) continue;
        wait = depth === 1 ? between(18, 31) : between(18, 34); if (off(b)) continue;
        const heading = Math.atan2(b[1] - a[1], b[0] - a[0]) + side * (Math.PI / 2 + between(-0.12, 0.12));
        const points = grow(b, heading, line, depth); const length = (points.length - 1) * STEP; if (length < (points.met ? 12 : 26)) continue; // no stubs
        const street = { points, kind: "side" }; lines.push(street); if (depth < 4) coming.push({ line: street, depth: depth + 1 });
      }
    }
  }
  front = coming;
}

/* ---------- the runs: shortest ways along the streets, happiest on a path ---------- */
const key = ([x, y]) => `${Math.round(x * 2)},${Math.round(y * 2)}`; const graph = new Map(); const spots = new Map(), wide = new Set();
const link = (a, b, cost, open) => { const [p, q] = [key(a), key(b)]; if (p === q) return; for (const [m, n, at] of [[p, q, a], [q, p, b]]) { if (!graph.has(m)) graph.set(m, new Map()); spots.set(m, spots.get(m) ?? at); if (open) wide.add(m); graph.get(m).set(n, cost * Math.hypot(a[0] - b[0], a[1] - b[1])); } };
const LIKES = { main: 1, side: 1.5, path: 0.6 };
for (const line of lines) for (let k = 1; k < line.points.length; k++) {
  const [a, b] = [line.points[k - 1], line.points[k]]; const cuts = [{ t: 0, at: a }, { t: 1, at: b }]; // cut where anything crosses or joins
  for (const other of lines) { if (other === line) continue; for (let n = 1; n < other.points.length; n++) { const hit = cross(a, b, other.points[n - 1], other.points[n]); if (hit) cuts.push(hit); } for (const end of [other.points[0], other.points.at(-1)]) if (away(end, [a, b]) < 0.6) cuts.push({ t: Math.hypot(end[0] - a[0], end[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), at: end }); }
  cuts.sort((x, y) => x.t - y.t); for (let c = 1; c < cuts.length; c++) link(cuts[c - 1].at, cuts[c].at, LIKES[line.kind], line.kind !== "side");
}
const nearest = ([x, y], k) => [...spots].reduce((best, [id, p]) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < best[1] && (k === 0 || wide.has(id)) && graph.get(id).size > 1 ? [id, d] : best; }, ["", Infinity])[0];
const way = (from, to, used) => {
  const cost = new Map([[from, 0]]), before = new Map(), open = new Set([from]);
  while (open.size) { let at = null; for (const id of open) if (at === null || cost.get(id) < cost.get(at)) at = id; open.delete(at); if (at === to) break; for (const [next, price] of graph.get(at)) { const c = cost.get(at) + price * (used.has(`${at}|${next}`) || used.has(`${next}|${at}`) ? 1.8 : 1); if (c < (cost.get(next) ?? Infinity)) { cost.set(next, c); before.set(next, at); open.add(next); } } }
  const out = [to]; while (out[0] !== from) { if (!before.has(out[0])) throw new Error("no way there"); out.unshift(before.get(out[0])); } return out;
};
const HOME = [98, 84];
const ROUTES = [ // how often, then where it goes on the way round. The first three stay in view, and are the ones the dot runs.
  [5, [[196, 142], [268, 152], [250, 112]]], [4, [[318, 94], [290, 141], [222, 134], [150, 140]]], [2, [[150, 158], [205, 178], [196, 142], [250, 112]]],
  [3, [[84, 126], [52, 120], [62, 76]]], [3, [[230, 190], [268, 152], [196, 142]]], [2, [[286, 18], [300, 60], [250, 112]]], [2, [[136, 214], [225, 240], [230, 190]]], [2, [[372, 196], [380, 104], [318, 94]]],
  [1, [[70, 30], [116, 40]]], [1, [[440, 88], [440, 206], [290, 226]]], [1, [[236, 40], [330, -30], [300, 60]]], [1, [[136, 214], [152, 262]]]
];
const routes = ROUTES.map(([often, stops]) => { const ids = [HOME, ...stops].map(nearest); ids.push(ids[0]); const used = new Set(), out = [ids[0]]; for (let k = 1; k < ids.length; k++) { const leg = way(ids[k - 1], ids[k], used); leg.forEach((id, n) => { if (n) used.add(`${leg[n - 1]}|${id}`); }); out.push(...leg.slice(1)); } return { often, points: out.map((id) => spots.get(id)) }; });

/* ---------- written down ---------- */
const thin = (points, by) => { if (points.length < 3) return points; const [a, b] = [points[0], points.at(-1)]; let far = 0, at = 0; for (let k = 1; k < points.length - 1; k++) { const d = a[0] === b[0] && a[1] === b[1] ? Math.hypot(points[k][0] - a[0], points[k][1] - a[1]) : away(points[k], [a, b]); if (d > far) [far, at] = [d, k]; } return far <= by ? [a, b] : [...thin(points.slice(0, at + 1), by).slice(0, -1), ...thin(points.slice(at), by)]; };
const n = (v) => Number(v.toFixed(1)); const draw = (points, by = 0.35) => `M${thin(points, by).map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;
const of = (kind) => lines.filter((l) => l.kind === kind).map((l) => draw(l.points)).join("");
const town = { river: draw(river), park: `${draw(park.slice(0, -1))}Z`, main: of("main"), side: of("side"), path: of("path"), routes: routes.map(({ often, points }) => [often, thin(points, 0.35).flatMap(([x, y]) => [n(x), n(y)])]) };
const file = `// Written by scripts/build-launcher-town.mjs: a made-up town, and runs through it.\nexport const TOWN = ${JSON.stringify(town)};\n`;
writeFileSync(resolve(ROOT, "js/launcher-town.js"), file);
console.log(`${lines.filter((l) => l.kind === "side").length} side streets, ${routes.length} routes, ${Math.round(file.length / 1024)} KiB`);
