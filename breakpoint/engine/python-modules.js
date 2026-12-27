// The slice of the Python standard library the levels use. Each entry builds a
// PyModule on first import.
import { DAYS, HASHES, LimitError, MONTHS, escapeRegex, fromBase64, hmac, pad, pbkdf2, toBase64, utf8 } from "./common.js?v=bp13";
import {
  EXC, FROZEN, PyBytes, PyClass, PyDict, PyError, PyFloat, PyFunc, PyInst, PyIter, PyModule, PyNative, PyObj, PySet, PyTuple,
  binary, callMethod, dictGet, dictSet, eq, floatRepr, isInt, isNum, key, lt, makeDict, makeExc, makeSet, norm, raise, repr, str, toNum, truthy, typeName
} from "./python-types.js?v=bp13";
import { PyStream, advance, call, counter, getAttr, getItem, iterate, native, throwOs, toIndex, toList } from "./python.js?v=bp13";
import { contextlibModule, crc32, structModule, zlibModule } from "./python-binary.js?v=bp13";
import { connect } from "./python-sqlite.js?v=bp13";

const none = (v) => v === undefined || v === null;
const needStr = (v, where) => (typeof v === "string" ? v : raise("TypeError", `${where}: expected str, got ${typeName(v)}`));
const latin = (b) => Array.from(b, (x) => String.fromCharCode(x)).join("");
const unlatin = (v) => (typeof v === "string" ? new PyBytes(Uint8Array.from(v, (c) => c.charCodeAt(0))) : Array.isArray(v) ? v.map(unlatin) : v instanceof PyTuple ? new PyTuple(v.a.map(unlatin)) : v);
const typed = (name, fn, extra = {}) => Object.assign(new PyNative(name, fn), { isType: true }, extra);
const asBytes = (v) => (v instanceof PyBytes ? v.b : typeof v === "string" ? raise("TypeError", "Strings must be encoded before hashing") : raise("TypeError", `a bytes-like object is required, not '${typeName(v)}'`));
const gen = (kind, fn) => new PyIter(fn(), kind);
const subExc = (name, base) => new PyClass(name, [EXC[base]]);

/* ---------- re ---------- */
const FLAGS = { I: 2, IGNORECASE: 2, M: 8, MULTILINE: 8, S: 16, DOTALL: 16, X: 64, VERBOSE: 64, A: 256, ASCII: 256 };
const regexCache = new Map();
const reError = subExc("error", "Exception");
export const translate = (source, flags) => {
  const lead = source.match(/^\(\?([aimsux]+)\)/);
  if (lead) { source = source.slice(lead[0].length); for (const f of lead[1]) flags |= { i: 2, m: 8, s: 16, x: 64 }[f] || 0; }
  let out = ""; let inClass = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "\\") {
      const next = source[i + 1]; i += 1;
      if (next === undefined) throw new Error("bad escape (end of pattern)");
      out += next === "A" ? "(?<![\\s\\S])" : next === "Z" ? "(?![\\s\\S])" : `\\${next}`; continue;
    }
    if (inClass) { if (ch === "]") inClass = false; out += ch === "[" ? "\\[" : ch; continue; }
    if (ch === "[") { inClass = true; out += ch; if (source[i + 1] === "^") { out += "^"; i += 1; } if (source[i + 1] === "]") { out += "\\]"; i += 1; } continue; }
    if (flags & 64) { if (/\s/.test(ch)) continue; if (ch === "#") { while (i < source.length && source[i] !== "\n") i += 1; continue; } }
    if (source.startsWith("(?P<", i)) { out += "(?<"; i += 3; continue; }
    if (source.startsWith("(?P=", i)) { const end = source.indexOf(")", i); out += `\\k<${source.slice(i + 4, end)}>`; i = end; continue; }
    if (ch === "$" && !(flags & 8)) { out += "(?=\\n?(?![\\s\\S]))"; continue; } // as in Python, $ also matches before a final newline
    out += ch;
  }
  return { out, js: `d${flags & 2 ? "i" : ""}${flags & 8 ? "m" : ""}${flags & 16 ? "s" : ""}`, flags };
};
class Match extends PyObj {
  constructor(m, text, bytes = false) { super(); this.type = "re.Match"; this.m = m; this.text = text; this.bytes = bytes; }
  one(g = 0) { const v = this.raw(g); return this.bytes ? unlatin(v) : v; }
  raw(g = 0) {
    if (typeof g === "string") { if (!this.m.groups || !Object.hasOwn(this.m.groups, g)) raise("IndexError", "no such group"); return this.m.groups[g] ?? null; }
    return g < 0 || g >= this.m.length ? raise("IndexError", "no such group") : this.m[g] ?? null;
  }
  span(g = 0) { return (typeof g === "string" ? this.m.indices.groups[g] : this.m.indices[g]) || [-1, -1]; }
  item(g) { return this.one(g); }
  repr() { return `<re.Match object; span=(${this.span().join(", ")}), match=${repr(this.m[0])}>`; }
  get(name) {
    switch (name) {
      case "group": return native(name, (...g) => (g.length > 1 ? new PyTuple(g.map((x) => this.one(x))) : this.one(g[0])));
      case "groups": return native(name, (dflt = null) => new PyTuple(Array.from(this.m).slice(1).map((g) => (g === undefined ? dflt : this.bytes ? unlatin(g) : g))), ["default"]);
      case "groupdict": return native(name, (dflt = null) => makeDict(Object.entries(this.m.groups || {}).map(([k, v]) => [k, v ?? dflt])));
      case "start": return native(name, (g) => this.span(g)[0]);
      case "end": return native(name, (g) => this.span(g)[1]);
      case "span": return native(name, (g) => new PyTuple([...this.span(g)]));
      case "string": return this.text;
      case "lastgroup": return Object.entries(this.m.groups || {}).findLast(([, v]) => v !== undefined)?.[0] ?? null;
      default: return undefined;
    }
  }
}
class Pattern extends PyObj {
  constructor(source, flags, bytes = false) {
    super(); this.type = "re.Pattern"; this.source = source; this.bytes = bytes;
    const t = translate(source, flags); this.out = t.out; this.js = t.js; this.flags = t.flags;
    this.global = new RegExp(t.out, `${t.js}g`); this.sticky = new RegExp(t.out, `${t.js}y`); this.full = new RegExp(`(?:${t.out})(?![\\s\\S])`, `${t.js}y`);
  }
  key() { return `${this.flags}/${this.source}`; }
  run(re, text, pos = 0) { re.lastIndex = pos; const m = re.exec(needStr(text, "expected string or bytes-like object")); return m ? new Match(m, text, this.bytes) : null; }
  all(text) { return [...needStr(text, "expected string or bytes-like object").matchAll(this.global)].map((m) => new Match(m, text, this.bytes)); }
  sub(repl, text, count = 0) {
    let n = 0; let last = 0; let out = "";
    for (const match of this.all(text)) {
      if (count && n >= count) break; n += 1; const [a, b] = match.span();
      out += text.slice(last, a) + (typeof repl === "string" ? repl.replace(/\\(?:g<(\w+)>|(\d{1,2})|([\s\S]))/g, (_, name, num, ch) => (name !== undefined ? match.raw(/^\d+$/.test(name) ? Number(name) : name) ?? "" : num !== undefined ? match.raw(Number(num)) ?? "" : { n: "\n", t: "\t", r: "\r", "\\": "\\" }[ch] ?? `\\${ch}`)) : this.bytes ? latin(call(repl, [match]).b) : str(call(repl, [match])));
      last = b;
    }
    return [out + text.slice(last), n];
  }
  split(text, max = 0) {
    const out = []; let last = 0; let n = 0;
    for (const match of this.all(text)) { if (max && n >= max) break; const [a, b] = match.span(); out.push(text.slice(last, a), ...Array.from(match.m).slice(1).map((g) => g ?? null)); last = b; n += 1; }
    return [...out, text.slice(last)];
  }
  get(name) { // a bytes pattern works on latin-1 text inside and gives bytes back
    const own = this.member(name); if (!(own instanceof PyNative)) return own;
    return new PyNative(name, (args, kw) => {
      const each = (v) => { if (v instanceof PyBytes !== this.bytes && (v instanceof PyBytes || typeof v === "string")) raise("TypeError", this.bytes ? "cannot use a bytes pattern on a string-like object" : "cannot use a string pattern on a bytes-like object"); return v instanceof PyBytes ? latin(v.b) : v; };
      const out = own.fn(args.map(each), Object.fromEntries(Object.entries(kw || {}).map(([k, v]) => [k, each(v)]))); return this.bytes ? unlatin(out) : out;
    });
  }
  member(name) {
    switch (name) {
      case "search": return native(name, (t, pos) => this.run(this.global, t, pos), ["string", "pos"]);
      case "match": return native(name, (t, pos) => this.run(this.sticky, t, pos), ["string", "pos"]);
      case "fullmatch": return native(name, (t, pos) => this.run(this.full, t, pos), ["string", "pos"]);
      case "findall": return native(name, (t) => this.all(t).map(({ m }) => (m.length === 1 ? m[0] : m.length === 2 ? m[1] ?? "" : new PyTuple(Array.from(m).slice(1).map((g) => g ?? "")))));
      case "finditer": return native(name, (t) => new PyIter(this.all(t)[Symbol.iterator](), "callable_iterator"));
      case "sub": return native(name, (r, t, c) => this.sub(r, t, c)[0], ["repl", "string", "count"]);
      case "subn": return native(name, (r, t, c) => new PyTuple(this.sub(r, t, c)), ["repl", "string", "count"]);
      case "split": return native(name, (t, m) => this.split(t, m), ["string", "maxsplit"]);
      case "pattern": return this.source;
      case "flags": return this.flags;
      case "groups": return new RegExp(`${this.out}|`, this.js).exec("").length - 1;
      default: return undefined;
    }
  }
  repr() { return `re.compile(${repr(this.source)})`; }
}
const compileRe = (source, flags = 0) => {
  if (source instanceof Pattern) return source;
  const bytes = source instanceof PyBytes; if (bytes) source = latin(source.b);
  const id = `${bytes ? "b" : ""}${flags}/${needStr(source, "first argument must be string or compiled pattern")}`;
  if (!regexCache.has(id)) { try { regexCache.set(id, new Pattern(source, Number(flags), bytes)); } catch (e) { if (e instanceof PyError) throw e; throw new PyError(makeExc(reError, String(e.message).replace(/^Invalid regular expression: /, ""))); } }
  return regexCache.get(id);
};
const reModule = () => {
  const d = { ...FLAGS, error: reError, PatternError: reError, Pattern: typed("re.Pattern", () => null), Match: typed("re.Match", () => null), compile: native("compile", compileRe, ["pattern", "flags"]), escape: native("escape", (v) => { const s = v instanceof PyBytes ? latin(v.b) : v; const out = s.replace(/[^\w]/g, (c) => (/[\\^$.*+?()[\]{}|\-#&~\s]/.test(c) ? `\\${c}` : c)); return v instanceof PyBytes ? unlatin(out) : out; }) };
  const argNames = { search: ["string"], match: ["string"], fullmatch: ["string"], findall: ["string"], finditer: ["string"], split: ["string", "maxsplit"], sub: ["repl", "string", "count"], subn: ["repl", "string", "count"] };
  for (const [name, names] of Object.entries(argNames)) {
    d[name] = new PyNative(name, (args, kw) => {
      const rest = { ...kw }; const pattern = args[0] ?? rest.pattern; delete rest.pattern; const { flags } = rest; delete rest.flags;
      const own = args.slice(1, 1 + names.length);
      return call(compileRe(pattern, flags ?? args[1 + names.length] ?? 0).get(name), own, rest);
    });
  }
  return d;
};

/* ---------- json ---------- */
const JSONError = subExc("JSONDecodeError", "ValueError");
const parseJson = (text) => {
  const src = text instanceof PyBytes ? new TextDecoder().decode(text.b) : needStr(text, "the JSON object must be str, bytes or bytearray"); let i = 0;
  const fail = (msg, at = i) => { const before = src.slice(0, at); const line = before.split("\n").length; throw new PyError(makeExc(JSONError, `${msg}: line ${line} column ${at - before.lastIndexOf("\n")} (char ${at})`)); };
  const ws = () => { while (/[ \t\r\n]/.test(src[i] || "")) i += 1; };
  const string = () => { const m = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y; m.lastIndex = i; const hit = m.exec(src); if (!hit) fail("Unterminated string starting at"); i += hit[0].length; return JSON.parse(hit[0]); };
  const value = () => {
    ws(); const ch = src[i];
    if (ch === "{") {
      i += 1; const d = new PyDict(); ws(); if (src[i] === "}") { i += 1; return d; }
      for (;;) { ws(); if (src[i] !== '"') fail("Expecting property name enclosed in double quotes"); const k = string(); ws(); if (src[i] !== ":") fail("Expecting ':' delimiter"); i += 1; dictSet(d, k, value()); ws(); if (src[i] === ",") { i += 1; continue; } if (src[i] === "}") { i += 1; return d; } fail("Expecting ',' delimiter"); }
    }
    if (ch === "[") { i += 1; const a = []; ws(); if (src[i] === "]") { i += 1; return a; } for (;;) { a.push(value()); ws(); if (src[i] === ",") { i += 1; continue; } if (src[i] === "]") { i += 1; return a; } fail("Expecting ',' delimiter"); } }
    if (ch === '"') return string();
    for (const [word, v] of [["true", true], ["false", false], ["null", null]]) if (src.startsWith(word, i)) { i += word.length; return v; }
    const num = /-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y; num.lastIndex = i; const m = num.exec(src); if (!m) return fail("Expecting value");
    i += m[0].length; return m[1] || m[2] ? new PyFloat(Number(m[0])) : norm(BigInt(m[0]));
  };
  const out = value(); ws(); if (i < src.length) fail("Extra data"); return out;
};
const dumpJson = (v, opts, level = 0) => {
  const [comma, colon] = opts.separators || [opts.indent === null ? ", " : ",", ": "]; const deep = (x) => dumpJson(x, opts, level + 1);
  const wrap = (open, parts, close) => { if (!parts.length) return open + close; if (opts.indent === null) return open + parts.join(comma) + close; const inner = `\n${opts.indent.repeat(level + 1)}`; return `${open}${inner}${parts.join(comma + inner)}\n${opts.indent.repeat(level)}${close}`; };
  const text = (s) => { const t = JSON.stringify(s); return opts.ascii ? t.replace(/[\x7f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`) : t; };
  if (none(v)) return "null"; if (typeof v === "boolean") return String(v); if (isInt(v)) return String(v); if (v instanceof PyFloat) return Number.isFinite(v.v) ? floatRepr(v.v) : { NaN: "NaN", Infinity: "Infinity" }[v.v] || "-Infinity"; if (typeof v === "string") return text(v);
  if (Array.isArray(v) || v instanceof PyTuple) return wrap("[", (Array.isArray(v) ? v : v.a).map(deep), "]");
  if (v instanceof PyDict) {
    let entries = [...v.m.values()].map(([k, x]) => [typeof k === "string" ? k : none(k) || isNum(k) ? dumpJson(k, opts) : raise("TypeError", `keys must be str, int, float, bool or None, not ${typeName(k)}`), x]);
    if (opts.sort) entries = entries.sort((a, b) => (a[0] < b[0] ? -1 : 1)); return wrap("{", entries.map(([k, x]) => text(k) + colon + deep(x)), "}");
  }
  if (opts.default) return dumpJson(call(opts.default, [v]), opts, level);
  return raise("TypeError", `Object of type ${typeName(v)} is not JSON serializable`);
};
const jsonOptions = (kw) => ({ indent: none(kw.indent) ? null : isInt(kw.indent) ? " ".repeat(Number(kw.indent)) : kw.indent, sort: truthy(kw.sort_keys), default: kw.default, ascii: none(kw.ensure_ascii) || truthy(kw.ensure_ascii), separators: none(kw.separators) ? null : toList(kw.separators) });

/* ---------- hashlib ---------- */
class Hash extends PyObj {
  constructor(name, data = new Uint8Array()) { super(); this.type = `_hashlib.HASH`; this.name = name; this.data = [...data]; this.mac = null; }
  digest() { const data = Uint8Array.from(this.data); return this.mac ? hmac(this.name, this.mac, data) : HASHES[this.name].fn(data); }
  get(name) {
    switch (name) {
      case "update": return native(name, (b) => { for (const x of asBytes(b)) this.data.push(x); });
      case "digest": return native(name, () => new PyBytes(this.digest()));
      case "hexdigest": return native(name, () => Array.from(this.digest(), (b) => pad(b.toString(16))).join(""));
      case "name": return this.name;
      case "digest_size": return HASHES[this.name].size;
      default: return undefined;
    }
  }
}
const hashName = (name) => { const n = String(name instanceof PyNative ? name.name : name).replace(/^openssl_|-/g, "").toLowerCase(); return HASHES[n] ? n : raise("ValueError", `unsupported hash type ${name}`); };
const sameBytes = (a, b) => { const x = typeof a === "string" ? utf8(a) : asBytes(a); const y = typeof b === "string" ? utf8(b) : asBytes(b); let diff = x.length ^ y.length; for (let i = 0; i < x.length; i += 1) diff |= x[i] ^ (y[i] ?? 0); return diff === 0; };
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(Number(n)));
const randInt = (n) => { const [a, b] = crypto.getRandomValues(new Uint32Array(2)); return (a * 2 ** 21 + (b >>> 11)) % Number(n); };
const b64url = (bytes) => toBase64(bytes).replaceAll("+", "-").replaceAll("/", "_");
const BinError = subExc("binascii.Error", "ValueError");
const unb64 = (v, url) => { let t = typeof v === "string" ? v : new TextDecoder("latin1").decode(asBytes(v)); if (url) t = t.replaceAll("-", "+").replaceAll("_", "/"); return new PyBytes(a2b(t)); };
// binascii.a2b_base64 in its default, forgiving mode: stray characters are skipped
// and decoding stops at the padding, so "abc==" style over-padding still works.
const B64CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const a2b = (t) => {
  const out = []; let q = 0; let acc = 0; let pads = 0; let count = 0;
  const finish = () => { if (q === 2) out.push((acc >> 4) & 255); if (q === 3) out.push((acc >> 10) & 255, (acc >> 2) & 255); return Uint8Array.from(out); };
  for (const ch of t) {
    if (ch === "=") { pads += 1; if (q >= 2 && q + pads >= 4) return finish(); continue; }
    const v = B64CHARS.indexOf(ch); if (v < 0) continue;
    pads = 0; count += 1; acc = (acc << 6) | v; q += 1;
    if (q === 4) { out.push((acc >> 16) & 255, (acc >> 8) & 255, acc & 255); q = 0; acc = 0; }
  }
  if (q === 1) throw new PyError(makeExc(BinError, `Invalid base64-encoded string: number of data characters (${count}) cannot be 1 more than a multiple of 4`));
  if (q !== 0) throw new PyError(makeExc(BinError, "Incorrect padding"));
  return Uint8Array.from(out);
};
const ascii = (t) => new PyBytes(utf8(t));

/* ---------- datetime ---------- */
const DAY = 86400000;
class Delta extends PyObj {
  constructor(ms) { super(); this.type = "datetime.timedelta"; this.ms = ms; }
  key() { return String(this.ms); } order() { return this.ms; } truthy() { return this.ms !== 0; }
  get days() { return Math.floor(this.ms / DAY); }
  get(name) { const rest = this.ms - this.days * DAY; return name === "days" ? this.days : name === "seconds" ? Math.floor(rest / 1000) : name === "microseconds" ? (rest % 1000) * 1000 : name === "total_seconds" ? native(name, () => new PyFloat(this.ms / 1000)) : undefined; }
  str() { const rest = this.ms - this.days * DAY; const s = Math.floor(rest / 1000); const frac = rest % 1000; return `${this.days ? `${this.days} day${Math.abs(this.days) === 1 ? "" : "s"}, ` : ""}${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}${frac ? `.${pad(frac, 3)}000` : ""}`; }
  repr() { const s = Math.floor((this.ms - this.days * DAY) / 1000); const parts = [this.days && `days=${this.days}`, s && `seconds=${s}`].filter(Boolean); return `datetime.timedelta(${parts.join(", ") || "0"})`; }
  binary(op, a, b) {
    if (a instanceof Delta && b instanceof Delta) { if (op === "+") return new Delta(a.ms + b.ms); if (op === "-") return new Delta(a.ms - b.ms); if (op === "/") return new PyFloat(a.ms / b.ms); if (op === "//") return Math.floor(a.ms / b.ms); }
    if (op === "*" && (isNum(a) || isNum(b))) return new Delta(isNum(a) ? toNum(a) * b.ms : a.ms * toNum(b));
    return op === "/" && a instanceof Delta && isNum(b) ? new Delta(a.ms / toNum(b)) : undefined;
  }
}
class Zone extends PyObj { constructor(min) { super(); this.type = "datetime.timezone"; this.min = min; } key() { return String(this.min); } str() { return this.min ? `UTC${offsetText(this.min)}` : "UTC"; } repr() { return this.min ? `datetime.timezone(datetime.timedelta(seconds=${this.min * 60}))` : "datetime.timezone.utc"; } }
const offsetText = (min, colon = ":") => `${min < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(min) / 60))}${colon}${pad(Math.abs(min) % 60)}`;
const strftime = (d, zone, spec) => spec.replace(/%([a-zA-Z%])/g, (all, c) => {
  const h12 = d.getUTCHours() % 12 || 12;
  const map = { Y: () => pad(d.getUTCFullYear(), 4), y: () => pad(d.getUTCFullYear() % 100), m: () => pad(d.getUTCMonth() + 1), d: () => pad(d.getUTCDate()), H: () => pad(d.getUTCHours()), I: () => pad(h12), M: () => pad(d.getUTCMinutes()), S: () => pad(d.getUTCSeconds()), f: () => `${pad(d.getUTCMilliseconds(), 3)}000`, p: () => (d.getUTCHours() < 12 ? "AM" : "PM"), b: () => MONTHS[d.getUTCMonth()].slice(0, 3), B: () => MONTHS[d.getUTCMonth()], a: () => DAYS[d.getUTCDay()].slice(0, 3), A: () => DAYS[d.getUTCDay()], j: () => pad(Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY) + 1, 3), w: () => String(d.getUTCDay()), u: () => String(d.getUTCDay() || 7), z: () => (zone ? offsetText(zone.min, "") : ""), Z: () => (zone ? zone.str() : ""), F: () => d.toISOString().slice(0, 10), T: () => d.toISOString().slice(11, 19), s: () => String(Math.floor(d / 1000)), "%": () => "%" };
  return map[c] ? map[c]() : all;
});
class Stamp extends PyObj { // datetime and date; `ms` is the wall clock read as UTC
  constructor(ms, zone = null, dateOnly = false) { super(); this.ms = ms; this.zone = zone; this.dateOnly = dateOnly; this.type = dateOnly ? "datetime.date" : "datetime.datetime"; }
  get d() { return new Date(this.ms); }
  order() { return this.ms - (this.zone ? this.zone.min * 60000 : 0); } key() { return String(this.order()); }
  iso(sep = "T") { const t = this.d.toISOString(); if (this.dateOnly) return t.slice(0, 10); const frac = this.ms % 1000; return `${t.slice(0, 10)}${sep}${t.slice(11, 19)}${frac ? `.${pad(frac, 3)}000` : ""}${this.zone ? offsetText(this.zone.min) : ""}`; }
  str() { return this.iso(" "); } format(spec) { return strftime(this.d, this.zone, spec); }
  repr() { const { d } = this; const parts = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; if (!this.dateOnly) { parts.push(d.getUTCHours(), d.getUTCMinutes()); if (d.getUTCSeconds()) parts.push(d.getUTCSeconds()); } return `${this.type}(${parts.join(", ")}${this.zone ? `, tzinfo=${this.zone.repr()}` : ""})`; }
  binary(op, a, b) {
    if (op === "-" && a instanceof Stamp && b instanceof Stamp) { if (Boolean(a.zone) !== Boolean(b.zone)) raise("TypeError", "can't subtract offset-naive and offset-aware datetimes"); return new Delta(a.order() - b.order()); }
    const delta = b instanceof Delta ? b : a instanceof Delta ? a : null; const stamp = a instanceof Stamp ? a : b;
    if (!delta || !(stamp instanceof Stamp) || (op === "-" && stamp !== a) || !"+-".includes(op)) return undefined;
    return new Stamp(stamp.ms + (op === "+" ? 1 : -1) * (stamp.dateOnly ? delta.days * DAY : delta.ms), stamp.zone, stamp.dateOnly);
  }
  get(name) {
    const { d } = this; const parts = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), microsecond: d.getUTCMilliseconds() * 1000, tzinfo: this.zone };
    if (name in parts) return parts[name];
    switch (name) {
      case "strftime": return native(name, (s) => this.format(s)); case "isoformat": return native(name, (s) => this.iso(s), ["sep"]);
      case "timestamp": return native(name, () => new PyFloat(this.order() / 1000)); case "weekday": return native(name, () => (d.getUTCDay() + 6) % 7); case "isoweekday": return native(name, () => d.getUTCDay() || 7);
      case "date": return native(name, () => new Stamp(Math.floor(this.ms / DAY) * DAY, null, true));
      case "astimezone": return native(name, (z) => new Stamp(this.order() + z.min * 60000, z));
      case "replace": return new PyNative(name, (_, kw) => { const v = { ...parts, ...kw }; return new Stamp(Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second, v.microsecond / 1000), v.tzinfo, this.dateOnly); });
      default: return undefined;
    }
  }
}
const strptime = (text, spec) => {
  const fields = []; const NAMES = { b: MONTHS.map((m) => m.slice(0, 3)), B: MONTHS, a: DAYS.map((x) => x.slice(0, 3)), A: DAYS };
  const part = { Y: "(\\d{4})", y: "(\\d{2})", m: "(\\d{1,2})", d: "(\\d{1,2})", H: "(\\d{1,2})", I: "(\\d{1,2})", M: "(\\d{1,2})", S: "(\\d{1,2})", f: "(\\d{1,6})", p: "(AM|PM)", z: "(Z|[+-]\\d{2}:?\\d{2})", Z: "(UTC|GMT)?", j: "(\\d{1,3})" };
  const re = spec.replace(/%([a-zA-Z%])|\s+|[\s\S]/g, (tok, c) => { if (!c) return /\s/.test(tok) ? "\\s+" : escapeRegex(tok); if (c === "%") return "%"; fields.push(c); return NAMES[c] ? `(${NAMES[c].join("|")})` : part[c] || raise("ValueError", `'${c}' is a bad directive in format '${spec}'`); });
  const m = new RegExp(`^${re}$`, "i").exec(text); const bad = () => raise("ValueError", `time data ${repr(text)} does not match format ${repr(spec)}`); if (!m) return bad();
  const v = { Y: 1900, m: 1, d: 1, H: 0, M: 0, S: 0, ms: 0 }; let zone = null; let pm = null;
  fields.forEach((f, i) => { const t = m[i + 1]; if (f === "b" || f === "B") v.m = MONTHS.findIndex((x) => x.toLowerCase().startsWith(t.toLowerCase())) + 1; else if (f === "y") v.Y = Number(t) + (Number(t) < 69 ? 2000 : 1900); else if (f === "f") v.ms = Math.floor(Number(t.padEnd(6, "0")) / 1000); else if (f === "I") v.H = Number(t) % 12; else if (f === "p") pm = t.toUpperCase() === "PM"; else if (f === "z") zone = new Zone(t === "Z" ? 0 : (t[0] === "-" ? -1 : 1) * (Number(t.slice(1, 3)) * 60 + Number(t.slice(-2)))); else if (!"aAZj".includes(f)) v[f] = Number(t); });
  if (pm) v.H += 12; if (v.m < 1 || v.m > 12 || v.H > 23 || v.M > 59 || v.S > 61) return bad();
  const ms = Date.UTC(v.Y, v.m - 1, v.d, v.H, v.M, v.S, v.ms); if (new Date(ms).getUTCDate() !== v.d && v.H < 24) raise("ValueError", "day is out of range for month"); return new Stamp(ms, zone);
};
const fromIso = (text, dateOnly) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2})(?::(\d{2})(?::(\d{2})(?:\.(\d{3})\d{0,3})?)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(needStr(text, "fromisoformat")); if (!m) return raise("ValueError", `Invalid isoformat string: ${repr(text)}`);
  const [, Y, M, D, h = 0, mi = 0, s = 0, ms = 0, z] = m; if (M > 12 || h > 23 || mi > 59 || s > 59) raise("ValueError", `Invalid isoformat string: ${repr(text)}`);
  return new Stamp(Date.UTC(Y, M - 1, D, h, mi, s, ms), z ? new Zone(z === "Z" ? 0 : (z[0] === "-" ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(-2)))) : null, dateOnly);
};
const datetimeModule = () => {
  const utc = new Zone(0); const now = native("now", (z) => new Stamp(Date.now() + (z ? z.min * 60000 : 0), z || null), ["tz"]);
  const test = (dateOnly) => ({ test: (v) => v instanceof Stamp && (dateOnly || !v.dateOnly) });
  return {
    datetime: typed("datetime.datetime", (a, kw) => { const n = ["year", "month", "day", "hour", "minute", "second", "microsecond"].map((f, i) => Number(a[i] ?? kw[f] ?? 0)); if (n[1] < 1 || n[1] > 12) raise("ValueError", "month must be in 1..12"); return new Stamp(Date.UTC(n[0], n[1] - 1, n[2], n[3], n[4], n[5], n[6] / 1000), kw.tzinfo || a[7] || null); }, { ...test(false), statics: { strptime: native("strptime", strptime), fromisoformat: native("fromisoformat", (t) => fromIso(t, false)), now, utcnow: native("utcnow", () => new Stamp(Date.now())), fromtimestamp: native("fromtimestamp", (s, z) => new Stamp(Math.round(toNum(s) * 1000) + (z ? z.min * 60000 : 0), z || null), ["timestamp", "tz"]) } }),
    date: typed("datetime.date", ([y, m, d]) => new Stamp(Date.UTC(y, m - 1, d), null, true), { ...test(true), statics: { fromisoformat: native("fromisoformat", (t) => fromIso(t, true)), today: native("today", () => new Stamp(Math.floor(Date.now() / DAY) * DAY, null, true)) } }),
    timedelta: typed("datetime.timedelta", (a, kw) => { const v = (name, i) => toNum(a[i] ?? kw[name] ?? 0); return new Delta(v("days", 0) * DAY + v("seconds", 1) * 1000 + v("microseconds", 2) / 1000 + v("milliseconds", 3) + v("minutes", 4) * 60000 + v("hours", 5) * 3600000 + v("weeks", 6) * 7 * DAY); }, { test: (v) => v instanceof Delta }),
    timezone: typed("datetime.timezone", ([d]) => new Zone(d.ms / 60000), { statics: { utc } }), UTC: utc
  };
};

/* ---------- ipaddress ---------- */
const parse4 = (t) => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t); if (!m || m.slice(1).some((o) => Number(o) > 255 || (o.length > 1 && o[0] === "0"))) return null; return m.slice(1).reduce((n, o) => (n << 8n) | BigInt(o), 0n); };
const parse6 = (t) => {
  let text = t; const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(t); if (tail) { const v4 = parse4(tail[2]); if (v4 === null) return null; text = `${tail[1]}${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`; }
  if (!/^[0-9a-fA-F:]+$/.test(text) || (text.match(/::/g) || []).length > 1) return null;
  const halves = text.split("::").map((h) => (h ? h.split(":") : [])); const count = halves.flat().length;
  if (halves.flat().some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g)) || (halves.length === 1 ? count !== 8 : count > 7)) return null;
  const groups = halves.length === 1 ? halves[0] : [...halves[0], ...Array(8 - count).fill("0"), ...halves[1]]; return groups.reduce((n, g) => (n << 16n) | BigInt(`0x${g}`), 0n);
};
const show = (n, v) => { if (v === 4) return [24n, 16n, 8n, 0n].map((s) => (n >> s) & 255n).join("."); const g = Array.from({ length: 8 }, (_, i) => ((n >> BigInt(112 - i * 16)) & 0xffffn).toString(16)); const runs = `:${g.join(":")}:`.match(/(?::0)+(?=:)/g) || []; const best = runs.filter((r) => r.length > 2).sort((a, b) => b.length - a.length)[0]; return best ? `:${g.join(":")}:`.replace(`${best}:`, "::").replace(/^:(?!:)/, "").replace(/(?<!:):$/, "") : g.join(":"); };
const bitsOf = (v) => (v === 4 ? 32 : 128);
const inNet = (n, v, cidr) => { const [a, p] = cidr.split("/"); const own = a.includes(":") ? 6 : 4; if (own !== v) return false; const shift = BigInt(bitsOf(v) - Number(p)); return n >> shift === (own === 4 ? parse4(a) : parse6(a)) >> shift; };
const RANGES = {
  is_private: ["0.0.0.0/8", "10.0.0.0/8", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/29", "192.0.2.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4", "::1/128", "::/128", "fc00::/7", "fe80::/10", "2001:db8::/32"],
  is_loopback: ["127.0.0.0/8", "::1/128"], is_link_local: ["169.254.0.0/16", "fe80::/10"], is_multicast: ["224.0.0.0/4", "ff00::/8"], is_unspecified: ["0.0.0.0/32", "::/128"], is_reserved: ["240.0.0.0/4"]
};
class Address extends PyObj {
  constructor(n, v) { super(); this.n = n; this.v = v; this.type = `IPv${v}Address`; }
  key() { return `${this.v}:${this.n}`; } order() { return this.n; } str() { return show(this.n, this.v); } repr() { return `${this.type}('${this.str()}')`; } int() { return norm(this.n); }
  is(name) { const real = this.mapped(); return RANGES[name].some((r) => inNet((real || this).n, (real || this).v, r)); }
  mapped() { return this.v === 6 && this.n >> 32n === 0xffffn ? new Address(this.n & 0xffffffffn, 4) : null; }
  binary(op, a, b) { return a instanceof Address && isInt(b) ? new Address(op === "+" ? a.n + BigInt(b) : a.n - BigInt(b), a.v) : undefined; }
  get(name) { if (RANGES[name]) return this.is(name); if (name === "is_global") return !this.is("is_private") && !inNet(this.n, this.v, "100.64.0.0/10"); if (name === "version") return this.v; if (name === "packed") return new PyBytes(Uint8Array.from(this.n.toString(16).padStart(bitsOf(this.v) / 4, "0").match(/../g), (x) => parseInt(x, 16))); if (name === "ipv4_mapped") return this.mapped(); return undefined; }
}
class Network extends PyObj {
  constructor(n, v, prefix) { super(); Object.assign(this, { n, v, prefix, type: `IPv${v}Network` }); this.size = 1n << BigInt(bitsOf(v) - prefix); }
  key() { return `${this.n}/${this.prefix}`; } order() { return this.n; } str() { return `${show(this.n, this.v)}/${this.prefix}`; } repr() { return `${this.type}('${this.str()}')`; }
  contains(a) { return a instanceof Address && a.v === this.v && a.n >= this.n && a.n < this.n + this.size; }
  * iter() { for (let n = this.n; n < this.n + this.size; n += 1n) yield new Address(n, this.v); }
  get(name) {
    switch (name) {
      case "network_address": return new Address(this.n, this.v); case "broadcast_address": return new Address(this.n + this.size - 1n, this.v); case "num_addresses": return norm(this.size); case "prefixlen": return this.prefix; case "version": return this.v;
      case "netmask": return new Address(((1n << BigInt(bitsOf(this.v))) - 1n) ^ (this.size - 1n), this.v); case "is_private": return new Address(this.n, this.v).is(name) && new Address(this.n + this.size - 1n, this.v).is(name);
      case "hosts": return native(name, () => { const self = this; return gen("generator", function* g() { const edge = self.size > 2n ? 1n : 0n; for (let n = self.n + edge; n < self.n + self.size - edge; n += 1n) yield new Address(n, self.v); }); });
      case "subnet_of": return native(name, (o) => o.v === this.v && this.n >= o.n && this.n + this.size <= o.n + o.size); case "overlaps": return native(name, (o) => this.n < o.n + o.size && o.n < this.n + this.size);
      default: return undefined;
    }
  }
}
const address = (v) => { if (v instanceof Address) return v; if (isInt(v)) return new Address(BigInt(v), BigInt(v) < 1n << 32n ? 4 : 6); const t = str(v); const four = parse4(t); if (four !== null) return new Address(four, 4); const six = parse6(t); return six !== null ? new Address(six, 6) : raise("ValueError", `${repr(v)} does not appear to be an IPv4 or IPv6 address`); };
const network = (v, strict = true) => { const [a, p] = str(v).split("/"); const bad = () => raise("ValueError", `${repr(v)} does not appear to be an IPv4 or IPv6 network`); const four = parse4(a); const n = four ?? parse6(a); if (n === null) return bad(); const ver = four === null ? 6 : 4; const bits = bitsOf(ver); let prefix = p === undefined ? bits : Number(p); if (p?.includes(".")) prefix = parse4(p).toString(2).replace(/0+$/, "").length; if (!Number.isInteger(prefix) || prefix < 0 || prefix > bits) return bad(); const shift = BigInt(bits - prefix); const base = (n >> shift) << shift; if (base !== n && truthy(strict)) raise("ValueError", `${str(v)} has host bits set`); return new Network(base, ver, prefix); };

/* ---------- csv, urllib, html, paths ---------- */
const csvRows = (text, delimiter = ",") => { const rows = []; let row = []; let cell = ""; let quoted = false; let any = false; for (let i = 0; i < text.length; i += 1) { const c = text[i]; if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; } else cell += c; continue; } if (c === '"' && !cell) { quoted = true; any = true; } else if (c === delimiter) { row.push(cell); cell = ""; any = true; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i += 1; if (any || cell) row.push(cell); rows.push(row); row = []; cell = ""; any = false; } else cell += c; } if (any || cell) { row.push(cell); rows.push(row); } return rows; };
const csvText = (source) => toList(source).map((l) => (l.endsWith("\n") ? l : `${l}\n`)).join("");
const csvCell = (v, d) => { const t = none(v) ? "" : str(v); return new RegExp(`["\\r\\n${escapeRegex(d)}]`).test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
class CsvReader extends PyObj { constructor(source, kw) { super(); this.type = "DictReader"; const rows = csvRows(csvText(source), kw.delimiter).filter((r) => r.length); this.fields = kw.fieldnames ? toList(kw.fieldnames) : rows.shift() || []; this.rows = rows; this.walker = null; } iter() { return (this.walker ||= this.rows.map((r) => makeDict(this.fields.map((f, i) => [f, r[i] ?? null])))[Symbol.iterator]()); } get(name) { return name === "fieldnames" ? this.fields : undefined; } }
class CsvWriter extends PyObj { constructor(file, kw, fields) { super(); this.type = "writer"; this.file = file; this.d = kw.delimiter || ","; this.end = kw.lineterminator ?? "\r\n"; this.fields = fields; } row(v) { const list = this.fields ? this.fields.map((f) => dictGet(v, f)) : toList(v); call(getAttr(this.file, "write"), [list.map((c) => csvCell(c, this.d)).join(this.d) + this.end]); } get(name) { return name === "writerow" ? native(name, (v) => this.row(v)) : name === "writerows" ? native(name, (rows) => { for (const r of toList(rows)) this.row(r); }) : name === "writeheader" && this.fields ? native(name, () => { call(getAttr(this.file, "write"), [this.fields.map((c) => csvCell(c, this.d)).join(this.d) + this.end]); }) : undefined; } }
class StringIO extends PyObj { constructor(text = "") { super(); this.type = "StringIO"; this.buf = text; this.pos = 0; } * iter() { while (this.pos < this.buf.length) yield this.line(); } line() { const nl = this.buf.indexOf("\n", this.pos); const end = nl < 0 ? this.buf.length : nl + 1; const t = this.buf.slice(this.pos, end); this.pos = end; return t; } get(name) { return { write: () => native(name, (t) => { this.buf += t; return t.length; }), getvalue: () => native(name, () => this.buf), read: () => native(name, () => { const t = this.buf.slice(this.pos); this.pos = this.buf.length; return t; }), readline: () => native(name, () => this.line()), __enter__: () => native(name, () => this), __exit__: () => native(name, () => false) }[name]?.(); } }
const quote = (text, safe = "/") => Array.from(typeof text === "string" ? utf8(text) : text.b, (b) => { const c = String.fromCharCode(b); return /[A-Za-z0-9_.~-]/.test(c) || safe.includes(c) ? c : `%${pad(b.toString(16)).toUpperCase()}`; }).join("");
const unquote = (text) => { const bytes = []; const src = utf8(text); for (let i = 0; i < src.length; i += 1) { const hex = src[i] === 37 ? String.fromCharCode(src[i + 1], src[i + 2]) : ""; if (/^[0-9a-fA-F]{2}$/.test(hex)) { bytes.push(parseInt(hex, 16)); i += 2; } else bytes.push(src[i]); } return new TextDecoder().decode(Uint8Array.from(bytes)); };
const URL_FIELDS = ["scheme", "netloc", "path", "params", "query", "fragment"];
class ParseResult extends PyTuple { constructor(parts, name) { super(parts, name === "SplitResult" ? URL_FIELDS.filter((f) => f !== "params") : URL_FIELDS, name); } }
const urlparse = (url, name = "ParseResult") => { let rest = needStr(url, "urlparse()"); let scheme = ""; let netloc = ""; const s = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(rest); if (s) { scheme = s[1].toLowerCase(); rest = rest.slice(s[0].length); } if (rest.startsWith("//")) { const end = rest.slice(2).search(/[/?#]/); netloc = end < 0 ? rest.slice(2) : rest.slice(2, end + 2); rest = end < 0 ? "" : rest.slice(end + 2); } const [noFrag, ...frag] = rest.split("#"); const [path, ...query] = noFrag.split("?"); const parts = [scheme, netloc, path, "", query.join("?"), frag.join("#")]; return new ParseResult(name === "SplitResult" ? parts.filter((_, i) => i !== 3) : parts, name); };
const urlAttr = (result, name) => { const netloc = result.a[1]; const at = netloc.lastIndexOf("@"); const host = netloc.slice(at + 1); const m = /^(\[[^\]]*\]|[^:]*)(?::(.*))?$/.exec(host); if (name === "hostname") return m[1].replace(/^\[|\]$/g, "").toLowerCase() || null; if (name === "port") { if (!m[2]) return null; return /^\d+$/.test(m[2]) && Number(m[2]) < 65536 ? Number(m[2]) : raise("ValueError", `Port could not be cast to integer value as ${repr(m[2])}`); } if (at < 0) return null; const [user, ...pass] = netloc.slice(0, at).split(":"); return name === "username" ? user : pass.length ? pass.join(":") : null; };
const parseQs = (q, keep) => q.split("&").filter(Boolean).map((p) => { const [k, ...v] = p.split("="); return [unquote(k.replaceAll("+", " ")), unquote(v.join("=").replaceAll("+", " "))]; }).filter(([, v]) => v || truthy(keep));
const normPath = (p) => { const abs = p.startsWith("/"); const out = []; for (const s of p.split("/")) { if (!s || s === ".") continue; if (s === ".." && (out.length ? out.at(-1) !== ".." : abs)) { out.pop(); continue; } out.push(s); } return (abs ? "/" : "") + out.join("/") || "."; };
const joinPath = (...parts) => parts.map(str).reduce((a, b) => (b.startsWith("/") ? b : !a || a.endsWith("/") ? a + b : `${a}/${b}`));
const splitExt = (p) => { const m = /^(.*[^/.])(\.[^./]*)$/.exec(p); return m ? [m[1], m[2]] : [p, ""]; };
const baseName = (p) => p.slice(p.lastIndexOf("/") + 1); const dirName = (p) => { const at = p.lastIndexOf("/"); return at < 0 ? "" : at === 0 ? "/" : p.slice(0, at); };
const relPath = (p, start) => { const a = normPath(p).split("/").filter(Boolean); const b = normPath(start).split("/").filter(Boolean); let i = 0; while (i < a.length && a[i] === b[i]) i += 1; return [...b.slice(i).map(() => ".."), ...a.slice(i)].join("/") || "."; };
const pathModule = (I) => {
  const { vfs } = I; const fn = (name, f) => native(name, f);
  return new PyModule("posixpath", {
    sep: "/", join: fn("join", joinPath), basename: fn("basename", (p) => baseName(str(p))), dirname: fn("dirname", (p) => dirName(str(p))), split: fn("split", (p) => new PyTuple([dirName(str(p)), baseName(str(p))])), splitext: fn("splitext", (p) => new PyTuple(splitExt(str(p)))),
    normpath: fn("normpath", (p) => normPath(str(p))), abspath: fn("abspath", (p) => vfs.abs(str(p))), realpath: fn("realpath", (p) => vfs.abs(str(p))), isabs: fn("isabs", (p) => str(p).startsWith("/")), relpath: fn("relpath", (p, s = ".") => relPath(vfs.abs(str(p)), vfs.abs(str(s)))),
    exists: fn("exists", (p) => vfs.exists(str(p))), isfile: fn("isfile", (p) => vfs.isFile(str(p))), isdir: fn("isdir", (p) => vfs.isDir(str(p))), getsize: fn("getsize", (p) => utf8(vfs.read(str(p)) ?? throwOs("FileNotFoundError", 2, "No such file or directory", str(p))).length),
    commonpath: fn("commonpath", (list) => { const parts = toList(list).map((p) => normPath(str(p)).split("/")); if (new Set(parts.map((p) => p[0] === "")).size > 1) raise("ValueError", "Can't mix absolute and relative paths"); let i = 0; while (i < parts[0].length && parts.every((p) => p[i] === parts[0][i])) i += 1; return parts[0].slice(0, i).join("/") || "/"; }), commonprefix: fn("commonprefix", (list) => { const all = toList(list); let n = 0; while (n < all[0].length && all.every((s) => s[n] === all[0][n])) n += 1; return all[0].slice(0, n); })
  });
};
class PurePath extends PyObj {
  constructor(text, I) { super(); this.type = "PosixPath"; this.text = text === "" ? "." : text.replace(/\/+/g, "/").replace(/(.)\/$/, "$1").replace(/(^|\/)(?:\.\/)+/g, "$1"); this.I = I; }
  key() { return this.text; } order() { return this.text; } str() { return this.text; } repr() { return `PosixPath('${this.text}')`; }
  make(t) { return new PurePath(t, this.I); }
  binary(op, a, b) { return op === "/" ? this.make(joinPath(a, b)) : undefined; }
  get(name) {
    const { text: p } = this; const { vfs } = this.I; const open = (mode) => call(call_open(this.I), [p, mode]);
    switch (name) {
      case "name": return baseName(p); case "suffix": return splitExt(p)[1]; case "stem": return splitExt(baseName(p))[0]; case "parent": return this.make(dirName(p) || "."); case "parts": return new PyTuple([...(p.startsWith("/") ? ["/"] : []), ...p.split("/").filter(Boolean)]);
      case "parents": { const out = []; let at = p; for (;;) { const up = dirName(at) || "."; if (up === at) break; out.push(this.make(up)); at = up; if (up === "." || up === "/") break; } return out; }
      case "read_text": return native(name, () => call(getAttr(open("r"), "read")), ["encoding"]); case "read_bytes": return native(name, () => call(getAttr(open("rb"), "read"))); case "write_text": return native(name, (t) => { vfs.write(p, t); return t.length; }, ["data", "encoding"]);
      case "exists": return native(name, () => vfs.exists(p)); case "is_file": return native(name, () => vfs.isFile(p)); case "is_dir": return native(name, () => vfs.isDir(p)); case "resolve": return native(name, () => this.make(vfs.abs(p)), ["strict"]); case "absolute": return native(name, () => this.make(vfs.abs(p))); case "is_absolute": return native(name, () => p.startsWith("/"));
      case "iterdir": return native(name, () => vfs.list(p).map((f) => this.make(joinPath(p, f)))); case "open": return native(name, (mode = "r") => open(mode)); case "with_suffix": return native(name, (s) => this.make(splitExt(p)[0] + s)); case "with_name": return native(name, (n) => this.make(joinPath(dirName(p), n)));
      case "glob": case "rglob": return native(name, (pattern) => { const base = vfs.abs(p); const deep = name === "rglob" || pattern.startsWith("**/"); const re = globRegex(pattern.replace(/^\*\*\//, "")); return [...vfs.nodes.keys()].filter((f) => f.startsWith(base === "/" ? "/" : `${base}/`)).map((f) => f.slice(base === "/" ? 1 : base.length + 1)).filter((f) => re.test(deep ? baseName(f) : f)).sort().map((f) => this.make(joinPath(p, f))); });
      case "relative_to": return native(name, (o) => { const base = str(o); const rel = relPath(p, base); return rel.startsWith("..") ? raise("ValueError", `${repr(p)} is not in the subpath of ${repr(base)}`) : this.make(rel); }); case "is_relative_to": return native(name, (o) => { const base = str(o).replace(/\/$/, ""); return p === base || p.startsWith(`${base}/`); });
      case "joinpath": return native(name, (...x) => this.make(joinPath(p, ...x))); case "as_posix": return native(name, () => p);
      default: return undefined;
    }
  }
}
const call_open = (I) => I.open;
const globRegex = (g) => new RegExp(`^${g.replace(/[*?]|\[!?[^\]]+\]|[\s\S]/g, (t) => (t === "*" ? "[^/]*" : t === "?" ? "[^/]" : t.length > 1 ? t.replace("[!", "[^") : escapeRegex(t)))}$`);

/* ---------- small functional helpers ---------- */
const combos = (items, r) => { const out = []; const go = (start, pick) => { if (pick.length === r) { out.push(new PyTuple([...pick])); return; } for (let i = start; i < items.length; i += 1) go(i + 1, [...pick, items[i]]); }; go(0, []); return out; };
const perms = (items, r) => { const out = []; const go = (pick, used) => { if (pick.length === r) { out.push(new PyTuple([...pick])); return; } items.forEach((v, i) => { if (!used.has(i)) go([...pick, v], new Set([...used, i])); }); }; go([], new Set()); return out; };
const makeDataclass = (cls, kw = {}) => {
  const fields = cls.mro.slice().reverse().flatMap((c) => c.fields || []).filter((f, i, all) => all.indexOf(f) === i); cls.frozen = truthy(kw.frozen); cls.d.set("__match_args__", new PyTuple(fields));
  cls.d.set("__init__", new PyNative("__init__", ([self, ...args], named) => {
    if (args.length > fields.length) raise("TypeError", `${cls.name}.__init__() takes ${fields.length + 1} positional arguments but ${args.length + 1} were given`);
    fields.forEach((f, i) => { let v = i < args.length ? args[i] : named[f]; if (v === undefined) { const d = cls.find(f); if (d === undefined) raise("TypeError", `${cls.name}.__init__() missing 1 required positional argument: '${f}'`); v = d instanceof PyObj && d.type === "field" ? (d.factory ? call(d.factory) : d.default) : d; } self.d.set(f, v); });
    const post = cls.find("__post_init__"); if (post) call(post, [self]); return null;
  }));
  if (!cls.d.has("__repr__")) cls.d.set("__repr__", native("__repr__", (self) => `${cls.name}(${fields.map((f) => `${f}=${repr(self.d.get(f))}`).join(", ")})`));
  cls.d.set("__eq__", native("__eq__", (a, b) => b instanceof PyInst && b.cls === cls && fields.every((f) => eq(a.d.get(f), b.d.get(f)))));
  if (truthy(kw.order)) cls.d.set("__lt__", native("__lt__", (a, b) => lt(new PyTuple(fields.map((f) => a.d.get(f))), new PyTuple(fields.map((f) => b.d.get(f))))));
  if (cls.frozen) cls.d.set("__hash__", native("__hash__", (self) => key(new PyTuple(fields.map((f) => self.d.get(f))))));
  return cls;
};
const deepDict = (v) => (v instanceof PyInst && v.cls.fields?.length ? makeDict([...v.d].map(([k, x]) => [k, deepDict(x)])) : Array.isArray(v) ? v.map(deepDict) : v instanceof PyTuple ? new PyTuple(v.a.map(deepDict)) : v instanceof PyDict ? makeDict([...v.m.values()].map(([k, x]) => [k, deepDict(x)])) : v);
class Field extends PyObj { constructor(kw) { super(); this.type = "field"; this.factory = kw.default_factory; this.default = kw.default; } }
class Getter extends PyObj { constructor(kind, names) { super(); this.type = kind; this.names = names; } call([v]) { const get = (n) => (this.type === "itemgetter" ? getItem(v, n) : n.split(".").reduce((o, p) => getAttr(o, p), v)); return this.names.length === 1 ? get(this.names[0]) : new PyTuple(this.names.map(get)); } }
const makeDeque = () => typed("collections.deque", ([v, max], kw) => { const a = v === undefined ? [] : toList(v); const limit = kw.maxlen ?? max; const d = new Deque(a, none(limit) ? Infinity : Number(limit)); d.trim(); return d; });
class Deque extends PyObj {
  constructor(a, max) { super(); this.type = "collections.deque"; this.a = a; this.max = max; }
  trim(left = true) { while (this.a.length > this.max) if (left) this.a.shift(); else this.a.pop(); }
  iter() { return this.a[Symbol.iterator](); } length() { return this.a.length; } truthy() { return this.a.length > 0; } item(i) { return getItem(this.a, i); } repr() { return `deque(${repr(this.a)}${this.max < Infinity ? `, maxlen=${this.max}` : ""})`; }
  get(name) { const take = (m) => native(name, () => (this.a.length ? this.a[m]() : raise("IndexError", "pop from an empty deque"))); return { append: () => native(name, (v) => { this.a.push(v); this.trim(); }), appendleft: () => native(name, (v) => { this.a.unshift(v); this.trim(false); }), pop: () => take("pop"), popleft: () => take("shift"), extend: () => native(name, (v) => { this.a.push(...toList(v)); this.trim(); }), clear: () => native(name, () => { this.a.length = 0; }), maxlen: () => (this.max === Infinity ? null : this.max) }[name]?.(); }
}
const literal = (node) => { // ast.literal_eval: constants and containers only
  const bad = () => raise("ValueError", `malformed node or string on line ${node.line}: <ast.${{ Call: "Call", Name: "Name", Attr: "Attribute", Bin: "BinOp" }[node.type] || node.type} object>`);
  switch (node.type) { case "Const": case "Str": return node.value; case "Num": return node.float ? new PyFloat(Number(node.text)) : norm(BigInt(node.text)); case "Bytes": return ascii(node.value); case "List": return node.items.map(literal); case "Tuple": return new PyTuple(node.items.map(literal)); case "Set": return makeSet(node.items.map(literal)); case "Dict": return makeDict(node.entries.map((e) => [literal(e.key), literal(e.value)])); case "Unary": if (node.op === "-" && node.value.type === "Num") return binary("-", 0, literal(node.value)); return bad(); default: return bad(); }
};
const shQuote = (s) => (s === "" ? "''" : /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", `'"'"'`)}'`);
const shSplit = (text) => { const out = []; let cur = null; let q = ""; for (let i = 0; i < text.length; i += 1) { const c = text[i]; if (q) { if (c === q) q = ""; else if (c === "\\" && q === '"' && '"\\'.includes(text[i + 1])) { cur += text[i + 1]; i += 1; } else cur += c; } else if (c === "'" || c === '"') { q = c; cur ??= ""; } else if (c === "\\") { cur = (cur ?? "") + text[i + 1]; i += 1; } else if (/\s/.test(c)) { if (cur !== null) out.push(cur); cur = null; } else cur = (cur ?? "") + c; } if (q) raise("ValueError", "No closing quotation"); if (cur !== null) out.push(cur); return out; };

// Halve the list until there is one place left. `after` goes past equal items.
const findPlace = (after) => (list, item, low = 0, high = null, by = null) => {
  const items = toList(list); let from = Number(low); let to = high === null ? items.length : Number(high);
  if (from < 0) raise("ValueError", "lo must be non-negative");
  while (from < to) { const middle = (from + to) >> 1; const found = by === null ? items[middle] : call(by, [items[middle]]); if (after ? !lt(item, found) : lt(found, item)) from = middle + 1; else to = middle; }
  return from;
};
const bisectModule = () => {
  const names = ["a", "x", "lo", "hi", "key"]; const d = {};
  for (const [side, after] of [["left", false], ["right", true]]) {
    d[`bisect_${side}`] = native(`bisect_${side}`, findPlace(after), names);
    d[`insort_${side}`] = native(`insort_${side}`, (list, item, low, high, by = null) => { call(getAttr(list, "insert"), [findPlace(after)(list, by === null ? item : call(by, [item]), low, high, by), item]); return null; }, names);
  }
  return { ...d, bisect: d.bisect_right, insort: d.insort_right };
};
const MODULES = {
  re: reModule,
  bisect: bisectModule,
  json: () => ({
    loads: native("loads", parseJson), load: native("load", (f) => parseJson(call(getAttr(f, "read")))), JSONDecodeError: JSONError,
    dumps: new PyNative("dumps", ([v], kw) => dumpJson(v, jsonOptions(kw))), dump: new PyNative("dump", ([v, f], kw) => { call(getAttr(f, "write"), [dumpJson(v, jsonOptions(kw))]); return null; })
  }),
  hashlib: () => {
    const d = { new: native("new", (name, data) => new Hash(hashName(name), data && asBytes(data)), ["name", "data"]), algorithms_guaranteed: makeSet(Object.keys(HASHES)) };
    for (const name of Object.keys(HASHES)) d[name] = native(name, (data) => new Hash(name, data && asBytes(data)), ["data", "usedforsecurity"]);
    d.pbkdf2_hmac = native("pbkdf2_hmac", (name, password, salt, rounds, length) => { if (Number(rounds) > 400000) throw new LimitError("Stopped: that many PBKDF2 rounds is right for production but too slow for this in-browser interpreter. Use the count the brief gives."); return new PyBytes(pbkdf2(hashName(name), asBytes(password), asBytes(salt), Number(rounds), none(length) ? HASHES[hashName(name)].size : Number(length))); }, ["hash_name", "password", "salt", "iterations", "dklen"]);
    return d;
  },
  hmac: () => ({ new: native("new", (k, msg, mod) => { if (none(mod)) raise("TypeError", "Missing required argument 'digestmod'."); const h = new Hash(hashName(mod), none(msg) ? [] : asBytes(msg)); h.mac = asBytes(k); return h; }, ["key", "msg", "digestmod"]), compare_digest: native("compare_digest", sameBytes), digest: native("digest", (k, m, name) => new PyBytes(hmac(hashName(name), asBytes(k), asBytes(m)))) }),
  secrets: () => ({
    token_bytes: native("token_bytes", (n = 32) => new PyBytes(randomBytes(n ?? 32))), token_hex: native("token_hex", (n = 32) => Array.from(randomBytes(n ?? 32), (b) => pad(b.toString(16))).join("")), token_urlsafe: native("token_urlsafe", (n = 32) => b64url(randomBytes(n ?? 32)).replace(/=+$/, "")),
    choice: native("choice", (v) => getItem(v, randInt(typeof v === "string" ? v.length : toList(v).length))), randbelow: native("randbelow", randInt), compare_digest: native("compare_digest", sameBytes)
  }),
  random: () => ({
    random: native("random", () => new PyFloat(Math.random())), randint: native("randint", (a, b) => a + Math.floor(Math.random() * (b - a + 1))), choice: native("choice", (v) => getItem(v, Math.floor(Math.random() * (typeof v === "string" ? v.length : toList(v).length)))), seed: native("seed", () => null),
    shuffle: native("shuffle", (a) => { for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }), choices: native("choices", (v, w, c, k = 1) => Array.from({ length: Number(k) }, () => getItem(v, Math.floor(Math.random() * (typeof v === "string" ? v.length : toList(v).length)))), ["population", "weights", "cum_weights", "k"]), sample: native("sample", (v, k) => { const a = toList(v); return Array.from({ length: Number(k) }, () => a.splice(Math.floor(Math.random() * a.length), 1)[0]); }), randrange: native("randrange", (a, b) => (none(b) ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a))))
  }),
  base64: () => ({ b64encode: native("b64encode", (b) => ascii(toBase64(asBytes(b)))), b64decode: native("b64decode", (v) => unb64(v), ["s", "altchars", "validate"]), urlsafe_b64encode: native("urlsafe_b64encode", (b) => ascii(b64url(asBytes(b)))), urlsafe_b64decode: native("urlsafe_b64decode", (v) => unb64(v, true)), b16encode: native("b16encode", (b) => ascii(Array.from(asBytes(b), (x) => pad(x.toString(16))).join("").toUpperCase())) }),
  binascii: () => ({ Error: BinError, crc32: native("crc32", (b) => crc32(asBytes(b))), hexlify: native("hexlify", (b) => ascii(Array.from(asBytes(b), (x) => pad(x.toString(16))).join(""))), unhexlify: native("unhexlify", (h) => { const t = typeof h === "string" ? h : new TextDecoder().decode(h.b); if (t.length % 2 || /[^0-9a-fA-F]/.test(t)) throw new PyError(makeExc(BinError, t.length % 2 ? "Odd-length string" : "Non-hexadecimal digit found")); return new PyBytes(Uint8Array.from(t.match(/../g) || [], (x) => parseInt(x, 16))); }), a2b_base64: native("a2b_base64", (v) => unb64(v)) }),
  collections: () => ({
    Counter: typed("collections.Counter", ([v], kw) => counter(v, kw), { test: (v) => v instanceof PyDict && v.kind === "Counter" }), deque: makeDeque(),
    defaultdict: typed("collections.defaultdict", ([factory = null, init]) => { const d = new PyDict("defaultdict"); d.factory = factory; if (init) for (const [k, v] of init.m.values()) dictSet(d, k, v); return d; }),
    OrderedDict: typed("collections.OrderedDict", ([v]) => { const d = new PyDict("OrderedDict"); if (v) for (const pair of v instanceof PyDict ? [...v.m.values()] : toList(v).map(toList)) dictSet(d, pair[0], pair[1]); return d; }),
    namedtuple: native("namedtuple", (name, fields) => { const names = typeof fields === "string" ? fields.split(/[\s,]+/).filter(Boolean) : toList(fields); return typed(name, (args, kw) => { const all = names.map((f, i) => args[i] ?? kw[f]); const gaps = names.filter((_, i) => all[i] === undefined); if (gaps.length) raise("TypeError", `${name}.__new__() missing ${gaps.length} required positional argument${gaps.length > 1 ? "s" : ""}: ${gaps.map((g) => `'${g}'`).join(" and ")}`); return new PyTuple(all, names, name); }); })
  }),
  datetime: datetimeModule,
  ipaddress: () => ({ ip_address: native("ip_address", address), ip_network: native("ip_network", network, ["address", "strict"]), IPv4Address: typed("IPv4Address", ([v]) => address(v)), IPv6Address: typed("IPv6Address", ([v]) => address(v)), IPv4Network: typed("IPv4Network", ([v, s], kw) => network(v, kw.strict ?? s)), AddressValueError: EXC.ValueError }),
  csv: () => ({ reader: new PyNative("reader", ([source], kw) => new PyIter(csvRows(csvText(source), kw.delimiter)[Symbol.iterator](), "_csv.reader")), DictReader: new PyNative("DictReader", ([source, fields], kw) => new CsvReader(source, { ...kw, fieldnames: kw.fieldnames ?? fields })), writer: new PyNative("writer", ([file], kw) => new CsvWriter(file, kw)), DictWriter: new PyNative("DictWriter", ([file, fields], kw) => new CsvWriter(file, kw, toList(kw.fieldnames ?? fields))) }),
  io: () => ({ StringIO: typed("StringIO", ([t]) => new StringIO(t ?? "")) }),
  "urllib.parse": () => ({ urlparse: native("urlparse", (u) => urlparse(u), ["url"]), urlsplit: native("urlsplit", (u) => urlparse(u, "SplitResult")), quote: native("quote", quote, ["string", "safe"]), quote_plus: native("quote_plus", (t, s = "") => quote(t, `${s} `).replaceAll(" ", "+"), ["string", "safe"]), unquote: native("unquote", unquote), unquote_plus: native("unquote_plus", (t) => unquote(t.replaceAll("+", " "))), parse_qs: native("parse_qs", (q, keep) => { const d = new PyDict(); for (const [k, v] of parseQs(q, keep)) { if (none(dictGet(d, k))) dictSet(d, k, []); dictGet(d, k).push(v); } return d; }, ["qs", "keep_blank_values"]), parse_qsl: native("parse_qsl", (q, keep) => parseQs(q, keep).map((p) => new PyTuple(p))), urlencode: native("urlencode", (v) => (v instanceof PyDict ? [...v.m.values()] : toList(v).map(toList)).map(([k, x]) => `${quote(str(k), " ").replaceAll(" ", "+")}=${quote(str(x), " ").replaceAll(" ", "+")}`).join("&")), urljoin: native("urljoin", (b, u) => { try { return new URL(u, b).href; } catch { return u; } }) }),
  urllib: (I) => ({ parse: loadModule("urllib.parse", I) }),
  html: () => ({ escape: native("escape", (s, q = true) => { const t = s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); return truthy(q) ? t.replaceAll('"', "&quot;").replaceAll("'", "&#x27;") : t; }, ["s", "quote"]), unescape: native("unescape", (s) => s.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(\w+));/g, (all, h, n, w) => (h ? String.fromCodePoint(parseInt(h, 16)) : n ? String.fromCodePoint(Number(n)) : { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[w] ?? all))) }),
  math: () => ({ pi: new PyFloat(Math.PI), e: new PyFloat(Math.E), inf: new PyFloat(Infinity), nan: new PyFloat(NaN), ceil: native("ceil", (v) => Math.ceil(toNum(v))), floor: native("floor", (v) => Math.floor(toNum(v))), trunc: native("trunc", (v) => Math.trunc(toNum(v))), sqrt: native("sqrt", (v) => (toNum(v) < 0 ? raise("ValueError", "math domain error") : new PyFloat(Math.sqrt(toNum(v))))), log: native("log", (v, b) => (toNum(v) <= 0 ? raise("ValueError", "math domain error") : new PyFloat(none(b) ? Math.log(toNum(v)) : toNum(b) === 2 ? Math.log2(toNum(v)) : toNum(b) === 10 ? Math.log10(toNum(v)) : Math.log(toNum(v)) / Math.log(toNum(b))))), log2: native("log2", (v) => (toNum(v) <= 0 ? raise("ValueError", "math domain error") : new PyFloat(Math.log2(toNum(v))))), log10: native("log10", (v) => new PyFloat(Math.log10(toNum(v)))), pow: native("pow", (a, b) => new PyFloat(toNum(a) ** toNum(b))), isclose: native("isclose", (a, b) => Math.abs(toNum(a) - toNum(b)) <= 1e-9 * Math.max(Math.abs(toNum(a)), Math.abs(toNum(b)))), gcd: native("gcd", (a, b) => { let [x, y] = [Math.abs(Number(a)), Math.abs(Number(b))]; while (y) [x, y] = [y, x % y]; return x; }), fsum: native("fsum", (v) => new PyFloat(toList(v).reduce((s, x) => s + toNum(x), 0))) }),
  string: () => ({ ascii_letters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", ascii_lowercase: "abcdefghijklmnopqrstuvwxyz", ascii_uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", digits: "0123456789", hexdigits: "0123456789abcdefABCDEF", punctuation: "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~", whitespace: " \t\n\r\x0b\x0c", printable: "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~ \t\n\r\x0b\x0c" }),
  itertools: () => ({
    chain: Object.assign(native("chain", (...lists) => gen("itertools.chain", function* g() { for (const l of lists) yield* toList(l); })), { isType: true, statics: { from_iterable: native("from_iterable", (v) => gen("itertools.chain", function* g() { for (const l of toList(v)) yield* toList(l); })) } }),
    combinations: native("combinations", (v, r) => new PyIter(combos(toList(v), Number(r))[Symbol.iterator]())), permutations: native("permutations", (v, r) => { const a = toList(v); return new PyIter(perms(a, none(r) ? a.length : Number(r))[Symbol.iterator]()); }),
    product: new PyNative("product", (args, kw) => { let lists = args.map(toList); lists = Array(Number(kw.repeat ?? 1)).fill(lists).flat(); return gen("itertools.product", function* g() { const go = function* go(i, pick) { if (i === lists.length) { yield new PyTuple(pick); return; } for (const v of lists[i]) yield* go(i + 1, [...pick, v]); }; yield* go(0, []); }); }),
    groupby: native("groupby", (v, fn) => gen("itertools.groupby", function* g() { let cur = []; let k; for (const x of toList(v)) { const next = none(fn) ? x : call(fn, [x]); if (cur.length && !eq(next, k)) { yield new PyTuple([k, new PyIter(cur[Symbol.iterator]())]); cur = []; } k = next; cur.push(x); } if (cur.length) yield new PyTuple([k, new PyIter(cur[Symbol.iterator]())]); }), ["iterable", "key"]),
    islice: native("islice", (v, a, b, c) => { const it = iterate(v); const [start, stop, step] = b === undefined ? [0, a, 1] : [a ?? 0, b, c ?? 1]; return gen("itertools.islice", function* g() { for (let i = 0; none(stop) || i < stop; i += 1) { const s = advance(it); if (s.done) return; if (i >= start && (i - start) % step === 0) yield s.value; } }); }), count: native("count", (a = 0, s = 1) => gen("itertools.count", function* g() { for (let i = a; ; i += s) yield i; })), cycle: native("cycle", (v) => { const a = toList(v); return gen("itertools.cycle", function* g() { while (a.length) yield* a; }); }), repeat: native("repeat", (v, n) => gen("itertools.repeat", function* g() { for (let i = 0; none(n) || i < n; i += 1) yield v; })),
    zip_longest: new PyNative("zip_longest", (args, kw) => { const l = args.map(toList); const n = Math.max(0, ...l.map((x) => x.length)); return new PyIter(Array.from({ length: n }, (_, i) => new PyTuple(l.map((x) => x[i] ?? kw.fillvalue ?? null)))[Symbol.iterator]()); }), pairwise: native("pairwise", (v) => { const a = toList(v); return new PyIter(a.slice(1).map((x, i) => new PyTuple([a[i], x]))[Symbol.iterator]()); }), accumulate: native("accumulate", (v) => { let t; return toList(v).map((x) => (t = t === undefined ? x : binary("+", t, x))); }), takewhile: native("takewhile", (f, v) => { const out = []; for (const x of toList(v)) { if (!truthy(call(f, [x]))) break; out.push(x); } return out; })
  }),
  functools: () => ({ reduce: native("reduce", (f, v, init) => { const a = toList(v); let acc = init === undefined ? a.shift() : init; for (const x of a) acc = call(f, [acc, x]); return acc; }), partial: new PyNative("partial", ([f, ...bound], kw) => new PyNative("partial", (args, kw2) => call(f, [...bound, ...args], { ...kw, ...kw2 }))), wraps: native("wraps", (f) => native("wraps", (g) => { if (g instanceof PyFunc) g.name = f.name; return g; })), lru_cache: new PyNative("lru_cache", ([f]) => (f instanceof PyFunc ? memo(f) : native("lru_cache", memo))), cache: native("cache", (f) => memo(f)) }),
  operator: () => ({ itemgetter: native("itemgetter", (...n) => new Getter("itemgetter", n)), attrgetter: native("attrgetter", (...n) => new Getter("attrgetter", n)) }),
  dataclasses: () => ({ dataclass: new PyNative("dataclass", ([cls], kw) => (cls ? makeDataclass(cls, kw) : native("dataclass", (c) => makeDataclass(c, kw)))), field: new PyNative("field", (_, kw) => new Field(kw)), asdict: native("asdict", deepDict), astuple: native("astuple", (o) => new PyTuple([...o.d.values()])), replace: new PyNative("replace", ([o], kw) => call(o.cls, [], { ...Object.fromEntries(o.d), ...kw })), fields: native("fields", (o) => new PyTuple((o instanceof PyClass ? o : o.cls).find("__match_args__").a.map((name) => Object.assign(new PyObj(), { type: "Field", attrs: { name } })))), FrozenInstanceError: FROZEN }),
  typing: () => Object.fromEntries(["Any", "Dict", "List", "Optional", "Tuple", "Set", "Union", "Iterable", "Iterator", "Callable", "Sequence"].map((n) => [n, Object.assign(new PyObj(), { type: "typing", item: () => null })])),
  enum: () => {
    const base = (name, bases, methods) => Object.assign(new PyClass(name, bases, new Map(Object.entries(methods).map(([k, f]) => [k, native(k, f)]))), { enumBase: true });
    const value = (v) => (v instanceof PyInst && v.cls.members ? v.d.get("value") : v);
    const Enum = base("Enum", [], { __str__: (m) => `${m.cls.name}.${m.d.get("name")}`, __repr__: (m) => `<${m.cls.name}.${m.d.get("name")}: ${repr(m.d.get("value"))}>` });
    const IntEnum = base("IntEnum", [Enum], { __str__: (m) => str(value(m)), __int__: value, __eq__: (a, b) => eq(value(a), value(b)), __hash__: value, __lt__: (a, b) => lt(value(a), value(b)), __gt__: (a, b) => lt(value(b), value(a)), __add__: (a, b) => binary("+", value(a), value(b)), __radd__: (a, b) => binary("+", value(b), value(a)) });
    return { Enum, IntEnum, auto: native("auto", () => Object.assign(new PyObj(), { type: "auto" })), unique: native("unique", (c) => c) };
  },
  __future__: () => ({ annotations: null }),
  abc: () => ({ ABC: Object.assign(new PyClass("ABC"), { abstractBase: true }), abstractmethod: native("abstractmethod", (f) => { f.abstract = true; return f; }) }),
  struct: structModule, zlib: zlibModule, contextlib: contextlibModule,
  codecs: () => {
    const rot = (s) => s.replace(/[a-zA-Z]/g, (c) => String.fromCharCode((c <= "Z" ? 65 : 97) + ((c.charCodeAt(0) - (c <= "Z" ? 65 : 97) + 13) % 26))); const isRot = (n) => /^rot[-_]?13$/i.test(n);
    return { decode: native("decode", (v, enc = "utf-8") => (isRot(enc) ? rot(needStr(v, "decode()")) : call(getAttr(v, "decode"), [enc])), ["obj", "encoding"]), encode: native("encode", (v, enc = "utf-8") => (isRot(enc) ? rot(needStr(v, "encode()")) : call(getAttr(v, "encode"), [enc])), ["obj", "encoding"]) };
  },
  shlex: () => ({ quote: native("quote", (s) => shQuote(needStr(s, "quote()"))), split: native("split", shSplit), join: native("join", (l) => toList(l).map(shQuote).join(" ")) }),
  ast: () => ({ literal_eval: native("literal_eval", (src) => { let tree; try { tree = literalParser(needStr(src, "literal_eval()").trim()); } catch (e) { if (e instanceof PyError) throw e; raise("ValueError", `invalid syntax: ${e.message}`); } return tree.length === 1 && tree[0].type === "Expr" ? literal(tree[0].value) : raise("ValueError", "malformed node or string"); }) }),
  fnmatch: () => ({ fnmatch: native("fnmatch", (n, p) => globRegex(p.replaceAll("/", "\u0001")).test(n.replaceAll("/", "\u0001"))), filter: native("filter", (l, p) => toList(l).filter((n) => globRegex(p).test(n))) }),
  textwrap: () => ({ dedent: native("dedent", (t) => { const lines = t.split("\n"); const widths = lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length); const n = Math.min(...widths, 99); return lines.map((l) => (l.trim() ? l.slice(n) : "")).join("\n"); }), shorten: native("shorten", (t, w) => (t.length <= w ? t : `${t.slice(0, w - 5)}[...]`), ["text", "width"]) }),
  time: () => ({ time: native("time", () => new PyFloat(Date.now() / 1000)), perf_counter: native("perf_counter", () => new PyFloat(performance.now() / 1000)), sleep: native("sleep", () => null) }),
  sqlite3: () => connect(subExc),
  sys: (I) => ({ argv: ["main.py", ...I.args], exit: native("exit", (c = null) => { throw new PyError(makeExc(EXC.SystemExit, ...(c === null ? [] : [c]))); }), stdin: new PyStream("in"), stdout: new PyStream("out"), stderr: new PyStream("err"), version: "3.12 (Breakpoint subset)", version_info: new PyTuple([3, 12, 0]), maxsize: norm(2n ** 63n - 1n), platform: "linux" }),
  "os.path": (I) => pathModule(I).d,
  posixpath: (I) => pathModule(I).d,
  os: (I) => {
    const { vfs } = I; const gone = (p) => throwOs("FileNotFoundError", 2, "No such file or directory", p); const environ = makeDict(Object.entries({ HOME: "/home/analyst", USER: "analyst", ...I.env }));
    return {
      path: pathModule(I), sep: "/", linesep: "\n", environ, getenv: native("getenv", (k, d = null) => dictGet(environ, k) ?? d), getcwd: native("getcwd", () => vfs.cwd), listdir: native("listdir", (p = ".") => (vfs.isDir(str(p)) ? vfs.list(str(p)) : gone(str(p)))), urandom: native("urandom", (n) => new PyBytes(randomBytes(n))),
      makedirs: native("makedirs", (p) => { vfs.mkdir(str(p)); }, ["name", "mode", "exist_ok"]), mkdir: native("mkdir", (p) => { vfs.mkdir(str(p)); }), remove: native("remove", (p) => { if (!vfs.isFile(str(p))) gone(str(p)); vfs.remove(str(p)); }), rename: native("rename", (a, b) => { vfs.write(b, vfs.read(a) ?? gone(a)); vfs.remove(a); }),
      walk: native("walk", (top) => gen("generator", function* walk() { const go = function* go(p) { const names = vfs.list(p); const dirs = names.filter((n) => vfs.isDir(joinPath(p, n))); yield new PyTuple([p, dirs, names.filter((n) => !dirs.includes(n))]); for (const n of dirs) yield* go(joinPath(p, n)); }; yield* go(str(top)); })), stat: native("stat", (p) => { const n = vfs.get(str(p)); if (!n) gone(str(p)); return new PyTuple([(n.dir ? 0o40000 : 0o100000) | n.mode, n.dir ? 4096 : utf8(n.text).length], ["st_mode", "st_size"], "os.stat_result"); }), chmod: native("chmod", (p, m) => { (vfs.get(str(p)) || gone(str(p))).mode = Number(m); })
    };
  },
  stat: () => ({ S_ISUID: 0o4000, S_ISGID: 0o2000, S_IWOTH: 2, S_IROTH: 4, S_IMODE: native("S_IMODE", (m) => Number(m) & 0o7777) }),
  pathlib: (I) => { const make = typed("PosixPath", (parts) => new PurePath(joinPath(...(parts.length ? parts : ["."])), I), { test: (v) => v instanceof PurePath }); return { Path: make, PurePosixPath: make, PurePath: make }; }
};
let literalParser = null;
const memo = (f) => { const seen = new Map(); return new PyNative(f.name, (args, kw) => { const k = key(new PyTuple([...args, ...Object.values(kw || {})])); if (!seen.has(k)) seen.set(k, call(f, args, kw)); return seen.get(k); }); };

export const setLiteralParser = (parse) => { literalParser = parse; };
export const urlAttribute = (value, name) => (value instanceof ParseResult && ["hostname", "port", "username", "password"].includes(name) ? { value: urlAttr(value, name) } : value instanceof ParseResult && name === "geturl" ? { value: native("geturl", () => { const [s, n, p, , q, f] = value.a.length === 6 ? value.a : [value.a[0], value.a[1], value.a[2], "", value.a[3], value.a[4]]; return `${s ? `${s}:` : ""}${n || p.startsWith("//") ? `//${n}` : ""}${p}${q ? `?${q}` : ""}${f ? `#${f}` : ""}`; }) } : null);
export function loadModule(name, I) {
  if (!Object.hasOwn(MODULES, name)) return null;
  const built = MODULES[name](I);
  return new PyModule(name, built instanceof Map ? Object.fromEntries(built) : built);
}
export { callMethod, PySet, toIndex };
