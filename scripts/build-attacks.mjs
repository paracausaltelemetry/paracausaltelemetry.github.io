import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICONS } from "./lib/guide-visuals.mjs";

/*
 * Observer's attack pages, from observer/content/attacks/*.md (the format is in
 * the README there). Writes them into observer/data/shards/attacks.json and
 * observer/data/catalog.json.
 *
 * Run `node scripts/build-attacks.mjs` after changing one, then
 * build-observer-index. CI runs it with --check.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SOURCE = "observer/content/attacks";
const SHARD = "observer/data/shards/attacks.json";
const CATALOG = "observer/data/catalog.json";
const GROUPS = { service: "services", port: "ports", artefact: "artefacts", attack: "attacks", fundamentals: "learn", ref: "learn", evt: "events", sysmon: "events", rdp: "events", def: "events", reg: "events", tech: "events", tool: "learn" };
const text = (path) => readFileSync(resolve(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(text(path));
const errors = [];

const { techniques } = json("data/attack.json");
const shard = json(SHARD);
const catalog = json(CATALOG);
const pages = new Map(catalog.entries.map((entry) => [entry.id, entry]));
const list = (value = "") => value.split(",").map((part) => part.trim()).filter(Boolean);
const bullets = (block = "") => block.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2));

const technique = (page, id) => {
  if (!techniques[id]) { errors.push(`${page}: ${id} is not a current ATT&CK number`); return null; }
  const parent = id.includes(".") ? `${techniques[id.split(".")[0]][0]}: ` : "";
  return { id, name: parent + techniques[id][0], url: `https://attack.mitre.org/techniques/${id.replace(".", "/")}/` };
};

// The walk-through: who takes part, and what each step does and leaves behind.
const readWalk = (page, block) => {
  const [head, ...parts] = block.trim().split(/\n{2,}/);
  const places = head.split("\n").map((line) => {
    const [, key, name, what, icon] = /^who: (\w+) = ([^|]+) \| ([^|]+) \| (\w+)$/.exec(line) || [];
    if (!ICONS[icon]) errors.push(`${page}: cannot read "${line}"`);
    return { key, name, what, icon: ICONS[icon] };
  });
  const at = (key) => {
    const index = places.findIndex((place) => place.key === key);
    if (index < 0) errors.push(`${page}: nobody in the steps is called ${key}`);
    return index;
  };
  if (places.length < 2 || places.length > 4) errors.push(`${page}: needs two to four places`);
  const steps = parts.map((part) => {
    const [first, ...lines] = part.split("\n");
    const [, from, to, label] = /^(\w+) > (\w+): (.+)$/.exec(first) || [];
    if (!label) { errors.push(`${page}: cannot read the step "${first}"`); return null; }
    if (label.length > 40) errors.push(`${page}: "${label}" is too long for the drawing`);
    const step = { from: at(from), to: at(to), label, text: "" };
    for (const line of lines) {
      const [, key, value] = /^(log|quiet|tries|then): (.+)$/.exec(line) || [];
      if (key === "log") { const [where, record, phrase] = value.split(" | "); step.log = { at: at(where), record, ...(phrase && { phrase }), fields: [] }; }
      else if (key === "tries") step.tries = list(value);
      else if (key) step[key] = value;
      else if (step.log && line.includes(" = ")) {
        const [, name, shown, why] = /^(.+?) = (.+?)(?: ! (.+))?$/.exec(line);
        step.log.fields.push({ name, value: shown, ...(why && { why }) });
      } else step.text = `${step.text} ${line}`.trim();
    }
    if (!step.text || Boolean(step.log) === Boolean(step.quiet)) errors.push(`${page}: "${label}" needs a sentence, and either a log or a reason nothing is recorded`);
    return step;
  }).filter(Boolean);
  return { places: places.map(({ key, ...place }) => place), steps };
};

const blocks = readdirSync(resolve(ROOT, SOURCE)).filter((file) => file.endsWith(".md") && file !== "README.md").flatMap((file) => {
  const document = text(`${SOURCE}/${file}`);
  const reviewed = /^reviewed: (\d{4}-\d{2}-\d{2})$/m.exec(document)?.[1];
  if (!reviewed) errors.push(`${file}: needs a "reviewed:" date`);
  return document.split(/^(?=## )/m).slice(1).map((block) => ({ block, reviewed }));
});
const written = new Set();
// A search for a tool opens one page: the only one that names it, or the one that marks it with a star.
const named = blocks.flatMap(({ block }) => list(/^tools: (.+)$/m.exec(block)?.[1]));
const plain = (tool) => tool.replace("*", "");
const owns = (page, tool) => {
  const starred = named.filter((name) => name === `*${plain(tool)}`).length;
  if (starred > 1 || (!starred && named.filter((name) => name === tool).length > 1)) errors.push(`${page}: put a star before ${plain(tool)} on the one page a search for it should open`);
  return tool.startsWith("*") || !starred;
};

for (const { block, reviewed } of blocks) {
  const [main, ...rest] = block.trim().split(/^### /m);
  const page = /^## ([a-z0-9-]+)$/m.exec(main)?.[1];
  const entry = shard.entries.find((item) => item.id === `attack-${page}`);
  if (!entry) { errors.push(`there is no Observer page called attack-${page}`); continue; }
  if (written.has(page)) errors.push(`${page}: is written twice`);
  written.add(page);
  const [metaText, what, why] = main.split("\n").slice(1).join("\n").trim().split(/\n{2,}/);
  const meta = { source: [] };
  for (const line of metaText.split("\n")) {
    const [, key, value] = /^(attack|tools|events|links|source): (.+)$/.exec(line) || [];
    if (!key) errors.push(`${page}: cannot read "${line}"`);
    else if (key === "source") meta.source.push(value); else meta[key] = value;
  }
  const parts = Object.fromEntries(rest.map((part) => { const cut = part.indexOf("\n"); return [part.slice(0, cut).trim(), part.slice(cut + 1).trim()]; }));
  for (const name of ["Steps", "Check", "Normal", "Stop", "Find"]) if (!parts[name]) errors.push(`${page}: needs ### ${name}`);
  if (!what || !why || !parts.Steps) { errors.push(`${page}: needs what it is and why it matters`); continue; }
  const relationships = {};
  for (const id of [...list(meta.events), ...list(meta.links)]) {
    const group = GROUPS[id.split("-")[0]];
    if (!pages.has(id) || !group) { errors.push(`${page}: there is no Observer page called ${id}`); continue; }
    (relationships[group] ||= []).push({ id, title: pages.get(id).title });
  }
  const sources = meta.source.map((line) => {
    const [label, url] = line.split(" | ");
    if (!label || !/^https:\/\/\S+$/.test(url || "")) errors.push(`${page}: a source is "label | https address"`);
    return { label, url };
  });
  if (!sources.length) errors.push(`${page}: needs a source`);
  const tools = list(meta.tools);
  const checks = bullets(parts.Check);
  const stop = bullets(parts.Stop);
  if (checks.length !== 3 || stop.length < 2 || stop.length > 3) errors.push(`${page}: needs three checks, and two or three ways to stop it`);
  const items = (parts.Find || "").split("\n").map((line) => {
    const [label, value, platform, kind, note] = line.split(" | ");
    if (!note) errors.push(`${page}: cannot read "${line}"`);
    return { label, value, platform, kind, note };
  });
  Object.assign(entry, {
    summary: what, significance: why, commonImplementations: tools.map(plain), triage: checks, caveats: parts.Normal, stop,
    walk: readWalk(page, parts.Steps),
    keywords: [...new Set([entry.title.toLowerCase(), ...entry.categories.slice(1).map((name) => name.replaceAll("-", " ")), ...tools.map((name) => plain(name).toLowerCase())])],
    identifiers: { ports: [], filenames: [], attackIds: list(meta.attack), paths: items.map((item) => item.value), implementations: tools.filter((tool) => owns(page, tool)).map(plain) },
    locationGuide: { summary: "", items },
    relationships,
    related: Object.values(relationships).flat().map((link) => link.id),
    attack: list(meta.attack).map((id) => technique(page, id)).filter(Boolean),
    sources, lastReviewed: reviewed
  });
  const card = pages.get(entry.id);
  for (const key of Object.keys(card)) card[key] = entry[key];
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const stale = [];
for (const [path, content] of [[SHARD, shard], [CATALOG, catalog]]) {
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (text(path) === next) continue;
  if (CHECK) stale.push(path); else writeFileSync(resolve(ROOT, path), next);
}
if (stale.length) {
  console.error(`Stale: ${stale.join(", ")}. Run: node scripts/build-attacks.mjs`);
  process.exit(1);
}
console.log(`Observer attacks: ${blocks.length} ${CHECK ? "checked" : "written"}.`);
