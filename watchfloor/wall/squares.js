// Draws one square for every exploited flaw, and flies them from one
// arrangement to the next. Between moves only a slow sweep of light is drawn,
// twenty times a second, because a wall screen runs all day.
const MOVE = 1300; // milliseconds in flight
const SPREAD = 700; // between the first square to leave and the last
const REST = 1000 / 20;
const PING = 2600; // milliseconds between two pings from a lit square
const TAIL = 0.22; // of the width: how far the light fades out behind the sweep

export const TONES = ["dim", "plain", "now", "yours"];
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => a + (b - a) * t;

export class Squares {
  constructor(canvas, calm) {
    this.canvas = canvas; this.pen = canvas.getContext("2d"); this.calm = calm;
    this.squares = new Map(); this.sweep = null; this.ping = false; this.colours = {}; this.started = 0;
    this.frame = 0; this.timer = 0; this.rested = false;
    this.resize();
  }

  resize() {
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = this.canvas.clientWidth; this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * this.ratio); this.canvas.height = Math.round(this.height * this.ratio);
  }

  // Colours come from the stylesheet, as "r g b / alpha", so they follow the theme and the mood.
  recolour(style) {
    for (const name of [...TONES, "light"]) {
      const [colour, alpha] = style.getPropertyValue(`--sq-${name}`).split("/");
      this.colours[name] = { fill: `rgb(${colour.trim().split(/\s+/).join(",")})`, alpha: parseFloat(alpha) };
    }
  }

  // places: Map of id to { x, y, size, tone }, on the canvas. A square that is
  // not in it falls away; one that was not there before drops in from the top.
  arrange(places, { cut = false } = {}) {
    const now = performance.now(); const calm = cut || this.calm.matches;
    this.settle(now);
    for (const [id, place] of places) if (!this.squares.has(id)) this.squares.set(id, { x: place.x, y: this.squares.size && !calm ? -place.size * 4 : place.y, size: place.size, show: this.squares.size && !calm ? 1 : 0, tone: place.tone });
    for (const [id, square] of this.squares) {
      const place = places.get(id);
      Object.assign(square, { fromX: square.x, fromY: square.y, fromSize: square.size, fromShow: square.show, was: square.tone });
      if (place) Object.assign(square, { toX: place.x, toY: place.y, toSize: place.size, toShow: 1, will: place.tone });
      else Object.assign(square, { toX: square.x, toY: this.height + square.size * 2, toSize: square.size, toShow: 0, will: "dim" });
      // Squares leave from left to right, a little out of step.
      square.wait = calm ? 0 : (0.8 * square.x / (this.width || 1) + 0.2 * Math.random()) * SPREAD;
    }
    this.started = calm ? now - MOVE - SPREAD : now;
    this.wake();
  }

  // Put every square where it is at this moment.
  settle(now) {
    const t = now - this.started; let moving = false;
    for (const square of this.squares.values()) {
      if (square.will === undefined) continue;
      const at = Math.max(0, Math.min(1, (t - square.wait) / MOVE)); const e = ease(at);
      square.x = mix(square.fromX, square.toX, e); square.y = mix(square.fromY, square.toY, e); square.size = mix(square.fromSize, square.toSize, e); square.show = mix(square.fromShow, square.toShow, e);
      square.tone = at < 0.5 ? square.was : square.will;
      if (at < 1) moving = true;
    }
    return moving;
  }

  paint(pen, square) {
    const px = (n) => Math.round(n * this.ratio);
    pen.fillRect(px(square.x), px(square.y), Math.max(1, px(square.size)), Math.max(1, px(square.size)));
  }

  // Every square, without the light. At rest this is drawn once and kept.
  drawAll(pen) {
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const tone of TONES) {
      const { fill, alpha } = this.colours[tone]; pen.fillStyle = fill;
      for (const square of this.squares.values()) if (square.tone === tone && square.show > 0.01) { pen.globalAlpha = alpha * square.show; this.paint(pen, square); }
    }
    pen.globalAlpha = 1;
  }

  draw() {
    const { pen, canvas, ratio } = this; const now = performance.now(); const moving = this.settle(now);
    if (moving) { this.rested = false; this.drawAll(pen); return true; }
    if (!this.rested) {
      for (const [id, square] of this.squares) if (square.toShow === 0) this.squares.delete(id);
      this.still ??= document.createElement("canvas");
      if (this.still.width !== canvas.width || this.still.height !== canvas.height) { this.still.width = canvas.width; this.still.height = canvas.height; }
      this.drawAll(this.still.getContext("2d"));
      this.byX = [...this.squares.values()].filter((square) => square.tone === "plain" || square.tone === "dim").sort((a, b) => a.x - b.x);
      this.lit = [...this.squares.values()].filter((square) => square.tone === "now" || square.tone === "yours");
      this.rested = true;
    }
    pen.globalAlpha = 1; pen.clearRect(0, 0, canvas.width, canvas.height); pen.drawImage(this.still, 0, 0);
    if (this.sweep === null) return false;
    const front = mix(-0.02, 1 + TAIL, this.sweep) * this.width; const tail = TAIL * this.width; const { fill, alpha } = this.colours.light;
    pen.fillStyle = fill;
    for (const square of this.byX) {
      const behind = front - square.x; if (behind > tail) continue; if (behind < 0) break;
      pen.globalAlpha = alpha * (1 - behind / tail) ** 2 * (square.tone === "dim" ? 0.4 : 1); this.paint(pen, square);
    }
    if (this.ping) {
      const t = (now % PING) / PING;
      for (const square of this.lit) {
        const out = square.size * 2.2 * (1 - (1 - t) ** 3); const side = (square.size + out * 2) * ratio;
        pen.strokeStyle = this.colours[square.tone].fill; pen.globalAlpha = (1 - t) ** 1.5 * 0.9; pen.lineWidth = Math.max(1, ratio * 1.5);
        pen.strokeRect(Math.round((square.x - out) * ratio), Math.round((square.y - out) * ratio), side, side);
      }
    }
    return false;
  }

  wake() {
    this.rested = false;
    cancelAnimationFrame(this.frame); clearTimeout(this.timer);
    const next = () => {
      const moving = this.draw();
      if (moving) this.frame = requestAnimationFrame(next);
      else if (this.sweep !== null) this.timer = setTimeout(() => { this.frame = requestAnimationFrame(next); }, REST);
    };
    this.frame = requestAnimationFrame(next);
  }
}
