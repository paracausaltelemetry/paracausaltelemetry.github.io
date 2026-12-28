import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * observer/index.json: the entries the site-wide Ctrl+K search needs to find
 * every Observer reference (events, techniques, ports, services, artefacts),
 * from observer/data/catalog.json. The catalog itself is far bigger than a
 * search box should load. Run `node scripts/build-observer-index.mjs` after
 * changing the catalog and commit both. CI runs it with --check.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = resolve(ROOT, "observer", "data", "catalog.json");
const OUTPUT = resolve(ROOT, "observer", "index.json");
const CHECK = process.argv.includes("--check");

// The names Observer itself shows (js/observer/render.js), spelt out where a
// search result needs more than a badge does.
const KINDS = {
  event: "Windows event", sysmon: "Sysmon event", registry: "Registry", artifact: "Artefact", technique: "ATT&CK technique",
  concept: "Concept", utility: "Utility", "log-source": "Log source", service: "Service", port: "Port", attack: "Attack",
  "tool-guide": "Tool guide"
};

const shorten = (text, room) => (text.length <= room ? text : `${text.slice(0, room - 1).replace(/\s+\S*$/, "")}…`);

// Ties go to the first entry, so a page that took over an ATT&CK number comes before the events that mention it.
const { entries } = JSON.parse(readFileSync(SOURCE, "utf8"));
entries.sort((a, b) => Boolean(b.former) - Boolean(a.former));
const index = {
  schemaVersion: 1,
  entries: entries.map(({ id, kind, title, aliases = [], keywords = [], summary = "", identifiers = {} }) => {
    if (!KINDS[kind]) throw new Error(`${id}: no name for the kind "${kind}". Add one to KINDS.`);
    const { eventIds = [], attackIds = [], ports = [] } = identifiers;
    const terms = [...aliases, ...keywords, ...(kind === "event" ? eventIds.map((n) => `event ${n}`) : []), ...attackIds, ...ports];
    return {
      label: title,
      type: "Observer",
      detail: `Observer · ${KINDS[kind]} · ${shorten(summary, 120)}`,
      href: `/observer/?id=${encodeURIComponent(id)}`,
      terms: [...new Set(terms.map((term) => String(term).toLowerCase()))].filter((term) => !title.toLowerCase().includes(term))
    };
  })
};

const content = `${JSON.stringify(index)}\n`;
const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n") : null;
if (CHECK && current !== content) {
  console.error("observer/index.json is stale. Run: node scripts/build-observer-index.mjs");
  process.exit(1);
}
if (!CHECK) writeFileSync(OUTPUT, content);
console.log(`Observer search index: ${index.entries.length} entries ${CHECK ? "checked" : "written"}.`);
