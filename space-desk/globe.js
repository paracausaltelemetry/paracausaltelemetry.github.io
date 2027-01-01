// Draws Space desk's canvas: the Earth in the site's dots, every satellite as a
// speck, and the same specks again as the sky over one place. The specks go
// straight into the picture's pixels, which is what makes thousands of them
// cheap. Colours come from the --sd-* values in space-desk.css.
import { EARTH, GEO, above, locate, look, spot, track } from "./orbit.js?v=sd21";
import { axes, onDome } from "./desk-model.js?v=sd21";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const MOST = 2_600_000; // pixels: a bigger screen is drawn a little softer
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const turnTo = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t; // the short way round
const ease = (t) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

export class Globe {
  constructor(canvas) {
    this.canvas = canvas; this.pen = canvas.getContext("2d"); this.sky = null; this.land = null; this.lit = null; // which satellites stand out
    this.cam = { lon: 0, lat: 20, scale: 0.04, focus: [0, 0, 0], dome: 0 }; this.move = null; this.place = null; this.pick = -1; this.names = []; this.close = false; // looking along the high ring
    this.time = Date.now(); this.sunAt = [1, 0, 0];
    this.resize();
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect(); this.w = Math.max(1, width); this.h = Math.max(1, height);
    this.ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST / (this.w * this.h)));
    this.canvas.width = Math.round(this.w * this.ratio); this.canvas.height = Math.round(this.h * this.ratio);
    this.picture = new ImageData(this.canvas.width, this.canvas.height); this.pixels = new Uint32Array(this.picture.data.buffer); this.ground = new Uint32Array(this.pixels.length); this.groundKey = "";
    this.font = getComputedStyle(this.canvas).fontFamily;
  }

  recolour() {
    const style = getComputedStyle(this.canvas);
    this.colours = Object.fromEntries(["earth", "speck", "lit", "pick", "text", "back"].map((name) => { const [r, g, b] = style.getPropertyValue(`--sd-${name}`).trim().split(/\s+/).map(Number); return [name, { css: `rgb(${r} ${g} ${b})`, at: (alpha) => ((Math.round(alpha * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0 }]; }));
    this.groundKey = "";
  }

  setSky(sky) { this.sky = sky; this.at = new Float32Array(sky.count * 2); this.shown = new Uint8Array(sky.count); }
  setLand({ cols, rows }) { this.land = { cols, rows: rows.length, on: new Uint8Array(cols * rows.length) }; rows.forEach((runs, row) => { for (let k = 0; k < runs.length; k += 2) this.land.on.fill(1, row * cols + runs[k], row * cols + runs[k + 1]); }); this.groundKey = ""; }

  setLit(lit) { this.lit = lit; this.litCount = lit ? lit.reduce((sum, on) => sum + on, 0) : 0; }

  /* ---------- the camera ---------- */
  // `focus` is a point in km to hold in the middle, or a function giving one.
  go(to, seconds = 0) {
    const from = { ...this.cam, focus: this.focusOf(this.cam) }; const target = { ...this.cam, ...to };
    if (!seconds) { this.cam = target; this.move = null; return; }
    this.move = { from, to: target, start: performance.now(), length: seconds * 1000 };
  }
  focusOf({ focus }) { return typeof focus === "function" ? focus(this.time) : focus; }
  get moving() { return this.move !== null; }
  travel(now) {
    if (!this.move) return;
    const { from, to, start, length } = this.move; const t = Math.min(1, (now - start) / length); const e = ease(t); const b = this.focusOf(to);
    this.cam = t === 1 ? to : { lon: turnTo(from.lon, to.lon, e), lat: mix(from.lat, to.lat, e), scale: Math.exp(mix(Math.log(from.scale), Math.log(to.scale), e)), focus: from.focus.map((v, i) => mix(v, b[i], e)), dome: mix(from.dome, to.dome, e) };
    if (t === 1) this.move = null;
  }
  get domeRadius() { return Math.min(this.w, this.h) / 2 - 30; }

  /* ---------- the Earth, and the sky's own background ---------- */
  drawGround(view) {
    const { w, h, ratio, colours } = this; const { cam, radius, x0, y0 } = view; const [sx, sy, sz] = this.sunAt;
    const dome = cam.dome; const key = [cam.lon.toFixed(2), cam.lat.toFixed(2), radius.toFixed(1), x0.toFixed(1), y0.toFixed(1), dome.toFixed(3), sx.toFixed(3), sy.toFixed(3), this.place?.lat, this.place?.lon].join();
    if (key === this.groundKey) return;
    this.groundKey = key; this.ground.fill(0);
    const cell = Math.max(2, Math.round((radius < 110 && dome < 0.5 ? 2 : 3) * ratio)); const dot = Math.max(1, Math.round(cell * 0.66)); const W = this.canvas.width, H = this.canvas.height;
    const { right, up, front } = view.axes; const land = this.land; const colour = [0.3, 0.5, 0.62, 0.9].map((a) => colours.earth.at(a));
    const put = (col, row, value, tone) => { if (value <= BAYER[(row & 3) * 4 + (col & 3)]) return; const x1 = Math.min(W, col * cell + dot), y1 = Math.min(H, row * cell + dot); for (let y = row * cell; y < y1; y += 1) this.ground.fill(tone, y * W + col * cell, y * W + x1); };
    if (dome < 1 && land) {
      const fade = 1 - dome; const top = Math.max(0, Math.floor((y0 - radius) * ratio / cell)), bottom = Math.min(Math.ceil(H / cell), Math.ceil((y0 + radius) * ratio / cell));
      for (let row = top; row < bottom; row += 1) {
        const v = (y0 - (row + 0.5) * cell / ratio) / radius; const half = Math.sqrt(Math.max(0, 1 - v * v)) * radius; const left = Math.max(0, Math.floor((x0 - half) * ratio / cell)), end = Math.min(Math.ceil(W / cell), Math.ceil((x0 + half) * ratio / cell));
        for (let col = left; col < end; col += 1) {
          const u = ((col + 0.5) * cell / ratio - x0) / radius; const d = 1 - u * u - v * v; if (d <= 0) continue;
          const z = Math.sqrt(d); const X = right[0] * u + up[0] * v + front[0] * z, Y = right[1] * u + up[1] * v + front[1] * z, Z = up[2] * v + front[2] * z;
          const r = Math.min(land.rows - 1, Math.floor((0.5 - Math.asin(Z > 1 ? 1 : Z < -1 ? -1 : Z) / Math.PI) * land.rows)); const c = Math.min(land.cols - 1, Math.floor((Math.atan2(Y, X) / (Math.PI * 2) + 0.5) * land.cols));
          const day = step(-0.1, 0.3, X * sx + Y * sy + Z * sz); const isLand = land.on[r * land.cols + c];
          put(col, row, (isLand ? 0.46 + 0.46 * day : 0.02 + 0.13 * day) * (0.7 + 0.3 * z) * fade, isLand ? colour[day > 0.5 ? 3 : 1] : colour[day > 0.5 ? 2 : 0]);
        }
      }
    }
    if (dome > 0 && this.place) {
      const r = this.domeRadius; const cx = w / 2, cy = h / 2; const sun = look(this.spot, [sx * 1.5e8, sy * 1.5e8, sz * 1.5e8]); const day = step(-12, 10, sun.high); const [ux, uy] = onDome(sun, r);
      for (let row = Math.floor((cy - r) * ratio / cell); row * cell < (cy + r) * ratio; row += 1) for (let col = Math.floor((cx - r) * ratio / cell); col * cell < (cx + r) * ratio; col += 1) {
        const x = (col + 0.5) * cell / ratio - cx, y = (row + 0.5) * cell / ratio - cy; const out = Math.hypot(x, y) / r; if (out > 1 || row < 0 || col < 0) continue;
        const near = Math.max(0, 1 - Math.hypot(x - ux, y - uy) / (r * 0.75));
        put(col, row, (0.16 * step(0.72, 1, out) + day * (0.06 + 0.22 * out * out + 0.5 * near * near)) * dome, colour[near > 0.45 ? 2 : 1]);
      }
    }
  }

  /* ---------- the satellites ---------- */
  drawSpecks(view) {
    const { sky, at, shown, lit, ratio, colours, pixels } = this; const { cam, x0, y0, axes: { right, up, front } } = view; const W = this.canvas.width, H = this.canvas.height; const place = sky.place; const s = cam.scale;
    const dome = cam.dome; const r = this.domeRadius; const cx = this.w / 2, cy = this.h / 2; const spotNow = this.spot; const some = lit !== null; const small = view.radius < 150; const few = some && this.litCount < 700;
    const size = (px) => Math.max(1, Math.round(px * ratio)); const [plain, bright, high] = [size(small ? 1.2 : 1.7), size(few ? this.w < 500 ? 3 : 4 : small ? 1.4 : 1.9), size(2.4)]; const domed = size(2.8);
    const tone = { front: colours.speck.at(some ? dome > 0.5 ? 0.45 : 0.26 : 0.88), back: colours.speck.at(some ? 0.12 : 0.36), lit: colours.lit.at(1), litBack: colours.lit.at(0.55) };
    const limit = (EARTH + 60) ** 2;
    const paint = (x, y, px, colour) => { const x1 = Math.round(x * ratio - px / 2), y1 = Math.round(y * ratio - px / 2); if (x1 < 0 || y1 < 0 || x1 + px > W || y1 + px > H) return false; for (let row = y1; row < y1 + px; row += 1) for (let col = x1; col < x1 + px; col += 1) pixels[row * W + col] = colour; return true; };
    const draw = (k, special) => {
      const o = k * 3; const X = place[o], Y = place[o + 1], Z = place[o + 2]; const across = X * right[0] + Y * right[1], along = X * up[0] + Y * up[1] + Z * up[2], depth = X * front[0] + Y * front[1] + Z * front[2];
      let x = x0 + across * s, y = y0 - along * s; let seen = depth > 0 || across * across + along * along > limit; const overhead = dome > 0 && spotNow && above(spotNow, place, o);
      if (dome > 0) {
        if (overhead) { const [dx, dy] = onDome(look(spotNow, place, o), r); x = seen ? mix(x, cx + dx, dome) : cx + dx; y = seen ? mix(y, cy + dy, dome) : cy + dy; seen = seen || dome > 0.6; }
        else if (dome === 1 || (k * 7 % 32) / 32 < dome) seen = false; // the rest drop away a few at a time
      }
      if (!seen) { shown[k] = 0; return; }
      const far = depth < 0 && dome < 0.5; const px = dome > 0.5 ? (special ? domed + size(few ? 2 : 0.6) : domed) : special ? bright : X * X + Y * Y + Z * Z > 4e8 ? high : plain;
      at[k * 2] = x; at[k * 2 + 1] = y; shown[k] = paint(x, y, px, special ? (far ? tone.litBack : tone.lit) : far ? tone.back : tone.front) ? 1 : 0;
    };
    // Those that stand out go on last, so nothing covers them.
    for (let k = 0; k < sky.count; k += 1) if (!some || !lit[k]) draw(k, false);
    if (some) for (let k = 0; k < sky.count; k += 1) if (lit[k]) draw(k, true);
  }

  /* ---------- lines and labels ---------- */
  toScreen(view, [x, y, z]) { const { right, up, front } = view.axes; const across = x * right[0] + y * right[1], along = x * up[0] + y * up[1] + z * up[2], depth = x * front[0] + y * front[1] + z * front[2]; return { x: view.x0 + across * this.cam.scale, y: view.y0 - along * this.cam.scale, front: depth > 0, seen: depth > 0 || Math.hypot(across, along) > EARTH }; }
  drawTrack(view) {
    const { pen, sky, pick, colours } = this; const dome = this.cam.dome; if (pick < 0 || (dome > 0 && dome < 1)) return;
    pen.strokeStyle = colours.pick.css; pen.lineWidth = 1.5;
    if (dome === 1) {
      const lap = 86_400_000 / sky.n[pick]; const at = [0, 0, 0]; let on = false; pen.beginPath(); pen.globalAlpha = 0.8; const [cx, cy, r] = [this.w / 2, this.h / 2, this.domeRadius];
      for (let p = -30; p <= 120; p += 1) { const seen = look(this.spot, locate(sky, pick, this.time + p / 120 * Math.min(lap, 7_200_000), at)); if (seen.high < 0) { on = false; continue; } const [x, y] = onDome(seen, r); pen[on ? "lineTo" : "moveTo"](cx + x, cy + y); on = true; }
      pen.stroke(); pen.globalAlpha = 1; return;
    }
    if (!this.path || this.path.pick !== pick || Math.abs(this.path.time - this.time) > 20_000) this.path = { pick, time: this.time, line: track(sky, pick, this.time) };
    const { line } = this.path;
    for (const near of [false, true]) {
      pen.beginPath(); pen.globalAlpha = (near ? 0.9 : 0.35) * (this.close ? 0.4 : 1); let on = false;
      for (let p = 0; p < line.length; p += 3) { const s = this.toScreen(view, [line[p], line[p + 1], line[p + 2]]); if (!s.seen || s.front !== near) { on = false; continue; } pen[on ? "lineTo" : "moveTo"](s.x, s.y); on = true; }
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }
  label(text, x, y, colour, taken, { gap = 11, size = 14, weight = 600, top = false } = {}) {
    const { pen } = this; pen.font = `${weight} ${size}px ${this.font}`; const wide = pen.measureText(text).width; const tall = size + 5;
    const spots = [[x + gap, y - tall / 2], [x - gap - wide, y - tall / 2], [x - wide / 2, y - gap - tall], [x - wide / 2, y + gap], [x + gap, y - tall * 1.6], [x + gap, y + tall * 0.6], [x - gap - wide, y - tall * 1.6], [x - gap - wide, y + tall * 0.6]]; if (top) spots.unshift(...spots.splice(2, 2));
    const free = spots.find(([a, b]) => a > 4 && b > 4 && a + wide < this.w - 4 && b + tall < this.h - 4 && taken.every(([c, d, e, f]) => a > c + e || a + wide < c || b > d + f || b + tall < d));
    if (!free) return false;
    taken.push([free[0], free[1], wide, tall]); pen.textAlign = "left"; pen.textBaseline = "middle"; pen.lineJoin = "round"; pen.strokeStyle = this.colours.back.css; pen.lineWidth = 4; pen.strokeText(text, free[0], free[1] + tall / 2); pen.fillStyle = colour; pen.fillText(text, free[0], free[1] + tall / 2);
    return true;
  }
  drawLabels(view) {
    const { pen, colours, at, shown, pick, place } = this; const dome = this.cam.dome; const taken = [];
    if (dome === 1) {
      const [cx, cy, r] = [this.w / 2, this.h / 2, this.domeRadius]; pen.strokeStyle = colours.text.css; pen.globalAlpha = 0.45; pen.lineWidth = 1; pen.beginPath(); pen.arc(cx, cy, r, 0, 7); pen.stroke(); pen.globalAlpha = 0.18; for (const high of [30, 60]) { pen.beginPath(); pen.arc(cx, cy, r * (1 - high / 90), 0, 7); pen.stroke(); }
      pen.globalAlpha = 1; pen.fillStyle = colours.text.css; pen.font = `600 14px ${this.font}`; pen.textAlign = "center"; pen.textBaseline = "middle"; for (const [name, way] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]]) { const [x, y] = onDome({ high: -90 * 15 / r, way }, r); pen.fillText(name, cx + x, cy + y); }
      const sun = look(this.spot, this.sunAt.map((v) => v * 1.5e8)); if (sun.high > -1) { const [x, y] = onDome(sun, r); pen.strokeStyle = colours.text.css; pen.lineWidth = 1.5; pen.beginPath(); pen.arc(cx + x, cy + y, 7, 0, 7); pen.stroke(); this.label("Sun", cx + x, cy + y, colours.text.css, taken, { gap: 13, size: 13, weight: 500 }); }
    } else if (place && dome === 0 && view.radius > 90) {
      const s = this.toScreen(view, this.spot.at); if (s.front) { pen.strokeStyle = colours.back.css; pen.lineWidth = 5; const cross = () => { pen.beginPath(); pen.moveTo(s.x - 6, s.y); pen.lineTo(s.x + 6, s.y); pen.moveTo(s.x, s.y - 6); pen.lineTo(s.x, s.y + 6); pen.stroke(); }; cross(); pen.strokeStyle = colours.text.css; pen.lineWidth = 2; cross(); this.label(place.name, s.x, s.y, colours.text.css, taken, { size: 13, weight: 500 }); }
    }
    const mark = (k, colour) => { const x = at[k * 2], y = at[k * 2 + 1]; pen.strokeStyle = colour; pen.lineWidth = 2; pen.strokeRect(x - 6, y - 6, 12, 12); taken.push([x - 7, y - 7, 14, 14]); return [x, y]; };
    if (pick >= 0 && shown[pick]) { const [x, y] = mark(pick, colours.pick.css); pen.fillStyle = colours.pick.css; pen.fillRect(x - 2.5, y - 2.5, 5, 5); this.label(this.names.find(([k]) => k === pick)?.[1] ?? this.nice(pick), x, y, colours.pick.css, taken, { size: 15, top: this.close }); }
    for (const [k, name] of this.names) if (k !== pick && shown[k] && at[k * 2] > 0) this.label(name, at[k * 2], at[k * 2 + 1], colours.text.css, taken, { gap: 8, size: 13, weight: 500, top: this.close });
  }
  nice(k) { return this.sky.names[k]; }

  /* ---------- one picture ---------- */
  draw(time, sunAt) {
    this.time = time; this.sunAt = sunAt; this.travel(performance.now()); if (this.place) this.spot ??= spot(this.place.lat, this.place.lon);
    const { cam, pen } = this; const base = axes(cam.lon, cam.lat); const f = this.focusOf(cam); const s = cam.scale; const dot = (a) => f[0] * a[0] + f[1] * a[1] + f[2] * a[2];
    const view = { cam, axes: base, focus: f, radius: EARTH * s, x0: this.w / 2 - dot(base.right) * s, y0: this.h / 2 + dot(base.up) * s }; this.view = view;
    this.drawGround(view); this.pixels.set(this.ground);
    if (this.sky) this.drawSpecks(view);
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.putImageData(this.picture, 0, 0); pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    if (cam.dome < 1) {
      pen.globalAlpha = 0.4 * (1 - cam.dome); pen.strokeStyle = this.colours.earth.css; pen.lineWidth = 1; pen.beginPath(); pen.arc(view.x0, view.y0, view.radius, 0, 7); pen.stroke();
      if (cam.scale * GEO < Math.min(this.w, this.h) && this.rings) { pen.globalAlpha = 0.25; pen.strokeStyle = this.colours.text.css; pen.beginPath(); pen.ellipse(view.x0, view.y0, GEO * s, GEO * s * Math.abs(Math.sin(cam.lat * Math.PI / 180)), 0, 0, 7); pen.stroke(); }
      pen.globalAlpha = 1;
    }
    if (this.sky) { this.drawTrack(view); this.drawLabels(view); }
  }
  setPlace(place) { this.place = place; this.spot = place ? spot(place.lat, place.lon) : null; this.groundKey = ""; }

  // The satellite nearest to a click, if any is close.
  hit(x, y, reach = 12) {
    let best = -1, near = reach; if (!this.sky) return best;
    for (let k = 0; k < this.sky.count; k += 1) { if (!this.shown[k]) continue; const d = Math.hypot(this.at[k * 2] - x, this.at[k * 2 + 1] - y) - (this.lit?.[k] ? 4 : 0); if (d < near) { near = d; best = k; } }
    return best;
  }
}
