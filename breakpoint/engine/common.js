// Shared by the three interpreters: errors, limits, a small virtual file
// system, text/byte helpers and the hash functions. No DOM and no eval, so the
// same files run in the browser worker and in the Node tests.

export class LimitError extends Error {}
// A level's test code runs straight after the player's script. Its lines are
// numbered from here, so a line number also says which of the two it is in.
const TESTS_FROM = 1_000_000;
export const TEST_LINE = TESTS_FROM + 1;
export const placeOf = (line, file) => (line > TESTS_FROM ? { line: line - TESTS_FROM, file: file.replace("main", "tests") } : { line, file });

// Too many calls inside each other. Firefox has its own error for it. Compare
// names only: there is next to no stack left here, and a regex needs some.
export const outOfStack = (e) => (e instanceof RangeError && e.message.startsWith("Maximum call stack")) || e?.name === "InternalError";

// An error of JavaScript's own: the engine was given a value it has no case for.
// Each language turns it into an ordinary error on the player's line.
export const isBug = (e) => [TypeError, RangeError, ReferenceError, SyntaxError].some((kind) => e instanceof kind);

export class Budget {
  constructor(steps = 4_000_000) { this.left = steps; }
  tick(n = 1) {
    this.left -= n;
    if (this.left < 0) throw new LimitError("Stopped: the script ran for too long. Check for a loop that never ends.");
  }
}

export class Output {
  constructor(limit = 200_000) { this.out = []; this.err = []; this.log = []; this.size = 0; this.limit = limit; }
  write(text, stream = "out") {
    if (!text) return;
    this.size += text.length;
    if (this.size > this.limit) throw new LimitError("Stopped: the script printed too much output.");
    this[stream].push(text);
    this.log.push({ stream, text });
  }
  get stdout() { return this.out.join(""); }
  get stderr() { return this.err.join(""); }
}

/* ---------- virtual file system ---------- */
export class VFS {
  constructor(files = {}, cwd = "/case") {
    this.nodes = new Map([["/", { dir: true, mode: 0o755, owner: "root", group: "root" }]]);
    this.cwd = cwd;
    this.mkdir(cwd);
    this.mkdir("/tmp");
    for (const [path, spec] of Object.entries(files)) {
      const file = typeof spec === "string" ? { text: spec } : spec;
      if (file.dir) { this.mkdir(path); Object.assign(this.nodes.get(this.abs(path)), { mode: file.mode ?? 0o755, owner: file.owner || "analyst", group: file.group || file.owner || "analyst" }); }
      else this.write(path, file.text ?? "", { mode: file.mode, owner: file.owner, group: file.group });
    }
  }
  abs(path, base = this.cwd) {
    const parts = [];
    for (const part of (path.startsWith("/") ? path : `${base}/${path}`).split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") parts.pop(); else parts.push(part);
    }
    return `/${parts.join("/")}`;
  }
  get(path) { return this.nodes.get(this.abs(path)); }
  exists(path) { return this.nodes.has(this.abs(path)); }
  isDir(path) { return Boolean(this.get(path)?.dir); }
  isFile(path) { const node = this.get(path); return Boolean(node && !node.dir); }
  read(path) { const node = this.get(path); return node && !node.dir ? node.text : null; }
  mkdir(path) {
    const full = this.abs(path);
    let current = "";
    for (const part of full.split("/").filter(Boolean)) {
      current += `/${part}`;
      if (!this.nodes.has(current)) this.nodes.set(current, { dir: true, mode: 0o755, owner: "analyst", group: "analyst" });
    }
  }
  write(path, text, meta = {}) {
    const full = this.abs(path);
    this.mkdir(full.slice(0, full.lastIndexOf("/")) || "/");
    const before = this.nodes.get(full);
    this.nodes.set(full, {
      dir: false, text,
      mode: meta.mode ?? before?.mode ?? 0o644,
      owner: meta.owner || before?.owner || "analyst",
      group: meta.group || meta.owner || before?.group || "analyst"
    });
  }
  remove(path) {
    const full = this.abs(path);
    for (const key of [...this.nodes.keys()]) if (key === full || key.startsWith(`${full}/`)) this.nodes.delete(key);
  }
  list(path = ".") {
    const full = this.abs(path);
    const prefix = full === "/" ? "/" : `${full}/`;
    return [...this.nodes.keys()].filter((key) => key !== "/" && key.startsWith(prefix) && !key.slice(prefix.length).includes("/"))
      .map((key) => key.slice(prefix.length)).sort();
  }
}

/* ---------- bytes ---------- */
const encoder = new TextEncoder();
export const utf8 = (text) => encoder.encode(text);
export const fromUtf8 = (bytes, fatal = false) => new TextDecoder("utf-8", { fatal, ignoreBOM: true }).decode(bytes);
export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromHex = (hex) => Uint8Array.from(hex.match(/../g) || [], (pair) => parseInt(pair, 16));
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export const toBase64 = (bytes) => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=");
  }
  return out;
};
// Returns null when the text is not valid base64.
export const fromBase64 = (text) => {
  const clean = text.replace(/\s/g, "");
  if (clean.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return null;
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const group = clean.slice(i, i + 4);
    const n = [...group].reduce((sum, ch) => (sum << 6) | (ch === "=" ? 0 : B64.indexOf(ch)), 0);
    out.push((n >> 16) & 255);
    if (group[2] !== "=") out.push((n >> 8) & 255);
    if (group[3] !== "=") out.push(n & 255);
  }
  return Uint8Array.from(out);
};

/* ---------- hashes (synchronous, so scripts can call them inline) ---------- */
const pad64 = (bytes, big) => {
  const length = (((bytes.length + 8) >> 6) + 1) << 6;
  const data = new Uint8Array(length);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  const bits = bytes.length * 8;
  if (big) { view.setUint32(length - 8, Math.floor(bits / 2 ** 32)); view.setUint32(length - 4, bits >>> 0); }
  else { view.setUint32(length - 8, bits >>> 0, true); view.setUint32(length - 4, Math.floor(bits / 2 ** 32), true); }
  return view;
};
const wordsOut = (words, big) => {
  const view = new DataView(new ArrayBuffer(words.length * 4));
  words.forEach((word, i) => view.setUint32(i * 4, word >>> 0, !big));
  return new Uint8Array(view.buffer);
};
const rol = (x, n) => (x << n) | (x >>> (32 - n));
const ror = (x, n) => (x >>> n) | (x << (32 - n));

const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
export const md5 = (bytes) => {
  const view = pad64(bytes, false);
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let off = 0; off < view.byteLength; off += 64) {
    let [a, b, c, d] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i += 1) {
      const round = i >> 4;
      let f; let g;
      if (round === 0) { f = (b & c) | (~b & d); g = i; }
      else if (round === 1) { f = (d & b) | (~d & c); g = (5 * i + 1) & 15; }
      else if (round === 2) { f = b ^ c ^ d; g = (3 * i + 5) & 15; }
      else { f = c ^ (b | ~d); g = (7 * i) & 15; }
      const next = (a + f + MD5_K[i] + view.getInt32(off + g * 4, true)) | 0;
      a = d; d = c; c = b;
      b = (b + rol(next, MD5_S[round * 4 + (i & 3)])) | 0;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  return wordsOut([a0, b0, c0, d0], false);
};
export const sha1 = (bytes) => {
  const view = pad64(bytes, true);
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Int32Array(80);
  for (let off = 0; off < view.byteLength; off += 64) {
    for (let i = 0; i < 80; i += 1) w[i] = i < 16 ? view.getInt32(off + i * 4) : rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i += 1) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1]
        : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      const next = (rol(a, 5) + f + e + k + w[i]) | 0;
      e = d; d = c; c = rol(b, 30); b = a; a = next;
    }
    [a, b, c, d, e].forEach((value, i) => { h[i] = (h[i] + value) | 0; });
  }
  return wordsOut(h, true);
};

// SHA-2 constants are the fractional parts of square and cube roots of primes.
const PRIMES = [];
for (let n = 2; PRIMES.length < 80; n += 1) if (PRIMES.every((p) => n % p)) PRIMES.push(n);
const iroot = (value, k) => { // integer k-th root of a BigInt
  let low = 0n; let high = 1n << 100n;
  while (low < high) { const mid = (low + high + 1n) >> 1n; if (mid ** k <= value) low = mid; else high = mid - 1n; }
  return low;
};
const rootBits = (prime, k, bits) => iroot(BigInt(prime) << (BigInt(bits) * k), k) & ((1n << BigInt(bits)) - 1n);
const K256 = Int32Array.from(PRIMES.slice(0, 64), (p) => Number(rootBits(p, 3n, 32)) | 0);
const H256 = PRIMES.slice(0, 8).map((p) => Number(rootBits(p, 2n, 32)) | 0);
const W256 = new Int32Array(64);
const block256 = (h, view, off) => {
  const w = W256;
  for (let i = 0; i < 16; i += 1) w[i] = view.getInt32(off + i * 4);
  for (let i = 16; i < 64; i += 1) {
    const x = w[i - 15]; const y = w[i - 2];
    w[i] = (w[i - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + w[i - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0;
  }
  let a = h[0]; let b = h[1]; let c = h[2]; let d = h[3]; let e = h[4]; let f = h[5]; let g = h[6]; let hh = h[7];
  for (let i = 0; i < 64; i += 1) {
    const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
    const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
};
export const sha256 = (bytes) => {
  const view = pad64(bytes, true);
  const h = Int32Array.from(H256);
  for (let off = 0; off < view.byteLength; off += 64) block256(h, view, off);
  return wordsOut([...h], true);
};

const M64 = (1n << 64n) - 1n;
const K512 = PRIMES.map((p) => rootBits(p, 3n, 64));
const H512 = PRIMES.slice(0, 8).map((p) => rootBits(p, 2n, 64));
const ror64 = (x, n) => ((x >> n) | (x << (64n - n))) & M64;
export const sha512 = (bytes) => {
  const length = (((bytes.length + 16) >> 7) + 1) << 7;
  const data = new Uint8Array(length);
  data.set(bytes); data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setBigUint64(length - 8, BigInt(bytes.length * 8));
  const h = [...H512];
  for (let off = 0; off < length; off += 128) {
    const w = [];
    for (let i = 0; i < 80; i += 1) {
      if (i < 16) { w.push(view.getBigUint64(off + i * 8)); continue; }
      const x = w[i - 15]; const y = w[i - 2];
      w.push((w[i - 16] + (ror64(x, 1n) ^ ror64(x, 8n) ^ (x >> 7n)) + w[i - 7] + (ror64(y, 19n) ^ ror64(y, 61n) ^ (y >> 6n))) & M64);
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 80; i += 1) {
      const t1 = hh + (ror64(e, 14n) ^ ror64(e, 18n) ^ ror64(e, 41n)) + ((e & f) ^ (~e & M64 & g)) + K512[i] + w[i];
      const t2 = (ror64(a, 28n) ^ ror64(a, 34n) ^ ror64(a, 39n)) + ((a & b) ^ (a & c) ^ (b & c));
      hh = g; g = f; f = e; e = (d + t1) & M64; d = c; c = b; b = a; a = (t1 + t2) & M64;
    }
    [a, b, c, d, e, f, g, hh].forEach((value, i) => { h[i] = (h[i] + value) & M64; });
  }
  const out = new DataView(new ArrayBuffer(64));
  h.forEach((word, i) => out.setBigUint64(i * 8, word));
  return new Uint8Array(out.buffer);
};

export const HASHES = {
  md5: { fn: md5, block: 64, size: 16 },
  sha1: { fn: sha1, block: 64, size: 20 },
  sha256: { fn: sha256, block: 64, size: 32 },
  sha512: { fn: sha512, block: 128, size: 64 }
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
};
export const hmac = (name, key, message) => {
  const { fn, block } = HASHES[name];
  const padded = new Uint8Array(block);
  padded.set(key.length > block ? fn(key) : key);
  return fn(concat(padded.map((b) => b ^ 0x5c), fn(concat(padded.map((b) => b ^ 0x36), message))));
};
export const pbkdf2 = (name, password, salt, rounds, length) => {
  const blocks = [];
  for (let index = 1; blocks.length * HASHES[name].size < length; index += 1) {
    let u = hmac(name, password, concat(salt, Uint8Array.from([index >>> 24, (index >>> 16) & 255, (index >>> 8) & 255, index & 255])));
    const t = Uint8Array.from(u);
    for (let round = 1; round < rounds; round += 1) {
      u = hmac(name, password, u);
      for (let i = 0; i < t.length; i += 1) t[i] ^= u[i];
    }
    blocks.push(t);
  }
  return concat(...blocks).slice(0, length);
};

/* ---------- time: scripts see naive times as UTC, so results never depend on
   the player's own time zone ---------- */
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const pad = (value, width = 2) => String(value).padStart(width, "0");
export const escapeRegex = (text) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");
