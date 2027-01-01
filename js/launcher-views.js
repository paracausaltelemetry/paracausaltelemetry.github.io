// The windows on the homepage launcher. Each one is a small drawing of the app
// behind it: still at first, it moves for a few seconds when it comes into view
// and for as long as its tile is pointed at. None of it is live data. With
// reduced motion set, every window stays still.
import { PALETTE, GREY, LIME, WHITE, YELLOW, glyph } from "/outbreaks/pixels.js?v=ob17";
import { TOWN } from "./launcher-town.js?v=1";

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // the same 4 by 4 dither as the hero

/* ---------- on a canvas: (pen, width, height, seconds, colours, data) ---------- */

// Operation Heatmap: a street map with one person's past runs on it, brightest
// where they run most, and a GPS dot out on the next one. The dot and the trail
// behind it are drawn from the same points, so the trail is always exactly where
// the dot has been. The town is made up (scripts/build-launcher-town.mjs).
const drawRun = (flat, seed) => {
  const random = seeded(seed + 21); const [a, b, c, d] = [random() * TAU, random() * TAU, 0.05 + random() * 0.05, 0.05 + random() * 0.05]; const steps = [];
  for (let k = 2; k < flat.length; k += 2) { const [x0, y0, x1, y1] = [flat[k - 2], flat[k - 1], flat[k], flat[k + 1]]; const many = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2)); for (let s = 0; s < many; s++) steps.push([x0 + (x1 - x0) * s / many, y0 + (y1 - y0) * s / many]); }
  // Corners are cut a little, and every run wanders to either side, except at home where one run ends and the next begins.
  const points = steps.map((_, n) => { const loose = 0.45 * Math.min(1, n / 12, (steps.length - 1 - n) / 12); let x = 0, y = 0, many = 0; for (let k = Math.max(0, n - 1); k <= Math.min(steps.length - 1, n + 1); k++) { x += steps[k][0]; y += steps[k][1]; many++; } return [x / many + loose * Math.sin(n * c + a), y / many + loose * Math.sin(n * d + b)]; });
  const line = new Path2D(); points.forEach(([x, y], n) => line[n ? "lineTo" : "moveTo"](x, y)); return { points, line };
};

const PACE = 42, LIVE = 3; // points a second, and how many of the routes the dot takes in turn
const heatmap = () => {
  const land = Object.fromEntries(["river", "park", "main", "side", "path"].map((k) => [k, new Path2D(TOWN[k])]));
  const past = TOWN.routes.flatMap(([often, flat]) => Array(often).fill(flat)).map(drawRun), live = TOWN.routes.slice(0, LIVE).map(([, flat], k) => drawRun(flat, k + 90).points); const round = live.reduce((sum, run) => sum + run.length, 0);

  const town = (pen, ink) => {
    const stroke = (path, colour, alpha, wide) => { pen.strokeStyle = colour; pen.globalAlpha = alpha; pen.lineWidth = wide; pen.stroke(path); };
    pen.fillStyle = ink.park; pen.globalAlpha = 0.09; pen.fill(land.park); stroke(land.river, ink.water, ink.light ? 0.2 : 0.22, 11);
    stroke(land.side, ink.muted, ink.light ? 0.26 : 0.24, 0.8); stroke(land.main, ink.muted, ink.light ? 0.42 : 0.4, 1.9); pen.setLineDash([1.5, 2.5]); stroke(land.path, ink.muted, 0.5, 0.7); pen.setLineDash([]);
  };
  // Light adds up on the dark map, ink adds up on the light one.
  const warm = (pen, ink, path, strength, wide = 1.2) => { pen.globalCompositeOperation = ink.light ? "multiply" : "lighter"; pen.strokeStyle = ink.heat; pen.globalAlpha = strength * 0.12; pen.lineWidth = wide * 5; pen.stroke(path); pen.globalAlpha = strength; pen.lineWidth = wide; pen.stroke(path); pen.globalCompositeOperation = "source-over"; };
  const trail = (points, from, to, head) => { const path = new Path2D(); for (let n = from; n <= to; n++) path[n === from ? "moveTo" : "lineTo"](...points[n]); if (head) path.lineTo(...head); return path; };

  // The town and the past runs do not change, so they are drawn once and kept
  // until the size or the theme does.
  let kept = null, keptFor = [];
  const sheet = (now, place) => {
    if (now.every((v, i) => v === keptFor[i])) return kept;
    const [w, h, ink, ratio] = keptFor = now; kept = document.createElement("canvas"); kept.width = Math.round(w * ratio); kept.height = Math.round(h * ratio); const pen = kept.getContext("2d");
    pen.scale(ratio, ratio); pen.fillStyle = ink.back; pen.fillRect(0, 0, w, h); pen.lineJoin = pen.lineCap = "round"; place(pen); town(pen, ink); for (const { line } of past) warm(pen, ink, line, 0.065); return kept;
  };

  return (pen, w, h, t, ink) => {
    const small = w < 170; const scale = Math.max(w / 440, h / 300, small ? 0.75 : Math.min(w / 230, h / 135));
    const place = (to) => { to.translate(w / 2, h / 2); to.scale(scale, scale); to.translate(small ? -175 : -205, small ? -125 : -110); };
    let gone = t * PACE % round, k = 0; while (gone >= live[k].length) { gone -= live[k].length; k = (k + 1) % LIVE; }
    const points = live[k], at = Math.floor(gone); const [a, b] = [points[at], points[at + 1] ?? points[at]]; const dot = [a[0] + (b[0] - a[0]) * (gone - at), a[1] + (b[1] - a[1]) * (gone - at)];
    pen.drawImage(sheet([w, h, ink, Math.min(2, window.devicePixelRatio || 1)], place), 0, 0, w, h);
    pen.save(); place(pen); pen.lineJoin = pen.lineCap = "round";
    // The last run cools as the next one starts; this one is hottest right behind the dot.
    const cooling = 1 - gone / (PACE * 1.5); if (cooling > 0 && t * PACE > gone) { const last = live[(k + LIVE - 1) % LIVE]; warm(pen, ink, trail(last, 0, last.length - 1), cooling * 0.75); }
    warm(pen, ink, trail(points, 0, at, dot), 0.75); for (const back of [44, 26, 12]) warm(pen, ink, trail(points, Math.max(0, at - back), at, dot), 0.3, 1.5);
    pen.globalAlpha = 0.25; pen.fillStyle = ink.text; pen.beginPath(); pen.arc(...dot, 5, 0, TAU); pen.fill(); pen.globalAlpha = 1; pen.beginPath(); pen.arc(...dot, 2.5, 0, TAU); pen.fill(); pen.restore();
  };
};

// Cascade, the first exhibit: a file listing whose letters fall into a heap.
const LISTING = [["C:\\>DIR", WHITE], ["LETTERS  TXT   3310", GREY], ["INVOICE  DBF  16384", GREY], ["ACCOUNTS WKS   8192", GREY], ["WORDS    COM  27008", YELLOW], ["  4 FILES", GREY], ["C:\\>WORDS", WHITE], ["LOADING", LIME], ["READY", LIME]];
const outbreaks = (pen, w, h, t) => {
  const big = w > 240 ? 2 : 1; const cell = 8 * big; const cols = Math.floor((w - cell) / cell), rows = Math.floor(h / cell); const left = Math.floor((w - cols * cell) / 2), top = Math.floor((h - rows * cell) / 2);
  pen.fillStyle = "#000"; pen.fillRect(0, 0, w, h);
  const random = seeded(7); const round = t % 9;
  for (let c = 0; c < cols; c++) {
    let heap = 0, wait = random() * 1.6; // letters already under this one, which must fall first
    for (let r = Math.min(rows, LISTING.length) - 1; r >= 0; r--) {
      const [text, colour] = LISTING[r]; const ch = text[c]; if (!ch || ch === " ") continue;
      wait += 0.15 + random() * 0.8; const drop = rows - 1 - heap - r; heap += 1;
      const y = r + Math.min(drop, 9 * Math.max(0, round - wait) ** 2);
      pen.fillStyle = `rgb(${PALETTE[colour].join()})`;
      const bits = glyph(ch); for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) if (bits[b] >> a & 1) pen.fillRect(left + c * cell + a * big, top + Math.round(y * 8) * big + b * big, big, big);
    }
  }
};

const landAt = ({ cols, north, rows }, lon, lat) => rows[Math.floor((north - lat) / 3)]?.[Math.floor((((lon + 180) % 360 + 360) % 360) / 360 * cols)] === "1";

// The map, with a weather front crossing it.
const weather = (pen, w, h, t, ink, { land }) => {
  const step = Math.max(3, Math.round(w / 90)); const wide = Math.max(w, h * 2.1); const tall = wide / 2.1;
  for (let y = step / 2, r = 0; y < h; y += step, r++) for (let x = step / 2, c = 0; x < w; x += step, c++) {
    const lon = ((x - w / 2) / wide + 0.5) * 360 - 180, lat = 84 - ((y - h / 2) / tall + 0.5) * 141;
    const front = Math.sin(x / w * 5 - t * 0.9 + Math.sin(y / h * 4 + t * 0.4) * 0.9) * 0.5 + 0.5;
    const wet = front > 0.5 + BAYER[(r & 3) * 4 + (c & 3)] / 32; const ground = landAt(land, lon, lat);
    if (!ground && !wet) continue;
    pen.fillStyle = wet ? ink.accent : ink.text; pen.globalAlpha = ground ? (wet ? 1 : 0.6) : 0.28;
    pen.fillRect(Math.round(x - step / 4), Math.round(y - step / 4), Math.ceil(step / 2), Math.ceil(step / 2));
  }
};

// The globe, turning under a shell of satellites.
const SATS = (() => { const random = seeded(3); return Array.from({ length: 150 }, () => ({ tilt: [0.93, 0.93, 1.2, 1.7, 0.75][Math.floor(random() * 5)], node: random() * TAU, at: random() * TAU, high: 1.07 + random() ** 3 * 0.55 })); })();
const globe = (pen, w, h, t, ink, { land }) => {
  const R = Math.min(w, h) * 0.39, x0 = w / 2, y0 = h / 2, step = Math.max(2.5, R / 21), turn = t * 0.2 - 0.2, lean = 0.35;
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  pen.fillStyle = ink.accent;
  for (let y = -R; y <= R; y += step) for (let x = -R; x <= R; x += step) {
    const X = x / R, Y = -y / R, Z2 = 1 - X * X - Y * Y; if (Z2 < 0) continue; const Z = Math.sqrt(Z2);
    const up = Y * c + Z * s, out = Z * c - Y * s; const lon = (Math.atan2(X, out) - turn) * 360 / TAU, lat = Math.asin(clamp(up, -1, 1)) * 360 / TAU;
    const ground = landAt(land, lon, lat); pen.globalAlpha = ground ? 0.95 : 0.2; const size = ground ? step * 0.62 : step * 0.36;
    pen.fillRect(x0 + x - size / 2, y0 + y - size / 2, size, size);
  }
  pen.fillStyle = ink.text;
  for (const { tilt, node, at, high } of SATS) {
    const u = at + t * 0.55 / high ** 1.5, n = node; const a = Math.cos(u), b = Math.sin(u);
    const X = a * Math.cos(n) - b * Math.cos(tilt) * Math.sin(n), out = a * Math.sin(n) + b * Math.cos(tilt) * Math.cos(n), up = b * Math.sin(tilt);
    const Y = up * c - out * s, Z = out * c + up * s; const x = X * high, y = Y * high;
    if (Z < 0 && x * x + y * y < 1) continue;
    pen.globalAlpha = Z < 0 ? 0.4 : 0.95; pen.fillRect(x0 + x * R - 0.8, y0 - y * R - 0.8, 1.6, 1.6);
  }
};

// The wall screen: a square for every flaw, and a light moving over the years.
const watchfloor = (pen, w, h, t, ink) => {
  const size = Math.max(5, Math.round(w / 46)), gap = size + 2; const cols = Math.floor((w - 16) / gap), rows = Math.floor((h - 16) / gap);
  const left = Math.round((w - cols * gap + 2) / 2), top = Math.round((h - rows * gap + 2) / 2); const beam = ((t * 0.16 + 0.55) % 1.3) * cols; const last = Math.max(1, Math.round(rows * 0.4));
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if (c === cols - 1 && r >= last) continue;
    const lit = clamp(1 - Math.abs(c - beam) / (cols * 0.14)); const newest = c === cols - 1 && r === last - 1;
    pen.fillStyle = newest ? ink.text : ink.square; pen.globalAlpha = newest ? 1 : ink.dim + lit * (0.95 - ink.dim); pen.fillRect(left + c * gap, top + r * gap, size, size);
  }
};

// Observer: a few of its own entries, looked up one after another.
const ENTRIES = [["4625", "Failed sign-in"], ["T1059.001", "PowerShell"], ["445", "SMB"], ["4688", "New process"], ["T1003", "Credential dumping"], ["3389", "Remote desktop"], ["7045", "New service"], ["T1110", "Brute force"]];
const observer = (pen, w, h, t, ink) => {
  const line = Math.max(21, Math.min(28, h / 5)); const at = t / 1.1; const now = Math.floor(at); const slide = clamp((at - now - 0.75) / 0.25); const ease = slide * slide * (3 - 2 * slide);
  const middle = h / 2; const thin = w < 170; pen.textBaseline = "middle"; const size = thin ? 13 : 14;
  pen.globalAlpha = 1; pen.fillStyle = ink.accent; pen.fillRect(0, middle - line / 2, 3, line); pen.globalAlpha = 0.14; pen.fillRect(0, middle - line / 2, w, line);
  for (let k = -4; k <= 5; k++) {
    const y = middle + (k - ease) * line; const far = Math.abs(y - middle) / (h / 2); if (far > 1.2) continue;
    const [id, name] = ENTRIES[((now + k) % ENTRIES.length + ENTRIES.length) % ENTRIES.length];
    pen.globalAlpha = far < line / h ? 1 : clamp(0.85 - far * 0.55); pen.fillStyle = ink.text; pen.font = `600 ${size}px ${ink.font}`; pen.fillText(id, 20, y);
    if (!thin) { pen.fillStyle = far < line / h ? ink.text : ink.muted; pen.font = `400 ${size}px ${ink.font}`; pen.fillText(name, 108, y); }
  }
};

// Bitboard: an address counting up, with the line between network and machine.
const bitboard = (pen, w, h, t, ink) => {
  const thin = w < 170; const start = [192, 168, 10, 77]; const now = [...start.slice(0, 3), 64 + (13 + Math.floor(t * 2.2)) % 64]; const right = thin ? 0 : 58, across = thin ? 4 : 8, down = 32 / across;
  const step = Math.floor(Math.min((w - (thin ? 20 : 32) - right) / across, (h - 24) / down)), size = step - 3; const left = Math.round((w - step * across + 3 - right) / 2), top = Math.round((h - step * down + 3) / 2);
  pen.textBaseline = "middle"; pen.textAlign = "right"; pen.font = `600 ${Math.min(17, size)}px ${ink.font}`; pen.fillStyle = ink.text;
  if (!thin) now.forEach((part, r) => { pen.globalAlpha = r === 3 ? 1 : 0.62; pen.fillText(String(part), left + step * 8 + 50, top + r * step + size / 2 + 1); });
  for (let i = 0; i < 32; i++) {
    const on = now[i >> 3] >> (7 - i % 8) & 1, net = i < 26;
    pen.fillStyle = net ? ink.accent : ink.text; pen.globalAlpha = on ? 1 : net ? 0.2 : 0.12; pen.fillRect(left + i % across * step, top + Math.floor(i / across) * step, size, size);
  }
  pen.textAlign = "left";
};

// Packets: down through the laptop, along the wire, and up as far as each machine
// reads. The envelope grows on the way down, and is opened on the way up.
const packets = (pen, w, h, t, ink) => {
  const thin = w < 170; const tall = thin ? [4, 2, 4] : [4, 1, 2, 2, 4]; const rows = 4, gap = 3; const row = Math.min((h - 36) / rows, 34), wide = Math.min((w - 32) / (tall.length * 1.45), 78), room = tall.length > 1 ? Math.min((w - 32 - wide * tall.length) / (tall.length - 1), wide * 0.8) : 0;
  const left = (w - wide * tall.length - room * (tall.length - 1)) / 2, foot = (h + row * rows) / 2; const x = (i) => left + i * (wide + room), y = (level) => foot - row * (level + 0.5);
  const way = [[x(0) + wide / 2, y(3)], [x(0) + wide / 2, y(0)]]; tall.forEach((n, i) => { if (!i) return; const last = i === tall.length - 1; if (last) way.push([x(i) + wide / 2, y(0)], [x(i) + wide / 2, y(3)]); else if (n > 1) way.push([x(i) + wide * 0.28, y(0)], [x(i) + wide * 0.28, y(n - 1)], [x(i) + wide * 0.72, y(n - 1)], [x(i) + wide * 0.72, y(0)]); });
  const sizes = way.map(([a, b], i) => (i ? Math.hypot(a - way[i - 1][0], b - way[i - 1][1]) : 0)), whole = sizes.reduce((sum, n) => sum + n, 0); let gone = clamp((t % 6) / 5) * whole, at = way[0]; const trail = [way[0]];
  for (let i = 1; i < way.length; i++) { if (gone >= sizes[i]) { gone -= sizes[i]; at = way[i]; trail.push(at); continue; } const k = gone / sizes[i]; at = [way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k]; trail.push(at); break; }
  tall.forEach((n, i) => { for (let level = 0; level < n; level++) { const here = at[0] >= x(i) && at[0] <= x(i) + wide && Math.abs(at[1] - y(level)) <= row / 2; pen.globalAlpha = here ? 1 : 0.14; pen.fillStyle = here ? ink.accent : ink.text; pen.fillRect(x(i), foot - row * (level + 1), wide, row - gap); } });
  const draw = (points, alpha, dash) => { pen.globalAlpha = alpha; pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.setLineDash(dash); pen.beginPath(); points.forEach(([a, b], i) => (i ? pen.lineTo(a, b - gap / 2) : pen.moveTo(a, b - gap / 2))); pen.stroke(); pen.setLineDash([]); };
  draw(way, 0.45, [2, 4]); draw(trail, 1, []); pen.globalAlpha = 1; pen.fillStyle = ink.back; pen.fillRect(at[0] - 7, at[1] - gap / 2 - 7, 14, 14); pen.fillStyle = ink.text; pen.fillRect(at[0] - 5, at[1] - gap / 2 - 5, 10, 10);
};

// Certificates: each card carries its own key, and the key that signed it. The links
// are checked from the web site back up to the root.
const keyOf = (seed) => { const random = seeded(seed); return Array.from({ length: 6 }, () => { const half = Array.from({ length: 3 }, () => random() < 0.5); return [...half, ...half.toReversed()]; }); };
const CHAIN = [keyOf(4), keyOf(19), keyOf(33)];
const certificates = (pen, w, h, t, ink) => {
  // Side by side where there is room. In a narrow window they stand in a pile, and swap sides so the links stay straight.
  const pile = w < 170, unit = Math.max(2, Math.floor(pile ? Math.min((w - 16) / 15, (h - 16) / 30) : Math.min((w - 32) / 56, (h - 40) / 10))), key = unit * 6, pad = unit * (pile ? 1 : 2), gap = unit * (pile ? 3 : 5); const pair = key * 2 + pad * 3, high = key + pad * 2, sizes = pile ? [pair, pair, pair] : [high, pair, pair];
  const left = Math.round((w - (pile ? pair : high + pair * 2 + gap * 2)) / 2), top = Math.round((h - (pile ? high * 3 + gap * 2 : high)) / 2); const card = (i) => (pile ? [left, top + i * (high + gap)] : [left + (i ? high + gap + (i - 1) * (pair + gap) : 0), top]); const far = pair - pad - key;
  const own = (i) => { const [x, y] = card(i); return [x + (pile ? (i % 2 ? pad : far) : i ? far : pad), y + pad]; }, by = (i) => { const [x, y] = card(i); return [x + (pile && i % 2 ? far : pad), y + pad]; };
  const at = (t % 5) / 0.9, done = (link) => clamp(at - (1 - link)); const small = unit - (unit > 3 ? 1 : 0); // the lower link first
  const print = (rows, [x, y], lit) => { pen.fillStyle = lit ? ink.accent : ink.text; rows.forEach((row, r) => row.forEach((on, i) => { pen.globalAlpha = (on ? 1 : 0.1) * (lit ? 1 : 0.55); pen.fillRect(x + i * unit, y + r * unit, small, small); })); };
  CHAIN.forEach((rows, i) => {
    const [x, y] = card(i); pen.globalAlpha = 0.5; pen.strokeStyle = ink.text; pen.lineWidth = 1; pen.strokeRect(x + 0.5, y + 0.5, sizes[i] - 1, high - 1); if (i) print(CHAIN[i - 1], by(i), done(i - 1) > 0); print(rows, own(i), i < 2 && done(i) >= 1); if (i > 1) return;
    const [x1, y1] = own(i), [x2, y2] = by(i + 1), half = key / 2; const from = pile ? [x2 + half, y2 - 1] : [x2 - 1, y2 + half], to = pile ? [x1 + half, y1 + key] : [x1 + key, y1 + half], k = done(i);
    pen.globalAlpha = 0.4; pen.setLineDash([2, 3]); pen.beginPath(); pen.moveTo(...from); pen.lineTo(...to); pen.stroke(); pen.setLineDash([]); if (!k) return; pen.globalAlpha = 1; pen.strokeStyle = ink.accent; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(...from); pen.lineTo(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k); pen.stroke();
  });
};

// Quantum: an arrow, the chance of each answer as a square, and what looking gave.
const TURN = 0.45, THROW = 0.11;
const quantum = (pen, w, h, t, ink) => {
  const thin = w < 170; const size = Math.min(h / 2 - 16, thin ? w / 2 - 14 : w * 0.24), cx = thin ? w / 2 : Math.round(w * 0.3), cy = h / 2; const turn = t * TURN, a = Math.cos(turn), b = Math.sin(turn); const grey = ink.muted;
  const square = (x, y, side, colour) => { pen.globalAlpha = 0.72; pen.fillStyle = colour; pen.fillRect(x, y, side, side); }; const near = Math.abs(a) * size, far = Math.abs(b) * size; square(a < 0 ? cx - near : cx, b < 0 ? cy - near : cy, near, grey); square(a < 0 ? cx : cx - far, b < 0 ? cy : cy - far, far, ink.accent);
  pen.strokeStyle = ink.text; pen.lineWidth = 1; pen.globalAlpha = 0.35; pen.beginPath(); pen.arc(cx, cy, size, 0, TAU); pen.moveTo(cx - size - 6, cy); pen.lineTo(cx + size + 6, cy); pen.moveTo(cx, cy - size - 6); pen.lineTo(cx, cy + size + 6); pen.stroke();
  pen.globalAlpha = 1; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(cx, cy); pen.lineTo(cx + a * (size - 8), cy - b * (size - 8)); pen.stroke(); pen.fillStyle = ink.text; pen.beginPath(); for (const [along, off] of [[size, 0], [size - 13, 6], [size - 13, -6]]) pen.lineTo(cx + a * along + b * off, cy - b * along + a * off); pen.fill(); if (thin) return;
  // Each small square is one look, at the odds the arrow gave at that moment.
  const left = cx + size + Math.max(24, w * 0.07), cell = Math.max(9, Math.min(15, Math.floor((w - left - 20) / 9))), across = Math.max(4, Math.min(10, Math.floor((w - left - 20) / cell))), down = Math.floor((size * 2) / cell), many = across * down, now = Math.floor(t / THROW), top = Math.round(cy - down * cell / 2);
  for (let i = 0; i < many; i++) { const look = now - ((now - i) % many + many) % many; const one = seeded(look * 7919)() < Math.sin(look * THROW * TURN) ** 2; pen.fillStyle = one ? ink.accent : grey; pen.globalAlpha = look === now ? 1 : 0.8; const grow = look === now ? 1 : 0; pen.fillRect(left + i % across * cell - grow, top + Math.floor(i / across) * cell - grow, cell - 3 + grow * 2, cell - 3 + grow * 2); }
};

// Inside Linux: somebody signs in, runs two commands and leaves, and the way back to number 1 stays lit.
const TREE = [["systemd", 0, 0, 99], ["journald", 1, 0, 99], ["cron", 1, 0, 99], ["nginx", 1, 0, 99], ["sshd", 1, 0.4, 7.7], ["sshd: alex", 2, 0.8, 7.5], ["bash", 3, 1.2, 7.3], ["ls", 4, 1.8, 3.4], ["ps", 4, 4.4, 7]];
const linux = (pen, w, h, t, ink) => {
  const thin = w < 170, now = t % 8, rows = TREE.length - 1, high = Math.min(24, (h - 16) / rows), size = Math.min(14, high - 5), dot = Math.round(high * 0.4), deep = thin ? 13 : Math.min(30, w * 0.07); const top = (h - high * rows) / 2, left = thin ? 14 : Math.round(w / 2 - deep * 2 - 52);
  const here = TREE.map(([, , from, to]) => clamp((now - from) / 0.25) * clamp((to - now) / 0.25)); const last = here.findLastIndex((n) => n > 0.5), lit = new Set([0]); for (let i = last, deepest = 99; i > 0; i--) if (here[i] > 0.5 && TREE[i][1] < deepest) { lit.add(i); deepest = TREE[i][1]; } if (last < 4) for (const i of [1, 2, 3]) lit.delete(i);
  const x = (level) => Math.round(left + level * deep), y = (i) => Math.round(top + high * (Math.min(i, rows - 1) + 0.5)) /* the two commands share a row */; pen.textBaseline = "middle"; pen.lineWidth = 1.5; pen.font = `500 ${size}px ${ink.font}`;
  const line = (i, bright) => { const [, level] = TREE[i], a = x(level - 1) + dot / 2; let from = i - 1; while (TREE[from][1] >= level) from--; pen.strokeStyle = bright ? ink.accent : ink.text; pen.globalAlpha = here[i] * (bright ? 1 : 0.3); pen.beginPath(); pen.moveTo(a, y(from) + dot / 2 + 2); pen.lineTo(a, y(i)); pen.lineTo(x(level) - 3, y(i)); pen.stroke(); };
  for (const bright of [false, true]) TREE.forEach((_, i) => { if (i && lit.has(i) === bright) line(i, bright); });
  TREE.forEach(([name, level], i) => { pen.globalAlpha = here[i]; pen.fillStyle = lit.has(i) ? ink.accent : ink.text; pen.fillRect(x(level), y(i) - dot / 2, dot, dot); pen.fillStyle = ink.text; if (!thin || level < 2) pen.fillText(name, x(level) + dot + 8, y(i) + 1); });
};

// Inside Windows: the same things, asked for by four people in turn. A full square is a yes.
const ASKING = [["r.lopez", "r.lopez"], ["a colleague", "m.chen"], ["an administrator", "admin"], ["SYSTEM", "SYSTEM"]], BRIEF = ["Apps", "Shared", "r.lopez", "SAM", "HKLM"], KEPT = [["Program Files", "R", "R", "RW", "RW"], ["ProgramData", "RW", "RW", "RW", "RW"], ["Users\\r.lopez", "RW", "", "RW", "RW"], ["config\\SAM", "", "", "RW", "RW"], ["HKLM\\SAM\\SAM", "", "", "", "RW"]];
const windows = (pen, w, h, t, ink) => {
  const thin = w < 170, HOLD = 2.4, turn = Math.floor(t / HOLD), who = turn % ASKING.length, before = (turn + ASKING.length - 1) % ASKING.length, into = t - turn * HOLD; const high = Math.min(27, (h - 16) / (KEPT.length + 1.4)), size = Math.min(thin ? 12 : 14, high - 6), box = Math.round(high * 0.62), wide = Math.min(w - 24, 300), left = Math.round((w - wide) / 2), top = Math.round((h - high * (KEPT.length + 1.4)) / 2);
  pen.textBaseline = "middle"; pen.font = `600 ${size + 1}px ${ink.font}`; pen.globalAlpha = 1; pen.fillStyle = ink.accent; pen.fillRect(left, top + high / 2 - 5, 10, 10); pen.fillStyle = ink.text; pen.fillText(ASKING[who][thin ? 1 : 0], left + 18, top + high / 2 + 1); pen.font = `500 ${size}px ${ink.font}`;
  KEPT.forEach(([name, ...may], i) => {
    const y = top + high * (i + 1.4), k = turn ? clamp((into - 0.15 - i * 0.12) / 0.2) : 1; pen.globalAlpha = 0.22; pen.fillStyle = ink.text; pen.fillRect(left, Math.round(y), wide, 1); pen.globalAlpha = 1; pen.fillText(thin ? BRIEF[i] : name, left, y + high / 2 + 1);
    ["R", "W"].forEach((letter, j) => { const x = left + wide - (2 - j) * (box + 4) + 4, yy = Math.round(y + (high - box) / 2); const old = may[before].includes(letter) ? 1 : 0, now = may[who].includes(letter) ? 1 : 0, full = old + (now - old) * k; pen.globalAlpha = 0.4; pen.strokeStyle = ink.text; pen.lineWidth = 1; pen.strokeRect(x + 0.5, yy + 0.5, box - 1, box - 1); pen.globalAlpha = full; pen.fillStyle = ink.text; pen.fillRect(x, yy, box, box); if (full < 0.5) return; pen.globalAlpha = 1; pen.fillStyle = ink.back; pen.textAlign = "center"; pen.font = `600 ${box - 5}px ${ink.font}`; pen.fillText(letter, x + box / 2, yy + box / 2 + 1); pen.textAlign = "left"; pen.font = `500 ${size}px ${ink.font}`; });
  });
};

// Signing in: a password, then a code, then the cookie that is all anybody needs from there on.
const typed = (pen, x, y, wide, high, ink) => { pen.globalAlpha = 0.45; pen.strokeStyle = ink.text; pen.lineWidth = 1; pen.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(wide) - 1, Math.round(high) - 1); pen.globalAlpha = 1; };
const signin = (pen, w, h, t, ink) => {
  const now = t % 8, high = Math.min(34, (h - 40) / 3), wide = Math.min(w - 28, 232), left = Math.round((w - wide) / 2), gap = Math.min(12, high * 0.36), top = Math.round((h - high * 3 - gap * 2) / 2), thin = wide < 140, apart = thin ? 2 : 5, box = (wide - 5 * apart) / 6; const y = (row) => Math.round(top + row * (high + gap)); pen.textBaseline = "middle";
  const dots = Math.floor(clamp((now - 0.3) / 1.3) * 11), keys = Math.floor(clamp((now - 2) / 1.3) * 6), full = clamp((now - 3.7) / 0.35), going = clamp((8 - now) / 0.3);
  typed(pen, left, y(0), wide, high, ink); typed(pen, left, y(2), wide, high, ink); for (let i = 0; i < 6; i++) typed(pen, left + i * (box + apart), y(1), box, high, ink);
  pen.globalAlpha = going; pen.fillStyle = ink.text; const each = Math.min(17, (wide - 8) / 11); for (let i = 0; i < dots; i++) { pen.beginPath(); pen.arc(left + (thin ? 4 + each / 2 : 16) + i * each, y(0) + high / 2, Math.min(4, each * 0.27), 0, 7); pen.fill(); }
  pen.textAlign = "center"; pen.font = `600 ${Math.round(Math.min(high * 0.56, box * 1.05))}px ${ink.font}`; const code = ["492817", "305164", "718032"][Math.floor(t / 8) % 3]; for (let i = 0; i < keys; i++) pen.fillText(code[i], left + i * (box + apart) + box / 2, y(1) + high / 2 + 1);
  pen.globalAlpha = going; pen.fillStyle = ink.accent; pen.fillRect(left, y(2), Math.round(wide * full), Math.round(high)); if (full === 1) { pen.fillStyle = ink.back; pen.font = `600 ${Math.round(Math.min(high * 0.48, wide * 0.16))}px ${ink.font}`; pen.fillText(thin ? "Cookie" : "Your cookie", left + wide / 2, y(2) + high / 2 + 1); } pen.textAlign = "left";
};

// Invisible signals: a radio dial going from stop to stop, with the air falling past the needle.
const AIR = [["Ships", 162e6], ["Car keys", 433.92e6], ["Aircraft", 1090e6], ["Bluetooth", 2440e6], ["Wi-Fi", 5500e6]];
const chance = (a, b, c) => { let n = Math.imul(a + 37, 374761393) ^ Math.imul(b + 11, 668265263) ^ Math.imul(c + 5, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// What each stop looks like: x is how many squares from its middle, row which line of the air it is.
const SOUND = [
  (x, row) => Math.abs(Math.abs(x) - 6) < 2 && chance(row >> 1, x < 0 ? 1 : 2, 90) < 0.3, (x, row) => Math.abs(x) < 2 && row % 19 < 5 && row % 2 === 0, (x, row) => Math.abs(x) < 5 && chance(row, 3, 91) < 0.42,
  (x, row) => Math.abs(x - Math.floor(chance(row, 4, 92) * 27) + 13) < 2, (x, row) => Math.abs(x) < 12 && chance(Math.floor(row / 4), 5, 93) < 0.62 && row % 4 !== 3
];
const signals = (pen, w, h, t, ink) => {
  const cell = 4, wide = Math.ceil(w / cell), step = Math.round(clamp(w / 9, 34, 62)), top = Math.round(Math.min(46, h * 0.34)), tall = Math.ceil((h - top) / cell), last = AIR.length - 1;
  const turn = (t / 3) % (last * 2), at = turn > last ? last * 2 - turn : turn, back = turn > last, whole = Math.floor(at), slid = clamp(((at - whole) - (back ? 0 : 0.6)) / 0.4), place = whole + slid * slid * (3 - 2 * slid), near = Math.round(place), fall = Math.floor(t * 9);
  pen.fillStyle = ink.text; pen.globalAlpha = 0.85; for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) { const along = Math.round((x - wide / 2) + place * step), one = clamp(Math.round(along / step), 0, last), row = fall - y + 400; if (chance(along, row, 7) < (SOUND[one](along - one * step, row) ? 0.86 : 0.055)) pen.fillRect(x * cell, top + y * cell, cell - 1, cell - 1); }
  const hz = AIR[Math.floor(place)][1] * (AIR[Math.min(last, Math.floor(place) + 1)][1] / AIR[Math.floor(place)][1]) ** (place % 1), x = Math.round(w / 2); pen.globalAlpha = 1; pen.fillStyle = ink.accent; pen.fillRect(x - 1, top - 4, 2, h - top + 4); pen.beginPath(); pen.moveTo(x - 7, top - 5); pen.lineTo(x + 7, top - 5); pen.lineTo(x, top + 4); pen.fill();
  pen.textBaseline = "middle"; pen.fillStyle = ink.text; pen.font = `600 ${Math.round(Math.min(26, w / 7, top * 0.62))}px ${ink.font}`; pen.fillText(hz < 1e9 ? `${(hz / 1e6).toFixed(1)} MHz` : `${(hz / 1e9).toFixed(2)} GHz`, 14, top / 2); if (w > 300) { pen.textAlign = "right"; pen.fillStyle = ink.muted; pen.font = `500 16px ${ink.font}`; pen.fillText(AIR[near][0], w - 14, top / 2); pen.textAlign = "left"; }
};

// VMs and containers: two apps on one Linux, then each with its own. The wall between them moves down.
const LAYERS = [["Shop", "Payroll"], ["Its image", "Its image"], ["Linux", "Linux"], ["Hypervisor"], ["The computer"]];
const boxes = (pen, w, h, t, ink) => {
  const ease = (n) => n * n * (3 - 2 * n), now = t % 9, k = ease(clamp((now - 3.6) / 0.7)) - ease(clamp((now - 8.3) / 0.7)), wide = Math.min(w - 28, 330), left = Math.round((w - wide) / 2), gap = 4, high = Math.min(38, (h - 24) / 5 - gap), top = Math.round((h - (high + gap) * (4 + k) + gap) / 2), thin = wide < 170, size = Math.round(Math.min(thin ? 12 : 15, high * 0.52)), pad = thin ? 6 : 11;
  pen.textBaseline = "middle"; pen.font = `600 ${size}px ${ink.font}`; const y = [0, 1, 2, 3, 3 + k].map((row) => Math.round(top + row * (high + gap)));
  const block = (x, at, long, tall, wall, words, right) => { pen.globalAlpha = 1; pen.fillStyle = ink.back; pen.fillRect(x, at, long, tall); pen.globalAlpha = 0.13; pen.fillStyle = ink.text; pen.fillRect(x, at, long, tall); pen.globalAlpha = wall; pen.fillStyle = ink.accent; pen.fillRect(x, at, long, tall); if (tall < size + 4 || pen.measureText(words).width + pad * 2 > long) return; pen.globalAlpha = 1; pen.fillStyle = wall > 0.5 ? ink.back : ink.text; pen.textAlign = right ? "right" : "left"; pen.fillText(words, right ? x + long - pad : x + pad, at + tall / 2 + 1); };
  const half = (wide - gap) / 2, pair = (row, wall) => { block(left, y[row], half, high, wall, LAYERS[row][0]); block(left + half + gap, y[row], half, high, wall, LAYERS[row][1], true); };
  pair(0, 0); pair(1, 0); if (k < 0.02) block(left, y[2], wide, high, 1, LAYERS[2][0]); else pair(2, 1 - k); if (k > 0.02) block(left, y[3], wide, high * k, k, LAYERS[3][0]); block(left, y[4], wide, high, 0, LAYERS[4][0]);
  // Somebody in the shop goes down as far as the wall.
  const start = now < 4.3 ? 0.5 : 4.6, going = clamp((now - start) / 0.9) * clamp(((now < 4.3 ? 3.6 : 8.3) - now) / 0.2), x = Math.round(left + half - Math.min(26, half * 0.22)), from = y[0] + high / 2, end = now < 4.3 ? y[2] - 3 : y[3] - 3, to = from + (end - from) * ease(clamp((now - start) / 0.9)); if (!going) return;
  pen.globalAlpha = 1; pen.fillStyle = ink.text; pen.fillRect(x - 1.5, from, 3, to - from); pen.fillRect(x - 5, from - 5, 10, 10); if (to > end - 1) pen.fillRect(x - 9, end - 2, 18, 4);
};

// Active Directory: a way up from one person to everything. Each time it is cut, the longer way is found, until there is none.
const RUNGS = [1, 3, 5], TIES = [["20", "12"], ["11", "00"], ["12", "00"], ["21", "10"], ["23", "11"], ["24", "12"], ["20", "21"], ["21", "22"], ["22", "23"], ["23", "24"], ["10", "11"], ["11", "12"]];
const CLIMBS = [[0.3, 3.9, 0, ["20", "12", "00"]], [4.1, 8.3, 1, ["20", "21", "22", "23", "11", "00"]], [8.5, 12.4, 3, ["20", "21", "22", "23", "11", "10"]]]; // from, to, how many ties are cut, the way
const sign = (pen, id, x, y) => {
  pen.lineWidth = 1.5; if (id[0] === "1") { pen.strokeRect(x - 7, y - 7, 14, 6); pen.strokeRect(x - 7, y + 1, 14, 6); return; }
  if ("12".includes(id[1])) { pen.strokeRect(x - 8, y - 6, 16, 10); pen.beginPath(); pen.moveTo(x - 4, y + 7); pen.lineTo(x + 4, y + 7); pen.stroke(); return; } pen.beginPath(); pen.arc(x, y - 3.5, 3.5, 0, TAU); pen.stroke(); pen.beginPath(); pen.arc(x, y + 8, 6.5, Math.PI, 0); pen.stroke();
};
const ladder = (pen, w, h, t, ink) => {
  const now = t % 12.6, [begin, end, cut, way] = CLIMBS.find(([, last]) => now < last + 0.2) ?? CLIMBS[2], wide = Math.min(w - 28, 340), left = Math.round((w - wide) / 2), high = Math.min(36, (h - 24) * 0.21), apart = wide < 170 ? 6 : 14, gap = Math.min(44, (h - 28 - high * 3) / 2), top = Math.round((h - high * 3 - gap * 2) / 2), gone = clamp((end - now) / 0.25), steps = clamp((now - begin) / 0.5, 0, way.length - 1);
  const box = (id) => { const row = Number(id[0]), long = (wide - apart * (RUNGS[row] - 1)) / RUNGS[row]; return [Math.round(left + Number(id[1]) * (long + apart)), Math.round(top + row * (high + gap)), Math.round(long), Math.round(high)]; }, middle = (id) => { const [x, y, long, tall] = box(id); return [x + long / 2, y + tall / 2]; };
  pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.globalAlpha = 0.3; TIES.slice(cut).forEach(([a, b]) => { pen.beginPath(); pen.moveTo(...middle(a)); pen.lineTo(...middle(b)); pen.stroke(); });
  pen.strokeStyle = ink.accent; pen.lineWidth = 4; pen.globalAlpha = gone; for (let k = 0; k < steps; k++) { const [x, y] = middle(way[k]), [x2, y2] = middle(way[k + 1]), part = Math.min(1, steps - k); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (x2 - x) * part, y + (y2 - y) * part); pen.stroke(); }
  RUNGS.forEach((many, row) => { for (let i = 0; i < many; i++) {
    const id = `${row}${i}`, [x, y, long, tall] = box(id), at = way.indexOf(id), full = at < 0 ? 0 : (at === 0 ? 1 : clamp((steps - at + 0.12) / 0.12)) * (at === 0 ? 1 : gone); pen.globalAlpha = 1; pen.fillStyle = ink.back; pen.fillRect(x, y, long, tall); pen.globalAlpha = 0.13; pen.fillStyle = ink.text; pen.fillRect(x, y, long, tall); pen.globalAlpha = full; pen.fillStyle = ink.accent; pen.fillRect(x, y, long, tall);
    pen.globalAlpha = 1; pen.fillStyle = pen.strokeStyle = full > 0.5 ? ink.back : ink.text; if (row && long > 20) sign(pen, id, Math.round(x + long / 2), Math.round(y + tall / 2)); else if (!row) { pen.textBaseline = "middle"; pen.textAlign = "center"; pen.font = `600 ${Math.round(Math.min(17, tall * 0.56, long * 0.155))}px ${ink.font}`; pen.fillText("Everything", x + long / 2, y + tall / 2 + 1); pen.textAlign = "left"; }
  } });
};

// DNS: a name is found from its end to its start. Each part says who to ask for the next, and the answer is kept until it runs out.
const NAMES = ["www", "shop", "example"], ASKED = [2, 1, 0];
const lookup = (pen, w, h, t, ink) => {
  const now = t % 8.4, wide = Math.min(w - 28, 330), left = Math.round((w - wide) / 2), gap = wide < 170 ? 5 : 8, long = Math.round((wide - gap * 2) / 3), high = Math.round(Math.min(46, h * 0.27, Math.max(28, long * 1.1))), space = Math.round(Math.min(58, h - 28 - high * 2)), top = Math.round((h - high * 2 - space) / 2), low = top + high + space, going = clamp((8.2 - now) / 0.3), size = Math.round(Math.min(17, high * 0.46, long * 0.2));
  const trip = Math.min(2, Math.floor((now - 0.3) / 0.95)), into = (now - 0.3) / 0.95 - trip, asks = now >= 0.3 && now < 3.15, middle = (k) => left + k * (long + gap) + long / 2, from = (k) => left + wide / 2 + (k - 1) * Math.min(16, wide * 0.08), bend = Math.round(top + high + space / 2) + 0.5;
  const word = (text, x, y, big = size) => { pen.font = `600 ${big}px ${ink.font}`; pen.fillText(text, x, y); }; pen.textBaseline = "middle"; pen.textAlign = "center"; pen.lineWidth = 1.5;
  NAMES.forEach((name, k) => {
    const x = left + k * (long + gap), turn = ASKED.indexOf(k), here = asks && turn === trip, known = !here && now >= 0.3 && (turn < trip || !asks) ? going : 0; const path = [[from(k), low], [from(k), bend], [middle(k), bend], [middle(k), top + high]];
    pen.globalAlpha = here ? 1 : 0.35; pen.strokeStyle = here ? ink.accent : ink.text; pen.lineWidth = here ? 3 : 1.5; pen.beginPath(); path.forEach(([a, b], i) => pen[i ? "lineTo" : "moveTo"](a, b)); pen.stroke();
    pen.globalAlpha = 0.13; pen.fillStyle = ink.text; pen.fillRect(x, top, long, high); pen.globalAlpha = here ? 1 : known; pen.fillStyle = here ? ink.accent : ink.text; pen.fillRect(x, top, long, high); pen.globalAlpha = 1; pen.fillStyle = here || known > 0.5 ? ink.back : ink.text; if (long > 26) word(name, x + long / 2, top + high / 2 + 1);
    if (here) { const parts = path.slice(1).map((b, i) => Math.hypot(b[0] - path[i][0], b[1] - path[i][1])), all = parts.reduce((a, b) => a + b, 0); let far = all * (into < 0.5 ? into * 2 : 2 - into * 2), i = 0; while (i < 2 && far > parts[i]) far -= parts[i++]; const share = parts[i] ? far / parts[i] : 0, [a, b] = path[i], [c, d] = path[i + 1]; pen.fillStyle = ink.accent; pen.fillRect(a + (c - a) * share - 5, b + (d - b) * share - 5, 10, 10); }
  });
  // What the resolver keeps, and the time it has left.
  const across = Math.round(Math.max(wide * 0.62, Math.min(wide, 96))), at = Math.round(left + (wide - across) / 2), found = clamp((now - 3.15) / 0.2) * going, rest = clamp((8.2 - now) / 5);
  pen.globalAlpha = 1; pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.strokeRect(at + 0.75, low + 0.75, across - 1.5, high - 1.5); pen.globalAlpha = found; pen.fillStyle = ink.text; word("203.0.113.80", at + across / 2, low + high / 2 - 1, Math.round(Math.min(17, high * 0.46, across * 0.125))); pen.fillRect(at, low + high - 5, across * rest, 5); pen.textAlign = "left";
};

// The cloud: whoever asks has to get past four gates. The first request does. The second is stopped, and one no is enough.
const gates = (pen, w, h, t, ink) => {
  const now = t % 8.6, again = now >= 4.2, at = again ? now - 4.2 : now, going = clamp(((again ? 4.3 : 4.1) - at) / 0.35), wide = Math.min(w - 28, 330), left = Math.round((w - wide) / 2), mid = Math.round(h / 2), box = Math.round(Math.min(44, h * 0.3, wide * 0.2)), tall = Math.round(Math.min(h - 28, 104, wide * 0.85)), thin = Math.max(5, Math.round(wide * 0.03)), run = wide - box, gate = (k) => Math.round(left + run * (0.17 + 0.22 * k)), near = Math.min(20, run * 0.1);
  const stop = gate(2) - 10, far = left + run * clamp((at - 0.3) / 2.5), x = again ? Math.min(stop, far) : far, held = again && far >= stop, through = !again && far >= left + run, open = Math.min(15, tall * 0.2);
  pen.fillStyle = ink.text; pen.globalAlpha = 0.3; pen.fillRect(left, mid - 1, run, 2); pen.globalAlpha = going; pen.fillRect(left, mid - 3, x - left, 6);
  for (let k = 0; k < 4; k += 1) { const wait = again && k >= 2, part = wait ? 0 : clamp((x - gate(k) + near + 8) / near) * going, hole = Math.round(part * open), here = held && k === 2; pen.globalAlpha = here ? 1 : 0.35 + 0.65 * part; pen.fillStyle = here && going > 0.5 ? ink.accent : ink.text; const half = Math.round(tall / 2); pen.fillRect(gate(k), mid - half, thin, half - hole); pen.fillRect(gate(k), mid + hole, thin, half - hole); }
  const end = left + run; pen.globalAlpha = 1; pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.strokeRect(end + 0.75, mid - box / 2 + 0.75, box - 1.5, box - 1.5); if (through) { pen.globalAlpha = going; pen.fillStyle = ink.text; pen.fillRect(end, mid - box / 2, box, box); }
  if (!through) { pen.globalAlpha = clamp(at / 0.3) * going; pen.fillStyle = ink.accent; pen.fillRect(Math.round(x) - 6, mid - 6, 12, 12); } pen.globalAlpha = 1;
};

// Web pages: each file comes in on its own line, and its part of the page is there when it has. The last one shows you nothing.
const arriving = (pen, w, h, t, ink) => {
  // Side by side, or on a phone the page above and its files below.
  const now = t % 8, going = clamp((7.4 - now) / 0.4), small = w < 190, wide = Math.min(w - 28, 340), left = Math.round((w - wide) / 2), tall = Math.round(Math.min(h - 26, small ? 148 : 116)), top = Math.round((h - tall) / 2), page = small ? wide : Math.round(wide * 0.42), high = small ? Math.round(tall * 0.55) : tall, bar = Math.max(9, Math.round(high * 0.12)), run = small ? left : left + page + Math.round(wide * 0.08), long = left + wide - run, first = small ? top + high + 12 : top, rows = top + tall - first;
  pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.globalAlpha = 1; pen.strokeRect(left + 0.75, top + 0.75, page - 1.5, high - 1.5); pen.globalAlpha = 0.45; pen.fillStyle = ink.text; pen.fillRect(left, top + bar, page, 1.5);
  const inside = high - bar - 2, at = (x, y, a, b, alpha) => { pen.globalAlpha = alpha * going; pen.fillRect(Math.round(left + page * x), Math.round(top + bar + 2 + inside * y), Math.round(page * a), Math.max(3, Math.round(inside * b))); };
  // Each file: when it is asked for, when it starts to come, when it is there, and what it puts on the page.
  const files = [[0, 0.16, 0.34, () => { at(0.08, 0.1, 0.5, 0.09, 1); at(0.08, 0.68, 0.8, 0.045, 0.55); at(0.08, 0.76, 0.62, 0.045, 0.55); }], [0.3, 0.42, 0.78, () => at(0.08, 0.26, 0.84, 0.35, 0.4)], [0.3, 0.38, 0.58, () => at(0.08, 0.85, 0.34, 0.1, 1)], [0.34, 0.5, 0.66, () => at(0.74, 0.1, 0.18, 0.09, 1)], [0.44, 0.84, 0.92, null]], past = clamp((now - 0.5) / 4.6), step = rows / files.length, thick = Math.max(6, Math.round(step * 0.42));
  files.forEach(([asked, comes, there, draw], k) => {
    const y = Math.round(first + step * (k + 0.5)), x = (part) => Math.round(run + long * part), till = (part) => x(Math.min(part, Math.max(past, asked))); pen.fillStyle = draw ? ink.text : ink.accent; pen.globalAlpha = 0.18 * going; pen.fillRect(x(comes), y - thick / 2, x(there) - x(comes), thick);
    if (past > asked) { pen.globalAlpha = 0.7 * going; pen.fillRect(x(asked), y - 1, till(comes) - x(asked), 2); } if (past > comes) { pen.globalAlpha = going; pen.fillRect(x(comes), y - thick / 2, till(there) - x(comes), thick); } pen.fillStyle = ink.text; if (draw && past >= there) draw();
  });
  if (past < 1) { pen.globalAlpha = going; pen.fillStyle = ink.text; pen.fillRect(Math.round(run + long * past), first - 3, 1.5, rows + 6); } pen.globalAlpha = 1;
};

const DRAWINGS = { heatmap: [heatmap(), 3.4], outbreaks: [outbreaks, 3.4], "internet-weather": [weather, 2], "space-desk": [globe, 0], watchfloor: [watchfloor, 0], observer: [observer, 2.2], bitboard: [bitboard, 0], packets: [packets, 2.4], certificates: [certificates, 1.35], quantum: [quantum, 2.1], linux: [linux, 2.4], windows: [windows, 1.4], "signing-in": [signin, 5], signals: [signals, 6.2], "vms-and-containers": [boxes, 7], "active-directory": [ladder, 2.4], dns: [lookup, 4.1], cloud: [gates, 7], "web-pages": [arriving, 5.6] };

/* ---------- in the page itself ---------- */

// Breakpoint: the script, stepped through. Line, then what just changed.
const HIT = "Failed login 203.0.113.9";
const STEPS = [[0, "fails = {}"], [1, `line = "${HIT}"`], [2, `"Failed" in line is True`], [3, `ip = "203.0.113.9"`], [4, `fails = {"203.0.113.9": 1}`], [1, `line = "${HIT}"`], [2, `"Failed" in line is True`], [3, `ip = "203.0.113.9"`], [4, `fails = {"203.0.113.9": 2}`], [5, "Prints 203.0.113.9"]];
const code = (view) => {
  const lines = [...view.querySelectorAll("li")], value = view.querySelector(".launch-value"); let shown = 4;
  return (t) => { const at = (4 + Math.floor(t / 0.9)) % STEPS.length; if (at === shown) return; shown = at; lines.forEach((line, i) => line.classList.toggle("is-here", i === STEPS[at][0])); value.textContent = STEPS[at][1]; };
};

// Ports bingo: a port is called, then its square is marked.
const CALLS = [3389, 25, 443, 53, 21, 23, 22, 445, 80];
const bingo = (view) => {
  const called = view.querySelector("strong"), squares = [...view.querySelectorAll("li")]; let shown = 0;
  return (t) => {
    const half = Math.floor(t / 0.7); if (half === shown) return; shown = half;
    const round = Math.floor(half / 2), turn = round % 7, marked = half % 2 ? turn + 1 : turn; // six more to a full house, then deal again
    const on = [22, 445, 80, ...CALLS.slice(0, marked)];
    called.textContent = CALLS[Math.min(turn, 5)]; for (const s of squares) s.classList.toggle("is-marked", on.includes(Number(s.dataset.port)));
  };
};

const paper = (canvas, draw, from, data) => {
  const pen = canvas.getContext("2d"); let ink, w = 0, h = 0, t = 0;
  const show = (now = t) => { t = now; if (!w || !h) return; pen.globalAlpha = 1; pen.clearRect(0, 0, w, h); draw(pen, w, h, from + t, ink, data); };
  const colour = () => { const style = getComputedStyle(canvas); const get = (name) => style.getPropertyValue(name).trim(); ink = { text: get("--text"), muted: get("--muted"), accent: get("--accent-blue"), heat: get("--launch-heat"), square: get("--launch-square"), dim: Number(get("--launch-dim")), font: style.fontFamily, back: get("--bg-deep"), water: get("--series-5"), park: get("--ok"), light: document.body.classList.contains("light-mode") }; show(); };
  const size = () => { const ratio = Math.min(2, window.devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); pen.setTransform(ratio, 0, 0, ratio, 0, 0); show(); };
  colour(); size(); new ResizeObserver(size).observe(canvas);
  new MutationObserver(colour).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  return show;
};

export const initViews = async (root, getData) => {
  const data = await getData(); await document.fonts?.ready;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"); const playing = new Set(); let frame = 0, before = 0;
  const tick = (now) => {
    const passed = Math.min(0.1, (now - before) / 1000); before = now;
    for (const v of playing) { v.t += passed; v.left -= passed; v.show(v.t); if (!v.held && v.left <= 0) playing.delete(v); }
    frame = playing.size ? requestAnimationFrame(tick) : 0;
  };
  const play = (v, seconds) => { if (calm.matches) return; v.left = Math.max(v.left, seconds); playing.add(v); if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };

  const views = new Map();
  for (const box of root.querySelectorAll(".launch-view")) {
    const name = box.dataset.view; const drawing = DRAWINGS[name];
    if (drawing && !data && (name === "internet-weather" || name === "space-desk")) continue; // no map without the data
    const show = drawing ? paper(box.querySelector("canvas"), ...drawing, data) : { code, bingo }[name](box);
    const v = { t: 0, left: 0, held: false, show }; const tile = box.closest(".launch-tile"); views.set(box, v);
    const hold = (on) => () => { v.held = on; if (on) play(v, 0); };
    tile.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") hold(true)(); }); tile.addEventListener("pointerleave", hold(false));
    const main = tile.querySelector(".launch-open"); main.addEventListener("focus", hold(true)); main.addEventListener("blur", hold(false));
  }
  // Once each, as it comes into view. A window out of view never moves.
  const seen = new IntersectionObserver((all) => { for (const { target, isIntersecting } of all) { const v = views.get(target); if (!isIntersecting) { playing.delete(v); continue; } if (!v.met) { v.met = true; play(v, 4); } else if (v.held) play(v, 0); } }, { threshold: 0.7 });
  for (const box of views.keys()) seen.observe(box);
};
