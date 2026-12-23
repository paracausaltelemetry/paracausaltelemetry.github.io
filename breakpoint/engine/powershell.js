// A small PowerShell: the object pipeline, the operators with their type
// conversion rules, script blocks and functions, and the cmdlets the levels use
// (in powershell-cmdlets.js). Behaviour follows PowerShell 7.
import { Budget, LimitError, Output, TEST_LINE, VFS, escapeRegex, isBug, outOfStack, placeOf } from "./common.js?v=bp12";
import { PsParser, PsSyntax } from "./powershell-parser.js?v=bp12";
import { OutDefault, formatDefault, mockCmdletFor, resolveCmdlet } from "./powershell-cmdlets.js?v=bp12";
import { PowerShellTrace } from "./powershell-trace.js?v=bp12";
import { TraceFull } from "./trace.js?v=bp12";
import { classText, defineTypes, isExceptionName, setClassProp } from "./powershell-class.js?v=bp12";
import { PSChar, PSDate, PSEnum, PSSpan, PSVersion, PSUri, castTo, enumerable, setHost, staticMember, newObject, typeOf } from "./powershell-types.js?v=bp12";

/* ---------- values ---------- */
export class PSObj { constructor(type = "System.Management.Automation.PSCustomObject") { this.props = new Map(); this.type = type; } }
export class PSHash { constructor(ordered = false) { this.m = new Map(); this.ordered = ordered; } }
export class ScriptBlock { constructor(node, scope, text = "") { this.node = node; this.scope = scope; this.text = text; } }
export class RegexMatch { constructor(m, groups) { this.m = m; this.groups = groups; } }
export class Ref { constructor(get, set) { this.get = get; this.set = set; } }
export const setProp = (o, name, value) => { const k = name.toLowerCase(); const cur = o.props.get(k); if (cur) cur.value = value; else o.props.set(k, { name, value }); };
export const getProp = (o, name) => o.props.get(String(name).toLowerCase())?.value;
export const hashGet = (h, k) => h.m.get(keyOf(k))?.value;
export const hashSet = (h, k, v) => { const id = keyOf(k); const cur = h.m.get(id); if (cur) cur.value = v; else h.m.set(id, { key: k, value: v }); };
export const keyOf = (k) => (typeof k === "string" ? `s${k.toLowerCase()}` : typeof k === "number" ? `n${k}` : typeof k === "boolean" ? `b${k}` : k === null ? "null" : `o${toStr(k)}`);
export const makeObj = (pairs, type) => { const o = new PSObj(type); for (const [k, v] of pairs) setProp(o, k, v); return o; };

export class PSError extends Error {
  constructor(message, kind = "RuntimeException", extra = {}) { super(message); this.kind = kind; Object.assign(this, extra); }
}
class Flow extends Error { constructor(kind, value) { super(kind); this.kind = kind; this.value = value; } }

/* ---------- conversion ---------- */
export const fmtNum = (n) => {
  if (typeof n === "bigint") return String(n);
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  if (!Number.isFinite(n)) return Number.isNaN(n) ? "NaN" : n > 0 ? "∞" : "-∞";
  let t = Number(n.toPrecision(15)).toString(); if (/e/.test(t)) t = t.replace(/e\+?(-?)(\d+)/, (_, s, d) => `E${s || "+"}${d.padStart(2, "0")}`);
  return t;
};
export const toStr = (v) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v; if (typeof v === "boolean") return v ? "True" : "False"; if (typeof v === "number" || typeof v === "bigint") return fmtNum(v);
  if (Array.isArray(v)) return v.map(toStr).join(" ");
  if (v instanceof PSObj) { if (v.cls) return classText(v); if (v.toStr) return v.toStr(); if (v.type !== "System.Management.Automation.PSCustomObject" && v.props.has("name") && v.type.includes("IO.")) return toStr(getProp(v, "FullName") ?? getProp(v, "Name")); return `@{${[...v.props.values()].map((p) => `${p.name}=${toStr(p.value)}`).join("; ")}}`; }
  if (v instanceof PSHash) return v.ordered ? "System.Collections.Specialized.OrderedDictionary" : "System.Collections.Hashtable";
  if (v instanceof ScriptBlock) return v.text;
  if (v instanceof RegexMatch) return v.m[0];
  if (v.toPs) return v.toPs();
  return String(v);
};
export const toNum = (v, strict = true) => {
  if (typeof v === "number") return v; if (typeof v === "bigint") return Number(v); if (typeof v === "boolean") return Number(v); if (v === null || v === undefined) return 0;
  if (typeof v === "string") { const t = v.trim(); if (t === "") return 0; const n = /^0x[0-9a-f]+$/i.test(t) ? Number(t) : /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN; if (Number.isNaN(n) && strict) throw new PSError(`Cannot convert value "${v}" to type "System.Int32". Error: "The input string '${v}' was not in a correct format."`, "PSInvalidCastException"); return n; }
  if (Array.isArray(v) && v.length === 1) return toNum(v[0], strict);
  if (v instanceof PSDate || v instanceof PSSpan) return v.ms;
  if (v instanceof PSChar) return v.c.codePointAt(0);
  if (v instanceof PSEnum) return v.value;
  if (strict) throw new PSError(`Cannot convert the "${toStr(v)}" value of type "${typeOf(v)}" to type "System.Int32".`, "PSInvalidCastException");
  return NaN;
};
export const truthy = (v) => {
  if (v === null || v === undefined) return false; if (typeof v === "boolean") return v; if (typeof v === "number") return v !== 0; if (typeof v === "string") return v !== "";
  if (Array.isArray(v)) return v.length === 0 ? false : v.length === 1 ? truthy(v[0]) : true;
  return true;
};
export const asList = (v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]);
export const collapse = (list) => (list.length === 0 ? null : list.length === 1 ? list[0] : list);
const isNumber = (v) => typeof v === "number" || typeof v === "bigint";

/* ---------- comparison ---------- */
export const wildcard = (pattern, flags = "i") => new RegExp(`^${String(pattern).replace(/`(.)|[*?]|\[[^\]]*\]|[\s\S]/g, (t, esc) => (esc ? escapeRegex(esc) : t === "*" ? "[\\s\\S]*" : t === "?" ? "[\\s\\S]" : t.length > 1 ? t : escapeRegex(t)))}$`, flags);
export const netRegex = (pattern, flags = "i") => {
  // .NET-only escapes, translated token by token so an escaped backslash (\\A) is left alone
  let src = String(pattern).replace(/\\[\s\S]|\(\?<(\w+)>/g, (t) => (t === "\\A" ? "^" : t === "\\Z" ? "(?=\\n?$)" : t === "\\z" ? "$" : t));
  const inline = /^\(\?([imsx]+)\)/.exec(src); if (inline) { src = src.slice(inline[0].length); if (inline[1].includes("i")) flags += flags.includes("i") ? "" : "i"; if (inline[1].includes("m")) flags += "m"; if (inline[1].includes("s")) flags += "s"; }
  try { return new RegExp(src, flags); } catch (e) { throw new PSError(`The regular expression pattern ${pattern} is not valid.`, "InvalidOperation"); }
};
export const equal = (a, b, cs = false) => {
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (isNumber(a)) { const n = toNum(b, false); return !Number.isNaN(n) && Number(a) === n; }
  if (typeof a === "boolean") return a === truthy(b);
  if (typeof a === "string") { const s = toStr(b); return cs ? a === s : a.toLowerCase() === s.toLowerCase(); }
  if (a instanceof PSDate) return b instanceof PSDate ? a.ms === b.ms : false;
  if (a instanceof PSVersion) return a.compare(b instanceof PSVersion ? b : PSVersion.parse(toStr(b))) === 0;
  if (a.equals) return a.equals(b);
  return a === b;
};
export const order = (a, b, cs = false) => {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : -1;
  if (isNumber(a)) { const n = toNum(b, false); if (Number.isNaN(n)) { const x = fmtNum(a); const y = toStr(b); return x < y ? -1 : x > y ? 1 : 0; } return Number(a) - n; }
  if (a instanceof PSEnum) return a.value - (b instanceof PSEnum ? b.value : typeof b === "number" ? b : castTo(b, a.enumName).value);
  if (a instanceof PSDate) return a.ms - (b instanceof PSDate ? b.ms : castTo(b, "datetime").ms);
  if (a instanceof PSSpan) return a.ms - (b instanceof PSSpan ? b.ms : toNum(b));
  if (a instanceof PSVersion) return a.compare(b instanceof PSVersion ? b : PSVersion.parse(toStr(b)));
  if (typeof a === "boolean") return Number(a) - Number(truthy(b));
  const x = toStr(a); const y = toStr(b);
  return cs ? (x < y ? -1 : x > y ? 1 : 0) : x.localeCompare(y, "en", { sensitivity: "base" }) || 0;
};
export const sortCompare = (a, b) => { if (isNumber(a) && isNumber(b)) return Number(a) - Number(b); if (typeof a === "string" && typeof b === "string") return a.localeCompare(b, "en", { sensitivity: "base" }) || (a < b ? -1 : a > b ? 1 : 0); return order(a, b); };

/* ---------- formatting -f ---------- */
export const formatString = (template, args) => toStr(template).replace(/\{\{|\}\}|\{(\d+)(?:,(-?\d+))?(?::([^}]*))?\}/g, (all, index, align, spec) => {
  if (all === "{{") return "{"; if (all === "}}") return "}";
  const v = args[Number(index)]; if (Number(index) >= args.length) throw new PSError(`Error formatting a string: Index (zero based) must be greater than or equal to zero and less than the size of the argument list..`, "FormatException");
  let text = spec ? formatValue(v, spec) : toStr(v);
  if (align) { const w = Number(align); text = w < 0 ? text.padEnd(-w) : text.padStart(w); }
  return text;
});
export const formatValue = (v, spec) => {
  if (v instanceof PSDate) return v.format(spec);
  if (v instanceof PSSpan) return v.format(spec);
  if (!isNumber(v) && !(typeof v === "string" && /^[NnPpFfDdXxCcEe]\d*$/.test(spec) && false)) { if (!isNumber(v)) return toStr(v); }
  const n = Number(v); const m = /^([CcDdEeFfGgNnPpXxRr])(\d*)$/.exec(spec);
  if (m) {
    const p = m[2] === "" ? null : Number(m[2]);
    switch (m[1].toUpperCase()) {
      case "D": return (n < 0 ? "-" : "") + String(Math.abs(Math.trunc(n))).padStart(p ?? 0, "0");
      case "X": { const h = (n < 0 ? (2 ** 32 + n) : n).toString(16).padStart(p ?? 0, "0"); return m[1] === "X" ? h.toUpperCase() : h; }
      case "F": return n.toFixed(p ?? 2); case "N": return n.toLocaleString("en-US", { minimumFractionDigits: p ?? 2, maximumFractionDigits: p ?? 2 });
      case "P": return `${(n * 100).toLocaleString("en-US", { minimumFractionDigits: p ?? 2, maximumFractionDigits: p ?? 2 })}%`; case "C": return `$${n.toLocaleString("en-US", { minimumFractionDigits: p ?? 2, maximumFractionDigits: p ?? 2 })}`;
      case "E": return n.toExponential(p ?? 6).replace(/e([+-])(\d+)$/, (_, s, d) => `E${s}${d.padStart(3, "0")}`); default: return fmtNum(n);
    }
  }
  // custom numeric format: 0, #, ., and thousands separators
  const [intPart, frac = ""] = spec.split("."); const decimals = frac.replace(/[^0#]/g, ""); const minFrac = (decimals.match(/0/g) || []).length;
  let text = Math.abs(n).toFixed(decimals.length); if (decimals.length > minFrac) text = text.replace(/0+$/, (z) => z.slice(0, Math.max(0, z.length - (decimals.length - minFrac)))).replace(/\.$/, "");
  let [whole, f] = text.split("."); whole = whole.padStart((intPart.match(/0/g) || []).length, "0"); if (intPart.includes(",")) whole = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  if (whole === "0" && !intPart.includes("0")) whole = ""; return `${n < 0 ? "-" : ""}${whole}${f ? `.${f}` : ""}` || "0";
};

/* ---------- scopes ---------- */
class Scope {
  constructor(parent = null) { this.vars = new Map(); this.parent = parent; this.funcs = new Map(); }
  find(name) { const k = name.toLowerCase(); for (let s = this; s; s = s.parent) if (s.vars.has(k)) return s; return null; }
}

let R = null; // the running interpreter

export class Interp {
  constructor({ vfs, output, budget, args = [], env = {} }) {
    this.vfs = vfs; this.output = output; this.budget = budget; this.global = new Scope(); this.depth = 0; this.line = 1; this.types = new Map(); this.trace = null;
    this.env = new Map(Object.entries({ USERNAME: "analyst", COMPUTERNAME: "SANDBOX-01", USERPROFILE: "C:\\Users\\analyst", PATH: "/usr/bin", TEMP: "/tmp", ...env }).map(([k, v]) => [k.toLowerCase(), { name: k, value: v }]));
    const set = (k, v) => this.global.vars.set(k.toLowerCase(), { value: v, constant: ["true", "false", "null"].includes(k) });
    set("true", true); set("false", false); set("null", null); set("args", args); set("ErrorActionPreference", "Continue"); set("HOME", "/home/analyst"); set("PSVersionTable", makeHash([["PSVersion", PSVersion.parse("7.4.0")], ["PSEdition", "Core"]])); set("OFS", " "); set("Error", []); set("LASTEXITCODE", 0); set("IsWindows", false); set("IsLinux", true); set("PID", 4242); set("PWD", vfs.cwd);
  }
  /* variables */
  getVar(name, scope, scopeName) {
    const lower = name.toLowerCase();
    if (scopeName === "env") return this.env.get(lower)?.value ?? null;
    if (lower === "_" || lower === "psitem") { for (let s = scope; s; s = s.parent) if (s.vars.has("_")) return s.vars.get("_").value; return null; }
    if (lower === "pwd") return this.vfs.cwd;
    const where = scopeName === "global" ? this.global : scopeName === "script" ? this.script : scope;
    for (let s = where; s; s = s.parent) if (s.vars.has(lower)) return s.vars.get(lower).value;
    if (this.strict) throw new PSError(`The variable '$${name}' cannot be retrieved because it has not been set.`, "InvalidOperation");
    return null;
  }
  setVar(name, value, scope, scopeName) {
    const lower = name.toLowerCase();
    if (scopeName === "env") { this.env.set(lower, { name, value: value === null ? undefined : toStr(value) }); if (value === null) this.env.delete(lower); return; }
    const where = scopeName === "global" ? this.global : scopeName === "script" ? this.script : scope;
    if (lower === "null") return; const cur = where.vars.get(lower); if (cur?.constant) throw new PSError(`Cannot overwrite variable ${name} because it is read-only or constant.`, "WriteError");
    if (cur?.type) value = castTo(value, cur.type);
    where.vars.set(lower, { ...cur, value, empty: false });
  }

  /* ---------- statements ---------- */
  run(list, scope, emit) { for (const s of list) this.stmt(s, scope, emit); }
  stmt(s, scope, emit) {
    this.budget.tick(); if (s.line) this.line = s.line; this.trace?.step(s, scope, this.output.size);
    switch (s.t) {
      case "pipeline": if (s.elements.length === 1 && (s.elements[0].t === "postinc" || s.elements[0].t === "preinc") && !s.elements[0].redirs) { this.expr(s.elements[0], scope); return; } // falls through
      case "command": { const out = this.pipeline(s.t === "command" ? { t: "pipeline", elements: [s] } : s, scope, null, s.redirs, emit); for (const v of out) emit(v); return; }
      case "assign": this.assign(s, scope); return;
      case "if": { for (const c of s.clauses) { if (c !== s.clauses[0]) this.trace?.step(c, scope, this.output.size); const met = truthy(this.value(c.test, scope)); this.trace?.condition(c, met); if (met) { this.run(c.body, scope, emit); return; } } if (s.orelse) this.run(s.orelse, scope, emit); return; }
      case "foreach": { const items = asList(enumerable(this.value(s.items, scope))); for (const item of items) { this.budget.tick(); this.setVar(s.name, item, scope); if (!this.loopBody(s.body, scope, emit)) break; this.trace?.step(s, scope, this.output.size); } return; }
      case "for": { if (s.init) this.stmt(s.init, scope, () => {}); const test = () => { const met = !s.test || truthy(collapse(this.collect(s.test, scope))); if (s.test) this.trace?.condition(s, met); return met; }; while (test()) { this.budget.tick(); if (!this.loopBody(s.body, scope, emit)) break; if (s.step) this.stmt(s.step, scope, () => {}); this.trace?.step(s, scope, this.output.size); } return; }
      case "while": { const test = () => { const met = truthy(this.value(s.test, scope)); this.trace?.condition(s, met); return met; }; while (test()) { this.budget.tick(); if (!this.loopBody(s.body, scope, emit)) break; this.trace?.step(s, scope, this.output.size); } return; }
      case "do": { const test = () => { this.trace?.step(s.last, scope, this.output.size); const met = truthy(this.value(s.test, scope)); this.trace?.condition(s.last, met); return met; }; do { this.budget.tick(); if (!this.loopBody(s.body, scope, emit)) break; } while (test() !== s.until); return; }
      case "switch": this.switchStatement(s, scope, emit); return;
      case "function": (scope.funcs.set(s.name.toLowerCase(), { name: s.name, body: s.body, scope })); return;
      case "try": this.tryStatement(s, scope, emit); return;
      case "throw": { const v = s.value ? this.value(s.value, scope) : null; if (!s.value) { const now = this.getVar("_", scope); if (now?.isErrorRecord) throw now.error; } if (v instanceof PSError) throw v; if (v && v.isErrorRecord) throw v.error; if (v && v.isException) throw new PSError(toStr(getProp(v, "Message")), v.type.split(".").pop(), { thrown: v }); throw new PSError(v === null ? "ScriptHalted" : toStr(v), "RuntimeException", { thrown: v }); }
      case "class": case "enum": return; // known before the script starts
      case "return": {
        if (!s.value) throw new Flow("return");
        const out = this.pipeline(s.value, scope, null, undefined, emit); const single = s.value.elements.length === 1 && s.value.elements[0].t !== "command"; const whole = this.lastValue;
        for (const v of out) emit(v); throw new Flow("return", () => (single ? whole : collapse(out)));
      }
      case "exit": throw new Flow("exit", s.value ? toNum(this.value(s.value, scope)) : 0);
      case "break": throw new Flow("break"); case "continue": throw new Flow("continue");
      case "param": { // script arguments arrive as text: "-Name value" binds by name, the rest by position
        const raw = scope.vars.get("args")?.value || []; const positional = []; const named = {};
        for (let i = 0; i < raw.length; i += 1) {
          const m = typeof raw[i] === "string" ? /^-(\w+)(?::(.*))?$/s.exec(raw[i]) : null;
          const param = m && (s.params || []).find((q) => q.name.toLowerCase().startsWith(m[1].toLowerCase()));
          if (!param) { positional.push(raw[i]); continue; }
          named[m[1]] = m[2] !== undefined ? m[2] : /switch/i.test(param.type || "") ? true : raw[(i += 1)];
        }
        this.bindParams(s.params, scope, positional, named); return;
      }
      case "trap": return;
      default: throw new PSError(`Unsupported statement ${s.t}`);
    }
  }
  loopBody(body, scope, emit) { try { this.run(body, scope, emit); } catch (e) { if (e instanceof Flow && e.kind === "break") return false; if (e instanceof Flow && e.kind === "continue") return true; throw e; } return true; }
  switchStatement(s, scope, emit) {
    const subject = s.flags.file ? (this.vfs.read(toStr(this.value(s.value, scope))) ?? "").replace(/\n$/, "").split("\n") : asList(this.value(s.value, scope));
    const items = subject.length ? subject : [null];
    for (const item of items) {
      this.budget.tick(); let matched = false; const inner = scope; inner.vars.set("_", { value: item });
      try {
        for (const c of s.clauses) {
          if (c.isDefault) continue;
          let hit; const pat = c.pattern;
          if (pat.t === "sb") hit = truthy(collapse(this.invoke(new ScriptBlock(pat, scope), [], { dollar: item })));
          else { const p = this.value(pat, scope); const cs = Boolean(s.flags.casesensitive); if (s.flags.regex) { const m = netRegex(toStr(p), cs ? "" : "i").exec(toStr(item)); hit = Boolean(m); if (m) this.setMatches(m, scope); } else if (s.flags.wildcard) hit = wildcard(toStr(p), cs ? "" : "i").test(toStr(item)); else hit = equal(item, p, cs) || (typeof p !== "string" && equal(p, item, cs)); }
          if (hit) { matched = true; this.run(c.body, inner, emit); }
        }
        if (!matched) { const d = s.clauses.find((c) => c.isDefault); if (d) this.run(d.body, inner, emit); }
      } catch (e) { if (e instanceof Flow && e.kind === "break") return; if (e instanceof Flow && e.kind === "continue") continue; throw e; }
    }
  }
  tryStatement(s, scope, emit) {
    try { this.run(s.body, scope, emit); }
    catch (e) {
      if (!(e instanceof PSError)) throw e;
      const handler = s.catches.find((c) => !c.types.length || c.types.some((t) => errorMatches(e, t)));
      if (!handler) throw e; this.trace?.caught(s, this.line, e);
      const record = errorRecord(e); const prev = scope.vars.get("_"); scope.vars.set("_", { value: record });
      try { this.run(handler.body, scope, emit); } finally { if (prev) scope.vars.set("_", prev); else scope.vars.delete("_"); }
    } finally { if (s.fin) this.run(s.fin, scope, emit); }
  }
  assign(s, scope) {
    let value; let empty = false; // "no output" is not the same as $null: it sends nothing down a pipeline
    if (s.value.t === "assign") { this.assign(s.value, scope); value = this.value(s.value.target, scope); } // $a = $b = 0
    else if (s.value.t === "stmt") { const out = []; this.stmt(s.value.body, scope, (v) => out.push(v)); value = collapse(out); }
    else { const out = this.pipeline(s.value, scope); const single = s.value.elements.length === 1 && s.value.elements[0].t !== "command" && !s.value.elements[0].redirs; value = single ? this.lastValue : collapse(out); empty = !single && !out.length; }
    if (s.op !== "=") {
      const cur = this.value(s.target, scope);
      // an array plus "no output" stays as it was; plus $null gains a $null
      value = s.op === "+=" && empty && Array.isArray(cur) ? [...cur] : s.op === "??=" ? cur ?? value : this.binop({ "+=": "+", "-=": "-", "*=": "*", "/=": "/", "%=": "%" }[s.op], cur, value);
    }
    this.store(s.target, value, scope);
    if (empty && s.op === "=" && s.target.t === "var") { const cell = this.findVar(s.target.name, scope); if (cell && cell.value === null) cell.empty = true; }
  }
  findVar(name, scope) { for (let s = scope; s; s = s.parent) { const cell = s.vars.get(name.toLowerCase()); if (cell) return cell; } return null; }
  store(target, value, scope) {
    switch (target.t) {
      case "var": this.setVar(target.name, value, scope, target.scope); return;
      case "cast": { if (target.v.t !== "var") throw new PSError("The assignment expression is not valid."); const v = castTo(value, target.type); this.setVar(target.v.name, v, scope, target.v.scope); const entry = (target.v.scope === "global" ? this.global : scope).vars.get(target.v.name.toLowerCase()); if (entry) entry.type = target.type; return; }
      case "member": { const obj = this.value(target.obj, scope); const name = typeof target.name === "string" ? target.name : toStr(this.value(target.name, scope)); if (obj?.typeLiteral) { const type = this.types.get(obj.typeLiteral.toLowerCase()); if (!type?.setStatic) throw new PSError(`The property '${name}' cannot be found on type [${obj.typeLiteral}].`, "PropertyNotFound"); type.setStatic(name, value); return; }
        if (obj instanceof PSHash) hashSet(obj, name, value); else if (obj?.cls) setClassProp(obj, name, value); else if (obj instanceof PSObj) { if (!obj.props.has(name.toLowerCase()) && obj.type === "System.Management.Automation.PSCustomObject") throw new PSError(`The property '${name}' cannot be found on this object. Verify that the property exists and can be set.`, "PropertyNotFound"); setProp(obj, name, value); } else if (obj && obj.setMember) obj.setMember(name, value); else throw new PSError(`The property '${name}' cannot be found on this object. Verify that the property exists and can be set.`, "PropertyNotFound"); return; }
      case "index": { const obj = this.value(target.obj, scope); const index = this.value(target.index, scope); if (obj instanceof PSHash) hashSet(obj, index, value); else if (Array.isArray(obj)) { let i = toNum(index); if (i < 0) i += obj.length; if (i < 0 || i >= obj.length) throw new PSError("Index was outside the bounds of the array.", "IndexOutOfRange"); obj[i] = value; } else throw new PSError(`Unable to index into an object of type ${typeOf(obj)}.`); return; }
      case "arraylit": { const values = asList(value); target.items.forEach((t, i) => this.store(t, i === target.items.length - 1 ? collapse(values.slice(i)) : values[i] ?? null, scope)); return; }
      default: throw new PSError("The assignment expression is not valid. The input to an assignment operator must be an object that is able to accept assignments, such as a variable or a property.");
    }
  }
  setMatches(m, scope) { const h = new PSHash(); m.forEach((g, i) => { if (g !== undefined) hashSet(h, i, g); }); for (const [k, v] of Object.entries(m.groups || {})) if (v !== undefined) hashSet(h, k, v); this.setVar("Matches", h, scope); }

  /* ---------- pipelines ---------- */
  collect(node, scope) { const out = []; if (node.t === "pipeline" || node.t === "assign" || node.t === "command") this.stmt(node, scope, (v) => out.push(v)); else this.stmt({ t: "pipeline", elements: [node] }, scope, (v) => out.push(v)); return out; }
  value(node, scope) { if (node.t === "pipeline") { if (node.elements.length === 1 && node.elements[0].t !== "command") return this.expr(node.elements[0], scope); return collapse(this.pipeline(node, scope)); } return this.expr(node, scope); }
  pipeline(node, scope, input = null, redirs, onPartial = null) {
    let stream = input; this.lastValue = undefined;
    node.elements.forEach((el, i) => {
      if (el.t === "command") {
        try { stream = this.command(el, scope, stream, i > 0); } catch (e) { // what was written before the error still flows on
          let left = e.partial; e.partial = null; if (!onPartial || !left?.length) throw e;
          for (const next of node.elements.slice(i + 1)) left = this.command(next, scope, left, true);
          left.forEach(onPartial); throw e;
        }
      }
      else { if (i > 0) throw new PSError("Expressions are only allowed as the first element of a pipeline.", "ExpressionsMustBeFirstInPipeline"); const whole = this.expr(el, scope); const v = enumerable(whole); this.lastValue = whole; stream = v === null || v === undefined ? (node.elements.length > 1 && !(el.t === "var" && this.findVar(el.name, scope)?.empty) ? [null] : []) : Array.isArray(v) ? (el.t === "arraylit" && el.unary ? [v[0]] : v) : [v]; if (Array.isArray(v) && el.t === "arraylit" && el.unary) stream = [v[0]]; }
    });
    const all = redirs || node.elements.at(-1).redirs;
    if (all?.length) stream = this.redirect(all, stream, scope);
    return stream;
  }
  redirect(redirs, stream, scope) {
    for (const r of redirs) {
      if (r.merge) continue; const target = toStr(this.expr(r.target, scope));
      if (r.stream === "2") { continue; }
      if (target === "$null" || r.target.t === "var" && r.target.name.toLowerCase() === "null") { stream = []; continue; }
      const text = stream.length ? `${formatDefault(stream).join("\n")}\n` : "";
      this.vfs.write(target, (r.append ? this.vfs.read(target) ?? "" : "") + text); stream = [];
    }
    return stream;
  }
  command(node, scope, input, piped) {
    this.budget.tick(); this.line = node.line || this.line;
    let nameValue = node.name.t === "str" ? node.name.v : this.expr(node.name, scope);
    if (nameValue && typeof nameValue === "object" && nameValue.t === "xstr") nameValue = this.expr(nameValue, scope);
    const args = []; // { name, value } | value
    try { for (const a of node.args) {
      if (a.t === "param") { args.push({ param: a.name, value: a.value ? this.expr(a.value, scope) : undefined }); continue; }
      if (a.t === "splat") { const v = this.getVar(a.name, scope); if (v instanceof PSHash) for (const { key, value } of v.m.values()) args.push({ param: toStr(key), value }); else args.push(...asList(v)); continue; }
      args.push(this.expr(a, scope));
    } } catch (e) { e.partial = null; throw e; }
    if (nameValue instanceof ScriptBlock) return this.invoke(nameValue, [], { input: piped ? input : null, raw: args, dot: node.dot });
    const name = toStr(nameValue); const lower = name.toLowerCase();
    const fn = this.findFunction(lower, scope);
    if (fn) return this.callFunction(fn, args, piped ? input : null);
    const cmdlet = resolveCmdlet(lower) || mockCmdletFor(this.vfs, name);
    if (cmdlet) return this.callCmdlet(cmdlet, args, piped ? input : null, scope, node);
    if (/\.ps1$/i.test(name) && this.vfs.isFile(name)) return this.invoke(new ScriptBlock({ t: "sb", end: new PsParser(this.vfs.read(name)).parse() }, this.global), [], { raw: args });
    const canned = this.vfs.read(`/host/bin/${name}`); if (canned !== null) return canned.replace(/\n$/, "").split("\n");
    throw new PSError(`The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.\nCheck the spelling of the name, or if a path was included, verify that the path is correct and try again.`, "CommandNotFoundException", { command: name });
  }
  findFunction(lower, scope) { for (let s = scope; s; s = s.parent) if (s.funcs.has(lower)) return s.funcs.get(lower); return null; }
  callFunction(fn, args, input) { return this.invoke(new ScriptBlock(fn.body, fn.scope, fn.name), [], { raw: args, input, name: fn.name }); }
  callCmdlet(cmdlet, args, input, scope, node) {
    const p = bindCmdlet(cmdlet, args); const ea = toStr(p.ErrorAction ?? this.getVar("ErrorActionPreference", scope)).toLowerCase();
    const ctx = { interp: this, scope, vfs: this.vfs, node, emitError: (message, kind = "ItemNotFoundException", target) => { const err = new PSError(message, kind, { command: cmdlet.name, target }); if (ea === "stop") throw err; const errs = this.getVar("Error", this.global); if (Array.isArray(errs)) errs.unshift(errorRecord(err)); if (ea !== "silentlycontinue" && ea !== "ignore") this.output.write(`${cmdlet.name}: ${message}\n`, "err"); } };
    if (p.ErrorVariable) this.setVar(toStr(p.ErrorVariable).replace(/^\+/, ""), [], scope);
    const need = NEEDS[cmdlet.name];
    if (need && p[need] === undefined && p.LiteralPath === undefined && !input) throw new PSError(`Cannot process command because of one or more missing mandatory parameters: ${need}.`, "ParameterBindingException", { command: cmdlet.name });
    if (need && (p[need] === null || p[need] === "")) throw new PSError(`Cannot bind argument to parameter '${need}' because it is ${p[need] === null ? "null" : "an empty string"}.`, "ParameterBindingValidationException", { command: cmdlet.name });
    try { return asList(cmdlet.fn(p, input, ctx)); } catch (e) { if (!isBug(e) || outOfStack(e)) throw e; throw new PSError("This command was given a value it cannot use.", "ParameterBindingException", { command: cmdlet.name }); }
  }
  validate(param, value, scope) {
    this.validateValue(param.checks, value, scope, (why) => { throw new PSError(`Cannot validate argument on parameter '${param.name}'. ${why}`, "ParameterBindingValidationException"); });
  }
  validateValue(checks, value, scope, fail) {
    for (const { kind, args, script, src } of checks) {
      const want = args.length ? asList(this.expr(args[0], scope)) : [];
      if (kind === "validatenotnullorempty" && (value === null || value === "" || (Array.isArray(value) && !value.length))) fail("The argument is null or empty. Provide an argument that is not null or empty, and then try the command again.");
      for (const v of asList(value)) {
        const text = toStr(v);
        if (kind === "validateset" && !want.some((w) => toStr(w).toLowerCase() === text.toLowerCase())) fail(`The argument "${text}" does not belong to the set "${want.map(toStr).join(",")}" specified by the ValidateSet attribute. Supply an argument that is in the set and then try the command again.`);
        if (kind === "validaterange" && toNum(v) > toNum(want[1])) fail(`The ${text} argument is greater than the maximum allowed range of ${toStr(want[1])}. Supply an argument that is less than or equal to ${toStr(want[1])} and then try the command again.`);
        if (kind === "validaterange" && toNum(v) < toNum(want[0])) fail(`The ${text} argument is less than the minimum allowed range of ${toStr(want[0])}. Supply an argument that is greater than or equal to ${toStr(want[0])} and then try the command again.`);
        if (kind === "validatepattern" && !netRegex(toStr(want[0]), "i").test(text)) fail(`The argument "${text}" does not match the "${toStr(want[0])}" pattern. Supply an argument that matches "${toStr(want[0])}" and try the command again.`);
        if (kind === "validatelength" && (text.length < toNum(want[0]) || text.length > toNum(want[1]))) fail(`The character length of the ${text.length} argument is too ${text.length < toNum(want[0]) ? "short" : "long"}.`);
        if (kind === "validatescript" && !truthy(collapse(this.invoke(this.expr(script, scope), [], { dollar: v })))) fail(`The "${src.trim().replace(/^\{|\}$/g, "")}" validation script for the argument with value "${text}" did not return a result of True.`);
      }
    }
  }
  bindParams(params, scope, positional, named, input, perItem = false) {
    const rest = [...positional]; const used = new Set(); const bound = [];
    for (const param of params || []) {
      const keys = Object.keys(named).filter((k) => !used.has(k)); const key = keys.find((k) => param.name.toLowerCase() === k.toLowerCase()) ?? keys.find((k) => param.name.toLowerCase().startsWith(k.toLowerCase()));
      let value; const given = key !== undefined || rest.length > 0;
      if (key !== undefined) { used.add(key); value = named[key]; }
      else if (/switch/i.test(param.type || "")) value = false;
      else if (rest.length) value = rest.shift();
      else if (param.pipeline && input) { if (perItem) { scope.vars.set(param.name.toLowerCase(), { value: null, type: param.type }); continue; } value = input.length ? input.at(-1) : null; }
      else if (param.dflt) value = this.expr(param.dflt, scope);
      else if (param.mandatory && !(param.pipeline && input)) throw new PSError(`Cannot process command because of one or more missing mandatory parameters: ${param.name}.`, "ParameterBindingException");
      else value = param.type && /^(int|long|double)/i.test(param.type) ? 0 : param.type && /^string$/i.test(param.type) ? "" : null;
      if (param.type && !/switch/i.test(param.type)) value = castTo(value, param.type);
      if (given) bound.push([param.name, value]);
      if (given && param.checks?.length) this.validate(param, value, scope);
      scope.vars.set(param.name.toLowerCase(), { value, type: param.type });
    }
    const unknown = Object.keys(named).find((k) => !used.has(k)); if (unknown && params?.length) throw new PSError(`A parameter cannot be found that matches parameter name '${unknown}'.`, "ParameterBindingException");
    scope.vars.set("args", { value: rest });
    scope.vars.set("psboundparameters", { value: makeHash(bound) });
  }
  bindPipeline(params, scope, item) { // ValueFromPipeline takes the item, ByPropertyName a property of it
    for (const p of params) {
      if (!p.pipeline) continue; let value = item;
      if (p.pipeline === "property") { value = getMember(item, p.name); if (value === null) continue; }
      if (p.type) value = castTo(value, p.type); if (p.checks?.length) this.validate(p, value, scope); scope.vars.set(p.name.toLowerCase(), { value, type: p.type });
    }
  }
  sortArgs(params, raw) { // "-Name value" binds in the order it was written
    const positional = []; const named = {};
    for (let i = 0; i < raw.length; i += 1) {
      const a = raw[i]; if (!a || typeof a !== "object" || !("param" in a)) { positional.push(a); continue; }
      const want = a.param.toLowerCase(); const spec = (params || []).find((p) => p.name.toLowerCase() === want) || (params || []).find((p) => p.name.toLowerCase().startsWith(want));
      const isSwitch = /switch/i.test(spec?.type || ""); const name = spec?.name ?? a.param;
      if (!spec && ["erroraction", "ea", "verbose", "errorvariable"].includes(want)) { if (want !== "verbose") i += 1; continue; }
      if (a.value !== undefined) named[name] = a.value; else if (isSwitch) named[name] = true;
      else { const next = raw[i + 1]; if (spec && (i + 1 >= raw.length || (next && typeof next === "object" && "param" in next))) throw new PSError(`Missing an argument for parameter '${name}'. Specify a parameter of type '${spec.type || "System.Object"}' and try again.`, "ParameterBindingException"); named[name] = next; i += 1; }
    }
    return { positional, named };
  }
  invoke(sb, given = [], opts = {}) {
    const { input = null, raw = null, dollar, dot = false, name = "" } = opts; const node = sb.node;
    const { positional, named } = raw ? this.sortArgs(node.params, raw) : { positional: given, named: {} };
    this.depth += 1; if (this.depth > 300) throw new LimitError("Stopped: the script recursed too deeply.");
    const scope = dot ? sb.scope : new Scope(sb.scope); if (name) scope.label = `${name}()`;
    if (dollar !== undefined) scope.vars.set("_", { value: dollar });
    const out = []; const emit = (v) => out.push(v);
    try {
      if (!dot || node.params) this.bindParams(node.params, scope, positional, named, input, Boolean(node.process || node.filter));
      const items = input === null ? null : input;
      if (items) scope.vars.set("input", { value: items });
      const runPart = (part) => { try { this.run(part, scope, emit); } catch (e) { if (e instanceof Flow && e.kind === "return") return; throw e; } };
      if (node.begin) runPart(node.begin);
      const pp = node.params?.some((p) => p.pipeline);
      if (node.process || node.filter) { for (const item of items ?? [null]) { this.budget.tick(); scope.vars.set("_", { value: item }); if (pp && items) this.bindPipeline(node.params, scope, item); runPart(node.process || node.end); } if (node.end && node.process) runPart(node.end); }
      else if (node.end) runPart(node.end);
    } catch (e) { e.partial = out; throw e; } finally { this.depth -= 1; }
    if (name && out.length) this.trace?.returned(node, name, collapse(out)); return out;
  }

  /* ---------- expressions ---------- */
  expr(e, scope) {
    this.budget.tick();
    switch (e.t) {
      case "num": return e.v; case "str": return e.v;
      case "xstr": return e.parts.map((p) => (typeof p === "string" ? p : p.t === "subexpr" ? toStr(collapse(this.subexpr(p.body, scope))) : toStr(this.expr(p, scope)))).join("");
      case "concat": return e.parts.map((p) => toStr(this.expr(p, scope))).join("");
      case "var": return this.getVar(e.name, scope, e.scope);
      case "splat": return this.getVar(e.name, scope);
      case "paren": { const v = e.v; if (v.t === "assign") { this.assign(v, scope); return this.value(v.target, scope); } if (v.t === "pipeline" && v.elements.length === 1 && v.elements[0].t !== "command") return this.expr(v.elements[0], scope); return collapse(this.pipeline(v, scope)); }
      case "subexpr": return collapse(this.subexpr(e.body, scope));
      case "arrayexpr": return this.subexpr(e.body, scope);
      case "arraylit": return e.items.map((i) => this.expr(i, scope));
      case "hash": { const h = new PSHash(e.ordered); for (const { key, value } of e.entries) hashSet(h, this.expr(key, scope), this.value(value.t === "pipeline" ? value : { t: "pipeline", elements: [value] }, scope)); return h; }
      case "sb": return new ScriptBlock(e, scope, "{ ... }");
      case "typelit": return { typeLiteral: e.name };
      case "cast": { if (/^ref$/i.test(e.type) && e.v.t === "var") { const v = e.v; return new Ref(() => this.getVar(v.name, scope, v.scope), (x) => this.setVar(v.name, x, scope, v.scope)); } if (/^ordered$/i.test(e.type) && e.v.t === "hash") { const h = this.expr(e.v, scope); h.ordered = true; return h; } return castTo(this.expr(e.v, scope), e.type); }
      case "range": { const a = toNum(this.expr(e.left, scope)); const b = toNum(this.expr(e.right, scope)); const out = []; if (Math.abs(b - a) > 1_000_000) throw new LimitError("Stopped: that range is too large for this game."); for (let n = a; a <= b ? n <= b : n >= b; n += a <= b ? 1 : -1) out.push(n); return out; }
      case "not": return !truthy(this.expr(e.v, scope)); case "bnot": return ~toNum(this.expr(e.v, scope));
      case "neg": { const v = this.expr(e.v, scope); return -toNum(v); }
      case "uop": { const v = this.expr(e.v, scope); return e.op === "join" ? asList(v).map(toStr).join("") : asList(v).flatMap((s) => toStr(s).trim().split(/\s+/)); }
      case "bin": return this.binary(e, scope);
      case "member": return this.member(e, scope);
      case "index": return this.index(this.expr(e.obj, scope), this.expr(e.index, scope));
      case "call": return this.call(e, scope);
      case "preinc": case "postinc": { const cur = this.expr(e.target, scope); const next = toNum(cur) + (e.op === "++" ? 1 : -1); this.store(e.target, next, scope); return e.t === "preinc" ? next : cur; }
      case "pipeline": return this.value(e, scope);
      case "command": return collapse(this.command(e, scope, null, false));
      case "assign": this.assign(e, scope); return null;
      default: throw new PSError(`Unsupported expression ${e.t}`);
    }
  }
  subexpr(body, scope) { const out = []; this.run(body, scope, (v) => out.push(v)); return out; }
  binary(e, scope) {
    if (e.op === "and") return truthy(this.expr(e.left, scope)) && truthy(this.expr(e.right, scope));
    if (e.op === "or") return truthy(this.expr(e.left, scope)) || truthy(this.expr(e.right, scope));
    const a = this.expr(e.left, scope); const b = e.right.t === "typelit" ? e.right : this.expr(e.right, scope);
    return this.binop(e.op, a, b, e.cs, scope);
  }
  binop(op, a, b, cs = false, scope = this.global) {
    const flags = cs ? "" : "i";
    const filter = (test) => (Array.isArray(a) ? a.filter((x) => test(x)) : test(a));
    switch (op) {
      case "+": {
        if (Array.isArray(a)) return [...a, ...(Array.isArray(b) ? b : [b])];
        if (a instanceof PSHash) { if (!(b instanceof PSHash)) throw new PSError("A hash table can only be added to another hash table."); const h = new PSHash(a.ordered); for (const x of [a, b]) for (const { key, value } of x.m.values()) { if (x === b && h.m.has(keyOf(key))) throw new PSError(`Item has already been added. Key in dictionary: '${toStr(key)}'  Key being added: '${toStr(key)}'`); hashSet(h, key, value); } return h; }
        if (typeof a === "string") return a + toStr(b);
        if (a instanceof PSDate) return new PSDate(a.ms + (b instanceof PSSpan ? b.ms : toNum(b) / 10000), a.utc);
        if (a instanceof PSSpan && b instanceof PSSpan) return new PSSpan(a.ms + b.ms);
        if (a === null) return b;
        return numeric(toNum(a) + toNum(b));
      }
      case "-": if (a instanceof PSDate) return b instanceof PSDate ? new PSSpan(a.ms - b.ms) : new PSDate(a.ms - (b instanceof PSSpan ? b.ms : toNum(b)), a.utc); if (a instanceof PSSpan) return new PSSpan(a.ms - b.ms); return numeric(toNum(a) - toNum(b));
      case "*": if (typeof a === "string") return a.repeat(Math.max(0, toNum(b))); if (Array.isArray(a)) return Array.from({ length: toNum(b) }, () => a).flat(); return numeric(toNum(a) * toNum(b));
      case "/": { const d = toNum(b); if (d === 0) throw new PSError("Attempted to divide by zero.", "RuntimeException"); return numeric(toNum(a) / d); }
      case "%": { const d = toNum(b); if (d === 0) throw new PSError("Attempted to divide by zero.", "RuntimeException"); return toNum(a) % d; }
      case "eq": return filter((x) => equal(x, b, cs)); case "ne": return filter((x) => !equal(x, b, cs));
      case "gt": return filter((x) => order(x, b, cs) > 0); case "ge": return filter((x) => order(x, b, cs) >= 0); case "lt": return filter((x) => order(x, b, cs) < 0); case "le": return filter((x) => order(x, b, cs) <= 0);
      case "like": return filter((x) => wildcard(toStr(b), flags).test(toStr(x))); case "notlike": return filter((x) => !wildcard(toStr(b), flags).test(toStr(x)));
      case "match": case "notmatch": {
        const re = netRegex(toStr(b), flags);
        if (Array.isArray(a)) return a.filter((x) => re.test(toStr(x)) === (op === "match"));
        const m = re.exec(toStr(a)); if (m) this.setMatches(m, scope); return Boolean(m) === (op === "match");
      }
      case "replace": { const [pat, rep = ""] = asList(b); const re = netRegex(toStr(pat), `g${flags}`); const sub = (x) => toStr(x).replace(re, (...m) => (rep instanceof ScriptBlock ? toStr(collapse(this.invoke(rep, [], { dollar: new RegexMatch(m.slice(0, -2).filter((g) => typeof g !== "object"), m.at(-1)) }))) : toStr(rep).replace(/\$(\d+|\{(\w+)\}|&|\$)/g, (all, g, name) => (g === "$" ? "$" : g === "&" ? m[0] : name ? m.at(-1)?.[name] ?? all : m[Number(g)] ?? all)))); return Array.isArray(a) ? a.map(sub) : sub(a); }
      case "split": { const [pat, max] = asList(b); const parts = (x) => { let list = toStr(x).split(netRegex(toStr(pat), flags)); if (max) { const n = toNum(max); if (list.length > n) { const re = netRegex(toStr(pat), `g${flags}`); const text = toStr(x); const cuts = [...text.matchAll(re)].slice(0, n - 1); let last = 0; list = cuts.map((c) => { const piece = text.slice(last, c.index); last = c.index + c[0].length; return piece; }); list.push(text.slice(last)); } } return list.filter((p) => p !== undefined); }; return asList(a).flatMap(parts); }
      case "join": return asList(a).map(toStr).join(toStr(b));
      case "contains": return asList(a).some((x) => equal(x, b, cs)); case "notcontains": return !asList(a).some((x) => equal(x, b, cs));
      case "in": return asList(b).some((x) => equal(x, a, cs)); case "notin": return !asList(b).some((x) => equal(x, a, cs));
      case "is": case "isnot": { const t = b.typeLiteral ?? b.name ?? toStr(b); return isType(a, t) === (op === "is"); }
      case "as": { try { return castTo(a, b.typeLiteral ?? b.name ?? toStr(b)); } catch { return null; } }
      case "f": return formatString(a, asList(b));
      case "band": return toNum(a) & toNum(b); case "bor": return toNum(a) | toNum(b); case "bxor": return toNum(a) ^ toNum(b); case "shl": return toNum(a) << toNum(b); case "shr": return toNum(a) >> toNum(b);
      case "xor": return truthy(a) !== truthy(b);
      default: throw new PSError(`Unsupported operator -${op}`);
    }
  }
  index(obj, index) {
    if (obj === null || obj === undefined) throw new PSError("Cannot index into a null array.", "NullArray");
    if (obj instanceof PSHash) return Array.isArray(index) ? index.map((k) => hashGet(obj, k) ?? null) : hashGet(obj, index) ?? null;
    if (Array.isArray(index)) return index.map((i) => this.index(obj, i));
    if (typeof obj === "string") { let i = toNum(index); if (i < 0) i += obj.length; return obj[i] === undefined ? null : new PSChar(obj[i]); }
    if (Array.isArray(obj)) { let i = toNum(index); if (i < 0) i += obj.length; return i >= 0 && i < obj.length ? obj[i] : null; }
    if (obj instanceof RegexMatch) return this.member({ t: "member", obj: { t: "lit" } }, null, obj, toStr(index));
    if (typeof obj.index === "function") return obj.index(index);
    if (obj instanceof PSObj) return getProp(obj, toStr(index)) ?? null;
    if (toNum(index, false) === 0) return obj;
    throw new PSError(`Unable to index into an object of type "${typeOf(obj)}".`);
  }
  member(e, scope, preset, presetName) {
    const obj = preset !== undefined ? preset : this.expr(e.obj, scope); const name = presetName ?? (typeof e.name === "string" ? e.name : toStr(this.expr(e.name, scope)));
    if (e.isStatic || obj?.typeLiteral) { if (!obj?.typeLiteral) throw new PSError("Static members are reached with [Type]::Member."); return staticMember(obj.typeLiteral, name, null); }
    return getMember(obj, name);
  }
  call(e, scope) {
    const name = typeof e.name === "string" ? e.name : toStr(this.expr(e.name, scope)); const args = e.args.map((a) => this.expr(a, scope));
    const target = this.expr(e.obj, scope);
    if (target?.typeLiteral) return staticMember(target.typeLiteral, name, args);
    if (target?.cls && e.obj.t === "paren") { // ([Parent]$this).Method() runs the parent's version
      const inner = e.obj.v.t === "pipeline" && e.obj.v.elements.length === 1 ? e.obj.v.elements[0] : e.obj.v;
      const as = inner.t === "cast" ? this.types.get(inner.type.toLowerCase()) : null; const v = as?.isInstance(target) ? as.call(target, name, args) : undefined;
      if (v !== undefined) return v;
    }
    return callMethod(target, name, args, this);
  }
}

export const numeric = (n) => (Number.isFinite(n) && Math.abs(n) > Number.MAX_SAFE_INTEGER && Number.isInteger(n) ? n : n);
const makeHash = (pairs) => { const h = new PSHash(); for (const [k, v] of pairs) hashSet(h, k, v); return h; };
export { makeHash };
const errorMatches = (e, type) => { const t = type.toLowerCase().replace(/^system\./, "").replace(/^management\.automation\./, ""); const kind = e.kind.toLowerCase(); 
  if (e.thrown?.cls) return t === "exception" || e.thrown.cls.chain().flatMap((c) => [c.name, c.baseName || ""]).some((x) => x.toLowerCase().replace(/^system\./, "") === t);
  if (e.thrown?.isException) return t === "exception" || t.split(".").pop() === kind || (t === "argumentexception" && kind.startsWith("argument"));
  return t === "exception" || t === "runtimeexception" || kind.includes(t.split(".").pop()) || (t.includes("itemnotfound") && kind.includes("itemnotfound")) || (t.includes("filenotfound") && kind.includes("itemnotfound")) || (t.includes("dividebyzero") && /divide/i.test(e.message)) || (t.includes("argument") && kind.includes("argument")) || (t.includes("format") && kind.includes("format")) || (t.includes("invalidoperation") && kind.includes("invalidoperation")); };
export const errorRecord = (e) => {
  const thrown = e.thrown?.isException ? e.thrown : null; const exc = thrown || makeObj([["Message", e.message], ["GetType", null]], `System.${e.kind}`); if (!thrown) exc.toStr = () => e.message;
  const rec = makeObj([["Exception", exc], ["CategoryInfo", makeObj([["Category", e.kind]])], ["FullyQualifiedErrorId", e.kind], ["TargetObject", e.target ?? e.thrown ?? null], ["InvocationInfo", makeObj([["ScriptLineNumber", R?.line ?? 0]])]], "System.Management.Automation.ErrorRecord");
  rec.toStr = () => e.message; rec.isErrorRecord = true; rec.error = e; return rec;
};
const isType = (v, t) => {
  const n = t.toLowerCase().replace(/^system\./, "");
  const own = R?.types.get(n); if (own) return own.isInstance(v);
  if (v?.isException && isExceptionName(n)) return n === "exception" || (!v.cls && v.type.toLowerCase().endsWith(n));
  switch (n) { case "string": return typeof v === "string"; case "int": case "int32": case "long": case "int64": return Number.isInteger(v); case "double": case "decimal": return typeof v === "number"; case "bool": case "boolean": return typeof v === "boolean"; case "array": case "object[]": return Array.isArray(v); case "hashtable": case "collections.hashtable": return v instanceof PSHash; case "pscustomobject": case "psobject": return v instanceof PSObj; case "datetime": return v instanceof PSDate; case "timespan": return v instanceof PSSpan; case "scriptblock": return v instanceof ScriptBlock; case "version": return v instanceof PSVersion; case "uri": return v instanceof PSUri; case "valuetype": return typeof v === "number" || typeof v === "boolean"; case "object": return v !== null; default: return typeOf(v).toLowerCase().endsWith(n); }
};

/* ---------- members and methods ---------- */
export function getMember(obj, name) {
  const lower = name.toLowerCase();
  if (obj === null || obj === undefined) return lower === "count" ? 0 : null;
  if (lower === "count" && ["string", "number", "boolean"].includes(typeof obj)) return 1;
  if (obj instanceof PSHash) { if (obj.m.has(keyOf(name))) return hashGet(obj, name); if (lower === "count") return obj.m.size; if (lower === "keys") return [...obj.m.values()].map((x) => x.key); if (lower === "values") return [...obj.m.values()].map((x) => x.value); return null; }
  if (obj instanceof PSObj) { if (obj.props.has(lower)) return getProp(obj, name); if (obj.getMember) { const v = obj.getMember(lower); if (v !== undefined) return v; } if (lower === "psobject") return makeObj([["Properties", [...obj.props.values()].map((p) => makeObj([["Name", p.name], ["Value", p.value]]))]]); return null; }
  if (Array.isArray(obj)) { if (lower === "count" || lower === "length") return obj.length; if (lower === "rank") return 1; return collapse(obj.flatMap((x) => asList(getMember(x, name)))); } // member enumeration
  if (typeof obj === "string") { if (lower === "length") return obj.length; return null; }
  if (obj instanceof RegexMatch) { const { m } = obj; switch (lower) { case "value": return m[0]; case "index": return m.index; case "length": return m[0].length; case "success": return true; case "groups": { const group = (name, v, at) => { const o = makeObj([["Name", name], ["Value", v ?? ""], ["Success", v !== undefined], ["Index", at]]); o.toStr = () => v ?? ""; return o; }; const groups = m.map((g, i) => group(String(i), g, i === 0 ? m.index : 0)); for (const [k, v] of Object.entries(m.groups || {})) groups.push(group(k, v, 0)); const list = groups; list.index = (k) => (typeof k === "number" ? groups[k] : groups.find((g) => getProp(g, "Name").toLowerCase() === toStr(k).toLowerCase())); return new GroupList(groups); } default: return null; } }
  if (obj instanceof ScriptBlock) return null;
  if (typeof obj === "number" || typeof obj === "boolean") return null;
  if (obj.getMember) { const v = obj.getMember(lower); return v === undefined ? null : v; }
  return null;
}
class GroupList extends PSObj { constructor(groups) { super("System.Text.RegularExpressions.GroupCollection"); this.groups = groups; } index(k) { return typeof k === "number" ? this.groups[k] ?? null : this.groups.find((g) => getProp(g, "Name").toLowerCase() === toStr(k).toLowerCase()) ?? null; } getMember(n) { if (n === "count") return this.groups.length; return this.index(n); } toStr() { return "System.Text.RegularExpressions.GroupCollection"; } }
const sbCall = (interp, sb, value, args = []) => interp.invoke(sb, args, { dollar: value });
const STRING_METHODS = {
  toupper: (s) => s.toUpperCase(), tolower: (s) => s.toLowerCase(), toupperinvariant: (s) => s.toUpperCase(), tolowerinvariant: (s) => s.toLowerCase(), tostring: (s) => s, trim: (s, c) => (!c.length ? s.trim() : trimChars(s, trimSet(c), true, true)), trimstart: (s, c) => (!c.length ? s.replace(/^\s+/, "") : trimChars(s, trimSet(c), true, false)), trimend: (s, c) => (!c.length ? s.replace(/\s+$/, "") : trimChars(s, trimSet(c), false, true)),
  split: (s, args) => { const seps = args.filter((a) => typeof a === "string" || Array.isArray(a)).flatMap(asList).map(toStr); const remove = args.some((a) => toStr(a) === "RemoveEmptyEntries" || a === 1); if (!seps.length) return s.split(/\s/); const re = new RegExp(seps.map((x) => (x.length > 1 && args.length === 1 && !Array.isArray(args[0]) ? escapeRegex(x) : [...x].map(escapeRegex).join("|"))).join("|")); let parts = s.split(re); if (remove) parts = parts.filter(Boolean); return parts; },
  replace: (s, [a, b]) => s.split(toStr(a)).join(toStr(b)), contains: (s, [a]) => s.includes(toStr(a)), startswith: (s, [a, mode]) => (toStr(mode).includes("IgnoreCase") ? s.toLowerCase().startsWith(toStr(a).toLowerCase()) : s.startsWith(toStr(a))), endswith: (s, [a, mode]) => (toStr(mode).includes("IgnoreCase") ? s.toLowerCase().endsWith(toStr(a).toLowerCase()) : s.endsWith(toStr(a))),
  indexof: (s, [a, from]) => s.indexOf(toStr(a), from ?? 0), lastindexof: (s, [a]) => s.lastIndexOf(toStr(a)), substring: (s, [a, n]) => { if (a > s.length || (n !== undefined && a + n > s.length)) throw new PSError(`Exception calling "Substring" with "${n === undefined ? 1 : 2}" argument(s): "Index and length must refer to a location within the string."`, "ArgumentOutOfRange"); return n === undefined ? s.slice(a) : s.substr(a, n); },
  padleft: (s, [n, c = " "]) => s.padStart(n, toStr(c)), padright: (s, [n, c = " "]) => s.padEnd(n, toStr(c)), tochararray: (s) => [...s].map((c) => new PSChar(c)), chars: (s, [i]) => new PSChar(s[i]), insert: (s, [i, t]) => s.slice(0, i) + toStr(t) + s.slice(i), remove: (s, [i, n]) => (n === undefined ? s.slice(0, i) : s.slice(0, i) + s.slice(i + n)),
  equals: (s, [a]) => s === toStr(a), compareto: (s, [a]) => order(s, a, true), gettype: () => makeObj([["Name", "String"], ["FullName", "System.String"]]), getenumerator: (s) => [...s], normalize: (s) => s.normalize(), isnormalized: () => true, gethashcode: (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 0)
};
const trimSet = (args) => args.flatMap((a) => asList(a)).map(toStr).join("");
const trimChars = (s, chars, left, right) => { let a = 0; let b = s.length; if (left) while (a < b && chars.includes(s[a])) a += 1; if (right) while (b > a && chars.includes(s[b - 1])) b -= 1; return s.slice(a, b); };
export function callMethod(obj, name, args, interp) {
  const lower = name.toLowerCase();
  if (obj === null || obj === undefined) throw new PSError(`You cannot call a method on a null-valued expression.`, "InvokeMethodOnNull");
  if (obj.cls) { const v = obj.cls.call(obj, name, args); if (v !== undefined) return v; }
  if (typeof obj === "string" && STRING_METHODS[lower]) return STRING_METHODS[lower](obj, args);
  if (lower === "tostring") { if (typeof obj === "number" && args.length) return formatValue(obj, toStr(args[0])); if (obj instanceof PSDate && args.length) return obj.format(toStr(args[0])); if (Array.isArray(obj)) return "System.Object[]"; return toStr(obj); }
  if (lower === "gettype") return makeObj([["Name", typeOf(obj).split(".").pop()], ["FullName", typeOf(obj)]]);
  if (lower === "equals") return equal(obj, args[0]);
  if (obj instanceof ScriptBlock && lower === "invoke") return collapse(interp.invoke(obj, args));
  if (obj instanceof ScriptBlock && lower === "getnewclosure") { // a copy of the variables it can see now
    const own = new Scope(interp.global); const chain = []; for (let s = obj.scope; s; s = s.parent) chain.unshift(s);
    for (const s of chain) { for (const [k, v] of s.vars) own.vars.set(k, { ...v }); for (const [k, v] of s.funcs) own.funcs.set(k, v); }
    return new ScriptBlock(obj.node, own, obj.text);
  }
  if (obj instanceof ScriptBlock && lower === "invokereturnasis") return collapse(interp.invoke(obj, args));
  if (Array.isArray(obj)) {
    switch (lower) {
      case "where": { const [sb, mode, n] = args; let out = obj.filter((x) => truthy(collapse(sbCall(interp, sb, x)))); if (/first/i.test(toStr(mode))) out = out.slice(0, n ?? 1); if (/last/i.test(toStr(mode))) out = out.slice(-(n ?? 1)); return out; }
      case "foreach": { const [f, ...rest] = args; if (f instanceof ScriptBlock) return obj.flatMap((x) => sbCall(interp, f, x)); return obj.map((x) => (rest.length ? callMethod(x, toStr(f), rest, interp) : getMember(x, toStr(f)))); }
      case "contains": return obj.some((x) => equal(x, args[0], true)); case "indexof": return obj.findIndex((x) => equal(x, args[0], true));
      case "add": if (!obj.resizable) throw new PSError(`Exception calling "Add" with "1" argument(s): "Collection was of a fixed size."`, "NotSupportedException"); obj.push(args[0]); return obj.resizable === "List" ? undefined : obj.length - 1;
      case "addrange": obj.push(...asList(args[0])); return undefined; case "remove": { const i = obj.findIndex((x) => equal(x, args[0], true)); if (i >= 0) obj.splice(i, 1); return obj.resizable === "List" ? i >= 0 : undefined; } case "removeat": obj.splice(args[0], 1); return undefined; case "insert": obj.splice(args[0], 0, args[1]); return undefined; case "clear": obj.length = 0; return undefined;
      case "toarray": return [...obj]; case "sort": obj.sort(sortCompare); return undefined; case "reverse": obj.reverse(); return undefined; case "getenumerator": return obj; case "clone": return [...obj];
      default: return collapse(obj.map((x) => callMethod(x, name, args, interp)));
    }
  }
  if (obj instanceof PSHash) {
    switch (lower) {
      case "add": if (obj.m.has(keyOf(args[0]))) throw new PSError(`Exception calling "Add" with "2" argument(s): "Item has already been added. Key in dictionary: '${toStr(args[0])}'  Key being added: '${toStr(args[0])}'"`, "ArgumentException"); hashSet(obj, args[0], args[1]); return undefined;
      case "containskey": case "contains": return obj.m.has(keyOf(args[0])); case "containsvalue": return [...obj.m.values()].some((x) => equal(x.value, args[0]));
      case "remove": obj.m.delete(keyOf(args[0])); return undefined; case "clear": obj.m.clear(); return undefined; case "clone": { const h = new PSHash(obj.ordered); for (const [k, v] of obj.m) h.m.set(k, { ...v }); return h; }
      case "getenumerator": return [...obj.m.values()].map(({ key, value }) => { const o = makeObj([["Name", key], ["Key", key], ["Value", value]], "System.Collections.DictionaryEntry"); o.view = ["Name", "Value"]; return o; });
      default:
    }
  }
  if (obj instanceof RegexMatch && lower === "nextmatch") return null;
  if (obj && obj.callMethod) { const v = obj.callMethod(lower, args, interp); if (v !== undefined) return v; }
  if (obj instanceof PSObj) { const m = getProp(obj, name); if (m instanceof ScriptBlock) return collapse(interp.invoke(m, args, { self: obj })); }
  if (typeof obj === "number") { if (lower === "compareto") return Math.sign(obj - toNum(args[0])); }
  throw new PSError(`Method invocation failed because [${typeOf(obj)}] does not contain a method named '${name}'.`, "MethodNotFound");
}

/* ---------- cmdlet parameter binding ---------- */
// The one parameter each of these cannot do without.
const NEEDS = { ...Object.fromEntries(["Get-Content", "Set-Content", "Add-Content", "Clear-Content", "Test-Path", "Get-Item", "Remove-Item", "Copy-Item", "Move-Item", "Rename-Item", "Resolve-Path", "Join-Path", "Split-Path", "Get-FileHash", "Import-Csv"].map((name) => [name, "Path"])), "Select-String": "Pattern", "Out-File": "FilePath", "Invoke-Command": "ScriptBlock", "Get-Command": undefined };
function bindCmdlet(cmdlet, args) {
  const p = {}; const positional = []; const names = cmdlet.params;
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a && typeof a === "object" && "param" in a) {
      const want = a.param.toLowerCase(); const alias = cmdlet.aliases?.[want];
      const match = alias || names.find((n) => n.name.toLowerCase() === want) || names.filter((n) => n.name.toLowerCase().startsWith(want)).at(0)?.name;
      const common = { ea: "ErrorAction", erroraction: "ErrorAction", errorvariable: "ErrorVariable", ev: "ErrorVariable", verbose: "Verbose", outvariable: "OutVariable", whatif: "WhatIf", confirm: "Confirm", force: "Force" }[want];
      const spec = names.find((n) => n.name === (match?.name ?? match)); const key = spec?.name ?? common ?? (cmdlet.open ? a.param : undefined);
      if (!key) throw new PSError(`A parameter cannot be found that matches parameter name '${a.param}'.`, "ParameterBindingException", { command: cmdlet.name });
      if (a.value !== undefined) p[key] = a.value;
      else if (spec?.switch || ["Verbose", "WhatIf", "Confirm", "Force"].includes(key)) p[key] = true;
      else { const next = args[i + 1]; if (next === undefined || (next && typeof next === "object" && "param" in next)) throw new PSError(`Missing an argument for parameter '${key}'. Specify a parameter of type 'System.Object' and try again.`, "ParameterBindingException"); p[key] = next; i += 1; }
      continue;
    }
    positional.push(a);
  }
  for (const n of names.filter((x) => x.pos !== undefined).sort((x, y) => x.pos - y.pos)) if (!(n.name in p) && positional.length) p[n.name] = n.rest ? positional.splice(0) : positional.shift();
  if (positional.length) { if (cmdlet.extra) p[cmdlet.extra] = positional; else throw new PSError(`A positional parameter cannot be found that accepts argument '${toStr(positional[0])}'.`, "ParameterBindingException", { command: cmdlet.name }); }
  return p;
}

/* ---------- entry point ---------- */
export function runPowerShell({ code, files = {}, args = [], env = {}, stdin = "", tail = "", steps, trace = false }) {
  const output = new Output(); const vfs = files instanceof VFS ? files : new VFS(files);
  const interp = new Interp({ vfs, output, budget: new Budget(steps ?? 2_000_000), args, env }); R = interp; interp.script = interp.global; setHost(interp);
  interp.stdin = stdin ? stdin.replace(/\n$/, "").split("\n") : [];
  const out = new OutDefault(output); interp.out = out;
  let exit = 0; let error = null;
  const runText = (text, record, line) => {
    const body = new PsParser(text, line).parse(); if (record) interp.trace = new PowerShellTrace(body, interp, env);
    defineTypes(body, interp);
    for (const s of body) { try { interp.stmt(s, interp.global, (v) => out.push(v)); } finally { out.flush(); } }
  };
  const report = (message, line) => { error = { ...placeOf(line, "main.ps1"), message }; try { out.flush(); output.write(`${message}\n`, "err"); } catch { /* output is full */ } };
  try { runText(code, trace); if (tail) { interp.trace?.testsStart(interp.global.vars.keys()); runText(tail, false, TEST_LINE); } }
  catch (e) {
    if (e instanceof TraceFull) exit = 0; // the recording stops there, and says so
    else if (e instanceof Flow) exit = e.kind === "exit" ? e.value : 0;
    else if (e instanceof PSError) { exit = 1; const where = e.command ? `${e.command}: ` : e.thrown !== undefined ? "Exception: " : ""; report(`${where}${e.message}`, interp.line); error.message = `Line ${error.line}: ${where}${e.message}`; }
    else if (e instanceof PsSyntax) { exit = 1; report(`ParserError: line ${e.line}: ${e.message}`, e.line); }
    else if (e instanceof LimitError) { exit = 1; report(e.message, interp.line); error.limit = true; }
    else if (outOfStack(e)) { exit = 1; report("The script failed due to call depth overflow.", interp.line); }
    else if (isBug(e)) { exit = 1; report("This line was given a value it cannot use.", interp.line); }
    else throw e;
  }
  return { stdout: output.stdout, stderr: output.stderr, log: output.log, exit, error, vfs, trace: interp.trace?.finish(interp.global, output.size, error && !error.limit && interp.trace.here ? error.line : 0) };
}
export { Scope, Flow };
