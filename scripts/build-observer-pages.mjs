import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICONS } from "./lib/guide-visuals.mjs";
import { readRecord } from "./lib/observer-record.mjs";

/*
 * Observer's attack, service, artefact and reference pages, from observer/content/ (the
 * format is in the README there). Writes them into observer/data/shards/ and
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
const GROUPS = { service: "services", port: "ports", artefact: "artefacts", attack: "attacks", ref: "learn", evt: "events", sysmon: "events", rdp: "events", def: "events", reg: "events", persist: "events", tech: "events", art: "artefacts", tool: "learn" };
const text = (path) => readFileSync(resolve(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(text(path));
const errors = [];

const { techniques } = json("data/attack.json");
// What each kind of page is made of, besides Check, Normal, Stop and Find.
const KINDS = {
  attacks: { prefix: "attack", parts: ["Steps"] },
  services: { prefix: "service", parts: ["Steps"] },
  artefacts: { prefix: "artefact", parts: ["Inside", "Opened"] },
  // Tools and logs: a sample to open, a record with two sides, or a walk-through, then the commands.
  references: { prefix: "ref", shard: "operational", parts: ["Commands"] }
};
const fileOf = (kind) => `${SHARDS}/${KINDS[kind].shard || kind}.json`;
const shards = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, json(fileOf(kind))]));
const catalog = json(CATALOG);
const pages = new Map(catalog.entries.map((entry) => [entry.id, entry]));
const CARD = ["id", "kind", "section", "platforms", "domains", "title", "aliases", "keywords", "categories", "summary", "commonImplementations", "identifiers", "shard"];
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
  const [sample, ...notes] = block.trim().split(/\n{2,}/);
  const [, title] = /^title: (.+)$/.exec(sample.split("\n")[0]) || [];
  // "columns: yes" keeps the columns of a table in line, so a narrow screen scrolls it sideways.
  const columns = sample.split("\n")[1] === "columns: yes";
  const lines = sample.split("\n").slice(columns ? 2 : 1).map((line) => line.split(/(\{\d+:.+?\})/).filter(Boolean).map((piece) => {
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
  return { title, ...(columns && { columns }), lines, parts };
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
      const [, key, value] = /^(log|quiet|tries|then): (.+)$/.exec(line) || [];
      if (key === "log") { const [where, record, phrase] = value.split(" | "); step.log = { at: at(where), record, ...(phrase && { phrase }), fields: [] }; }
      else if (key === "tries") step.tries = list(value);
      else if (key === "quiet") { const [usual, odd] = value.split(" ~ "); Object.assign(step, { quiet: usual, ...(odd && { odd }) }); }
      else if (key) step[key] = value;
      else if (step.log && line.includes(" = ")) step.log.fields.push(readField(page, line));
      else step.text = `${step.text} ${line}`.trim();
    }
    if (!step.text || Boolean(step.log) === Boolean(step.quiet)) errors.push(`${page}: "${label}" needs a sentence, and either a log or a reason nothing is recorded`);
    return step;
  }).filter(Boolean);
  return { places: places.map(({ key, ...place }) => place), steps };
};

// Commands and searches, each in a fenced block that starts with its language and a label.
const readCommands = (page, block) => {
  const examples = [...block.matchAll(/^```(\w+) (.+)\n([\s\S]+?)\n```$/gm)].map(([, type, label, code]) => ({ type, label, code }));
  if (!examples.length) errors.push(`${page}: Commands needs a block that starts with its language and a label`);
  return examples;
};
// A heading, then "name | what it is for" on each line.
const readWhich = (page, block) => {
  const [fieldsTitle, ...lines] = block.split("\n");
  const fields = lines.map((line) => {
    const [name, note] = line.split(" | ");
    if (!note) errors.push(`${page}: cannot read "${line}"`);
    return { name, note };
  });
  return { fieldsTitle, fields };
};

const blocks = Object.keys(KINDS).flatMap((kind) => readdirSync(resolve(ROOT, SOURCE, kind)).filter((file) => file.endsWith(".md")).map((file) => ({ kind, file }))).flatMap(({ kind, file }) => {
  const document = text(`${SOURCE}/${kind}/${file}`);
  const reviewed = /^reviewed: (\d{4}-\d{2}-\d{2})$/m.exec(document)?.[1];
  if (!reviewed) errors.push(`${file}: needs a "reviewed:" date`);
  return document.split(/^(?=## )/m).slice(1).map((block) => ({ kind, block, reviewed }));
});
// The lines above a page's text, as { attack: "T1548.003", source: [...] }.
const readMeta = (page, lines) => {
  const meta = { source: [] };
  for (const line of lines.split("\n")) {
    const [, key, value] = /^(title|on|category|attack|tools|ports|also|was|events|links|source): (.+)$/.exec(line) || [];
    if (!key) errors.push(`${page}: cannot read "${line}"`);
    else if (key === "source") meta.source.push(value); else meta[key] = value;
  }
  return meta;
};
// A reference on a registry key, a trace, a way to persist or a technique gives its whole id.
const idOf = (kind, block) => {
  const name = /^## ([a-z0-9-]+)$/m.exec(block)?.[1];
  return kind === "references" && /^(art|reg|persist|tech)-/.test(name) ? name : `${KINDS[kind].prefix}-${name}`;
};
const fold = new Map();

// A page with a title of its own is added to Observer, in order, if it is not there yet.
const DOMAINS = { windows: "endpoint", linux: "endpoint", macos: "endpoint", identity: "identity", cloud: "cloud", containers: "cloud-native", network: "network", web: "application-security" };
for (const { kind, block } of blocks) {
  const id = idOf(kind, block);
  const { title, on, category, also } = readMeta(id, block.split("\n").slice(1).join("\n").trim().split(/\n{2,}/)[0]);
  // A page that already exists may only be given a plainer title.
  if (title && !on) for (const entries of [shards[kind].entries, catalog.entries]) { const entry = entries.find((item) => item.id === id); if (entry) entry.title = title; }
  if (!on) continue;
  const platforms = list(on);
  if (!platforms.length || platforms.some((name) => !DOMAINS[name]) || !catalog.entries.some((entry) => entry.section === kind && entry.categories.includes(category))) errors.push(`${id}: needs the platforms it is on, and a category that Observer has`);
  for (const entries of [shards[kind].entries, catalog.entries]) {
    if (!entries.some((entry) => entry.id === id)) {
      const next = entries.findIndex((entry) => entry.section === kind && entry.id > id);
      const last = entries.findLastIndex((entry) => entry.section === kind);
      entries.splice(next < 0 ? last + 1 : next, 0, Object.fromEntries(CARD.map((key) => [key, key === "id" ? id : null])));
    }
    Object.assign(entries.find((entry) => entry.id === id), {
      kind: KINDS[kind].prefix, section: kind, shard: kind, platforms, domains: [...new Set(platforms.map((name) => DOMAINS[name]))],
      title, aliases: list(also), categories: [kind, category], identifiers: { filenames: [] }
    });
  }
  pages.set(id, catalog.entries.find((entry) => entry.id === id));
}

// "was:" names old pages that this one replaced. They go, and their addresses open this one.
for (const { kind, block } of blocks) {
  const id = idOf(kind, block);
  for (const old of list(/^was: (.+)$/m.exec(block)?.[1])) {
    if (fold.has(old) || blocks.some((item) => idOf(item.kind, item.block) === old)) errors.push(`${id}: ${old} is claimed twice`);
    fold.set(old, id);
  }
}
for (const document of [...Object.values(shards), catalog]) document.entries = document.entries.filter((entry) => !fold.has(entry.id));
for (const old of fold.keys()) pages.delete(old);
// tech-t1110-001 is still searched for as T1110.001, and by ATT&CK's name for it.
const oldNames = (was) => was.flatMap((id) => {
  const [, number, part] = /^tech-(t\d{4})(?:-(\d{3}))?$/.exec(id) || [];
  const code = number && [number.toUpperCase(), part].filter(Boolean).join(".");
  return code ? [code, ...(techniques[code] ? [techniques[code][0]] : [])] : [];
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
  const page = idOf(kind, block);
  const entry = shards[kind].entries.find((item) => item.id === page);
  if (!entry) { errors.push(`there is no Observer page called ${page}. A new one needs a "title:"`); continue; }
  if (written.has(page)) errors.push(`${page}: is written twice`);
  written.add(page);
  const [metaText, what, why] = main.split("\n").slice(1).join("\n").trim().split(/\n{2,}/);
  const meta = readMeta(page, metaText);
  const parts = Object.fromEntries(rest.map((part) => { const cut = part.indexOf("\n"); return [part.slice(0, cut).trim(), part.slice(cut + 1).trim()]; }));
  const reference = kind === "references";
  if (reference && (["Inside", "Record", "Steps"].filter((name) => parts[name]).length !== 1 || Boolean(parts.Normal) === Boolean(parts.Mistakes))) errors.push(`${page}: needs one of Inside, Record and Steps, and one of Normal and Mistakes`);
  for (const name of [...KINDS[kind].parts, "Check", ...(reference ? [] : ["Normal", "Stop", "Find"])]) if (!parts[name]) errors.push(`${page}: needs ### ${name}`);
  if (!what || !why || KINDS[kind].parts.some((name) => !parts[name])) { errors.push(`${page}: needs what it is and why it matters`); continue; }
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
  if (checks.length !== 3 || (parts.Stop ? stop.length < 2 || stop.length > 3 : !reference)) errors.push(`${page}: needs three checks, and two or three ways to stop it`);
  const items = (parts.Find || "").split("\n").filter(Boolean).map((line) => {
    const [label, value, platform, kind, note] = line.split(" | ");
    if (!note) errors.push(`${page}: cannot read "${line}"`);
    return { label, value, platform, kind, note };
  });
  Object.assign(entry, {
    summary: what, significance: why, commonImplementations: tools.map(plain), triage: checks, caveats: parts.Normal || bullets(parts.Mistakes), stop,
    ...(parts.Steps && { walk: readWalk(page, parts.Steps) }),
    ...(parts.Inside && { inside: readInside(page, parts.Inside) }),
    ...(parts.Opened && { opened: readOpened(page, parts.Opened) }),
    ...(parts.Record && { record: readRecord(page, parts.Record, errors) }),
    ...(parts.Which && readWhich(page, parts.Which)),
    ...(parts.Commands && { examples: readCommands(page, parts.Commands) }),
    keywords: [...new Set([entry.title.toLowerCase(), ...entry.categories.slice(1).map((name) => name.replaceAll("-", " ")), ...ports, ...[...list(meta.also), ...oldNames(list(meta.was)), ...tools.map(plain)].map((name) => name.toLowerCase())])],
    identifiers: { ...(reference && { eventIds: [] }), ports, filenames: kind === "artefacts" ? [...new Set(entry.identifiers.filenames)] : [], attackIds: list(meta.attack), paths: items.map((item) => item.value), implementations: tools.filter((tool) => owns(page, tool)).map(plain) },
    locationGuide: { summary: "", items },
    relationships,
    related: Object.values(relationships).flat().map((link) => link.id),
    attack: list(meta.attack).map((id) => technique(page, id)).filter(Boolean),
    sources, lastReviewed: reviewed
  });
  if (meta.was) entry.former = list(meta.was);
  if (reference) {
    // What an older version of the page said, in parts this one does not have.
    for (const [part, keys] of [["Which", ["fields", "fieldsTitle"]], ["Inside", ["inside"]], ["Record", ["record"]], ["Steps", ["walk"]], ["", ["detection", "severity"]]]) if (!parts[part]) for (const key of keys) delete entry[key];
  }
  const card = pages.get(entry.id);
  if (meta.was) card.former = entry.former;
  for (const key of Object.keys(card)) card[key] = entry[key];
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const stale = [];
for (const [path, content] of [...Object.keys(KINDS).map((kind) => [fileOf(kind), shards[kind]]), [CATALOG, catalog]]) {
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (text(path) === next) continue;
  if (CHECK) stale.push(path); else writeFileSync(resolve(ROOT, path), next);
}
if (stale.length) {
  console.error(`Stale: ${stale.join(", ")}. Run: node scripts/build-observer-pages.mjs`);
  process.exit(1);
}
console.log(`Observer pages: ${Object.keys(KINDS).map((kind) => `${blocks.filter((item) => item.kind === kind).length} ${kind}`).join(", ")} ${CHECK ? "checked" : "written"}.`);
