import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const json = (path) => JSON.parse(read(path));
let passed = 0;
const failures = [];

const test = (name, fn) => {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push(`${name}: ${error.message}`);
  }
};

const source = json("threat-actors/content/bauxite.json");
const schema = json("threat-actors/schema-v1.json");
const actor = json("threat-actors/data/bauxite.json");
const index = json("threat-actors/index.json");
const enterprise = json("threat-actors/data/bauxite-enterprise-navigator.json");
const ics = json("threat-actors/data/bauxite-ics-navigator.json");
const homeHtml = read("index.html");
const actorHtml = read("threat-actors/bauxite/index.html");
const expectedSlugs = [
  "akira", "apt28", "apt29", "apt41", "apt42", "bauxite", "cyberav3ngers",
  "flax-typhoon", "graphite", "kamacite", "kimsuky", "lazarus", "muddywater", "mustang-panda",
  "qilin", "salt-typhoon", "sandworm-team", "scattered-spider", "the-gentlemen", "turla", "volt-typhoon"
];
const actors = expectedSlugs.map((slug) => json(`threat-actors/data/${slug}.json`));

test("directory publishes every reviewed actor profile", () => {
  assert.equal(schema.properties.schemaVersion.const, source.schemaVersion);
  assert.deepEqual(schema.$defs.relationship.enum, ["canonical", "overlap", "associated"]);
  assert.equal(index.schemaVersion, 1);
  assert.deepEqual(index.actors.map((entry) => entry.slug).sort(), expectedSlugs);
  assert.equal(index.entries[0].type, "Threat Actor");
  assert.equal(index.entries.length, expectedSlugs.length);
});

test("public actor export preserves the authored schema and artifact links", () => {
  assert.equal(actor.schemaVersion, source.schemaVersion);
  assert.equal(actor.name, "BAUXITE");
  assert.equal(actor.sourceFile, undefined);
  assert.equal(actor.url, "/threat-actors/bauxite/");
  assert.equal(actor.artifacts.icsNavigator, "/threat-actors/data/bauxite-ics-navigator.json");
});

test("designation relationships do not flatten overlap into aliases", () => {
  assert.deepEqual(actor.designations.map((entry) => entry.relationship), ["canonical", "overlap", "overlap"]);
  assert.equal(actor.designations.find((entry) => entry.externalId === "G1027")?.name, "CyberAv3ngers");
  assert(actorHtml.includes('Overlaps with <strong><a href="/threat-actors/cyberav3ngers/">CyberAv3ngers</a></strong>'));
  assert(!actorHtml.includes("Also called"));
  for (const profile of actors) {
    assert.deepEqual(profile.designations.filter((entry) => entry.relationship === "canonical").map((entry) => entry.name), [profile.name]);
    for (const { page } of profile.designations) if (page) assert(expectedSlugs.includes(page.split("/")[2]) && page !== profile.url, `${profile.slug}: ${page}`);
  }
});

test("every actor says since when, and who says so", () => {
  const since = { "akira": "2023", "bauxite": "2017", "sandworm-team": "2009", "the-gentlemen": "2025", "turla": "2004", "volt-typhoon": "2021" };
  for (const profile of actors) {
    assert.match(profile.observedSince[0].value, /^20\d\d$/, profile.slug);
    if (since[profile.slug]) assert.equal(profile.observedSince[0].value, since[profile.slug], profile.slug);
    assert(profile.campaigns[0].when.from.slice(0, 4) >= profile.observedSince[0].value, `${profile.slug}: an event from before they were first seen`);
  }
  for (const profile of actors) assert(profile.observedSince.every((entry) => entry.qualification && entry.sourceIds.length));
});

test("every claim source resolves to its actor source register", () => {
  for (const profile of actors) {
    const sourceIds = new Set(profile.sources.map((entry) => entry.id));
    const walk = (value) => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (key === "sourceIds") {
          assert(child.length > 0);
          child.forEach((id) => assert(sourceIds.has(id), `${profile.slug}: unknown source ${id}`));
        } else walk(child);
      }
    };
    walk(profile);
  }
});

test("Navigator layers stay domain-correct and match the profile", () => {
  assert.equal(enterprise.domain, "enterprise-attack");
  assert.equal(ics.domain, "ics-attack");
  assert.deepEqual(enterprise.techniques.map((entry) => entry.techniqueID).sort(), actor.ttps.enterprise.map((entry) => entry.id).sort());
  assert.deepEqual(ics.techniques.map((entry) => entry.techniqueID).sort(), actor.ttps.ics.map((entry) => entry.id).sort());
  assert(enterprise.description.includes("not asserted to be exact aliases"));
  assert(ics.techniques.some((entry) => entry.techniqueID === "T1694.001"));
  for (const profile of actors) {
    for (const [domain, expectedDomain] of [["enterprise", "enterprise-attack"], ["ics", "ics-attack"]]) {
      if (!profile.ttps[domain]) continue;
      const layer = json(`threat-actors/data/${profile.slug}-${domain}-navigator.json`);
      assert.equal(layer.domain, expectedDomain);
      assert.deepEqual(layer.techniques.map((entry) => entry.techniqueID).sort(), profile.ttps[domain].map((entry) => entry.id).sort());
      assert(layer.description.includes("not asserted to be exact aliases"));
    }
  }
});

test("historical indicators are typed, dated, and defanged in HTML", () => {
  assert.equal(actor.indicators.length, 6);
  assert(actor.indicators.every((entry) => entry.status === "historical" && /^2024-12-\d{2}$/.test(entry.reported)));
  assert.equal(actor.indicators.find((entry) => entry.type === "sha256")?.value.length, 64);
  assert(actorHtml.includes("159[.]100[.]6[.]69"));
  assert(actorHtml.includes("uuokhhfsdlk[.]tylarion867mino[.]com"));
  assert(!actorHtml.includes(">159.100.6.69<"));
});

// There is no hub page: the homepage section is the only route into the dossiers.
test("the homepage lists every dossier once, under who they work for", () => {
  const section = homeHtml.slice(homeHtml.indexOf('id="actor-list"'), homeHtml.indexOf("<!-- threat-actors:end -->"));
  assert.deepEqual([...section.matchAll(/href="\/threat-actors\/([^/]+)\/"/g)].map((match) => match[1]).sort(), expectedSlugs);
  assert.deepEqual([...section.matchAll(/<h3>.*?<\/(?:svg|h3)>/g)].length, 5);
  for (const profile of actors) {
    assert(section.includes(`<strong>${profile.name}</strong><span>${profile.knownFor.replaceAll("'", "&#39;")}</span>`), profile.slug);
    assert(profile.knownFor.length <= 36 && !/[.!]$/.test(profile.knownFor), `${profile.slug}: ${profile.knownFor}`);
    const group = section.split('<section class="actor-group">').find((text) => text.includes(`/threat-actors/${profile.slug}/`));
    assert(group.includes(profile.stateAffiliation.state), `${profile.slug}: in the wrong group`);
  }
});

// A reader who meets a name that has its own page here can go straight to it.
test("a name that has its own page links to it", () => {
  const own = new Map(actors.flatMap((profile) => profile.designations.filter((entry) => entry.relationship !== "overlap").map((entry) => [entry.name.toLowerCase(), profile.url])));
  for (const profile of actors) for (const entry of profile.designations.filter((item) => item.relationship === "overlap")) {
    const page = own.get(entry.name.toLowerCase());
    if (page) assert.equal(entry.page, page, `${profile.slug}: ${entry.name}`);
  }
});

test("actor pages expose the complete dossier and structured metadata", () => {
  for (const profile of actors) {
    const html = read(`threat-actors/${profile.slug}/index.html`);
    for (const id of ["campaigns", "ttps", "techniques-enterprise", "tools", "defend", "indicators", "assessment", "names", "sources"]) assert(html.includes(`id="${id}"`), `${profile.slug}: ${id}`);
    assert.equal(html.includes('id="techniques-ics"'), Boolean(profile.ttps.ics), `${profile.slug}: industrial techniques`);
    assert.equal(Boolean(profile.artifacts.icsNavigator), Boolean(profile.ttps.ics), `${profile.slug}: industrial layer`);
    assert(html.includes(`https://paracausaltelemetry.com/threat-actors/${profile.slug}/`));
    assert(html.includes('"@type":"TechArticle"'));
    assert(html.includes(`>${profile.name}</h1>`));
    assert(html.includes(`/threat-actors/data/${profile.slug}.json`));
  }
});

// Every event is drawn as the same four places, and links between the parts of the page have to land.
test("a dossier shows every event, and every link inside it lands", () => {
  for (const profile of actors) {
    const html = read(`threat-actors/${profile.slug}/index.html`);
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
    assert.equal(ids.size, [...html.matchAll(/ id="([^"]+)"/g)].length, `${profile.slug}: an id is used twice`);
    for (const [, target] of html.matchAll(/ href="#([^"]+)"/g)) assert(ids.has(target), `${profile.slug}: nothing on the page is called ${target}`);
    assert.equal(html.match(/class="event"/g).length, profile.campaigns.length);
    assert.equal(html.match(/<li class="stop is-/g).length, profile.campaigns.length * 4);
    assert.equal(html.match(/class="technique"/g).length, profile.ttps.enterprise.length + (profile.ttps.ics?.length || 0));
    for (const item of [...profile.defensivePriorities, ...profile.capabilities, ...profile.malware]) assert(html.includes(`>${item.name.replaceAll("'", "&#39;")}</h3>`), `${profile.slug}: ${item.name} is not on the page`);
    profile.campaigns.forEach((event, i) => assert(!i || event.when.from >= profile.campaigns[i - 1].when.from, `${event.id} is out of order`));
  }
});

// The third place is the control network, or the servers and data for a group that has nothing to do with industry.
test("a page has one kind of third place, and the drawing says which", () => {
  for (const profile of actors) {
    const kinds = new Set(profile.campaigns.map(({ route }) => ["control", "data"].filter((key) => route[key]).join()));
    assert.equal(kinds.size, 1, `${profile.slug}: ${[...kinds]}`);
    const [kind] = kinds;
    assert(["control", "data"].includes(kind), `${profile.slug}: ${kind}`);
    if (kind === "data") assert(!profile.ttps.ics, `${profile.slug}: industrial techniques, but no control network`);
    const html = read(`threat-actors/${profile.slug}/index.html`);
    assert.equal(html.includes("Servers and data"), kind === "data", profile.slug);
    assert.equal(html.includes("Control network"), kind === "control", profile.slug);
  }
});

// If nobody has said how they got in, the page says that and draws a question mark.
test("a way in that nobody knows is never drawn as if it were known", () => {
  for (const profile of actors) for (const event of profile.campaigns) {
    assert.equal(event.route.in.state === "unknown", event.route.in.scene === "unknown", `${profile.slug}: ${event.id}`);
    if (event.route.in.state === "unknown") assert.match(event.route.in.text, /^Not (known|said|confirmed)/, event.id);
  }
});

// Two pages can hold the same event, so they must tell it the same way.
test("an event on two pages is told the same way on both", () => {
  const told = new Map();
  // The third place is industry on one page and servers on another, so it is only compared like with like.
  for (const profile of actors) for (const { name, period, when, route: { control, data, ...route }, impact } of profile.campaigns) {
    for (const [key, telling] of [[name, [period, when, route, impact]], [`${name}, control`, control], [`${name}, data`, data]]) {
      if (!telling) continue;
      if (told.has(key)) assert.deepEqual(telling, told.get(key), key);
      told.set(key, telling);
    }
  }
});

test("the text keeps to the house style", () => {
  for (const profile of actors) {
    const { sources, ...text } = profile;
    assert(!/[\u2013\u2014]/.test(JSON.stringify(text)), `${profile.slug}: a dash`);
  }
});

test("Observer pages a dossier points to exist", () => {
  const pages = new Set(json("observer/data/catalog.json").entries.map((entry) => entry.id));
  for (const profile of actors) for (const item of profile.defensivePriorities) for (const link of item.links || []) assert(pages.has(link.href.replace("/observer/?id=", "")), `${profile.slug}: ${link.href}`);
});

test("every technique is a current ATT&CK number", () => {
  const attack = json("data/attack.json").techniques;
  for (const profile of actors) for (const item of Object.values(profile.ttps).flat()) assert(attack[item.id], `${profile.slug}: ${item.id}`);
  assert.equal(enterprise.versions.attack, "20");
});

test("site integration includes global search and sitemap routes", () => {
  assert(read("js/command-palette.js").includes('"/threat-actors/index.json"'));
  const sitemap = read("sitemap.xml");
  // The hub is gone, so only the per-actor dossier routes are published.
  assert(!sitemap.includes("<loc>https://paracausaltelemetry.com/threat-actors/</loc>"));
  // Its old address must not be served as index.json: it sends people home and tells search engines to drop it.
  const old = read("threat-actors/index.html");
  assert(old.includes('content="noindex,follow"') && old.includes("url=https://paracausaltelemetry.com/#threat-actors"));
  expectedSlugs.forEach((slug) => assert(!read(`threat-actors/${slug}/index.html`).includes('"https://paracausaltelemetry.com/threat-actors/"')));
  expectedSlugs.forEach((slug) => assert(sitemap.includes(`https://paracausaltelemetry.com/threat-actors/${slug}/`)));
});

if (failures.length) {
  failures.forEach((failure) => console.error(`FAIL ${failure}`));
  console.error(`\nThreat actor tests: ${passed} passed, ${failures.length} failed`);
  process.exit(1);
}

console.log(`\nThreat actor tests: ${passed} passed, 0 failed`);
