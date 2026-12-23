// The screen every exhibit draws on: sixteen colours, 200 rows, and 320 or 640
// pixels across, shown at 4:3 like the monitors of the time. Text is 8 by 8,
// so a row holds 40 or 80 characters and 25 rows fit.

// The usual sixteen PC colours, in their usual order.
export const PALETTE = [
  [0, 0, 0], [0, 0, 170], [0, 170, 0], [0, 170, 170], [170, 0, 0], [170, 0, 170], [170, 85, 0], [170, 170, 170],
  [85, 85, 85], [85, 85, 255], [85, 255, 85], [85, 255, 255], [255, 85, 85], [255, 85, 255], [255, 255, 85], [255, 255, 255]
];
export const [BLACK, BLUE, GREEN, CYAN, RED, MAGENTA, BROWN, GREY, DARK, SKY, LIME, AQUA, CORAL, PINK, YELLOW, WHITE] = PALETTE.keys();
export const ROWS = 200;

// Eight bytes a character, top row first, lowest bit on the left. After the
// public domain font8x8 set, from space to tilde.
const ASCII = "0000000000000000183C3C18180018003636000000000000" + "36367F367F3636000C3E031E301F0C00006333180C666300"
  + "1C361C6E3B336E000606030000000000180C0606060C1800" + "060C1818180C060000663CFF3C660000000C0C3F0C0C0000"
  + "00000000000C0C060000003F0000000000000000000C0C00" + "6030180C060301003E63737B6F673E000C0E0C0C0C0C3F00"
  + "1E33301C06333F001E33301C30331E00383C36337F307800" + "3F031F3030331E001C06031F33331E003F3330180C0C0C00"
  + "1E33331E33331E001E33333E30180E00000C0C00000C0C00" + "000C0C00000C0C06180C0603060C180000003F00003F0000"
  + "060C1830180C06001E3330180C000C003E637B7B7B031E00" + "0C1E33333F3333003F66663E66663F003C66030303663C00"
  + "1F36666666361F007F46161E16467F007F46161E16060F00" + "3C66030373667C003333333F333333001E0C0C0C0C0C1E00"
  + "7830303033331E006766361E366667000F06060646667F00" + "63777F7F6B63630063676F7B736363001C36636363361C00"
  + "3F66663E06060F001E3333333B1E38003F66663E36666700" + "1E33070E38331E003F2D0C0C0C0C1E003333333333333F00"
  + "33333333331E0C006363636B7F7763006363361C1C366300" + "3333331E0C0C1E007F6331184C667F001E06060606061E00"
  + "03060C18306040001E18181818181E00081C366300000000" + "00000000000000FF0C0C18000000000000001E303E336E00"
  + "0706063E66663B0000001E3303331E003830303E33336E00" + "00001E333F031E001C36060F06060F0000006E33333E301F"
  + "0706366E666667000C000E0C0C0C1E00300030303033331E" + "070666361E3667000E0C0C0C0C0C1E000000337F7F6B6300"
  + "00001F333333330000001E3333331E0000003B66663E060F" + "00006E33333E307800003B6E66060F0000003E031E301F00"
  + "080C3E0C0C2C18000000333333336E0000003333331E0C00" + "0000636B7F7F36000063361C3663000000333333" + "3E301F"
  + "00003F190C263F00380C0C070C0C38001818180018181800" + "070C0C380C0C07006E3B000000000000";
const EXTRA = {
  "\u00a3": "1C36260F06673F00", "\u00a2": "18187E03037E1818", "\u2022": "00183C7E7E3C1800", "\u25ba": "01071F7F1F070100",
  "\u2665": "367F7F7F3E1C0800", "\u00d7": "0063361C36630000", "\u2500": "000000FF00000000", "\u2502": "0808080808080808",
  "\u250c": "000000F808080808", "\u2510": "0000000F08080808", "\u2514": "080808F800000000", "\u2518": "0808080F00000000",
  "\u2550": "0000FF00FF000000", "\u2551": "1414141414141414", "\u2554": "0000FC04F4141414", "\u2557": "00001F1017141414",
  "\u255a": "1414F404FC000000", "\u255d": "141417101F000000", "\u2588": "FFFFFFFFFFFFFFFF", "\u2592": "55AA55AA55AA55AA",
  "\u2591": "2288228822882288", "\u2580": "FFFFFFFF00000000", "\u2584": "00000000FFFFFFFF", "\u25b2": "00081C3E7F000000",
  "\u25bc": "00007F3E1C080000"
};
const bytes = (hex) => hex.match(/../g).map((b) => parseInt(b, 16));
const GLYPHS = new Map([...Array(95).keys()].map((i) => [String.fromCharCode(32 + i), bytes(ASCII.slice(i * 16, i * 16 + 16))]));
for (const [ch, hex] of Object.entries(EXTRA)) GLYPHS.set(ch, bytes(hex));
export const canDraw = (text) => [...text].every((ch) => GLYPHS.has(ch));
export const glyph = (ch) => GLYPHS.get(ch) ?? GLYPHS.get("?");

// Lines that fit, broken between words.
export const wrap = (text, width) => text.split("\n").flatMap((line) => {
  const lines = [""];
  for (const word of line.split(" ")) {
    const last = lines.at(-1);
    if (last && last.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
});

// What an exhibit draws with. `show` is the only part that needs a page.
export class Screen {
  constructor(columns = 40) {
    this.columns = columns;
    this.width = columns * 8;
    this.height = ROWS;
    this.pixels = new Uint8Array(this.width * ROWS);
  }

  clear(colour = BLACK) { this.pixels.fill(colour); return this; }

  dot(x, y, colour) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.width && y < ROWS) this.pixels[y * this.width + x] = colour;
  }

  box(x, y, w, h, colour) {
    const right = Math.min(this.width, x + w);
    for (let row = Math.max(0, y); row < Math.min(ROWS, y + h); row++) this.pixels.fill(colour, row * this.width + Math.max(0, x), row * this.width + Math.max(0, right));
  }

  outline(x, y, w, h, colour) {
    this.box(x, y, w, 1, colour); this.box(x, y + h - 1, w, 1, colour);
    this.box(x, y, 1, h, colour); this.box(x + w - 1, y, 1, h, colour);
  }

  line(x0, y0, x1, y1, colour) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) this.dot(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, colour);
  }

  // One character with its top left corner at a pixel. No background if none is given.
  put(ch, x, y, colour, back = -1, size = 1) {
    const rows = glyph(ch);
    for (let r = 0; r < 8 * size; r++) for (let c = 0; c < 8 * size; c++) {
      const lit = rows[Math.floor(r / size)] >> Math.floor(c / size) & 1;
      if (lit) this.dot(x + c, y + r, colour);
      else if (back >= 0) this.dot(x + c, y + r, back);
    }
  }

  // Text by row and column, like a terminal.
  print(column, row, text, colour = GREY, back = -1) { this.write(column * 8, row * 8, text, colour, back); }
  write(x, y, text, colour = GREY, back = -1, size = 1) { [...text].forEach((ch, i) => this.put(ch, x + i * 8 * size, y, colour, back, size)); }
  lines(x, y, list, colour = GREY, gap = 11) { list.forEach((text, i) => this.write(x, y + i * gap, text, colour)); }
  centre(row, text, colour = GREY, back = -1) { this.write(Math.round((this.width - text.length * 8) / 2), row * 8, text, colour, back); }

  // Four ordered shades between two colours, the way the rest of the site shades.
  dither(x, y, w, h, colour, amount) {
    const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) if (order[(r & 3) * 4 + (c & 3)] / 16 < amount) this.dot(c, r, colour);
  }

  // Every pixel becomes a whole number of canvas pixels, so edges stay sharp.
  show(canvas) {
    const scale = this.width === 320 ? 4 : 2;
    if (canvas.width !== 1280) { canvas.width = 1280; canvas.height = 1000; }
    const small = this.small ??= Object.assign(document.createElement("canvas"), { width: this.width, height: ROWS });
    const paint = this.paint ??= small.getContext("2d");
    const image = this.image ??= paint.createImageData(this.width, ROWS);
    const data = this.data ??= new Uint32Array(image.data.buffer);
    const colours = this.colours ??= PALETTE.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0);
    for (let i = 0; i < data.length; i++) data[i] = colours[this.pixels[i]];
    paint.putImageData(image, 0, 0);
    const out = canvas.getContext("2d");
    out.imageSmoothingEnabled = false;
    out.drawImage(small, 0, 0, this.width * scale, ROWS * 5);
  }
}
