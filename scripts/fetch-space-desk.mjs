import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pack, readList } from "./lib/space-list.mjs";

/*
 * Space desk's satellites, from CelesTrak's list of active satellites. Run by
 * .github/workflows/space-desk.yml:  node scripts/fetch-space-desk.mjs <folder>
 * To pack a list already on disk:    ... <folder> --from active.csv
 *
 * CelesTrak's usage policy (https://celestrak.org/usage-policy.php): fetch only
 * what you need, as CSV, once per update and never within two hours, and stop
 * at any answer that is not a 200. So there are no retries here. A failed run
 * leaves the last list in place and fails the job, so that someone looks.
 */
const URL_ = "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv";
const FEWEST = 10_000, BIGGEST = 12 * 1024 * 1024, APART = 2 * 3_600_000;

const args = process.argv.slice(2); const folder = args[0]; const from = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
if (!folder) { console.error("Say which folder to write to."); process.exit(2); }
const file = resolve(folder, "satellites.json"); const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;

const stop = (why) => { console.error(`Space desk: ${why}. The last list is kept.`); process.exit(1); };
let csv;
if (from) csv = readFileSync(from, "utf8");
else {
  if (old && Date.now() - Date.parse(old.checked) < APART) { console.log("Space desk: checked less than two hours ago, nothing fetched"); process.exit(0); }
  let answer;
  try { answer = await fetch(URL_, { redirect: "error", signal: AbortSignal.timeout(60_000), headers: { "user-agent": "space-desk (static site, twice a day)" } }); } catch (error) { stop(`CelesTrak could not be reached (${error.message})`); }
  if (answer.status !== 200) stop(`CelesTrak answered ${answer.status}`);
  csv = await answer.text();
  if (csv.length > BIGGEST) stop(`the list is far bigger than expected (${csv.length} bytes)`);
}
let list;
try { list = pack(readList(csv), Date.now()); } catch (error) { stop(error.message); }
if (list.id.length < FEWEST) stop(`only ${list.id.length} satellites in the list`);
writeFileSync(`${file}.new`, `${JSON.stringify(list)}\n`); renameSync(`${file}.new`, file);
console.log(`Space desk: ${list.id.length} satellites, ${Math.round(JSON.stringify(list).length / 1024)} KB`);
