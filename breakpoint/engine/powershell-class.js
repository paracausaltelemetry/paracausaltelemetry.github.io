// PowerShell classes and enums: definition, construction, overloads,
// inheritance, static members, typed properties and exception subclasses.
import { LimitError } from "./common.js?v=bp10";
import { Flow, PSError, PSHash, PSObj, Scope, setProp, toNum, toStr } from "./powershell.js?v=bp10";
import { PSEnum, castTo, typeOf } from "./powershell-types.js?v=bp10";

const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const isExceptionName = (t) => /(?:^|\.)\w*exception$/i.test(t);

/* ---------- enums ---------- */
export class EnumType {
  constructor(name) { this.name = name; this.members = []; }
  add(name, value) { this.members.push(new PSEnum(name, value, this.name)); }
  get(name) { return this.members.find((m) => same(m.name, name)); }
  isInstance(v) { return v instanceof PSEnum && v.enumName === this.name; }
  create() { return this.members[0]; }
  cast(v) {
    if (this.isInstance(v)) return v;
    if (v instanceof PSEnum) v = v.value;
    const names = this.members.map((m) => m.name); const text = toStr(v).trim();
    const hit = typeof v === "number" ? this.members.find((m) => m.value === v) : this.get(text) || (/^-?\d+$/.test(text) ? this.members.find((m) => m.value === Number(text)) : null);
    if (hit) return hit;
    if (typeof v === "string") throw new PSError(`Cannot convert value "${v}" to type "${this.name}". Error: "Unable to match the identifier name ${v} to a valid enumerator name. Specify one of the following enumerator names and try again:\n${names.join(", ")}"`, "PSInvalidCastException");
    throw new PSError(`Cannot convert ${v === null || v === undefined ? "null" : `value "${text}"`} to type "${this.name}" due to enumeration values that are not valid. Specify one of the following enumeration values and try again. The possible enumeration values are "${names.join(",")}".`, "PSInvalidCastException");
  }
  static(member) { const hit = this.get(member); if (!hit) throw new PSError(`The property '${member}' cannot be found on type [${this.name}].`, "PropertyNotFound"); return hit; }
}
export const enumHelper = (interp, member, args) => { // [enum]::GetNames([Level])
  const type = findType(interp, toStr(args[0]?.typeLiteral ?? args[0])); if (!(type instanceof EnumType)) throw new PSError("Type provided must be an Enum.", "ArgumentException");
  const sorted = [...type.members].sort((a, b) => a.value - b.value);
  switch (member) {
    case "getnames": return sorted.map((m) => m.name); case "getvalues": return sorted; case "parse": return type.cast(args[1]);
    case "isdefined": return type.members.some((m) => (typeof args[1] === "number" ? m.value === args[1] : m.name === toStr(args[1])));
    default: throw new PSError(`Method invocation failed because [System.Enum] does not contain a method named '${member}'.`, "MethodNotFound");
  }
};

/* ---------- classes ---------- */
const isNumberType = (t) => /^(?:int\d*|long|double|float|decimal|byte|uint\d*)$/i.test(t || "");
export class ClassType {
  constructor(node, interp) { this.name = node.name; this.baseName = node.base; this.node = node; this.interp = interp; this.statics = new Map(); }
  init() { for (const p of this.node.props) if (p.static) this.statics.set(p.name.toLowerCase(), { spec: p, value: this.defaultFor(p) }); }
  get base() {
    if (!this.baseName) return null;
    const found = findType(this.interp, this.baseName); if (found instanceof ClassType) return found;
    if (isExceptionName(this.baseName)) return null;
    throw new PSError(`Unable to find type [${this.baseName}].`, "TypeNotFound");
  }
  get isException() { return this.base ? this.base.isException : Boolean(this.baseName); }
  chain() { const list = []; for (let c = this; c && list.length < 40; c = c.base) list.push(c); return list; }
  isInstance(v) { return Boolean(v?.cls) && v.cls.chain().includes(this); }
  defaultFor(p) {
    if (p.dflt) { const v = this.interp.value(p.dflt, this.interp.global); return p.type ? castTo(v, p.type) : v; }
    return isNumberType(p.type) ? 0 : /^bool/i.test(p.type || "") ? false : null;
  }
  convert(p, value) { // assigning to a property converts and validates
    try {
      const v = p.type ? castTo(value, p.type) : value;
      if (p.checks.length) this.interp.validateValue(p.checks, v, this.interp.global, (why) => { throw new PSError(why, "ValidationMetadata"); });
      return v;
    } catch (e) { if (e instanceof PSError) throw new PSError(`Exception setting "${p.name}": "${e.message}"`, "SetValueInvocationException"); throw e; }
  }
  pick(list, args, label) { // overloads: the right number of parameters, then the closest types
    let best = null; let error = null;
    for (const m of list) {
      if (m.params.length !== args.length) continue;
      try {
        let score = 0; const values = m.params.map((p, i) => { if (!p.type) return args[i]; const v = castTo(args[i], p.type); score += typeOf(v) === typeOf(args[i]) ? 2 : -1; return v; });
        if (!best || score > best.score) best = { m, values, score };
      } catch (e) { if (!(e instanceof PSError)) throw e; error = e; }
    }
    if (best) return best;
    if (error) throw new PSError(`Cannot convert argument for "${label}": "${error.message}"`, "MethodException");
    throw new PSError(`Cannot find an overload for "${label}" and the argument count: "${args.length}".`, "MethodException");
  }
  enter(method, self, values) { // a method sees its parameters, $this and script-level names
    const scope = new Scope(this.interp.global); scope.label = `${this.name}.${this.node.ctors.includes(method) ? "new" : method.name}()`; if (self) scope.vars.set("this", { value: self });
    method.params.forEach((p, i) => { if (p.checks.length) this.interp.validate(p, values[i], scope); scope.vars.set(p.name.toLowerCase(), { value: values[i], type: p.type }); });
    return scope;
  }
  run(method, scope) { // only what "return" gives back leaves a method
    const { interp } = this; interp.depth += 1; if (interp.depth > 300) throw new LimitError("Stopped: the script recursed too deeply.");
    try { interp.run(method.body, scope, () => {}); return null; }
    catch (e) { if (!(e instanceof Flow) || e.kind !== "return") throw e; return e.value ? e.value() : null; } finally { interp.depth -= 1; }
  }
  create(args) {
    const self = new PSObj(this.name); self.cls = this; self.specs = new Map();
    if (this.isException) { self.isException = true; setProp(self, "Message", `Exception of type '${this.name}' was thrown.`); }
    for (const c of this.chain().reverse()) for (const p of c.node.props) if (!p.static) { const key = p.name.toLowerCase(); setProp(self, p.name, c.defaultFor(p)); self.props.get(key).hidden = p.hidden; self.specs.set(key, { cls: c, p }); }
    this.construct(self, args); return self;
  }
  construct(self, args) {
    const up = (values) => { if (this.base) this.base.construct(self, values); else if (this.baseName && values.length) setProp(self, "Message", toStr(values[0])); };
    if (!this.node.ctors.length) { if (args.length) throw new PSError(`Cannot find an overload for "new" and the argument count: "${args.length}".`, "MethodException"); up([]); return; }
    const { m, values } = this.pick(this.node.ctors, args, "new"); const scope = this.enter(m, self, values);
    up((m.baseArgs || []).map((a) => this.interp.expr(a, scope))); this.run(m, scope);
  }
  find(name, isStatic) { for (const c of this.chain()) { const list = c.node.methods.filter((m) => same(m.name, name) && m.static === isStatic); if (list.length) return { owner: c, list }; } return null; }
  call(self, name, args) { // undefined when there is no such method
    const found = this.find(name, !self); if (!found) return undefined;
    const { m, values } = this.pick(found.list, args, name); const out = found.owner.run(m, found.owner.enter(m, self, values)); if (out !== null) this.interp.trace?.returned(m, `${found.owner.name}.${m.name}`, out);
    return !m.type ? out : /^void$/i.test(m.type) ? null : castTo(out, m.type);
  }
  static(member, args) {
    if (!args) return this.slot(member).value;
    const out = this.call(null, member, args); if (out === undefined) throw new PSError(`Method invocation failed because [${this.name}] does not contain a method named '${member}'.`, "MethodNotFound"); return out;
  }
  slot(member) { for (const c of this.chain()) { const s = c.statics.get(member.toLowerCase()); if (s) return s; } throw new PSError(`The property '${member}' cannot be found on type [${this.name}].`, "PropertyNotFound"); }
  setStatic(member, value) { const s = this.slot(member); s.value = this.convert(s.spec, value); }
  cast(v) {
    if (v === null || v === undefined) return null; if (this.isInstance(v)) return v;
    if (v instanceof PSHash) { const o = this.create([]); for (const { key, value } of v.m.values()) setClassProp(o, toStr(key), value); return o; }
    if (!(v instanceof PSObj) && this.node.ctors.some((c) => c.params.length === 1)) return this.create([v]);
    throw new PSError(`Cannot convert the "${toStr(v)}" value of type "${typeOf(v)}" to type "${this.name}".`, "PSInvalidCastException");
  }
}
export function setClassProp(obj, name, value) {
  const spec = obj.specs.get(name.toLowerCase());
  if (!spec) throw new PSError(obj.isException && same(name, "Message") ? "'Message' is a ReadOnly property." : `The property '${name}' cannot be found on this object. Verify that the property exists and can be set.`, "PropertyNotFound");
  setProp(obj, name, spec.cls.convert(spec.p, value));
}
const exceptionText = (o) => `${o.type}: ${toStr(o.props.get("message").value)}`;
export const classText = (obj) => (obj.cls.find("ToString", false) ? toStr(obj.cls.call(obj, "ToString", [])) : obj.isException ? exceptionText(obj) : obj.type);
export const makeException = (typeName, args) => {
  const o = new PSObj(/^system\./i.test(typeName) ? typeName : `System.${typeName}`); o.isException = true; o.toStr = () => exceptionText(o);
  setProp(o, "Message", args.length ? toStr(args[0]) : `Exception of type '${o.type}' was thrown.`); return o;
};

/* ---------- definitions ---------- */
export const findType = (interp, name) => interp?.types.get(name.toLowerCase()) || null;
export function defineTypes(body, interp) { // classes and enums are known before the script starts
  const classes = [];
  for (const s of body) {
    if (s.t === "class") { const type = new ClassType(s, interp); classes.push(type); interp.types.set(s.name.toLowerCase(), type); }
    if (s.t !== "enum") continue;
    const type = new EnumType(s.name); let next = 0; interp.types.set(s.name.toLowerCase(), type);
    for (const m of s.members) { const value = m.value ? toNum(interp.expr(m.value, interp.global)) : next; type.add(m.name, value); next = value + 1; }
  }
  for (const c of classes) c.init();
}
