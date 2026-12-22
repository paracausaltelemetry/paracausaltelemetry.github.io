// Breakpoint level tests: every reference solution passes every case, every
// starter fails (so no level is solved before the player types), and the ids
// are unique and in order. Run: node tests/breakpoint/run.mjs [level-id...]
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { carryEvidence, parseTrack, solveLevel, versionsOf } from "../../scripts/lib/breakpoint-levels.mjs";
import { runBash } from "../../breakpoint/engine/bash.js?v=bp10";
import { runPowerShell } from "../../breakpoint/engine/powershell.js?v=bp10";
import { runPython } from "../../breakpoint/engine/python.js?v=bp10";
import { gradeLab } from "../../breakpoint/engine/lab.js?v=bp10";
import { backup, caseReport, cleanPlay, dayBefore, dayKey, firstWrongLine, labCase, labFields, longestStreak, mergeBackup, milestones, nextOnLine, pairEdit, pickFor, playCase, sameLines, solvedEntry, stepVariables, streak, worthRevisiting } from "../../breakpoint/study.js?v=bp11";
import { explain, sections } from "../../breakpoint/explain.js?v=bp1";
import { RUNNERS, firstDifference, grade, normalise, runCase } from "../../breakpoint/engine/check.js?v=bp10";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const only = new Set(process.argv.slice(2));
let failures = 0; let count = 0; const seen = new Set();
const fail = (msg) => { failures += 1; console.error(`FAIL ${msg}`); };

for (const track of ["warmups", "python", "bash", "powershell", "hunts", "cases"]) {
  let levels;
  try { levels = parseTrack(readFileSync(join(root, "breakpoint", "content", "levels", `${track}.md`), "utf8"), track); }
  catch (e) { fail(`${track}: ${e.message}`); continue; }
  for (const level of levels) {
    if (seen.has(level.id)) fail(`${level.id}: duplicate id`); seen.add(level.id);
    if (only.size && !only.has(level.id) && !level.carry) continue;
    count += 1;
    const started = Date.now();
    try { solveLevel(level); carryEvidence(level, levels); } catch (e) { fail(e.message); continue; }
    const starter = grade(level, level.starter);
    for (const version of versionsOf(level)) if (grade(version, version.starter).pass) fail(`${level.id}: the ${version.lang} starter code already passes`);
    // A bug hunt has to look right: the example passes and only hidden cases fail.
    if (track === "hunts" && !starter.cases[0].pass) fail(`${level.id}: the buggy script should pass the example`);
    const ms = Date.now() - started;
    // Test input: the reference agrees with itself on every case, and a bug hunt's bug can be found there.
    const labs = level.cases.map((c) => labCase(level, c, Object.fromEntries(labFields(level, c).map((f) => [f.key, f.text]))));
    for (const c of labs) { const r = gradeLab(level, level.solution, c); if (!r.pass || r.referenceFailed) fail(`${level.id}: the solution differs from itself in the test lab on ${c.name}`); }
    if (track === "hunts" && !labFields(level, level.cases[0]).length) fail(`${level.id}: a bug hunt needs input the player can change`);
    if (track === "hunts" && !labs.some((c) => !gradeLab(level, level.starter, c).pass)) fail(`${level.id}: the test lab cannot show the bug`);
    if (level.act === 1 && ["python", "bash", "powershell"].includes(track) && !level.learn) fail(`${level.id}: a beginner level needs a "## learn" section`);
    if (ms > 4000) fail(`${level.id}: checking took ${ms}ms`);
    if (only.size) for (const c of level.cases) console.log(`--- ${level.id} ${c.name} (exit ${c.exit})\n${c.expect}`);
  }
}
// Step through: recording a run never changes it, and every step is a line of the script.
const python = (code, more = {}) => runPython({ code, trace: true, ...more });
for (const track of only.size ? [] : ["warmups", "python", "bash", "powershell", "hunts", "cases"]) {
  for (const level of parseTrack(readFileSync(join(root, "breakpoint", "content", "levels", `${track}.md`), "utf8"), track).flatMap(versionsOf)) {
    for (const code of [level.solution, level.starter]) {
      const where = `${level.id} (${level.lang})`;
      const plain = runCase(level, code, level.cases[0]); const r = runCase(level, code, level.cases[0], { trace: true }); const total = code.split("\n").length;
      if (!r.trace) { if (!plain.error) fail(`${where}: nothing was recorded`); continue; }
      if (!r.trace.full && (r.stdout !== plain.stdout || r.stderr !== plain.stderr || r.exit !== plain.exit)) fail(`${where}: stepping through changed the result`);
      if (r.trace.full && !plain.stdout.startsWith(r.stdout)) fail(`${where}: a cut-short recording printed something else`);
      if (r.trace.steps.some((s, i, all) => s.line > total || (s.line < 1 && i < all.length - 1))) fail(`${where}: a step is not a line of the script`);
      if (r.trace.steps.some((s, i, all) => i && s.printed < all[i - 1].printed)) fail(`${where}: the printed output went backwards`);
      if (code === level.solution && !r.trace.steps.some((s) => s.line)) fail(`${where}: the solution has no steps`);
    }
  }
}
{
  const expect = (name, ok) => { if (!ok) fail(`step through: ${name}`); };
  const loop = python("n = 2\nwhile n:\n    n -= 1\nfor p in [7]:\n    print(p)").trace.steps;
  expect("loops come back to their first line", loop.map((s) => s.line).join() === "1,2,3,2,3,2,4,5,4,0");
  expect("conditions are explained", loop[2].notes[0] === "Line 2: the condition was True." && loop[6].notes[0] === "Line 2: the condition was False.");
  expect("changes are marked", stepVariables(loop, 3)[0].vars[0].changed && !stepVariables(loop, 2)[0].vars[0].changed);
  expect("a line can be jumped to", nextOnLine(loop, 1, 3) === 2 && nextOnLine(loop, 4, 3) === 2 && nextOnLine(loop, 0, 9) === -1);
  const calls = python("class H:\n    def __init__(self):\n        self.n = 1\n    def __repr__(self):\n        print('SIDE')\n        return 'x'\ndef f(a):\n    return a + 1\nh = H()\nb = f(1)", { tail: "_secret = 5\nf(2)" });
  const end = calls.trace.steps.at(-1).scopes[0].vars;
  expect("looking at an object never runs its code", !calls.stdout.includes("SIDE") && end.some(([k, v]) => k === "h" && v === "H(n=1)"));
  expect("the test code's variables stay hidden", !end.some(([k]) => k === "_secret") && calls.trace.steps.some((s) => s.notes.includes("f() returned 2.")));
  const endless = python("n = 0\nwhile True:\n    try:\n        n += 1\n    finally:\n        pass"); expect("an endless loop is cut short", endless.trace.full && endless.trace.steps.length === 2000);
  const cycle = python("a = []\na.append(a)\nb = {'x': a, 'y': 'z' * 9999}\nc = 1 / 0"); expect("large and circular values stay short", JSON.stringify(cycle.trace.steps).length < 5000 && cycle.error.line === 4);
}
{
  const expect = (name, ok) => { if (!ok) fail(`step through: ${name}`); };
  const lines = (r) => r.trace.steps.map((s) => s.line).join();
  const seen = (r, name) => r.trace.steps.map((s) => s.scopes.flatMap((g) => g.vars).find(([k]) => k === name)?.[1]).filter((v, i, all) => !i || v !== all[i - 1]).join();
  const noted = (r, text) => r.trace.steps.some((s) => s.notes.some((n) => n.includes(text)));
  const bash = (code, more = {}) => runBash({ code, trace: true, ...more }); const ps = (code, more = {}) => runPowerShell({ code, trace: true, ...more });

  const pipe = bash("n=0\nprintf 'a\\nb\\n' | sort | while read -r x; do\n  n=$((n + 1))\ndone\necho \"$n\"");
  expect("a Bash pipeline is one step, and its loop has its own", lines(pipe) === "1,2,3,2,3,2,5,0");
  expect("a subshell's changes are lost, visibly", seen(pipe, "n") === ",0,1,2,0" && pipe.trace.steps[2].scopes[0].name.includes("in a subshell") && !pipe.trace.steps[6].scopes[0].name.includes("subshell"));
  const fn = bash("v=out\nf() {\n  local v=$1\n  echo \"$v\"\n  return 2\n}\ngot=$(f in)\nf 'a b' || true", { tail: "_t=1\nf z" });
  expect("Bash locals hide the outer variable", fn.trace.steps.some((s) => s.scopes[0].name === "f()" && s.scopes[0].vars.some(([k, v]) => k === "v" && v === "'a b'") && s.scopes[1].vars.some(([k, v]) => k === "v" && v === "out")));
  expect("Bash shows arguments and exit statuses", seen(fn, "$1").includes("in") && noted(fn, "f() finished with exit status 2."));
  expect("captured output does not count as printed", fn.trace.steps.find((s) => s.line === 8).printed === 0 && !seen(fn, "_t"));
  const elif = bash("x=2\nif [ $x = 1 ]; then\n  echo a\nelif [ $x = 2 ]; then\n  echo b\nfi\nfalse && echo c\nset -e\nfalse\necho d");
  expect("Bash elif is a step", lines(elif) === "1,2,4,5,7,8,9,0" && noted(elif, "Line 4: the condition was true."));
  expect("Bash says why a line was skipped or stopped", noted(elif, "the part after && was skipped") && noted(elif, "set -e stopped it there"));
  expect("Bash arrays are readable", seen(bash("a=(1 'b c')\ndeclare -A m=([k]=v)\n:"), "a") === ",(1 'b c')" && seen(bash("declare -A m=([k]=v)\n:"), "m") === ",([k]=v)");
  expect("an endless Bash loop is cut short", bash("while true; do :; done").trace.full);

  const each = ps("$Total = 0\n1..2 | ForEach-Object {\n  $total += $_\n}\nforeach ($n in 5) {\n  $n\n}\nfor ($i = 0; $i -lt 1; $i++) {\n  $i\n}\ndo {\n  $Total--\n} while ($Total -gt 2)");
  expect("PowerShell blocks and loops step by line", lines(each) === "1,2,3,3,5,6,5,8,9,8,11,12,13,0");
  expect("PowerShell shows $_ and keeps the spelling of names", seen(each, "$_") === ",1,2," && each.trace.steps.at(-1).scopes[0].vars.some(([k]) => k === "$Total"));
  const cls = ps("class U {\n  [string]$N\n  [string] ToString() { Write-Host 'SIDE'; return 'x' }\n}\n$u = [U]::new()\n$u.N = 'bob'\n$h = @{ k = @(1, $null, $true) }\n$h['self'] = $h\n[int]'x'");
  expect("looking at a PowerShell object never runs its code", !cls.stdout.includes("SIDE") && seen(cls, "$u").endsWith("U@{N = 'bob'}") && seen(cls, "$h").includes("@{k = @(1, $null, $true)"));
  expect("a PowerShell error marks the player's line", cls.trace.errorLine === 9 && ps("$a = 1", { tail: "[int]'x'" }).trace.errorLine === 0);
  const branch = ps("function Get-A($n) {\n  if ($n -gt 5) {\n    'big'\n  } elseif ($n -gt 1) {\n    'mid'\n  }\n}\n$r = Get-A 2\ntry {\n  throw 'no'\n} catch {\n  $m = \"$_\"\n}", { tail: "$hiddenTest = 1" });
  expect("PowerShell branches, returns and catches are explained", lines(branch) === "1,8,2,4,5,9,10,12,0" && noted(branch, "Line 4: the condition was $true.") && noted(branch, "Get-A returned 'mid'.") && noted(branch, "a catch block caught it: no"));
  expect("PowerShell test variables stay hidden", !seen(branch, "$hiddentest") && seen(branch, "$m") === ",'no'");
}
// Warm-ups: the puzzles need everything the page relies on.
for (const l of only.size ? [] : JSON.parse(readFileSync(join(root, "breakpoint", "levels", "warmups.json"), "utf8")).levels) {
  if (!["predict", "order", "fill"].includes(l.kind)) fail(`${l.id}: a warm-up needs a kind`);
  if (l.kind === "order" && (!sameLines(l.starter, l.solution) || l.starter === l.solution)) fail(`${l.id}: the shuffled lines are not the solution's`);
  if (l.kind === "predict" && (l.cases.length !== 1 || firstWrongLine(l.cases[0].expect, `${l.cases[0].expect}  \n`) || !firstWrongLine(l.cases[0].expect, "nope"))) fail(`${l.id}: the answer cannot be marked`);
  if (l.kind === "fill" && !l.starter.includes("____")) fail(`${l.id}: there is no gap to fill`);
}
// Engine fixtures: each script's .out file was recorded from the real language.
let fixtures = 0; const dir = join(root, "tests", "breakpoint", "fixtures"); const langs = { py: "python", sh: "bash", ps1: "powershell" };
for (const file of only.size ? [] : readdirSync(dir).filter((f) => !f.endsWith(".out"))) {
  fixtures += 1; const read = (f) => normalise(readFileSync(join(dir, f), "utf8"));
  const result = RUNNERS[langs[file.split(".").pop()]]({ code: `${read(file)}\n` }); const difference = firstDifference(read(`${file}.out`), normalise(result.stdout));
  if (difference) fail(`${file}: line ${difference.line} should be "${difference.expected}", got "${difference.got}" ${result.stderr}`);
}
// Common mistakes: each is run for real, and its message must be explained with these words.
const MISTAKES = {
  python: [["pritn('a')", "print"], ["nmae = 1\nname = 2\nprint(naem)", "name"], ["print(missing_thing)", "exists yet"], ["print('a'", "no partner"], ["print('a)", "no matching quote"], ["if True\n    print(1)", "`:`"], ["if True:\nprint(1)", "indented"], ["  print(1)", "further right"], ["print('n: ' + 3)", "f-string"], ["print('3' - 1)", "int()"], ["x = [1]\nprint(x[4])", "Counting starts at 0"], ["d = {}\nprint(d['ip'])", "'ip'"], ["int('abc')", "whole number"], ["float('abc')", "not a number"], ["print(1/0)", "zero"], ["open('nope.txt')", "nope.txt"], ["'a'.push(1)", "push"], ["x = 5\nif x = 5:\n    print(x)", "`==`"], ["import requests", "not available"], ["for i in 5:\n    print(i)", "range()"], ["def f(a):\n    return a\nf()", "too few"], ["a, b = [1]", "number of names"], ["x = None\nx.split()", "nothing"], ["print 'hi'", "round brackets"], ["while True:\n    pass", "never finished"], ["x = 5\nx()", "as if it were a function"], ["x = 5\nx[0]", "Square brackets"], ["input()", "nothing left to read"], ["def f():\n    return f()\nf()", "calling itself"], ["'a' < 3", "same type"]],
  bash: [["ecoh hi", "`echo`"], ["x = 5", "no spaces"], ["if [ 1 -eq 1 ]\necho hi\nfi", "; then"], ["if [1 -eq 1]; then echo hi; fi", "space after"], ["cat nope.txt", "nope.txt"], ["echo \"hi", "never closed"], ["for i in 1 2; do echo $i", "`done`"], ["if true; then echo hi", "`fi`"], ["[ $x -gt 3 ] && echo y", "empty"], ["x='a b'; [ $x = 3 ]", "space inside"], ["x='a b'; [ \"$x\" -gt 3 ]", "whole numbers"], ["echo $((1/0))", "zero"], ["set -u; echo $nope", "never given a value"], ["f() { f; }\nf", "calling itself"]],
  powershell: [["Write-Outptu hi", "Write-Output"], ["x = 5", "dollar sign"], ["$x = ", "nothing after"], ["if ($true) { 'a'", "no partner"], ["if (1 = 1) { 'a' }", "-eq"], ["Get-Content nope.txt", "nope.txt"], ["'abc'.Foo()", "Foo"], ["[int]'abc'", "not a number"], ["1/0", "zero"], ["$null.Split(',')", "empty"], ["'hi", "matching quote"], ["function F { F }\nF", "calling itself"]]
};
if (!only.size) {
  for (const [lang, list] of Object.entries(MISTAKES)) for (const [code, words] of list) {
    const { stderr } = RUNNERS[lang]({ code }); const found = explain(lang, stderr, code);
    if (!found?.text.includes(words)) fail(`explain ${lang}: ${JSON.stringify(code)} should mention "${words}", got ${JSON.stringify(found?.text ?? null)} for ${JSON.stringify(stderr)}`);
  }
  const manual = readFileSync(join(root, "breakpoint", "content", "manual.md"), "utf8");
  for (const id of new Set(sections)) if (!manual.includes(`{#${id}}`)) fail(`explain: the manual has no section ${id}`);
  if (explain("python", "all good\n", "print(1)") !== null) fail("explain: ordinary output needs no explanation");
}
// Study tools: revisiting, moving progress and the case report.
{
  const expect = (name, ok) => { if (!ok) fail(`study tools: ${name}`); };
  const day = 24 * 60 * 60 * 1000; const now = 100 * day;
  expect("help and old levels are worth revisiting", worthRevisiting({ assisted: true }, now) && worthRevisiting({ at: now - 30 * day }, now) && !worthRevisiting({ at: now - day }, now) && !worthRevisiting({ assisted: false }, now) && !worthRevisiting(undefined, now));
  expect("a clean pass clears help and help never undoes one", !solvedEntry({ assisted: true }, { assisted: false }).assisted && !solvedEntry({ assisted: false }, { assisted: true }).assisted && solvedEntry(undefined, { assisted: true }).assisted);
  const blank = () => ({ solved: {}, code: {}, notes: {}, hints: {}, assisted: {} });
  const from = { ...blank(), solved: { "py-01": { assisted: false, at: 5, lang: "python" }, "sh-01": { assisted: true } }, code: { "py-01": "theirs", "iv-01:bash": "echo" }, notes: { "case-1": "hello" }, hints: { "py-01": 2 } };
  const to = { ...blank(), code: { "py-01": "mine" } };
  expect("a backup adds levels and keeps local code", mergeBackup(to, JSON.parse(JSON.stringify(backup(from)))) === 2 && to.code["py-01"] === "mine" && to.code["iv-01:bash"] === "echo" && to.notes["case-1"] === "hello" && to.hints["py-01"] === 2);
  const odd = blank(); mergeBackup(odd, JSON.parse('{"app":"breakpoint","solved":{"__proto__":{"x":1},"zz-1":{}},"code":{"py-01":5,"../x":"y"}}'));
  expect("a backup only brings in what it should", !Object.keys(odd.solved).length && !Object.keys(odd.code).length);
  // Days are the player's own, so build them from local dates.
  const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime(); const today = dayKey(at(2025, 3, 31));
  expect("days cross months, years and clock changes", today === "2025-03-31" && dayBefore("2025-03-01") === "2025-02-28" && dayBefore("2025-01-01") === "2024-12-31" && dayBefore("2025-03-31", 2) === "2025-03-29" && dayBefore("2024-02-28", -1) === "2024-02-29");
  const days = { "2025-03-28": 1, "2025-03-29": 3, "2025-03-30": 1, "2025-03-01": 1 };
  expect("a streak lasts until a day is missed", streak(days, today) === 3 && streak({ ...days, [today]: 1 }, today) === 4 && streak(days, "2025-04-01") === 0 && longestStreak(days) === 3 && longestStreak({}) === 0);
  expect("today's level stays the same all day", pickFor(today, ["a", "b", "c"]) === pickFor(today, ["a", "b", "c"]) && pickFor(today, []) === null && new Set(Array.from({ length: 30 }, (_, i) => pickFor(dayBefore(today, i), ["a", "b", "c", "d"]))).size > 2);
  const tracks = [{ id: "python", levels: [{ id: "py-01", act: 1 }, { id: "py-02", act: 2 }] }, { id: "bash", levels: [] }, { id: "powershell", levels: [] }, { id: "cases", unit: "Case", levels: [{ id: "iv-01", act: 1 }, { id: "iv-02", act: 1 }] }];
  const done = (solved) => milestones(tracks, solved, {}).filter((m) => m.done).map((m) => m.name).join();
  expect("milestones count whole acts and cases", done({}) === "" && done({ "py-01": {}, "iv-01": {} }) === "First light,First shift done" && done({ "iv-01": {}, "iv-02": {} }) === "First light,Case closed");
  const wide = { ...blank(), days: { "2025-03-30": 2 } };
  mergeBackup(wide, { app: "breakpoint", solved: { "wu-01": {} }, code: { "play:bash": "echo" }, days: { "2025-03-30": 1, "2025-03-29": 4, nope: 9, "2025-03-28": -1 }, play: { files: [{ name: "a", text: "b" }, 5], args: 3 } });
  expect("a backup brings days, warm-ups and the playground", JSON.stringify(wide.days) === '{"2025-03-30":2,"2025-03-29":4}' && wide.solved["wu-01"] && wide.code["play:bash"] === "echo" && JSON.stringify(wide.play) === '{"files":[{"name":"a","text":"b"}],"args":"","stdin":""}');
  const free = playCase({ files: [{ name: " a.txt ", text: "x" }, { name: "", text: "y" }], args: "one\ntwo words\n", stdin: "hi" });
  expect("the playground passes files, arguments and input", Object.keys(free.files).join() === "a.txt" && free.args.length === 2 && free.stdin === "hi\n" && playCase(cleanPlay()).args.length === 0);
  // "|" is the cursor, or the two ends of a selection.
  const press = (before, key) => { const a = before.indexOf("|"); const b = before.lastIndexOf("|"); const text = before.replaceAll("|", ""); const end = b === a ? a : b - 1; const e = pairEdit(text, a, end, key); if (!e) return "as typed"; if (e.move) return `${text.slice(0, a + 1)}|${text.slice(a + 1)}`; const out = text.slice(0, e.from) + e.text + text.slice(e.to); return e.caretEnd ? `${out.slice(0, e.caret)}|${out.slice(e.caret, e.caretEnd)}|${out.slice(e.caretEnd)}` : `${out.slice(0, e.caret)}|${out.slice(e.caret)}`; };
  for (const [before, key, after] of [["print|", "(", "print(|)"], ["print(|)", ")", "print()|"], ["f((a)|", ")", "as typed"], ["f((a|)", ")", "as typed"], ["x = |", "'", "x = '|'"], ["x = 'a|'", "'", "x = 'a'|"], ["don|", "'", "as typed"], ["f|", '"', 'f"|"'], ["# it|", "'", "as typed"], ["|name", "(", "as typed"], ["a |b c| d", '"', 'a "|b c|" d'], ["(|)", "Backspace", "|"], ["(a|)", "Backspace", "as typed"], ["a\n[|]\nb", "]", "a\n[]|\nb"], ["", "x", "as typed"]]) {
    const got = press(before || "|", key); if (got !== after) fail(`brackets: ${key} in ${JSON.stringify(before)} gave ${JSON.stringify(got)}, not ${JSON.stringify(after)}`);
  }
  let refused = false; try { mergeBackup(blank(), { solved: {} }); } catch { refused = true; }
  expect("other files are refused", refused);
  const report = caseReport({ acts: { 1: "Demo" }, levels: [{ id: "iv-01", act: 1, title: "One", finding: "Found it." }, { id: "iv-02", act: 1, title: "Two", finding: "Later." }] }, 1, { solved: { "iv-01": { lang: "bash" } }, code: { "iv-01:bash": "echo hi" }, notes: { "case-1": "My note" } });
  expect("the case report has findings, notes and scripts, and no spoilers", ["1 of 2", "Found it.", "My note", "echo hi"].every((t) => report.includes(t)) && !report.includes("Later."));
}
console.log(`${count} levels and ${fixtures} engine fixtures checked, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
