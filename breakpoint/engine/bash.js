// A small Bash: expansion, control flow and builtins. The external commands
// (grep, sed, awk, sort...) are in bash-tools.js. Nothing here touches a real
// system; files live in the virtual file system.
import { Budget, LimitError, Output, TEST_LINE, VFS, escapeRegex, isBug, outOfStack, placeOf } from "./common.js?v=bp12";
import { BashParser, BashSyntax, ansi, badSays, plain } from "./bash-parser.js?v=bp12";
import { TOOLS, formatPrintf, posixRegex, missingOperand } from "./bash-tools.js?v=bp12";
import { BashTrace } from "./bash-trace.js?v=bp12";
import { TraceFull } from "./trace.js?v=bp12";

class Flow extends Error { constructor(kind, value) { super(kind); this.kind = kind; this.value = value; } }
class BashError extends Error { constructor(message, code = 1) { super(message); this.code = code; } }

export class InStream {
  constructor(text = "") { this.text = text; this.pos = 0; }
  line() { if (this.pos >= this.text.length) return null; const nl = this.text.indexOf("\n", this.pos); const end = nl < 0 ? this.text.length : nl + 1; const out = this.text.slice(this.pos, end); this.pos = end; return out; }
  rest() { const out = this.text.slice(this.pos); this.pos = this.text.length; return out; }
}
const sink = () => { const parts = []; return { write: (t) => { parts.push(t); }, get text() { return parts.join(""); } }; };

/* ---------- glob patterns: text where a backslash marks a quoted character ---------- */
const CLASSES = { alpha: "A-Za-z", digit: "0-9", alnum: "A-Za-z0-9", upper: "A-Z", lower: "a-z", space: "\\s", punct: "!-\\/:-@\\[-`{-~", xdigit: "0-9A-Fa-f", blank: " \\t", cntrl: "\\x00-\\x1f", print: "\\x20-\\x7e", graph: "\\x21-\\x7e" };
export const globSource = (pattern, path = false, lazy = false) => {
  let out = ""; const any = path ? "[^/]" : "[\\s\\S]";
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i];
    if (c === "\\") { i += 1; out += escapeRegex(pattern[i] ?? "\\"); } else if (c === "*") out += `${any}*${lazy ? "?" : ""}`; else if (c === "?") out += any;
    else if (c === "[") {
      let end = pattern.indexOf("]", i + (/[!^]/.test(pattern[i + 1]) ? 3 : 2)); while (end > 0 && pattern.slice(i, end).match(/\[:\w+$|\[:\w+:$/)) end = pattern.indexOf("]", end + 1);
      if (end < 0) { out += "\\["; continue; }
      const body = pattern.slice(i + 1, end).replace(/^!/, "^").replace(/\[:(\w+):\]/g, (_, n) => `\u0000${n}\u0000`).replace(/[\\[\]]/g, "\\$&").replace(/\u0000(\w+)\u0000/g, (_, n) => CLASSES[n] || ""); out += `[${body}]`; i = end;
    } else out += escapeRegex(c);
  }
  return out;
};
const globTest = (pattern, text) => new RegExp(`^(?:${globSource(pattern)})$`).test(text);
const hasGlob = (pattern) => /(^|[^\\])(\\\\)*[*?[]/.test(pattern);
const protect = (text) => text.replace(/[\\*?[\]]/g, "\\$&");

/* ---------- the shell ---------- */
export class Shell {
  constructor({ vfs, output, budget, args = [], env = {}, name = "main.sh" }) {
    this.vfs = vfs; this.output = output; this.budget = budget; this.args = args; this.name = name;
    this.vars = new Map(); this.locals = []; this.funcs = new Map(); this.opts = { e: false, u: false, pipefail: false, x: false }; this.status = 0; this.line = 1; this.quiet = 0; this.depth = 0; this.traps = {}; this.shopt = new Set();
    this.trace = null; this.calls = []; this.level = 0; // for the step-through view: the functions running now, and how many subshells deep
    for (const [k, v] of Object.entries({ HOME: "/home/analyst", USER: "analyst", PATH: "/usr/local/bin:/usr/bin:/bin", PWD: vfs.cwd, SHELL: "/bin/bash", IFS: " \t\n", HOSTNAME: "sandbox", ...env })) this.vars.set(k, { v, exported: k !== "IFS" });
  }
  fork() {
    const sub = Object.create(Shell.prototype); Object.assign(sub, this, { opts: { ...this.opts }, args: [...this.args], funcs: new Map(this.funcs), locals: [], traps: {}, cwd: this.vfs.cwd, calls: [...this.calls], level: this.level + 1 });
    sub.vars = new Map([...this.vars].map(([k, x]) => [k, { ...x, v: x.v instanceof Map ? new Map(x.v) : x.v }])); return sub;
  }
  ref(name) { for (let n = 0; n < 8; n += 1) { const to = this.vars.get(name)?.ref; if (!to || to === name) return name; name = to; } return name; }
  error(io, message, code = 1) { this.trace?.failed(message); const at = placeOf(this.line, this.name); io.err.write(`${at.file}: line ${at.line}: ${message}\n`); this.status = code; return code; }

  /* variables: v is a string, or a Map for arrays */
  get(name, index) {
    if (/^\d+$/.test(name)) return name === "0" ? this.name : this.args[Number(name) - 1];
    switch (name) { case "?": return String(this.status); case "#": return String(this.args.length); case "$": return "4242"; case "!": return ""; case "-": return "hB"; case "@": case "*": return this.args.join(" "); case "RANDOM": return String(Math.floor(Math.random() * 32768)); case "LINENO": return String(this.line); case "SECONDS": return "0"; case "EPOCHSECONDS": return String(Math.floor(Date.now() / 1000)); default: }
    const x = this.vars.get(this.ref(name)); if (!x) return undefined;
    if (x.v instanceof Map) return x.v.get(index ?? "0"); return index === undefined || index === "0" ? x.v : undefined;
  }
  values(name) { if (name === "@" || name === "*") return [...this.args]; const x = this.vars.get(this.ref(name)); if (!x || x.v === undefined) return []; return x.v instanceof Map ? this.entries(x).map(([, v]) => v) : [x.v]; }
  entries(x) { return x.assoc ? [...x.v] : [...x.v].sort((a, b) => a[0] - b[0]); }
  set(name, value, index, append = false) {
    name = this.ref(name);
    const x = this.vars.get(name) || { v: undefined }; if (x.readonly) throw new BashError(`${name}: readonly variable`);
    let next = value; if (x.integer) next = String(this.arith(value));
    if (index !== undefined || x.v instanceof Map) {
      if (!(x.v instanceof Map)) x.v = new Map(x.v === undefined ? [] : [["0", x.v]]);
      const k = index ?? "0"; x.v.set(k, append ? (x.v.get(k) ?? "") + next : next);
    } else x.v = append ? (x.integer ? String(Number(x.v || 0) + Number(next)) : (x.v ?? "") + next) : next;
    this.vars.set(name, x);
  }
  indexOf(name, parts, io) { name = this.ref(name); const text = this.string(parts, io); return this.vars.get(name)?.assoc ? text : (() => { let n = this.arith(text); if (n < 0) { const keys = [...(this.vars.get(name)?.v?.keys?.() || [])].map(Number); n += Math.max(-1, ...keys) + 1; } return String(n); })(); }
  assign(a, io) {
    if (this.vars.get(a.name)?.ref) a = { ...a, name: this.ref(a.name) };
    if (a.items) {
      const x = this.vars.get(a.name) || {}; if (x.readonly) throw new BashError(`${a.name}: readonly variable`); const map = a.append && x.v instanceof Map ? x.v : new Map(a.append && x.v !== undefined ? [["0", x.v]] : []); let next = x.assoc ? 0 : Math.max(-1, ...[...map.keys()].map(Number)) + 1;
      for (const item of a.items) { if (item.key) { const k = x.assoc ? this.string(item.key, io) : String(this.arith(this.string(item.key, io))); map.set(k, this.string(item.word, io)); next = Number(k) + 1; } else for (const f of this.fields(item.word, io)) { map.set(String(next), f); next += 1; } }
      this.vars.set(a.name, { ...x, v: map }); return;
    }
    const value = this.string(a.word, io); this.set(a.name, value, a.index ? this.indexOf(a.name, a.index, io) : undefined, a.append);
  }

  /* ---------- expansion ---------- */
  capture(body, io) { const out = sink(); const sub = this.fork(); sub.subst = true; this.status = sub.runList(body, { ...io, out }, true); this.substStatus = this.status; return out.text.replace(/\n+$/, ""); }
  param(p, io) { // value of ${...}: a string, undefined, or { list }
    if (p.length) return p.index && ["@", "*"].includes(plain(p.index)) ? String(this.values(p.name).length) : "@*".includes(p.name) ? String(this.args.length) : String([...(this.lookup(p, io) ?? "")].length);
    const all = p.index ? ["@", "*"].includes(plain(p.index)) && plain(p.index) : "@*".includes(p.name) && p.name;
    if (p.indirect) { if (all) { const x = this.vars.get(this.ref(p.name)); return { list: x?.v instanceof Map ? this.entries(x).map(([k]) => k) : [], star: all === "*" }; } const target = this.get(p.name); return target === undefined ? undefined : this.get(target); }
    if (all) {
      let list = this.values(p.name);
      if (p.op === ":") { const from = this.arith(this.string(p.arg, io)); const count = p.arg2 ? this.arith(this.string(p.arg2, io)) : undefined; const base = "@*".includes(p.name) ? [this.name, ...list] : list; const start = from < 0 ? base.length + from : from; list = base.slice(start, count === undefined ? undefined : start + count); } else if (p.op && /^:?[-+=?]/.test(p.op)) { if (p.op.at(-1) === "-" ? !list.length : list.length) { if (p.op.at(-1) === "=") return { list }; const only = p.arg.length === 1 && p.arg[0].q && p.arg[0].t !== "lit" ? this.partValue(p.arg[0], io) : null; return only?.list ? { ...only, quoted: true } : this.string(p.arg, io); } } else if (p.op) list = list.map((v) => this.transform(v, p, io));
      return { list, star: all === "*" };
    }
    const value = this.lookup(p, io, /^:?[-+=?]/.test(p.op || "")); if (!p.op) return value;
    const test = /^(:?)([-=?+])$/.exec(p.op);
    if (test) {
      const missing = value === undefined || (test[1] && value === "");
      if (test[2] === "+") return missing ? "" : this.string(p.arg, io); if (!missing) return value; if (test[2] === "-") return this.string(p.arg, io);
      if (test[2] === "=") { const v = this.string(p.arg, io); this.set(p.name, v, p.index ? this.indexOf(p.name, p.index, io) : undefined); return v; }
      this.error(io, `${p.name}: ${this.string(p.arg, io) || "parameter null or not set"}`); throw new Flow("exit", 1);
    }
    return this.transform(value ?? "", p, io);
  }
  lookup(p, io, optional = false) {
    const value = this.get(p.name, p.index ? this.indexOf(p.name, p.index, io) : undefined);
    if (value === undefined && this.opts.u && !optional) { this.error(io, `${p.name}${p.index ? `[${this.string(p.index, io)}]` : ""}: unbound variable`); throw new Flow("exit", 1); }
    return value;
  }
  transform(value, p, io) {
    const pat = () => this.pattern(p.arg || [], io);
    switch (p.op) {
      case "#": case "##": { const re = new RegExp(`^(?:${globSource(pat(), false, p.op === "#")})`); if (p.op === "##") return value.replace(re, ""); for (let i = 0; i <= value.length; i += 1) if (globTest(pat(), value.slice(0, i))) return value.slice(i); return value; }
      case "%": case "%%": { const want = pat(); if (p.op === "%") { for (let i = value.length; i >= 0; i -= 1) if (globTest(want, value.slice(i))) return value.slice(0, i); } else for (let i = 0; i <= value.length; i += 1) if (globTest(want, value.slice(i))) return value.slice(0, i); return value; }
      case "/": case "//": case "/#": case "/%": { const body = globSource(pat()); if (!body) { const add = p.arg2 ? this.string(p.arg2, io) : ""; return p.op === "/#" ? add + value : p.op === "/%" ? value + add : value; } const re = new RegExp(p.op === "/#" ? `^(?:${body})` : p.op === "/%" ? `(?:${body})$` : body, p.op === "//" ? "g" : ""); const by = p.arg2 ? this.string(p.arg2, io) : ""; return value.replace(re, () => by); }
      case "^^": return value.toUpperCase(); case "^": return value.slice(0, 1).toUpperCase() + value.slice(1); case ",,": return value.toLowerCase(); case ",": return value.slice(0, 1).toLowerCase() + value.slice(1);
      case "@Q": return shellQuote(value, true); case "@U": return value.toUpperCase(); case "@L": return value.toLowerCase();
      case ":": { const from = this.arith(this.string(p.arg, io)); const start = from < 0 ? Math.max(0, value.length + from) : from; if (!p.arg2) return value.slice(start); const n = this.arith(this.string(p.arg2, io)); return n < 0 ? value.slice(start, value.length + n) : value.slice(start, start + n); }
      default: return value;
    }
  }
  partValue(p, io) {
    if (p.t === "bad") throw Object.assign(new BashError(badSays(p)), { discard: true });
    if (p.t === "var") return this.param(p, io);
    if (p.t === "cmd") return this.capture(p.body, io);
    if (p.t === "arith") { try { return String(this.arith(this.string(p.expr.parts, io))); } catch (e) { if (e instanceof BashError) e.discard = true; throw e; } }
    if (p.t === "proc") { const path = `/dev/fd/${(this.procs = (this.procs || 62) + 1)}`; const out = sink(); this.fork().runList(p.body, { ...io, out }, true); this.vfs.write(path, out.text); return path; }
    return p.v;
  }
  string(parts, io) { // no splitting or globbing: assignments, case words, heredocs
    const ifs = this.get("IFS"); const tilde = parts[0]?.t === "lit" && !parts[0].q && /^~(?=\/|$)/.test(parts[0].v) ? this.get("HOME") : null;
    return parts.map((p, i) => { const v = this.partValue(p, io); if (tilde && !i) return v.replace("~", tilde); return v?.list ? v.list.join(v.star && ifs !== undefined ? ifs.slice(0, 1) : " ") : v ?? ""; }).join("");
  }
  pattern(parts, io) { return parts.map((p) => { const v = p.t === "lit" ? p.v : this.string([p], io); return p.q ? protect(v) : p.t === "lit" ? v : v; }).join(""); }
  braces(parts) { // {a,b} and {1..5} in unquoted text
    const units = parts.flatMap((p) => (p.t === "lit" && !p.q ? [...p.v] : [p])); const expand = (list) => {
      for (let open = list.indexOf("{"); open >= 0; open = list.indexOf("{", open + 1)) {
        let depth = 0; let close = -1; const commas = [];
        for (let i = open; i < list.length; i += 1) { if (list[i] === "{") depth += 1; else if (list[i] === "}") { depth -= 1; if (!depth) { close = i; break; } } else if (list[i] === "," && depth === 1) commas.push(i); }
        if (close < 0) continue; const inner = list.slice(open + 1, close); let options = null;
        if (commas.length) { options = []; let from = open + 1; for (const at of [...commas, close]) { options.push(...expand(list.slice(from, at))); from = at + 1; } } else if (inner.every((u) => typeof u === "string")) {
          const m = /^(-?\d+|[A-Za-z])\.\.(-?\d+|[A-Za-z])(?:\.\.(-?\d+))?$/.exec(inner.join(""));
          if (m) { const num = /\d/.test(m[1]); const a = num ? Number(m[1]) : m[1].charCodeAt(0); const b = num ? Number(m[2]) : m[2].charCodeAt(0); const step = Math.abs(Number(m[3] || 1)) || 1; const width = num && /^-?0\d/.test(m[1]) ? m[1].length : 0; options = []; for (let n = a; a <= b ? n <= b : n >= b; n += a <= b ? step : -step) options.push([...(num ? String(n).padStart(width, "0") : String.fromCharCode(n))]); }
        }
        if (!options) continue; const tails = expand(list.slice(close + 1)); return options.flatMap((o) => tails.map((t) => [...list.slice(0, open), ...o, ...t]));
      }
      return [list];
    };
    if (!units.includes("{")) return [parts];
    return expand(units).map((list) => { const out = []; for (const u of list) if (typeof u !== "string") out.push(u); else if (out.at(-1)?.t === "lit" && !out.at(-1).q) out[out.length - 1] = { t: "lit", v: out.at(-1).v + u }; else out.push({ t: "lit", v: u }); return out; });
  }
  fields(word, io) { return this.braces(word).flatMap((w) => this.split(w, io)); }
  split(parts, io) {
    const out = []; let cur = null; const ifs = this.get("IFS") ?? " \t\n"; const add = (text, quoted) => { cur ??= { text: "", glob: "" }; cur.text += text; cur.glob += quoted ? protect(text) : text; }; const end = () => { if (cur) out.push(cur); cur = null; };
    parts.forEach((p, i) => {
      let v = this.partValue(p, io); if (!i && p.t === "lit" && !p.q && /^~(?=\/|$)/.test(v)) v = v.replace("~", this.get("HOME"));
      if (v?.list) { const q = p.q || v.quoted; if (q && v.star) { add(v.list.join(ifs.slice(0, 1)), true); return; } v.list.forEach((item, k) => { if (k) end(); if (q) add(item, true); else this.splitText(item, ifs, add, end); }); return; }
      if (p.t === "lit" || p.q) { if (v !== undefined || p.q) add(v ?? "", p.q); return; }
      if (p.t === "proc") { add(v, true); return; } if (v !== undefined) this.splitText(v, ifs, add, end);
    });
    end();
    return out.flatMap((f) => { if (!hasGlob(f.glob)) return [f.text]; const hits = this.glob(f.glob); return hits.length ? hits : this.shopt.has("nullglob") ? [] : [f.text]; });
  }
  splitText(text, ifs, add, end) {
    if (!ifs) { if (text) add(text, false); return; } const white = [...ifs].filter((c) => /\s/.test(c)).join(""); let i = 0; const isW = (c) => c !== undefined && white.includes(c); const isI = (c) => c !== undefined && ifs.includes(c);
    if (isW(text[0])) { end(); while (isW(text[i])) i += 1; }
    while (i < text.length) { let j = i; while (j < text.length && !isI(text[j])) j += 1; add(text.slice(i, j), false); i = j; if (i >= text.length) break; while (isW(text[i])) i += 1; if (i < text.length && isI(text[i])) { i += 1; while (isW(text[i])) i += 1; } end(); }
  }
  glob(pattern) {
    const abs = pattern.startsWith("/"); let found = [abs ? "/" : ""];
    for (const seg of pattern.split("/").filter(Boolean)) {
      const re = new RegExp(`^${globSource(seg, true)}$`);
      found = found.flatMap((base) => { if (!hasGlob(seg)) { const p = base + seg.replace(/\\(.)/g, "$1"); return this.vfs.exists(p) ? [p] : []; } return this.vfs.isDir(base || ".") ? this.vfs.list(base || ".").filter((n) => re.test(n) && (n[0] !== "." || seg[0] === ".")).map((n) => base + n) : []; }).map((p) => `${p}/`);
    }
    return found.map((p) => p.replace(/\/$/, "")).filter((p) => p && this.vfs.exists(p)).sort();
  }

  /* ---------- arithmetic ---------- */
  arith(text) {
    const src = String(text); const found = [...src.matchAll(/\d+#\w+|0[xX][0-9a-fA-F]+|\d+|[A-Za-z_]\w*|\*\*|<<=|>>=|[-+*/%&|^]=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||[-+*/%()<>!~&|^?:,=[\]]|\S/g)]; const tokens = found.map((m) => m[0]); let i = 0;
    const fail = () => { throw new BashError(`${src.trim()}: syntax error: operand expected (error token is "${tokens.slice(i).join("") || src.trim()}")`); }; const num = (v, depth = 0) => { const t = String(v ?? "").trim(); if (t === "") return 0; if (/^-?\d+$/.test(t) && !/^-?0\d/.test(t)) return Number(t); if (depth > 8) return 0; return this.arith(t); };
    const ref = () => { const name = tokens[i++]; let index; if (tokens[i] === "[") { i += 1; const start = i; let depth = 1; while (depth && i < tokens.length) { if (tokens[i] === "[") depth += 1; if (tokens[i] === "]") depth -= 1; i += 1; } const inner = tokens.slice(start, i - 1).join(""); index = this.vars.get(name)?.assoc ? src.slice(found[start - 1].index + 1, found[i - 1].index) : String(this.arith(inner)); } return { get: () => { const v = this.get(name, index); if (v === undefined && this.opts.u) throw new BashError(`${name}: unbound variable`); return num(v); }, set: (v) => { this.set(name, String(v), index); return v; } }; };
    const prim = () => {
      const t = tokens[i]; if (t === undefined) return fail(); if (t === "(") { i += 1; const v = comma(); if (tokens[i++] !== ")") fail(); return v; }
      if (t === "++" || t === "--") { i += 1; const r = ref(); return r.set(r.get() + (t === "++" ? 1 : -1)); } if (t === "-" || t === "+" || t === "!" || t === "~") { i += 1; const v = power(); return t === "-" ? -v : t === "!" ? Number(!v) : t === "~" ? ~v : v; }
      const based = /^(\d+)#(\w+)$/.exec(t); if (based) { i += 1; return parseInt(based[2], Number(based[1])); } if (/^0[xX]/.test(t)) { i += 1; return Number(t); } if (/^0\d/.test(t)) { i += 1; if (/[89]/.test(t)) throw new BashError(`${t}: value too great for base (error token is "${t}")`); return parseInt(t, 8); } if (/^\d/.test(t)) { i += 1; return Number(t); }
      if (/^[A-Za-z_]/.test(t)) { const r = ref(); const op = tokens[i]; if (op === "++" || op === "--") { i += 1; const v = r.get(); r.set(v + (op === "++" ? 1 : -1)); return v; } if (op === "=") { i += 1; return r.set(ternary()); } if (/^(?:[-+*/%&|^]|<<|>>)=$/.test(op || "")) { i += 1; const rhs = ternary(); return r.set(apply(op.slice(0, -1), r.get(), rhs)); } return r.get(); }
      return fail();
    };
    const power = () => { const base = prim(); if (tokens[i] !== "**") return base; i += 1; return base ** power(); };
    const apply = (op, a, b) => { switch (op) { case "*": return a * b; case "/": case "%": if (!b) throw new BashError(`${src.trim()}: division by 0 (error token is "${tokens.at(-1)}")`); return op === "/" ? Math.trunc(a / b) : a % b; case "+": return a + b; case "-": return a - b; case "<<": return Number(BigInt(a) << BigInt(b)); case ">>": return Number(BigInt(a) >> BigInt(b)); case "<": return Number(a < b); case ">": return Number(a > b); case "<=": return Number(a <= b); case ">=": return Number(a >= b); case "==": return Number(a === b); case "!=": return Number(a !== b); case "&": return Number(BigInt(a) & BigInt(b)); case "^": return Number(BigInt(a) ^ BigInt(b)); case "|": return Number(BigInt(a) | BigInt(b)); default: return 0; } };
    const levels = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]]; const level = (n) => { if (n === levels.length) return power(); let a = level(n + 1); while (levels[n].includes(tokens[i])) { const op = tokens[i++]; const b = level(n + 1); a = op === "||" ? Number(Boolean(a || b)) : op === "&&" ? Number(Boolean(a && b)) : apply(op, a, b); } return a; };
    const ternary = () => { const test = level(0); if (tokens[i] !== "?") return test; i += 1; const a = ternary(); if (tokens[i++] !== ":") fail(); const b = ternary(); return test ? a : b; }; const comma = () => { let v = ternary(); while (tokens[i] === ",") { i += 1; v = ternary(); } return v; };
    if (!tokens.length) return 0; const value = comma(); if (i < tokens.length) fail(); return value + 0;
  }

  /* ---------- tests ---------- */
  fileTest(op, path) {
    const node = this.vfs.get(path); switch (op) { case "-e": case "-a": return Boolean(node); case "-f": return Boolean(node && !node.dir); case "-d": return Boolean(node?.dir); case "-s": return Boolean(node && (node.dir || node.text.length)); case "-r": case "-O": return Boolean(node && (node.owner === "analyst" || node.mode & 4)); case "-w": return Boolean(node && (node.owner === "analyst" ? node.mode & 0o200 : node.mode & 2)); case "-x": return Boolean(node && node.mode & 0o111); case "-u": return Boolean(node && node.mode & 0o4000); case "-g": return Boolean(node && node.mode & 0o2000); case "-k": return Boolean(node && node.mode & 0o1000); default: return false; }
  }
  unary(op, v) { return op === "-z" ? v === "" : op === "-n" ? v !== "" : op === "-v" ? (() => { const m = /^(\w+)\[(.*)\]$/.exec(v); return this.get(m ? m[1] : v, m ? m[2] : undefined) !== undefined; })() : op === "-t" ? false : this.fileTest(op, v); }
  numeric(op, a, b, strict) { const n = (v) => { if (strict && !/^\s*[-+]?\d+\s*$/.test(v)) throw new BashError(`[: ${v}: integer expression expected`, 2); return strict ? Number(v) : this.arith(v); }; const [x, y] = [n(a), n(b)]; return { "-eq": x === y, "-ne": x !== y, "-lt": x < y, "-le": x <= y, "-gt": x > y, "-ge": x >= y }[op]; }
  cond(node, io) {
    switch (node.op) {
      case "&&": return this.cond(node.left, io) && this.cond(node.right, io); case "||": return this.cond(node.left, io) || this.cond(node.right, io); case "!": return !this.cond(node.value, io);
      case "==": case "=": case "!=": return globTest(this.pattern(node.right, io), this.string(node.left, io)) === (node.op !== "!=");
      case "=~": { const source = node.right.map((p) => (p.q ? escapeRegex(this.string([p], io)) : this.string([p], io))).join(""); const m = posixRegex(source, { ere: true }).exec(this.string(node.left, io)); this.vars.set("BASH_REMATCH", { v: new Map((m ? [...m] : []).map((g, i) => [String(i), g ?? ""])) }); return Boolean(m); }
      case "<": return this.string(node.left, io) < this.string(node.right, io); case ">": return this.string(node.left, io) > this.string(node.right, io);
      default: return node.left ? this.numeric(node.op, this.string(node.left, io), this.string(node.right, io)) : this.unary(node.op, this.string(node.value, io));
    }
  }
  test(args) { // the [ builtin
    const a = [...args]; let i = 0; const or = () => { let v = and(); while (a[i] === "-o") { i += 1; const r = and(); v = v || r; } return v; }; const and = () => { let v = not(); while (a[i] === "-a") { i += 1; const r = not(); v = v && r; } return v; };
    const BIN = ["=", "==", "!=", "<", ">", "-eq", "-ne", "-lt", "-le", "-gt", "-ge"];
    const not = () => { if (a[i] === "!" && i + 1 < a.length) { i += 1; return !not(); } if (a[i] === "(" && a.length - i > 2) { i += 1; const v = or(); i += 1; return v; } if (BIN.includes(a[i + 1]) && a[i + 2] !== undefined) { const [x, op, y] = a.slice(i, i + 3); i += 3; return op === "=" || op === "==" ? x === y : op === "!=" ? x !== y : op === "<" ? x < y : op === ">" ? x > y : this.numeric(op, x, y, true); } if (/^-[a-zA-Z]$/.test(a[i] || "") && a[i + 1] !== undefined) { i += 2; return this.unary(a[i - 2], a[i - 1]); } i += 1; return (a[i - 1] ?? "") !== ""; };
    const v = or(); if (i < a.length) throw new BashError(a.length > 3 ? "[: too many arguments" : a.length === 2 ? `[: ${a[0]}: unary operator expected` : `[: ${a[1] ?? a[0]}: binary operator expected`, 2); return v;
  }

  /* ---------- running ---------- */
  runList(items, io, sub = false) {
    let dropped = 0; // a bad $(( )) abandons the rest of its line, loops and functions included
    try {
      for (const item of items) {
        if (item.line) { if (item.line === dropped) continue; this.line = item.line; }
        this.trace?.step(item, this, this.output.size);
        try { this.runItem(item, io); } catch (e) { if (sub !== "script" || !(e instanceof Flow) || e.kind !== "discard") throw e; this.status = 1; if (this.opts.e) throw new Flow("exit", 1); dropped = item.line; }
      }
      return this.status;
    }
    catch (e) { if (sub && e instanceof Flow && ["exit", "return", "discard"].includes(e.kind)) { this.status = e.value; return e.value; } throw e; } finally { if (sub && this.traps.EXIT) { const t = this.traps.EXIT; this.traps = {}; this.source(t, io); } }
  }
  runItem(item, io) {
    let status; const guard = item.rest.length > 0;
    if (guard) this.quiet += 1; try { status = this.pipeline(item.first, io); } finally { if (guard) this.quiet -= 1; }
    item.rest.forEach(({ op, pipe }, i) => { if ((op === "&&") !== (status === 0)) { this.trace?.skipped(item, op, status); return; } const last = i === item.rest.length - 1; if (!last) this.quiet += 1; try { status = this.pipeline(pipe, io); } finally { if (!last) this.quiet -= 1; } });
    this.status = status; this.trace?.ended(item, status); return status;
  }
  pipeline(pipe, io) {
    if (pipe.negate) this.quiet += 1; let status; const each = [];
    try {
      if (pipe.cmds.length === 1) status = this.command(pipe.cmds[0], io);
      else {
        let input = io.in; let fail = 0;
        pipe.cmds.forEach((cmd, i) => { const last = i === pipe.cmds.length - 1; const out = last ? io.out : sink(); const shell = this.fork(); shell.quiet = this.quiet + 1; status = shell.runList([{ first: { cmds: [cmd] }, rest: [], line: cmd.line }], { ...io, in: input, out }, true); each.push(status); if (status) fail = status; if (!last) input = new InStream(out.text); });
        if (this.opts.pipefail) status = fail;
      }
    } finally { if (pipe.negate) this.quiet -= 1; }
    this.vars.set("PIPESTATUS", { v: new Map((each.length ? each : [status]).map((s, i) => [String(i), String(s)])) });
    if (pipe.negate) status = status ? 0 : 1; this.status = status;
    if (status && this.opts.e && !this.quiet && !pipe.negate && !["if", "while", "for", "forc", "case", "group"].includes(pipe.cmds[0].t)) { this.trace?.stopped(pipe.cmds[0], status); throw new Flow("exit", status); } return status;
  }
  redirect(redirs, io) {
    const next = { ...io };
    for (const r of redirs) {
      if (r.op === "<<" || r.op === "<<-") { next.in = new InStream(this.string(r.body, io)); continue; } if (r.op === "<<<") { next.in = new InStream(`${this.string(r.target, io)}\n`); continue; }
      const target = this.string(r.target, io);
      if (r.op === ">&" || (r.op === "<&" && /^\d|-$/.test(target))) { if (/^\d$/.test(target)) { const src = target === "1" ? next.out : target === "2" ? next.err : null; if (r.fd === 2 && src) next.err = src; else if (src) next.out = src; continue; } if (target === "-") { if (r.fd === 2) next.err = sink(); else next.out = sink(); continue; } next.out = this.fileSink(target, false); next.err = next.out; continue; }
      if (r.op === "<") { if (r.fd !== 0) continue; if (target === "/dev/null") { next.in = new InStream(""); continue; } const text = this.vfs.read(target); if (text === null) throw new BashError(`${target}: ${this.vfs.isDir(target) ? "Is a directory" : "No such file or directory"}`); next.in = new InStream(text); continue; }
      const file = this.fileSink(target, r.op === ">>", next); if (r.fd === "&") { next.out = file; next.err = file; } else if (r.fd === 2) next.err = file; else next.out = file;
    }
    return next;
  }
  fileSink(path, append, io) {
    if (path === "/dev/null") return { write() {} }; if (path === "/dev/stderr") return io.err; if (path === "/dev/stdout") return io.out;
    if (this.vfs.isDir(path)) throw new BashError(`${path}: Is a directory`); const node = this.vfs.get(path); if (node && node.owner !== "analyst" && !(node.mode & 2)) throw new BashError(`${path}: Permission denied`);
    if (!append || !node) this.vfs.write(path, ""); return { write: (t) => this.vfs.write(path, this.vfs.read(path) + t) };
  }
  command(cmd, io) {
    this.budget.tick(); if (cmd.line) this.line = cmd.line;
    try { if (cmd.t === "simple") return this.simple(cmd, io); return this.compound(cmd, cmd.redirs?.length ? this.redirect(cmd.redirs, io) : io); }
    catch (e) { if (e instanceof BashError) { const status = this.error(io, e.message, e.code); if (e.discard) throw new Flow("discard", 1); return status; } if (outOfStack(e)) throw new LimitError("Stopped: the script recursed too deeply."); if (isBug(e)) return this.error(io, "this command was given something it cannot use"); throw e; }
  }
  quietly(fn) { this.quiet += 1; try { return fn(); } finally { this.quiet -= 1; } }
  loop(body, io) { // false: stop looping
    try { this.runList(body, io); } catch (e) { if (!(e instanceof Flow) || !["break", "continue"].includes(e.kind)) throw e; if (e.value > 1) throw new Flow(e.kind, e.value - 1); this.status = 0; return e.kind === "continue"; } return true;
  }
  compound(cmd, io) {
    switch (cmd.t) {
      case "if": { this.quietly(() => this.runList(cmd.test, io)); this.trace?.condition(cmd, this.status === 0); if (this.status === 0) return this.runList(cmd.body, io); this.status = 0; return cmd.orelse ? this.runList(cmd.orelse, io) : 0; }
      case "while": { let status = 0; for (;;) { this.budget.tick(); this.quietly(() => this.runList(cmd.test, io)); this.trace?.condition(cmd, this.status === 0); if ((this.status === 0) === cmd.until) break; const go = this.loop(cmd.body, io); status = this.status; if (!go) break; this.trace?.step(cmd, this, this.output.size); } this.status = status; return status; }
      case "for": { let status = 0; for (const v of cmd.words ? cmd.words.flatMap((w) => this.fields(w, io)) : [...this.args]) { this.budget.tick(); this.set(cmd.name, v); const go = this.loop(cmd.body, io); status = this.status; if (!go) break; this.trace?.step(cmd, this, this.output.size); } this.status = status; return status; }
      case "forc": { const run = (t) => (t.trim() ? this.arith(this.string(new BashParser(t.replaceAll('"', '\\"')).quotedBody(), io)) : 1); const test = () => { const met = Boolean(run(cmd.parts[1])); this.trace?.condition(cmd, met); return met; }; run(cmd.parts[0]); while (test()) { this.budget.tick(); if (!this.loop(cmd.body, io)) break; run(cmd.parts[2]); this.trace?.step(cmd, this, this.output.size); } return (this.status = 0); }
      case "case": { const word = this.string(cmd.word, io); this.status = 0; let fall = false; for (const c of cmd.clauses) { if (!fall && !c.patterns.some((p) => globTest(this.pattern(p, io), word))) continue; this.runList(c.body, io); if (c.end === ";;") break; fall = c.end === ";&"; } return this.status; }
      case "group": return this.runList(cmd.body, io);
      case "subshell": { const { cwd } = this.vfs; const sub = this.fork(); this.status = sub.runList(cmd.body, io, true); this.vfs.cwd = cwd; return this.status; }
      case "cond": return (this.status = this.cond(cmd.test, io) ? 0 : 1);
      case "arith": return (this.status = this.arith(this.string(cmd.expr.parts, io)) ? 0 : 1);
      case "func": this.funcs.set(cmd.name, cmd.body); return (this.status = 0);
      default: return 0;
    }
  }
  simple(cmd, io) {
    this.substStatus = 0; const words = cmd.words.flatMap((w) => (w[0].t === "assign" ? [w[0]] : this.fields(w, io)));
    if (!words.length) { for (const a of cmd.assigns) this.assign(a, io); if (cmd.redirs.length) this.redirect(cmd.redirs, io); return (this.status = this.substStatus); }
    const saved = []; const own = this.redirect(cmd.redirs, io);
    for (const a of cmd.assigns) { saved.push([a.name, this.vars.has(a.name) ? { ...this.vars.get(a.name) } : null]); this.assign(a, io); this.vars.get(a.name).exported = true; }
    if (this.opts.x) io.err.write(`+ ${words.map((w) => (typeof w === "string" ? shellQuote(w) : w.assign.name)).join(" ")}\n`);
    try { this.status = this.exec(words[0], words.slice(1), own, cmd); } finally { for (const [name, old] of saved) if (old) this.vars.set(name, old); else this.vars.delete(name); } return this.status;
  }
  exec(name, args, io) {
    this.budget.tick();
    if (this.funcs.has(name)) return this.callFunction(name, args, io);
    if (Object.hasOwn(BUILTINS, name)) return BUILTINS[name](this, args, io) ?? 0;
    const words = args.map((a) => (typeof a === "string" ? a : `${a.assign.name}=${this.string(a.assign.word || [], io)}`)); const base = name.replace(/^\/(?:usr\/)?(?:local\/)?s?bin\//, "");
    if (Object.hasOwn(TOOLS, base)) { const fail = (m, code = 1) => { io.err.write(`${base}: ${m}\n`); return code; }; const short = missingOperand(base, words); return short ? fail(short) : TOOLS[base]({ args: words, io, sh: this, vfs: this.vfs, fail }) ?? 0; }
    const canned = this.vfs.read(`/host/bin/${base}`); if (canned !== null) { io.out.write(canned); return 0; } // fixed output for host commands such as ss or ps
    if (name.includes("/")) { const text = this.vfs.read(name); if (text === null) return this.error(io, `${name}: No such file or directory`, 127); if (!this.fileTest("-x", name)) return this.error(io, `${name}: Permission denied`, 126); return this.script(text, words, io, name); }
    return this.error(io, `${name}: command not found`, 127);
  }
  callFunction(name, args, io) {
    const before = this.args; const frame = new Map(); this.args = args.map(String); this.locals.push(frame); this.calls.push({ name, locals: frame, args: before }); this.depth += 1; if (this.depth > 300) throw new LimitError("Stopped: the script recursed too deeply.");
    const body = this.funcs.get(name); let status;
    try { this.command(body, io); status = this.status; } catch (e) { if (!(e instanceof Flow) || e.kind !== "return") throw e; status = e.value; } finally { this.depth -= 1; this.args = before; this.locals.pop(); this.calls.pop(); for (const [k, old] of frame) if (old) this.vars.set(k, old); else this.vars.delete(k); }
    this.trace?.returned(body, name, status); return status;
  }
  script(text, args, io, name) { const sub = this.fork(); sub.args = args; sub.name = name; sub.opts = { e: false, u: false, pipefail: false }; return sub.runList(new BashParser(text).parse(), io, true); }
  source(text, io) { return this.runList(new BashParser(text, this.line).parse(), io); }
}

export const shellQuote = (s, always = false) => (s === "" ? "''" : !always && /^[\w@%+=:,./-]+$/.test(s) ? s : /[\n\t]/.test(s) ? `$'${s.replace(/[\\']/g, "\\$&").replaceAll("\n", "\\n").replaceAll("\t", "\\t")}'` : `'${s.replaceAll("'", "'\\''")}'`);
const codeArg = (sh, args) => (args[0] === undefined ? sh.status : Number(args[0]) & 255);
const declare = (sh, args, io, forced = {}) => {
  const flags = { ...forced }; let print = false;
  for (const a of args) {
    if (typeof a === "string" && /^[-+][a-zA-Z]+$/.test(a)) { for (const f of a.slice(1)) { if (f === "A") flags.assoc = true; if (f === "a") flags.array = true; if (f === "i") flags.integer = true; if (f === "r") flags.readonly = true; if (f === "x") flags.exported = a[0] === "-"; if (f === "n") flags.nameref = true; if (f === "l") flags.lower = true; if (f === "p") print = true; } continue; }
    const name = typeof a === "string" ? a.split("=")[0] : a.assign.name; if (forced.local && sh.locals.length && !sh.locals.at(-1).has(name)) { const old = sh.vars.get(name); sh.locals.at(-1).set(name, old || null); sh.vars.delete(name); }
    if (print) { const x = sh.vars.get(name); if (!x) return sh.error(io, `declare: ${name}: not found`); io.out.write(x.v instanceof Map ? `declare -${x.assoc ? "A" : "a"} ${name}=(${sh.entries(x).map(([k, v]) => `[${k}]=${JSON.stringify(v)}`).join(" ")})\n` : `declare -- ${name}=${JSON.stringify(x.v)}\n`); continue; }
    if (flags.nameref) { sh.vars.set(name, { v: undefined, ref: typeof a === "string" ? a.slice(name.length + 1) : sh.string(a.assign.word, io) }); continue; }
    const x = sh.vars.get(name) || { v: undefined }; if (flags.assoc) { x.assoc = true; if (!(x.v instanceof Map)) x.v = new Map(); } if (flags.array && !(x.v instanceof Map)) x.v = new Map(); if (flags.integer) x.integer = true; if (flags.exported !== undefined) x.exported = flags.exported; sh.vars.set(name, x);
    if (typeof a !== "string") sh.assign(a.assign, io); else if (a.includes("=")) sh.set(name, a.slice(name.length + 1)); if (flags.readonly) sh.vars.get(name).readonly = true;
  }
  return sh.substStatus && forced.local === undefined ? 0 : 0;
};
const BUILTINS = {
  ":": () => 0, true: () => 0, false: () => 1,
  echo: (sh, args, io) => { const a = args.map(String); let nl = true; let esc = false; while (/^-[neE]+$/.test(a[0] || "")) { const f = a.shift(); if (f.includes("n")) nl = false; if (f.includes("e")) esc = true; if (f.includes("E")) esc = false; } const text = a.join(" "); io.out.write((esc ? ansi(text) : text) + (nl ? "\n" : "")); return 0; },
  printf: (sh, args, io) => { const a = args.map(String); let into = null; if (a[0] === "-v") { into = a[1]; a.splice(0, 2); } if (a[0] === "--") a.shift(); const problems = []; const text = formatPrintf(a[0] ?? "", a.slice(1), problems); if (into) sh.set(into, text); else io.out.write(text); problems.forEach((p) => sh.error(io, `printf: ${p}`)); return problems.length ? 1 : 0; },
  exit: (sh, args) => { throw new Flow("exit", codeArg(sh, args)); }, return: (sh, args) => { throw new Flow("return", codeArg(sh, args)); }, break: (_, [n = 1]) => { throw new Flow("break", Number(n)); }, continue: (_, [n = 1]) => { throw new Flow("continue", Number(n)); },
  cd: (sh, [to = sh.get("HOME")], io) => { if (!sh.vfs.isDir(to)) return sh.error(io, `cd: ${to}: ${sh.vfs.exists(to) ? "Not a directory" : "No such file or directory"}`); sh.vfs.cwd = sh.vfs.abs(to); sh.set("PWD", sh.vfs.cwd); return 0; },
  pwd: (sh, _, io) => { io.out.write(`${sh.vfs.cwd}\n`); },
  export: (sh, args, io) => declare(sh, args, io, { exported: true }), readonly: (sh, args, io) => declare(sh, args, io, { readonly: true }), local: (sh, args, io) => (sh.locals.length ? declare(sh, args, io, { local: true }) : sh.error(io, "local: can only be used in a function")), declare: (sh, args, io) => declare(sh, args, io, sh.locals.length ? { local: true } : {}),
  unset: (sh, args) => { for (const a of args) { if (a === "-v" || a === "-f") continue; const m = /^(\w+)\[(.*)\]$/.exec(a); if (m) { const name = sh.ref(m[1]); const x = sh.vars.get(name); if (x?.v instanceof Map) x.v.delete(x.assoc ? m[2].replace(/^(["'])(.*)\1$/, "$2") : sh.indexOf(name, [{ t: "lit", v: m[2] }], {})); } else { sh.vars.delete(a); sh.funcs.delete(a); } } },
  set: (sh, args) => { for (let i = 0; i < args.length; i += 1) { const a = args[i]; if (a === "--") { sh.args = args.slice(i + 1); break; } if (a === "-o" || a === "+o") { const n = args[(i += 1)]; const on = a === "-o"; if (n === "pipefail") sh.opts.pipefail = on; if (n === "errexit") sh.opts.e = on; if (n === "nounset") sh.opts.u = on; } else if (/^[-+][a-zA-Z]+$/.test(a)) { for (const f of a.slice(1)) { if (f === "o") { const n = args[(i += 1)]; if (n === "pipefail") sh.opts.pipefail = a[0] === "-"; if (n === "errexit") sh.opts.e = a[0] === "-"; if (n === "nounset") sh.opts.u = a[0] === "-"; } else sh.opts[f] = a[0] === "-"; } } else { sh.args = args.slice(i); break; } } },
  shopt: (sh, args) => { const on = args.includes("-s"); for (const a of args) if (a[0] !== "-") { if (on) sh.shopt.add(a); else sh.shopt.delete(a); } },
  shift: (sh, [n = 1]) => { if (Number(n) > sh.args.length) return 1; sh.args = sh.args.slice(Number(n)); return 0; },
  test: (sh, args) => (sh.test(args.map(String)) ? 0 : 1), "[": (sh, args) => { const a = args.map(String); if (a.pop() !== "]") throw new BashError("[: missing `]'", 2); return sh.test(a) ? 0 : 1; },
  eval: (sh, args, io) => { sh.status = 0; return sh.source(args.join(" "), io); }, source: (sh, [file, ...rest], io) => { if (file === undefined) return sh.error(io, "source: filename argument required", 2); const text = sh.vfs.read(file); if (text === null) return sh.error(io, `${file}: No such file or directory`); const before = sh.args; if (rest.length) sh.args = rest; try { return sh.source(text, io); } catch (e) { if (e instanceof Flow && e.kind === "return") return e.value; throw e; } finally { sh.args = before; } },
  let: (sh, args) => { let v = 0; for (const a of args) v = sh.arith(typeof a === "string" ? a : `${a.assign.name}=0`); return v ? 0 : 1; }, trap: (sh, [cmd, ...names]) => { for (const n of names) if (cmd === "-") delete sh.traps[n]; else sh.traps[n === "0" ? "EXIT" : n] = cmd; }, wait: () => 0, umask: () => 0, hash: () => 0, ulimit: () => 0,
  command: (sh, args, io) => { if (args[0] === "-v" || args[0] === "-V") { const n = args[1]; const known = sh.funcs.has(n) || Object.hasOwn(BUILTINS, n); if (known) { io.out.write(`${n}\n`); return 0; } if (Object.hasOwn(TOOLS, n) || sh.vfs.exists(`/host/bin/${n}`)) { io.out.write(`/usr/bin/${n}\n`); return 0; } return 1; } return sh.exec(args[0], args.slice(1), io); },
  type: (sh, args, io) => { const n = args.at(-1); if (n === undefined) return 0; const kind = sh.funcs.has(n) ? "a function" : Object.hasOwn(BUILTINS, n) ? "a shell builtin" : Object.hasOwn(TOOLS, n) ? `/usr/bin/${n}` : ""; if (!kind) return sh.error(io, `type: ${n}: not found`); io.out.write(`${n} is ${kind}\n`); return 0; },
  bash: (sh, args, io) => { const a = args.map(String); while (a[0]?.startsWith("-") && a[0] !== "-c") a.shift(); if (a[0] === "-c") return sh.script(a[1], a.slice(3), io, a[2] || "bash"); if (!a.length) return sh.script(io.in.rest(), [], io, "bash"); const text = sh.vfs.read(a[0]); return text === null ? sh.error(io, `${a[0]}: No such file or directory`, 127) : sh.script(text, a.slice(1), io, a[0]); },
  read: (sh, args, io) => {
    const a = args.map(String); let raw = false; let into = null; let delim = "\n"; let count = 0; while (a[0]?.startsWith("-") && a[0].length > 1) { const f = a.shift(); if (f === "--") break; for (let i = 1; i < f.length; i += 1) { const c = f[i]; if (c === "r") raw = true; else if ("apdntu".includes(c)) { const v = f.slice(i + 1) || a.shift(); if (c === "a") into = v; if (c === "d") delim = v || "\0"; if (c === "n") count = Number(v); if (c === "p") io.err.write(""); break; } } }
    let line; if (count) { line = io.in.text.slice(io.in.pos, io.in.pos + count); io.in.pos += line.length; } else if (delim === "\n") line = io.in.line(); else { const at = io.in.text.indexOf(delim, io.in.pos); if (at < 0) line = io.in.pos < io.in.text.length ? io.in.rest() : null; else { line = io.in.text.slice(io.in.pos, at + 1); io.in.pos = at + 1; } }
    if (line !== null && !raw) while (/(?:^|[^\\])(?:\\\\)*\\\n$/.test(line)) { line = line.slice(0, -2) + (io.in.line() ?? ""); }
    const ended = line !== null && (count ? true : line.endsWith(delim)); let text = line === null ? "" : ended && !count ? line.slice(0, -1) : line; const ifs = sh.get("IFS") ?? " \t\n"; const names = a.length ? a : ["REPLY"];
    if (!raw) text = text.replace(/\\([\s\S])/g, "$1"); const white = [...ifs].filter((c) => " \t\n".includes(c)).join(""); const trim = (t) => { let x = 0; let y = t.length; while (x < y && white.includes(t[x])) x += 1; while (y > x && white.includes(t[y - 1])) y -= 1; return t.slice(x, y); };
    if (into) { const out = []; const at = { cur: null }; sh.splitText(text, ifs, (t) => { at.cur = (at.cur ?? "") + t; }, () => { if (at.cur !== null) out.push(at.cur); at.cur = null; }); if (at.cur !== null) out.push(at.cur); sh.vars.set(into, { v: new Map(out.map((v, i) => [String(i), v])) }); return line === null || !ended ? 1 : 0; }
    if (!a.length) { sh.set("REPLY", text); return line === null || !ended ? 1 : 0; } let rest = trim(text);
    names.forEach((n, i) => { if (i === names.length - 1) { let v = rest; if (v.length && ifs.includes(v.at(-1)) && !white.includes(v.at(-1)) && [...v.slice(0, -1)].every((c) => !ifs.includes(c))) v = v.slice(0, -1); sh.set(n, v); return; } let j = 0; while (j < rest.length && !ifs.includes(rest[j])) j += 1; sh.set(n, rest.slice(0, j)); while (white.includes(rest[j]) && rest[j] !== undefined) j += 1; if (rest[j] !== undefined && ifs.includes(rest[j]) && !white.includes(rest[j])) { j += 1; while (rest[j] !== undefined && white.includes(rest[j])) j += 1; } rest = rest.slice(j); });
    return line === null || !ended ? 1 : 0;
  },
  mapfile: (sh, args, io) => { const strip = args.includes("-t"); const name = args.filter((a) => !a.startsWith("-")).at(-1) || "MAPFILE"; const lines = io.in.rest().match(/[^\n]*\n|[^\n]+$/g) || []; sh.vars.set(name, { v: new Map(lines.map((l, i) => [String(i), strip ? l.replace(/\n$/, "") : l])) }); },
  getopts: (sh, [spec, name, ...rest], io) => {
    if (name === undefined) { io.err.write("getopts: usage: getopts optstring name [arg ...]\n"); return 2; }
    const args = rest.length ? rest : sh.args; const quiet = spec[0] === ":"; let ind = Number(sh.get("OPTIND") ?? 1); if (sh.optAt?.ind !== ind) sh.optAt = { ind, pos: 1 };
    const a = args[ind - 1]; if (!a || !/^-./.test(a) || a === "--") { sh.set("OPTIND", String(a === "--" ? ind + 1 : ind)); sh.set(name, "?"); return 1; }
    const letter = a[sh.optAt.pos]; const at = letter === ":" ? -1 : spec.indexOf(letter, quiet ? 1 : 0); const more = sh.optAt.pos + 1 < a.length;
    const next = (n) => { ind += n; sh.optAt = { ind, pos: 1 }; sh.set("OPTIND", String(ind)); };
    if (at >= 0 && spec[at + 1] === ":") {
      const own = a.slice(sh.optAt.pos + 1);
      if (own) { sh.set("OPTARG", own); next(1); } else if (args[ind] !== undefined) { sh.set("OPTARG", args[ind]); next(2); }
      else { next(1); if (quiet) { sh.set(name, ":"); sh.set("OPTARG", letter); } else { sh.set(name, "?"); sh.vars.delete("OPTARG"); sh.error(io, `option requires an argument -- ${letter}`); } return 0; }
      sh.set(name, letter); return 0;
    }
    if (more) sh.optAt.pos += 1; else next(1);
    if (at < 0) { sh.set(name, "?"); if (quiet) sh.set("OPTARG", letter); else { sh.vars.delete("OPTARG"); sh.error(io, `illegal option -- ${letter}`); } return 0; }
    sh.set(name, letter); sh.vars.delete("OPTARG"); return 0;
  }
};
BUILTINS["."] = BUILTINS.source; BUILTINS.typeset = BUILTINS.declare; BUILTINS.readarray = BUILTINS.mapfile; BUILTINS.sh = BUILTINS.bash; BUILTINS.exec = (sh, args, io) => { if (args.length) throw new Flow("exit", sh.exec(args[0], args.slice(1), io)); };
BUILTINS.sudo = (sh, args, io) => sh.exec(args[0], args.slice(1), io); BUILTINS.nohup = BUILTINS.sudo; BUILTINS.time = BUILTINS.sudo; BUILTINS.timeout = (sh, args, io) => sh.exec(args[1], args.slice(2), io); BUILTINS.builtin = BUILTINS.sudo;

export function runBash({ code, files = {}, args = [], stdin = "", env = {}, tail = "", steps, trace = false }) {
  const output = new Output(); const vfs = files instanceof VFS ? files : new VFS(files); const sh = new Shell({ vfs, output, budget: new Budget(steps ?? 1_500_000), args, env });
  const io = { in: new InStream(stdin), out: { write: (t) => output.write(t) }, err: { write: (t) => output.write(t, "err") } }; let error = null; let exit = 0;
  const run = (ast) => { try { return sh.runList(ast, io, "script"); } catch (e) { if (e instanceof Flow) return sh.status; throw e; } };
  try { const ast = new BashParser(code).parse(); if (trace) sh.trace = new BashTrace(ast, sh, env); exit = run(ast); if (tail) { sh.trace?.testsStart(sh.vars.keys()); exit = run(new BashParser(tail, TEST_LINE).parse()); } }
  catch (e) { exit = 2; if (e instanceof TraceFull) exit = 0; else if (e instanceof BashSyntax) { error = { line: e.from ?? e.line, message: e.message }; output.write(`main.sh: line ${e.line}: ${e.message}\n`, "err"); } else if (e instanceof LimitError) { error = { ...placeOf(sh.line, "main.sh"), message: e.message, limit: true }; try { output.write(`${e.message}\n`, "err"); } catch { /* output is full */ } } else throw e; }
  if (!error && exit && output.stderr) { const m = output.stderr.match(/^main\.sh: line (\d+): (.*)$/m); if (m) error = { line: Number(m[1]), message: m[2] }; }
  return { stdout: output.stdout, stderr: output.stderr, log: output.log, exit, error, vfs, trace: sh.trace?.finish(sh, output.size) };
}
