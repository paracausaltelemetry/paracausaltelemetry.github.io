// Draws Internet weather's canvas: a dotted world where outages flicker and
// attacks stream from one country to another, and a row of rain gauges for the
// ports being knocked on. Colours come from the --iw-* values in
// internet-weather.css. The still parts are drawn once and kept.
import { NARROW, along, curve, landAt, number } from "./model.js?v=iw19";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const WIDE = 360 * NARROW; const mix = (a, b, t) => a + (b - a) * t; const ease = (t) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const chance = (n) => { const x = Math.sin(n * 127.1) * 43_758.5453; return x - Math.floor(x); }; // the same number every time for the same n

export class WeatherMap {
  constructor(canvas) {
    this.canvas = canvas; this.pen = canvas.getContext("2d"); this.under = document.createElement("canvas"); this.map = null; this.still = false;
    this.cam = { x: 0, y: 14, zoom: 1 }; this.move = null; this.key = ""; this.scene = { kind: "map", levels: null, out: new Map(), paths: [], strength: 1, labels: [], here: null, pick: -1 }; this.gauges = []; this.wet = 0;
    this.resize();
  }
  resize() {
    const { width, height } = this.canvas.getBoundingClientRect(); this.w = Math.max(1, width); this.h = Math.max(1, height); this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [this.canvas, this.under]) { c.width = Math.round(this.w * this.ratio); c.height = Math.round(this.h * this.ratio); }
    this.font = getComputedStyle(this.canvas).fontFamily; this.key = "";
  }
  recolour() {
    const style = getComputedStyle(this.canvas); this.colours = Object.fromEntries(["land", "attack", "out", "text", "back"].map((name) => [name, style.getPropertyValue(`--iw-${name}`).trim().split(/\s+/).join(",")])); this.key = "";
  }
  ink(name, alpha = 1) { return `rgba(${this.colours[name]},${alpha})`; }
  setMap(map) { this.map = map; this.key = ""; }
  show(scene) { this.scene = { kind: "map", levels: null, out: new Map(), paths: [], strength: 1, labels: [], here: null, pick: -1, ...scene }; this.key = ""; this.ends = []; const most = Math.max(...this.scene.paths.map((p) => p.share), 0.001); this.scene.paths = this.scene.paths.map((p, k) => ({ ...p, ...curve(p.a, p.b), weight: Math.sqrt(p.share / most), seed: k })); }
  setGauges(gauges) { this.gauges = gauges; this.key = ""; }

  /* ---------- the camera ---------- */
  get fit() { return Math.min(this.w / WIDE, this.h / (this.map ? this.map.north - this.map.south : 140)); }
  hold({ x, y, zoom }) { // never show more sea than there is
    const s = this.fit * zoom; const north = this.map?.north ?? 84, south = this.map?.south ?? -56; const halfW = this.w / 2 / s, halfH = this.h / 2 / s;
    return { zoom, x: halfW >= WIDE / 2 ? 0 : Math.max(-WIDE / 2 + halfW, Math.min(WIDE / 2 - halfW, x)), y: halfH >= (north - south) / 2 ? (north + south) / 2 : Math.max(south + halfH, Math.min(north - halfH, y)) };
  }
  go(to, seconds = 0) { const next = this.hold(to); if (!seconds) { this.cam = next; this.move = null; this.key = ""; return; } this.move = { from: this.cam, to: next, start: performance.now(), length: seconds * 1000 }; }
  world(seconds) { this.go({ x: 0, y: 14, zoom: 1 }, seconds); }
  zoomTo(country, seconds) { this.go({ x: country.lon * NARROW, y: country.lat, zoom: Math.max(1.6, Math.min(4.5, 72 / Math.sqrt(Math.max(1, country.squares)))) }, seconds); }
  travel() {
    if (!this.move) return; const { from, to, start, length } = this.move; const t = Math.min(1, (performance.now() - start) / length); const e = ease(t);
    this.cam = t === 1 ? to : { x: mix(from.x, to.x, e), y: mix(from.y, to.y, e), zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), e)) }; this.key = ""; if (t === 1) this.move = null;
  }
  at(x, y) { const s = this.fit * this.cam.zoom; return [this.w / 2 + (x - this.cam.x) * s, this.h / 2 - (y - this.cam.y) * s]; }
  spot(country) { return this.at(country.lon * NARROW, country.lat); }
  from(px, py) { const s = this.fit * this.cam.zoom; return [(this.cam.x + (px - this.w / 2) / s) / NARROW, this.cam.y - (py - this.h / 2) / s]; }
  // The country under a point, or the nearest small one beside it.
  hit(px, py, reach = 12) {
    if (!this.map || this.scene.kind !== "map") return -1; const [lon, lat] = this.from(px, py); let best = landAt(this.map, lon, lat); if (best >= this.map.countries.length) best = -1; let near = reach;
    this.map.countries.forEach((c, k) => { if (c.squares > 12 && !this.scene.out.has(k)) return; const [x, y] = this.spot(c); const d = Math.hypot(x - px, y - py) * (best >= 0 && best !== k ? 2 : 1); if (d < near) { near = d; best = k; } });
    return best;
  }

  /* ---------- the land ---------- */
  drawLand() {
    const { map, scene, ratio } = this; this.flicker = []; const pen = this.under.getContext("2d"); pen.clearRect(0, 0, this.under.width, this.under.height); if (!map) return;
    const cell = Math.max(2, Math.round((this.w < 620 ? 2 : 3) * ratio)), dot = Math.max(1, Math.round(cell * 0.67)); const cols = Math.ceil(this.under.width / cell), rows = Math.ceil(this.under.height / cell); const plain = scene.levels ? 0.24 : 0.42;
    const tones = { plain: this.ink("land", 0.5), level: this.ink("attack", 1), pick: this.ink("text", 0.95) }; let tone = "";
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
      const [lon, lat] = this.from((col + 0.5) * cell / ratio, (row + 0.5) * cell / ratio); const k = landAt(map, lon, lat); if (k < 0) continue;
      const limit = BAYER[(row & 3) * 4 + (col & 3)]; const level = scene.levels?.[k] ?? 0;
      if (scene.out.has(k)) { this.flicker.push(col * cell, row * cell, dot, scene.out.get(k), limit); continue; }
      const next = k === scene.pick ? "pick" : level ? "level" : "plain"; const dense = next === "pick" ? 0.8 : level ? 0.16 + 0.84 * level : plain; if (dense <= limit) continue;
      if (next !== tone) { tone = next; pen.fillStyle = tones[tone]; } pen.fillRect(col * cell, row * cell, dot, dot);
    }
  }
  drawOut(time) {
    const { pen, flicker } = this; const tick = this.still ? 0 : Math.floor(time / 140);
    for (const [alpha, lowest] of [[1, 0.42], [0.3, 0]]) { // most squares are lit, a few drop out, and which ones keeps changing
      pen.fillStyle = this.ink("out", alpha);
      for (let k = 0; k < flicker.length; k += 5) { const [x, y, dot, reach, limit] = [flicker[k], flicker[k + 1], flicker[k + 2], flicker[k + 3], flicker[k + 4]]; if (limit > (reach === 3 ? 0.95 : 0.55)) continue; const steady = this.still ? 0.7 : chance(k + Math.floor((tick + chance(k) * 9) / 9) * 7919); if (steady >= lowest === (alpha === 1)) pen.fillRect(x, y, dot, dot); }
    }
  }

  /* ---------- the streams ---------- */
  drawPaths(time) {
    const { pen, scene, ratio } = this; const [left, top] = this.at(-WIDE / 2, this.map.north), [right, foot] = this.at(WIDE / 2, this.map.south); const dashed = scene.dashed; const ends = this.ends = [];
    pen.save(); pen.beginPath(); pen.rect(left, top, right - left, foot - top); pen.clip();
    for (const p of scene.paths) {
      if (p.far < 0.5) continue; const over = p.x2 > WIDE / 2 ? [0, -WIDE] : p.x2 < -WIDE / 2 ? [0, WIDE] : [0];
      for (const off of over) {
        const [x0, y0] = this.at(p.x0 + off, p.y0), [x1, y1] = this.at(p.x1 + off, p.y1), [x2, y2] = this.at(p.x2 + off, p.y2);
        pen.beginPath(); pen.moveTo(x0, y0); pen.quadraticCurveTo(x1, y1, x2, y2); pen.lineWidth = dashed ? 1.5 : 1; pen.setLineDash(dashed ? [4, 4] : []); pen.lineDashOffset = dashed && !this.still ? -time / 90 : 0;
        pen.strokeStyle = this.ink(dashed ? "text" : "attack", (dashed ? 0.75 : this.still ? 0.25 + 0.55 * p.weight : 0.1 + 0.2 * p.weight) * scene.strength); pen.stroke(); pen.setLineDash([]);
        if (dashed) { ends.push([x2, y2]); continue; }
        const many = Math.max(1, Math.round((2 + 20 * p.weight) * scene.strength * Math.min(1, 0.35 + p.far / 90))); const lap = 1500 + p.far * 42; const px = (this.w < 620 ? 2 : 2.5) + p.weight;
        for (let k = 0; k < many; k += 1) for (const [behind, alpha] of this.still ? [[0, 0.9]] : [[0, 1], [0.012, 0.45], [0.024, 0.2]]) {
          const t = ((this.still ? 0 : time / lap) + chance(p.seed * 53 + k) - behind + 1) % 1; const [x, y] = along({ x0, y0, x1, y1, x2, y2 }, t); pen.fillStyle = this.ink("attack", alpha * Math.min(1, t * 8, (1 - t) * 8)); pen.fillRect(Math.round((x - px / 2) * ratio) / ratio, Math.round((y - px / 2) * ratio) / ratio, px, px);
        }
      }
    }
    pen.restore();
  }

  /* ---------- names ---------- */
  label(text, x, y, colour, taken, { size = 14, weight = 600, gap = 9 } = {}) {
    const { pen } = this; pen.font = `${weight} ${size}px ${this.font}`; const wide = pen.measureText(text).width, tall = size + 5;
    const free = [[x + gap, y - tall / 2], [x - gap - wide, y - tall / 2], [x - wide / 2, y - gap - tall], [x - wide / 2, y + gap], [x + gap, y - tall * 1.5], [x + gap, y + tall * 0.5], [x - gap - wide, y - tall * 1.5], [x - gap - wide, y + tall * 0.5]].find(([a, b]) => a > 4 && b > 4 && a + wide < this.w - 4 && b + tall < this.h - 4 && taken.every(([c, d, e, f]) => a > c + e || a + wide < c || b > d + f || b + tall < d));
    if (!free) return false; taken.push([free[0], free[1], wide, tall]); pen.textAlign = "left"; pen.textBaseline = "middle"; pen.lineJoin = "round"; pen.strokeStyle = this.ink("back", 0.95); pen.lineWidth = 7; pen.strokeText(text, free[0], free[1] + tall / 2); pen.fillStyle = colour; pen.fillText(text, free[0], free[1] + tall / 2); return true;
  }
  drawLabels() {
    const { pen, scene } = this; const taken = []; const size = this.w < 620 ? 12 : 14;
    const marks = scene.labels.map((one) => ({ ...one, at: this.spot(one.country) })).filter(({ at: [x, y] }) => x > 0 && y > 0 && x < this.w && y < this.h);
    for (const { at: [x, y], tone } of marks) { pen.strokeStyle = this.ink("back"); pen.lineWidth = 4; pen.strokeRect(x - 4, y - 4, 8, 8); pen.strokeStyle = this.ink(tone); pen.lineWidth = 2; pen.strokeRect(x - 4, y - 4, 8, 8); taken.push([x - 6, y - 6, 12, 12]); }
    pen.fillStyle = this.ink("text"); if (scene.dashed) for (const [x, y] of this.ends) pen.fillRect(x - 5, y - 5, 10, 10);
    const c = scene.here && !scene.labels.some((one) => one.country === scene.here) ? this.spot(scene.here) : null; const seen = c && c[0] > 6 && c[1] > 6 && c[0] < this.w - 6 && c[1] < this.h - 6; if (seen) taken.push([c[0] - 8, c[1] - 8, 16, 16]); // no name may run over the reader's own mark
    for (const { at: [x, y], tone, text } of marks) this.label(text, x, y, this.ink(tone), taken, { size });
    if (seen) {
      const [x, y] = c; const cross = () => { pen.beginPath(); pen.moveTo(x - 6, y); pen.lineTo(x + 6, y); pen.moveTo(x, y - 6); pen.lineTo(x, y + 6); pen.stroke(); }; pen.strokeStyle = this.ink("back"); pen.lineWidth = 5; cross(); pen.strokeStyle = this.ink("text"); pen.lineWidth = 2; cross(); this.label("You", x, y, this.ink("text"), taken, { size, weight: 500 });
    }
  }

  /* ---------- the rain gauges ---------- */
  // The gauges are drawn once they are full and kept. Only the drops, behind them, move.
  get rack() {
    const small = this.w < 620; const list = this.gauges.slice(0, small ? 7 : 12); const step = this.w / Math.max(1, list.length), wide = Math.min(64, Math.round(step * (small ? 0.6 : 0.56))); const top = small ? 40 : 58, foot = this.h - (small ? 40 : 58);
    const most = Math.max(1, ...list.map((g) => Math.max(g.sources, g.usual))) * 1.08; const rise = Math.min(1, this.wet); const high = (n) => foot - (foot - top) * n / most;
    return { small, wide, top, foot, most, rise, step, list: list.map((g, k) => ({ ...g, mid: step * (k + 0.5), x0: Math.round(step * (k + 0.5) - wide / 2), level: high(g.sources * rise), normal: high(g.usual), tone: g.up ? "out" : "attack" })) };
  }
  drawDrops(time, { wide, most, list }) {
    const { pen } = this;
    list.forEach((g, k) => { pen.fillStyle = this.ink(g.tone, 0.8); const drops = 1 + Math.round(11 * g.sources / most); for (let n = 0; n < drops; n += 1) { const lane = chance(k * 31 + n), lap = 900 + 700 * chance(k * 17 + n); const t = (time / lap + chance(n * 7 + k)) % 1; pen.fillRect(Math.round(g.x0 + 3 + lane * (wide - 8)), mix(-8, g.level - 5, t * t), 2, 6); } });
  }
  drawGauges({ small, wide, top, foot, step, list }) {
    const pen = this.under.getContext("2d"); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, this.under.width, this.under.height); pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); pen.textAlign = "center"; pen.textBaseline = "alphabetic"; const cell = 3, dot = 2;
    for (const { port, name, sources, usual, up, mid, x0, level, normal, tone } of list) {
      pen.fillStyle = this.ink(tone); for (let y = foot - cell, row = 0; y > level; y -= cell, row += 1) for (let x = x0 + 2, col = 0; x < x0 + wide - 2; x += cell, col += 1) if (0.9 > BAYER[(row & 3) * 4 + (col & 3)] || row < 1) pen.fillRect(x, y, dot, dot);
      pen.strokeStyle = this.ink("text", 0.55); pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x0 - 0.5, top - 14); pen.lineTo(x0 - 0.5, foot + 0.5); pen.lineTo(x0 + wide + 0.5, foot + 0.5); pen.lineTo(x0 + wide + 0.5, top - 14); pen.stroke();
      if (usual) { const line = (colour, thick) => { pen.strokeStyle = colour; pen.lineWidth = thick; pen.beginPath(); pen.moveTo(x0 - 5, normal); pen.lineTo(x0 + wide + 5, normal); pen.stroke(); }; line(this.ink("back"), 6); line(this.ink("text"), 2); }
      if (!small) { const y = Math.min(level, usual ? normal : level) - 9; pen.font = `500 13px ${this.font}`; pen.lineWidth = 4; pen.strokeStyle = this.ink("back"); pen.strokeText(number(sources), mid, y); pen.fillStyle = this.ink("text"); pen.fillText(number(sources), mid, y); }
      pen.fillStyle = this.ink(up ? "out" : "text"); pen.font = `600 ${small ? 13 : 16}px ${this.font}`; pen.fillText(port, mid, foot + (small ? 17 : 22)); if (name) { pen.fillStyle = this.ink("text", 0.75); pen.font = `400 ${small ? 11 : 13}px ${this.font}`; pen.fillText(name, mid, foot + (small ? 32 : 41), step - 4); }
    }
    pen.setTransform(1, 0, 0, 1, 0, 0);
  }

  draw(time) {
    const { pen, ratio, scene } = this; pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (scene.kind === "gauges") {
      const rack = this.rack; if (this.key !== "drawn") { this.drawGauges(rack); if (rack.rise === 1) this.key = "drawn"; }
      if (!this.still) { pen.setTransform(ratio, 0, 0, ratio, 0, 0); this.drawDrops(time, rack); pen.setTransform(1, 0, 0, 1, 0, 0); } pen.drawImage(this.under, 0, 0); return;
    }
    this.travel(); if (!this.map) return;
    if (this.key !== "drawn") { this.drawLand(); this.key = "drawn"; }
    pen.drawImage(this.under, 0, 0); if (this.flicker.length) this.drawOut(time);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); if (scene.paths.length) this.drawPaths(time); this.drawLabels();
  }
}
