import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Observer's port pages, from observer/content/ports.md. Writes the whole of
 * observer/data/shards/ports.json, the port entries in observer/data/catalog.json,
 * and the names of ports wherever another entry links to one.
 *
 * Run `node scripts/build-ports.mjs` after changing ports.md, then
 * build-observer-index, build-internet-weather and build-watchfloor. CI runs it
 * with --check.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SOURCE = "observer/content/ports.md";
const SHARDS = "observer/data/shards";
const text = (path) => readFileSync(resolve(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(text(path));
const errors = [];

const DOMAINS = { network: "network", ot: "network", web: "application-security", windows: "endpoint", linux: "endpoint", identity: "identity", cloud: "cloud", containers: "cloud-native", physical: "operations" };
const FIELDS = ["on", "proto", "also", "attack", "links", "more", "source"];
const { techniques } = json("data/attack.json");
const library = new Map(readdirSync(resolve(ROOT, SHARDS)).filter((file) => file !== "ports.json").flatMap((file) => json(`${SHARDS}/${file}`).entries).map((entry) => [entry.id, entry]));

const list = (value = "") => value.split(",").map((part) => part.trim()).filter(Boolean);
const unique = (items) => [...new Set(items)];

// "Command and Scripting Interpreter: PowerShell", as MITRE writes it.
const technique = (port, id) => {
  const own = techniques[id];
  if (!own) { errors.push(`${port}: ${id} is not a current ATT&CK number`); return null; }
  const parent = id.includes(".") ? `${techniques[id.split(".")[0]][0]}: ` : "";
  return { id, name: parent + own[0], url: `https://attack.mitre.org/techniques/${id.replace(".", "/")}/` };
};

const linked = (port, prefix, slugs) => slugs.flatMap((slug) => {
  const entry = library.get(`${prefix}-${slug}`);
  if (!entry) errors.push(`${port}: there is no Observer page called ${prefix}-${slug}`);
  return entry ? [{ id: entry.id, title: entry.title }] : [];
});

// The command that names the program behind a port, for each kind of computer it is found on.
const whereToLook = (port, protocols, platforms, service) => {
  const [low, high] = port.split("-");
  const items = [];
  const named = protocols.map((protocol) => protocol.toUpperCase());
  if (platforms.includes("windows")) {
    const command = named.map((protocol) => {
      const ask = protocol === "TCP" ? "Get-NetTCPConnection" : "Get-NetUDPEndpoint";
      return high ? `${ask} | Where-Object { $_.LocalPort -ge ${low} -and $_.LocalPort -le ${high} }` : `${ask} -LocalPort ${port}`;
    })[0];
    items.push({ label: "The program on Windows", value: command, platform: "Windows", kind: "socket", note: "Run Get-Process -Id with the number under OwningProcess to see the program." });
  }
  if (platforms.some((platform) => ["linux", "containers", "cloud"].includes(platform))) {
    const flags = `-${named.includes("TCP") ? "t" : ""}${named.includes("UDP") ? "u" : ""}lnp`;
    const filter = high ? `sport >= :${low} and sport <= :${high}` : `sport = :${port}`;
    items.push({ label: "The program on Linux", value: `sudo ss ${flags} '${filter}'`, platform: "Linux", kind: "socket", note: "The last column names the program and its process number." });
  }
  const traffic = `${named.join(" and ")} ${high ? `${low} to ${high}` : port}`;
  items.push({
    label: "On the network", value: `Firewall and flow records for ${traffic}`, platform: "Network", kind: "traffic",
    note: platforms.includes("ot") && !platforms.includes("linux")
      ? "Watch the traffic instead of scanning the device. A scan can upset an old controller."
      : "They show who connected, which way, how often and how much was sent."
  });
  // The page of the service that owns this port already says where its settings and logs live.
  if (service?.identifiers.ports?.includes(port)) items.push(...(service.locationGuide?.items || []).filter((item) => ["path", "registry", "store"].includes(item.kind)).slice(0, 2));
  return items;
};

const document = text(SOURCE);
const reviewed = /^reviewed: (\d{4}-\d{2}-\d{2})$/m.exec(document)?.[1];
if (!reviewed) errors.push(`${SOURCE}: needs a "reviewed:" date`);

const entries = document.split(/^(?=## )/m).slice(1).map((block) => {
  const [head, ...rest] = block.trim().split("\n");
  const [, port, name] = /^## (\d+(?:-\d+)?) (.+)$/.exec(head) || [];
  if (!port) { errors.push(`"${head}" should be a number and a name`); return null; }
  const [metaText, ...parts] = rest.join("\n").split(/\n{2,}/);
  const meta = { source: [] };
  for (const line of metaText.split("\n")) {
    const [, key, value] = /^(\w+): (.+)$/.exec(line) || [];
    if (!FIELDS.includes(key)) { errors.push(`${port}: cannot read "${line}"`); continue; }
    if (key === "source") meta.source.push(value); else meta[key] = value;
  }
  const [what, why, checks = "", normal] = parts.map((part) => part.trim());
  const triage = checks.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2));
  if (parts.length !== 4 || triage.length !== 3) errors.push(`${port}: needs what it is, why it matters, three checks and what is normal`);
  const platforms = list(meta.on);
  for (const platform of platforms) if (!DOMAINS[platform]) errors.push(`${port}: unknown platform ${platform}`);
  const protocols = list(meta.proto || "tcp");
  if (protocols.some((protocol) => !["tcp", "udp"].includes(protocol))) errors.push(`${port}: proto is tcp or udp`);
  const sources = meta.source.map((line) => {
    const [label, url] = line.split(" | ");
    if (!label || !/^https:\/\/\S+$/.test(url || "")) errors.push(`${port}: a source is "label | https address"`);
    return { label, url };
  });
  if (!sources.length) errors.push(`${port}: needs a source`);
  const [low, high] = port.split("-").map(Number);
  // A short range can be found by any number in it.
  const inside = high && high - low < 10 ? Array.from({ length: high - low + 1 }, (_, index) => String(low + index)) : [];
  const also = list(meta.also);
  const services = linked(port, "service", list(meta.links));
  const attacks = linked(port, "attack", list(meta.more));
  const where = whereToLook(port, protocols, platforms, library.get(services[0]?.id));
  return {
    id: `port-${port}`, kind: "port", section: "ports", platforms, domains: unique(platforms.map((platform) => DOMAINS[platform])),
    title: `Port ${port}: ${name}`, aliases: unique([port, name, ...also, ...inside]),
    keywords: unique([`port ${port}`, name.toLowerCase(), ...also.map((word) => word.toLowerCase()), ...protocols.map((protocol) => `${protocol} ${port}`)]),
    categories: ["ports", "port-reference"], summary: what, commonImplementations: [],
    significance: why, triage, caveats: normal,
    identifiers: { ports: unique([port, ...inside]), attackIds: [], filenames: [], paths: [where.find((item) => item.kind === "traffic").value], implementations: [] },
    locationGuide: { summary: where.length > 1 ? "Find the program that is listening first, then its settings and its log." : "This usually lives in a device, so start with the traffic.", items: where },
    relationships: { services, attacks, artefacts: [], ports: [] },
    related: [...services, ...attacks].map((entry) => entry.id),
    attack: list(meta.attack).map((id) => technique(port, id)).filter(Boolean),
    sources, lastReviewed: reviewed, shard: "ports"
  };
}).filter(Boolean);

const order = entries.map((entry) => Number(entry.title.match(/\d+/)[0]));
if (order.some((port, index) => index && port <= order[index - 1])) errors.push(`${SOURCE}: keep the ports in number order, each one once`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const CARD = ["id", "kind", "section", "platforms", "domains", "title", "aliases", "keywords", "categories", "summary", "commonImplementations", "identifiers", "shard"];
const outputs = new Map([[`${SHARDS}/ports.json`, { ...json(`${SHARDS}/ports.json`), entries }]]);
const catalog = json("observer/data/catalog.json");
const first = catalog.entries.findIndex((entry) => entry.kind === "port");
const others = catalog.entries.filter((entry) => entry.kind !== "port");
others.splice(first, 0, ...entries.map((entry) => Object.fromEntries(CARD.map((key) => [key, entry[key]]))));
outputs.set("observer/data/catalog.json", { ...catalog, entries: others });

// Other pages link to ports by name, so a renamed port is renamed there too.
const titles = new Map(entries.map((entry) => [entry.id, entry.title]));
for (const file of readdirSync(resolve(ROOT, SHARDS)).filter((name) => name !== "ports.json")) {
  const shard = json(`${SHARDS}/${file}`);
  for (const entry of shard.entries) for (const links of Object.values(entry.relationships || {})) for (const link of links) if (titles.has(link.id)) link.title = titles.get(link.id);
  outputs.set(`${SHARDS}/${file}`, shard);
}

const stale = [];
for (const [path, content] of outputs) {
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (text(path) === next) continue;
  if (CHECK) stale.push(path); else writeFileSync(resolve(ROOT, path), next);
}
if (stale.length) {
  console.error(`Stale: ${stale.join(", ")}. Run: node scripts/build-ports.mjs`);
  process.exit(1);
}
console.log(`Observer ports: ${entries.length} ${CHECK ? "checked" : "written"}.`);
