// A small Python 3 interpreter: tree-walking, no eval, enough of the language
// and standard library for the Breakpoint levels. Statements run as JS
// generators so `yield` works; expressions are plain recursive functions.
import { Budget, LimitError, Output, TEST_LINE, VFS, fromUtf8, isBug, outOfStack, placeOf, utf8 } from "./common.js?v=bp12";
import { PySyntax, parse } from "./python-parser.js?v=bp12";
import { Trace } from "./python-trace.js?v=bp12";
import { TraceFull } from "./trace.js?v=bp12";
import {
  EXC, FROZEN, PyBound, PyByteArray, PyBytes, PyClass, PyDict, PyError, PyFloat, PyFunc, PyInst, PyIter, PyModule, PyNative, PyObj, PySet, PySlice, PyTuple,
  binary, callMethod, compare, dictGet, dictHas, dictSet, eq, format, host, isInt, isNum, key, lt, makeDict, makeExc, makeSet, norm, raise, repr, sortValues, str, toNum, truthy, typeName
} from "./python-types.js?v=bp12";
import { loadModule, setLiteralParser, urlAttribute } from "./python-modules.js?v=bp12";

const BREAK = Symbol("break"); const CONTINUE = Symbol("continue");
class Returned { constructor(value) { this.value = value; } }

class Scope {
  constructor(parent, kind, locals = null) { this.vars = new Map(); this.parent = parent; this.kind = kind; this.locals = locals; this.outside = null; }
}

let I = null; // the running interpreter

/* ---------- iteration ---------- */
export function iterate(v) {
  if (v instanceof PyIter) return v;
  if (typeof v === "string") return new PyIter(v[Symbol.iterator](), "str_iterator");
  if (Array.isArray(v)) return new PyIter((function* walk() { for (let i = 0; i < v.length; i += 1) yield v[i]; })(), "list_iterator");
  if (v instanceof PyTuple) return new PyIter(v.a[Symbol.iterator](), "tuple_iterator");
  if (v instanceof PyDict || v instanceof PySet) {
    const { size } = v.m; const what = v instanceof PyDict ? "dictionary" : "Set";
    return new PyIter((function* walk() {
      for (const entry of v.m.values()) { yield v instanceof PyDict ? entry[0] : entry; if (v.m.size !== size) raise("RuntimeError", `${what} changed size during iteration`); }
    })(), "dict_keyiterator");
  }
  if (v instanceof PyBytes) return new PyIter(Array.from(v.b)[Symbol.iterator](), "bytes_iterator");
  if (v instanceof PyInst) {
    const own = callMethod(v, "__iter__");
    if (own) return own.value === v ? new PyIter(instanceWalk(v)) : iterate(own.value);
  }
  if (v instanceof PyClass && v.members) return new PyIter(v.members[Symbol.iterator](), "generator");
  if (v instanceof PyObj && v.iter) return new PyIter(v.iter(), v.type);
  return raise("TypeError", `'${typeName(v)}' object is not iterable`);
}
function* instanceWalk(inst) {
  for (;;) {
    try { yield callMethod(inst, "__next__").value; }
    catch (error) { if (error instanceof PyError && error.value.cls?.isSub(EXC.StopIteration)) return; throw error; }
  }
}
export const advance = (iter) => { I.budget.tick(); return iter.peeked.length ? { value: iter.peeked.shift(), done: false } : iter.it.next(); };
export const toList = (v) => {
  if (Array.isArray(v)) return [...v];
  const iter = iterate(v); const out = [];
  for (let step = advance(iter); !step.done; step = advance(iter)) out.push(step.value);
  return out;
};
export const native = (name, fn, names = []) => {
  // `names` lets keyword arguments land in positional slots
  const wrapped = new PyNative(name, (args, kw) => {
    const all = [...args];
    for (const [k, v] of Object.entries(kw || {})) {
      const at = names.indexOf(k);
      if (at < 0) raise("TypeError", `${name}() got an unexpected keyword argument '${k}'`);
      all[at] = v;
    }
    return fn(...all);
  });
  return wrapped;
};
const typeObj = (name, fn) => { const t = new PyNative(name, fn); t.isType = true; return t; };
const none = (v) => v === undefined || v === null;
export const needStr = (v, where) => (typeof v === "string" ? v : raise("TypeError", `${where}: expected str, got ${typeName(v)}`));
export const toIndex = (v) => (isInt(v) ? Number(v) : raise("TypeError", `'${typeName(v)}' object cannot be interpreted as an integer`));
const clampSlice = (length, s) => {
  const step = none(s.step) ? 1 : toIndex(s.step);
  if (!step) raise("ValueError", "slice step cannot be zero");
  const fix = (v, dflt) => { if (none(v)) return dflt; const n = toIndex(v); return n < 0 ? Math.max(n + length, step < 0 ? -1 : 0) : Math.min(n, step < 0 ? length - 1 : length); };
  return [fix(s.lower, step < 0 ? length - 1 : 0), fix(s.upper, step < 0 ? -1 : length), step];
};
const sliceOf = (items, s) => {
  const [start, stop, step] = clampSlice(items.length, s);
  if (step === 1) return items.slice(start, Math.max(start, stop));
  const out = []; for (let i = start; step > 0 ? i < stop : i > stop; i += step) out.push(items[i]);
  return typeof items === "string" ? out.join("") : items instanceof Uint8Array ? Uint8Array.from(out) : out;
};

/* ---------- indexing ---------- */
export function getItem(obj, index) {
  if (index instanceof PySlice) {
    if (typeof obj === "string" || Array.isArray(obj)) return sliceOf(obj, index);
    if (obj instanceof PyTuple) return new PyTuple(sliceOf(obj.a, index));
    if (obj instanceof PyBytes) return new (obj instanceof PyByteArray ? PyByteArray : PyBytes)(sliceOf(obj.b, index));
  }
  if (obj instanceof PyDict) {
    const entry = obj.m.get(key(index)); if (entry) return entry[1];
    if (obj.kind === "Counter") return 0;
    if (obj.kind === "defaultdict" && obj.factory) { const value = call(obj.factory, []); dictSet(obj, index, value); return value; }
    return raise("KeyError", index);
  }
  const items = obj instanceof PyTuple ? obj.a : obj instanceof PyBytes ? obj.b : typeof obj === "string" || Array.isArray(obj) ? obj : null;
  if (items) {
    const name = obj instanceof PyTuple ? "tuple" : typeof obj === "string" ? "string" : typeName(obj);
    if (!isInt(index)) raise("TypeError", `${name} ind${name === "string" ? "ices must be integers, not" : "ices must be integers or slices, not"} ${name === "string" ? `'${typeName(index)}'` : typeName(index)}`);
    let at = Number(index); if (at < 0) at += items.length;
    if (at < 0 || at >= items.length) raise("IndexError", `${name} index out of range`);
    return items[at];
  }
  if (obj instanceof PyInst) { const own = callMethod(obj, "__getitem__", index); if (own) return own.value; }
  if (obj instanceof PyClass && obj.members) return obj.members.find((m) => m.d.get("name") === index) ?? raise("KeyError", index);
  if (obj instanceof PyObj && obj.item) return obj.item(index);
  return raise("TypeError", `'${typeName(obj)}' object is not subscriptable`);
}
export function setItem(obj, index, value) {
  if (obj instanceof PyDict) { dictSet(obj, index, value); return; }
  if (Array.isArray(obj)) {
    if (index instanceof PySlice) { const [start, stop] = clampSlice(obj.length, index); obj.splice(start, Math.max(0, stop - start), ...toList(value)); return; }
    let at = toIndex(index); if (at < 0) at += obj.length;
    if (at < 0 || at >= obj.length) raise("IndexError", "list assignment index out of range");
    obj[at] = value; return;
  }
  if (obj instanceof PyByteArray) {
    if (index instanceof PySlice) { const [start, stop] = clampSlice(obj.b.length, index); obj.b = Uint8Array.from([...obj.b.slice(0, start), ...toList(value), ...obj.b.slice(Math.max(start, stop))]); return; }
    let at = toIndex(index); if (at < 0) at += obj.b.length;
    if (at < 0 || at >= obj.b.length) raise("IndexError", "bytearray index out of range");
    obj.b[at] = byteValue(value); return;
  }
  if (obj instanceof PyInst) { const own = callMethod(obj, "__setitem__", index, value); if (own) return; }
  if (obj instanceof PyObj && obj.setItem) { obj.setItem(index, value); return; }
  raise("TypeError", `'${typeName(obj)}' object does not support item assignment`);
}
const byteValue = (v) => { const n = toIndex(v); return n < 0 || n > 255 ? raise("ValueError", "byte must be in range(0, 256)") : n; };
function delItem(obj, index) {
  if (obj instanceof PyDict) { if (!obj.m.delete(key(index))) raise("KeyError", index); return; }
  if (Array.isArray(obj)) {
    if (index instanceof PySlice) { const [start, stop] = clampSlice(obj.length, index); obj.splice(start, Math.max(0, stop - start)); return; }
    let at = toIndex(index); if (at < 0) at += obj.length;
    if (at < 0 || at >= obj.length) raise("IndexError", "list assignment index out of range");
    obj.splice(at, 1); return;
  }
  if (obj instanceof PyByteArray) { const items = [...obj.b]; delItem(items, index); obj.b = Uint8Array.from(items); return; }
  if (obj instanceof PyInst) { const own = callMethod(obj, "__delitem__", index); if (own) return; }
  raise("TypeError", `'${typeName(obj)}' object doesn't support item deletion`);
}
export function contains(box, item) {
  if (typeof box === "string") return typeof item === "string" ? box.includes(item) : raise("TypeError", `'in <string>' requires string as left operand, not ${typeName(item)}`);
  if (box instanceof PyDict || box instanceof PySet) return box.m.has(key(item));
  if (box instanceof PyBytes && item instanceof PyBytes) return Array.from(box.b, (b) => String.fromCharCode(b)).join("").includes(Array.from(item.b, (b) => String.fromCharCode(b)).join(""));
  if (box instanceof PyInst) { const own = callMethod(box, "__contains__", item); if (own) return truthy(own.value); }
  if (box instanceof PyObj && box.contains) return box.contains(item);
  return toList(box).some((x) => eq(x, item));
}

/* ---------- attributes ---------- */
const tableFor = (v) => {
  if (typeof v === "string") return STR;
  if (Array.isArray(v)) return LIST;
  if (v instanceof PyDict) return DICT;
  if (v instanceof PySet) return SET;
  if (v instanceof PyTuple) return TUPLE;
  if (v instanceof PyBytes) return v instanceof PyByteArray ? BYTEARRAY : BYTES;
  if (isInt(v)) return INT;
  if (v instanceof PyFloat) return FLOAT;
  return null;
};
export function getAttr(obj, name, fallback) {
  const missing = (text) => (fallback !== undefined ? fallback : raise("AttributeError", text));
  if (obj instanceof PyInst) {
    const own = obj.d.get(name);
    if (own !== undefined) return own;
    const found = obj.cls.find(name);
    if (found instanceof PyFunc) return new PyBound(obj, found);
    if (found instanceof PyObj && found.type === "property") return call(found.getter, [obj]);
    if (found instanceof PyObj && found.type === "staticmethod") return found.fn;
    if (found instanceof PyObj && found.type === "classmethod") return new PyBound(obj.cls, found.fn);
    if (found !== undefined) return found;
    if (name === "__class__") return obj.cls;
    if (name === "__dict__") return makeDict(obj.d);
    if (name === "__doc__") return null;
    if (obj.cls.find("__getattr__") && !name.startsWith("__")) return callMethod(obj, "__getattr__", name).value;
    return missing(`'${obj.cls.name}' object has no attribute '${name}'`);
  }
  if (obj instanceof PyClass) {
    const found = obj.find(name);
    if (found instanceof PyObj && found.type === "staticmethod") return found.fn;
    if (found instanceof PyObj && found.type === "classmethod") return new PyBound(obj, found.fn);
    if (found !== undefined) return found;
    if (name === "__name__" || name === "__qualname__") return obj.name;
    if (name === "__doc__") return null;
    if (name === "__mro__") return new PyTuple([...obj.mro, BUILTINS.object]);
    if (name === "__bases__") return new PyTuple(obj.bases.length ? obj.bases : [BUILTINS.object]);
    if (name === "__members__" && obj.members) return makeDict(obj.members.map((m) => [m.d.get("name"), m]));
    if (name === "__init__") return new PyNative("__init__", (args) => { args[0].d.set("args", new PyTuple(args.slice(1))); return null; });
    return missing(`type object '${obj.name}' has no attribute '${name}'`);
  }
  if (obj instanceof PyModule) return obj.d.has(name) ? obj.d.get(name) : missing(`module '${obj.name}' has no attribute '${name}'`);
  if (obj instanceof PyTuple && obj.fields) {
    const at = obj.fields.indexOf(name); if (at >= 0) return obj.a[at];
    if (name === "_asdict") return native("_asdict", () => makeDict(obj.fields.map((f, i) => [f, obj.a[i]])));
    if (name === "_replace") return new PyNative("_replace", (_, kw) => new PyTuple(obj.fields.map((f, i) => (f in kw ? kw[f] : obj.a[i])), obj.fields, obj.name));
    if (name === "_fields") return new PyTuple(obj.fields);
  }
  const urlPart = urlAttribute(obj, name); if (urlPart) return urlPart.value;
  if (obj instanceof PyNative && obj.isType) {
    if (name === "__name__") return obj.name;
    if (obj.statics && name in obj.statics) return obj.statics[name];
    const table = { str: STR, list: LIST, dict: DICT, set: SET, bytes: BYTES, int: INT, tuple: TUPLE }[obj.name];
    if (table && Object.hasOwn(table, name)) return new PyNative(name, ([self, ...args], kw) => table[name](self, args, kw || {}));
  }
  if ((obj instanceof PyFunc || obj instanceof PyNative) && name === "__name__") return obj.name;
  if (obj instanceof PyFunc && name === "__doc__") return obj.node.body[0]?.type === "Expr" && obj.node.body[0].value.type === "Str" ? obj.node.body[0].value.value : null;
  if (name === "__class__") return BUILTINS.type.fn([obj]);
  const table = tableFor(obj);
  if (table && Object.hasOwn(table, name)) return new PyNative(name, (args, kw) => table[name](obj, args, kw || {}));
  if (obj instanceof PyObj) { const value = obj.get(name); if (value !== undefined) return value; }
  return missing(`'${typeName(obj)}' object has no attribute '${name}'`);
}

/* ---------- calling ---------- */
export function call(fn, args = [], kw = {}) {
  I.budget.tick();
  if (fn instanceof PyNative) return fn.fn(args, kw) ?? null;
  if (fn instanceof PyBound) return call(fn.fn, [fn.self, ...args], kw);
  if (fn instanceof PyFunc) return callFunc(fn, args, kw);
  if (fn instanceof PyClass) return instantiate(fn, args, kw);
  if (fn instanceof PyInst && fn.cls.find("__call__")) return call(new PyBound(fn, fn.cls.find("__call__")), args, kw);
  if (fn instanceof PyObj && fn.call) return fn.call(args, kw) ?? null;
  return raise("TypeError", `'${typeName(fn)}' object is not callable`);
}
host.call = call;

// An enum's plain class attributes become its members.
function finishEnum(cls) {
  cls.members = [];
  for (const [name, raw] of [...cls.d]) {
    if (name.startsWith("_") || raw instanceof PyFunc || raw instanceof Marker) continue;
    const value = raw instanceof PyObj && raw.type === "auto" ? Number(cls.members.at(-1)?.d.get("value") ?? 0) + 1 : raw;
    const twin = cls.members.find((m) => eq(m.d.get("value"), value)); if (twin) { cls.d.set(name, twin); continue; }
    const member = new PyInst(cls); member.d.set("name", name).set("value", value); cls.members.push(member); cls.d.set(name, member);
  }
}
const isAbstract = (v) => Boolean(v?.abstract || v?.getter?.abstract || v?.fn?.abstract);
function instantiate(cls, args, kw) {
  if (cls.members) return cls.members.find((m) => eq(m.d.get("value"), args[0])) ?? raise("ValueError", `${repr(args[0])} is not a valid ${cls.name}`);
  if (cls.mro.some((c) => c.abstractBase)) {
    const gaps = [...new Set(cls.mro.flatMap((c) => [...c.d.keys()]))].filter((n) => isAbstract(cls.find(n))).sort();
    if (gaps.length) raise("TypeError", `Can't instantiate abstract class ${cls.name} without an implementation for abstract method${gaps.length > 1 ? "s" : ""} ${gaps.map((n) => `'${n}'`).join(", ")}`);
  }
  const inst = new PyInst(cls);
  if (cls.isSub(EXC.BaseException)) inst.d.set("args", new PyTuple(args));
  const init = cls.find("__init__");
  if (init) call(new PyBound(inst, init), args, kw);
  else if ((args.length || Object.keys(kw).length) && !cls.isSub(EXC.BaseException)) raise("TypeError", `${cls.name}() takes no arguments`);
  return inst;
}

function bindArgs(fn, args, kw) {
  const { params, name } = fn.node; const vars = new Map(); const extra = { ...kw };
  const positional = params.filter((p) => p.kind === "pos"); const star = params.find((p) => p.kind === "args");
  if (args.length > positional.length && !star) {
    const required = positional.filter((p) => !p.default).length;
    raise("TypeError", `${name}() takes ${required === positional.length ? "" : `from ${required} to `}${positional.length} positional argument${positional.length === 1 ? "" : "s"} but ${args.length} ${args.length === 1 ? "was" : "were"} given`);
  }
  positional.forEach((p, i) => { if (i < args.length) { if (p.name in extra) raise("TypeError", `${name}() got multiple values for argument '${p.name}'`); vars.set(p.name, args[i]); } });
  if (star) vars.set(star.name, new PyTuple(args.slice(positional.length)));
  const missing = [];
  for (const p of params) {
    if (p.kind !== "pos" && p.kind !== "kwonly") continue;
    if (vars.has(p.name)) continue;
    if (p.name in extra) { vars.set(p.name, extra[p.name]); delete extra[p.name]; }
    else if (fn.defaults.has(p.name)) vars.set(p.name, fn.defaults.get(p.name));
    else missing.push(p);
  }
  if (missing.length) {
    const list = missing.map((p) => `'${p.name}'`);
    raise("TypeError", `${name}() missing ${missing.length} required ${missing[0].kind === "pos" ? "positional" : "keyword-only"} argument${missing.length === 1 ? "" : "s"}: ${list.length > 1 ? `${list.slice(0, -1).join(", ")}${list.length > 2 ? "," : ""} and ${list.at(-1)}` : list[0]}`);
  }
  const rest = params.find((p) => p.kind === "kwargs");
  if (rest) vars.set(rest.name, makeDict(Object.entries(extra)));
  else if (Object.keys(extra).length) raise("TypeError", `${name}() got an unexpected keyword argument '${Object.keys(extra)[0]}'`);
  return vars;
}

function callFunc(fn, args, kw) {
  const scope = new Scope(fn.scope, "function", fn.node.locals);
  scope.vars = bindArgs(fn, args, kw); scope.fn = fn; scope.self = args[0];
  if (fn.node.generator) {
    return new PyIter((function* run() { const result = yield* execBlock(fn.node.body, scope); return result instanceof Returned ? result.value : null; })(), "generator");
  }
  I.depth += 1;
  try {
    if (I.depth > 900) raise("RecursionError", "maximum recursion depth exceeded");
    const result = execBlock(fn.node.body, scope).next().value;
    return result instanceof Returned ? result.value : null;
  } finally { I.depth -= 1; }
}

/* ---------- names ---------- */
function lookup(name, scope) {
  for (let s = scope; s; s = s.parent) {
    if (s.kind === "class" && s !== scope) continue;
    if (s.vars.has(name)) return s.vars.get(name);
    if (s.locals?.has(name)) raise("UnboundLocalError", `cannot access local variable '${name}' where it is not associated with a value`);
  }
  if (Object.hasOwn(BUILTINS, name)) return BUILTINS[name];
  if (Object.hasOwn(EXC, name)) return EXC[name];
  return raise("NameError", `name '${name}' is not defined`);
}
function bindName(name, value, scope) {
  const where = scope.outside?.get(name) || scope;
  where.vars.set(name, value);
}
function assign(target, value, scope) {
  switch (target.type) {
    case "Name": bindName(target.name, value, scope); return;
    case "Attr": setAttr(evaluate(target.value, scope), target.name, value); return;
    case "Index": setItem(evaluate(target.value, scope), evaluate(target.index, scope), value); return;
    case "Slice": setItem(evaluate(target.value, scope), sliceNode(target, scope), value); return;
    default: {
      let values; try { values = toList(value); } catch (e) { if (e instanceof PyError && e.value?.cls === EXC.TypeError) raise("TypeError", `cannot unpack non-iterable ${typeName(value)} object`); throw e; }
      const { items } = target; const star = items.findIndex((t) => t.type === "Star");
      if (star < 0 ? values.length !== items.length : values.length < items.length - 1) {
        raise("ValueError", values.length > items.length ? `too many values to unpack (expected ${items.length})` : `not enough values to unpack (expected ${star < 0 ? "" : "at least "}${star < 0 ? items.length : items.length - 1}, got ${values.length})`);
      }
      if (star < 0) { items.forEach((t, i) => assign(t, values[i], scope)); return; }
      const tail = items.length - star - 1;
      items.slice(0, star).forEach((t, i) => assign(t, values[i], scope));
      assign(items[star].value, values.slice(star, values.length - tail), scope);
      items.slice(star + 1).forEach((t, i) => assign(t, values[values.length - tail + i], scope));
    }
  }
}
function setAttr(obj, name, value) {
  if (obj instanceof PyInst) {
    const found = obj.cls.find(name);
    if (found instanceof PyObj && found.type === "property") { if (!found.setter) raise("AttributeError", `property '${name}' of '${obj.cls.name}' object has no setter`); call(found.setter, [obj, value]); return; }
    if (obj.cls.frozen) raise(FROZEN, `cannot assign to field '${name}'`);
    obj.d.set(name, value);
  } else if (obj instanceof PyClass || obj instanceof PyModule) obj.d.set(name, value);
  else if (obj instanceof PyObj && obj.set) obj.set(name, value);
  else raise("AttributeError", `'${typeName(obj)}' object has no attribute '${name}'`);
}
const sliceNode = (node, scope) => new PySlice(node.lower && evaluate(node.lower, scope), node.upper && evaluate(node.upper, scope), node.step && evaluate(node.step, scope));

/* ---------- expressions ---------- */
const fstring = (parts, scope) => parts.map((part) => {
  if (typeof part === "string") return part;
  let value = evaluate(part.expr, scope);
  const spec = part.spec ? fstring(part.spec, scope) : "";
  if (part.conv === "r" || (part.debug && !part.conv && !part.spec)) value = repr(value); else if (part.conv === "s") value = str(value);
  return part.debug + format(value, spec);
}).join("");

function evalItems(items, scope) {
  const out = [];
  for (const item of items) if (item.type === "Star") out.push(...toList(evaluate(item.value, scope))); else out.push(evaluate(item, scope));
  return out;
}

function evaluate(node, scope) {
  I.budget.tick();
  switch (node.type) {
    case "Name": return lookup(node.name, scope);
    case "Const": case "Str": return node.value;
    case "Num": return node.float ? new PyFloat(Number(node.text)) : norm(BigInt(node.text.replace(/^0+(?=\d)/, "")));
    case "Bytes": return new PyBytes(Uint8Array.from(node.value, (ch) => ch.charCodeAt(0)));
    case "FStr": return fstring(node.parts, scope);
    case "List": return evalItems(node.items, scope);
    case "Tuple": return new PyTuple(evalItems(node.items, scope));
    case "Set": return makeSet(evalItems(node.items, scope));
    case "Dict": {
      const d = new PyDict();
      for (const entry of node.entries) {
        if (entry.spread) for (const [k, v] of evaluate(entry.spread, scope).m.values()) dictSet(d, k, v);
        else { const k = evaluate(entry.key, scope); dictSet(d, k, evaluate(entry.value, scope)); }
      }
      return d;
    }
    case "Attr": return getAttr(evaluate(node.value, scope), node.name);
    case "Index": return getItem(evaluate(node.value, scope), evaluate(node.index, scope));
    case "Slice": return getItem(evaluate(node.value, scope), sliceNode(node, scope));
    case "Call": {
      if (node.func.type === "Name" && node.func.name === "super" && !node.args.length) return superOf(scope);
      const fn = evaluate(node.func, scope); const args = []; const kw = {};
      for (const arg of node.args) {
        const value = evaluate(arg.value, scope);
        if (arg.kind === "pos") args.push(value); else if (arg.kind === "star") args.push(...toList(value));
        else if (arg.kind === "kw") kw[arg.name] = value; else for (const [k, v] of value.m.values()) kw[k] = v;
      }
      if (fn instanceof PyNative && fn.scoped) return fn.scoped(scope, args, kw);
      return call(fn, args, kw);
    }
    case "Bin": return binary(node.op, evaluate(node.left, scope), evaluate(node.right, scope));
    case "Unary": {
      const v = evaluate(node.value, scope);
      if (node.op === "-") { if (v instanceof PyFloat) return new PyFloat(-v.v); if (isInt(v)) return binary("-", 0, v); }
      if (node.op === "+" && isNum(v)) return v;
      if (node.op === "~" && isInt(v)) return binary("-", -1, v);
      return raise("TypeError", `bad operand type for unary ${node.op}: '${typeName(v)}'`);
    }
    case "Not": return !truthy(evaluate(node.value, scope));
    case "And": { const left = evaluate(node.left, scope); return truthy(left) ? evaluate(node.right, scope) : left; }
    case "Or": { const left = evaluate(node.left, scope); return truthy(left) ? left : evaluate(node.right, scope); }
    case "IfExp": return truthy(evaluate(node.test, scope)) ? evaluate(node.body, scope) : evaluate(node.orelse, scope);
    case "Compare": {
      let left = evaluate(node.left, scope);
      for (const { op, right: rightNode } of node.ops) {
        const right = evaluate(rightNode, scope);
        const ok = op === "in" ? contains(right, left) : op === "not in" ? !contains(right, left)
          : op === "is" ? same(left, right) : op === "is not" ? !same(left, right) : compare(op, left, right);
        if (!ok) return false;
        left = right;
      }
      return true;
    }
    case "Lambda": return makeFunc(node, scope);
    case "Walrus": { const value = evaluate(node.value, scope); let s = scope; while (s.kind === "comp") s = s.parent; bindName(node.name, value, s); return value; }
    case "Comp": return comprehension(node, scope);
    case "Star": return raise("TypeError", "can't use starred expression here");
    default: return raise("RuntimeError", "yield is only supported as its own statement or as 'x = yield value' in this game");
  }
}
const same = (a, b) => a === b || (a ?? null) === (b ?? null) || (a instanceof PyTuple && b instanceof PyTuple && !a.a.length && !b.a.length);

function comprehension(node, scope) {
  const inner = new Scope(scope, "comp");
  const firstIter = iterate(evaluate(node.clauses[0].iter, scope));
  function* walk(level) {
    if (level === node.clauses.length) { yield node.kind === "dict" ? [evaluate(node.item, inner), evaluate(node.val, inner)] : evaluate(node.item, inner); return; }
    const clause = node.clauses[level]; const iter = level ? iterate(evaluate(clause.iter, inner)) : firstIter;
    for (let step = advance(iter); !step.done; step = advance(iter)) {
      assign(clause.target, step.value, inner);
      if (clause.ifs.every((test) => truthy(evaluate(test, inner)))) yield* walk(level + 1);
    }
  }
  if (node.kind === "gen") return new PyIter(walk(0), "generator");
  const items = [...walk(0)];
  return node.kind === "list" ? items : node.kind === "set" ? makeSet(items) : makeDict(items);
}
const makeFunc = (node, scope) => {
  const defaults = new Map();
  for (const p of node.params) if (p.default) defaults.set(p.name, evaluate(p.default, scope));
  return new PyFunc(node, scope, defaults);
};
class SuperProxy extends PyObj {
  constructor(inst, owner) { super(); this.type = "super"; this.inst = inst; this.owner = owner; }
  get(name) {
    const isClass = this.inst instanceof PyClass; const { mro } = isClass ? this.inst : this.inst.cls;
    for (const cls of mro.slice(mro.indexOf(this.owner) + 1)) if (cls.d.has(name)) {
      const found = cls.d.get(name);
      return found.type === "classmethod" ? new PyBound(isClass ? this.inst : this.inst.cls, found.fn) : found.type === "property" ? call(found.getter, [this.inst]) : new PyBound(this.inst, found);
    }
    if (name === "__init__") return new PyNative("__init__", (args) => { if (this.inst.cls.isSub(EXC.BaseException)) this.inst.d.set("args", new PyTuple(args)); return null; });
    return undefined;
  }
}
function superOf(scope) {
  let s = scope; while (s && !s.fn?.owner) s = s.parent;
  return s ? new SuperProxy(s.self, s.fn.owner) : raise("RuntimeError", "super(): no arguments");
}

/* ---------- match patterns ---------- */
const SELF_MATCH = new Set(["int", "str", "float", "bool", "bytes", "bytearray", "list", "tuple", "dict", "set", "frozenset"]);
function matches(p, v, scope, found) {
  switch (p.type) {
    case "PatWild": return true;
    case "PatName": found.set(p.name, v); return true;
    case "PatValue": { const want = evaluate(p.value, scope); return p.value.type === "Const" ? same(v, want) : eq(v, want); }
    case "PatOr": return p.options.some((o) => { const own = new Map(); if (!matches(o, v, scope, own)) return false; own.forEach((x, k) => found.set(k, x)); return true; });
    case "PatAs": if (!matches(p.pattern, v, scope, found)) return false; found.set(p.name, v); return true;
    case "PatSeq": {
      const items = Array.isArray(v) ? v : v instanceof PyTuple ? v.a : null; if (!items) return false;
      const star = p.items.findIndex((i) => i.type === "PatStar");
      if (star < 0) return items.length === p.items.length && p.items.every((i, at) => matches(i, items[at], scope, found));
      const tail = p.items.length - star - 1; if (items.length < star + tail) return false;
      if (p.items[star].name) found.set(p.items[star].name, items.slice(star, items.length - tail));
      return p.items.slice(0, star).every((i, at) => matches(i, items[at], scope, found)) && p.items.slice(star + 1).every((i, at) => matches(i, items[items.length - tail + at], scope, found));
    }
    case "PatMap": {
      if (!(v instanceof PyDict)) return false; const keys = p.entries.map((e) => evaluate(e.key, scope));
      if (!p.entries.every((e, i) => dictHas(v, keys[i]) && matches(e.pattern, dictGet(v, keys[i]), scope, found))) return false;
      if (p.rest) found.set(p.rest, makeDict([...v.m.values()].filter(([k]) => !keys.some((x) => eq(x, k))))); return true;
    }
    default: { // PatClass
      const cls = evaluate(p.cls, scope); if (!typeMatches(v, cls)) return false;
      if (p.args.length === 1 && cls instanceof PyNative && SELF_MATCH.has(cls.name)) { if (!matches(p.args[0], v, scope, found)) return false; }
      else if (p.args.length) {
        const names = cls instanceof PyClass ? cls.find("__match_args__")?.a : null;
        if (!names || names.length < p.args.length) raise("TypeError", `${cls.name}() accepts ${names ? names.length : 0} positional sub-patterns (${p.args.length} given)`);
        if (!p.args.every((a, i) => matches(a, getAttr(v, names[i]), scope, found))) return false;
      }
      return p.kwargs.every(([name, a]) => { const x = getAttr(v, name, MISSING); return x !== MISSING && matches(a, x, scope, found); });
    }
  }
}
const MISSING = Symbol("missing");
const INPLACE = { "+": "iadd", "-": "isub", "*": "imul", "|": "ior", "&": "iand", "^": "ixor" };

/* ---------- statements ---------- */
function* execBlock(body, scope) {
  for (const node of body) { const signal = yield* exec(node, scope); if (signal !== undefined) return signal; }
  return undefined;
}
function* exec(node, scope) {
  I.budget.tick(); I.trace?.step(node, scope, I.output.size);
  try { return yield* run(node, scope); }
  catch (error) {
    if (outOfStack(error)) { const e = new PyError(makeExc(EXC.RecursionError, "maximum recursion depth exceeded")); e.line = node.line; throw e; }
    if (isBug(error)) { const e = new PyError(makeExc(EXC.TypeError, "this line was given a value it cannot use")); e.line = node.line; throw e; }
    if (error instanceof PyError && !error.line) { error.line = node.line; error.file = I.file; }
    throw error;
  }
}
function* valueOf(node, scope) { // an expression, or a yield standing in for one
  if (node.type === "Yield") { const sent = yield node.value ? evaluate(node.value, scope) : null; return sent ?? null; }
  if (node.type === "YieldFrom") {
    const iter = iterate(evaluate(node.value, scope)); let step = advance(iter);
    for (; !step.done; step = advance(iter)) yield step.value;
    return step.value ?? null;
  }
  return evaluate(node, scope);
}
function* loopBody(node, scope) { // undefined: carry on; BREAK or Returned: stop
  const signal = yield* execBlock(node.body, scope);
  return signal === CONTINUE ? undefined : signal;
}
function* run(node, scope) {
  switch (node.type) {
    case "Expr": { const value = yield* valueOf(node.value, scope); if (I.echo) I.last = value; return undefined; }
    case "Assign": { const value = yield* valueOf(node.value, scope); for (const t of node.targets) assign(t, value, scope); return undefined; }
    case "AnnAssign": {
      if (scope.kind === "class" && node.target.type === "Name") (scope.fields ||= []).push(node.target.name);
      if (node.value) assign(node.target, yield* valueOf(node.value, scope), scope);
      return undefined;
    }
    case "AugAssign": {
      const { target } = node; let read; let write;
      if (target.type === "Name") { read = lookup(target.name, scope); write = (v) => bindName(target.name, v, scope); }
      else {
        const obj = evaluate(target.value, scope);
        if (target.type === "Attr") { read = getAttr(obj, target.name); write = (v) => setAttr(obj, target.name, v); }
        else { const index = target.type === "Slice" ? sliceNode(target, scope) : evaluate(target.index, scope); read = getItem(obj, index); write = (v) => setItem(obj, index, v); }
      }
      const value = evaluate(node.value, scope);
      const inPlace = read instanceof PyInst && read.cls.find(`__${INPLACE[node.op]}__`);
      if (inPlace) write(call(new PyBound(read, inPlace), [value]));
      else if (read instanceof PyByteArray && node.op === "+") { read.b = Uint8Array.from([...read.b, ...toList(value)]); write(read); }
      else if (Array.isArray(read) && node.op === "+") { read.push(...toList(value)); write(read); }
      else if (read instanceof PySet && !read.frozen && value instanceof PySet && "|&-^".includes(node.op)) { const next = binary(node.op, read, value); read.m = next.m; write(read); }
      else if (read instanceof PyDict && node.op === "|") { for (const [k, v] of value.m.values()) dictSet(read, k, v); write(read); }
      else write(binary(node.op, read, value));
      return undefined;
    }
    case "If": { const met = truthy(evaluate(node.test, scope)); I.trace?.condition(node, scope, met); return yield* execBlock(met ? node.body : node.orelse, scope); }
    case "Match": {
      const subject = evaluate(node.subject, scope);
      for (const c of node.cases) {
        const found = new Map(); if (!matches(c.pattern, subject, scope, found)) continue;
        found.forEach((v, k) => bindName(k, v, scope));
        if (!c.guard || truthy(evaluate(c.guard, scope))) return yield* execBlock(c.body, scope);
      }
      return undefined;
    }
    case "While": {
      for (let met = truthy(evaluate(node.test, scope)); ; met = truthy(evaluate(node.test, scope))) {
        I.trace?.condition(node, scope, met); if (!met) break;
        const signal = yield* loopBody(node, scope); if (signal === BREAK) return undefined; if (signal) return signal;
        I.trace?.step(node, scope, I.output.size);
      }
      return yield* execBlock(node.orelse, scope);
    }
    case "For": {
      const iter = iterate(evaluate(node.iter, scope));
      for (let step = advance(iter); !step.done; step = advance(iter)) {
        assign(node.target, step.value, scope);
        const signal = yield* loopBody(node, scope); if (signal === BREAK) return undefined; if (signal) return signal;
        I.trace?.step(node, scope, I.output.size);
      }
      return yield* execBlock(node.orelse, scope);
    }
    case "Break": return BREAK;
    case "Continue": return CONTINUE;
    case "Pass": return undefined;
    case "Return": { const value = node.value ? evaluate(node.value, scope) : null; I.trace?.returned(node, scope, value); return new Returned(value); }
    case "Def": {
      let fn = makeFunc(node, scope); if (scope.kind === "class") fn.owner = scope.owner;
      for (const d of [...node.decorators].reverse()) fn = call(evaluate(d, scope), [fn]);
      bindName(node.name, fn, scope); return undefined;
    }
    case "Class": {
      const given = node.bases.map((b) => evaluate(b, scope)); const builtin = given.find((b) => b instanceof PyNative && SELF_MATCH.has(b.name));
      if (builtin) raise("TypeError", `this game's Python cannot subclass ${builtin.name}; keep one in an attribute instead`);
      const bases = given.filter((b) => b instanceof PyClass);
      const inner = new Scope(scope, "class"); const cls = new PyClass(node.name, bases, inner.vars);
      inner.owner = cls; yield* execBlock(node.body, inner); cls.fields = inner.fields || [];
      if (node.body[0]?.type === "Expr" && node.body[0].value.type === "Str") cls.d.set("__doc__", node.body[0].value.value);
      if (cls.mro.some((c) => c.enumBase)) finishEnum(cls);
      let value = cls; for (const d of [...node.decorators].reverse()) value = call(evaluate(d, scope), [value]);
      bindName(node.name, value, scope); return undefined;
    }
    case "Global": case "Nonlocal": {
      scope.outside ||= new Map();
      for (const name of node.names) {
        let s = scope.parent;
        if (node.type === "Global") while (s?.parent) s = s.parent; else while (s && !s.vars.has(name)) s = s.parent;
        scope.outside.set(name, s || scope);
      }
      return undefined;
    }
    case "Del": {
      const drop = (t) => {
        if (t.items) t.items.forEach(drop);
        else if (t.type === "Name") { lookup(t.name, scope); scope.vars.delete(t.name); }
        else if (t.type === "Attr") evaluate(t.value, scope).d.delete(t.name);
        else delItem(evaluate(t.value, scope), t.type === "Slice" ? sliceNode(t, scope) : evaluate(t.index, scope));
      };
      drop(node.target); return undefined;
    }
    case "Assert": if (!truthy(evaluate(node.test, scope))) raise("AssertionError", ...(node.msg ? [evaluate(node.msg, scope)] : [])); return undefined;
    case "Raise": {
      if (!node.exc) { if (!I.handling.length) raise("RuntimeError", "No active exception to reraise"); throw new PyError(I.handling.at(-1)); }
      let value = evaluate(node.exc, scope); if (value instanceof PyClass) value = instantiate(value, [], {});
      if (!(value instanceof PyInst) || !value.cls.isSub(EXC.BaseException)) raise("TypeError", "exceptions must derive from BaseException");
      if (node.cause) value.d.set("__cause__", evaluate(node.cause, scope));
      throw new PyError(value);
    }
    case "Import": for (const { name, as } of node.names) { const mod = importModule(name); bindName(as || name.split(".")[0], as ? mod : importModule(name.split(".")[0]), scope); } return undefined;
    case "ImportFrom": {
      const mod = importModule(node.module);
      if (node.names === "*") { for (const [k, v] of mod.d) if (!k.startsWith("_")) bindName(k, v, scope); return undefined; }
      for (const { name, as } of node.names) { if (!mod.d.has(name)) raise("ImportError", `cannot import name '${name}' from '${node.module}'`); bindName(as || name, mod.d.get(name), scope); }
      return undefined;
    }
    case "Try": return yield* tryStatement(node, scope);
    case "With": return yield* withStatement(node, scope, 0);
    default: return raise("RuntimeError", `unsupported statement ${node.type}`);
  }
}
const isCaught = (exc, kind) => (kind instanceof PyTuple ? kind.a.some((k) => isCaught(exc, k)) : kind instanceof PyClass ? exc.cls.isSub(kind) : raise("TypeError", "catching classes that do not inherit from BaseException is not allowed"));
function* tryStatement(node, scope) {
  let signal;
  try {
    try { signal = yield* execBlock(node.body, scope); if (signal === undefined) signal = yield* execBlock(node.orelse, scope); }
    catch (error) {
      if (!(error instanceof PyError)) throw error;
      const handler = node.handlers.find((h) => !h.kind || isCaught(error.value, evaluate(h.kind, scope)));
      if (!handler) throw error;
      I.trace?.caught(node, scope, error);
      if (handler.name) bindName(handler.name, error.value, scope);
      I.handling.push(error.value);
      try { signal = yield* execBlock(handler.body, scope); } finally { I.handling.pop(); if (handler.name) scope.vars.delete(handler.name); }
    }
  } finally {
    const last = yield* execBlock(node.final, scope);
    if (last !== undefined) signal = last; // eslint-disable-line no-unsafe-finally
  }
  return signal;
}
function* withStatement(node, scope, index) {
  if (index === node.items.length) return yield* execBlock(node.body, scope);
  const { context, target } = node.items[index]; const manager = evaluate(context, scope);
  const enter = getAttr(manager, "__enter__", null); const exit = getAttr(manager, "__exit__", null);
  if (!enter || !exit) raise("TypeError", `'${typeName(manager)}' object does not support the context manager protocol`);
  const value = call(enter, []); if (target) assign(target, value, scope);
  let signal;
  try { signal = yield* withStatement(node, scope, index + 1); }
  catch (error) {
    if (!(error instanceof PyError)) throw error;
    if (!truthy(call(exit, [error.value.cls, error.value, null]))) throw error;
    return undefined;
  }
  call(exit, [null, null, null]);
  return signal;
}

/* ---------- imports ---------- */
function importModule(name) {
  if (I.modules.has(name)) return I.modules.get(name);
  const path = `${name.replaceAll(".", "/")}.py`;
  let mod;
  if (I.vfs.isFile(path)) {
    const scope = new Scope(null, "module"); scope.vars.set("__name__", name);
    mod = new PyModule(name); mod.d = scope.vars; I.modules.set(name, mod);
    const before = I.file; I.file = path;
    try { execBlock(parse(I.vfs.read(path)), scope).next(); } finally { I.file = before; }
    return mod;
  }
  mod = loadModule(name, I);
  if (!mod) raise("ModuleNotFoundError", `No module named '${name}'`);
  I.modules.set(name, mod);
  return mod;
}

/* ---------- files ---------- */
export class PyFile extends PyObj {
  constructor(path, mode) {
    super(); this.type = mode.includes("b") ? "BufferedReader" : "TextIOWrapper"; this.path = path; this.mode = mode; this.pos = 0; this.closed = false; this.binary = mode.includes("b");
    const { vfs } = I;
    if (vfs.isDir(path)) throwOs("IsADirectoryError", 21, "Is a directory", path);
    if (/r/.test(mode)) { if (!vfs.isFile(path)) throwOs("FileNotFoundError", 2, "No such file or directory", path); }
    else if (mode.includes("x") && vfs.isFile(path)) throwOs("FileExistsError", 17, "File exists", path);
    else if (!mode.includes("a") || !vfs.isFile(path)) vfs.write(path, "");
  }
  text() { if (this.closed) raise("ValueError", "I/O operation on closed file."); if (!/[r+]/.test(this.mode)) raise("OSError", "not readable"); return I.vfs.read(this.path); }
  take(to) { const chunk = this.text().slice(this.pos, to); this.pos = to; return chunk; }
  wrap(text) { return this.binary ? new PyBytes(utf8(text)) : text; }
  line() { const text = this.text(); if (this.pos >= text.length) return null; const nl = text.indexOf("\n", this.pos); return this.take(nl < 0 ? text.length : nl + 1); }
  * iter() { for (let line = this.line(); line !== null; line = this.line()) yield this.wrap(line); }
  get(name) {
    switch (name) {
      case "read": return native(name, (n) => this.wrap(none(n) || n < 0 ? this.take(this.text().length) : this.take(this.pos + n)), ["size"]);
      case "readline": return native(name, () => this.wrap(this.line() ?? ""));
      case "readlines": return native(name, () => [...this.iter()]);
      case "write": return native(name, (data) => {
        if (this.closed) raise("ValueError", "I/O operation on closed file.");
        if (!/[wax+]/.test(this.mode)) raise("OSError", "not writable");
        if (this.binary ? !(data instanceof PyBytes) : typeof data !== "string") raise("TypeError", this.binary ? `a bytes-like object is required, not '${typeName(data)}'` : `write() argument must be str, not ${typeName(data)}`);
        const text = this.binary ? fromUtf8(data.b) : data; I.vfs.write(this.path, I.vfs.read(this.path) + text); return text.length;
      });
      case "writelines": return native(name, (lines) => { for (const line of toList(lines)) call(this.get("write"), [line]); });
      case "close": return native(name, () => { this.closed = true; });
      case "__enter__": return native(name, () => this);
      case "__exit__": return native(name, () => { this.closed = true; return false; });
      case "name": return this.path;
      case "closed": return this.closed;
      default: return undefined;
    }
  }
}
export const throwOs = (kind, code, message, path) => {
  const e = makeExc(EXC[kind], code, message); e.d.set("errno", code); e.d.set("filename", path); e.d.set("strerror", message); e.d.set("text", `[Errno ${code}] ${message}: '${path}'`);
  throw new PyError(e);
};
export class PyStream extends PyObj {
  constructor(name) { super(); this.type = "TextIOWrapper"; this.name = name; }
  * iter() { while (I.stdin.length) yield `${I.stdin.shift()}\n`; }
  get(name) {
    if (this.name === "in") {
      if (name === "read") return native(name, () => { const text = I.stdin.map((l) => `${l}\n`).join(""); I.stdin.length = 0; return text; });
      if (name === "readline") return native(name, () => (I.stdin.length ? `${I.stdin.shift()}\n` : ""));
      if (name === "readlines") return native(name, () => [...this.iter()]);
      return undefined;
    }
    if (name === "write") return native(name, (text) => { I.output.write(needStr(text, "write()"), this.name); return text.length; });
    if (name === "flush") return native(name, () => null);
    return undefined;
  }
}

/* ---------- methods on the built-in types ---------- */
const spaces = /^\s+|\s+$/g;
const strip = (s, chars, left, right) => {
  if (none(chars)) return left && right ? s.replace(spaces, "") : left ? s.replace(/^\s+/, "") : s.replace(/\s+$/, "");
  let a = 0; let b = s.length;
  if (left) while (a < b && chars.includes(s[a])) a += 1;
  if (right) while (b > a && chars.includes(s[b - 1])) b -= 1;
  return s.slice(a, b);
};
const splitStr = (s, sep, max) => {
  const limit = none(max) || max < 0 ? Infinity : Number(max);
  if (none(sep)) {
    const out = []; let rest = s.replace(/^\s+/, "");
    while (rest && out.length < limit) { const m = rest.match(/\s+/); if (!m) break; out.push(rest.slice(0, m.index)); rest = rest.slice(m.index + m[0].length); }
    if (rest) out.push(out.length >= limit ? rest : rest.replace(/\s+$/, "")); return out;
  }
  if (sep === "") raise("ValueError", "empty separator");
  const parts = s.split(needStr(sep, "split()")); if (parts.length - 1 <= limit) return parts;
  return [...parts.slice(0, limit), parts.slice(limit).join(sep)];
};
const rsplitStr = (s, sep, max) => {
  if (none(max) || max < 0) return splitStr(s, sep);
  const parts = splitStr(s, sep); const n = Number(max); if (parts.length - 1 <= n) return parts;
  if (none(sep)) { let rest = s.replace(/\s+$/, ""); const tail = []; while (tail.length < n) { const m = rest.match(/\s+(\S+)$/); if (!m) break; tail.unshift(m[1]); rest = rest.slice(0, m.index); } return [rest.replace(/^\s+/, ""), ...tail]; }
  return [parts.slice(0, parts.length - n).join(sep), ...parts.slice(parts.length - n)];
};
const affix = (s, fix, test) => (fix instanceof PyTuple ? fix.a.some((f) => test(f)) : typeof fix === "string" ? test(fix) : raise("TypeError", `startswith first arg must be str or a tuple of str, not ${typeName(fix)}`));
const bounds = (s, a, b) => { const [x, y] = clampSlice(s.length, { lower: a, upper: b }); return [x, s.slice(0, Math.max(x, y))]; };
const formatStr = (template, args, kw) => {
  let auto = 0;
  return template.replace(/\{\{|\}\}|\{([^{}!:]*)(?:!([rs]))?(?::((?:[^{}]|\{[^{}]*\})*))?\}/g, (all, field, conv, spec = "") => {
    if (all === "{{") return "{"; if (all === "}}") return "}";
    const m = field.match(/^([^.[]*)(.*)$/); let value;
    if (m[1] === "" || /^\d+$/.test(m[1])) { const at = m[1] === "" ? auto++ : Number(m[1]); if (at >= args.length) raise("IndexError", `Replacement index ${at} out of range for positional args tuple`); value = args[at]; }
    else value = m[1] in kw ? kw[m[1]] : raise("KeyError", m[1]);
    for (const [, attr, index] of m[2].matchAll(/\.(\w+)|\[([^\]]*)\]/g)) value = attr ? getAttr(value, attr) : getItem(value, /^\d+$/.test(index) ? Number(index) : index);
    return format(conv === "r" ? repr(value) : value, spec.replace(/\{([^{}]*)\}/g, (_, inner) => str(inner === "" ? args[auto++] : kw[inner] ?? args[inner])));
  });
};
const ENC = (name) => String(name || "utf-8").toLowerCase().replace(/[_ ]/g, "-");
const test = (re) => (s) => s.length > 0 && re.test(s);
const title = (s) => s.toLowerCase().replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1));
const STR = {
  upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(), casefold: (s) => s.toLowerCase(), title, capitalize: (s) => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase(),
  swapcase: (s) => [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(""),
  strip: (s, [c]) => strip(s, c, true, true), lstrip: (s, [c]) => strip(s, c, true, false), rstrip: (s, [c]) => strip(s, c, false, true),
  split: (s, [sep, max], kw) => splitStr(s, kw.sep ?? sep, kw.maxsplit ?? max), rsplit: (s, [sep, max], kw) => rsplitStr(s, kw.sep ?? sep, kw.maxsplit ?? max),
  splitlines: (s, [keep], kw) => { const lines = s.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) || []; return truthy(kw.keepends ?? keep) ? [...lines] : lines.map((l) => l.replace(/[\r\n]+$/, "")); },
  join: (s, [items]) => { const list = toList(items); list.forEach((x, i) => { if (typeof x !== "string") raise("TypeError", `sequence item ${i}: expected str instance, ${typeName(x)} found`); }); return list.join(s); },
  replace: (s, [a, b, n]) => { needStr(a, "replace()"); needStr(b, "replace()"); if (none(n) || n < 0) return s.split(a).join(b); const parts = s.split(a); return parts.reduce((acc, p, i) => (i ? acc + (i <= n ? b : a) + p : p), ""); },
  startswith: (s, [fix, start]) => affix(s, fix, (f) => s.startsWith(f, start ?? 0)), endswith: (s, [fix]) => affix(s, fix, (f) => s.endsWith(f)),
  find: (s, [x, a, b]) => { const [from, text] = bounds(s, a, b); return text.indexOf(x, from); }, rfind: (s, [x]) => s.lastIndexOf(x),
  index: (s, [x, a, b]) => { const [from, text] = bounds(s, a, b); const at = text.indexOf(x, from); return at < 0 ? raise("ValueError", "substring not found") : at; },
  rindex: (s, [x]) => { const at = s.lastIndexOf(x); return at < 0 ? raise("ValueError", "substring not found") : at; },
  count: (s, [x]) => (x === "" ? s.length + 1 : s.split(x).length - 1),
  isdigit: test(/^\d+$/), isdecimal: test(/^\d+$/), isnumeric: test(/^\p{N}+$/u), isalpha: test(/^\p{L}+$/u), isalnum: test(/^[\p{L}\p{N}]+$/u), isspace: test(/^\s+$/),
  isupper: (s) => s !== s.toLowerCase() && s === s.toUpperCase(), islower: (s) => s !== s.toUpperCase() && s === s.toLowerCase(), isidentifier: test(/^[\p{L}_][\p{L}\p{N}_]*$/u),
  isascii: (s) => /^[\x00-\x7f]*$/.test(s), isprintable: (s) => !/[\x00-\x1f\x7f]/.test(s), istitle: (s) => /\p{L}/u.test(s) && s === title(s),
  zfill: (s, [n]) => (/^[+-]/.test(s) ? s[0] + s.slice(1).padStart(n - 1, "0") : s.padStart(n, "0")),
  ljust: (s, [n, f = " "]) => s.padEnd(n, f), rjust: (s, [n, f = " "]) => s.padStart(n, f),
  center: (s, [n, f = " "]) => { const gap = Math.max(0, n - s.length); const left = Math.floor(gap / 2) + (gap & n & 1); return f.repeat(left) + s + f.repeat(gap - left); },
  partition: (s, [sep]) => { const at = s.indexOf(sep); return new PyTuple(at < 0 ? [s, "", ""] : [s.slice(0, at), sep, s.slice(at + sep.length)]); },
  rpartition: (s, [sep]) => { const at = s.lastIndexOf(sep); return new PyTuple(at < 0 ? ["", "", s] : [s.slice(0, at), sep, s.slice(at + sep.length)]); },
  removeprefix: (s, [p]) => (s.startsWith(p) ? s.slice(p.length) : s), removesuffix: (s, [p]) => (p && s.endsWith(p) ? s.slice(0, -p.length) : s),
  expandtabs: (s, [n = 8]) => s.replace(/([^\t\n]*)\t/g, (_, t) => t + " ".repeat(n - (t.length % n))),
  format: formatStr,
  encode: (s, [enc, errors], kw) => {
    const name = ENC(kw.encoding ?? enc);
    if (/^utf-?16-?le$/.test(name)) return new PyBytes(Uint8Array.from([...s].flatMap((_, i) => [s.charCodeAt(i) & 255, s.charCodeAt(i) >> 8])));
    if (name === "ascii" || name === "latin-1" || name === "latin1") {
      const max = name === "ascii" ? 127 : 255; const bad = [...s].findIndex((c) => c.codePointAt(0) > max);
      if (bad >= 0 && !["ignore", "replace"].includes(kw.errors ?? errors)) raise("UnicodeEncodeError", `'${name}' codec can't encode character '\\u${s.charCodeAt(bad).toString(16).padStart(4, "0")}' in position ${bad}: ordinal not in range(${max + 1})`);
      return new PyBytes(Uint8Array.from([...s].flatMap((c) => (c.codePointAt(0) > max ? ((kw.errors ?? errors) === "replace" ? [63] : []) : [c.codePointAt(0)]))));
    }
    return new PyBytes(utf8(s));
  },
  translate: (s, [table]) => [...s].map((c) => { const v = dictGet(table, c.codePointAt(0)); return v === undefined ? c : v === null ? "" : typeof v === "string" ? v : String.fromCodePoint(Number(v)); }).join("")
};
const LIST = {
  append: (a, [v]) => { a.push(v); }, extend: (a, [v]) => { a.push(...toList(v)); }, clear: (a) => { a.length = 0; }, copy: (a) => [...a], reverse: (a) => { a.reverse(); },
  insert: (a, [i, v]) => { a.splice(i < 0 ? Math.max(0, i + a.length) : i, 0, v); },
  pop: (a, [i]) => { if (!a.length) raise("IndexError", "pop from empty list"); let at = none(i) ? a.length - 1 : toIndex(i); if (at < 0) at += a.length; if (at < 0 || at >= a.length) raise("IndexError", "pop index out of range"); return a.splice(at, 1)[0]; },
  remove: (a, [v]) => { const at = a.findIndex((x) => eq(x, v)); if (at < 0) raise("ValueError", "list.remove(x): x not in list"); a.splice(at, 1); },
  index: (a, [v]) => { const at = a.findIndex((x) => eq(x, v)); return at < 0 ? raise("ValueError", `${repr(v)} is not in list`) : at; },
  count: (a, [v]) => a.filter((x) => eq(x, v)).length,
  sort: (a, args, kw) => { if (args.length) raise("TypeError", "sort() takes no positional arguments"); const sorted = sortValues(a, none(kw.key) ? null : (v) => call(kw.key, [v]), truthy(kw.reverse)); a.splice(0, a.length, ...sorted); }
};
const TUPLE = { index: (t, args) => LIST.index(t.a, args), count: (t, args) => LIST.count(t.a, args) };
class DictView extends PyObj {
  constructor(d, kind) { super(); this.d = d; this.kind = kind; this.type = `dict_${kind}`; }
  list() { return [...this.d.m.values()].map(([k, v]) => (this.kind === "keys" ? k : this.kind === "values" ? v : new PyTuple([k, v]))); }
  iter() { return this.kind === "keys" ? iterate(this.d).it : this.list()[Symbol.iterator](); }
  repr() { return `${this.type}(${repr(this.list())})`; }
  length() { return this.d.m.size; }
  truthy() { return this.d.m.size > 0; }
  contains(v) { return this.kind === "keys" ? dictHas(this.d, v) : this.list().some((x) => eq(x, v)); }
  binary(op, a, b) { const set = (v) => (v instanceof DictView ? makeSet(v.list()) : v); return "&|-^".includes(op) ? binary(op, set(a), set(b)) : undefined; }
}
const countInto = (d, source) => {
  if (source instanceof PyDict) for (const [k, v] of source.m.values()) dictSet(d, k, binary("+", dictGet(d, k) ?? 0, v));
  else for (const v of toList(source)) dictSet(d, v, Number(dictGet(d, v) ?? 0) + 1);
};
const DICT = {
  keys: (d) => new DictView(d, "keys"), values: (d) => new DictView(d, "values"), items: (d) => new DictView(d, "items"),
  get: (d, [k, dflt = null]) => (dictHas(d, k) ? dictGet(d, k) : dflt),
  pop: (d, [k, dflt]) => { const h = key(k); if (d.m.has(h)) { const v = d.m.get(h)[1]; d.m.delete(h); return v; } return dflt === undefined ? raise("KeyError", k) : dflt; },
  popitem: (d, [from], kw = {}) => { const last = [...d.m.entries()].at(truthy(kw.last ?? from ?? true) ? -1 : 0); if (!last) raise("KeyError", "popitem(): dictionary is empty"); d.m.delete(last[0]); return new PyTuple(last[1]); },
  setdefault: (d, [k, v = null]) => { if (!dictHas(d, k)) dictSet(d, k, v); return dictGet(d, k); },
  update: (d, [other], kw) => {
    if (d.kind === "Counter" && !none(other)) { countInto(d, other); return; }
    if (other instanceof PyDict) for (const [k, v] of other.m.values()) dictSet(d, k, v); else if (!none(other)) toList(other).forEach((pair, i) => { const both = toList(pair); if (both.length !== 2) raise("ValueError", `dictionary update sequence element #${i} has length ${both.length}; 2 is required`); dictSet(d, both[0], both[1]); });
    for (const [k, v] of Object.entries(kw)) dictSet(d, k, v);
  },
  copy: (d) => { const c = new PyDict(d.kind); c.factory = d.factory; for (const [h, [k, v]] of d.m) c.m.set(h, [k, v]); return c; },
  clear: (d) => { d.m.clear(); },
  fromkeys: (_, [keys, v = null]) => makeDict(toList(keys).map((k) => [k, v])),
  most_common: (d, [n]) => { if (d.kind !== "Counter") raise("AttributeError", "'dict' object has no attribute 'most_common'"); const list = [...d.m.values()].sort((a, b) => toNum(b[1]) - toNum(a[1])).map((e) => new PyTuple([...e])); return none(n) ? list : list.slice(0, n); },
  elements: (d) => [...d.m.values()].flatMap(([k, v]) => Array(Number(v)).fill(k)), total: (d) => [...d.m.values()].reduce((s, [, v]) => s + Number(v), 0),
  subtract: (d, [other]) => { const c = new PyDict("Counter"); countInto(c, other); for (const [k, v] of c.m.values()) dictSet(d, k, Number(dictGet(d, k) ?? 0) - v); },
  move_to_end: (d, [k, to], kw = {}) => { const h = key(k); const e = d.m.get(h); if (!e) raise("KeyError", k); d.m.delete(h); if (truthy(kw.last ?? to ?? true)) { d.m.set(h, e); return; } const rest = [...d.m]; d.m.clear(); d.m.set(h, e); for (const [a, b] of rest) d.m.set(a, b); }
};
const asSet = (v) => (v instanceof PySet ? v : makeSet(toList(v)));
const SET = {
  add: (s, [v]) => { const h = key(v); if (!s.m.has(h)) s.m.set(h, v); }, discard: (s, [v]) => { s.m.delete(key(v)); }, remove: (s, [v]) => { if (!s.m.delete(key(v))) raise("KeyError", v); },
  pop: (s) => { const first = [...s.m.entries()][0]; if (!first) raise("KeyError", "pop from an empty set"); s.m.delete(first[0]); return first[1]; }, clear: (s) => { s.m.clear(); }, copy: (s) => makeSet(s.m.values()),
  update: (s, others) => { for (const o of others) for (const v of toList(o)) SET.add(s, [v]); },
  union: (s, o) => o.reduce((acc, x) => binary("|", acc, asSet(x)), s), intersection: (s, o) => o.reduce((acc, x) => binary("&", acc, asSet(x)), s), difference: (s, o) => o.reduce((acc, x) => binary("-", acc, asSet(x)), s),
  symmetric_difference: (s, [o]) => binary("^", s, asSet(o)), issubset: (s, [o]) => compare("<=", s, asSet(o)), issuperset: (s, [o]) => compare("<=", asSet(o), s), isdisjoint: (s, [o]) => !binary("&", s, asSet(o)).m.size
};
const bstrip = (t, chars, left, right) => { const set = chars === undefined || chars === null ? " \t\n\r\x0b\x0c" : latin(chars.b); let i = 0; let j = t.length; if (left) while (i < j && set.includes(t[i])) i += 1; if (right) while (j > i && set.includes(t[j - 1])) j -= 1; return t.slice(i, j); };
const latin = (b) => Array.from(b, (x) => String.fromCharCode(x)).join(""); const fromLatin = (s) => new PyBytes(Uint8Array.from(s, (c) => c.charCodeAt(0)));
const BYTES = {
  decode: (b, [enc, errors], kw) => {
    const name = ENC(kw.encoding ?? enc); const mode = kw.errors ?? errors;
    if (/^utf-?16(-?le)?$/.test(name)) return new TextDecoder("utf-16le").decode(b.b);
    if (name.startsWith("latin")) return latin(b.b);
    if (mode === "ignore") return fromUtf8(b.b).replaceAll("\ufffd", "");
    if (mode === "replace") return fromUtf8(b.b);
    const bad = name === "ascii" ? b.b.findIndex((x) => x > 127) : -1;
    try { if (bad >= 0) throw new Error(); return fromUtf8(b.b, true); }
    catch { const at = bad >= 0 ? bad : [...b.b].findIndex((x) => x > 127); return raise("UnicodeDecodeError", `'${name}' codec can't decode byte 0x${b.b[at].toString(16)} in position ${at}: invalid start byte`); }
  },
  hex: (b) => Array.from(b.b, (x) => x.toString(16).padStart(2, "0")).join(""),
  startswith: (b, [p]) => latin(b.b).startsWith(latin(p.b)), endswith: (b, [p]) => latin(b.b).endsWith(latin(p.b)), find: (b, [p, from = 0]) => latin(b.b).indexOf(p instanceof PyBytes ? latin(p.b) : String.fromCharCode(p), Number(from ?? 0)),
  count: (b, [p]) => latin(b.b).split(latin(p.b)).length - 1, replace: (b, [x, y]) => fromLatin(latin(b.b).split(latin(x.b)).join(latin(y.b))), split: (b, [sep]) => (none(sep) ? splitStr(latin(b.b)) : latin(b.b).split(latin(sep.b))).map(fromLatin),
  strip: (b, [c]) => fromLatin(bstrip(latin(b.b), c, true, true)), lstrip: (b, [c]) => fromLatin(bstrip(latin(b.b), c, true, false)), rstrip: (b, [c]) => fromLatin(bstrip(latin(b.b), c, false, true)),
  ljust: (b, [n, f]) => fromLatin(latin(b.b).padEnd(n, f ? latin(f.b) : " ")), rjust: (b, [n, f]) => fromLatin(latin(b.b).padStart(n, f ? latin(f.b) : " ")),
  translate: (b, [table]) => fromLatin(latin(b.b.map((x) => table.b[x]))),
  rfind: (b, [p]) => latin(b.b).lastIndexOf(latin(p.b)), index: (b, [p]) => { const i = latin(b.b).indexOf(latin(p.b)); if (i < 0) raise("ValueError", "subsection not found"); return i; },
  partition: (b, [p]) => { const t = latin(b.b); const sep = latin(p.b); const i = t.indexOf(sep); return new PyTuple(i < 0 ? [fromLatin(t), fromLatin(""), fromLatin("")] : [fromLatin(t.slice(0, i)), fromLatin(sep), fromLatin(t.slice(i + sep.length))]); },
  splitlines: (b) => latin(b.b).split(/\r\n|\r|\n/).filter((x, i, a) => i < a.length - 1 || x !== "").map(fromLatin),
  removeprefix: (b, [p]) => { const t = latin(b.b); const x = latin(p.b); return fromLatin(t.startsWith(x) ? t.slice(x.length) : t); }, removesuffix: (b, [p]) => { const t = latin(b.b); const x = latin(p.b); return fromLatin(x && t.endsWith(x) ? t.slice(0, -x.length) : t); },
  isdigit: (b) => b.b.length > 0 && b.b.every((x) => x >= 48 && x <= 57), isalnum: (b) => b.b.length > 0 && b.b.every((x) => /[A-Za-z0-9]/.test(String.fromCharCode(x))), isascii: (b) => b.b.every((x) => x < 128),
  upper: (b) => fromLatin(latin(b.b).toUpperCase()), lower: (b) => fromLatin(latin(b.b).toLowerCase()), join: (b, [items]) => fromLatin(toList(items).map((x) => latin(x.b)).join(latin(b.b)))
};
const BYTEARRAY = {
  ...BYTES,
  append: (b, [v]) => { b.b = Uint8Array.from([...b.b, byteValue(v)]); }, extend: (b, [v]) => { b.b = Uint8Array.from([...b.b, ...toList(v).map(byteValue)]); },
  pop: (b, [i = -1]) => { const at = i < 0 ? i + b.b.length : i; if (at < 0 || at >= b.b.length) raise("IndexError", "pop index out of range"); const v = b.b[at]; b.b = Uint8Array.from([...b.b].filter((_, k) => k !== at)); return v; },
  reverse: (b) => { b.b = b.b.slice().reverse(); }, clear: (b) => { b.b = new Uint8Array(); }, copy: (b) => new PyByteArray(b.b.slice())
};
const INT = {
  bit_length: (n) => BigInt(n).toString(2).replace("-", "").replace(/^0$/, "").length, bit_count: (n) => BigInt(n).toString(2).replace(/[^1]/g, "").length,
  to_bytes: (n, [length = 1, order = "big"], kw) => { const size = kw.length ?? length; const hex = BigInt(n).toString(16).padStart(size * 2, "0"); if (hex.length > size * 2) raise("OverflowError", "int too big to convert"); const bytes = hex.match(/../g).map((x) => parseInt(x, 16)); if ((kw.byteorder ?? order) === "little") bytes.reverse(); return new PyBytes(Uint8Array.from(bytes)); }
};
const FLOAT = { is_integer: (f) => Number.isInteger(f.v) };

/* ---------- built-in functions ---------- */
const parseIntPy = (v, base) => {
  if (base !== undefined) { base = toIndex(base); if (typeof v !== "string" && !(v instanceof PyBytes)) raise("TypeError", "int() can't convert non-string with explicit base"); }
  if (typeof v === "string" || v instanceof PyBytes) {
    const radix = none(base) ? 10 : Number(base); const raw = typeof v === "string" ? v : latin(v.b); let text = raw.trim().replace(/(?<=\w)_(?=\w)/g, "").toLowerCase();
    const neg = text.startsWith("-"); text = text.replace(/^[+-]/, "");
    const prefix = { 16: "0x", 8: "0o", 2: "0b" }; let r = radix;
    if (radix === 0) r = text.startsWith("0x") ? 16 : text.startsWith("0o") ? 8 : text.startsWith("0b") ? 2 : 10;
    if (prefix[r] && text.startsWith(prefix[r])) text = text.slice(2);
    const digits = "0123456789abcdefghijklmnopqrstuvwxyz".slice(0, r);
    if (!text || [...text].some((c) => !digits.includes(c))) raise("ValueError", `invalid literal for int() with base ${radix}: ${repr(v)}`);
    let n = 0n; for (const c of text) n = n * BigInt(r) + BigInt(digits.indexOf(c)); return norm(neg ? -n : n);
  }
  if (v instanceof PyFloat) { if (!Number.isFinite(v.v)) raise(Number.isNaN(v.v) ? "ValueError" : "OverflowError", `cannot convert float ${Number.isNaN(v.v) ? "NaN" : "infinity"} to integer`); return norm(BigInt(Math.trunc(v.v))); }
  if (isInt(v)) return typeof v === "boolean" ? Number(v) : v;
  if (v instanceof PyObj && v.int) return v.int();
  if (v instanceof PyInst) { const own = callMethod(v, "__int__"); if (own) return own.value; }
  return raise("TypeError", `int() argument must be a string, a bytes-like object or a real number, not '${typeName(v)}'`);
};
const parseFloatPy = (v = 0) => {
  if (typeof v === "string") { const t = v.trim().toLowerCase().replaceAll("_", ""); if (/^[+-]?(inf|infinity)$/.test(t)) return new PyFloat(t.startsWith("-") ? -Infinity : Infinity); if (t === "nan") return new PyFloat(NaN); if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t)) raise("ValueError", `could not convert string to float: ${repr(v)}`); return new PyFloat(Number(t)); }
  return isNum(v) ? new PyFloat(toNum(v)) : raise("TypeError", `float() argument must be a string or a real number, not '${typeName(v)}'`);
};
export const len = (v) => {
  if (typeof v === "string") return /[\ud800-\udbff]/.test(v) ? [...v].length : v.length;
  if (Array.isArray(v)) return v.length; if (v instanceof PyTuple) return v.a.length; if (v instanceof PyDict || v instanceof PySet) return v.m.size; if (v instanceof PyBytes) return v.b.length;
  if (v instanceof PyInst) { const own = callMethod(v, "__len__"); if (own) return own.value; }
  if (v instanceof PyClass && v.members) return v.members.length;
  if (v instanceof PyObj && v.length) return v.length();
  return raise("TypeError", `object of type '${typeName(v)}' has no len()`);
};
class PyRange extends PyObj {
  constructor(start, stop, step) { super(); Object.assign(this, { type: "range", start, stop, step }); this.size = Math.max(0, Math.ceil((stop - start) / step)); }
  * iter() { for (let i = 0; i < this.size; i += 1) yield this.start + i * this.step; }
  length() { return this.size; }
  truthy() { return this.size > 0; }
  item(i) { if (i instanceof PySlice) return sliceOf([...this.iter()], i); const at = i < 0 ? i + this.size : i; return at < 0 || at >= this.size ? raise("IndexError", "range object index out of range") : this.start + at * this.step; }
  contains(v) { return isNum(v) && Number.isInteger((toNum(v) - this.start) / this.step) && toNum(v) >= Math.min(this.start, this.stop) && (this.step > 0 ? toNum(v) >= this.start && toNum(v) < this.stop : toNum(v) <= this.start && toNum(v) > this.stop); }
  repr() { return `range(${this.start}, ${this.stop}${this.step === 1 ? "" : `, ${this.step}`})`; }
}
const extreme = (name, better) => new PyNative(name, (args, kw) => {
  const items = args.length === 1 ? toList(args[0]) : args;
  if (!items.length) return "default" in kw ? kw.default : raise("ValueError", `${name}() iterable argument is empty`);
  const keyFn = none(kw.key) ? (v) => v : (v) => call(kw.key, [v]); let best = items[0]; let bestKey = keyFn(best);
  for (const item of items.slice(1)) { const k = keyFn(item); if (better(k, bestKey)) { best = item; bestKey = k; } }
  return best;
});
const roundPy = (v, n) => {
  if (typeof v === "boolean") return Number(v);
  if (v instanceof PyInst && v.cls.find("__round__")) return callMethod(v, "__round__", none(n) ? [] : [n]);
  if (!isInt(v) && !(v instanceof PyFloat)) raise("TypeError", `type ${typeName(v)} doesn't define __round__ method`);
  if (!none(n)) n = toIndex(n);
  if (isInt(v)) return v;
  if (none(n)) { const down = Math.floor(v.v); const diff = v.v - down; return diff < 0.5 || (diff === 0.5 && down % 2 === 0) ? down : down + 1; }
  if (n < 0) return new PyFloat(Math.round(v.v / 10 ** -n) * 10 ** -n);
  const scaled = v.v * 10 ** n; // exact ties go to the even digit
  return new PyFloat(Number.isInteger(scaled * 2) && Math.abs(scaled % 1) === 0.5 && Number.isInteger(v.v * 2 ** 20) ? (2 * Math.round(scaled / 2)) / 10 ** n : Number(v.v.toFixed(Number(n))));
};
const lazy = (kind, fn) => new PyIter(fn(), kind);
const typeMatches = (v, t) => {
  if (t instanceof PyTuple) return t.a.some((x) => typeMatches(v, x));
  if (t instanceof PyClass) return v instanceof PyInst && v.cls.isSub(t);
  if (t instanceof PyNative && t.isType) { if (t.test) return t.test(v); const n = typeName(v); return t.name === n || t.name === "object" || (t.name === "int" && n === "bool") || (t.name === "dict" && v instanceof PyDict) || (t.name === "tuple" && v instanceof PyTuple); }
  return raise("TypeError", "isinstance() arg 2 must be a type, a tuple of types, or a union");
};
class Marker extends PyObj { constructor(type, fields) { super(); this.type = type; Object.assign(this, fields); } get(name) { return name === "setter" && this.type === "property" ? native("setter", (fn) => new Marker("property", { getter: this.getter, setter: fn })) : undefined; } }
export const counter = (source, kw = {}) => { const d = new PyDict("Counter"); if (!none(source)) countInto(d, source); for (const [k, v] of Object.entries(kw)) dictSet(d, k, v); return d; };

export const BUILTINS = {
  print: new PyNative("print", (args, kw) => {
    for (const name of ["sep", "end"]) if (!none(kw[name]) && typeof kw[name] !== "string") raise("TypeError", `${name} must be None or a string, not ${typeName(kw[name])}`);
    const text = args.map(str).join(none(kw.sep) ? " " : kw.sep) + (none(kw.end) ? "\n" : kw.end);
    if (none(kw.file)) I.output.write(text); else call(getAttr(kw.file, "write"), [text]);
    return null;
  }),
  input: native("input", (prompt = "") => { I.output.write(str(prompt)); return I.stdin.length ? I.stdin.shift() : raise("EOFError", "EOF when reading a line"); }),
  len: native("len", len), repr: native("repr", repr), ascii: native("ascii", repr), id: native("id", () => 140000000000),
  hash: native("hash", (v) => [...key(v)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)),
  abs: native("abs", (v) => (typeof v === "boolean" ? Number(v) : v instanceof PyFloat ? new PyFloat(Math.abs(v.v)) : isInt(v) ? (Number(v) < 0 ? binary("-", 0, v) : v) : raise("TypeError", `bad operand type for abs(): '${typeName(v)}'`))),
  round: native("round", roundPy, ["number", "ndigits"]), divmod: native("divmod", (a, b) => new PyTuple([binary("//", a, b), binary("%", a, b)])),
  pow: native("pow", (a, b, m) => { if (none(m)) return binary("**", a, b); let r = 1n; let x = BigInt(a) % BigInt(m); for (let e = BigInt(b); e > 0n; e >>= 1n) { if (e & 1n) r = (r * x) % BigInt(m); x = (x * x) % BigInt(m); } return norm(r); }),
  sum: native("sum", (items, start = 0) => (typeof start === "string" ? raise("TypeError", "sum() can't sum strings [use ''.join(seq) instead]") : toList(items)).reduce((a, b) => binary("+", a, b), start), ["iterable", "start"]), min: extreme("min", (a, b) => lt(a, b)), max: extreme("max", (a, b) => compare(">", a, b)),
  sorted: new PyNative("sorted", ([items], kw) => sortValues(toList(items), none(kw.key) ? null : (v) => call(kw.key, [v]), truthy(kw.reverse))),
  reversed: native("reversed", (v) => new PyIter(toList(v).reverse()[Symbol.iterator](), "list_reverseiterator")),
  any: native("any", (v) => { const it = iterate(v); for (let s = advance(it); !s.done; s = advance(it)) if (truthy(s.value)) return true; return false; }),
  all: native("all", (v) => { const it = iterate(v); for (let s = advance(it); !s.done; s = advance(it)) if (!truthy(s.value)) return false; return true; }),
  enumerate: native("enumerate", (v, start = 0) => { const it = iterate(v); return lazy("enumerate", function* g() { let i = start; for (let s = advance(it); !s.done; s = advance(it)) yield new PyTuple([i++, s.value]); }); }, ["iterable", "start"]),
  zip: new PyNative("zip", (args, kw) => { const its = args.map(iterate); return lazy("zip", function* g() { for (;;) { const steps = []; for (const it of its) { const s = advance(it); if (s.done) { if (truthy(kw.strict) && (steps.length || its.slice(1).some((x) => !advance(x).done))) raise("ValueError", "zip() arguments have different lengths"); return; } steps.push(s.value); } if (!steps.length) return; yield new PyTuple(steps); } }); }),
  map: native("map", (fn, ...lists) => { const its = lists.map(iterate); return lazy("map", function* g() { for (;;) { const steps = its.map(advance); if (steps.some((s) => s.done)) return; yield call(fn, steps.map((s) => s.value)); } }); }),
  filter: native("filter", (fn, v) => { const it = iterate(v); return lazy("filter", function* g() { for (let s = advance(it); !s.done; s = advance(it)) if (truthy(none(fn) ? s.value : call(fn, [s.value]))) yield s.value; }); }),
  iter: native("iter", iterate),
  next: native("next", (it, dflt) => { if (it instanceof PyInst) return callMethod(it, "__next__").value; if (!(it instanceof PyIter)) raise("TypeError", `'${typeName(it)}' object is not an iterator`); const s = advance(it); return s.done ? (dflt === undefined ? raise("StopIteration") : dflt) : s.value; }),
  chr: native("chr", (n) => String.fromCodePoint(toIndex(n))), ord: native("ord", (c) => (typeof c === "string" && [...c].length === 1 ? c.codePointAt(0) : c instanceof PyBytes && c.b.length === 1 ? c.b[0] : raise("TypeError", typeof c === "string" || c instanceof PyBytes ? `ord() expected a character, but string of length ${len(c)} found` : `ord() expected string of length 1, but ${typeName(c)} found`))),
  hex: native("hex", (n) => format(toIndex(n), "#x")), bin: native("bin", (n) => format(toIndex(n), "#b")), oct: native("oct", (n) => format(toIndex(n), "#o")),
  format: native("format", (v, s = "") => format(v, typeof s === "string" ? s : raise("TypeError", `format() argument 2 must be str, not ${none(s) ? "None" : typeName(s)}`))),
  isinstance: native("isinstance", typeMatches), issubclass: native("issubclass", (a, b) => (b instanceof PyTuple ? b.a.some((x) => a instanceof PyClass && x instanceof PyClass && a.isSub(x)) : a === b || b === BUILTINS.object || (a instanceof PyClass && b instanceof PyClass && a.isSub(b)))),
  callable: native("callable", (v) => v instanceof PyFunc || v instanceof PyNative || v instanceof PyBound || v instanceof PyClass || Boolean(v instanceof PyInst && v.cls.find("__call__"))),
  getattr: native("getattr", (o, n, d) => getAttr(o, n, d)), hasattr: native("hasattr", (o, n) => { try { getAttr(o, n); return true; } catch (e) { if (e instanceof PyError) return false; throw e; } }), setattr: native("setattr", (o, n, v) => { setAttr(o, n, v); }),
  open: native("open", (path, mode = "r") => (typeof mode === "string" ? new PyFile(str(path), mode) : raise("TypeError", `open() argument 'mode' must be str, not ${none(mode) ? "None" : typeName(mode)}`)), ["file", "mode", "buffering", "encoding", "errors", "newline"]),
  property: native("property", (getter) => new Marker("property", { getter })), staticmethod: native("staticmethod", (fn) => new Marker("staticmethod", { fn })), classmethod: native("classmethod", (fn) => new Marker("classmethod", { fn })),
  eval: native("eval", (src) => { const node = parse(needStr(src, "eval()"))[0]; return evaluate(node.value, I.globals); }), exec: native("exec", (src) => { execBlock(parse(needStr(src, "exec()")), I.globals).next(); }),
  vars: native("vars", (o) => makeDict(o === undefined ? I.globals.vars : o?.d instanceof Map ? o.d : raise("TypeError", "vars() argument must have __dict__ attribute"))), dir: native("dir", (o) => [...new Set([...(o?.d?.keys?.() || []), ...(o instanceof PyInst ? o.cls.mro.flatMap((c) => [...c.d.keys()]) : []), ...Object.keys(tableFor(o) || {})])].sort()),
  range: native("range", (a, b, c = 1) => { const nums = [a, b, c].map((x) => (x === undefined ? x : toIndex(x))); if (!nums[2]) raise("ValueError", "range() arg 3 must not be zero"); return b === undefined ? new PyRange(0, nums[0], 1) : new PyRange(...nums); }),
  str: typeObj("str", ([v, enc], kw) => (v === undefined ? "" : v instanceof PyBytes && (enc || kw.encoding) ? BYTES.decode(v, [enc], kw) : str(v))), int: typeObj("int", ([v = 0, base], kw) => parseIntPy(v, kw.base ?? base)), float: typeObj("float", ([v]) => parseFloatPy(v)), bool: typeObj("bool", ([v]) => truthy(v)),
  list: typeObj("list", ([v]) => (v === undefined ? [] : toList(v))), tuple: typeObj("tuple", ([v]) => new PyTuple(v === undefined ? [] : toList(v))), set: typeObj("set", ([v]) => makeSet(v === undefined ? [] : toList(v))), frozenset: typeObj("frozenset", ([v]) => makeSet(v === undefined ? [] : toList(v), true)),
  dict: typeObj("dict", ([v], kw) => { const d = new PyDict(); DICT.update(d, [v], kw); return d; }),
  bytes: typeObj("bytes", ([v = 0, enc], kw) => (typeof v === "string" ? (enc === undefined && kw?.encoding === undefined ? raise("TypeError", "string argument without an encoding") : 0) || STR.encode(v, [enc], kw) : isInt(v) ? new PyBytes(new Uint8Array(Number(v))) : v instanceof PyBytes ? (v instanceof PyByteArray ? new PyBytes(v.b.slice()) : v) : new PyBytes(Uint8Array.from(toList(v), byteValue)))),
  bytearray: typeObj("bytearray", (args, kw) => new PyByteArray(BUILTINS.bytes.fn(args, kw).b.slice())),
  object: typeObj("object", () => new PyInst(new PyClass("object"))),
  type: typeObj("type", ([v]) => (v instanceof PyInst ? v.cls : Object.hasOwn(BUILTINS, typeName(v)) ? BUILTINS[typeName(v)] : typeObj(typeName(v), () => null))),
  Ellipsis: null, NotImplemented: null, __debug__: true
};

// How many arguments each one takes, with Python's own words when it is wrong.
const count = (names, least, most, say) => { for (const name of names.split(" ")) { const { fn } = BUILTINS[name]; BUILTINS[name].fn = (args, kw, ...rest) => { const got = args.length; if (got > most || (got < least && !Object.keys(kw ?? {}).length)) raise("TypeError", say(name, got, got < least ? least : most)); return fn(args, kw, ...rest); }; } };
const many = (n) => `${n} argument${n === 1 ? "" : "s"}`;
count("len repr ascii abs any all chr ord hex bin oct callable hash id", 1, 1, (name, got) => `${name}() takes exactly one argument (${got} given)`);
count("sorted reversed", 1, 1, (name, got, n) => `${name} expected ${many(n)}, got ${got}`); count("divmod filter isinstance issubclass hasattr", 2, 2, (name, got, n) => `${name} expected ${many(n)}, got ${got}`); count("setattr", 3, 3, (name, got, n) => `${name} expected ${many(n)}, got ${got}`);
const between = (name, got, n) => `${name} expected at ${got < n ? "least" : "most"} ${many(n)}, got ${got}`;
count("range", 1, 3, between); count("format next iter", 1, 2, between); count("getattr", 2, 3, between); count("min max", 1, Infinity, between); count("int", 0, 2, between); count("float bool list tuple set frozenset dict", 0, 1, between);
count("map", 2, Infinity, () => "map() must have at least two arguments."); count("sum", 1, 2, (name, got, n) => (got < n ? "sum() takes at least 1 positional argument (0 given)" : `sum() takes at most 2 arguments (${got} given)`));
const missing = (...names) => (name, got, n) => (got < n ? `${name}() missing required argument '${names[got]}' (pos ${got + 1})` : `${name}() takes at most ${n} arguments (${got} given)`);
count("round", 1, 2, missing("number")); count("pow", 2, 3, missing("base", "exp")); count("open", 1, 8, missing("file")); count("enumerate", 1, 2, (name, got, n) => (got < n ? "enumerate() missing required argument 'iterable'" : missing()(name, got, n)));
BUILTINS.int.statics = { from_bytes: native("from_bytes", (b, order = "big") => norm((order === "little" ? [...toList(b)].reverse() : toList(b)).reduce((n, x) => (n << 8n) | BigInt(x), 0n)), ["bytes", "byteorder"]) };
BUILTINS.dict.statics = { fromkeys: native("fromkeys", (keys, v = null) => DICT.fromkeys(null, [keys, v])) };
BUILTINS.bytearray.statics = { fromhex: native("fromhex", (h) => new PyByteArray(call(BUILTINS.bytes.statics.fromhex, [h]).b)) };
BUILTINS.bytes.statics = { fromhex: native("fromhex", (h) => { const t = h.replace(/\s/g, ""); if (t.length % 2 || /[^0-9a-fA-F]/.test(t)) raise("ValueError", "non-hexadecimal number found in fromhex() arg"); return new PyBytes(Uint8Array.from(t.match(/../g) || [], (x) => parseInt(x, 16))); }) };
BUILTINS.str.statics = { maketrans: native("maketrans", (a, b, c = "") => (a instanceof PyDict ? makeDict([...a.m.values()].map(([k, v]) => [typeof k === "string" ? k.codePointAt(0) : k, v])) : makeDict([...[...a].map((ch, i) => [ch.codePointAt(0), [...b][i]]), ...[...c].map((ch) => [ch.codePointAt(0), null])]))) };
for (const name of ["globals", "locals"]) { BUILTINS[name] = new PyNative(name, () => makeDict(I.globals.vars)); BUILTINS[name].scoped = (scope) => makeDict(name === "globals" ? I.globals.vars : scope.vars); }

/* ---------- entry point ---------- */
// Runs `code`, then `tail` (a level's hidden test harness) in the same globals.
// With `trace`, also records each step for the step-through view.
export function runPython({ code, files = {}, args = [], stdin = "", env = {}, tail = "", steps, trace = false }) {
  const output = new Output();
  I = {
    budget: new Budget(steps), output, vfs: files instanceof VFS ? files : new VFS(files), modules: new Map(), handling: [], depth: 0, file: "main.py", args, env,
    stdin: stdin ? stdin.replace(/\n$/, "").split("\n") : [], globals: new Scope(null, "module")
  };
  I.open = BUILTINS.open;
  I.globals.vars.set("__name__", "__main__").set("__file__", "main.py");
  let exit = 0; let error = null;
  try {
    const body = parse(code);
    if (trace) I.trace = new Trace(body);
    execBlock(body, I.globals).next();
    if (tail) { I.trace?.testsStart(I.globals.vars.keys()); execBlock(parse(tail, TEST_LINE), I.globals).next(); }
  } catch (e) {
    exit = 1;
    if (e instanceof TraceFull) exit = 0; // the recording stops there, and says so
    else if (e instanceof PyError) {
      const { value } = e;
      if (value.cls.isSub(EXC.SystemExit)) {
        const arg = value.d.get("args").a[0] ?? null;
        exit = arg === null ? 0 : isInt(arg) ? Number(arg) : 1;
        if (typeof arg === "string") output.write(`${arg}\n`, "err");
      } else {
        const text = str(value); error = { ...placeOf(e.line, e.file || "main.py"), message: `${value.cls.name}${text ? `: ${text}` : ""}` };
        output.write(`Traceback (most recent call last):\n  File "${error.file}", line ${error.line}\n${error.message}\n`, "err");
      }
    } else if (e instanceof PySyntax) {
      error = { line: e.line, file: "main.py", message: `${e.kind}: ${e.message}` };
      output.write(`  File "main.py", line ${e.line}\n${error.message}\n`, "err");
    } else if (e instanceof LimitError) { error = { line: 0, message: e.message, limit: true }; try { output.write(`${e.message}\n`, "err"); } catch { /* output is full */ } } else throw e;
  }
  return { stdout: output.stdout, stderr: output.stderr, log: output.log, exit, error, vfs: I.vfs, trace: I.trace?.finish(I.globals, output.size, error?.file === "main.py" ? error.line : 0) };
}
setLiteralParser(parse);
