import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICONS } from "./lib/guide-visuals.mjs";

/*
 * Observer's attack, service, artefact and fundamentals pages, from
 * observer/content/ (the format is in the README there). Writes them into observer/data/shards/ and
 * observer/data/catalog.json.
 *
 * Run `node scripts/build-observer-pages.mjs` after changing one, then
 * build-ports and build-observer-index. CI runs it with --check.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SOURCE = "observer/content";
const SHARDS = "observer/data/shards";
const CATALOG = "observer/data/catalog.json";
const GROUPS = { service: "services", port: "ports", artefact: "artefacts", attack: "attacks", fundamentals: "learn", ref: "learn", evt: "events", sysmon: "events", rdp: "events", def: "events", reg: "events", tech: "events", tool: "learn" };
const text = (path) => readFileSync(resolve(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(text(path));
const errors = [];

const { techniques } = json("data/attack.json");
// What each kind of page is made of.
const EVERYDAY = ["Check", "Normal", "Stop", "Find"];
const KINDS = {
  attacks: { prefix: "attack", parts: ["Steps", ...EVERYDAY] },
  services: { prefix: "service", parts: ["Steps", ...EVERYDAY] },
  artefacts: { prefix: "artefact", parts: ["Inside", "Opened", ...EVERYDAY] },
  fundamentals: { prefix: "fundamentals", parts: ["Steps", "Check", "Wrong"], optional: ["Inside", "Find"] }
};
const shards = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, json(`${SHARDS}/${kind}.json`)]));
const catalog = json(CATALOG);
const pages = new Map(catalog.entries.map((entry) => [entry.id, entry]));
const list = (value = "") => value.split(",").map((part) => part.trim()).filter(Boolean);
const bullets = (block = "") => block.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2));

const technique = (page, id) => {
  if (!techniques[id]) { errors.push(`${page}: ${id} is not a current ATT&CK number`); return null; }
  const parent = id.includes(".") ? `${techniques[id.split(".")[0]][0]}: ` : "";
  return { id, name: parent + techniques[id][0], url: `https://attack.mitre.org/techniques/${id.replace(".", "/")}/` };
};

// One line of a record: "Name = value ! why it matters". On a service or an
// artefact, "Name = usual ~ odd ! why" shows both sides of the switch.
const readField = (page, line) => {
  const [, name, shown, why] = /^(.+?) = (.+?)(?: ! (.+))?$/.exec(line) || [];
  if (!name) { errors.push(`${page}: cannot read "${line}"`); return {}; }
  const [value, odd] = shown.split(" ~ ");
  return { name, value, ...(odd && { odd }), ...(why && { why }) };
};

// A file with its parts marked, as {1:text}, and what each part is.
const readInside = (page, block) => {
  // The notes start at "1. ". A sample can have an empty line of its own.
  const cut = block.search(/\n{2,}1\. /);
  const sample = block.slice(0, cut).trim(); const notes = block.slice(cut).trim().split(/\n{2,}/);
  const [, title] = /^title: (.+)$/.exec(sample.split("\n")[0]) || [];
  const lines = sample.split("\n").slice(1).map((line) => (line || " ").split(/(\{\d+:.+?\})/).filter(Boolean).map((piece) => {
    const [, number, shown] = /^\{(\d+):(.+)\}$/.exec(piece) || [];
    return number ? { part: number - 1, text: shown } : { text: piece };
  }));
  const parts = notes.map((note, index) => {
    const [, number, name, words] = /^(\d+)\. (.+)\n([\s\S]+)$/.exec(note) || [];
    if (Number(number) !== index + 1) errors.push(`${page}: cannot read the part "${note.split("\n")[0]}"`);
    return { name, text: words?.replace(/\n/g, " ") };
  });
  const marked = new Set(lines.flat().filter((piece) => "part" in piece).map((piece) => piece.part));
  if (!title || !parts.length || marked.size !== parts.length || [...marked].some((part) => !parts[part])) errors.push(`${page}: every marked part needs a note, and every note a part`);
  return { title, lines, parts };
};

// The record left when somebody opens an artefact.
const readOpened = (page, block) => {
  const opened = { fields: [] };
  for (const line of block.trim().split("\n")) {
    const [, key, value] = /^(log|then): (.+)$/.exec(line) || [];
    if (key === "log") { const [record, phrase] = value.split(" | "); Object.assign(opened, { record, phrase }); }
    else if (key) opened.then = value;
    else opened.fields.push(readField(page, line));
  }
  if (!opened.phrase || !opened.fields.some((field) => field.odd)) errors.push(`${page}: Opened needs a log, where it is, and a value that gives a thief away`);
  return opened;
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
      const [, key, value] = /^(log|quiet|see|page|tries|then): (.+)$/.exec(line) || [];
      if (key === "log") { const [where, record, phrase] = value.split(" | "); step.log = { at: at(where), record, ...(phrase && { phrase }), fields: [] }; }
      else if (key === "page") { const id = `fundamentals-${value}`; if (!pages.has(id)) errors.push(`${page}: there is no Observer page called ${id}`); step.page = { id, title: pages.get(id)?.title }; }
      else if (key === "tries") step.tries = list(value);
      else if (key === "quiet") { const [usual, odd] = value.split(" ~ "); Object.assign(step, { quiet: usual, ...(odd && { odd }) }); }
      else if (key) step[key] = value;
      else if (step.log && line.includes(" = ")) step.log.fields.push(readField(page, line));
      else step.text = `${step.text} ${line}`.trim();
    }
    const left = ["log", "quiet", ...(page.startsWith("fundamentals-") ? ["see", "page"] : [])];
    if (!step.text || left.filter((key) => step[key]).length !== 1) errors.push(`${page}: "${label}" needs a sentence, and one of ${left.join(", ")}`);
    return step;
  }).filter(Boolean);
  return { places: places.map(({ key, ...place }) => place), steps };
};

const blocks = Object.keys(KINDS).flatMap((kind) => readdirSync(resolve(ROOT, SOURCE, kind)).filter((file) => file.endsWith(".md")).map((file) => ({ kind, file }))).flatMap(({ kind, file }) => {
  const document = text(`${SOURCE}/${kind}/${file}`);
  const reviewed = /^reviewed: (\d{4}-\d{2}-\d{2})$/m.exec(document)?.[1];
  if (!reviewed) errors.push(`${file}: needs a "reviewed:" date`);
  return document.split(/^(?=## )/m).slice(1).map((block) => ({ kind, block, reviewed }));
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

for (const { kind, block, reviewed } of blocks) {
  const [main, ...rest] = block.trim().split(/^### /m);
  const page = `${KINDS[kind].prefix}-${/^## ([a-z0-9-]+)$/m.exec(main)?.[1]}`;
  const entry = shards[kind].entries.find((item) => item.id === page);
  if (!entry) { errors.push(`there is no Observer page called ${page}`); continue; }
  if (written.has(page)) errors.push(`${page}: is written twice`);
  written.add(page);
  const [metaText, what, why] = main.split("\n").slice(1).join("\n").trim().split(/\n{2,}/);
  const meta = { source: [] };
  for (const line of metaText.split("\n")) {
    const [, key, value] = /^(attack|tools|ports|also|events|links|source): (.+)$/.exec(line) || [];
    if (!key) errors.push(`${page}: cannot read "${line}"`);
    else if (key === "source") meta.source.push(value); else meta[key] = value;
  }
  const parts = Object.fromEntries(rest.map((part) => { const cut = part.indexOf("\n"); return [part.slice(0, cut).trim(), part.slice(cut + 1).trim()]; }));
  const { parts: needed, optional = [] } = KINDS[kind];
  for (const name of needed) if (!parts[name]) errors.push(`${page}: needs ### ${name}`);
  for (const name of Object.keys(parts)) if (![...needed, ...optional].includes(name)) errors.push(`${page}: ### ${name} does not belong here`);
  if (!what || !why || needed.some((name) => !parts[name])) { errors.push(`${page}: needs what it is and why it matters`); continue; }
  const relationships = {};
  const ports = list(meta.ports);
  for (const port of ports) {
    const owner = catalog.entries.find((item) => item.kind === "port" && item.identifiers.ports.includes(port));
    if (!owner) errors.push(`${page}: there is no page for port ${port}`);
    else if (!relationships.ports?.some((link) => link.id === owner.id)) (relationships.ports ||= []).push({ id: owner.id, title: owner.title });
  }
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
  if (checks.length !== 3 || (parts.Stop && (stop.length < 2 || stop.length > 3))) errors.push(`${page}: needs three checks, and two or three ways to stop it`);
  const wrong = bullets(parts.Wrong).map((line) => {
    const [sign, cause] = line.split(" | ");
    if (!cause) errors.push(`${page}: cannot read "${line}"`);
    return { sign, cause };
  });
  if (parts.Wrong && (wrong.length < 3 || wrong.length > 4)) errors.push(`${page}: needs three or four ways it goes wrong`);
  const items = (parts.Find || "").split("\n").filter(Boolean).map((line) => {
    const [label, value, platform, kind, note] = line.split(" | ");
    if (!note) errors.push(`${page}: cannot read "${line}"`);
    return { label, value, platform, kind, note };
  });
  Object.assign(entry, {
    summary: what, significance: why, commonImplementations: tools.map(plain), triage: checks,
    ...(parts.Normal && { caveats: parts.Normal, stop }),
    ...(wrong.length && { wrong }),
    ...(parts.Steps && { walk: readWalk(page, parts.Steps) }),
    ...(parts.Inside && { inside: readInside(page, parts.Inside) }),
    ...(parts.Opened && { opened: readOpened(page, parts.Opened) }),
    keywords: [...new Set([entry.title.toLowerCase(), ...entry.categories.slice(1).map((name) => name.replaceAll("-", " ")), ...ports, ...[...list(meta.also), ...tools.map(plain)].map((name) => name.toLowerCase())])],
    identifiers: { ports, filenames: kind === "artefacts" ? [...new Set(entry.identifiers.filenames)] : [], attackIds: list(meta.attack), paths: items.map((item) => item.value), implementations: tools.filter((tool) => owns(page, tool)).map(plain) },
    locationGuide: { summary: "", items },
    relationships,
    related: Object.values(relationships).flat().map((link) => link.id),
    attack: list(meta.attack).map((id) => technique(page, id)).filter(Boolean),
    sources, lastReviewed: reviewed
  });
  if (kind === "fundamentals") {
    // A page can put its close-up before its steps. What the old hand-kept pages had is dropped.
    entry.closeUpFirst = Object.keys(parts).indexOf("Inside") >= 0 && Object.keys(parts).indexOf("Inside") < Object.keys(parts).indexOf("Steps");
    delete entry.caveats;
  }
  const listed = pages.get(entry.id);
  for (const key of Object.keys(listed)) listed[key] = entry[key];
}

// A journey's steps are pages of their own: each one says where it stands, and what comes before and after.
const card = ({ id, title }) => ({ id, title });
for (const journey of shards.fundamentals.entries.filter((entry) => written.has(entry.id) && entry.kind === "fundamental-module")) {
  const stops = journey.walk.steps.map((step) => step.page);
  journey.related = [...new Set([...stops.map((stop) => stop?.id), ...journey.related])];
  stops.forEach((stop, index) => {
    const entry = shards.fundamentals.entries.find((item) => item.id === stop?.id);
    if (!entry || !written.has(entry.id)) { errors.push(`${journey.id}: step ${index + 1} needs a page that is written`); return; }
    entry.journey = { ...card(journey), step: index + 1, of: stops.length, ...(index && { back: card(stops[index - 1]) }), ...(index < stops.length - 1 && { next: card(stops[index + 1]) }) };
  });
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const stale = [];
for (const [path, content] of [...Object.entries(shards).map(([kind, shard]) => [`${SHARDS}/${kind}.json`, shard]), [CATALOG, catalog]]) {
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (text(path) === next) continue;
  if (CHECK) stale.push(path); else writeFileSync(resolve(ROOT, path), next);
}
if (stale.length) {
  console.error(`Stale: ${stale.join(", ")}. Run: node scripts/build-observer-pages.mjs`);
  process.exit(1);
}
console.log(`Observer pages: ${Object.keys(KINDS).map((kind) => `${blocks.filter((item) => item.kind === kind).length} ${kind}`).join(", ")} ${CHECK ? "checked" : "written"}.`);
