// The slice of .NET that PowerShell scripts reach for: casts, dates and
// timespans, chars, versions, URIs and IP addresses, and the static classes
// ([math], [convert], [regex], [Text.Encoding], [BitConverter] and friends).
import { enumHelper, findType, isExceptionName, makeException } from "./powershell-class.js?v=bp10";
import { DAYS, MONTHS, HASHES, fromBase64, fromUtf8, pad, toBase64, utf8 } from "./common.js?v=bp10";
import { PSError, PSHash, PSObj, Ref, ScriptBlock, RegexMatch, asList, collapse, makeObj, netRegex, toNum, toStr, truthy, formatString } from "./powershell.js?v=bp10";

/* ---------- chars ---------- */
export class PSChar {
  constructor(c) { this.c = c; }
  toPs() { return this.c; }
  equals(o) { return toStr(o).toLowerCase() === this.c.toLowerCase(); }
  callMethod(name) { if (name === "toupper") return new PSChar(this.c.toUpperCase()); if (name === "tolower") return new PSChar(this.c.toLowerCase()); return undefined; }
}

/* ---------- dates ---------- */
export const NOW = Date.UTC(2025, 2, 14, 9, 30, 0); // the game's fixed clock: 14 March 2025 09:30:00
const TICKS_PER_MS = 10000;
const EPOCH_TICKS = 621355968000000000n;
export class PSDate {
  constructor(ms, kind = "Unspecified") { this.ms = ms; this.kind = kind; }
  get d() { return new Date(this.ms); }
  parts() { const d = this.d; return { y: d.getUTCFullYear(), M: d.getUTCMonth() + 1, day: d.getUTCDate(), h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds(), f: d.getUTCMilliseconds(), w: d.getUTCDay() }; }
  toPs() { return this.format("MM/dd/yyyy HH:mm:ss"); }
  display() { return this.format("dddd, d MMMM yyyy HH:mm:ss"); }
  equals(o) { return o instanceof PSDate && o.ms === this.ms; }
  format(spec) {
    const standard = { d: "MM/dd/yyyy", D: "dddd, dd MMMM yyyy", t: "HH:mm", T: "HH:mm:ss", g: "MM/dd/yyyy HH:mm", G: "MM/dd/yyyy HH:mm:ss", s: "yyyy-MM-ddTHH:mm:ss", u: "yyyy-MM-dd HH:mm:ssZ", o: "yyyy-MM-ddTHH:mm:ss.fffffffK", O: "yyyy-MM-ddTHH:mm:ss.fffffffK", r: "ddd, dd MMM yyyy HH:mm:ss 'GMT'", R: "ddd, dd MMM yyyy HH:mm:ss 'GMT'", f: "dddd, dd MMMM yyyy HH:mm", F: "dddd, dd MMMM yyyy HH:mm:ss" };
    const fmt = standard[spec] ?? spec; const p = this.parts();
    return fmt.replace(/'([^']*)'|"([^"]*)"|\\(.)|yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d|HH|H|hh|h|mm|m|ss|s|fffffff|ffffff|fffff|ffff|fff|ff|f|tt|t|K|zzz|zz|z/g, (t, q1, q2, esc) => {
      if (q1 !== undefined) return q1; if (q2 !== undefined) return q2; if (esc !== undefined) return esc;
      switch (t) {
        case "yyyy": return String(p.y).padStart(4, "0"); case "yy": return pad(p.y % 100); case "MMMM": return MONTHS[p.M - 1]; case "MMM": return MONTHS[p.M - 1].slice(0, 3); case "MM": return pad(p.M); case "M": return String(p.M);
        case "dddd": return DAYS[p.w]; case "ddd": return DAYS[p.w].slice(0, 3); case "dd": return pad(p.day); case "d": return String(p.day);
        case "HH": return pad(p.h); case "H": return String(p.h); case "hh": return pad(p.h % 12 || 12); case "h": return String(p.h % 12 || 12); case "mm": return pad(p.m); case "m": return String(p.m); case "ss": return pad(p.s); case "s": return String(p.s);
        case "tt": return p.h < 12 ? "AM" : "PM"; case "t": return p.h < 12 ? "A" : "P"; case "K": return this.kind === "Utc" ? "Z" : ""; case "zzz": return "+00:00"; case "zz": return "+00"; case "z": return "+0";
        default: return String(p.f).padStart(3, "0").padEnd(t.length, "0").slice(0, t.length);
      }
    });
  }
  getMember(n) {
    const p = this.parts();
    switch (n) {
      case "year": return p.y; case "month": return p.M; case "day": return p.day; case "hour": return p.h; case "minute": return p.m; case "second": return p.s; case "millisecond": return p.f;
      case "dayofweek": return new PSEnum(DAYS[p.w], p.w); case "dayofyear": return Math.floor((this.ms - Date.UTC(p.y, 0, 1)) / 86400000) + 1;
      case "date": return new PSDate(Date.UTC(p.y, p.M - 1, p.day), this.kind); case "timeofday": return new PSSpan(this.ms - Date.UTC(p.y, p.M - 1, p.day));
      case "ticks": return Number(BigInt(this.ms) * BigInt(TICKS_PER_MS) + EPOCH_TICKS); case "kind": return this.kind;
      default: return undefined;
    }
  }
  callMethod(name, args) {
    const n = (i = 0) => toNum(args[i]);
    const addMonths = (k) => { const p = this.parts(); const total = p.y * 12 + p.M - 1 + k; const y = Math.floor(total / 12); const mo = total - y * 12; const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return new PSDate(Date.UTC(y, mo, Math.min(p.day, last), p.h, p.m, p.s, p.f), this.kind); };
    switch (name) {
      case "adddays": return new PSDate(this.ms + n() * 86400000, this.kind); case "addhours": return new PSDate(this.ms + n() * 3600000, this.kind); case "addminutes": return new PSDate(this.ms + n() * 60000, this.kind);
      case "addseconds": return new PSDate(this.ms + n() * 1000, this.kind); case "addmilliseconds": return new PSDate(this.ms + n(), this.kind); case "addmonths": return addMonths(n()); case "addyears": return addMonths(n() * 12); case "addticks": return new PSDate(this.ms + n() / TICKS_PER_MS, this.kind);
      case "add": return new PSDate(this.ms + args[0].ms, this.kind);
      case "subtract": return args[0] instanceof PSDate ? new PSSpan(this.ms - args[0].ms) : new PSDate(this.ms - args[0].ms, this.kind);
      case "touniversaltime": return new PSDate(this.ms, "Utc"); case "tolocaltime": return new PSDate(this.ms, "Local");
      case "tostring": return args.length ? this.format(toStr(args[0])) : this.toPs();
      case "toshortdatestring": return this.format("MM/dd/yyyy"); case "tolongdatestring": return this.format("dddd, d MMMM yyyy"); case "toshorttimestring": return this.format("HH:mm");
      case "compareto": return Math.sign(this.ms - args[0].ms);
      case "tofiletime": case "tofiletimeutc": return Number((BigInt(this.ms) + 11644473600000n) * 10000n);
      default: return undefined;
    }
  }
}
export class PSEnum { constructor(name, value, enumName = "") { this.name = name; this.value = value; this.enumName = enumName; } toPs() { return this.name; } equals(o) { return typeof o === "number" ? o === this.value : toStr(o).toLowerCase() === this.name.toLowerCase(); } getMember(n) { if (n === "value__") return this.value; return undefined; } }

const MON = Object.fromEntries(MONTHS.map((m, i) => [m.slice(0, 3).toLowerCase(), i]));
export function parseDate(text, exact = null) {
  const s = toStr(text).trim();
  if (exact) return parseExact(s, toStr(exact));
  let m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?)?\s*(Z|[+-]\d\d:?\d\d)?$/i.exec(s);
  if (m) { let ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), Number(`0.${m[7] || 0}`) * 1000); if (m[8] && m[8].toUpperCase() !== "Z") { const sign = m[8][0] === "-" ? -1 : 1; const [hh, mm] = m[8].slice(1).replace(":", "").match(/../g); ms -= sign * (hh * 60 + +mm) * 60000; } return new PSDate(ms, m[8] ? "Utc" : "Unspecified"); }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d\d)(?::(\d\d))?\s*(AM|PM)?)?$/i.exec(s);
  if (m) { let h = +(m[4] || 0); if (m[7]) h = (h % 12) + (/pm/i.test(m[7]) ? 12 : 0); return new PSDate(Date.UTC(+m[3], +m[1] - 1, +m[2], h, +(m[5] || 0), +(m[6] || 0))); }
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})(?:\s+(\d\d):(\d\d)(?::(\d\d))?)?$/.exec(s);
  if (m && MON[m[2].toLowerCase()] !== undefined) return new PSDate(Date.UTC(+m[3], MON[m[2].toLowerCase()], +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  throw new PSError(`Cannot convert value "${s}" to type "System.DateTime". Error: "String '${s}' was not recognized as a valid DateTime."`, "PSInvalidCastException");
}
function parseExact(s, fmt) {
  const fields = {}; let re = "^";
  fmt.replace(/'([^']*)'|\\(.)|yyyy|MMM|MM|M|dd|d|HH|H|hh|mm|ss|fff|tt|zzz|[\s\S]/g, (t, q, esc) => {
    if (q !== undefined || esc !== undefined) { re += (q ?? esc).replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"); return t; }
    const groups = { yyyy: "(?<y>\\d{4})", MMM: "(?<mon>[A-Za-z]{3})", MM: "(?<M>\\d\\d)", M: "(?<M>\\d{1,2})", dd: "(?<d>\\d\\d)", d: "(?<d>\\d{1,2})", HH: "(?<H>\\d\\d)", H: "(?<H>\\d{1,2})", hh: "(?<H>\\d\\d)", mm: "(?<m>\\d\\d)", ss: "(?<s>\\d\\d)", fff: "(?<f>\\d{3})", tt: "(?<tt>AM|PM)", zzz: "(?<z>[+-]\\d\\d:\\d\\d)" };
    re += groups[t] ?? t.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"); return t;
  });
  const m = new RegExp(`${re}$`, "i").exec(s); if (!m) throw new PSError(`Exception calling "ParseExact" with "3" argument(s): "String '${s}' was not recognized as a valid DateTime."`, "FormatException");
  void fields; const g = m.groups; let h = +(g.H || 0); if (g.tt) h = (h % 12) + (/pm/i.test(g.tt) ? 12 : 0);
  let ms = Date.UTC(+(g.y || 1), g.mon ? MON[g.mon.toLowerCase()] : +(g.M || 1) - 1, +(g.d || 1), h, +(g.m || 0), +(g.s || 0), +(g.f || 0));
  if (g.z) { const sign = g.z[0] === "-" ? -1 : 1; ms -= sign * (+g.z.slice(1, 3) * 60 + +g.z.slice(4)) * 60000; }
  return new PSDate(ms);
}

export class PSSpan {
  constructor(ms) { this.ms = ms; }
  toPs() { const neg = this.ms < 0; const t = Math.abs(this.ms); const d = Math.floor(t / 86400000); const h = Math.floor(t / 3600000) % 24; const m = Math.floor(t / 60000) % 60; const s = Math.floor(t / 1000) % 60; const f = t % 1000; return `${neg ? "-" : ""}${d ? `${d}.` : ""}${pad(h)}:${pad(m)}:${pad(s)}${f ? `.${String(f).padStart(3, "0")}0000` : ""}`; }
  format(spec) { const t = Math.abs(this.ms); const v = { d: Math.floor(t / 86400000), h: Math.floor(t / 3600000) % 24, m: Math.floor(t / 60000) % 60, s: Math.floor(t / 1000) % 60 }; if (spec === "c" || spec === "g") return this.toPs(); return spec.replace(/\\(.)|dd|d|hh|h|mm|m|ss|s/g, (x, esc) => (esc ?? (x.length === 2 ? pad(v[x[0]]) : String(v[x])))); }
  equals(o) { return o instanceof PSSpan && o.ms === this.ms; }
  getMember(n) {
    const t = this.ms; const whole = (x) => Math.trunc(x);
    switch (n) {
      case "days": return whole(t / 86400000); case "hours": return whole(t / 3600000) % 24; case "minutes": return whole(t / 60000) % 60; case "seconds": return whole(t / 1000) % 60; case "milliseconds": return t % 1000;
      case "totaldays": return t / 86400000; case "totalhours": return t / 3600000; case "totalminutes": return t / 60000; case "totalseconds": return t / 1000; case "totalmilliseconds": return t; case "ticks": return t * TICKS_PER_MS;
      default: return undefined;
    }
  }
  callMethod(name, args) { if (name === "tostring") return args.length ? this.format(toStr(args[0])) : this.toPs(); if (name === "add") return new PSSpan(this.ms + args[0].ms); if (name === "negate") return new PSSpan(-this.ms); return undefined; }
}
const spanFrom = (text) => { const m = /^(-)?(?:(\d+)\.)?(\d+):(\d+)(?::(\d+)(?:\.(\d+))?)?$/.exec(toStr(text).trim()); if (!m) throw new PSError(`Cannot convert value "${toStr(text)}" to type "System.TimeSpan".`, "PSInvalidCastException"); const ms = (((+(m[2] || 0) * 24 + +m[3]) * 60 + +m[4]) * 60 + +(m[5] || 0)) * 1000 + Number(`0.${m[6] || 0}`) * 1000; return new PSSpan(m[1] ? -ms : ms); };

/* ---------- versions, URIs, IP addresses ---------- */
export class PSVersion {
  constructor(parts) { this.parts = parts; }
  static parse(text) { const s = toStr(text).trim(); if (!/^\d+(\.\d+){1,3}$/.test(s)) throw new PSError(`Cannot convert value "${s}" to type "System.Version". Error: "Version string portion was too short or too long."`, "PSInvalidCastException"); return new PSVersion(s.split(".").map(Number)); }
  compare(o) { for (let i = 0; i < 4; i += 1) { const a = this.parts[i] ?? -1; const b = o.parts[i] ?? -1; if (a !== b) return a < b ? -1 : 1; } return 0; }
  toPs() { return this.parts.join("."); }
  equals(o) { return o instanceof PSVersion && this.compare(o) === 0; }
  getMember(n) { const i = ["major", "minor", "build", "revision"].indexOf(n); return i < 0 ? undefined : this.parts[i] ?? -1; }
  callMethod(name, args) { if (name === "compareto") return this.compare(args[0] instanceof PSVersion ? args[0] : PSVersion.parse(args[0])); return undefined; }
}
export class PSUri {
  constructor(text) { const s = toStr(text); let u; try { u = new URL(s); } catch { throw new PSError(`Cannot convert value "${s}" to type "System.Uri". Error: "Invalid URI: The format of the URI could not be determined."`, "PSInvalidCastException"); } this.u = u; this.text = s; }
  toPs() { return this.u.href; }
  getMember(n) {
    const u = this.u; const scheme = u.protocol.replace(/:$/, ""); const defaults = { http: 80, https: 443, ftp: 21 };
    switch (n) {
      case "scheme": return scheme; case "host": case "dnssafehost": case "idnhost": return u.hostname.replace(/^\[|\]$/g, ""); case "port": return u.port ? Number(u.port) : defaults[scheme] ?? -1; case "isdefaultport": return !u.port;
      case "absolutepath": return u.pathname; case "pathandquery": return u.pathname + u.search; case "query": return u.search; case "fragment": return u.hash; case "userinfo": return decodeURIComponent(u.username + (u.password ? `:${u.password}` : ""));
      case "absoluteuri": case "originalstring": return n === "originalstring" ? this.text : u.href; case "authority": return u.host; case "isloopback": return /^(localhost|127\.|\[::1\])/.test(u.hostname); case "segments": return u.pathname.split(/(?<=\/)/);
      case "isabsoluteuri": return true; case "isfile": return scheme === "file"; default: return undefined;
    }
  }
}
export class PSIp {
  constructor(bytes) { this.bytes = bytes; }
  static parse(text, soft = false) {
    const s = toStr(text).trim();
    const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    if (v4 && v4.slice(1).every((x) => +x <= 255)) return new PSIp(v4.slice(1).map(Number));
    if (/^[0-9a-f:.]+$/i.test(s) && s.includes(":")) {
      let [head, tail = null] = s.split("::"); if (s.split("::").length > 2) head = null;
      if (head !== null) {
        const words = (x) => (x ? x.split(":").flatMap((w) => (w.includes(".") ? (() => { const p = PSIp.parse(w, true); return p && p.bytes.length === 4 ? [(p.bytes[0] << 8) | p.bytes[1], (p.bytes[2] << 8) | p.bytes[3]] : [NaN]; })() : [parseInt(w, 16)])) : []);
        const a = words(head); const b = tail === null ? [] : words(tail); const fill = tail === null ? 0 : 8 - a.length - b.length;
        const all = [...a, ...Array(Math.max(0, fill)).fill(0), ...b];
        if (all.length === 8 && all.every((w) => w >= 0 && w <= 0xffff)) return new PSIp(all.flatMap((w) => [w >> 8, w & 255]));
      }
    }
    if (soft) return null;
    throw new PSError(`Cannot convert value "${s}" to type "System.Net.IPAddress". Error: "An invalid IP address was specified."`, "PSInvalidCastException");
  }
  toPs() {
    if (this.bytes.length === 4) return this.bytes.join(".");
    const w = []; for (let i = 0; i < 16; i += 2) w.push((this.bytes[i] << 8) | this.bytes[i + 1]);
    let best = [-1, 0]; for (let i = 0; i < 8;) { if (w[i] === 0) { let j = i; while (j < 8 && w[j] === 0) j += 1; if (j - i > best[1] && j - i > 1) best = [i, j - i]; i = j; } else i += 1; }
    const hex = w.map((x) => x.toString(16)); if (best[0] < 0) return hex.join(":");
    return `${hex.slice(0, best[0]).join(":")}::${hex.slice(best[0] + best[1]).join(":")}`;
  }
  equals(o) { return o instanceof PSIp && o.toPs() === this.toPs(); }
  getMember(n) {
    switch (n) {
      case "addressfamily": return new PSEnum(this.bytes.length === 4 ? "InterNetwork" : "InterNetworkV6", this.bytes.length === 4 ? 2 : 23);
      case "ipaddresstostring": return this.toPs(); case "isipv4mappedtoipv6": return this.bytes.length === 16 && this.bytes.slice(0, 10).every((b) => b === 0) && this.bytes[10] === 255 && this.bytes[11] === 255;
      case "isipv6linklocal": return this.bytes.length === 16 && this.bytes[0] === 0xfe && (this.bytes[1] & 0xc0) === 0x80; case "address": return this.bytes.length === 4 ? this.bytes.reduce((n, b, i) => n + b * 256 ** i, 0) : undefined;
      default: return undefined;
    }
  }
  callMethod(name) { if (name === "getaddressbytes") return [...this.bytes]; if (name === "maptoipv4") return new PSIp(this.bytes.slice(12)); if (name === "maptoipv6") return new PSIp([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255, ...this.bytes]); return undefined; }
}

/* ---------- collections ---------- */
const listOf = (kind, items = []) => { const a = [...items]; a.resizable = kind; return a; };
export class PSHashSet {
  constructor(items = [], ci = false) { this.m = new Map(); this.ci = ci; for (const x of items) this.add(x); }
  key(x) { const s = typeof x === "string" ? x : toStr(x); return this.ci ? s.toLowerCase() : `${typeof x}:${s}`; }
  add(x) { const k = this.key(x); if (this.m.has(k)) return false; this.m.set(k, x); return true; }
  items() { return [...this.m.values()]; }
  toPs() { return this.items().map(toStr).join(" "); }
  getMember(n) { if (n === "count") return this.m.size; return undefined; }
  callMethod(name, args) {
    switch (name) {
      case "add": return this.add(args[0]); case "contains": return this.m.has(this.key(args[0])); case "remove": return this.m.delete(this.key(args[0]));
      case "clear": this.m.clear(); return null; case "unionwith": for (const x of asList(enumerable(args[0]))) this.add(x); return null;
      case "intersectwith": { const keep = new PSHashSet(asList(enumerable(args[0])), this.ci); for (const k of [...this.m.keys()]) if (!keep.m.has(k)) this.m.delete(k); return null; }
      case "exceptwith": for (const x of asList(enumerable(args[0]))) this.m.delete(this.key(x)); return null;
      case "toarray": return this.items(); case "getenumerator": return this.items(); default: return undefined;
    }
  }
}
export class PSQueue {
  constructor(stack = false) { this.items = []; this.stack = stack; }
  getMember(n) { if (n === "count") return this.items.length; return undefined; }
  callMethod(name, args) {
    switch (name) {
      case "enqueue": case "push": this.items.push(args[0]); return null;
      case "dequeue": case "pop": { if (!this.items.length) throw new PSError(`Exception calling "${name === "pop" ? "Pop" : "Dequeue"}" with "0" argument(s): "${this.stack ? "Stack" : "Queue"} empty."`, "InvalidOperation"); return this.stack ? this.items.pop() : this.items.shift(); }
      case "peek": return this.stack ? this.items.at(-1) : this.items[0]; case "toarray": return this.stack ? [...this.items].reverse() : [...this.items]; case "clear": this.items.length = 0; return null; case "contains": return this.items.some((x) => toStr(x) === toStr(args[0]));
      default: return undefined;
    }
  }
  toPs() { return (this.stack ? [...this.items].reverse() : this.items).map(toStr).join(" "); }
}
export class PSStringBuilder {
  constructor(text = "") { this.text = toStr(text); }
  toPs() { return this.text; }
  getMember(n) { if (n === "length") return this.text.length; return undefined; }
  callMethod(name, args) {
    switch (name) {
      case "append": this.text += toStr(args[0]); return this; case "appendline": this.text += `${args.length ? toStr(args[0]) : ""}\n`; return this;
      case "appendformat": this.text += formatString(args[0], args.slice(1)); return this; case "insert": this.text = this.text.slice(0, args[0]) + toStr(args[1]) + this.text.slice(args[0]); return this;
      case "replace": this.text = this.text.split(toStr(args[0])).join(toStr(args[1])); return this; case "clear": this.text = ""; return this; case "tostring": return this.text;
      default: return undefined;
    }
  }
}
export const enumerable = (v) => (v instanceof PSHashSet ? v.items() : v instanceof PSQueue ? v.callMethod("toarray", []) : v);

/* ---------- type names ---------- */
export const typeOf = (v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return "System.String"; if (typeof v === "boolean") return "System.Boolean";
  if (typeof v === "number") return Number.isInteger(v) && !Object.is(v, -0) ? (Math.abs(v) <= 2147483647 ? "System.Int32" : "System.Int64") : "System.Double";
  if (typeof v === "bigint") return "System.Numerics.BigInteger";
  if (Array.isArray(v)) return v.resizable === "List" ? "System.Collections.Generic.List`1" : v.resizable === "ArrayList" ? "System.Collections.ArrayList" : v.byteArray ? "System.Byte[]" : "System.Object[]";
  if (v instanceof PSHash) return v.ordered ? "System.Collections.Specialized.OrderedDictionary" : "System.Collections.Hashtable";
  if (v instanceof PSObj) return v.type; if (v instanceof ScriptBlock) return "System.Management.Automation.ScriptBlock"; if (v instanceof PSChar) return "System.Char";
  if (v instanceof PSDate) return "System.DateTime"; if (v instanceof PSSpan) return "System.TimeSpan"; if (v instanceof PSVersion) return "System.Version"; if (v instanceof PSUri) return "System.Uri"; if (v instanceof PSIp) return "System.Net.IPAddress";
  if (v instanceof RegexMatch) return "System.Text.RegularExpressions.Match"; if (v instanceof PSHashSet) return "System.Collections.Generic.HashSet`1"; if (v instanceof PSStringBuilder) return "System.Text.StringBuilder"; if (v instanceof PSEnum) return v.enumName || "System.Enum";
  if (v instanceof PSRegex) return "System.Text.RegularExpressions.Regex";
  return "System.Object";
};
const normType = (name) => toStr(name).trim().toLowerCase().replace(/\s+/g, "").replace(/^system\./, "");

/* ---------- casts ---------- */
const bankers = (n) => { const f = Math.floor(n); const d = n - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; };
const toInt = (v, bits, typeName) => {
  if (v instanceof PSChar) return v.c.codePointAt(0);
  if (typeof v === "string" && v.trim() === "") return 0;
  let n;
  try { n = toNum(v); } catch { throw new PSError(`Cannot convert value "${toStr(v)}" to type "${typeName}". Error: "The input string '${toStr(v)}' was not in a correct format."`, "PSInvalidCastException"); }
  if (Number.isNaN(n)) throw new PSError(`Cannot convert value "${toStr(v)}" to type "${typeName}". Error: "The input string '${toStr(v)}' was not in a correct format."`, "PSInvalidCastException");
  n = bankers(n); const limit = 2 ** (bits - 1);
  if (bits === 8 ? n < 0 || n > 255 : n < -limit || n >= limit) throw new PSError(`Cannot convert value "${toStr(v)}" to type "${typeName}". Error: "Value was either too large or too small for ${typeName === "System.Byte" ? "an unsigned byte" : `an ${typeName.replace("System.", "")}`}."`, "PSInvalidCastException");
  return n;
};
export function castTo(v, type) {
  const own = findType(HOST.interp, toStr(type).trim()); if (own) return own.cast(v);
  const t = normType(type);
  const arrayOf = /^(.*)\[\]$/.exec(t);
  if (arrayOf) { const items = asList(enumerable(v instanceof PSHash ? [v] : typeof v === "string" && arrayOf[1] === "char" ? [...v].map((c) => new PSChar(c)) : v)); const out = arrayOf[1] === "char" && typeof v === "string" ? items : items.map((x) => castTo(x, arrayOf[1])); if (arrayOf[1] === "byte") out.byteArray = true; return out; }
  switch (t) {
    case "int": case "int32": return toInt(v, 32, "System.Int32"); case "long": case "int64": return toInt(v, 64, "System.Int64"); case "int16": case "short": return toInt(v, 16, "System.Int16");
    case "byte": return toInt(v, 8, "System.Byte"); case "uint32": case "uint": { const n = toInt(v, 64, "System.UInt32"); if (n < 0 || n > 4294967295) throw new PSError(`Cannot convert value "${toStr(v)}" to type "System.UInt32". Error: "Value was either too large or too small for a UInt32."`, "PSInvalidCastException"); return n; } case "uint64": case "ulong": return toInt(v, 65, "System.UInt64");
    case "double": case "float": case "single": case "decimal": { if (v instanceof PSChar) return v.c.codePointAt(0); const n = toNum(v); return n; }
    case "string": return v === null ? "" : Array.isArray(v) ? v.map(toStr).join(" ") : toStr(v);
    case "char": { if (v instanceof PSChar) return v; if (typeof v === "number") return new PSChar(String.fromCodePoint(v)); const s = toStr(v); if (s.length !== 1) throw new PSError(`Cannot convert value "${s}" to type "System.Char". Error: "String must be exactly one character long."`, "PSInvalidCastException"); return new PSChar(s); }
    case "bool": case "boolean": return truthy(v);
    case "array": case "object[]": return asList(enumerable(v));
    case "object": case "psobject": return v;
    case "void": return null;
    case "hashtable": case "collections.hashtable": if (v instanceof PSHash) return v; break;
    case "ordered": case "collections.specialized.ordereddictionary": if (v instanceof PSHash) { v.ordered = true; return v; } break;
    case "pscustomobject": case "management.automation.pscustomobject": if (v instanceof PSHash) { const o = new PSObj(); for (const { key, value } of v.m.values()) o.props.set(toStr(key).toLowerCase(), { name: toStr(key), value }); return o; } return v;
    case "datetime": if (v instanceof PSDate) return v; if (typeof v === "number") return new PSDate(v / TICKS_PER_MS - 62135596800000); return parseDate(v);
    case "timespan": if (v instanceof PSSpan) return v; if (typeof v === "number") return new PSSpan(v / TICKS_PER_MS); return spanFrom(v);
    case "version": return v instanceof PSVersion ? v : PSVersion.parse(v);
    case "uri": return v instanceof PSUri ? v : new PSUri(v);
    case "ipaddress": case "net.ipaddress": return v instanceof PSIp ? v : PSIp.parse(v);
    case "regex": case "text.regularexpressions.regex": return new PSRegex(toStr(v));
    case "scriptblock": if (v instanceof ScriptBlock) return v; break;
    case "text.stringbuilder": return new PSStringBuilder(v);
    case "collections.arraylist": return v?.resizable === "ArrayList" ? v : listOf("ArrayList", asList(enumerable(v)));
    case "guid": return toStr(v);
    case "ref": return v;
    default:
      if (v === null && /^(?:collections|text|net|io)\./.test(t)) return null;
      if (v instanceof PSQueue && /^collections\.(?:generic\.)?(?:queue|stack)/.test(t)) return v;
      if (v instanceof PSHash && /^collections\.(?:generic\.(?:sorted)?dictionary|idictionary)/.test(t)) return v;
      if (v instanceof PSHashSet && /^collections\.generic\.hashset/.test(t)) return v;
      if (isExceptionName(t)) return v?.isException ? v : makeException(type, [v]);
      if (/^collections\.generic\.list\[/.test(t)) return v?.resizable === "List" ? v : listOf("List", asList(enumerable(v)));
      if (/^collections\.generic\.hashset\[/.test(t)) return new PSHashSet(asList(enumerable(v)));
  }
  throw new PSError(`Cannot convert the "${toStr(v)}" value of type "${typeOf(v)}" to type "${type}".`, "PSInvalidCastException");
}

/* ---------- regex objects ---------- */
export class PSRegex {
  constructor(pattern, options = "") { this.pattern = pattern; this.ci = /ignorecase/i.test(options); this.multiline = /multiline/i.test(options); }
  re(g = "") { return netRegex(this.pattern, `${g}${this.ci ? "i" : ""}${this.multiline ? "m" : ""}`); }
  toPs() { return this.pattern; }
  callMethod(name, args) { return regexStatic(name, [args[0], this, ...args.slice(1)]); }
}
const asMatch = (m) => new RegexMatch(m, m.groups);
function regexStatic(name, args) {
  const [input, pat, third, fourth] = args; const text = toStr(input);
  const opts = (x) => (x === undefined || x instanceof ScriptBlock ? "" : toStr(x));
  const make = (g, o) => (pat instanceof PSRegex ? pat.re(g) : netRegex(toStr(pat), `${g}${/ignorecase/i.test(o) ? "i" : ""}${/multiline/i.test(o) ? "m" : ""}${/singleline/i.test(o) ? "s" : ""}`));
  switch (name) {
    case "ismatch": return make("", opts(third)).test(text);
    case "match": { const m = make("", opts(third)).exec(text); return m ? asMatch(m) : makeObj([["Success", false], ["Value", ""], ["Groups", []]]); }
    case "matches": return [...text.matchAll(make("g", opts(third)))].map(asMatch);
    case "replace": { const rep = third; const re = make("g", opts(fourth)); return text.replace(re, (...m) => { const groups = typeof m.at(-1) === "object" ? m.at(-1) : {}; if (rep instanceof ScriptBlock) { const hit = asMatch(Object.assign(m.slice(0, -2).filter((x) => typeof x !== "object"), { groups })); return toStr(collapse(HOST.interp.invoke(rep, [hit], { dollar: hit }))); } return toStr(rep).replace(/\$(\d+|\{(\w+)\}|&|\$)/g, (all, g, nm) => (g === "$" ? "$" : g === "&" ? m[0] : nm ? groups?.[nm] ?? all : m[Number(g)] ?? all)); }); }
    case "split": return text.split(make("", opts(third)));
    case "escape": return text.replace(/[\\*+?|{[()^$.#\s]/g, (c) => (c === " " ? "\\ " : c === "\t" ? "\\t" : c === "\n" ? "\\n" : `\\${c}`));
    case "unescape": return text.replace(/\\(.)/g, "$1");
    default: return undefined;
  }
}

/* ---------- encodings and hashing ---------- */
const bytesOf = (v) => { const list = asList(v).map((b) => toNum(b) & 255); list.byteArray = true; return list; };
const byteArray = (u8) => { const a = Array.from(u8); a.byteArray = true; return a; };
const utf16 = (s, be = false) => { const out = []; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); if (be) out.push(c >> 8, c & 255); else out.push(c & 255, c >> 8); } return byteArray(out); };
const fromUtf16 = (b, be = false) => { let s = ""; for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(be ? (b[i] << 8) | b[i + 1] : b[i] | (b[i + 1] << 8)); return s; };
class PSEncoding {
  constructor(name) { this.name = name; }
  toPs() { return `System.Text.${this.name}Encoding`; }
  getMember(n) { if (n === "encodingname" || n === "webname") return this.name.toLowerCase(); return undefined; }
  callMethod(name, args) {
    if (name === "getbytes") { const s = Array.isArray(args[0]) ? args[0].map(toStr).join("") : toStr(args[0]); switch (this.name) { case "Unicode": return utf16(s); case "BigEndianUnicode": return utf16(s, true); case "ASCII": return byteArray([...s].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 63))); case "Latin1": return byteArray([...s].map((c) => c.charCodeAt(0) & 255)); default: return byteArray(utf8(s)); } }
    if (name === "getstring") { const b = bytesOf(args[0]).slice(args[1] ?? 0, args[2] === undefined ? undefined : (args[1] ?? 0) + args[2]); switch (this.name) { case "Unicode": return fromUtf16(b); case "BigEndianUnicode": return fromUtf16(b, true); case "ASCII": return b.map((x) => (x < 128 ? String.fromCharCode(x) : "?")).join(""); case "Latin1": return b.map((x) => String.fromCharCode(x)).join(""); default: return fromUtf8(Uint8Array.from(b)); } }
    if (name === "getbytecount") return this.callMethod("getbytes", args).length;
    return undefined;
  }
}
const ENCODINGS = { utf8: new PSEncoding("UTF8"), unicode: new PSEncoding("Unicode"), ascii: new PSEncoding("ASCII"), bigendianunicode: new PSEncoding("BigEndianUnicode"), latin1: new PSEncoding("Latin1"), default: new PSEncoding("UTF8") };
class PSHasher {
  constructor(name) { this.name = name; }
  callMethod(name, args) { if (name === "computehash") { const input = args[0]; const bytes = typeof input === "string" ? utf8(input) : Uint8Array.from(bytesOf(input)); return byteArray(HASHES[this.name].fn(bytes)); } if (name === "dispose") return null; return undefined; }
  toPs() { return `System.Security.Cryptography.${this.name.toUpperCase()}`; }
}
export const hashBytes = (algo, bytes) => HASHES[algo].fn(bytes);
const hasherName = (t) => { const m = /^security\.cryptography\.(md5|sha1|sha256|sha384|sha512)(?:cryptoserviceprovider|managed)?$/.exec(t); return m ? m[1] : null; };

/* ---------- static members: [Type]::Member ---------- */
const MATH = {
  abs: Math.abs, floor: Math.floor, ceiling: Math.ceil, sqrt: Math.sqrt, pow: Math.pow, max: Math.max, min: Math.min, truncate: Math.trunc, sign: Math.sign, exp: Math.exp, log10: Math.log10, log2: Math.log2, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, atan2: Math.atan2,
  log: (x, b) => (b === undefined ? Math.log(x) : Math.log(x) / Math.log(b)),
  round: (x, d = 0, mode) => { if (typeof d === "string") { mode = d; d = 0; } const f = 10 ** d; const away = /awayfromzero/i.test(toStr(mode ?? "")); const y = x * f; const r = away ? Math.sign(y) * Math.round(Math.abs(y)) : bankers(Number(y.toPrecision(15))); return r / f; },
  divrem: (a, b) => Math.trunc(a / b), bigmul: (a, b) => a * b
};
export function staticMember(typeName, member, args) {
  const t = normType(typeName); const m = member.toLowerCase(); const call = args !== null; const a = args || [];
  const unsupported = () => { throw new PSError(call ? `Method invocation failed because [${typeName}] does not contain a method named '${member}'.` : `The property '${member}' cannot be found on type [${typeName}].`, "MethodNotFound"); };
  if (m === "new" && call) return newObject(typeName, a);
  const own = findType(HOST.interp, typeName); if (own) return own.static(member, args); if (t === "enum") return enumHelper(HOST.interp, m, a);
  switch (t) {
    case "math": if (m === "pi") return Math.PI; if (m === "e") return Math.E; if (MATH[m] && call) return MATH[m](...a.map((x) => toNum(x))); return unsupported();
    case "convert": switch (m) {
      case "tobase64string": return toBase64(Uint8Array.from(bytesOf(a[0])));
      case "frombase64string": { const s = toStr(a[0]).replace(/\s/g, ""); const b = /^[A-Za-z0-9+/]*={0,2}$/.test(s) && s.length % 4 === 0 ? fromBase64(s) : null; if (!b) throw new PSError(`Exception calling "FromBase64String" with "1" argument(s): "The input is not a valid Base-64 string as it contains a non-base 64 character, more than two padding characters, or an illegal character among the padding characters."`, "FormatException"); return byteArray(b); }
      case "tohexstring": return bytesOf(a[0]).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      case "fromhexstring": { const s = toStr(a[0]); if (s.length % 2 || /[^0-9a-f]/i.test(s)) throw new PSError(`Exception calling "FromHexString" with "1" argument(s): "The input is not a valid hex string as it contains a non-hex character."`, "FormatException"); return byteArray(s.match(/../g)?.map((x) => parseInt(x, 16)) || []); }
      case "toint32": case "toint64": case "toint16": case "tobyte": case "touint32": { if (a.length > 1) { const base = toNum(a[1]); const s = toStr(a[0]).trim().replace(/^0x/i, ""); const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^-?\d+$/, 16: /^[0-9a-f]+$/i }[base]; if (!valid?.test(s)) throw new PSError(`Exception calling "${member}" with "2" argument(s): "Could not find any recognizable digits."`, "FormatException"); let n = parseInt(s, base); if (m === "toint32" && base !== 10 && n > 0x7fffffff) n -= 2 ** 32; return n; } return castTo(a[0], { toint32: "int", toint64: "long", toint16: "int16", tobyte: "byte", touint32: "uint32" }[m]); }
      case "tostring": if (a.length > 1 && typeof a[0] === "number") { const base = toNum(a[1]); return (a[0] < 0 && base !== 10 ? a[0] >>> 0 : a[0]).toString(base); } return toStr(a[0]);
      case "tochar": return castTo(a[0], "char"); case "toboolean": return /^true$/i.test(toStr(a[0])) || (typeof a[0] === "number" && a[0] !== 0); case "todouble": return toNum(a[0]); case "todatetime": return castTo(a[0], "datetime");
      default: return unsupported();
    }
    case "bitconverter": if (m === "tostring") return bytesOf(a[0]).slice(a[1] ?? 0).map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join("-"); if (m === "getbytes") { const n = toNum(a[0]); return byteArray([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]); } if (m === "toint32") { const b = bytesOf(a[0]); const i = a[1] ?? 0; return b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24); } if (m === "isLittleEndian".toLowerCase()) return true; const wide = /^to(u?)int(16|32|64)$/.exec(m); if (wide) { const b = bytesOf(a[0]); const i = toNum(a[1] ?? 0); let n = 0n; for (let k = Number(wide[2]) / 8 - 1; k >= 0; k -= 1) n = (n << 8n) | BigInt(b[i + k] ?? 0); if (!wide[1]) n = BigInt.asIntN(Number(wide[2]), n); return Number(n); } return unsupported();
    case "text.encoding": if (ENCODINGS[m]) return ENCODINGS[m]; if (m === "getencoding") return ENCODINGS[toStr(a[0]).toLowerCase().replace(/[-_]/g, "")] ?? ENCODINGS.utf8; return unsupported();
    case "string": switch (m) {
      case "isnullorempty": return a[0] === null || a[0] === undefined || toStr(a[0]) === ""; case "isnullorwhitespace": return a[0] === null || a[0] === undefined || toStr(a[0]).trim() === "";
      case "join": return (a.length === 2 ? asList(enumerable(a[1])) : a.slice(1)).map(toStr).join(toStr(a[0])); case "concat": return a.flatMap((x) => asList(x)).map(toStr).join(""); case "format": return formatString(a[0], a.length === 2 && Array.isArray(a[1]) ? a[1] : a.slice(1));
      case "empty": return ""; case "compare": { const x = toStr(a[0]); const y = toStr(a[1]); const ci = a[2] === true || /ignorecase/i.test(toStr(a[2] ?? "")); const p = ci ? x.toLowerCase() : x; const q = ci ? y.toLowerCase() : y; return p < q ? -1 : p > q ? 1 : 0; } case "equals": return toStr(a[0]) === toStr(a[1]); case "new": return toStr(a[0]).repeat(a[1] ?? 1);
      default: return unsupported();
    }
    case "char": switch (m) {
      case "isdigit": return /^\d$/.test(toStr(a[0])); case "isletter": return /^\p{L}$/u.test(toStr(a[0])); case "isletterordigit": return /^[\p{L}\d]$/u.test(toStr(a[0])); case "isupper": return /^\p{Lu}$/u.test(toStr(a[0])); case "islower": return /^\p{Ll}$/u.test(toStr(a[0]));
      case "iswhitespace": return /^\s$/.test(toStr(a[0])); case "ispunctuation": return /^\p{P}$/u.test(toStr(a[0])); case "issymbol": return /^\p{S}$/u.test(toStr(a[0])); case "isasciihexdigit": return /^[0-9a-f]$/i.test(toStr(a[0])); case "toupper": return new PSChar(toStr(a[0]).toUpperCase()); case "tolower": return new PSChar(toStr(a[0]).toLowerCase()); case "maxvalue": return new PSChar("\uffff"); case "convertfromutf32": return String.fromCodePoint(toNum(a[0]));
      default: return unsupported();
    }
    case "int": case "int32": case "long": case "int64": case "double": case "byte": case "uint32": case "int16": {
      const bits = { int: 2147483647, int32: 2147483647, long: Number.MAX_SAFE_INTEGER, int64: Number.MAX_SAFE_INTEGER, double: Number.MAX_VALUE, byte: 255, uint32: 4294967295, int16: 32767 }[t];
      if (m === "maxvalue") return bits; if (m === "minvalue") return t === "byte" || t === "uint32" ? 0 : t === "double" ? -Number.MAX_VALUE : -bits - 1;
      if (m === "parse") { try { return castTo(a[0], t); } catch { throw new PSError(`Exception calling "Parse" with "1" argument(s): "The input string '${toStr(a[0])}' was not in a correct format."`, "FormatException"); } }
      if (m === "tryparse") { const ref = a.at(-1); try { const v = castTo(toStr(a[0]).trim() === "" ? "x" : a[0], t); if (t !== "double" && !/^\s*[-+]?\d+\s*$/.test(toStr(a[0]))) throw new Error(); if (ref instanceof Ref) ref.set(v); return true; } catch { if (ref instanceof Ref) ref.set(0); return false; } }
      return unsupported();
    }
    case "bool": case "boolean": if (m === "parse") { if (!/^(true|false)$/i.test(toStr(a[0]).trim())) throw new PSError(`Exception calling "Parse" with "1" argument(s): "String '${toStr(a[0])}' was not recognized as a valid Boolean."`, "FormatException"); return /^true$/i.test(toStr(a[0]).trim()); } if (m === "tryparse") { const ok = /^(true|false)$/i.test(toStr(a[0]).trim()); if (a[1] instanceof Ref) a[1].set(ok && /^true$/i.test(toStr(a[0]).trim())); return ok; } return unsupported();
    case "datetime": switch (m) {
      case "now": return new PSDate(NOW, "Local"); case "utcnow": return new PSDate(NOW, "Utc"); case "today": return new PSDate(NOW - (NOW % 86400000), "Local"); case "minvalue": return new PSDate(-62135596800000); case "maxvalue": return new PSDate(253402300799999);
      case "parse": return parseDate(a[0]); case "parseexact": return parseDate(a[0], a[1]);
      case "tryparse": case "tryparseexact": { const ref = a.at(-1); try { const v = m === "tryparse" ? parseDate(a[0]) : parseDate(a[0], a[1]); if (ref instanceof Ref) ref.set(v); return true; } catch { return false; } }
      case "daysinmonth": return new Date(Date.UTC(toNum(a[0]), toNum(a[1]), 0)).getUTCDate(); case "isleapyear": { const y = toNum(a[0]); return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
      case "fromfiletime": case "fromfiletimeutc": return new PSDate(toNum(a[0]) / 10000 - 11644473600000, "Utc");
      default: return unsupported();
    }
    case "datetimeoffset": if (m === "fromunixtimeseconds") return makeUnix(toNum(a[0]) * 1000); if (m === "fromunixtimemilliseconds") return makeUnix(toNum(a[0])); if (m === "now" || m === "utcnow") return makeUnix(NOW); return unsupported();
    case "timespan": { const n = toNum(a[0] ?? 0); switch (m) { case "fromdays": return new PSSpan(n * 86400000); case "fromhours": return new PSSpan(n * 3600000); case "fromminutes": return new PSSpan(n * 60000); case "fromseconds": return new PSSpan(n * 1000); case "frommilliseconds": return new PSSpan(n); case "fromticks": return new PSSpan(n / TICKS_PER_MS); case "zero": return new PSSpan(0); case "parse": return spanFrom(a[0]); default: return unsupported(); } }
    case "version": if (m === "parse") return PSVersion.parse(a[0]); if (m === "tryparse") { try { const v = PSVersion.parse(a[0]); if (a[1] instanceof Ref) a[1].set(v); return true; } catch { return false; } } return unsupported();
    case "ipaddress": case "net.ipaddress": if (m === "parse") return PSIp.parse(a[0]); if (m === "tryparse") { const v = PSIp.parse(a[0], true); if (a[1] instanceof Ref) a[1].set(v); return Boolean(v); } if (m === "isloopback") return a[0].bytes.length === 4 ? a[0].bytes[0] === 127 : a[0].toPs() === "::1"; if (m === "loopback") return new PSIp([127, 0, 0, 1]); if (m === "any") return new PSIp([0, 0, 0, 0]); if (m === "broadcast") return new PSIp([255, 255, 255, 255]); if (m === "networktohostorder" || m === "hosttonetworkorder") return a[0]; return unsupported();
    case "uri": if (m === "unescapedatastring") return decodeURIComponent(toStr(a[0])); if (m === "escapedatastring") return encodeURIComponent(toStr(a[0])).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`); if (m === "escapeuristring") return encodeURI(toStr(a[0])); if (m === "iswellformeduristring") { try { new URL(toStr(a[0])); return true; } catch { return false; } } if (m === "trycreate") { try { const u = new PSUri(a[0]); if (a.at(-1) instanceof Ref) a.at(-1).set(u); return true; } catch { return false; } } return unsupported();
    case "net.webutility": case "web.httputility": if (m === "urldecode") return decodeURIComponent(toStr(a[0]).replace(/\+/g, " ")); if (m === "urlencode") return encodeURIComponent(toStr(a[0])).replace(/%20/g, "+"); if (m === "htmlencode") return toStr(a[0]).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); if (m === "htmldecode") return toStr(a[0]).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&"); return unsupported();
    case "regex": case "text.regularexpressions.regex": { const v = regexStatic(m, a); return v === undefined ? unsupported() : v; }
    case "io.path": { const p = toStr(a[0] ?? "").replace(/\\/g, "/"); const base = p.split("/").pop(); switch (m) { case "getfilename": return base; case "getextension": return /\.[^.]*$/.exec(base)?.[0] ?? ""; case "getfilenamewithoutextension": return base.replace(/\.[^.]*$/, ""); case "getdirectoryname": return p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : ""; case "combine": case "join": return a.map(toStr).reduce((x, y) => (y.startsWith("/") ? y : `${x.replace(/[\\/]$/, "")}/${y}`)); case "getfullpath": return p.startsWith("/") ? p : `/case/${p}`; case "gettempfilename": return "/tmp/tmp4A2F.tmp"; case "gettemppath": return "/tmp/"; case "getinvalidfilenamechars": return ["/", "\0"].map((c) => new PSChar(c)); case "ispathrooted": return p.startsWith("/") || /^[A-Za-z]:/.test(p); case "directoryseparatorchar": return new PSChar("/"); case "changeextension": return p.replace(/\.[^./]*$/, "") + toStr(a[1]); default: return unsupported(); } }
    case "environment": switch (m) { case "newline": return "\n"; case "machinename": return "SANDBOX-01"; case "username": return "analyst"; case "osversion": return "Breakpoint 1.0"; case "processorcount": return 4; case "is64bitprocess": case "is64bitoperatingsystem": return true; case "currentdirectory": return "/case"; case "getenvironmentvariable": return null; case "tickcount": return 123456789; default: return unsupported(); }
    case "guid": if (m === "newguid") return "3f2b8c1e-9a4d-4e6b-8f1a-2c7d5e9b0a13"; if (m === "empty") return "00000000-0000-0000-0000-000000000000"; return unsupported();
    case "array": if (m === "reverse") { if (Array.isArray(a[0])) a[0].reverse(); return null; } if (m === "indexof") return asList(a[0]).findIndex((x) => toStr(x) === toStr(a[1])); if (m === "sort") { if (Array.isArray(a[0])) a[0].sort((x, y) => (toStr(x) < toStr(y) ? -1 : toStr(x) > toStr(y) ? 1 : 0)); return null; } if (m === "copy") return null; if (m === "empty") return []; return unsupported();
    case "linq.enumerable": if (m === "reverse") return [...asList(a[0])].reverse(); if (m === "distinct") return [...new Set(asList(a[0]))]; if (m === "sum") return asList(a[0]).reduce((x, y) => x + toNum(y), 0); if (m === "range") return Array.from({ length: toNum(a[1]) }, (_, i) => toNum(a[0]) + i); return unsupported();
    case "security.securityelement": if (m === "escape") return toStr(a[0]).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;"); return unsupported();
    case "management.automation.wildcardpattern": if (m === "escape") return toStr(a[0]).replace(/[*?[\]`]/g, "`$&"); return unsupported();
    case "management.automation.language.codegeneration": if (m === "escapesinglequotedstringcontent") return toStr(a[0]).replace(/'/g, "''"); return unsupported();
    case "io.file": return fileStatic(m, a, unsupported);
    case "consolecolor": return new PSEnum(member, 0);
    case "security.cryptography.randomnumbergenerator": if (m === "getbytes") return byteArray(Array.from({ length: toNum(a[0]) }, (_, i) => (i * 73 + 41) % 256)); if (m === "create") return { callMethod: (n, x) => (n === "getbytes" ? (Array.isArray(x[0]) && x[0].forEach((_, i) => { x[0][i] = (i * 73 + 41) % 256; }), null) : undefined) }; if (m === "getint32") return Math.floor((toNum(a[0]) + toNum(a[1] ?? a[0])) / 2); return unsupported();
    case "security.cryptography.cryptographicoperations": if (m === "fixedtimeequals") { const x = bytesOf(a[0]); const y = bytesOf(a[1]); return x.length === y.length && x.every((b, i) => b === y[i]); } return unsupported();
    default: {
      const algo = hasherName(t);
      if (algo) { if (m === "create") return new PSHasher(algo); if (m === "hashdata") return byteArray(hashBytes(algo, Uint8Array.from(bytesOf(a[0])))); }
      return unsupported();
    }
  }
}
const makeUnix = (ms) => { const o = makeObj([["UtcDateTime", new PSDate(ms, "Utc")], ["DateTime", new PSDate(ms)], ["LocalDateTime", new PSDate(ms, "Local")]], "System.DateTimeOffset"); o.getMember = (n) => (n === "tounixtimeseconds" ? Math.floor(ms / 1000) : undefined); o.callMethod = (n) => (n === "tounixtimeseconds" ? Math.floor(ms / 1000) : n === "tounixtimemilliseconds" ? ms : undefined); o.toStr = () => new PSDate(ms).format("MM/dd/yyyy HH:mm:ss +00:00"); return o; };
const HOST = { interp: null, vfs: null }; // set by the interpreter so [IO.File] reaches the virtual file system
export const setHost = (interp) => { HOST.interp = interp; HOST.vfs = interp.vfs; };
function fileStatic(m, a, unsupported) {
  const path = toStr(a[0]).replace(/\\/g, "/"); const read = () => { const t = HOST.vfs.read(path); if (t === null) throw new PSError(`Exception calling "${m}" with "1" argument(s): "Could not find file '${HOST.vfs.abs(path)}'."`, "FileNotFoundException"); return t; };
  switch (m) {
    case "exists": return HOST.vfs.isFile(path); case "readalltext": return read(); case "readalllines": return read().replace(/\n$/, "").split("\n"); case "readallbytes": return byteArray(utf8(read()));
    case "writealltext": HOST.vfs.write(path, toStr(a[1])); return null; case "writealllines": HOST.vfs.write(path, `${asList(a[1]).map(toStr).join("\n")}\n`); return null; case "appendalltext": HOST.vfs.write(path, (HOST.vfs.read(path) ?? "") + toStr(a[1])); return null;
    case "delete": HOST.vfs.remove(path); return null; default: return unsupported();
  }
}

/* ---------- New-Object and ::new() ---------- */
export function newObject(typeName, args = []) {
  const own = findType(HOST.interp, typeName); if (own) return own.create(args);
  const t = normType(typeName);
  switch (t) {
    case "psobject": case "pscustomobject": case "object": return new PSObj();
    case "collections.arraylist": return listOf("ArrayList", args[0] !== undefined && typeof args[0] !== "number" ? asList(enumerable(args[0])) : []);
    case "collections.hashtable": case "hashtable": return new PSHash();
    case "collections.specialized.ordereddictionary": return new PSHash(true);
    case "text.stringbuilder": return new PSStringBuilder(typeof args[0] === "string" ? args[0] : "");
    case "datetime": return new PSDate(Date.UTC(toNum(args[0]), toNum(args[1] ?? 1) - 1, toNum(args[2] ?? 1), toNum(args[3] ?? 0), toNum(args[4] ?? 0), toNum(args[5] ?? 0)), toStr(args[6] ?? "").toLowerCase() === "utc" ? "Utc" : "Unspecified");
    case "timespan": return args.length === 3 ? new PSSpan(((toNum(args[0]) * 60 + toNum(args[1])) * 60 + toNum(args[2])) * 1000) : args.length >= 4 ? new PSSpan((((toNum(args[0]) * 24 + toNum(args[1])) * 60 + toNum(args[2])) * 60 + toNum(args[3])) * 1000) : new PSSpan(toNum(args[0] ?? 0) / TICKS_PER_MS);
    case "version": return args.length === 1 ? PSVersion.parse(args[0]) : new PSVersion(args.map((x) => toNum(x)));
    case "uri": return new PSUri(args[0]);
    case "net.ipaddress": case "ipaddress": return new PSIp(bytesOf(args[0]));
    case "regex": case "text.regularexpressions.regex": return new PSRegex(toStr(args[0]), toStr(args[1] ?? ""));
    case "collections.queue": return new PSQueue(false); case "collections.stack": return new PSQueue(true);
    case "string": return Array.isArray(args[0]) ? args[0].map(toStr).join("") : toStr(args[0]).repeat(toNum(args[1] ?? 1));
    case "byte[]": return byteArray(new Uint8Array(toNum(args[0] ?? 0)));
    case "text.utf8encoding": return ENCODINGS.utf8;
    default:
      if (/^collections\.generic\.list\[/.test(t)) return listOf("List", args[0] !== undefined && typeof args[0] !== "number" ? asList(enumerable(args[0])) : []);
      if (/^collections\.generic\.hashset\[/.test(t)) { const ci = args.some((x) => /ignorecase/i.test(toStr(x))); return new PSHashSet(args[0] !== undefined && !/comparer/i.test(toStr(args[0])) && typeof args[0] !== "number" ? asList(enumerable(args[0])) : [], ci || /^collections\.generic\.hashset\[string\]$/.test(t) && false); }
      if (/^collections\.generic\.(dictionary|sorteddictionary)\[/.test(t)) return new PSHash(true);
      if (/^collections\.generic\.queue\[/.test(t)) return new PSQueue(false); if (/^collections\.generic\.stack\[/.test(t)) return new PSQueue(true);
      if (hasherName(t)) return new PSHasher(hasherName(t));
      if (isExceptionName(t)) return makeException(typeName, args);
      throw new PSError(`Unable to find type [${typeName}].`, "TypeNotFound");
  }
}
