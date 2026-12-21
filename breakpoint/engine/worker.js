// Breakpoint's sandbox: runs a player's script in this worker so a slow or
// endless script can be stopped by terminating the worker, and the page stays
// responsive. Messages in: { id, mode: "run" | "check", level, code }.
// Messages out: { id, ok: true, result } or { id, ok: false, message }.
// Hidden cases report only whether they passed and why, never their output.
import { grade, gradeCase, sourceProblems } from "./check.js?v=bp4";

const visibleResult = (c) => ({
  name: c.name, label: c.label, hidden: false, pass: c.pass,
  stdout: c.stdout, stderr: c.stderr, exit: c.exit, expectedExit: c.expectedExit,
  error: c.error, difference: c.difference, fileDiffs: c.fileDiffs
});
const hiddenResult = (c) => ({
  name: c.name, label: c.label, hidden: true, pass: c.pass,
  reason: c.pass ? "" : c.error ? (c.error.limit ? "ran out of time or output" : "the script stopped with an error") : c.exit !== c.expectedExit ? `exit status ${c.exit}, expected ${c.expectedExit}` : c.fileDiffs.length ? "a file was not left as expected" : "the output was different"
});

self.addEventListener("message", ({ data }) => {
  const { id, mode, level, code } = data;
  try {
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
