// A compact awk: patterns and actions, fields, associative arrays, printf,
// the string functions and user functions. Enough for log triage one-liners
// and short programs, which is what the levels use it for.
import { posixSource } from "./bash-tools.js?v=bp10";

class Num { constructor(s) { this.s = s; } } // a field that may compare as a number
const looksNumeric = (s) => /^\s*[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?\s*$/.test(s);
const toNum = (v) => (typeof v === "number" ? v : Number.parseFloat(String(v instanceof Num ? v.s : v ?? "").replace(/^\s+/, "")) || 0);
const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(6))));
const toStr = (v) => (v === undefined || v === null ? "" : v instanceof Num ? v.s : typeof v === "number" ? fmtNum(v) : String(v));
const truth = (v) => (typeof v === "number" ? v !== 0 : v instanceof Num ? (looksNumeric(v.s) ? toNum(v) !== 0 : v.s !== "") : v !== "" && v !== undefined);
class Exit extends Error { constructor(code) { super("exit"); this.code = code; } }
class Next extends Error {}
class Ret extends Error { constructor(v) { super("return"); this.v = v; } }
class Loop extends Error { constructor(kind) { super(kind); this.kind = kind; } }

const BUILTIN = new Set(["length", "substr", "index", "split", "sub", "gsub", "match", "sprintf", "tolower", "toupper", "int", "sqrt", "exp", "log", "sin", "cos", "atan2", "rand", "srand", "system", "strftime", "systime", "close", "fflush"]);
const KEYWORDS = new Set(["BEGIN", "END", "function", "func", "if", "else", "while", "for", "do", "in", "print", "printf", "next", "nextfile", "exit", "return", "break", "continue", "delete", "getline"]);

const lex = (src) => {
  const out = []; let i = 0; const operandEnd = () => { const t = out.at(-1); return t && (["num", "str", "name", "re", "funcname", "builtin"].includes(t.t) || (t.t === "op" && [")", "]", "$", "++", "--"].includes(t.v)) || (t.t === "kw" && t.v === "getline")); };
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\r") { i += 1; continue; }
    if (c === "\\" && src[i + 1] === "\n") { i += 2; continue; }
    if (c === "#") { while (i < src.length && src[i] !== "\n") i += 1; continue; }
    if (c === "\n" || c === ";") { out.push({ t: c === "\n" ? "nl" : ";" }); i += 1; continue; }
    if (c === '"') { let s = ""; i += 1; while (i < src.length && src[i] !== '"') { if (src[i] === "\\") { const n = src[i + 1]; s += { n: "\n", t: "\t", r: "\r", "\\": "\\", '"': '"', "/": "/", a: "\x07", b: "\b" }[n] ?? `\\${n}`; i += 2; } else { s += src[i]; i += 1; } } i += 1; out.push({ t: "str", v: s }); continue; }
    if (c === "/" && !operandEnd()) { let s = ""; i += 1; let cls = false; while (i < src.length && (src[i] !== "/" || cls)) { if (src[i] === "\\") { s += src[i + 1] === "/" ? "/" : src.slice(i, i + 2); i += 2; continue; } if (src[i] === "[") cls = true; else if (src[i] === "]") cls = false; s += src[i]; i += 1; } i += 1; out.push({ t: "re", v: s }); continue; }
    const num = /^(?:0[xX][0-9a-fA-F]+|\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)/.exec(src.slice(i));
    if (num) { out.push({ t: "num", v: Number(num[0]) }); i += num[0].length; continue; }
    const word = /^[A-Za-z_]\w*/.exec(src.slice(i));
    if (word) { const w = word[0]; i += w.length; if (KEYWORDS.has(w)) out.push({ t: "kw", v: w === "func" ? "function" : w }); else if (BUILTIN.has(w)) out.push({ t: "builtin", v: w }); else out.push({ t: src[i] === "(" ? "funcname" : "name", v: w }); continue; }
    const op = /^(?:\+\+|--|\+=|-=|\*=|\/=|%=|\^=|\*\*=|\*\*|==|<=|>=|!=|!~|&&|\|\||>>|[-+*/%^!<>=~?:,(){}[\]$|])/.exec(src.slice(i));
    if (!op) throw new Error(`syntax error at source line 1: unexpected character '${c}'`);
    out.push({ t: "op", v: op[0] === "**" ? "^" : op[0] === "**=" ? "^=" : op[0] }); i += op[0].length;
  }
  out.push({ t: "eof" }); return out;
};

class Parser {
  constructor(src) { this.toks = lex(src); this.i = 0; this.noIn = false; this.noGt = false; }
  get tok() { return this.toks[this.i]; }
  is(v, t = "op") { return this.tok.v === v && this.tok.t === t || (v === ";" && this.tok.t === ";"); }
  accept(v, t = "op") { if (!this.is(v, t)) return false; this.i += 1; return true; }
  expect(v, t = "op") { if (!this.accept(v, t)) this.fail(); }
  fail() { const t = this.tok; throw new Error(`syntax error at source line 1 near ${t.t === "eof" ? "end of program" : `'${t.v ?? t.t}'`}`); }
  nls() { while (this.tok.t === "nl") this.i += 1; }
  ends() { while (this.tok.t === "nl" || this.tok.t === ";") this.i += 1; }
  program() {
    const items = []; const funcs = {}; this.ends();
    while (this.tok.t !== "eof") {
      if (this.accept("BEGIN", "kw")) items.push({ kind: "BEGIN", body: this.block() });
      else if (this.accept("END", "kw")) items.push({ kind: "END", body: this.block() });
      else if (this.accept("function", "kw")) { const name = this.tok.v; this.i += 1; this.expect("("); const params = []; while (!this.is(")")) { params.push(this.tok.v); this.i += 1; this.accept(","); this.nls(); } this.expect(")"); this.nls(); funcs[name] = { params, body: this.block() }; }
      else { const pattern = this.is("{") ? null : this.expr(); let to = null; if (pattern && this.accept(",")) { this.nls(); to = this.expr(); } items.push({ kind: "main", pattern, to, body: this.is("{") ? this.block() : null }); }
      this.ends();
    }
    return { items, funcs };
  }
  block() { this.expect("{"); const body = []; this.ends(); while (!this.is("}")) { body.push(this.stmt()); this.ends(); } this.expect("}"); return body; }
  simpleOrBlock() { this.nls(); if (this.is("{")) return { t: "block", body: this.block() }; const s = this.stmt(); return s; }
  stmt() {
    const t = this.tok;
    if (this.is("{")) return { t: "block", body: this.block() };
    if (t.t === "kw") {
      switch (t.v) {
        case "if": { this.i += 1; this.expect("("); const test = this.expr(); this.expect(")"); const then = this.simpleOrBlock(); const save = this.i; this.ends(); if (this.accept("else", "kw")) return { t: "if", test, then, orelse: this.simpleOrBlock() }; this.i = save; return { t: "if", test, then }; }
        case "while": { this.i += 1; this.expect("("); const test = this.expr(); this.expect(")"); if (this.is(";")) return { t: "while", test, body: { t: "block", body: [] } }; return { t: "while", test, body: this.simpleOrBlock() }; }
        case "do": { this.i += 1; const body = this.simpleOrBlock(); this.ends(); this.expect("while", "kw"); this.expect("("); const test = this.expr(); this.expect(")"); return { t: "do", body, test }; }
        case "for": {
          this.i += 1; this.expect("(");
          if (this.tok.t === "name" && this.toks[this.i + 1].v === "in" && this.toks[this.i + 2].t === "name" && this.toks[this.i + 3].v === ")") { const key = this.tok.v; const arr = this.toks[this.i + 2].v; this.i += 4; return { t: "forin", key, arr, body: this.simpleOrBlock() }; }
          const init = this.is(";") ? null : this.simple(); this.expect(";"); this.nls(); const test = this.is(";") ? null : this.expr(); this.expect(";"); this.nls(); const step = this.is(")") ? null : this.simple(); this.expect(")");
          return { t: "for", init, test, step, body: this.simpleOrBlock() };
        }
        case "next": case "nextfile": this.i += 1; return { t: "next" };
        case "exit": { this.i += 1; return { t: "exit", value: this.endOfSimple() ? null : this.expr() }; }
        case "return": { this.i += 1; return { t: "return", value: this.endOfSimple() ? null : this.expr() }; }
        case "break": case "continue": this.i += 1; return { t: t.v };
        case "delete": { this.i += 1; const name = this.tok.v; this.i += 1; if (this.accept("[")) { const idx = this.exprList(); this.expect("]"); return { t: "delete", name, idx }; } return { t: "delete", name }; }
        default:
      }
    }
    if (this.is(";")) return { t: "block", body: [] };
    return this.simple();
  }
  endOfSimple() { return ["nl", ";", "eof"].includes(this.tok.t) || this.is("}"); }
  simple() {
    if (this.is("print", "kw") || this.is("printf", "kw")) {
      const kind = this.tok.v; this.i += 1; let args = [];
      this.noGt = true;
      if (!this.endOfSimple() && !this.is(">") && !this.is(">>") && !this.is("|")) { if (this.is("(")) { const save = this.i; this.i += 1; this.noGt = false; const inner = this.exprList(); if (this.accept(")") && (this.endOfSimple() || this.is(">") || this.is(">>") || this.is("|"))) args = inner; else { this.i = save; this.noGt = true; args = this.exprList(); } } else args = this.exprList(); }
      this.noGt = false; let dest = null;
      if (this.is(">") || this.is(">>") || this.is("|")) { const op = this.tok.v; this.i += 1; dest = { op, target: this.concat() }; }
      return { t: kind, args, dest };
    }
    return { t: "expr", e: this.expr() };
  }
  exprList() { const list = [this.expr()]; while (this.accept(",")) { this.nls(); list.push(this.expr()); } return list; }
  expr() { return this.ternary(); }
  ternary() {
    const test = this.or();
    if (this.accept("?")) { this.nls(); const a = this.ternary(); this.nls(); this.expect(":"); this.nls(); return { t: "?:", test, a, b: this.ternary() }; }
    if (this.tok.t === "op" && /^(?:=|\+=|-=|\*=|\/=|%=|\^=)$/.test(this.tok.v) && ["var", "field", "index"].includes(test.t)) { const op = this.tok.v; this.i += 1; this.nls(); return { t: "assign", op, target: test, value: this.ternary() }; }
    return test;
  }
  or() { let l = this.and(); while (this.is("||")) { this.i += 1; this.nls(); l = { t: "||", l, r: this.and() }; } return l; }
  and() { let l = this.inExpr(); while (this.is("&&")) { this.i += 1; this.nls(); l = { t: "&&", l, r: this.inExpr() }; } return l; }
  inExpr() { let l = this.match(); while (!this.noIn && this.is("in", "kw")) { this.i += 1; const arr = this.tok.v; this.i += 1; l = { t: "in", key: l.t === "group" ? l.list : [l], arr }; } return l; }
  match() { let l = this.compare(); while (this.is("~") || this.is("!~")) { const neg = this.tok.v === "!~"; this.i += 1; l = { t: "~", neg, l, r: this.compare() }; } return l; }
  compare() { const l = this.concat(); const op = ["<", "<=", "==", "!=", ">=", ">"].find((o) => this.is(o) && !(o === ">" && this.noGt)); if (!op) return l; this.i += 1; return { t: "cmp", op, l, r: this.concat() }; }
  concat() {
    let l = this.additive();
    for (;;) {
      const t = this.tok; const starts = ["num", "str", "name", "funcname", "builtin", "re"].includes(t.t) || (t.t === "op" && ["$", "!", "(", "-", "+", "++", "--"].includes(t.v));
      if (!starts || (t.t === "op" && ["-", "+"].includes(t.v)) || (t.t === "kw")) break;
      l = { t: "concat", l, r: this.additive() };
    }
    return l;
  }
  additive() { let l = this.mult(); while (this.is("+") || this.is("-")) { const op = this.tok.v; this.i += 1; l = { t: "bin", op, l, r: this.mult() }; } return l; }
  mult() { let l = this.unary(); while (this.is("*") || this.is("/") || this.is("%")) { const op = this.tok.v; this.i += 1; l = { t: "bin", op, l, r: this.unary() }; } return l; }
  unary() { if (this.accept("!")) return { t: "not", v: this.unary() }; if (this.accept("-")) return { t: "neg", v: this.unary() }; if (this.accept("+")) return { t: "pos", v: this.unary() }; return this.power(); }
  power() { const base = this.postfix(); if (this.accept("^")) return { t: "bin", op: "^", l: base, r: this.unary() }; return base; }
  postfix() { const v = this.primary(); if (["var", "field", "index"].includes(v.t) && (this.is("++") || this.is("--"))) { const op = this.tok.v; this.i += 1; return { t: "post", op, target: v }; } return v; }
  primary() {
    const t = this.tok; this.i += 1;
    switch (t.t) {
      case "num": return { t: "num", v: t.v }; case "str": return { t: "str", v: t.v }; case "re": return { t: "re", v: t.v };
      case "name": if (this.accept("[")) { const idx = this.exprList(); this.expect("]"); return { t: "index", name: t.v, idx }; } return { t: "var", name: t.v };
      case "funcname": { this.expect("("); const args = this.is(")") ? [] : this.exprList(); this.expect(")"); return { t: "call", name: t.v, args }; }
      case "builtin": { if (!this.is("(")) return { t: "builtin", name: t.v, args: [] }; this.i += 1; const save = this.noIn; this.noIn = false; const args = this.is(")") ? [] : this.exprList(); this.noIn = save; this.expect(")"); return { t: "builtin", name: t.v, args }; }
      case "op":
        if (t.v === "$") return { t: "field", e: this.postfixNoIncr() };
        if (t.v === "(") { const save = this.noGt; this.noGt = false; const list = this.exprList(); this.noGt = save; this.expect(")"); return list.length > 1 ? { t: "group", list } : list[0]; }
        if (t.v === "++" || t.v === "--") { const target = this.primary(); return { t: "pre", op: t.v, target }; }
        break;
      default:
    }
    this.i -= 1; return this.fail();
  }
  postfixNoIncr() { const t = this.tok; if (t.t === "num") { this.i += 1; return { t: "num", v: t.v }; } if (t.t === "name") { this.i += 1; if (this.accept("[")) { const idx = this.exprList(); this.expect("]"); return { t: "index", name: t.v, idx }; } return { t: "var", name: t.v }; } if (this.accept("(")) { const e = this.expr(); this.expect(")"); return e; } if (this.accept("$")) return { t: "field", e: this.postfixNoIncr() }; if (this.accept("-")) return { t: "neg", v: this.postfixNoIncr() }; return this.fail(); }
}

const awkPrintf = (fmt, args) => {
  let k = 0; return fmt.replace(/%%|%([-+ #0]*)(\d+|\*)?(?:\.(\d+|\*))?([cdiouxXeEfgGs])/g, (all, flags, width, prec, type) => {
    if (all === "%%") return "%"; if (width === "*") width = toNum(args[k++]); if (prec === "*") prec = toNum(args[k++]); const v = args[k++]; let body;
    if (type === "s") { body = toStr(v); if (prec !== undefined) body = body.slice(0, Number(prec)); }
    else if (type === "c") body = typeof v === "number" ? String.fromCharCode(v) : toStr(v)[0] ?? "";
    else if ("diouxX".includes(type)) { const n = Math.trunc(toNum(v)); body = type === "x" ? Math.abs(n).toString(16) : type === "X" ? Math.abs(n).toString(16).toUpperCase() : type === "o" ? Math.abs(n).toString(8) : String(Math.abs(n)); if (prec !== undefined) body = body.padStart(Number(prec), "0"); if (n < 0) body = `-${body}`; else if (flags.includes("+")) body = `+${body}`; else if (flags.includes(" ")) body = ` ${body}`; }
    else { const n = toNum(v); const p = prec === undefined ? 6 : Number(prec); body = type === "f" ? n.toFixed(p) : type.toLowerCase() === "e" ? n.toExponential(p).replace(/e([+-])(\d)$/, "e$10$2") : String(Number(n.toPrecision(p || 1))); if (type === "E" || type === "G") body = body.toUpperCase(); if (n >= 0 && flags.includes("+")) body = `+${body}`; }
    const w = Number(width || 0); if (body.length >= w) return body; if (flags.includes("-")) return body.padEnd(w); if (flags.includes("0") && type !== "s") return body.replace(/^([+-]?)/, (s) => s.padEnd(w - body.length + s.length, "0")); return body.padStart(w);
  });
};

export const runAwk = (ctx) => {
  const args = [...ctx.args]; let fs = null; const assigns = []; let source = null;
  while (args.length) {
    const a = args[0];
    if (a === "-F") { fs = args[1]; args.splice(0, 2); } else if (a.startsWith("-F")) { fs = a.slice(2); args.shift(); } else if (a === "-v") { assigns.push(args[1]); args.splice(0, 2); } else if (a.startsWith("-v") && a.length > 2) { assigns.push(a.slice(2)); args.shift(); } else if (a === "-f") { source = ctx.vfs.read(args[1]); args.splice(0, 2); } else if (a === "--") { args.shift(); break; } else break;
  }
  if (source === null) source = args.shift(); if (source === undefined) return ctx.fail("usage: awk [-F fs][-v var=value][prog | -f progfile][file ...]", 2);
  let prog; try { prog = new Parser(source).program(); } catch (e) { return ctx.fail(e.message, 2); }
  const vars = new Map([["FS", fs === null ? " " : fs === "t" ? "\t" : fs.replace(/\\t/g, "\t")], ["OFS", " "], ["ORS", "\n"], ["RS", "\n"], ["NR", 0], ["NF", 0], ["FNR", 0], ["SUBSEP", "\x1c"], ["CONVFMT", "%.6g"], ["RSTART", 0], ["RLENGTH", -1], ["FILENAME", ""]]);
  const arrays = new Map(); const ENV = new Map([...ctx.sh.vars].filter(([, x]) => x.exported && typeof x.v === "string").map(([k, x]) => [k, x.v])); arrays.set("ENVIRON", ENV);
  for (const a of assigns) { const at = a.indexOf("="); vars.set(a.slice(0, at), new Num(a.slice(at + 1).replace(/\\n/g, "\n").replace(/\\t/g, "\t"))); }
  let fields = [""]; let record = ""; let dirty = false; const outputs = new Map(); const ranges = new Map(); const frames = []; let budget = 0;
  const regexCache = new Map(); const re = (src, flags = "") => { const id = flags + src; if (!regexCache.has(id)) regexCache.set(id, new RegExp(posixSource(src, true), flags)); return regexCache.get(id); };
  const splitRecord = (text, sep) => { if (sep === " ") return text.trim() ? text.trim().split(/[ \t\n]+/) : []; if (text === "") return []; if (sep.length === 1 && sep !== "\\") return text.split(sep); return text.split(re(sep)); };
  const setRecord = (text) => { record = text; fields = [text, ...splitRecord(text, toStr(vars.get("FS")))]; vars.set("NF", fields.length - 1); dirty = false; };
  const rebuild = () => { record = fields.slice(1).map(toStr).join(toStr(vars.get("OFS"))); fields[0] = record; dirty = false; };
  const getField = (n) => { if (n === 0) { if (dirty) rebuild(); return new Num(record); } const v = fields[n]; return v === undefined ? new Num("") : v instanceof Num || typeof v === "number" ? v : new Num(v); };
  const setField = (n, v) => { if (n === 0) { setRecord(toStr(v)); return; } while (fields.length <= n) fields.push(""); fields[n] = v; vars.set("NF", fields.length - 1); dirty = true; };
  const frame = () => frames.at(-1);
  const getVar = (name) => { const f = frame(); if (f && f.has(name)) return f.get(name); if (name === "NF") return vars.get("NF"); return vars.get(name) ?? new Num(""); };
  const setVar = (name, v) => { const f = frame(); if (f && f.has(name)) { f.set(name, v); return; } if (name === "NF") { const n = toNum(v); fields.length = n + 1; for (let i = 1; i <= n; i += 1) fields[i] ??= ""; vars.set("NF", n); dirty = true; return; } vars.set(name, v); };
  const array = (name) => { const f = frame(); if (f && f.has(name)) { let v = f.get(name); if (!(v instanceof Map)) { v = new Map(); f.set(name, v); } return v; } if (!arrays.has(name)) arrays.set(name, new Map()); return arrays.get(name); };
  const key = (idx) => idx.map((e) => toStr(ev(e))).join(toStr(vars.get("SUBSEP")));
  const assignTo = (target, v) => { if (target.t === "var") setVar(target.name, v); else if (target.t === "field") setField(toNum(ev(target.e)), v); else array(target.name).set(key(target.idx), v); return v; };
  const read = (target) => (target.t === "var" ? getVar(target.name) : target.t === "field" ? getField(toNum(ev(target.e))) : array(target.name).get(key(target.idx)) ?? new Num(""));
  const compare = (a, b) => { const numeric = (v) => typeof v === "number" || (v instanceof Num && looksNumeric(v.s)); if (numeric(a) && numeric(b)) return toNum(a) - toNum(b); const x = toStr(a); const y = toStr(b); return x < y ? -1 : x > y ? 1 : 0; };
  const matchOf = (e) => (e.t === "re" ? re(e.v) : re(toStr(ev(e))));
  const subst = (e, global) => { const [pat, repl, target = { t: "field", e: { t: "num", v: 0 } }] = e.args; const text = toStr(read(target)); const r = new RegExp(matchOf(pat).source, global ? "g" : ""); let count = 0; const rep = toStr(ev(repl)); const out = text.replace(r, (m) => { count += 1; return rep.replace(/\\\\|\\&|&/g, (x) => (x === "&" ? m : x === "\\&" ? "&" : "\\")); }); if (count) assignTo(target, out); return count; };
  const builtin = (e) => {
    const a = e.args;
    switch (e.name) {
      case "length": { if (!a.length) return toStr(getField(0)).length; const t = a[0]; if (t.t === "var" && (arrays.has(t.name) || frame()?.get(t.name) instanceof Map)) return array(t.name).size; return toStr(ev(t)).length; }
      case "substr": { const s = toStr(ev(a[0])); let start = Math.round(toNum(ev(a[1]))); let len = a[2] ? Math.round(toNum(ev(a[2]))) : Infinity; if (start < 1) { len += start - 1; start = 1; } return len <= 0 ? "" : s.substr(start - 1, len === Infinity ? undefined : len); }
      case "index": return toStr(ev(a[0])).indexOf(toStr(ev(a[1]))) + 1;
      case "split": { const s = toStr(ev(a[0])); const arr = array(a[1].name); arr.clear(); const sep = a[2] ? (a[2].t === "re" ? a[2].v : toStr(ev(a[2]))) : toStr(vars.get("FS")); const parts = splitRecord(s, sep); parts.forEach((p, i) => arr.set(String(i + 1), new Num(p))); return parts.length; }
      case "sub": return subst(e, false); case "gsub": return subst(e, true);
      case "match": { const m = matchOf(a[1]).exec(toStr(ev(a[0]))); vars.set("RSTART", m ? m.index + 1 : 0); vars.set("RLENGTH", m ? m[0].length : -1); if (a[2]) { const arr = array(a[2].name); arr.clear(); if (m) m.forEach((g, i) => arr.set(String(i), g ?? "")); } return m ? m.index + 1 : 0; }
      case "sprintf": return awkPrintf(toStr(ev(a[0])), a.slice(1).map(ev));
      case "tolower": return toStr(ev(a[0])).toLowerCase(); case "toupper": return toStr(ev(a[0])).toUpperCase();
      case "int": return Math.trunc(toNum(ev(a[0]))); case "sqrt": return Math.sqrt(toNum(ev(a[0]))); case "exp": return Math.exp(toNum(ev(a[0]))); case "log": return Math.log(toNum(ev(a[0]))); case "sin": return Math.sin(toNum(ev(a[0]))); case "cos": return Math.cos(toNum(ev(a[0]))); case "atan2": return Math.atan2(toNum(ev(a[0])), toNum(ev(a[1])));
      case "rand": return Math.random(); case "srand": return 0; case "systime": return Math.floor(Date.now() / 1000);
      case "strftime": { const fmt = a[0] ? toStr(ev(a[0])) : "%c"; const d = new Date((a[1] ? toNum(ev(a[1])) : Date.now() / 1000) * 1000); return fmt.replace(/%([YmdHMS])/g, (_, c) => String({ Y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), H: d.getUTCHours(), M: d.getUTCMinutes(), S: d.getUTCSeconds() }[c]).padStart(c === "Y" ? 4 : 2, "0")); }
      case "system": { const cmd = toStr(ev(a[0])); flush(); return ctx.sh.source(cmd, ctx.io); }
      case "close": case "fflush": return 0;
      default: return "";
    }
  };
  const ev = (e) => {
    if ((budget += 1) % 512 === 0) ctx.sh.budget.tick(512);
    switch (e.t) {
      case "num": return e.v; case "str": return e.v; case "re": return re(e.v).test(toStr(getField(0))) ? 1 : 0;
      case "var": return getVar(e.name); case "field": return getField(toNum(ev(e.e))); case "index": { const map = array(e.name); const k = key(e.idx); if (!map.has(k)) map.set(k, new Num("")); return map.get(k); } // reading an element makes it, as in awk
      case "group": return e.list.map((x) => toStr(ev(x))).join(toStr(vars.get("SUBSEP")));
      case "assign": { if (e.op === "=") { const v = ev(e.value); return assignTo(e.target, v instanceof Num ? v : v); } const cur = toNum(read(e.target)); const rhs = toNum(ev(e.value)); const op = e.op[0]; return assignTo(e.target, op === "+" ? cur + rhs : op === "-" ? cur - rhs : op === "*" ? cur * rhs : op === "/" ? cur / rhs : op === "%" ? cur % rhs : cur ** rhs); }
      case "pre": { const v = toNum(read(e.target)) + (e.op === "++" ? 1 : -1); return assignTo(e.target, v); }
      case "post": { const v = toNum(read(e.target)); assignTo(e.target, v + (e.op === "++" ? 1 : -1)); return v; }
      case "?:": return truth(ev(e.test)) ? ev(e.a) : ev(e.b);
      case "||": return truth(ev(e.l)) || truth(ev(e.r)) ? 1 : 0; case "&&": return truth(ev(e.l)) && truth(ev(e.r)) ? 1 : 0;
      case "in": return array(e.arr).has(e.key.map((k) => toStr(ev(k))).join(toStr(vars.get("SUBSEP")))) ? 1 : 0;
      case "~": { const hit = matchOf(e.r).test(toStr(ev(e.l))); return hit !== e.neg ? 1 : 0; }
      case "cmp": { const c = compare(ev(e.l), ev(e.r)); return ({ "<": c < 0, "<=": c <= 0, "==": c === 0, "!=": c !== 0, ">=": c >= 0, ">": c > 0 }[e.op]) ? 1 : 0; }
      case "concat": return toStr(ev(e.l)) + toStr(ev(e.r));
      case "bin": { const x = toNum(ev(e.l)); const y = toNum(ev(e.r)); if ((e.op === "/" || e.op === "%") && y === 0) throw new Error("division by zero"); return e.op === "+" ? x + y : e.op === "-" ? x - y : e.op === "*" ? x * y : e.op === "/" ? x / y : e.op === "%" ? x % y : x ** y; }
      case "not": return truth(ev(e.v)) ? 0 : 1; case "neg": return -toNum(ev(e.v)); case "pos": return toNum(ev(e.v));
      case "builtin": return builtin(e);
      case "call": {
        const fn = prog.funcs[e.name]; if (!fn) throw new Error(`calling undefined function ${e.name}`);
        const local = new Map(); fn.params.forEach((p, i) => { const arg = e.args[i]; if (!arg) { local.set(p, new Num("")); return; } if (arg.t === "var" && (arrays.has(arg.name) || frame()?.get(arg.name) instanceof Map)) local.set(p, array(arg.name)); else local.set(p, ev(arg)); });
        frames.push(local); if (frames.length > 200) throw new Error("function call nesting too deep");
        try { run(fn.body); return ""; } catch (x) { if (x instanceof Ret) return x.v; throw x; } finally { frames.pop(); }
      }
      default: return "";
    }
  };
  const write = (text, dest) => {
    if (!dest) { ctx.io.out.write(text); return; }
    const target = toStr(ev(dest.target));
    if (dest.op === "|") { outputs.set(`|${target}`, (outputs.get(`|${target}`) ?? "") + text); return; }
    if (target === "/dev/stderr") { ctx.io.err.write(text); return; }
    if (!outputs.has(target)) { outputs.set(target, true); if (dest.op === ">") ctx.vfs.write(target, ""); }
    ctx.vfs.write(target, (ctx.vfs.read(target) ?? "") + text);
  };
  const flush = () => { for (const [k, v] of outputs) if (k.startsWith("|")) { ctx.sh.exec("bash", ["-c", k.slice(1)], { ...ctx.io, in: { rest: () => v, line: () => null, text: v, pos: 0 } }); outputs.delete(k); } };
  const run = (body) => {
    for (const s of body) {
      switch (s.t) {
        case "block": run(s.body); break;
        case "expr": ev(s.e); break;
        case "print": write((s.args.length ? s.args.map((x) => toStr(ev(x))).join(toStr(vars.get("OFS"))) : toStr(getField(0))) + toStr(vars.get("ORS")), s.dest); break;
        case "printf": write(awkPrintf(toStr(ev(s.args[0])), s.args.slice(1).map(ev)), s.dest); break;
        case "if": if (truth(ev(s.test))) run([s.then]); else if (s.orelse) run([s.orelse]); break;
        case "while": while (truth(ev(s.test))) { ctx.sh.budget.tick(); try { run([s.body]); } catch (x) { if (x instanceof Loop) { if (x.kind === "break") break; continue; } throw x; } } break;
        case "do": do { ctx.sh.budget.tick(); try { run([s.body]); } catch (x) { if (x instanceof Loop) { if (x.kind === "break") break; continue; } throw x; } } while (truth(ev(s.test))); break;
        case "for": for (if_(s.init); s.test ? truth(ev(s.test)) : true; if_(s.step)) { ctx.sh.budget.tick(); try { run([s.body]); } catch (x) { if (x instanceof Loop) { if (x.kind === "break") break; continue; } throw x; } } break;
        case "forin": for (const k of [...array(s.arr).keys()]) { ctx.sh.budget.tick(); setVar(s.key, new Num(k)); try { run([s.body]); } catch (x) { if (x instanceof Loop) { if (x.kind === "break") break; continue; } throw x; } } break;
        case "delete": if (s.idx) array(s.name).delete(key(s.idx)); else array(s.name).clear(); break;
        case "next": throw new Next(); case "exit": throw new Exit(s.value ? toNum(ev(s.value)) : 0); case "return": throw new Ret(s.value ? ev(s.value) : "");
        case "break": case "continue": throw new Loop(s.t);
        default:
      }
    }
  };
  const if_ = (s) => { if (s) run([s]); };
  let code = 0; const files = [];
  for (const a of args) { const m = /^([A-Za-z_]\w*)=(.*)$/s.exec(a); files.push(m ? { assign: [m[1], m[2]] } : { name: a }); }
  try {
    try {
      for (const item of prog.items) if (item.kind === "BEGIN") run(item.body);
      const hasMain = prog.items.some((x) => x.kind !== "BEGIN");
      if (hasMain) {
        const sources = files.some((f) => f.name) ? files : [...files, { name: "-" }];
        for (const src of sources) {
          if (src.assign) { vars.set(src.assign[0], new Num(src.assign[1])); continue; }
          const text = src.name === "-" ? ctx.io.in.rest() : ctx.vfs.read(src.name); if (text === null) { ctx.fail(`fatal: cannot open file \`${src.name}' for reading: No such file or directory`, 2); code = 2; continue; }
          vars.set("FILENAME", src.name === "-" ? "" : src.name); vars.set("FNR", 0);
          const rs = toStr(vars.get("RS")); const records = rs === "" ? text.split(/\n\n+/).filter((r) => r.trim()).map((r) => r.replace(/\n+$/, "")) : (text.endsWith(rs) ? text.slice(0, -rs.length) : text).split(rs);
          if (text === "") continue;
          for (const rec of records) {
            vars.set("NR", toNum(vars.get("NR")) + 1); vars.set("FNR", toNum(vars.get("FNR")) + 1); setRecord(rec); ctx.sh.budget.tick();
            try {
              for (const item of prog.items) {
                if (item.kind !== "main") continue;
                let hit = true;
                if (item.to) { const on = ranges.get(item); if (on) { if (truth(ev(item.to))) ranges.delete(item); } else if (truth(ev(item.pattern))) { if (!truth(ev(item.to))) ranges.set(item, true); } else hit = false; }
                else if (item.pattern) hit = truth(ev(item.pattern));
                if (!hit) continue;
                if (item.body) run(item.body); else write(toStr(getField(0)) + toStr(vars.get("ORS")));
              }
            } catch (x) { if (!(x instanceof Next)) throw x; }
          }
        }
      }
    } catch (x) { if (!(x instanceof Exit)) throw x; code = x.code; }
    try { for (const item of prog.items) if (item.kind === "END") run(item.body); } catch (x) { if (!(x instanceof Exit)) throw x; code = x.code; }
  } catch (x) { if (x instanceof Error && !(x instanceof Exit) && !(x.constructor?.name === "LimitError")) { if (x.message === "exit" || x instanceof Ret || x instanceof Loop) return code; if (/division|undefined function|nesting/.test(x.message)) return ctx.fail(`fatal: ${x.message}`, 2); } throw x; }
  flush();
  return code;
};
