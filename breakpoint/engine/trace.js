// Records a run for the step-through view: before each line of the player's
// script, where it is, what every variable holds and how much has been printed.
// Shared by the three languages. Each one adds `scopes()`, which describes the
// variables without running any of the player's code.
const MAX_STEPS = 2000;
export const MAX_TEXT = 160;
export class TraceFull extends Error {}

// "[1, 2, …]": as many items as fit in `room`.
export function listText(items, open, close, one, { room = MAX_TEXT, depth = 0, between = ", " } = {}) {
  if (depth > 4) return `${open}…${close}`;
  const parts = []; let left = room;
  for (const item of items) {
    if (left <= 0) { parts.push("…"); break; }
    const text = one(item, left); parts.push(text); left -= text.length + between.length;
  }
  return `${open}${parts.join(between)}${close}`;
}

export class Recorder {
  // `inside(node, key)` is true where an expression holds statements, such as
  // $( ). Those on the same line as the code around them are not steps.
  constructor(body, inside = () => false) {
    this.steps = []; this.notes = []; this.full = false; this.names = null; this.here = 0;
    this.ids = new WeakMap(); this.nextId = 1;
    // Only the player's own lines are steps: not the test code, not other files.
    this.mine = new Set(); this.own = new Set(); const queue = [{ node: body, line: 0, within: false }];
    while (queue.length) {
      const { node, line, within } = queue.pop(); if (!node || typeof node !== "object" || this.mine.has(node)) continue;
      this.mine.add(node); const sameLine = within && (!node.line || node.line === line); if (!sameLine) this.own.add(node);
      const entries = node instanceof Map || node instanceof Set ? [...node.values()].map((v) => ["", v]) : Object.entries(node);
      for (const [key, value] of entries.reverse()) queue.push({ node: value, line: node.line || line, within: sameLine || inside(node, key) });
    }
  }
  // The test code shares the script's variables; from here its new names stay out of sight.
  testsStart(names) { this.names = new Set(names); }
  idOf(scope) { if (!this.ids.has(scope)) this.ids.set(scope, this.nextId++); return this.ids.get(scope); }
  isMine(node) { return this.mine.has(node); }
  step(node, scope, printed) {
    if (!node.line) return;
    this.here = this.isMine(node, scope) ? node.line : 0; // 0: not in the player's script
    if (!this.here || !this.own.has(node)) return;
    if (this.steps.length >= MAX_STEPS) { this.full = true; throw new TraceFull(); }
    this.push(node.line, scope, printed);
  }
  push(line, scope, printed) { this.steps.push({ line, printed, notes: this.notes, scopes: this.scopes(scope) }); this.notes = []; }
  // What just happened, shown with the next step.
  note(node, scope, text) { if (this.isMine(node, scope)) { this.notes.push(text); if (this.notes.length > 4) this.notes.shift(); } }
  // How things stood at the end. `errorLine` is the player's line that stopped the script, if one did.
  finish(scope, printed, errorLine = 0) { if (!this.full) this.push(0, scope, printed); return { steps: this.steps, full: this.full, errorLine }; }
}
