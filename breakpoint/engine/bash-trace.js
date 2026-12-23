// Bash for the step-through view (trace.js): one step per command line, however
// many commands its pipeline has. Everything is text, shown quoted as you would
// type it.
import { MAX_TEXT, Recorder, listText } from "./trace.js?v=bp12";

const CONTROL = /[\u0000-\u001f]/;
const NAMED = { "\n": "\\n", "\t": "\\t", "\r": "\\r" };
const escaped = (c) => NAMED[c] || `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`;
const quote = (s) => {
  if (/^[\w@%+=:,./-]+$/.test(s)) return s;
  if (CONTROL.test(s)) return `$'${s.replace(/[\\']/g, "\\$&").replace(/[\u0000-\u001f]/g, escaped)}'`;
  return `'${s.replaceAll("'", "'\\''")}'`;
};
const text = (value, room = MAX_TEXT) => { const s = String(value); return s.length > room ? `${quote(s.slice(0, room))}…` : quote(s); };

export function describe(cell) {
  if (cell.ref) return `(another name for ${cell.ref})`;
  if (!(cell.v instanceof Map)) return text(cell.v);
  const items = cell.assoc ? [...cell.v] : [...cell.v].sort((a, b) => a[0] - b[0]);
  const keyed = cell.assoc || items.some(([k], i) => k !== String(i)); // keys only where they are not 0, 1, 2...
  return listText(items, "(", ")", ([k, v], left) => `${keyed ? `[${k}]=` : ""}${text(v, left)}`, { between: " " });
}

const PLAIN = new Set(["simple", "cond", "arith", "subshell"]);
export class BashTrace extends Recorder {
  constructor(body, sh, env) {
    super(body, (node, key) => node.t === "cmd" || node.t === "proc" || (key === "test" && (node.t === "if" || node.t === "while")));
    // PATH, HOME and the rest only matter once the script changes them.
    this.start = new Map([...sh.vars].filter(([name]) => !Object.hasOwn(env, name)).map(([name, cell]) => [name, cell.v]));
  }
  isMine(node) { return this.mine.has(node) || this.mine.has(node.first?.cmds[0]); } // each part of a pipeline runs as an item of its own
  scopes(sh) {
    const now = new Map(sh.vars); let { args } = sh; const groups = [];
    const shown = (name) => { const cell = now.get(name); return cell && (cell.v !== undefined || cell.ref); };
    const list = (names) => [...args.slice(0, 9).map((v, i) => [`$${i + 1}`, text(v)]), ...names.filter(shown).map((n) => [n, describe(now.get(n))])];
    for (const call of [...sh.calls].reverse()) { // the innermost function first, then what each one had hidden
      groups.push({ id: this.idOf(call), name: `${call.name}()`, vars: list([...call.locals.keys()]) });
      for (const [name, old] of call.locals) if (old) now.set(name, old); else now.delete(name);
      args = call.args;
    }
    const unchanged = (n) => this.start.has(n) && this.start.get(n) === now.get(n).v;
    const names = [...now.keys()].filter((n) => n !== "PIPESTATUS" && !unchanged(n) && (!this.names || this.names.has(n)));
    groups.push({ id: 0, name: "Main script", vars: list(names) });
    if (sh.level) groups[0].name += ", in a subshell"; // its changes are lost when it ends
    return groups;
  }
  condition(cmd, met) { this.note(cmd, null, `Line ${cmd.line}: the condition was ${met ? "true" : "false"}.`); }
  skipped(item, op, status) { this.note(item, null, `Line ${item.line}: the part after ${op} was skipped, as the exit status was ${status}.`); }
  returned(body, name, status) { this.note(body, null, `${name}() finished with exit status ${status}.`); }
  ended(item, status) {
    if (!status || item.rest.length || !this.own.has(item) || !PLAIN.has(item.first.cmds.at(-1).t)) return;
    if (!/\(\) finished with/.test(this.notes.at(-1) || "")) this.note(item, null, `Line ${item.line} ended with exit status ${status}.`);
  }
  stopped(cmd, status) { this.note(cmd, null, `Line ${cmd.line} failed with exit status ${status}, so set -e stopped it there.`); }
  failed(message) { if (this.here) this.notes.push(`Line ${this.here}: ${message}`); }
}
