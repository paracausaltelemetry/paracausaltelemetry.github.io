import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { addOwners, ownersIn, pack, readList, readOwners } from "./lib/space-list.mjs";
import { OWNERS } from "../space-desk/owners.js";

/*
 * Space desk's satellites, from CelesTrak's list of active satellites. Run by
 * .github/workflows/space-desk.yml:
 *   node scripts/fetch-space-desk.mjs <folder>            the orbits
 *   node scripts/fetch-space-desk.mjs <folder> --owners   who owns each one, once a week
 * To use a list already on disk, add:  --from active.csv
 *
 * CelesTrak's usage policy (https://celestrak.org/usage-policy.php): fetch only
 * what you need, as CSV, once per update and never within two hours, and stop
 * at any answer that is not a 200. So there are no retries here. Each request is
 * noted in the list before it is made (asked), so that a later run knows of one
 * that failed. A failed run leaves the last list in place and fails the job, so
 * that someone looks.
 */
const ORBITS = "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv", CATALOGUE = "https://celestrak.org/satcat/records.php?GROUP=active&FORMAT=csv";
const FEWEST = 10_000, BIGGEST = 12 * 1024 * 1024, APART = 2 * 3_600_000, WEEK = 6.5 * 86_400_000;

const args = process.argv.slice(2); const folder = args[0]; const from = args.includes("--from") ? args[args.indexOf("--from") + 1] : null; const owners = args.includes("--owners");
if (!folder || folder.startsWith("--")) { console.error("Say which folder to write to."); process.exit(2); }
const file = resolve(folder, "satellites.json"); const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;

const stop = (why) => { console.error(`Space desk: ${why}. The last list is kept.`); process.exit(1); };
const save = (list) => { writeFileSync(`${file}.new`, `${JSON.stringify(list)}\n`); renameSync(`${file}.new`, file); };
const ask = async (url) => {
  let answer;
  try { answer = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60_000), headers: { "user-agent": "space-desk (static site, twice a day)" } }); } catch (error) { stop(`CelesTrak could not be reached (${error.message})`); }
  if (answer.status !== 200) stop(`CelesTrak answered ${answer.status}`);
  const text = await answer.text(); if (text.length > BIGGEST) stop(`the answer is far bigger than expected (${text.length} bytes)`);
  return text;
};
const attempt = (work) => { try { return work(); } catch (error) { return stop(error.message); } };

if (owners) {
  if (!old) stop("there is no list to add owners to");
  const now = new Date().toISOString();
  if (!from) {
    if (old.asked) { console.log("Space desk: the last request for the orbits failed, so the owners wait for the next list"); process.exit(0); }
    if (Date.now() - Date.parse(old.ownersAsked ?? 0) < WEEK) { console.log("Space desk: owners checked this week, nothing fetched"); process.exit(0); }
    save({ ...old, ownersAsked: now }); // said first, so that a refusal is not met with another request tomorrow
  }
  const csv = from ? readFileSync(from, "utf8") : await ask(CATALOGUE); const found = attempt(() => readOwners(csv));
  if (found.size < FEWEST) stop(`only ${found.size} owners in the catalogue`);
  const list = addOwners(old, new Map([...ownersIn(old), ...found]), now); save(list);
  const strange = list.owners.split(" ").filter((code) => !OWNERS[code]); if (strange.length) console.log(`::warning::Space desk: space-desk/owners.js does not know ${strange.join(", ")}`);
  console.log(`Space desk: ${list.owners.split(" ").length - 1} owners`);
} else {
  if (!from && old) {
    if (Date.now() - Math.max(Date.parse(old.checked), Date.parse(old.asked ?? 0)) < APART) { console.log("Space desk: asked less than two hours ago, nothing fetched"); process.exit(0); }
    save({ ...old, asked: new Date().toISOString() }); // a good answer replaces the list, and this with it
  }
  const csv = from ? readFileSync(from, "utf8") : await ask(ORBITS); const list = attempt(() => pack(readList(csv), Date.now()));
  if (list.id.length < FEWEST) stop(`only ${list.id.length} satellites in the list`);
  save(old?.owners ? addOwners(list, ownersIn(old), old.ownersAsked) : list);
  console.log(`Space desk: ${list.id.length} satellites, ${Math.round(JSON.stringify(list).length / 1024)} KB`);
}
