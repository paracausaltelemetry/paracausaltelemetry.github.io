import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Observer's event pages, from observer/content/events/ (the format is in the
 * README beside it). Writes them into observer/data/shards/operational.json and
 * observer/data/catalog.json. A page already there is replaced, a new one joins
 * the others of its kind.
 *
 * Run `node scripts/build-observer-events.mjs` after changing one, then
 * build-observer-pages, build-ports and build-observer-index. CI runs it with
 * --check. The field names on a page are checked against fields.json, which
 * build-event-fields.ps1 reads from Windows itself.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SOURCE = "observer/content/events";
const SHARD = "observer/data/shards/operational.json";
const CATALOG = "observer/data/catalog.json";
const KINDS = { evt: "event", rdp: "event", def: "event", sysmon: "sysmon" };
const DOMAINS = { windows: "endpoint", identity: "identity", network: "network" };
const GROUPS = { evt: "events", rdp: "events", def: "events", sysmon: "events", reg: "events", art: "events", attack: "attacks", service: "services", artefact: "artefacts", port: "ports", ref: "learn", persist: "events" };
const SECURITY = "Microsoft-Windows-Security-Auditing";
// What Windows records before anybody changes a setting. The rest of the
// settings for the Security log are off.
const DEFAULTS = {
  "Account Lockout": "On by default",
  "Audit Policy Change": "On by default",
  "Authentication Policy Change": "On by default",
  "Computer Account Management": "On by default on servers",
  "Credential Validation": "On by default on servers",
  "Directory Service Access": "On by default on servers",
  "Kerberos Authentication Service": "On by default on servers",
  Logoff: "On by default",
  Logon: "On by default",
  "Network Policy Server": "On by default",
  "Other System Events": "On by default",
  "Security Group Management": "On by default",
  "Security State Change": "On by default",
  "Special Logon": "On by default",
  "System Integrity": "On by default",
  "User Account Management": "On by default"
};
const OFF = [
  "Application Generated", "Authorization Policy Change", "Certification Services", "Detailed Directory Service Replication", "Detailed File Share",
  "Directory Service Changes", "Directory Service Replication", "DPAPI Activity", "File Share", "File System", "Filtering Platform Connection",
  "Filtering Platform Packet Drop", "Filtering Platform Policy Change", "Group Membership", "Handle Manipulation", "Kerberos Service Ticket Operations",
  "Kernel Object", "MPSSVC Rule-Level Policy Change", "Other Account Logon Events", "Other Account Management Events", "Other Logon/Logoff Events",
  "Other Object Access Events", "Other Policy Change Events", "PNP Activity", "Process Creation", "Process Termination", "Registry", "Removable Storage",
  "RPC Events", "SAM", "Security System Extension", "Sensitive Privilege Use", "Non Sensitive Privilege Use", "Token Right Adjusted"
];
const POLICIES = "Microsoft, audit settings and their defaults | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/advanced-audit-policy-configuration";
// The page for each Security event has the same address, but for its number.
const MICROSOFT = "https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-";
const FIELDS = ["title", "ids", "on", "also", "category", "attack", "links", "ms", "source"];
const PARTS = ["Record", "Logged", "Values", "Check", "Normal", "Queries"];
const text = (path) => readFileSync(resolve(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(text(path));
const errors = [];
const list = (value = "") => value.split(",").map((part) => part.trim()).filter(Boolean);
const unique = (items) => [...new Set(items)];

const { techniques } = json("data/attack.json");
const known = json(`${SOURCE}/fields.json`);
const shard = json(SHARD);
const catalog = json(CATALOG);

const technique = (page, id) => {
  if (!techniques[id]) { errors.push(`${page}: ${id} is not a current ATT&CK number`); return null; }
  const parent = id.includes(".") ? `${techniques[id.split(".")[0]][0]}: ` : "";
  return { id, name: parent + techniques[id][0], url: `https://attack.mitre.org/techniques/${id.replace(".", "/")}/` };
};

// "Security | User Account Management" is a setting. Any other log has a provider there, and so do
// the few other programs that write to the Security log.
const GUESTS = ["Microsoft-Windows-Eventlog", "AD FS Auditing"];
const readLogged = (page, block) => {
  const [where, ...more] = block.split("\n");
  const [log, second] = where.split(" | ");
  const extra = more.join(" ");
  if (!second) errors.push(`${page}: Logged is "Security | audit setting" or "log | provider", then how to turn it on`);
  if (log !== "Security" || GUESTS.includes(second)) return { log, provider: second, telemetry: extra };
  const settings = list(second);
  const state = settings.map((name) => {
    if (!DEFAULTS[name] && !OFF.includes(name)) errors.push(`${page}: there is no audit setting called ${name}`);
    return DEFAULTS[name] || "Off by default";
  });
  const said = settings.map((name) => `Audit ${name}`).join(" and ");
  const start = unique(state).length > 1
    ? settings.map((name, index) => `Audit ${name} is ${state[index][0].toLowerCase()}${state[index].slice(1)}.`).join(" ")
    : state[0] === "Off by default" ? `Off by default. Turn on ${said}.` : `${state[0]}, through ${said}.`;
  return { log, provider: SECURITY, telemetry: `${start} ${extra}`.trim(), policies: POLICIES };
};
// What Windows calls each part of this event, in order.
const namesOf = (page, provider, number) => {
  const names = known[provider]?.[number];
  if (!names) errors.push(`${page}: fields.json has no ${provider} ${number}. Run scripts/build-event-fields.ps1`);
  return names || [];
};

// The record itself. "Name = normal ~ suspicious | what it means ! why the second value stands out".
const readRecord = (page, block, provider) => {
  const record = { fields: [] };
  for (const line of block.split("\n")) {
    const [, key, value] = /^(log|then): (.+)$/.exec(line) || [];
    if (key === "log") { [record.record, record.phrase] = value.split(" | "); continue; }
    if (key) { record.then = value; continue; }
    const [, name, shown, note, why] = /^(\S.*?) = (.+?) \| (.+?)(?: ! (.+))?$/.exec(line) || [];
    if (!name) { errors.push(`${page}: cannot read "${line}"`); continue; }
    const [usual, odd] = shown.split(" ~ ");
    if (Boolean(odd) !== Boolean(why)) errors.push(`${page}: ${name} needs a second value and why it stands out, or neither`);
    record.fields.push({ name, value: usual, ...(odd && { odd, why }), note });
  }
  const number = /event (\d+)$/.exec(record.record)?.[1];
  const names = namesOf(page, provider, number);
  if (names.length) for (const { name } of record.fields) if (!names.includes(name)) errors.push(`${page}: event ${number} has no field called ${name}`);
  // A few records hold nothing but the time. Then "then:" has to say what to look at instead.
  if (!record.phrase || !(record.fields.length || record.then)) errors.push(`${page}: Record needs "log: which record | on which computer" and its fields`);
  return record;
};

// In PowerShell a field is reached by its place: $p[SubjectUserName] becomes $p[3].
// In Sentinel it is cut out of EventData by its name, in the order of the record.
const readQueries = (page, block, provider) => {
  const examples = [...block.matchAll(/^```(\w+) (.+)\n([\s\S]+?)\n```$/gm)].map(([, type, label, code]) => {
    // A page about another log can still search the copy that the Security log keeps.
    const from = !GUESTS.includes(provider) && /\bSecurityEvent\b|LogName='Security'/.test(code) ? SECURITY : provider;
    const numbers = /(?:Id=|EventID (?:==|in) ?\(?)([\d, ]+)/.exec(code)?.[1].split(",").map((number) => number.trim()).filter(Boolean) || [];
    const placed = code.replace(/\$p\[([A-Za-z][\w ]*)\]/g, (whole, name) => {
      const places = unique(numbers.map((number) => namesOf(page, from, number).indexOf(name)));
      if (places.length !== 1 || places[0] < 0) errors.push(`${page}: ${name} is not in one place in ${numbers.join(", ")}`);
      return `$p[${places[0]}]`;
    });
    const cut = [...code.matchAll(/'(\w+)">'/g)].map((match) => match[1]);
    if (cut.length) for (const number of numbers) {
      const places = cut.map((name) => namesOf(page, from, number).indexOf(name));
      if (places.some((spot, index) => spot < 0 || spot <= (places[index - 1] ?? -1))) errors.push(`${page}: event ${number} does not have ${cut.join(", ")} in that order`);
    }
    return { type, label, code: placed };
  });
  if (!examples.length) errors.push(`${page}: Queries needs a block that starts with its language and a label`);
  return examples;
};

const blocks = readdirSync(resolve(ROOT, SOURCE)).filter((file) => file.endsWith(".md")).flatMap((file) => {
  const document = text(`${SOURCE}/${file}`);
  const reviewed = /^reviewed: (\d{4}-\d{2}-\d{2})$/m.exec(document)?.[1];
  if (!reviewed) errors.push(`${file}: needs a "reviewed:" date`);
  return document.split(/^(?=## )/m).slice(1).map((block) => ({ block, reviewed }));
});

const written = new Map();
for (const { block, reviewed } of blocks) {
  const [main, ...rest] = block.trim().split(/^### /m);
  const [head, ...lines] = main.trim().split("\n");
  const id = /^## ((?:evt|rdp|def|sysmon)-[a-z0-9-]+)$/.exec(head)?.[1];
  if (!id) { errors.push(`"${head}" should be the id of a page`); continue; }
  if (written.has(id)) errors.push(`${id}: is written twice`);
  const [metaText, what, why, ...extra] = lines.join("\n").trim().split(/\n{2,}/);
  const meta = { source: [] };
  for (const line of metaText.split("\n")) {
    const [, key, value] = /^(\w+): (.+)$/.exec(line) || [];
    if (!FIELDS.includes(key)) errors.push(`${id}: cannot read "${line}"`);
    else if (key === "source") meta.source.push(value); else meta[key] = value;
  }
  const parts = Object.fromEntries(rest.map((part) => { const cut = part.indexOf("\n"); return [part.slice(0, cut).trim(), part.slice(cut + 1).trim()]; }));
  for (const name of PARTS) if (!parts[name] && name !== "Values") errors.push(`${id}: needs ### ${name}`);
  for (const name of Object.keys(parts)) if (!PARTS.includes(name)) errors.push(`${id}: what is ### ${name}?`);
  if (!what || !why || extra.length || PARTS.some((name) => !parts[name] && name !== "Values")) { errors.push(`${id}: needs what it is, why it matters and each of its parts`); continue; }

  const kind = KINDS[id.split("-")[0]];
  const ids = list(meta.ids);
  if (!meta.title || !ids.length || !ids.every((number) => /^\d+$/.test(number))) errors.push(`${id}: needs a title and its event numbers`);
  const { log, provider, telemetry, policies = [] } = readLogged(id, parts.Logged);
  const [valuesTitle, ...values] = (parts.Values || "").split("\n");
  const fields = values.map((line) => {
    const [name, note] = line.split(" | ");
    if (!note) errors.push(`${id}: cannot read "${line}"`);
    return { name, note };
  });
  const triage = parts.Check.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2));
  if (triage.length !== 3) errors.push(`${id}: needs three checks`);
  const sources = [...list(meta.ms).map((number) => `Microsoft, event ${number} | ${MICROSOFT}${number}`), ...[policies].flat(), ...meta.source].map((line) => {
    const [label, url] = line.split(" | ");
    if (!label || !/^https:\/\/\S+$/.test(url || "")) errors.push(`${id}: a source is "label | https address"`);
    return { label, url };
  });
  if (!sources.length) errors.push(`${id}: needs a source`);
  const platforms = list(meta.on || "windows");
  const named = list(meta.also);
  const attackIds = list(meta.attack);
  written.set(id, {
    id, kind, platform: "windows", section: "operational", platforms, domains: unique(platforms.map((platform) => DOMAINS[platform])),
    title: meta.title, aliases: unique([...(kind === "sysmon" ? ids.flatMap((number) => [`Sysmon ${number}`, `Sysmon event ${number}`]) : ids.map((number) => `Event ${number}`)), ...named]),
    keywords: unique(named.map((name) => name.toLowerCase())), categories: list(meta.category),
    summary: what, significance: why, record: readRecord(id, parts.Record, provider),
    detection: { channel: log, provider, eventId: ids.join(", "), telemetry },
    ...(fields.length && { fieldsTitle: valuesTitle, fields }),
    triage, examples: readQueries(id, parts.Queries, provider), caveats: parts.Normal.replace(/\n/g, " "),
    links: list(meta.links),
    attack: attackIds.map((number) => technique(id, number)).filter(Boolean),
    commonImplementations: [], identifiers: { eventIds: ids, attackIds, ports: [], filenames: [] },
    sources, lastReviewed: reviewed, shard: "operational", articleUrl: "", topicUrl: ""
  });
}

// A page is replaced where it stands. A new one goes after the last of its kind.
const place = (entries, entry) => {
  const at = entries.findIndex((item) => item.id === entry.id);
  if (at >= 0) entries[at] = entry;
  else entries.splice(entries.findLastIndex((item) => item.kind === entry.kind) + 1, 0, entry);
};
const CARD = ["id", "kind", "section", "platforms", "domains", "title", "aliases", "keywords", "categories", "summary", "commonImplementations", "identifiers", "shard", "articleUrl", "topicUrl"];
const titles = new Map([...catalog.entries, ...written.values()].map((entry) => [entry.id, entry.title]));
for (const { links, articleUrl, topicUrl, ...entry } of written.values()) {
  const relationships = {};
  for (const id of links) {
    const group = GROUPS[id.split("-")[0]];
    if (!titles.has(id) || !group) errors.push(`${entry.id}: there is no Observer page called ${id}`);
    else (relationships[group] ||= []).push({ id, title: titles.get(id) });
  }
  place(shard.entries, { ...entry, relationships, related: links });
  place(catalog.entries, Object.fromEntries(CARD.map((key) => [key, { ...entry, articleUrl, topicUrl }[key]])));
}
// Other pages link to events by name, so a renamed event is renamed there too.
for (const entry of shard.entries) for (const link of Object.values(entry.relationships || {}).flat()) if (written.has(link.id)) link.title = titles.get(link.id);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const stale = [];
for (const [path, content] of [[SHARD, shard], [CATALOG, catalog]]) {
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (text(path) === next) continue;
  if (CHECK) stale.push(path); else writeFileSync(resolve(ROOT, path), next);
}
if (stale.length) {
  console.error(`Stale: ${stale.join(", ")}. Run: node scripts/build-observer-events.mjs`);
  process.exit(1);
}
console.log(`Observer events: ${written.size} ${CHECK ? "checked" : "written"}.`);
