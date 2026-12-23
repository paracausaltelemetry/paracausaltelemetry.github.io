// PowerShell for the step-through view (trace.js). Values are described here
// rather than with toStr(), which could run the player's own ToString().
import { PSHash, PSObj, RegexMatch, ScriptBlock, fmtNum } from "./powershell.js?v=bp12";
import { PSChar, PSHashSet, PSQueue, typeOf } from "./powershell-types.js?v=bp12";
import { MAX_TEXT, Recorder, listText } from "./trace.js?v=bp12";

const cut = (s, room) => (s.length > room ? `${s.slice(0, room)}…` : s);
const NAMED = { "\n": "`n", "\t": "`t", "\r": "`r", "\0": "`0" };
const escaped = (c) => NAMED[c] || `\`u{${c.charCodeAt(0).toString(16)}}`;
const quote = (s) => {
  if (/[\u0000-\u001f]/.test(s)) return `"${s.replace(/[`"$]/g, "`$&").replace(/[\u0000-\u001f]/g, escaped)}"`;
  return `'${s.replaceAll("'", "''")}'`;
};
const shortType = (type) => type.split(".").pop().replace(/`\d+$/, "");
const blockText = (sb) => `{ ${(sb.text || "…").trim().replace(/^\{\s*|\s*\}$/g, "").replace(/\s+/g, " ")} }`;

export function describe(value, room = MAX_TEXT, depth = 0) {
  if (value === null || value === undefined) return "$null";
  if (typeof value === "string") return value.length > room ? `${quote(value.slice(0, room))}…` : quote(value);
  if (typeof value === "boolean") return value ? "$true" : "$false";
  if (typeof value === "number" || typeof value === "bigint") return fmtNum(value);
  const list = (items, open, close, one, between) => listText(items, open, close, one, { room, depth, between });
  const plain = (item, left) => describe(item, left, depth + 1);
  const pair = ([k, v], left) => `${typeof k === "string" && /^\w+$/.test(k) ? k : describe(k, left, depth + 1)} = ${describe(v, left, depth + 1)}`;
  if (Array.isArray(value)) return list(value, "@(", ")", plain);
  if (value instanceof PSHash) return list([...value.m.values()].map((e) => [e.key, e.value]), `${value.ordered ? "[ordered]" : ""}@{`, "}", pair, "; ");
  if (value instanceof PSHashSet) return list(value.items(), "HashSet(", ")", plain);
  if (value instanceof PSQueue) return list(value.stack ? [...value.items].reverse() : value.items, value.stack ? "Stack(" : "Queue(", ")", plain);
  if (value instanceof ScriptBlock) return cut(blockText(value), room);
  if (value instanceof RegexMatch) return `Match(${describe(value.m[0], room, depth + 1)})`;
  if (value instanceof PSObj) {
    if (value.isErrorRecord) return `Error(${describe(value.error.message, room, depth + 1)})`;
    const file = value.type.startsWith("System.IO.") && value.props.get("fullname")?.value;
    if (typeof file === "string") return cut(file, room);
    const type = /PSCustomObject$/.test(value.type) ? "" : shortType(value.type);
    return list([...value.props.values()].map((p) => [p.name, p.value]), `${type}@{`, "}", pair, "; ");
  }
  if (value instanceof PSChar) return `[char]${quote(value.c)}`;
  if (value.typeLiteral) return `[${value.typeLiteral}]`;
  return value.toPs ? cut(String(value.toPs()), room) : `<${shortType(typeOf(value))}>`; // dates, enums, versions, addresses
}

// Where an expression holds statements: $( ), @( ), script blocks, "$x = if ...".
const inside = (node, key) => ["subexpr", "arrayexpr", "stmt"].includes(node.t)
  || (node[key]?.t === "sb" && node.t !== "function")
  || (node.t === "for" && ["init", "test", "step"].includes(key));

const HIDDEN = new Set(["true", "false", "null", "error", "input", "pwd", "psboundparameters"]);
export class PowerShellTrace extends Recorder {
  constructor(body, interp, env) {
    super(body, inside);
    this.interp = interp;
    this.start = new Map([...interp.global.vars].map(([name, cell]) => [name, cell.value])); // $HOME and the rest, until the script changes them
    this.env = new Map([...interp.env].filter(([, v]) => !Object.hasOwn(env, v.name)).map(([name, v]) => [name, v.value]));
    this.spelling = new Map(); // names ignore case, so show them as the script first writes them
    const named = [...this.mine].filter((node) => typeof node.name === "string");
    const isVariable = (node) => node.t === "var" || node.t === "foreach";
    for (const node of [...named.filter(isVariable), ...named]) if (!this.spelling.has(node.name.toLowerCase())) this.spelling.set(node.name.toLowerCase(), node.name);
  }
  isState(key, value, main) {
    if (HIDDEN.has(key)) return false;
    if (key === "args") return Boolean(value?.length);
    return !main || (!(this.start.has(key) && this.start.get(key) === value) && (!this.names || this.names.has(key)));
  }
  scopes(scope) {
    const groups = [];
    for (let s = scope; s; s = s.parent) {
      const main = s === this.interp.global; const vars = [];
      for (const [key, { value }] of s.vars) if (this.isState(key, value, main)) vars.push([`$${this.spelling.get(key) ?? key}`, describe(value)]);
      if (main) for (const [key, v] of this.interp.env) if (!this.env.has(key) || this.env.get(key) !== v.value) vars.push([`$env:${v.name}`, describe(v.value)]);
      groups.push({ id: this.idOf(s), name: main ? "Main script" : s.label || "Script block", vars });
    }
    return groups;
  }
  condition(node, met) { this.note(node, null, `Line ${node.line}: the condition was ${met ? "$true" : "$false"}.`); }
  returned(node, name, value) { this.note(node, null, `${name} returned ${describe(value)}.`); }
  caught(node, line, error) { this.note(node, null, `${this.here ? `Line ${line} failed` : "Something failed"}, and a catch block caught it: ${cut(error.message, MAX_TEXT)}`); }
}
