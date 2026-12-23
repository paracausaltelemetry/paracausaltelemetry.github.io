// Reads Breakpoint's level files (breakpoint/content/levels/<track>.md) into
// level objects, and works out each case's expected output by running the
// reference solution through the same engine the page uses.
//
// A track file is a run of levels, each opened by "@@@ level <id>":
//
//   @@@ level py-07
//   title: Count the failures
//   act: 2
//   concepts: open(), for loops, in
//   read: python-files            (manual anchors, comma separated)
//
//   lang: any                     (mixed tracks: python, bash, powershell, or any to give all three)
//   carry: evidence/hosts.txt     (cases: save the example's output as a file for the case's later steps)
//   kind: predict | order | fill   (warm-ups: type what the solution prints, or put its shuffled lines in order;
//                                  neither takes a starter, and predict and order need no ## check)
//   tail: secret                  (keep the test code out of the Test input tab: it gives the answer away)
//   finding: what was learned     (cases: shown in the notes of later steps)
//
//   ## learn         optional: the idea and a worked example, shown above the brief (```python run``` fences
//                    get their real output added: see breakpoint-examples.mjs). Never the level's own answer.
//   ## brief         markdown shown beside the editor
//   ## files         ```file auth.log``` fences (case=<name>, mode=, owner=, hidden; quote a path with spaces)
//   ## starter       ```python starter```
//   ## solution      ```python solution```  (+ optional ```python tail case=<name>```)
//   ## hints         a bullet list, revealed one at a time
//   ## debrief       markdown shown once the level is solved
//   ## check         case <name>: <label> | require /re/: msg | forbid /re/: msg | compare <path> | exit <name> <code>
import { renderMarkdown } from "../../js/markdown.js?v=276fa973-th";
import { grade, normalise, runCase } from "../../breakpoint/engine/check.js?v=bp12";
import { runExamples } from "./breakpoint-examples.mjs";
import { FENCE, attrs } from "./breakpoint-fences.mjs";

// A mixed track has no language of its own: each of its levels says `lang: bash`.
const LANGS = { python: "python", bash: "bash", powershell: "powershell", warmups: "", hunts: "", cases: "" };
const KINDS = ["predict", "order", "fill"];
const fences = (text) => [...text.matchAll(FENCE)].map((m) => ({ ...attrs(m[2]), body: m[3] ?? "" }));
const inline = (md) => renderMarkdown(md).trim().replace(/^<p>([\s\S]*)<\/p>$/, "$1");

export function parseTrack(text, track) {
  const lang = LANGS[track];
  if (lang === undefined) throw new Error(`Unknown track ${track}`);
  return text.replace(/\r\n/g, "\n").split(/^@@@ level /m).slice(1).map((chunk) => parseLevel(chunk, track, lang));
}

function parseLevel(chunk, track, trackLang) {
  const nl = chunk.indexOf("\n"); const id = chunk.slice(0, nl).trim();
  const body = chunk.slice(nl + 1);
  const firstSection = body.search(/^## /m);
  const meta = {};
  for (const line of body.slice(0, firstSection < 0 ? body.length : firstSection).split("\n")) {
    const m = /^(\w[\w-]*):\s*(.*)$/.exec(line.trim()); if (m) meta[m[1]] = m[2].trim();
  }
  const sections = {};
  const parts = body.slice(firstSection).split(/^## (\w+)[ \t]*$/m);
  for (let i = 1; i < parts.length; i += 2) sections[parts[i].toLowerCase()] = parts[i + 1].trim();
  const fail = (msg) => { throw new Error(`${id}: ${msg}`); };
  const kind = meta.kind || "";
  if (kind && !KINDS.includes(kind)) fail(`unknown kind ${kind}`);
  const puzzle = kind === "predict" || kind === "order";
  if (puzzle) sections.check ||= "- case main: The script";
  if (kind === "predict") sections.brief ||= "Read the script. Then type **exactly** what it prints, one line for each line of output.";
  for (const need of ["brief", ...(puzzle ? [] : ["starter"]), "solution", "hints", "check"]) if (!sections[need]) fail(`missing ## ${need}`);

  const langs = trackLang ? [trackLang] : meta.lang === "any" ? ["python", "bash", "powershell"] : [LANGS[meta.lang] || fail("missing lang")]; const lang = langs[0];
  const all = Object.values(sections).flatMap(fences);
  const code = (kind, of = lang) => all.find((f) => f.kind === of && f.name === kind)?.body ?? fail(`missing ${of} ${kind} fence`);
  const fileOf = (f) => ({ text: f.opts.nonl ? f.body : `${f.body}\n`, ...(f.opts.mode ? { mode: parseInt(f.opts.mode, 8) } : {}), ...(f.opts.owner ? { owner: f.opts.owner } : {}), ...(f.opts.group ? { group: f.opts.group } : {}), ...(f.opts.mtime ? { mtime: f.opts.mtime } : {}) });
  const files = {}; const caseFiles = {}; const hiddenFiles = new Set(); const removed = {};
  for (const f of fences(sections.files || "")) {
    if (f.kind === "dir") { (f.opts.case ? (caseFiles[f.opts.case] ??= {}) : files)[f.name] = { dir: true, ...(f.opts.mode ? { mode: parseInt(f.opts.mode, 8) } : {}), ...(f.opts.owner ? { owner: f.opts.owner } : {}) }; continue; }
    if (f.kind === "remove") { (removed[f.opts.case] ??= []).push(f.name); continue; }
    if (f.kind !== "file") continue;
    if (!f.name) fail("a file fence needs a path");
    if (f.opts.case) (caseFiles[f.opts.case] ??= {})[f.name] = fileOf(f);
    else { files[f.name] = fileOf(f); if (f.opts.hidden || f.name.startsWith("/host/")) hiddenFiles.add(f.name); }
  }
  const tails = Object.fromEntries(all.filter((f) => f.kind === lang && f.name === "tail").map((f) => [f.opts.case || "*", f.body]));
  const argsOf = Object.fromEntries(all.filter((f) => f.kind === "args").map((f) => [f.opts.case || "*", f.body.split("\n").filter((l) => l !== "")]));
  const stdinOf = Object.fromEntries(all.filter((f) => f.kind === "stdin").map((f) => [f.opts.case || "*", `${f.body}\n`]));

  const cases = []; const require = []; const forbid = []; const compare = []; const exits = {};
  for (const raw of sections.check.split("\n")) {
    const line = raw.replace(/^[-*]\s*/, "").trim(); if (!line) continue;
    let m;
    if ((m = /^case (\S+):\s*(.*)$/.exec(line))) cases.push({ name: m[1], label: m[2] });
    else if ((m = /^(require|forbid) \/(.+)\/(\w*):\s*(.*)$/.exec(line))) (m[1] === "require" ? require : forbid).push({ pattern: m[2], flags: m[3], message: m[4] });
    else if ((m = /^compare (\S+)$/.exec(line))) compare.push(m[1]);
    else if ((m = /^exit (\S+) (\d+)$/.exec(line))) exits[m[1]] = Number(m[2]);
    else fail(`cannot read check line "${line}"`);
  }
  if (!cases.length) fail("needs at least one case");
  const level = {
    id, track, lang, title: meta.title || fail("missing title"), act: Number(meta.act || 1), concepts: (meta.concepts || "").split(",").map((s) => s.trim()).filter(Boolean),
    read: (meta.read || "").split(",").map((s) => s.trim()).filter(Boolean), difficulty: meta.difficulty || "",
    ...(sections.learn ? { learn: renderMarkdown(runExamples(sections.learn, id)) } : {}),
    brief: renderMarkdown(sections.brief), debrief: sections.debrief ? renderMarkdown(sections.debrief) : "",
    hints: sections.hints.split(/^[-*] /m).map((h) => h.trim()).filter(Boolean).map(inline),
    ...(langs.length > 1 ? { variants: Object.fromEntries(langs.map((l) => [l, { starter: code("starter", l), solution: code("solution", l) }])) } : {}),
    ...(meta.tail === "secret" ? { secretTail: true } : {}),
    ...(meta.carry ? { carry: meta.carry } : {}), ...(meta.finding ? { finding: meta.finding } : {}),
    ...(kind ? { kind } : {}), starter: puzzle ? "" : code("starter"), solution: code("solution"), tail: tails["*"] ?? "",
    files, visibleFiles: Object.keys(files).filter((p) => !hiddenFiles.has(p)), require, forbid,
    cases: cases.map((c, i) => ({
      name: c.name, label: c.label, hidden: i > 0, files: caseFiles[c.name] || {}, remove: removed[c.name] || [],
      args: argsOf[c.name] ?? argsOf["*"] ?? [], stdin: stdinOf[c.name] ?? stdinOf["*"] ?? "", ...(tails[c.name] !== undefined ? { tail: tails[c.name] } : {}), compare
    }))
  };
  for (const name of Object.keys(caseFiles)) if (!cases.some((c) => c.name === name)) fail(`files for unknown case ${name}`);
  return level;
}

// Lines changed or added to turn one script into another (whole lines, longest common subsequence).
export function changedLines(from, to) {
  const a = from.split("\n"); const b = to.split("\n"); let row = Array(b.length + 1).fill(0);
  for (const line of a) { const next = [0]; b.forEach((other, j) => next.push(line === other ? row[j] + 1 : Math.max(row[j + 1], next[j]))); row = next; }
  return Math.max(a.length, b.length) - row[b.length];
}

// Fill in each case's expected output from the reference solution, and refuse
// a level whose solution errors, prints nothing, or breaks its own rules.
export function solveLevel(level) {
  for (const c of level.cases) {
    const r = runCase(level, level.solution, c);
    if (r.error) throw new Error(`${level.id} case ${c.name}: the solution failed: ${r.stderr.trim()}`);
    c.expect = normalise(r.stdout);
    c.exit = r.exit;
    c.expectFiles = Object.fromEntries((c.compare || []).map((path) => [path, normalise(r.vfs.read(path) ?? "")]));
    delete c.compare;
    if (!c.expect && !Object.keys(c.expectFiles).length) throw new Error(`${level.id} case ${c.name}: the solution printed nothing`);
  }
  if (level.kind === "order") level.starter = shuffled(level);
  for (const version of versionsOf(level)) {
    const check = grade(version, version.solution);
    if (!check.pass) throw new Error(`${level.id}: the ${version.lang} solution does not pass its own check: ${JSON.stringify(check.problems.concat(check.cases.filter((c) => !c.pass).map((c) => [c.name, c.difference, c.stderr])))}`);
  }
  return level;
}

// The solution's lines in an order that does not work, and the same one on every build.
function shuffled(level) {
  const lines = level.solution.split("\n"); let seed = [...level.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0;
  if (lines.some((line) => !line.trim())) throw new Error(`${level.id}: a level to put in order cannot have blank lines`);
  const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 8) % n; };
  for (let tries = 0; tries < 200; tries += 1) {
    const out = [...lines];
    for (let i = out.length - 1; i > 0; i -= 1) { const j = random(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    if (out.filter((line, i) => line === lines[i]).length <= lines.length / 3 && !grade(level, out.join("\n")).pass) return out.join("\n");
  }
  throw new Error(`${level.id}: every order seems to work`);
}

// A level that takes any language, once per language; every other level just as it is.
export const versionsOf = (level) => (level.variants ? Object.entries(level.variants).map(([lang, code]) => ({ ...level, ...code, lang })) : [level]);

// Hand a solved step's output to the later steps of its case.
export function carryEvidence(level, levels) {
  if (!level.carry) return;
  for (const later of levels.slice(levels.indexOf(level) + 1)) {
    if (later.act !== level.act || later.files[level.carry]) continue;
    later.files[level.carry] = { text: `${level.cases[0].expect}\n` }; later.visibleFiles.push(level.carry);
  }
}
