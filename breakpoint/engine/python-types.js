// Python values and the operations on them: repr, equality, ordering, hashing,
// arithmetic and string formatting.
//   int -> number or BigInt   float -> PyFloat   str -> string   list -> Array

export class PyFloat { constructor(v) { this.v = v; } }
export class PyBytes { constructor(b) { this.b = b; } }
export class PyByteArray extends PyBytes {}
export class PyTuple { constructor(a, fields = null, name = "tuple") { this.a = a; this.fields = fields; this.name = name; } }
export class PyDict { constructor(kind = "dict") { this.m = new Map(); this.kind = kind; this.factory = null; } }
export class PySet { constructor(frozen = false) { this.m = new Map(); this.frozen = frozen; } }
export class PyNative { constructor(name, fn) { this.name = name; this.fn = fn; } }
export class PyBound { constructor(self, fn) { this.self = self; this.fn = fn; } }
export class PyModule { constructor(name, d = {}) { this.name = name; this.d = new Map(Object.entries(d)); } }
export class PyIter { constructor(it, kind = "iterator") { this.it = it; this.kind = kind; this.peeked = []; } }
export class PySlice { constructor(lower, upper, step) { Object.assign(this, { lower, upper, step }); } }
export class PyFunc { constructor(node, scope, defaults) { this.node = node; this.name = node.name; this.scope = scope; this.defaults = defaults; this.owner = null; } }
export class PyClass {
  constructor(name, bases = [], d = new Map()) {
    this.name = name; this.bases = bases; this.d = d;
    this.mro = [this]; // depth-first, keeping the last duplicate: enough for teaching code
    for (const base of bases) for (const cls of base.mro) { this.mro = this.mro.filter((c) => c !== cls); this.mro.push(cls); }
  }
  find(name) { for (const cls of this.mro) if (cls.d.has(name)) return cls.d.get(name); return undefined; }
  isSub(other) { return this.mro.includes(other); }
}
let nextId = 1;
export class PyInst { constructor(cls) { this.cls = cls; this.d = new Map(); this.id = nextId++; } }
// Library objects (files, regex matches, datetimes...). Subclasses supply
// `type`, `get(name)` and any of repr/str/key/lt/iter/binary/truthy/enter/exit.
export class PyObj { get(name) { return this.attrs?.[name]; } }

/* ---------- exceptions ---------- */
export const EXC = {};
const defineExc = (name, base) => { EXC[name] = new PyClass(name, base ? [EXC[base]] : []); };
defineExc("BaseException"); defineExc("Exception", "BaseException"); defineExc("SystemExit", "BaseException"); defineExc("KeyboardInterrupt", "BaseException");
for (const [name, base] of Object.entries({
  ArithmeticError: "Exception", ZeroDivisionError: "ArithmeticError", OverflowError: "ArithmeticError", AssertionError: "Exception", AttributeError: "Exception",
  EOFError: "Exception", ImportError: "Exception", ModuleNotFoundError: "ImportError", LookupError: "Exception", IndexError: "LookupError", KeyError: "LookupError",
  NameError: "Exception", UnboundLocalError: "NameError", OSError: "Exception", FileNotFoundError: "OSError", PermissionError: "OSError", FileExistsError: "OSError",
  IsADirectoryError: "OSError", NotADirectoryError: "OSError", TimeoutError: "OSError", ConnectionError: "OSError", RuntimeError: "Exception", NotImplementedError: "RuntimeError", RecursionError: "RuntimeError",
  MemoryError: "Exception", StopIteration: "Exception", TypeError: "Exception", ValueError: "Exception", UnicodeError: "ValueError", UnicodeDecodeError: "UnicodeError", UnicodeEncodeError: "UnicodeError"
})) defineExc(name, base);
EXC.IOError = EXC.OSError;
export const FROZEN = new PyClass("FrozenInstanceError", [EXC.AttributeError]);

export class PyError extends Error {
  constructor(value) { super("python exception"); this.value = value; this.line = 0; }
}
export const makeExc = (cls, ...args) => { const e = new PyInst(cls); e.d.set("args", new PyTuple(args)); return e; };
export const raise = (kind, ...args) => { throw new PyError(makeExc(typeof kind === "string" ? EXC[kind] : kind, ...args)); };

// The interpreter registers itself here so values can call back into
// user-defined methods such as __eq__ and __str__.
export const host = { call: null };
export const callMethod = (self, name, ...args) => {
  const fn = self.cls.find(name);
  return fn === undefined ? undefined : { value: host.call(new PyBound(self, fn), args) };
};

/* ---------- types ---------- */
export const isInt = (v) => typeof v === "number" || typeof v === "bigint" || typeof v === "boolean";
export const isNum = (v) => isInt(v) || v instanceof PyFloat;
export const norm = (big) => (big >= -9007199254740991n && big <= 9007199254740991n ? Number(big) : big);
const int = (v) => (typeof v === "boolean" ? Number(v) : v);
export const toNum = (v) => (v instanceof PyFloat ? v.v : Number(v));
export const typeName = (v) => {
  if (v === null || v === undefined) return "NoneType";
  if (typeof v === "boolean") return "bool";
  if (isInt(v)) return "int";
  if (typeof v === "string") return "str";
  if (Array.isArray(v)) return "list";
  if (v instanceof PyFloat) return "float";
  if (v instanceof PyBytes) return v instanceof PyByteArray ? "bytearray" : "bytes";
  if (v instanceof PyTuple) return v.name;
  if (v instanceof PyDict) return v.kind;
  if (v instanceof PySet) return v.frozen ? "frozenset" : "set";
  if (v instanceof PyInst) return v.cls.name;
  if (v instanceof PyClass) return "type";
  if (v instanceof PyFunc) return "function";
  if (v instanceof PyBound) return "method";
  if (v instanceof PyNative) return v.isType ? "type" : "builtin_function_or_method";
  if (v instanceof PyModule) return "module";
  if (v instanceof PyIter) return v.kind;
  return v.type || "object";
};

/* ---------- hashing: a string key per value, so Map keeps insertion order ---------- */
export const key = (v) => {
  if (v === null || v === undefined) return "N";
  if (typeof v === "string") return `s${v}`;
  if (isInt(v)) return `n${int(v)}`;
  if (v instanceof PyFloat) return `n${v.v}`;
  if (v instanceof PyTuple) return `t(${v.a.map((x) => { const k = key(x); return `${k.length}:${k}`; }).join(",")})`;
  if (v instanceof PyBytes && !(v instanceof PyByteArray)) return `b${Array.from(v.b).join(",")}`;
  if (v instanceof PySet && v.frozen) return `z${[...v.m.keys()].sort().join("|")}`;
  if (Array.isArray(v) || v instanceof PyDict || v instanceof PySet || v instanceof PyByteArray) return raise("TypeError", `unhashable type: '${typeName(v)}'`);
  if (v instanceof PyInst) { const own = v.cls.find("__hash__") && callMethod(v, "__hash__"); return own ? `h${v.cls.name}${key(own.value)}` : `i${v.id}`; }
  if (v instanceof PyObj && v.key) return `o${v.type}${v.key()}`;
  if (!v.hashId) Object.defineProperty(v, "hashId", { value: nextId++ });
  return `f${v.hashId}`;
};
export const dictGet = (d, k) => d.m.get(key(k))?.[1];
export const dictHas = (d, k) => d.m.has(key(k));
export const dictSet = (d, k, v) => { const h = key(k); const entry = d.m.get(h); if (entry) entry[1] = v; else d.m.set(h, [k, v]); };
export const makeDict = (pairs = []) => { const d = new PyDict(); for (const [k, v] of pairs) dictSet(d, k, v); return d; };
export const makeSet = (items = [], frozen = false) => { const s = new PySet(frozen); for (const v of items) { const h = key(v); if (!s.m.has(h)) s.m.set(h, v); } return s; };

/* ---------- repr and str ---------- */
export const floatRepr = (v) => {
  if (Number.isNaN(v)) return "nan";
  if (!Number.isFinite(v)) return v > 0 ? "inf" : "-inf";
  if (Object.is(v, -0)) return "-0.0";
  const abs = Math.abs(v);
  if (abs !== 0 && (abs >= 1e16 || abs < 1e-4)) return v.toExponential().replace(/e([+-])(\d)$/, "e$10$2");
  const text = String(v);
  return /[.e]/.test(text) ? text : `${text}.0`;
};
const strRepr = (s) => {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  const body = s.replace(/[\\\n\r\t\x00-\x1f\x7f]/g, (ch) => ({ "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t" }[ch] || `\\x${ch.charCodeAt(0).toString(16).padStart(2, "0")}`));
  return quote + (quote === "'" ? body.replaceAll("'", "\\'") : body) + quote;
};
const bytesRepr = (bytes) => {
  let body = "";
  for (const b of bytes) body += b === 92 ? "\\\\" : b === 10 ? "\\n" : b === 13 ? "\\r" : b === 9 ? "\\t" : b >= 32 && b < 127 ? String.fromCharCode(b) : `\\x${b.toString(16).padStart(2, "0")}`;
  return body.includes("'") && !body.includes('"') ? `b"${body}"` : `b'${body.replaceAll("'", "\\'")}'`;
};
let depth = 0;
export const repr = (v) => {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (isInt(v)) return String(v);
  if (typeof v === "string") return strRepr(v);
  if (v instanceof PyFloat) return floatRepr(v.v);
  if (v instanceof PyBytes) return v instanceof PyByteArray ? `bytearray(${bytesRepr(v.b)})` : bytesRepr(v.b);
  depth += 1;
  try {
    if (depth > 60) return "[...]";
    if (Array.isArray(v)) return `[${v.map(repr).join(", ")}]`;
    if (v instanceof PyTuple) return v.fields ? `${v.name}(${v.fields.map((f, i) => `${f}=${repr(v.a[i])}`).join(", ")})` : `(${v.a.map(repr).join(", ")}${v.a.length === 1 ? "," : ""})`;
    if (v instanceof PyDict) {
      const entries = v.kind === "Counter" ? [...v.m.values()].sort((a, b) => toNum(b[1]) - toNum(a[1])) : [...v.m.values()];
      const body = `{${entries.map(([k, x]) => `${repr(k)}: ${repr(x)}`).join(", ")}}`;
      if (v.kind === "Counter") return v.m.size ? `Counter(${body})` : "Counter()";
      if (v.kind === "defaultdict") return `defaultdict(${v.factory ? repr(v.factory) : "None"}, ${body})`;
      return v.kind === "OrderedDict" ? `OrderedDict(${body})` : body;
    }
    if (v instanceof PySet) { const body = `{${[...v.m.values()].map(repr).join(", ")}}`; return v.frozen ? (v.m.size ? `frozenset(${body})` : "frozenset()") : v.m.size ? body : "set()"; }
    if (v instanceof PyInst) {
      const own = callMethod(v, "__repr__"); if (own) return own.value;
      if (v.cls.isSub(EXC.BaseException)) return `${v.cls.name}(${v.d.get("args").a.map(repr).join(", ")})`;
      return `<__main__.${v.cls.name} object at 0x${(0x7f0000000000 + v.id * 48).toString(16)}>`;
    }
    if (v instanceof PyClass) return v.cls === "builtin" || Object.values(EXC).includes(v) ? `<class '${v.name}'>` : `<class '__main__.${v.name}'>`;
    if (v instanceof PyFunc) return `<function ${v.name} at 0x7f00000a1b20>`;
    if (v instanceof PyNative) return v.isType ? `<class '${v.name}'>` : `<built-in function ${v.name}>`;
    if (v instanceof PyModule) return `<module '${v.name}'>`;
    if (v instanceof PyIter) return `<${v.kind} object at 0x7f00000c3d40>`;
    if (v instanceof PyBound) return `<bound method ${v.fn.name}>`;
    return v.repr ? v.repr() : `<${v.type || "object"} object>`;
  } finally { depth -= 1; }
};
export const str = (v) => {
  if (typeof v === "string") return v;
  if (v instanceof PyInst) {
    const own = callMethod(v, "__str__"); if (own) return own.value;
    if (v.cls.isSub(EXC.BaseException) && !v.cls.find("__repr__")) {
      if (v.d.has("text")) return v.d.get("text");
      const { a } = v.d.get("args");
      return a.length === 1 ? (v.cls.isSub(EXC.KeyError) ? repr(a[0]) : str(a[0])) : a.length ? repr(new PyTuple(a)) : "";
    }
  }
  if (v instanceof PyObj && v.str) return v.str();
  return repr(v);
};

/* ---------- truth, equality, order ---------- */
export const truthy = (v) => {
  if (v === null || v === undefined || v === false || v === 0 || v === 0n || v === "") return false;
  if (v instanceof PyFloat) return v.v !== 0;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof PyTuple) return v.a.length > 0;
  if (v instanceof PyDict || v instanceof PySet) return v.m.size > 0;
  if (v instanceof PyBytes) return v.b.length > 0;
  if (v instanceof PyInst) {
    const own = callMethod(v, "__bool__") || callMethod(v, "__len__");
    return own ? truthy(own.value) : true;
  }
  return v.truthy ? v.truthy() : true;
};
const sameItems = (a, b) => a.length === b.length && a.every((x, i) => eq(x, b[i]));
export const eq = (a, b) => {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (isNum(a) && isNum(b)) {
    if (typeof a === "bigint" || typeof b === "bigint") return a instanceof PyFloat || b instanceof PyFloat ? toNum(a) === toNum(b) : BigInt(int(a)) === BigInt(int(b));
    return toNum(a) === toNum(b);
  }
  if (typeof a === "string" || typeof b === "string") return false;
  if (Array.isArray(a)) return Array.isArray(b) && sameItems(a, b);
  if (a instanceof PyTuple) return b instanceof PyTuple && sameItems(a.a, b.a);
  if (a instanceof PyBytes) return b instanceof PyBytes && a.b.length === b.b.length && a.b.every((x, i) => x === b.b[i]);
  if (a instanceof PyDict) return b instanceof PyDict && a.m.size === b.m.size && [...a.m].every(([h, [, v]]) => b.m.has(h) && eq(v, b.m.get(h)[1]));
  if (a instanceof PySet) return b instanceof PySet && a.m.size === b.m.size && [...a.m.keys()].every((h) => b.m.has(h));
  if (a instanceof PyInst) { const own = callMethod(a, "__eq__", b); return own ? truthy(own.value) : false; }
  if (a instanceof PyObj && b instanceof PyObj && a.key && b.key) return a.type === b.type && a.key() === b.key();
  return false;
};
// `>` and `<=` arrive here the other way round.
const notOrdered = (a, b, op) => { const [x, y] = op === ">" || op === "<=" ? [b, a] : [a, b]; return raise("TypeError", `'${op}' not supported between instances of '${typeName(x)}' and '${typeName(y)}'`); };
export const lt = (a, b, op = "<") => {
  if (isNum(a) && isNum(b)) return (a instanceof PyFloat ? a.v : a) < (b instanceof PyFloat ? b.v : b);
  if (typeof a === "string" && typeof b === "string") return a < b;
  const pair = Array.isArray(a) && Array.isArray(b) ? [a, b] : a instanceof PyTuple && b instanceof PyTuple ? [a.a, b.a] : a instanceof PyBytes && b instanceof PyBytes ? [[...a.b], [...b.b]] : null;
  if (pair) {
    const [x, y] = pair;
    for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (!eq(x[i], y[i])) return lt(x[i], y[i], op);
    return x.length < y.length;
  }
  if (a instanceof PySet && b instanceof PySet) return a.m.size < b.m.size && [...a.m.keys()].every((h) => b.m.has(h));
  if (a instanceof PyInst) { const own = callMethod(a, "__lt__", b); if (own) return truthy(own.value); }
  if (b instanceof PyInst) { const own = callMethod(b, "__gt__", a); if (own) return truthy(own.value); }
  if (a instanceof PyObj && b instanceof PyObj && a.type === b.type && a.order) return a.order() < b.order();
  return notOrdered(a, b, op);
};
export const compare = (op, a, b) => {
  switch (op) {
    case "==": return eq(a, b);
    case "!=": return !eq(a, b);
    case "<": return lt(a, b, op);
    case ">": return lt(b, a, op);
    default:
      if (a instanceof PySet && b instanceof PySet) return eq(a, b) || (op === "<=" ? lt(a, b) : lt(b, a));
      if (a instanceof PyInst) { const own = callMethod(a, op === "<=" ? "__le__" : "__ge__", b); if (own) return truthy(own.value); }
      if (isNum(a) && isNum(b) && (Number.isNaN(toNum(a)) || Number.isNaN(toNum(b)))) return false;
      return op === "<=" ? !lt(b, a, op) : !lt(a, b, op);
  }
};
export const sortValues = (items, keyFn = null, reverse = false) => {
  const keyed = items.map((value) => ({ value, k: keyFn ? keyFn(value) : value }));
  if (reverse) keyed.reverse();
  keyed.sort((x, y) => (lt(x.k, y.k) ? -1 : lt(y.k, x.k) ? 1 : 0));
  if (reverse) keyed.reverse();
  return keyed.map((entry) => entry.value);
};

/* ---------- arithmetic ---------- */
const floor = (a, b) => { const q = a / b; return (a % b !== 0n) && ((a < 0n) !== (b < 0n)) ? q - 1n : q; };
const intOp = (op, a, b) => {
  const x = int(a); const y = int(b);
  if (typeof x === "number" && typeof y === "number") {
    const r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : undefined;
    if (r !== undefined && Number.isSafeInteger(r)) return r + 0;
    if ((op === "//" || op === "%") && y !== 0) return op === "//" ? Math.floor(x / y) + 0 : x - y * Math.floor(x / y) + 0;
    if (Math.abs(x) < 2 ** 31 && Math.abs(y) < 2 ** 31) { if (op === "&") return x & y; if (op === "|") return x | y; if (op === "^") return x ^ y; }
  }
  const p = BigInt(x); const q = BigInt(y);
  switch (op) {
    case "+": return norm(p + q);
    case "-": return norm(p - q);
    case "*": return norm(p * q);
    case "//": if (!q) raise("ZeroDivisionError", "integer division or modulo by zero"); return norm(floor(p, q));
    case "%": if (!q) raise("ZeroDivisionError", "integer modulo by zero"); return norm(p - q * floor(p, q));
    case "**": if (q > 100000n) raise("OverflowError", "exponent too large for this game"); return q < 0n ? new PyFloat(Number(p) ** Number(q)) : norm(p ** q);
    case "&": return norm(p & q);
    case "|": return norm(p | q);
    case "^": return norm(p ^ q);
    case "<<": if (q < 0n) raise("ValueError", "negative shift count"); if (q > 100000n) raise("OverflowError", "shift too large"); return norm(p << q);
    case ">>": if (q < 0n) raise("ValueError", "negative shift count"); return norm(p >> q);
    default: return undefined;
  }
};
const repeat = (value, times) => {
  const n = Math.max(0, Number(times));
  const size = typeof value === "string" ? value.length : value instanceof PyTuple ? value.a.length : value instanceof PyBytes ? value.b.length : value.length;
  if (size * n > 20_000_000) raise("OverflowError", "result too large for this game");
  if (typeof value === "string") return value.repeat(n);
  if (value instanceof PyBytes) { const out = new Uint8Array(size * n); for (let i = 0; i < n; i += 1) out.set(value.b, i * size); return new PyBytes(out); }
  const items = []; for (let i = 0; i < n; i += 1) items.push(...(value instanceof PyTuple ? value.a : value));
  return value instanceof PyTuple ? new PyTuple(items) : items;
};
const isSeq = (v) => typeof v === "string" || Array.isArray(v) || v instanceof PyTuple || v instanceof PyBytes;
const DUNDER = { "+": "add", "-": "sub", "*": "mul", "/": "truediv", "//": "floordiv", "%": "mod", "**": "pow", "&": "and", "|": "or", "^": "xor", "<<": "lshift", ">>": "rshift", "@": "matmul" };
export const binary = (op, a, b) => {
  if (isInt(a) && isInt(b)) {
    if (typeof a === "boolean" && typeof b === "boolean" && "&|^".includes(op)) return op === "&" ? a && b : op === "|" ? a || b : a !== b;
    if (op === "/") { if (!Number(b)) raise("ZeroDivisionError", "division by zero"); return new PyFloat(Number(a) / Number(b)); }
    const result = intOp(op, a, b); if (result !== undefined) return result;
  } else if (isNum(a) && isNum(b)) {
    const x = toNum(a); const y = toNum(b);
    switch (op) {
      case "+": return new PyFloat(x + y);
      case "-": return new PyFloat(x - y);
      case "*": return new PyFloat(x * y);
      case "/": if (!y) raise("ZeroDivisionError", "float division by zero"); return new PyFloat(x / y);
      case "//": if (!y) raise("ZeroDivisionError", "float floor division by zero"); return new PyFloat(Math.floor(x / y));
      case "%": if (!y) raise("ZeroDivisionError", "float modulo"); return new PyFloat(x - y * Math.floor(x / y));
      case "**": return new PyFloat(x ** y);
      default:
    }
  }
  if (op === "%" && typeof a === "string") return percentFormat(a, b);
  if (op === "+") {
    if (typeof a === "string" && typeof b === "string") return a + b;
    if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
    if (a instanceof PyTuple && b instanceof PyTuple) return new PyTuple([...a.a, ...b.a]);
    if (a instanceof PyBytes && b instanceof PyBytes) { const out = new Uint8Array(a.b.length + b.b.length); out.set(a.b); out.set(b.b, a.b.length); return a instanceof PyByteArray ? new PyByteArray(out) : new PyBytes(out); }
  }
  if (op === "*") { if (isSeq(a) && isInt(b)) return repeat(a, b); if (isInt(a) && isSeq(b)) return repeat(b, a); }
  if (a instanceof PySet && b instanceof PySet) {
    const pick = (from, test) => makeSet([...from.m].filter(([h]) => test(h)).map(([, v]) => v), a.frozen);
    if (op === "&") return pick(a, (h) => b.m.has(h));
    if (op === "-") return pick(a, (h) => !b.m.has(h));
    if (op === "|") return makeSet([...a.m.values(), ...b.m.values()], a.frozen);
    if (op === "^") return makeSet([...pick(a, (h) => !b.m.has(h)).m.values(), ...pick(b, (h) => !a.m.has(h)).m.values()], a.frozen);
  }
  if (a instanceof PyDict && b instanceof PyDict) {
    if (a.kind === "Counter" && b.kind === "Counter" && "+-&|".includes(op)) {
      const out = new PyDict("Counter");
      for (const [k] of [...a.m.values(), ...b.m.values()]) {
        const x = toNum(dictGet(a, k) ?? 0); const y = toNum(dictGet(b, k) ?? 0);
        const n = op === "+" ? x + y : op === "-" ? x - y : op === "&" ? Math.min(x, y) : Math.max(x, y);
        if (n > 0) dictSet(out, k, n);
      }
      return out;
    }
    if (op === "|") return makeDict([...a.m.values(), ...b.m.values()]);
  }
  if (a instanceof PyInst) { const own = callMethod(a, `__${DUNDER[op]}__`, b); if (own) return own.value; }
  if (b instanceof PyInst) { const own = callMethod(b, `__r${DUNDER[op]}__`, a); if (own) return own.value; }
  for (const side of [a, b]) if (side instanceof PyObj && side.binary) { const own = side.binary(op, a, b); if (own !== undefined) return own; }
  if (op === "+" && typeof a === "string") return raise("TypeError", `can only concatenate str (not "${typeName(b)}") to str`);
  if (op === "+" && (Array.isArray(a) || a instanceof PyTuple)) return raise("TypeError", `can only concatenate ${typeName(a)} (not "${typeName(b)}") to ${typeName(a)}`);
  return raise("TypeError", `unsupported operand type(s) for ${op}${op === "**" ? " or pow()" : ""}: '${typeName(a)}' and '${typeName(b)}'`);
};

/* ---------- formatting ---------- */
const group = (digits, sep, size = 3) => digits.replace(new RegExp(`\\B(?=(?:[0-9a-fA-F]{${size}})+$)`, "g"), sep);
const fixed = (value, precision) => {
  if (Math.abs(value) < 1e21) return value.toFixed(precision);
  return `${BigInt(value)}${precision ? `.${"0".repeat(precision)}` : ""}`;
};
const exponent = (text) => text.replace(/e([+-])(\d)$/, "e$10$2");
const general = (value, precision) => {
  const p = precision || 1; const exp = value === 0 ? 0 : Math.floor(Math.log10(Math.abs(value)));
  const trim = (text) => (text.includes(".") ? text.replace(/\.?0+$/, "") : text);
  if (exp < -4 || exp >= p) { const [mantissa, e] = value.toExponential(p - 1).split("e"); return exponent(`${trim(mantissa)}e${e}`); }
  return trim(value.toFixed(Math.max(0, p - 1 - exp)));
};
export const format = (value, spec) => {
  if (value instanceof PyInst) { const own = callMethod(value, "__format__", spec); if (own) return own.value; }
  if (value instanceof PyObj && value.format && spec) return value.format(spec);
  if (!spec) return str(value);
  const m = spec.match(/^(?:([\s\S])?([<>=^]))?([ +-])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/);
  if (!m) return raise("ValueError", `Invalid format specifier '${spec}' for object of type '${typeName(value)}'`);
  let [, fill, align, sign, alt, zero, width, sep, precision, type] = m;
  let body; let prefix = ""; let negative = false;
  if (isNum(value) && typeof value !== "boolean" || (typeof value === "boolean" && type && type !== "s")) {
    if (type === "s") raise("ValueError", `Unknown format code 's' for object of type '${typeName(value)}'`);
    if (value instanceof PyFloat || (type && "eEfFgG%".includes(type))) {
      if (type && "bcdoxXn".includes(type)) raise("ValueError", `Unknown format code '${type}' for object of type 'float'`);
      let n = toNum(value); negative = n < 0 || Object.is(n, -0); n = Math.abs(n);
      const digits = precision === undefined ? 6 : Number(precision);
      if (!Number.isFinite(n)) body = Number.isNaN(n) ? "nan" : "inf";
      else if (type === "%") body = `${fixed(n * 100, digits)}%`;
      else if (type === "f" || type === "F") body = fixed(n, digits);
      else if (type === "e" || type === "E") body = exponent(n.toExponential(digits));
      else if (type === "g" || type === "G") body = general(n, digits);
      else body = precision === undefined ? floatRepr(n) : general(n, digits).replace(/^(\d+)$/, "$1.0");
      if (type === "E" || type === "G") body = body.toUpperCase();
      if (sep) body = body.replace(/^\d+/, (whole) => group(whole, sep));
    } else {
      if (precision !== undefined) raise("ValueError", "Precision not allowed in integer format specifier");
      let n = BigInt(int(value)); negative = n < 0n; if (negative) n = -n;
      if (type === "c") { body = String.fromCodePoint(Number(n)); }
      else {
        const radix = { b: 2, o: 8, x: 16, X: 16 }[type] || 10;
        body = n.toString(radix); if (type === "X") body = body.toUpperCase();
        if (alt && radix !== 10) prefix = `0${type}`;
        if (sep) body = group(body, sep, radix === 10 ? 3 : 4);
      }
    }
    prefix = (negative ? "-" : sign === "+" ? "+" : sign === " " ? " " : "") + prefix;
    if (zero && !align) { align = "="; fill = "0"; }
    align ||= ">";
  } else {
    if (type && type !== "s") raise("ValueError", `Unknown format code '${type}' for object of type '${typeName(value)}'`);
    if (typeof value !== "string" && !(typeof value === "boolean") && !(value instanceof PyObj && value.str)) raise("TypeError", `unsupported format string passed to ${typeName(value)}.__format__`);
    body = str(value); if (precision !== undefined) body = body.slice(0, Number(precision));
    if (zero && !fill) fill = "0";
    align ||= "<";
  }
  const gap = Math.max(0, Number(width || 0) - prefix.length - body.length); const fillWith = (fill || " ").repeat(gap);
  if (align === "=") return prefix + fillWith + body;
  if (align === "<") return prefix + body + fillWith;
  if (align === "^") return (fill || " ").repeat(Math.floor(gap / 2)) + prefix + body + (fill || " ").repeat(Math.ceil(gap / 2));
  return fillWith + prefix + body;
};
const percentFormat = (template, args) => {
  const list = args instanceof PyTuple ? args.a : [args]; let index = 0;
  const out = template.replace(/%(?:\((\w+)\))?([-+0 #]*)(\d+)?(?:\.(\d+))?([sdrifxXoeEgGc%])/g, (_, name, flags, width = "", precision, type) => {
    if (type === "%") return "%";
    if (name === undefined && index >= list.length) raise("TypeError", "not enough arguments for format string");
    const value = name === undefined ? list[index++] : dictGet(args, name);
    const left = flags.includes("-") ? "<" : ">";
    if (type === "s" || type === "r") return format(type === "r" ? repr(value) : str(value), `${left}${width}${precision === undefined ? "" : `.${precision}`}`);
    if (!isNum(value)) raise("TypeError", `%${type} format: a real number is required, not ${typeName(value)}`);
    const numeric = type === "d" || type === "i" ? (value instanceof PyFloat ? Math.trunc(value.v) : value) : value;
    return format(numeric, `${flags.includes("-") ? "<" : ""}${flags.includes("+") ? "+" : ""}${flags.includes("0") && !flags.includes("-") ? "0" : ""}${width}${precision === undefined || type === "d" ? "" : `.${precision}`}${type === "i" ? "d" : type}`);
  });
  if (index < list.length && !(args instanceof PyDict)) raise("TypeError", "not all arguments converted during string formatting");
  return out;
};

