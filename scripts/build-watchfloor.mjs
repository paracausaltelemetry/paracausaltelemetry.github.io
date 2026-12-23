/*
 * Builds watchfloor/on-site.json: the CVEs named somewhere on this site, and
 * the pages that name them, so a CVE on Watchfloor links to the writeup, tool,
 * field guide or dossier that covers it.
 *
 *   node scripts/build-watchfloor.mjs          write
 *   node scripts/build-watchfloor.mjs --check  fail if it is out of date
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cveIdsIn } from "../watchfloor/model.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "watchfloor/on-site.json");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const pages = [];

for (const w of Object.values(JSON.parse(read("writeups/index.json")).folders).flat()) {
  const file = `${decodeURI(w.url).slice(1)}index.html`;
  if (existsSync(resolve(ROOT, file))) pages.push([`Writeup: ${w.title}`, w.url, read(file)]);
}
for (const name of readdirSync(resolve(ROOT, "cpts/content/tools")).filter((f) => f.endsWith(".md")).sort()) {
  const text = read(`cpts/content/tools/${name}`);
  pages.push([`CPTS tool: ${/^tool:\s*"?(.+?)"?\s*$/m.exec(text)[1]}`, `/cpts/#tool-${/^slug:\s*(\S+)/m.exec(text)[1]}`, text]);
}
for (const g of JSON.parse(read("field-guides/content/guides.json"))) pages.push([`Field guide: ${g.product ?? g.title}`, `/field-guides/${g.slug}/`, read(`field-guides/content/${g.slug}.md`)]);
for (const a of JSON.parse(read("threat-actors/index.json")).actors) pages.push([`Dossier: ${a.name}`, a.url, read(`threat-actors/content/${a.slug}.json`)]);

const found = {};
for (const [label, href, text] of pages) for (const id of cveIdsIn(text)) (found[id] ??= []).push([label, href]);
const ids = Object.keys(found).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const output = `{\n${ids.map((id) => `${JSON.stringify(id)}: ${JSON.stringify(found[id])}`).join(",\n")}\n}\n`;

const current = existsSync(OUT) ? readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
if (process.argv.includes("--check")) {
  if (current !== output) { console.error("watchfloor/on-site.json is stale. Run: node scripts/build-watchfloor.mjs"); process.exit(1); }
} else if (current !== output) writeFileSync(OUT, output);
console.log(`Watchfloor: ${ids.length} CVEs linked to pages on this site ${process.argv.includes("--check") ? "checked" : "written"}.`);
