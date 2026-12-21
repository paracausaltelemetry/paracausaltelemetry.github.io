// Breakpoint level tests: every reference solution passes every case, every
// starter fails (so no level is solved before the player types), and the ids
// are unique and in order. Run: node tests/breakpoint/run.mjs [level-id...]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseTrack, solveLevel } from "../../scripts/lib/breakpoint-levels.mjs";
import { grade } from "../../breakpoint/engine/check.js?v=bp1";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const only = new Set(process.argv.slice(2));
let failures = 0; let count = 0; const seen = new Set();
const fail = (msg) => { failures += 1; console.error(`FAIL ${msg}`); };

for (const track of ["python", "bash", "powershell"]) {
  let levels;
  try { levels = parseTrack(readFileSync(join(root, "breakpoint", "content", "levels", `${track}.md`), "utf8"), track); }
  catch (e) { fail(`${track}: ${e.message}`); continue; }
  for (const level of levels) {
    if (seen.has(level.id)) fail(`${level.id}: duplicate id`); seen.add(level.id);
    if (only.size && !only.has(level.id)) continue;
    count += 1;
    const started = Date.now();
    try { solveLevel(level); } catch (e) { fail(e.message); continue; }
    const starter = grade(level, level.starter);
    if (starter.pass) fail(`${level.id}: the starter code already passes`);
    const ms = Date.now() - started;
    if (ms > 4000) fail(`${level.id}: checking took ${ms}ms`);
    if (only.size) for (const c of level.cases) console.log(`--- ${level.id} ${c.name} (exit ${c.exit})\n${c.expect}`);
  }
}
console.log(`${count} levels checked, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
