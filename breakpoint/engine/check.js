// Runs a player's code against a level's cases and grades it. The same module
// runs in the page's worker and in the Node tests, so a level passes in the
// browser exactly when it passes in CI.
import { runPython } from "./python.js?v=bp12";
import { runBash } from "./bash.js?v=bp12";
import { runPowerShell } from "./powershell.js?v=bp12";
import { PySyntax, parse } from "./python-parser.js?v=bp12";
import { BashParser, BashSyntax, badSays } from "./bash-parser.js?v=bp12";
import { PsParser, PsSyntax } from "./powershell-parser.js?v=bp12";

export const RUNNERS = { python: runPython, bash: runBash, powershell: runPowerShell };

// Reads a script without running it. The first thing wrong with it, worded as
// its error message would be, or null. The page marks it as the player types.
const READ = {
  python: (code) => parse(code),
  bash: (code) => { // it reads on past a ${ } that makes no sense, so those come second, unless one ran on over a few lines and is why the rest looks wrong
    const script = new BashParser(code); let wrong = null; try { script.parse(); } catch (e) { wrong = e; }
    const bad = script.bad.find((b) => !wrong || b.own.includes("\n")); if (bad) throw new BashSyntax(badSays(bad), bad.at); if (wrong) throw wrong;
  },
  powershell: (code) => new PsParser(code).parse()
};
export function readThrough(lang, code) {
  try { READ[lang](code); return null; } catch (e) {
    if (e instanceof PySyntax) return { line: e.line, stderr: `${e.kind}: ${e.message}` };
    if (e instanceof BashSyntax) return { line: e.from ?? e.line, stderr: `main.sh: line ${e.line}: ${e.message}` };
    return e instanceof PsSyntax ? { line: e.line, stderr: `ParserError: line ${e.line}: ${e.message}` } : null;
  }
}

// Trailing spaces and blank lines at either end never decide a result.
export const normalise = (text = "") => text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, "");

const ruleRegex = (rule) => new RegExp(rule.pattern, rule.flags || "");
// Comments do not count towards require/forbid rules: "# never use eval()" is fine.
const stripComments = (lang, code) => code.split("\n").map((line) => {
  const marker = lang === "python" ? /(^|\s)#.*$/ : lang === "bash" ? /(^|\s)#(?!!).*$/ : /(^|\s)#.*$/;
  return line.replace(marker, "$1");
}).join("\n");

export function sourceProblems(level, code) {
  const text = stripComments(level.lang, code); const problems = [];
  for (const rule of level.require || []) if (!ruleRegex(rule).test(text)) problems.push(rule.message);
  for (const rule of level.forbid || []) if (ruleRegex(rule).test(text)) problems.push(rule.message);
  return problems;
}

export function filesFor(level, testCase) {
  const files = { ...level.files };
  for (const [path, file] of Object.entries(testCase.files || {})) files[path] = file;
  for (const path of testCase.remove || []) delete files[path];
  return files;
}

export function runCase(level, code, testCase, { steps, trace } = {}) {
  const run = RUNNERS[level.lang];
  return run({ code, files: filesFor(level, testCase), args: testCase.args || [], stdin: testCase.stdin || "", tail: testCase.tail ?? level.tail ?? "", steps, trace });
}

export function firstDifference(expected, got) {
  const a = expected.split("\n"); const b = got.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if (a[i] !== b[i]) return { line: i + 1, expected: a[i] ?? null, got: b[i] ?? null };
  return null;
}

export function gradeCase(level, code, testCase) {
  const result = runCase(level, code, testCase);
  const got = normalise(result.stdout);
  const outputOk = got === testCase.expect;
  const exitOk = (testCase.exit ?? 0) === result.exit;
  const fileDiffs = [];
  for (const [path, text] of Object.entries(testCase.expectFiles || {})) {
    const have = result.vfs.read(path);
    if (have === null || normalise(have) !== text) fileDiffs.push({ path, expected: text, got: have === null ? null : normalise(have) });
  }
  return {
    name: testCase.name, label: testCase.label, hidden: Boolean(testCase.hidden),
    pass: outputOk && exitOk && fileDiffs.length === 0,
    stdout: result.stdout, stderr: result.stderr, log: result.log, exit: result.exit, error: result.error,
    expectedExit: testCase.exit ?? 0, difference: outputOk ? null : firstDifference(testCase.expect, got), fileDiffs
  };
}

export function grade(level, code) {
  const problems = sourceProblems(level, code);
  const cases = level.cases.map((testCase) => gradeCase(level, code, testCase));
  return { pass: problems.length === 0 && cases.every((c) => c.pass), problems, cases };
}
