// Breakpoint's study tools that need no page: which levels are worth another
// go, the test lab's fields, moving progress between browsers, and the case
// report. Kept apart from breakpoint-page.js so tests/breakpoint can run them.

const LEVEL_ID = /^(wu|py|sh|ps|bh|iv)-\d+$/;
const CODE_KEY = /^((wu|py|sh|ps|bh|iv)-\d+(:(python|bash|powershell))?|play:(python|bash|powershell))$/;
const NOTE_KEY = /^((wu|py|sh|ps|bh)-\d+|case-\d+|play)$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
const A_DAY = 24 * 60 * 60 * 1000;

// Solved with help, or solved three weeks ago or more. Each time a level that
// was due is done again without help, the wait doubles, up to 24 weeks.
export const worthRevisiting = (solved, now = Date.now()) => Boolean(solved && (solved.assisted || (solved.at && now - solved.at >= 21 * A_DAY * 2 ** Math.min(solved.again || 0, 3))));

// Passing without help clears an earlier "with help"; it never goes the other way.
export const solvedEntry = (before, { assisted, lang, practised = false, now = Date.now() }) => {
  const again = assisted ? 0 : (before?.again || 0) + (practised && before && !before.assisted && worthRevisiting(before, now) ? 1 : 0);
  return { assisted: before ? Boolean(before.assisted && assisted) : Boolean(assisted), at: now, lang, ...(again ? { again } : {}) };
};

/* ---------- a review: a few levels worth another go, one after another ---------- */
// Those solved with help come first, then the ones solved longest ago. A level
// from the last day waits: the answer is still too fresh to test anyone.
export const reviewPicks = (ids, solved, now = Date.now()) => ids.filter((id) => worthRevisiting(solved[id], now) && !(now - solved[id].at < A_DAY * 0.8))
  .sort((a, b) => Number(Boolean(solved[b].assisted)) - Number(Boolean(solved[a].assisted)) || (solved[a].at || 0) - (solved[b].at || 0)).slice(0, 5);
// How it went, from { id: "alone" | "helped" | "skipped" }.
export function reviewSummary(done) {
  const count = (how) => Object.values(done).filter((x) => x === how).length;
  const parts = [["alone", "solved again without help"], ["helped", "solved with help"], ["skipped", "skipped"]].flatMap(([how, says]) => (count(how) ? [`${count(how)} ${says}`] : []));
  return `Review finished: ${parts.join(", ")}.`;
}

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
// Where "Next breakpoint" goes: the next stop, then the end of the run, then
// round to the first stop. -1 if the run never reaches a breakpoint.
export function nextBreak(steps, at, lines) {
  const stops = steps.flatMap((s, i) => (lines.includes(s.line) ? [i] : [])); if (!stops.length) return -1;
  return stops.find((i) => i > at) ?? (at < steps.length - 1 ? steps.length - 1 : stops[0]);
}
// What the line that has just run changed, to show beside it: { line, text }, or null.
export function lineValues(steps, at, room = 60) {
  if (at < 1) return null;
  const [scope] = steps[at].scopes; const changed = stepVariables(steps, at)[0]?.vars.filter((v) => v.changed) ?? []; if (!changed.length) return null;
  // Back from a function, the change belongs to the line that called it.
  let from = at - 1; while (from > 0 && steps[from].scopes[0]?.id !== scope.id) from -= 1;
  const { line } = steps[steps[from].scopes[0]?.id === scope.id ? from : at - 1]; if (!line) return null;
  const text = changed.map((v) => `${v.name} = ${v.value.replace(/\s+/g, " ")}`).join("  ");
  return { line, text: text.length > room ? `${text.slice(0, room - 1)}…` : text };
}

/* ---------- breakpoints ---------- */
// A debugger stops on lines that run, so a click beside a blank line or a
// comment moves down to the next one with code. 0 if there is none.
export function lineToStop(text, line) {
  const lines = text.split("\n");
  for (let i = Math.max(line, 1); i <= lines.length; i += 1) if (/^\s*[^\s#]/.test(lines[i - 1])) return i;
  return 0;
}
// Should a mistake be marked while the player is still typing? Only once they
// have left it. The line they are on may not be finished, and until it is, the
// code either side of it can look wrong as well. Line 0 is "not in the editor".
const UNFINISHED = /unexpected end of file|triple-quoted|terminator: ['"]@/; // the end of something is still to come
const OPEN = /never closed|Missing closing|incomplete|looking for matching|unterminated|terminator/; // the editor closes these itself, if the player lets it
export function worthMarking(text, { line, stderr }, caretLine, pairs = true) {
  const lines = text.split("\n"); const blank = (n) => !/\S/.test(lines[n - 1] ?? "");
  if (!line || blank(line) || lines[line - 1].includes("____")) return false; // a gap that is still to be filled in
  if (!caretLine) return true;
  if (UNFINISHED.test(stderr) || (!pairs && OPEN.test(stderr)) || (stderr.includes("Missing closing '}'") && lines.slice(caretLine).every((l) => !l.trim()))) return false;
  let next = caretLine + 1; while (next <= lines.length && blank(next)) next += 1;
  let last = caretLine; while (last > 1 && blank(last)) last -= 1;
  return line !== next && line !== last && line !== caretLine;
}
// Breakpoints stay with their code when lines are added or taken away above them.
export function moveBreaks(lines, before, after) {
  if (!lines.length || before === after) return lines;
  const a = before.split("\n"); const b = after.split("\n"); let top = 0; let end = 0;
  while (top < Math.min(a.length, b.length) && a[top] === b[top]) top += 1;
  while (end < Math.min(a.length, b.length) - top && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const moved = lines.map((line) => (line <= top ? line : line > a.length - end ? line + b.length - a.length : line <= b.length - end ? line : 0));
  return [...new Set(moved.filter((line) => line && /\S/.test(b[line - 1])))];
}

/* ---------- warm-ups ---------- */
// Trailing spaces, and blank lines at either end, never decide an answer (as in engine/check.js).
export const tidy = (text = "") => text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, "");
// Which line of a typed answer goes wrong first, without giving the right one away. 0 if it is right.
export function firstWrongLine(expected, answer) {
  const a = tidy(expected).split("\n"); const b = tidy(answer).split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if (a[i] !== b[i]) return i + 1;
  return 0;
}
// A saved order is only used if it still has the level's own lines in it.
export const sameLines = (a, b) => a.split("\n").sort().join("\n") === b.split("\n").sort().join("\n");

/* ---------- brackets and quotes in the editor ---------- */
const PAIRS = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'" };
const countOf = (text, c) => text.split(c).length - 1;
// What typing a key should do, or null to let it through:
// { move } steps over the character already there; otherwise replace from..to with text.
export function pairEdit(text, start, end, key) {
  const before = text[start - 1] ?? ""; const after = text[end] ?? "";
  if (key === "Backspace") return start === end && before && PAIRS[before] === after ? { from: start - 1, to: start + 1, text: "", caret: start - 1 } : null;
  const close = PAIRS[key]; const isQuote = close === key;
  if (start !== end) return close ? { from: start, to: end, text: key + text.slice(start, end) + close, caret: start + 1, caretEnd: end + 1 } : null;
  const from = text.lastIndexOf("\n", start - 1) + 1; const to = (text.indexOf("\n", start) + 1 || text.length + 1) - 1; const line = text.slice(from, to); const left = text.slice(from, start);
  if (/^\s*#/.test(left)) return null; // a comment is prose
  if (after === key && (isQuote ? countOf(line, key) % 2 === 0 && before !== "\\" : Object.values(PAIRS).includes(key) && countOf(line, key) >= countOf(line, Object.keys(PAIRS).find((k) => PAIRS[k] === key)))) return { move: true };
  if (!close || (after && !/[\s)\]},;:]/.test(after))) return null;
  if (isQuote && (countOf(left, key) % 2 === 1 || before === "\\" || before === key || (/\w/.test(before) && !/(?:^|[^\w])[rbfuRBFU]{1,2}$/.test(left)))) return null;
  return { from: start, to: start, text: key + close, caret: start + 1 };
}

/* ---------- the playground ---------- */
export const cleanPlay = (play) => ({
  files: (Array.isArray(play?.files) ? play.files : []).filter((f) => f && typeof f.name === "string" && typeof f.text === "string").map(({ name, text }) => ({ name, text })),
  args: typeof play?.args === "string" ? play.args : "", stdin: typeof play?.stdin === "string" ? play.stdin : ""
});
export const playCase = ({ files, args, stdin }) => ({
  name: "main", label: "", args: args === "" ? [] : args.replace(/\n$/, "").split("\n"), stdin: stdin && !stdin.endsWith("\n") ? `${stdin}\n` : stdin,
  files: Object.fromEntries(files.filter((f) => f.name.trim()).map((f) => [f.name.trim(), { text: f.text }]))
});

/* ---------- days, today's level and milestones ---------- */
// A day in the player's own time zone, as 2025-03-14.
export const dayKey = (at = Date.now()) => { const d = new Date(at); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); };
// Middays, so a clock change never skips or repeats a day.
export const dayBefore = (day, n = 1) => { const [y, m, d] = day.split("-").map(Number); return dayKey(new Date(y, m - 1, d - n, 12).getTime()); };
// Days in a row with something solved. A streak is still alive if the last day was yesterday.
export function streak(days, today = dayKey()) {
  let day = days[today] ? today : dayBefore(today); let n = 0;
  while (days[day]) { n += 1; day = dayBefore(day); }
  return n;
}
export function longestStreak(days) {
  let best = 0;
  for (const day of Object.keys(days)) if (!days[dayBefore(day)]) { let n = 0; for (let d = day; days[d]; d = dayBefore(d, -1)) n += 1; best = Math.max(best, n); }
  return best;
}
// The same pick all day for the same choices.
export function pickFor(day, ids) {
  let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return ids.length ? ids[h % ids.length] : null;
}
// tracks: [{ id, unit, levels: [{ id, act }] }]
export function milestones(tracks, solved, days) {
  const all = Object.keys(solved); const count = (id) => tracks.find((t) => t.id === id)?.levels.filter((l) => solved[l.id]).length ?? 0;
  const alone = all.filter((id) => !solved[id].assisted).length;
  const languages = ["python", "bash", "powershell"];
  const actDone = (t, act) => { const levels = t.levels.filter((l) => l.act === act); return levels.length > 0 && levels.every((l) => solved[l.id]); };
  const closed = tracks.filter((t) => t.unit).reduce((n, t) => n + [...new Set(t.levels.map((l) => l.act))].filter((act) => actDone(t, act)).length, 0);
  return [
    ["First light", "Solve your first level", all.length, 1],
    ["Warmed up", "Solve 15 warm-ups", count("warmups"), 15],
    ["First shift done", "Finish Act 1 in any language", Math.max(0, ...languages.map((id) => { const t = tracks.find((x) => x.id === id); return t ? Number(actDone(t, 1)) : 0; })), 1],
    ["Three tongues", "Solve 5 levels in each language", Math.min(...languages.map((id) => Math.min(5, count(id)))), 5],
    ["Under your own steam", "Solve 50 levels without the solution", alone, 50],
    ["Exterminator", "Fix 10 bug hunts", count("hunts"), 10],
    ["Case closed", "Finish an investigation", closed, 1],
    ["Every day counts", "Solve something 7 days in a row", longestStreak(days), 7],
    ["Century", "Solve 100 levels", all.length, 100],
    ["Paracausal", "Solve 250 levels", all.length, 250]
  ].map(([name, text, now, goal]) => ({ name, text, now: Math.min(now, goal), goal, done: now >= goal }));
}

/* ---------- moving progress to another browser ---------- */
export const backup = (state) => ({ app: "breakpoint", version: 1, saved: new Date().toISOString(), solved: state.solved, code: state.code, notes: state.notes, hints: state.hints, assisted: state.assisted, days: state.days, ...(state.play ? { play: state.play } : {}) });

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
    state.solved[id] = { assisted: Boolean(entry.assisted), ...(Number.isFinite(entry.at) ? { at: entry.at } : {}), ...(typeof entry.lang === "string" ? { lang: entry.lang } : {}), ...(Number.isInteger(entry.again) && entry.again > 0 ? { again: entry.again } : {}) };
    added += 1;
  }
  for (const [k, text] of entries("code", CODE_KEY)) if (typeof text === "string") state.code[k] ??= text;
  for (const [k, text] of entries("notes", NOTE_KEY)) if (typeof text === "string") state.notes[k] ||= text;
  for (const [id, n] of entries("hints", LEVEL_ID)) if (Number.isInteger(n) && n > 0) state.hints[id] = Math.max(state.hints[id] || 0, n);
  for (const [id, on] of entries("assisted", LEVEL_ID)) if (on === true) state.assisted[id] ??= true;
  for (const [day, n] of entries("days", DAY)) if (Number.isInteger(n) && n > 0) (state.days ??= {})[day] = Math.max(state.days[day] || 0, n);
  if (!state.play && isObject(data.play)) state.play = cleanPlay(data.play);
  return added;
}

/* ---------- one save, open in two tabs ---------- */
const KEYED = ["solved", "days", "code", "notes", "hints", "assisted", "open", "practice", "breaks"];
const OF_THE_TAB = ["track", "lang"]; // where this tab is, not progress
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The latest solve counts, and passing without help in either tab clears "with help".
const solvedInBoth = (a, b) => ({ ...((a.at || 0) >= (b.at || 0) ? a : b), assisted: Boolean(a.assisted && b.assisted) });
// Adds to this tab's state what another tab has saved. "before" is the save this
// tab last read or wrote, so that something deleted can be told from something
// new. If both tabs changed the same thing, this one's version is kept, and
// levels solved and days played are never taken away. Returns what is different
// here now, as "solved:py-01", "code:iv-01:bash" or "unlocked".
export function mergeSaved(before, mine, theirs) {
  const changed = [];
  const settle = (into, key, was, now, name, inBoth = null) => {
    const here = into[key]; if (same(now, was) || (inBoth ? now === undefined : same(now, here))) return;
    const touched = !same(here, was); if (touched && !inBoth) return;
    const value = touched ? inBoth(here, now, was) : now; if (same(value, here)) return;
    if (value === undefined) delete into[key]; else into[key] = value;
    changed.push(name);
  };
  const IN_BOTH = { solved: solvedInBoth, days: (a, b, was = 0) => a + b - was };
  for (const part of KEYED) {
    const into = (mine[part] ??= {}); const was = before[part] ?? {}; const now = theirs[part] ?? {};
    for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) settle(into, key, was[key], now[key], `${part}:${key}`, IN_BOTH[part]);
  }
  for (const key of new Set([...Object.keys(before), ...Object.keys(theirs)])) if (![...KEYED, ...OF_THE_TAB].includes(key)) settle(mine, key, before[key], theirs[key], key);
  for (const key of OF_THE_TAB) mine[key] ??= theirs[key];
  return changed;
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
