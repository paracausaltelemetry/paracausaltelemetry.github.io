// Breakpoint level tests: every reference solution passes every case, every
// starter fails (so no level is solved before the player types), and the ids
// are unique and in order. Run: node tests/breakpoint/run.mjs [level-id...]
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { carryEvidence, parseTrack, solveLevel, versionsOf } from "../../scripts/lib/breakpoint-levels.mjs";
import { RUNNERS, firstDifference, grade, normalise } from "../../breakpoint/engine/check.js?v=bp5";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const only = new Set(process.argv.slice(2));
let failures = 0; let count = 0; const seen = new Set();
const fail = (msg) => { failures += 1; console.error(`FAIL ${msg}`); };

for (const track of ["python", "bash", "powershell", "hunts", "cases"]) {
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
    if (ms > 4000) fail(`${level.id}: checking took ${ms}ms`);
    if (only.size) for (const c of level.cases) console.log(`--- ${level.id} ${c.name} (exit ${c.exit})\n${c.expect}`);
  }
}
// Engine fixtures: each script's .out file was recorded from the real language.
let fixtures = 0; const dir = join(root, "tests", "breakpoint", "fixtures"); const langs = { py: "python", sh: "bash", ps1: "powershell" };
for (const file of only.size ? [] : readdirSync(dir).filter((f) => !f.endsWith(".out"))) {
  fixtures += 1; const read = (f) => normalise(readFileSync(join(dir, f), "utf8"));
  const result = RUNNERS[langs[file.split(".").pop()]]({ code: `${read(file)}\n` }); const difference = firstDifference(read(`${file}.out`), normalise(result.stdout));
  if (difference) fail(`${file}: line ${difference.line} should be "${difference.expected}", got "${difference.got}" ${result.stderr}`);
}
console.log(`${count} levels and ${fixtures} engine fixtures checked, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
