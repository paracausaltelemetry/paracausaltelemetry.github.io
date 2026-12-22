// Python for the step-through view (trace.js). Values are described here rather
// than with repr(), which could run the player's own __repr__ and change what
// the script does.
import { PyBytes, PyClass, PyDict, PyFunc, PyInst, PyIter, PyModule, PyNative, PyObj, PySet, PyTuple, repr } from "./python-types.js?v=bp10";
import { MAX_TEXT, Recorder, listText } from "./trace.js?v=bp10";

export function describe(value, room = MAX_TEXT, depth = 0) {
  if (typeof value === "string") return value.length > room ? `${repr(value.slice(0, room))}…` : repr(value);
  if (value instanceof PyBytes) return value.b.length > room ? `<${value.b.length} bytes>` : repr(value);
  const list = (items, open, close, one) => listText(items, open, close, one, { room, depth });
  const plain = (item, left) => describe(item, left, depth + 1);
  const pair = ([k, v], left) => `${describe(k, left, depth + 1)}: ${describe(v, left, depth + 1)}`;
  if (Array.isArray(value)) return list(value, "[", "]", plain);
  if (value instanceof PyTuple) {
    if (value.fields) return list(value.fields.map((f, i) => [f, value.a[i]]), `${value.name}(`, ")", ([f, v], left) => `${f}=${describe(v, left, depth + 1)}`);
    return value.a.length === 1 ? `(${describe(value.a[0], room, depth + 1)},)` : list(value.a, "(", ")", plain);
  }
  if (value instanceof PyDict) return value.kind === "dict" ? list(value.m.values(), "{", "}", pair) : list(value.m.values(), `${value.kind}({`, "})", pair);
  if (value instanceof PySet) return value.m.size ? list(value.m.values(), "{", "}", plain) : "set()";
  if (value instanceof PyInst) return list(value.d, `${value.cls.name}(`, ")", ([name, v], left) => `${name}=${describe(v, left, depth + 1)}`);
  if (value instanceof PyIter) return `<${value.kind}>`;
  if (value instanceof PyObj) return value.type === "range" ? repr(value) : `<${value.type || "object"}>`;
  return repr(value);
}

// Functions, classes and imports are part of the script, not its state.
const isState = (name, value) => !/^__\w+__$/.test(name) && !(value instanceof PyFunc || value instanceof PyClass || value instanceof PyNative || value instanceof PyModule);

export class Trace extends Recorder {
  scopes(scope) {
    const groups = [];
    for (let s = scope; s; s = s.parent) {
      if (s.kind === "comp" || (s.kind === "class" && s !== scope)) continue; // methods do not see class variables by name
      const fn = s.fn?.node.name;
      const name = s.kind === "module" ? "Main script" : s.kind === "class" ? `class ${s.owner.name}` : `${s.fn.owner ? `${s.fn.owner.name}.` : ""}${fn}()`;
      const vars = [];
      for (const [key, value] of s.vars) if (isState(key, value) && (s.kind !== "module" || !this.names || this.names.has(key))) vars.push([key, describe(value)]);
      groups.push({ id: this.idOf(s), name, vars });
    }
    return groups;
  }
  isMine(node, scope) { return this.mine.has(node) && scope.fn?.node.name !== "<lambda>"; }
  condition(node, scope, result) { this.note(node, scope, `Line ${node.line}: the condition was ${result ? "True" : "False"}.`); }
  returned(node, scope, value) { this.note(node, scope, `${scope.fn?.node.name}() returned ${describe(value)}.`); }
  caught(node, scope, error) { this.note(node, scope, `${error.file === "main.py" ? `Line ${error.line} raised` : "The script caught"} ${error.value.cls.name}${error.file === "main.py" ? ", and an except block caught it" : ""}.`); }
}
