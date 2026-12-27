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
const expectedSlugs = ["bauxite", "cyberav3ngers", "graphite", "kamacite", "sandworm-team"];
const actors = expectedSlugs.map((slug) => json(`threat-actors/data/${slug}.json`));

test("directory publishes the five reviewed actor profiles", () => {
  assert.equal(schema.properties.schemaVersion.const, source.schemaVersion);
  assert.deepEqual(schema.$defs.relationship.enum, ["canonical", "overlap", "associated"]);
  assert.equal(index.schemaVersion, 1);
  assert.deepEqual(index.actors.map((entry) => entry.slug).sort(), expectedSlugs);
  assert.equal(index.entries[0].type, "Threat Actor");
  assert.equal(index.entries.length, 5);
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
  assert.deepEqual(actors.map((profile) => profile.observedSince.map((entry) => entry.value).join()), ["2017", "2020", "2022", "2014", "2009"]);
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

// There is no hub page: the homepage section is the only route into the
// dossiers, and it renders its cards from threat-actors/index.json.
test("homepage section is the entry point into the dossiers", () => {
  assert(homeHtml.includes('id="threat-actors"'));
  assert(homeHtml.includes('id="actor-list"'));
  assert(!homeHtml.toLowerCase().includes("coming soon"));
  const home = read("js/threat-actors-home.js");
  assert(home.includes('"/threat-actors/index.json"'));
  assert(home.includes('getElementById("actor-list")'));
  assert.equal(index.actors.filter((entry) => entry.url && entry.name && entry.summary).length, 5);
});

test("actor pages expose the complete dossier and structured metadata", () => {
  for (const profile of actors) {
    const html = read(`threat-actors/${profile.slug}/index.html`);
    for (const id of ["campaigns", "ttps", "techniques-enterprise", "techniques-ics", "tools", "defend", "indicators", "assessment", "names", "sources"]) assert(html.includes(`id="${id}"`), `${profile.slug}: ${id}`);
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
    assert.equal(html.match(/class="technique"/g).length, profile.ttps.enterprise.length + profile.ttps.ics.length);
    for (const item of [...profile.defensivePriorities, ...profile.capabilities, ...profile.malware]) assert(html.includes(`>${item.name.replaceAll("'", "&#39;")}</h3>`), `${profile.slug}: ${item.name} is not on the page`);
    profile.campaigns.forEach((event, i) => assert(!i || event.when.from >= profile.campaigns[i - 1].when.from, `${event.id} is out of order`));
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
  for (const profile of actors) for (const { name, period, when, route, impact } of profile.campaigns) {
    const telling = JSON.stringify([period, when, route, impact]);
    if (told.has(name)) assert.equal(telling, told.get(name), name);
    told.set(name, telling);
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
