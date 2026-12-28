// Certificates (/certificates/): writing and reading DER, the way a certificate is
// put into bytes. Everything is a type, a length and what it holds, and some of them
// hold more of the same. No page and no network, so the tests share it.

export class Misread extends Error {}

/* ---------- writing ---------- */
export const join = (...parts) => {
  const all = parts.flat(Infinity).map((one) => (typeof one === "number" ? [one] : one)); const out = new Uint8Array(all.reduce((sum, one) => sum + one.length, 0)); let at = 0;
  for (const one of all) { out.set(one, at); at += one.length; } return out;
};
const lengthOf = (n) => { if (n < 128) return [n]; const out = []; for (let left = n; left; left = Math.floor(left / 256)) out.unshift(left % 256); return [0x80 | out.length, ...out]; };
export const wrap = (tag, ...inside) => { const body = join(...inside); return join(tag, lengthOf(body.length), body); };
export const letters = (text) => new TextEncoder().encode(text);

export const seq = (...inside) => wrap(0x30, ...inside), set = (...inside) => wrap(0x31, ...inside);
export const octets = (...inside) => wrap(0x04, ...inside), bits = (body, spare = 0) => wrap(0x03, spare, body);
export const yes = () => wrap(0x01, 0xff), nothing = () => wrap(0x05);
export const utf8 = (text) => wrap(0x0c, letters(text)), printable = (text) => wrap(0x13, letters(text)), ia5 = (text) => wrap(0x16, letters(text));
// A tag of its own meaning: [0], [1] and so on, holding other things or a plain value.
export const marked = (n, ...inside) => wrap(0xa0 | n, ...inside), plain = (n, ...inside) => wrap(0x80 | n, ...inside);
// A whole number, never read as negative: a leading 0 goes on when the first bit is set.
export const int = (value) => {
  let body = value instanceof Uint8Array ? [...value] : []; if (!(value instanceof Uint8Array)) for (let left = BigInt(value); left; left >>= 8n) body.unshift(Number(left & 255n));
  while (body.length > 1 && !body[0]) body.shift(); if (!body.length) body = [0]; return wrap(0x02, body[0] & 0x80 ? [0, ...body] : body);
};
export const oid = (dotted) => {
  const [first, second, ...rest] = dotted.split(".").map(Number);
  return wrap(0x06, [first * 40 + second, ...rest].flatMap((n) => { const out = [n % 128]; for (let left = Math.floor(n / 128); left; left = Math.floor(left / 128)) out.unshift(128 | left % 128); return out; }));
};
const two = (n) => String(n).padStart(2, "0");
// Two figures for the year until 2049, and four from then on (RFC 5280, 4.1.2.5).
export const time = (date) => {
  const year = date.getUTCFullYear(); const rest = `${two(date.getUTCMonth() + 1)}${two(date.getUTCDate())}${two(date.getUTCHours())}${two(date.getUTCMinutes())}${two(date.getUTCSeconds())}Z`;
  return year < 2050 ? wrap(0x17, letters(two(year % 100) + rest)) : wrap(0x18, letters(year + rest));
};
// Named bits, first one on the left, with the empty ones at the end left off.
export const flags = (...on) => { const last = Math.max(...on); const body = new Uint8Array((last >> 3) + 1); for (const n of on) body[n >> 3] |= 0x80 >> n % 8; return bits(body, 7 - last % 8); };

/* ---------- reading ---------- */
const NAMES = { 1: "yes or no", 2: "a number", 3: "bits", 4: "bytes", 5: "nothing", 6: "an object identifier", 10: "a choice", 12: "text", 16: "a list", 17: "a set", 18: "text", 19: "text", 20: "text", 22: "text", 23: "a time", 24: "a time", 28: "text", 30: "text" };
const MOST = 40; // how deep one thing may sit inside another
// One item, with where it starts, where its contents start and where it ends.
export const parse = (bytes, from = 0, limit = bytes.length, depth = 0) => {
  const short = () => new Misread(`It stops in the middle of something, at byte ${from}.`);
  if (from + 2 > limit) throw short(); if (depth > MOST) throw new Misread("Its parts sit inside each other too deeply to be a certificate.");
  const first = bytes[from]; let at = from + 1, tag = first & 31;
  if (tag === 31) { tag = 0; let more = 1; while (more) { if (at >= limit) throw short(); more = bytes[at] & 128; tag = tag * 128 + (bytes[at] & 127); at += 1; } }
  if (at >= limit) throw short(); let size = bytes[at]; at += 1;
  if (size === 128) throw new Misread(`The length at byte ${at - 1} is left open. DER always gives it.`);
  if (size > 128) { const count = size - 128; if (count > 4) throw new Misread(`The length at byte ${at - 1} is far too big.`); if (at + count > limit) throw short(); size = 0; for (let i = 0; i < count; i++) size = size * 256 + bytes[at + i]; at += count; }
  if (at + size > limit) throw new Misread(`The part at byte ${from} says it is ${size} bytes long, and only ${limit - at} are left.`);
  const node = { tag, home: first >> 6, from, at, end: at + size, kids: [], first };
  if (first & 32) for (let next = at; next < node.end;) { const kid = parse(bytes, next, node.end, depth + 1); node.kids.push(kid); next = kid.end; }
  return node;
};
export const body = (bytes, node) => bytes.subarray(node.at, node.end), whole = (bytes, node) => bytes.subarray(node.from, node.end);
// Is it the type it should be? A tag of its own is given as [n].
export const want = (node, tag, what) => { const own = Array.isArray(tag); if (!node || node.home !== (own ? 2 : 0) || node.tag !== (own ? tag[0] : tag)) throw new Misread(`${what} should be here${node ? `, at byte ${node.from}` : ""}, and ${node ? `there is ${(!node.home && NAMES[node.tag]) || "something else"}` : "nothing is left"}.`); return node; };
export const isOwn = (node, n) => node?.home === 2 && node.tag === n;
export const hex = (bytes, between = "") => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(between);
export const number = (bytes, node) => BigInt(`0x${hex(body(bytes, node)) || 0}`);
export const oidOf = (bytes, node) => {
  const out = []; let n = 0; for (const b of body(bytes, node)) { n = n * 128 + (b & 127); if (!(b & 128)) { if (!out.length) { const first = Math.min(2, Math.floor(n / 40)); out.push(first, n - first * 40); } else out.push(n); n = 0; } } return out.join(".");
};
export const textOf = (bytes, node) => {
  const own = body(bytes, node); if (!node.home && node.tag === 30) return new TextDecoder("utf-16be").decode(own); if (!node.home && node.tag === 20) return new TextDecoder("latin1").decode(own); return new TextDecoder().decode(own);
};
export const timeOf = (bytes, node) => {
  const text = textOf(bytes, node); const m = (node.tag === 24 ? /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/ : /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/).exec(text); if (!m) throw new Misread(`"${text}" at byte ${node.from} is not a time that a certificate may use.`);
  const [, y, ...rest] = m.map(Number); const year = node.tag === 24 ? y : y + (y < 50 ? 2000 : 1900); return new Date(Date.UTC(year, rest[0] - 1, ...rest.slice(1)));
};
// Which named bits are on.
export const flagsOf = (bytes, node) => { const [, ...rest] = body(bytes, node); return rest.flatMap((b, i) => Array.from({ length: 8 }, (_, n) => (b & 0x80 >> n ? i * 8 + n : -1)).filter((n) => n >= 0)); };

/* ---------- PEM: the same bytes, written in letters ---------- */
export const pem = (bytes, label = "CERTIFICATE") => { let raw = ""; for (const b of bytes) raw += String.fromCharCode(b); return `-----BEGIN ${label}-----\n${btoa(raw).replace(/.{64}(?=.)/g, "$&\n")}\n-----END ${label}-----\n`; };
export const unbase = (text) => { const clean = text.replace(/\s+/g, ""); if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 === 1) throw new Misread("Between the BEGIN and END lines there should be base64, and some of this is not."); return Uint8Array.from(atob(clean), (c) => c.charCodeAt(0)); };
