// Breakpoint's study tools that need no page: which levels are worth another
// go, the test lab's fields, moving progress between browsers, and the case
// report. Kept apart from breakpoint-page.js so tests/breakpoint can run them.

const LEVEL_ID = /^(py|sh|ps|bh|iv)-\d+$/;
const CODE_KEY = /^(py|sh|ps|bh|iv)-\d+(:(python|bash|powershell))?$/;
const NOTE_KEY = /^((py|sh|ps|bh)-\d+|case-\d+)$/;
const REVISIT_AFTER = 21 * 24 * 60 * 60 * 1000;

// Solved with help, or solved three weeks ago or more.
export const worthRevisiting = (solved, now = Date.now()) => Boolean(solved && (solved.assisted || (solved.at && now - solved.at >= REVISIT_AFTER)));

// Passing without help clears an earlier "with help"; it never goes the other way.
export const solvedEntry = (before, { assisted, lang, now = Date.now() }) => ({ assisted: before ? Boolean(before.assisted && assisted) : Boolean(assisted), at: now, lang });

/* ---------- the test lab ---------- */
const hostLabel = (path) => { const name = path.split("/").pop().replace(/\.json$/, ""); return name === "registry" ? "The registry, as JSON" : `What ${name} returns, as JSON`; };
// What a level lets the player vary: { key, label, text }, filled in from one of its cases.
export function labFields(level, testCase) {
  const files = { ...level.files, ...testCase.files };
  const paths = new Set([...level.visibleFiles, ...Object.keys(level.files).filter((p) => p.startsWith("/host/")), ...Object.keys(testCase.files || {})]);
  for (const path of testCase.remove || []) paths.delete(path);
  const fields = [...paths].filter((p) => files[p] && !files[p].dir).map((p) => ({ key: `file:${p}`, label: p.startsWith("/host/") ? hostLabel(p) : p, text: files[p].text }));
  if (level.cases.some((c) => c.args?.length)) fields.push({ key: "args", label: "Arguments, one per line", text: (testCase.args || []).join("\n") });
  if (level.cases.some((c) => c.stdin)) fields.push({ key: "stdin", label: "Standard input", text: testCase.stdin || "" });
  const tail = testCase.tail ?? level.tail;
  if (tail && !level.secretTail) fields.push({ key: "tail", label: "Test code, run after your script", text: tail });
  return fields;
}
// Only edited fields replace the case's own values, so untouched files keep their exact bytes.
export function labCase(level, testCase, edits) {
  const out = { ...testCase, files: { ...testCase.files } };
  for (const [key, text] of Object.entries(edits)) {
    if (key === "args") out.args = text === "" ? [] : text.replace(/\n$/, "").split("\n");
    else if (key === "stdin" || key === "tail") out[key] = text;
    else { const path = key.slice(5); out.files[path] = { ...(testCase.files?.[path] ?? level.files[path]), text }; }
  }
  return out;
}

/* ---------- stepping through a run ---------- */
// The variables at one step, each marked if it is new or different since the
// last step that could see it.
export function stepVariables(steps, at) {
  return steps[at].scopes.map((scope) => {
    let before = null;
    for (let i = at - 1; i >= 0 && !before; i -= 1) before = steps[i].scopes.find((s) => s.id === scope.id) ?? null;
    const old = new Map(before?.vars);
    return { name: scope.name, vars: scope.vars.map(([name, value]) => ({ name, value, changed: at > 0 && old.get(name) !== value })) };
  });
}
// The next step on a line after this one, going round to the start; -1 if it never runs.
export function nextOnLine(steps, at, line) {
  for (let i = 1; i <= steps.length; i += 1) { const j = (at + i) % steps.length; if (steps[j].line === line) return j; }
  return -1;
}

/* ---------- moving progress to another browser ---------- */
export const backup = (state) => ({ app: "breakpoint", version: 1, saved: new Date().toISOString(), solved: state.solved, code: state.code, notes: state.notes, hints: state.hints, assisted: state.assisted });

// Adds a saved file to this browser's progress. Anything already here is kept;
// returns how many levels were newly solved. Throws if it is not a backup.
export function mergeBackup(state, data) {
  const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  if (!isObject(data) || data.app !== "breakpoint" || !isObject(data.solved)) throw new Error("not a Breakpoint progress file");
  const entries = (part, key) => Object.entries(isObject(data[part]) ? data[part] : {}).filter(([k]) => key.test(k));
  let added = 0;
  for (const [id, entry] of entries("solved", LEVEL_ID)) {
    if (!isObject(entry)) continue;
    const mine = state.solved[id];
    if (mine) { if (!entry.assisted) mine.assisted = false; continue; }
    state.solved[id] = { assisted: Boolean(entry.assisted), ...(Number.isFinite(entry.at) ? { at: entry.at } : {}), ...(typeof entry.lang === "string" ? { lang: entry.lang } : {}) };
    added += 1;
  }
  for (const [k, text] of entries("code", CODE_KEY)) if (typeof text === "string") state.code[k] ??= text;
  for (const [k, text] of entries("notes", NOTE_KEY)) if (typeof text === "string") state.notes[k] ||= text;
  for (const [id, n] of entries("hints", LEVEL_ID)) if (Number.isInteger(n) && n > 0) state.hints[id] = Math.max(state.hints[id] || 0, n);
  for (const [id, on] of entries("assisted", LEVEL_ID)) if (on === true) state.assisted[id] ??= true;
  return added;
}

/* ---------- notes and the case report ---------- */
// The steps of a case share one set of notes; every other level has its own.
export const noteKey = (track, level) => (track.unit ? `case-${level.act}` : level.id);

const EXTENSION = { python: "python", bash: "bash", powershell: "powershell" };
export function caseReport(track, act, state) {
  const steps = track.levels.filter((l) => l.act === act);
  const done = steps.filter((l) => state.solved[l.id]);
  const out = [`# Case ${act}: ${track.acts[act]}`, "", `${done.length} of ${steps.length} steps complete.`, "", "## Findings", ""];
  out.push(...(done.length ? done.map((l) => `- **${l.title}:** ${l.finding}`) : ["Nothing established yet."]));
  out.push("", "## Investigator's notes", "", state.notes[`case-${act}`]?.trim() || "None.", "", "## Scripts");
  for (const l of done) {
    const langs = [state.solved[l.id].lang, ...Object.keys(EXTENSION)];
    const lang = langs.find((id) => EXTENSION[id] && state.code[`${l.id}:${id}`]);
    if (lang) out.push("", `### ${l.title}`, "", `~~~~${EXTENSION[lang]}`, state.code[`${l.id}:${lang}`].trimEnd(), "~~~~");
  }
  return `${out.join("\n")}\n`;
}
