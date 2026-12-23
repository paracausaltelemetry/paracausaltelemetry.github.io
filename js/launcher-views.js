// The windows on the homepage launcher. Each one is a small drawing of the app
// behind it: still at first, it moves for a few seconds when it comes into view
// and for as long as its tile is pointed at. None of it is live data. With
// reduced motion set, every window stays still.
import { PALETTE, GREY, LIME, WHITE, YELLOW, glyph } from "/outbreaks/pixels.js?v=ob5";

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // the same 4 by 4 dither as the hero

/* ---------- on a canvas: (pen, width, height, seconds, colours, data) ---------- */

// A town plan with one runner's routes on it. Streets run often glow brightest,
// which is what gives the runner away.
const LOOP = [[0.36, 0.3], [0.6, 0.18], [0.83, 0.36], [0.76, 0.72], [0.47, 0.8], [0.36, 0.3]];
const ROUTE = [[0.1, 0.86], [0.2, 0.62], [0.36, 0.58], ...LOOP.slice(0, -1), [0.36, 0.58], [0.2, 0.62], [0.1, 0.86]];
const STREETS = [[[0, 0.62], [0.36, 0.58], [0.6, 0.5], [1, 0.52]], [[0.2, 0], [0.2, 0.62], [0.1, 0.86], [0.06, 1]], [[0.6, 0], [0.6, 0.18], [0.6, 0.5], [0.62, 1]], [[0, 0.24], [0.36, 0.3]], [[0.83, 0.36], [1, 0.3]], [[0.76, 0.72], [0.9, 1]], [[0.47, 0.8], [0.4, 1]], [[0.83, 0.36], [0.86, 0]]];
const walk = (points, w, h, step) => {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0, x1, y1] = [points[i - 1][0] * w, points[i - 1][1] * h, points[i][0] * w, points[i][1] * h];
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < steps; k++) out.push([x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps]);
  }
  return out;
};
const heatmap = (pen, w, h, t, ink) => {
  pen.lineWidth = 1; pen.strokeStyle = ink.muted; pen.globalAlpha = 0.45;
  for (const street of STREETS) { pen.beginPath(); street.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x * w, y * h)); pen.stroke(); }
  const dots = walk(ROUTE, w, h, 5); const at = Math.floor(t / 7 * dots.length); const lap = Math.floor(at / dots.length); const here = at % dots.length;
  pen.fillStyle = ink.heat;
  dots.forEach(([x, y], i) => {
    const runs = 3 + lap % 3 + (i <= here ? 1 : 0); const behind = i <= here ? clamp(1 - (here - i) / 26) : 0;
    pen.globalAlpha = clamp(0.34 + runs * 0.08 + behind * 0.3); const r = 1.5 + behind * 1.3;
    pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
  });
  const [x, y] = dots[here]; pen.globalAlpha = 1; pen.fillStyle = ink.text; pen.beginPath(); pen.arc(x, y, 3.4, 0, TAU); pen.fill();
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

const DRAWINGS = { heatmap: [heatmap, 4.6], outbreaks: [outbreaks, 3.4], "internet-weather": [weather, 2], "space-desk": [globe, 0], watchfloor: [watchfloor, 0], observer: [observer, 2.2] };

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
  const colour = () => { const style = getComputedStyle(canvas); const get = (name) => style.getPropertyValue(name).trim(); ink = { text: get("--text"), muted: get("--muted"), accent: get("--accent-blue"), heat: get("--launch-heat"), square: get("--launch-square"), dim: Number(get("--launch-dim")), font: style.fontFamily }; show(); };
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
