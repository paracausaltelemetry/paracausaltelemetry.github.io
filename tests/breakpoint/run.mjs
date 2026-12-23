// Breakpoint level tests: every reference solution passes every case, every
// starter fails (so no level is solved before the player types), and the ids
// are unique and in order. Run: node tests/breakpoint/run.mjs [level-id...]
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { carryEvidence, parseTrack, solveLevel, versionsOf } from "../../scripts/lib/breakpoint-levels.mjs";
import { runBash } from "../../breakpoint/engine/bash.js?v=bp12";
import { runPowerShell } from "../../breakpoint/engine/powershell.js?v=bp12";
import { BUILTINS, runPython } from "../../breakpoint/engine/python.js?v=bp12";
import { gradeLab } from "../../breakpoint/engine/lab.js?v=bp12";
import { WORDS, suggest } from "../../breakpoint/complete.js";
import { TOOLS } from "../../breakpoint/engine/bash-tools.js?v=bp12";
import { CMDLETS, resolveCmdlet } from "../../breakpoint/engine/powershell-cmdlets.js?v=bp12";
import { backup, caseReport, cleanPlay, dayBefore, dayKey, firstWrongLine, labCase, labFields, lineToStop, lineValues, longestStreak, mergeBackup, mergeSaved, milestones, moveBreaks, nextBreak, nextOnLine, pairEdit, pickFor, playCase, reviewPicks, reviewSummary, sameLines, solvedEntry, stepVariables, streak, worthMarking, worthRevisiting } from "../../breakpoint/study.js?v=bp12";
import { explain, sections } from "../../breakpoint/explain.js?v=bp2";
import { runExamples } from "../../scripts/lib/breakpoint-examples.mjs";
import { RUNNERS, firstDifference, grade, normalise, readThrough, runCase } from "../../breakpoint/engine/check.js?v=bp12";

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
    // The editor marks what it cannot read, so it has to be able to read all of these (py-63 has mistakes to find).
    for (const { lang, starter: first, solution } of versionsOf(level)) for (const code of level.kind === "order" || level.id === "py-63" ? [solution] : [first, solution]) { const wrong = readThrough(lang, code ?? ""); if (wrong && worthMarking(code, wrong, 0)) fail(`${level.id}: ${lang} line ${wrong.line} would be marked as a mistake: ${wrong.stderr}`); }
    for (const version of versionsOf(level)) if (grade(version, version.starter).pass) fail(`${level.id}: the ${version.lang} starter code already passes`);
    // Nor may half a script stop it: whatever is wrong is found quickly, and explained.
    for (const { lang, solution } of versionsOf(level)) for (const part of [0.15, 0.35, 0.55, 0.75, 0.9]) {
      const half = solution.slice(0, Math.floor(solution.length * part)); const wrong = readThrough(lang, half);
      if (wrong && worthMarking(half, wrong, 0) && !explain(lang, wrong.stderr, half)?.text) fail(`${level.id}: nothing explains ${JSON.stringify(wrong.stderr)} for the first ${part * 100}% of the ${lang} solution`);
    }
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
  python: [["pritn('a')", "print"], ["nmae = 1\nname = 2\nprint(naem)", "name"], ["print(missing_thing)", "exists yet"], ["print('a'", "no partner"], ["print('a)", "no matching quote"], ["if True\n    print(1)", "`:`"], ["if True:\nprint(1)", "indented"], ["  print(1)", "further right"], ["print('n: ' + 3)", "f-string"], ["print('3' - 1)", "int()"], ["x = [1]\nprint(x[4])", "Counting starts at 0"], ["d = {}\nprint(d['ip'])", "'ip'"], ["int('abc')", "whole number"], ["float('abc')", "not a number"], ["print(1/0)", "zero"], ["open('nope.txt')", "nope.txt"], ["'a'.push(1)", "push"], ["x = 5\nif x = 5:\n    print(x)", "`==`"], ["import requests", "not available"], ["for i in 5:\n    print(i)", "range()"], ["def f(a):\n    return a\nf()", "too few"], ["a, b = [1]", "number of names"], ["x = None\nx.split()", "nothing"], ["print 'hi'", "round brackets"], ["while True:\n    pass", "never finished"], ["x = 5\nx()", "as if it were a function"], ["x = 5\nx[0]", "Square brackets"], ["input()", "nothing left to read"], ["def f():\n    return f()\nf()", "calling itself"], ["'a' < 3", "same type"], ["print(len())", "inside its brackets"], ["print(len('a', 'b'))", "given 2 values"], ["print(round())", "enough"], ["print(sum())", "enough"], ["print(len(5))", "digits"], ["for i in range('3'):\n    print(i)", "`int()`"], ["print(round('2.5'))", "`float()`"], ["print(sum(['a'], ''))", "join"], ["bytes('a')", ".encode()"], ["print(sorted([1], len))", "given 2 values"]],
  bash: [["ecoh hi", "`echo`"], ["x = 5", "no spaces"], ["if [ 1 -eq 1 ]\necho hi\nfi", "; then"], ["if [1 -eq 1]; then echo hi; fi", "space after"], ["cat nope.txt", "nope.txt"], ["echo \"hi", "never closed"], ["x=1\necho \"${x\"\necho \"a\"\necho \"b\"\necho \"c\"\necho ${x}", "`${` on line 2"], ["echo ${my name}", "between"], ["a=(1)\necho \"${a[0}\"", "`]`"], ["a=(1)\necho ${#a[@}", "`]`"], ["cat <<END\nhi ${x\n1\n2\n3\n4\nEND", "`${` on line 2"], ["x=(1 2", "A `(`"], ["for i in 1 2; do echo $i", "`done`"], ["if true; then echo hi", "`fi`"], ["[ $x -gt 3 ] && echo y", "empty"], ["x='a b'; [ $x = 3 ]", "space inside"], ["x='a b'; [ \"$x\" -gt 3 ]", "whole numbers"], ["echo $((1/0))", "zero"], ["set -u; echo $nope", "never given a value"], ["f() { f; }\nf", "calling itself"], ["cp notes.txt", "one more thing"], ["basename $x", "nothing to work on"], ["mkdir", "nothing to work on"], ["mkdir a\ncp a b", "`-r`"], ["echo hi | tr a", "one more thing"]],
  powershell: [["Write-Outptu hi", "Write-Output"], ["x = 5", "dollar sign"], ["$x = ", "nothing after"], ["if ($true) { 'a'", "no partner"], ["if (1 = 1) { 'a' }", "-eq"], ["Get-Content nope.txt", "nope.txt"], ["'abc'.Foo()", "Foo"], ["[int]'abc'", "not a number"], ["1/0", "zero"], ["$null.Split(',')", "empty"], ["'hi", "matching quote"], ["function F { F }\nF", "calling itself"], ["Get-Content", "needs a `Path`"], ["Get-Content $nope", "is empty"], ["1, 2 | Select-Object -Frist 1", "no option called"], ["1, 2 | Select-Object -First", "needs a value"], ["Get-Content my file.txt", "quotes round it"], ["Invoke-Command 5", "values it was given"]]
};
// An error says which script it came from: the player's, or the checker's code
// that runs after it. The first script has the wrong name for the function;
// the second fails inside it, on line 3.
const CHECKER = {
  python: ["def lenght(x):\n    return 1", "def length(x):\n    y = 1\n    return y / 0", "\nprint(length(2))", "ZeroDivisionError"],
  bash: ["lenght() { echo 1; }", "length() {\n  y=1\n  nosuch\n}", "\nlength 2", "nosuch"],
  powershell: ["function Get-Lenght { 1 }", "function Get-Length {\n  $y = 1\n  $y / 0\n}", "\nGet-Length 2", "divide by zero"]
};
if (!only.size) {
  for (const [lang, [named, broken, tail, words]] of Object.entries(CHECKER)) {
    const [missing, inside] = [named, broken].map((code) => { const r = RUNNERS[lang]({ code, tail }); return { ...r, line: r.error?.line ?? Number(/line (\d+)/.exec(r.stderr)?.[1]), file: r.error?.file ?? r.stderr }; });
    if (!missing.file.startsWith("tests.") || missing.line !== 2) fail(`checker ${lang}: a missing function should be reported in the tests, line 2, got ${missing.file} ${missing.line}`);
    if (!inside.file.startsWith("main.") || inside.line !== 3 || !inside.stderr.includes(words)) fail(`checker ${lang}: an error in the player's function should be on their line 3, got ${inside.file} ${inside.line}`);
    const said = explain(lang, missing.stderr, named, { checker: true })?.text ?? ""; if (!/the checker uses `(Get-Length|length)`/.test(said) || !/`(Get-Lenght|lenght)`/.test(said)) fail(`checker ${lang}: the explanation should name both functions, got ${JSON.stringify(said)}`);
  }
}

/* ---------- every command, with too little or the wrong thing after it ---------- */
// A gap in an engine must reach the player as an ordinary error on their line,
// never as an error of JavaScript's own.
if (!only.size) {
  const calls = [
    ...Object.keys(BUILTINS).flatMap((name) => ["", "None", "'a'", "[]", "1, 2", "'a', 'b'", "1, 2, 3"].map((a) => ["python", `x = ${name}(${a})\nprint(x)`])),
    ...Object.keys(TOOLS).flatMap((name) => ["", "f", "-n", "-k", "''"].map((a) => ["bash", `${name} ${a} < /dev/null`])),
    ...["source", "type", "getopts", "read", "printf", "test", "shift", "trap", "let", "eval", "mapfile"].map((name) => ["bash", `${name} < /dev/null`]),
    ...Object.values(CMDLETS).flatMap(({ name }) => ["", "''", "$null", "1"].flatMap((a) => [["powershell", `${name} ${a}`], ["powershell", `1, 'a', $null | ${name} ${a}`]]))
  ];
  for (const [lang, code] of calls) {
    try { const r = RUNNERS[lang]({ code, files: { f: { text: "b 2\na 1\n" } }, steps: 60_000 }); if (/Cannot read prop|is not a function|undefined|NaN/.test(r.stdout + r.stderr)) fail(`gap ${lang}: ${JSON.stringify(code)} says ${(r.stderr || r.stdout).trim().split("\n").pop()}`); }
    catch (e) { fail(`gap ${lang}: ${JSON.stringify(code)} broke the engine: ${e.message}`); }
  }
}

/* ---------- mistakes, marked as you type ---------- */
// syntax.json was recorded from the real languages.
const SYNTAX = JSON.parse(readFileSync(join(root, "tests", "breakpoint", "syntax.json"), "utf8"));
// Where the cursor is (|), and the line to mark; 0 while the player may still be writing it.
const MARKED = {
  python: [["if x > 0\n    print(x)\ny = 1|", 1], ["if x > 0|\n    print(x)\ny = 1", 0], ["if x > 0\n|", 0], ["if x > 0\n\n\n|", 0], ["for i in range(3):\n|", 0], ["print('a'\nx = 1\ny = 2|", 1], ["x = '''\nabc\ny = 2|", 0], ["x = 1\n|\n\nif x\n    y = 2", 0], ["x = 1|", 0]],
  bash: [["if true\n  echo 1\nfi\necho 2\necho 3|", 3], ["if true; then\n  echo 1\n\necho 2|", 0], ["echo \"hi\necho 1\necho 2|", 1], ["ls)\necho 1\necho 2|", 1], ["x=5\necho \"${x\"\necho 1\necho \"${x}\"\necho 2|", 2], ["f() {\n  echo ${1\n  echo 2\n}\nf a|", 2], ["x=${a b}\necho 1\necho 2|", 1], ["cat <<END\nhi ${x\nEND\necho 1\necho 2|", 2]],
  powershell: [["if ($x = 5) { 1 }\n$y = 1\n$z = 2|", 1], ["$x = @{ a 1 }\n$y = 2\n$z = 3|", 1], ["$x = 'abc\n$y = 2\n$z = 3|", 1], ["if ($true) {\n  1\n|", 0], ["if ($true) {\n  1|\n\n$y = 2", 1]]
};
if (!only.size) {
  for (const lang of Object.keys(MARKED)) for (const { code, line, message, mark = line } of SYNTAX[lang]) {
    const got = readThrough(lang, code); if (line ? got?.line !== mark || !got.stderr.endsWith(message) || !(lang === "python" || got.stderr.includes(`line ${line}: `)) : got) fail(`syntax ${lang}: ${JSON.stringify(code)} should say ${line ? `"${message}" on line ${line}` : "nothing"}, got ${JSON.stringify(got)}`);
  }
  for (const [lang, cases] of Object.entries(MARKED)) for (const [marked, want] of cases) {
    const at = marked.lastIndexOf("|"); const text = marked.slice(0, at) + marked.slice(at + 1); const wrong = readThrough(lang, text);
    const line = wrong && worthMarking(text, wrong, marked.slice(0, at).split("\n").length) ? wrong.line : 0; if (line !== want) fail(`marks ${lang}: ${JSON.stringify(marked)} should mark line ${want}, got ${line} for ${JSON.stringify(wrong)}`);
    if (line && !explain(lang, wrong.stderr, text)?.text) fail(`marks ${lang}: ${JSON.stringify(marked)} needs an explanation for ${JSON.stringify(wrong.stderr)}`);
  }
  // The } of a function can end a ${ that was never closed. Bash only notices at the end, but the ${ is where to look.
  { const { stderr, error } = RUNNERS.bash({ code: "f() {\n  echo ${1\n}\nf a\n" }); if (stderr !== "main.sh: line 5: syntax error: unexpected end of file\n" || error.line !== 2) fail(`a \${ with no } should be marked on its own line, got ${error.line} for ${JSON.stringify(stderr)}`); }
  // Each of these once sent the PowerShell parser round for ever.
  for (const [code, line] of [["$x = 1\n${ab", 2], ["$x = 1\n\"a ${ab\"", 2], ["$a = @\"\nhi\n\"@\n$b = @\"", 4]]) if (readThrough("powershell", code)?.line !== line || !explain("powershell", readThrough("powershell", code).stderr, code)) fail(`syntax powershell: ${JSON.stringify(code)} should be a mistake on line ${line}`);
  // Once the player has left the editor, the end of a block is missing rather than unfinished, on any line but a gap to fill in.
  for (const [lang, text, want] of [["bash", "if true; then\n  echo 1", true], ["python", "if x > 0\n    y = 1", true], ["python", "for n in [1]____\n    print(n)", false], ["python", "for n in [1]:", true]]) if (worthMarking(text, readThrough(lang, text), 0, false) !== want) fail(`marks ${lang}: out of the editor, ${JSON.stringify(text)} should ${want ? "" : "not "}be marked`);
  // Typing brackets by hand, one still open could be closed further on: nothing to say yet.
  if (worthMarking("print('a'\nx = 1\ny = 2", readThrough("python", "print('a'\nx = 1\ny = 2"), 3, false)) fail("marks: an open bracket should not be marked when the editor does not close them");
  // An example that leaves typed input unread shows the wrong thing.
  const example = (given) => runExamples(`\`\`\`python run ${given}\nprint(input().split(","))\n\`\`\``, "test"); let refused = false; try { example('stdin="4,10"'); } catch { refused = true; }
  if (!refused || !example('line="4,10"').includes("With `4,10` typed in, it prints:\n\n```text\n['4', '10']")) fail("examples: one line with commas in it should be typed in whole");
}

/* ---------- suggestions as you type ---------- */
const PS_KEYWORDS = { foreach: "foreach ($x in 1) { $x }", if: "if ($true) { 1 }", else: "if ($false) { 1 } else { 2 }", elseif: "if ($false) { 1 } elseif ($true) { 2 }", function: "function f { 1 }; f", param: "function f { param($a) $a }; f 1", return: "function f { return 1 }; f", continue: "foreach ($x in 1) { continue }; 1", break: "while ($true) { break }; 1", while: "while ($true) { break }; 1", try: "try { 1 } catch { 2 }", catch: "try { throw 'a' } catch { 2 }", finally: "try { 1 } finally { 2 }", throw: "try { throw 'a' } catch { 2 }", switch: "switch (1) { 1 { 2 } }", class: "class A { [int]$b = 1 }; [A]::new().b", enum: "enum E { A; B }; [E]::B" };
const PS_OPERATORS = { "-and": "$true -and $true", "-or": "$true -or $true", "-not": "-not $false", "-is": "1 -is [int]", "-as": "'1' -as [int]", "-in": "1 -in 1, 2", "-notin": "1 -notin 2, 3", "-contains": "1, 2 -contains 1", "-notcontains": "1, 2 -notcontains 3", "-replace": "'ab' -replace 'a', 'b'" };
const PS_TYPES = { datetime: "[datetime]'2025-01-01'", pscustomobject: "([pscustomobject]@{ a = 1 }).a", ordered: "([ordered]@{ a = 1 }).a", regex: "[regex]::Match('a', 'a').Value", math: "[math]::Round(1.5)", convert: "[convert]::ToInt32('1')", char: "[char]65", array: "[array]1", hashtable: "([hashtable]@{ a = 1 }).a" };
const PS_MEMBERS = { Count: "@(1, 2).Count", Name: "(Get-Item f).Name", ContainsKey: "@{ a = 1 }.ContainsKey('a')", Keys: "@{ a = 1 }.Keys", Values: "@{ a = 1 }.Values", Length: "'ab'.Length", Trim: "' a '.Trim()", ToLower: "'A'.ToLower()", ToUpper: "'a'.ToUpper()", Replace: "'ab'.Replace('a', 'b')", Split: "'a b'.Split(' ')", StartsWith: "'ab'.StartsWith('a')", EndsWith: "'ab'.EndsWith('b')", Contains: "'ab'.Contains('b')", Substring: "'ab'.Substring(1)", IndexOf: "'ab'.IndexOf('b')", Add: "$h = @{}; $h.Add('a', 1); $h.a", GetEnumerator: "@{ a = 1 }.GetEnumerator() | ForEach-Object { $_.Key }", ToString: "(5).ToString()" };
// Where the cursor is (|), and the first word offered; null for nothing at all.
const SUGGESTED = {
  python: [["pri|", "print"], ["pr|int", null], ["print|", null], ["p|", null], ["total = 0\ntot|", "total"], ["def double(n):\n    return n\ndou|", "double"], ["# pri|", null], ["x = 'pri|", null], ["x = 'a' + pri|", "print"], ["name = 'a'\nx = f'{nam|", "name"], ["name = 'a'\nx = f'nam|", null], ["x = '''\npri|", null], ["x = '''\n'''\npri|", "print"], ["import re\nre.fi|", "findall"], ["import j|", "json"], ["j|", null], ["import js|", "json"], ["from collections import Co|", "Counter"], ["names = []\nnames.a|", "append"], ["seen = set()\nseen.a|", "add"], ["seen = {'a', 'b'}\nseen.a|", "add"], ["ages = {'a': 1}\nages.a|", null], ["ages = {'a': 1}\nages.it|", "items"], ["names = 'a b'.split()\nnames.sp|", null], ["'a'.up|", "upper"], ["x.up|", "upper"], ["with open('f') as f:\n    f.re|", "read"], ["def pr|", null], ["for pri|", null], ["x = 1.i|", null], ["tr|", "try"], ["Tr|", "True"], ["class A:\n    def go(self):\n        self.total = 1\n        self.t|", "total"]],
  bash: [["ec|", "echo"], ["cat f | gr|", "grep"], ["NAME=x\necho \"$N|", "NAME"], ["NAME=x\necho '$N|", null], ["NAME=x\necho \"${N|", "NAME"], ["read -r host port\necho $po|", "port"], ["for host in a; do echo $ho|", "host"], ["ls /etc/pa|", null], ["echo re|", null], ["x=ec|", null], ["# ec|", null], ["if tru|", "true"], ["x=$(ec|", "echo"], ["echo \"$(gr|", "grep"], ["say_hi() { echo hi; }\nsa|", "say_hi"], ["echo $#\nec|", "echo"]],
  powershell: [["Get-Con|", "Get-Content"], ["conte|", "Get-Content"], ["fore|", "foreach"], ["$count = 1\n$co|", "count"], ["$count = 1\n\"is $co|", "count"], ["$count = 1\n'is $co|", null], ["$x -g|", "-gt"], ["1, 2 | Sort-Object -|", "-Descending"], ["1, 2 | Sort-Object -U|", "-Unique"], ["$a -|", null], ["$x = [pscu|", "pscustomobject"], ["$name.To|", "ToLower"], ["1.5|", null], ["<# Get-Con|", null], ["<# a #> Get-Con|", "Get-Content"], ["@\"\nGet-Con|", null], ["@\"\na\n\"@\nGet-Con|", "Get-Content"], ["function Get-Total { 1 }\nGet-T|", "Get-Total"], ["'it''s' + Get-Con|", "Get-Content"], ["$t|", "true"]]
};
if (!only.size) {
  const clean = (lang, code, what) => { const r = RUNNERS[lang]({ code, files: { f: { text: "a\n" } }, args: ["a"] }); if (r.exit || r.stderr || r.error) fail(`suggest ${lang}: ${what} does not run: ${r.stderr.trim()}`); return r.stdout.trim(); };
  const { python, bash, powershell, pythonMembers, pythonModules, parameters } = WORDS;
  for (const { word } of python.keywords) if (RUNNERS.python({ code: `${word} = 1` }).error?.message.startsWith("SyntaxError") !== true) fail(`suggest python: ${word} is not a keyword`);
  for (const { word } of python.words) clean("python", word, word);
  for (const { word } of python.modules) clean("python", `import ${word}`, word);
  for (const [owner, words] of Object.entries(pythonMembers)) for (const { word } of words) clean("python", `import re\nx = ${owner}\nx.${word}`, `${owner}.${word}`);
  for (const [name, words] of Object.entries(pythonModules)) for (const { word } of words) clean("python", `import ${name}\n${name}.${word}`, `${name}.${word}`);
  for (const { word } of bash.keywords) if (word !== "in" && !/syntax error/.test(RUNNERS.bash({ code: word }).stderr)) fail(`suggest bash: ${word} is not a keyword`);
  for (const { word } of bash.words) if (/command not found/.test(RUNNERS.bash({ code: `${word} < /dev/null` }).stderr)) fail(`suggest bash: there is no ${word}`);
  for (const { word } of powershell.keywords) if (!clean("powershell", PS_KEYWORDS[word] ?? "missing-sample", word)) fail(`suggest powershell: ${word} did nothing`);
  for (const { word } of powershell.words) if (!resolveCmdlet(word.toLowerCase())) fail(`suggest powershell: there is no ${word}`);
  for (const { word } of powershell.operators) if (!clean("powershell", PS_OPERATORS[word] ?? `'a' ${word} 'b'; 1`, word)) fail(`suggest powershell: ${word} did nothing`);
  for (const { word } of powershell.types) if (!clean("powershell", PS_TYPES[word] ?? `[${word}]'1'`, word)) fail(`suggest powershell: [${word}] did nothing`);
  for (const { word } of powershell.members) if (!clean("powershell", PS_MEMBERS[word] ?? "missing-sample", word)) fail(`suggest powershell: .${word} did nothing`);
  for (const [command, words] of Object.entries(parameters)) for (const { word } of words) if (/cannot be found that matches/.test(RUNNERS.powershell({ code: `${command} ${word}` }).stderr)) fail(`suggest powershell: ${command} has no ${word}`);
  for (const words of [python, bash, powershell, pythonMembers, pythonModules, parameters].flatMap((group) => Object.values(group))) for (const { word, note } of words) if (!word || !note || note.length > 52 || /[\u2013\u2014]/.test(note)) fail(`suggest: ${word} needs a short plain note, got ${JSON.stringify(note)}`);
  for (const [lang, cases] of Object.entries(SUGGESTED)) for (const [marked, want] of cases) {
    const at = marked.indexOf("|", lang === "bash" ? marked.length - 1 : lang === "powershell" ? marked.length - 1 : 0); const text = marked.slice(0, at) + marked.slice(at + 1);
    const got = suggest(lang, text, at)?.items[0].word ?? null; if (got !== want) fail(`suggest ${lang}: ${JSON.stringify(marked)} should offer ${want}, got ${got}`);
  }
}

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
  // Reviews: the wait doubles after each clean repeat of a level that was due, and help starts it again.
  const old = { assisted: false, at: now - 30 * day }; const twice = solvedEntry(old, { assisted: false, practised: true, now });
  expect("a clean repeat doubles the wait", twice.again === 1 && !worthRevisiting(twice, now + 41 * day) && worthRevisiting(twice, now + 43 * day) && worthRevisiting({ at: now - 169 * day, again: 9 }, now));
  expect("only a repeat of a level that was due counts", !("again" in solvedEntry({ assisted: false, at: now - day }, { assisted: false, practised: true, now })) && !("again" in solvedEntry(old, { assisted: false, now })) && !("again" in solvedEntry({ ...old, again: 2 }, { assisted: true, practised: true, now })) && !("again" in solvedEntry({ assisted: true, at: now - 30 * day }, { assisted: false, practised: true, now })) && solvedEntry({ at: now - day, again: 2 }, { assisted: false, now }).again === 2);
  const past = { a: old, b: { assisted: true, at: now - 3 * day }, c: { assisted: true, at: now - day / 24 }, d: { assisted: false, at: now - 90 * day }, e: { assisted: false, at: now - day }, f: { assisted: true }, g: { ...old, at: now - 40 * day }, h: { ...old, at: now - 41 * day } };
  expect("a review takes levels done with help first, then the oldest, and nothing from today", reviewPicks([..."abcdefghz"], past, now).join("") === "fbdhg" && reviewPicks([], {}, now).length === 0);
  expect("a review says how it went", reviewSummary({ a: "alone", b: "skipped", c: "alone", d: "helped" }) === "Review finished: 2 solved again without help, 1 solved with help, 1 skipped." && reviewSummary({ a: "alone" }) === "Review finished: 1 solved again without help.");
  // Breakpoints stay with their code, stop where something runs, and Next goes round.
  const moves = [["a\nb\nc", "a\nnew\nb\nc", [2, 3], "3,4"], ["a\nb\nc", "a\nc", [1, 2, 3], "1,2"], ["a\nb\nc", "a\nbb\nc", [2], "2"], ["a\nb", "", [1, 2], ""], ["a\nb\nc", "a\n\nb\nc", [1, 2], "1,3"], ["a", "a", [1], "1"]];
  for (const [before, after, lines, want] of moves) if (moveBreaks(lines, before, after).join() !== want) fail(`breakpoints: ${lines} from ${JSON.stringify(before)} to ${JSON.stringify(after)} gave ${moveBreaks(lines, before, after)}, not ${want}`);
  expect("a breakpoint skips blank lines and comments", lineToStop("# note\n\nx = 1\n\n", 1) === 3 && lineToStop("x = 1\n\n# end", 2) === 0 && lineToStop("x = 1", 1) === 1);
  const { steps } = RUNNERS.python({ code: "def add(a, b):\n    c = a + b\n    return c\n\ntotal = 0\nfor n in [1, 2]:\n    total = add(total, n)\nprint(total)", trace: true }).trace;
  const stops = []; for (let i = nextBreak(steps, -1, [7]); stops.length < 4; i = nextBreak(steps, i, [7])) stops.push(steps[i].line || "end"); expect(`Next breakpoint stops each time round, then at the end, then starts again (${stops})`, stops.join() === "7,7,end,7" && nextBreak(steps, 0, [99]) === -1);
  const notes = steps.map((_, i) => lineValues(steps, i)).filter(Boolean).map(({ line, text }) => `${line}:${text}`); expect(`each line shows what it changed (${notes.join(" | ")})`, notes.includes("5:total = 0") && notes.includes("2:c = 1") && notes.includes("7:total = 3") && lineValues(steps, 0) === null);
  const blank = () => ({ solved: {}, code: {}, notes: {}, hints: {}, assisted: {} });
  const from = { ...blank(), solved: { "py-01": { assisted: false, at: 5, lang: "python", again: 2 }, "sh-01": { assisted: true } }, code: { "py-01": "theirs", "iv-01:bash": "echo" }, notes: { "case-1": "hello" }, hints: { "py-01": 2 } };
  const to = { ...blank(), code: { "py-01": "mine" } };
  expect("a backup adds levels and keeps local code", mergeBackup(to, JSON.parse(JSON.stringify(backup(from)))) === 2 && to.code["py-01"] === "mine" && to.code["iv-01:bash"] === "echo" && to.notes["case-1"] === "hello" && to.hints["py-01"] === 2 && to.solved["py-01"].again === 2);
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
  // Two tabs share one save. each() starts both from the same one, then merges the other tab's into this one.
  const each = (start, here, there) => { const copy = () => structuredClone({ ...blank(), days: {}, practice: {}, open: {}, breaks: {}, review: null, unlocked: false, track: "python", ...start }); const mine = copy(); const theirs = copy(); here(mine); there(theirs); const changed = mergeSaved(copy(), mine, theirs); return { mine, changed: changed.sort().join() }; };
  const solves = (id, day, entry = {}) => (s) => { s.solved[id] = { assisted: false, at: 5, ...entry }; s.days[day] = (s.days[day] || 0) + 1; };
  let tabs = each({ days: { "2025-03-30": 1 } }, solves("py-01", "2025-03-30"), solves("wu-01", "2025-03-30"));
  expect("levels solved in two tabs are both kept, and both count for the day", tabs.mine.solved["py-01"] && tabs.mine.solved["wu-01"] && tabs.mine.days["2025-03-30"] === 3 && tabs.changed === "days:2025-03-30,solved:wu-01");
  tabs = each({ solved: { "py-01": { assisted: true, at: 1 } }, code: { "py-01": "old", "py-02": "x" } }, (s) => { s.code["py-01"] = "mine"; }, (s) => { s.code["py-01"] = "theirs"; delete s.code["py-02"]; s.code["iv-01:bash"] = "echo"; s.solved = {}; });
  expect("this tab's edit wins, a draft deleted elsewhere goes, and a solve never does", tabs.mine.code["py-01"] === "mine" && !("py-02" in tabs.mine.code) && tabs.mine.code["iv-01:bash"] === "echo" && tabs.mine.solved["py-01"] && tabs.changed === "code:iv-01:bash,code:py-02");
  tabs = each({ solved: { "py-01": { assisted: true, at: 1 } } }, solves("py-01", "2025-03-30", { at: 9 }), solves("py-01", "2025-03-30", { at: 12, assisted: true, lang: "bash" }));
  expect("solving without help in either tab counts", tabs.mine.solved["py-01"].assisted === false && tabs.mine.solved["py-01"].at === 12);
  tabs = each({ practice: { "py-01": { "py-01": "kept" } }, review: { ids: ["py-01"], done: {} } }, (s) => { s.track = "bash"; s.unlocked = true; }, (s) => { delete s.practice["py-01"]; s.review = null; s.track = "hunts"; s.lang = "bash"; s.play = { files: [], args: "a", stdin: "" }; });
  expect("what only the other tab changed is taken in, and where each tab is stays put", !tabs.mine.practice["py-01"] && tabs.mine.review === null && tabs.mine.track === "bash" && tabs.mine.unlocked && tabs.mine.lang === "bash" && tabs.mine.play.args === "a" && tabs.changed === "play,practice:py-01,review");
  expect("nothing new changes nothing", each({}, solves("py-01", "2025-03-30"), () => {}).changed === "" && each({ code: { "py-01": "a" } }, () => {}, () => {}).changed === "");
  let refused = false; try { mergeBackup(blank(), { solved: {} }); } catch { refused = true; }
  expect("other files are refused", refused);
  const report = caseReport({ acts: { 1: "Demo" }, levels: [{ id: "iv-01", act: 1, title: "One", finding: "Found it." }, { id: "iv-02", act: 1, title: "Two", finding: "Later." }] }, 1, { solved: { "iv-01": { lang: "bash" } }, code: { "iv-01:bash": "echo hi" }, notes: { "case-1": "My note" } });
  expect("the case report has findings, notes and scripts, and no spoilers", ["1 of 2", "Found it.", "My note", "echo hi"].every((t) => report.includes(t)) && !report.includes("Later."));
}
// Ports bingo: whole games at every level, from many cards.
{
  const expect = (name, ok) => { if (!ok) fail(name); };
  const { FREE, LEVELS, NOT_HERE, TOO_LATE, answer, current, deal, keep, lineCells, shareText, tidy } = await import("../../breakpoint/bingo/bingo.js");
  const { ports } = JSON.parse(readFileSync(new URL("../../breakpoint/bingo/ports.json", import.meta.url), "utf8")); const tier = Object.fromEntries(ports.map((p) => [p.port, p.tier]));
  const right = (game) => (game.card.includes(current(game)) ? current(game) : NOT_HERE); const wrong = (game) => (right(game) === NOT_HERE ? game.card.find((p) => p !== FREE && !game.marked.includes(p)) : NOT_HERE);
  for (const [level, rules] of Object.entries(LEVELS)) {
    const squares = rules.size ** 2; const allowed = new Set(ports.filter((p) => rules.tiers.includes(p.tier)).map((p) => p.port)); let absent = 0; let newest = squares;
    for (let i = 0; i < 60; i += 1) {
      const game = deal(ports, level, `card ${i}`); const own = game.card.filter((p) => p !== FREE);
      if (game.card.length !== squares || new Set(game.card).size !== squares || !own.every((p) => allowed.has(p) && game.calls.includes(p)) || new Set(game.calls).size !== game.calls.length) { fail(`bingo: ${level} card ${i} is dealt wrong`); break; }
      absent += game.calls.length - own.length; newest = Math.min(newest, own.filter((p) => tier[p] === rules.tiers.at(-1)).length);
      while (!game.over) answer(game, right(game), 1);
      if (!game.won || game.lines !== lineCells(rules.size).length || game.missed.length || game.lives !== rules.lives) fail(`bingo: ${level} card ${i} cannot be filled`);
      const lost = deal(ports, level, `card ${i}`); while (!lost.over) answer(lost, wrong(lost));
      if (lost.won || lost.score !== 0 || lost.at !== rules.lives) fail(`bingo: ${level} card ${i} does not end when the lives run out`);
      const late = deal(ports, level, `card ${i}`); for (let n = 1; n < rules.lives; n += 1) answer(late, TOO_LATE); while (!late.over) answer(late, right(late));
      if (!late.won) fail(`bingo: ${level} card ${i}, missed calls do not come round again`);
    }
    expect(`bingo: ${level} has calls that are not on the card, and enough of its newest ports`, absent >= 60 * rules.extra && newest >= Math.ceil((squares - (squares === 25 ? 1 : 0)) / 3));
  }
  const card = (seed, weak) => deal(ports, "medium", seed, weak).card.join();
  expect("bingo: a day has one card, and days differ", card("2025-03-30") === card("2025-03-30") && card("2025-03-30") !== card("2025-03-31"));
  expect("bingo: ports got wrong before come back", [1, 2, 3, 4, 5].every((n) => { const c = deal(ports, "medium", `x${n}`, { 69: 4, 2049: 2 }).card; return c.includes(69) && c.includes(2049); }));
  const quick = deal(ports, "easy", "a"); const slow = deal(ports, "easy", "a"); const fast = answer(quick, right(quick), 1); const late = answer(slow, right(slow), 0);
  expect("bingo: a quick answer is worth more", fast.earned === 150 && late.earned === 100);
  const lostOne = deal(ports, "easy", "b"); const port = current(lostOne); answer(lostOne, wrong(lostOne)); lostOne.over = true;
  const first = keep({}, lostOne, "2025-03-30").saved; expect("bingo: a missed port is remembered", first.weak[port] === 2 && first.today.easy === 0 && first.today.day === "2025-03-30");
  const full = deal(ports, "easy", "b"); while (!full.over) answer(full, right(full)); const second = keep(first, full, "2025-03-30");
  expect("bingo: only the first go at a day's card counts, and the best score is kept", second.newBest && second.saved.today.easy === 0 && second.saved.best.easy === full.score && second.saved.won.easy === 1 && second.saved.weak[port] === 1 && !keep(second.saved, lostOne).newBest);
  expect("bingo: a new day starts afresh, and the save passed in is not changed", keep(second.saved, full, "2025-03-31").saved.today.easy === full.score && second.saved.today.day === "2025-03-30");
  expect("bingo: a damaged save is put right", [null, 5, "x", { best: [], won: 3, level: "nope", relaxed: 1 }].every((s) => JSON.stringify(tidy(s)) === JSON.stringify(tidy(null))));
  expect("bingo: a shared result shows no ports", shareText(full, "30 March").includes("Full house") && !ports.some((p) => new RegExp(`\\b${p.name.replace(/\W/g, ".")}\\b`).test(shareText(full))));
}
console.log(`${count} levels and ${fixtures} engine fixtures checked, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
