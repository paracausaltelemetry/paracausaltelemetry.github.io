// Breakpoint's sandbox: runs a player's script in this worker so a slow or
// endless script can be stopped by terminating the worker, and the page stays
// responsive. Messages in: { id, mode: "run" | "check" | "lab" | "trace" | "free"
// | "read", level, code }, plus testCase for "lab", "trace" and "free" (the
// playground, where nothing is graded): the input to use. "read" runs nothing:
// it only looks for a line the language could not read.
// Messages out: { id, ok: true, result } or { id, ok: false, message }.
// Hidden cases report only whether they passed and why, never their output.
import { grade, gradeCase, readThrough, runCase, sourceProblems } from "./check.js?v=bp12";
import { gradeLab, withDifferences } from "./lab.js?v=bp12";

const visibleResult = (c) => ({
  name: c.name, label: c.label, hidden: false, pass: c.pass,
  stdout: c.stdout, stderr: c.stderr, exit: c.exit, expectedExit: c.expectedExit,
  error: c.error, difference: c.difference, fileDiffs: withDifferences(c.fileDiffs)
});
const hiddenResult = (c) => ({
  name: c.name, label: c.label, hidden: true, pass: c.pass,
  reason: c.pass ? "" : c.error ? (c.error.limit ? "ran out of time or output" : "the script stopped with an error") : c.exit !== c.expectedExit ? `exit status ${c.exit}, expected ${c.expectedExit}` : c.fileDiffs.length ? "a file was not left as expected" : "the output was different"
});

self.addEventListener("message", ({ data }) => {
  const { id, mode, level, code, testCase } = data;
  try {
    if (mode === "read") { self.postMessage({ id, ok: true, result: { mode, mistake: readThrough(level.lang, code) } }); return; }
    if (mode === "lab") {
      const c = gradeLab(level, code, testCase);
      self.postMessage({ id, ok: true, result: { mode, case: visibleResult(c), referenceFailed: c.referenceFailed } });
      return;
    }
    if (mode === "free") {
      const { stdout, stderr, exit, error } = runCase(level, code, testCase);
      self.postMessage({ id, ok: true, result: { mode, case: { stdout, stderr, exit, expectedExit: exit, error } } });
      return;
    }
    if (mode === "trace") {
      const r = runCase(level, code, testCase, { trace: true });
      self.postMessage({ id, ok: true, result: { mode, ...r.trace, text: r.log.map((part) => part.text).join(""), error: r.error, exit: r.exit } });
      return;
    }
    if (mode === "run") {
      const c = gradeCase(level, code, level.cases[0]);
      self.postMessage({ id, ok: true, result: { mode, case: visibleResult(c), problems: sourceProblems(level, code) } });
      return;
    }
    const g = grade(level, code);
    self.postMessage({ id, ok: true, result: { mode, pass: g.pass, problems: g.problems, cases: g.cases.map((c) => (c.hidden ? hiddenResult(c) : visibleResult(c))) } });
  } catch (error) {
    self.postMessage({ id, ok: false, message: error && error.message ? error.message : String(error) });
  }
});
