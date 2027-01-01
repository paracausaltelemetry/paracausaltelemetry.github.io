import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";
import { checkTimeline, renderDossier } from "./lib/actor-dossier.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOT = resolve(ROOT, "threat-actors", "content");
const OUTPUT_ROOT = resolve(ROOT, "threat-actors");
const SCHEMA_FILE = resolve(OUTPUT_ROOT, "schema-v1.json");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const errors = [];
const outputs = new Map();

const SCHEMA = JSON.parse(readFileSync(SCHEMA_FILE, "utf8"));
const SCHEMA_VERSION = SCHEMA.properties.schemaVersion.const;
const CONFIDENCE = new Set(SCHEMA.$defs.confidence.enum);
const RELATIONSHIPS = new Set(SCHEMA.$defs.relationship.enum);
const ATTACK_DOMAINS = new Set(SCHEMA.$defs.attackDomain.enum);
const INDICATOR_TYPES = new Set(SCHEMA.$defs.indicatorType.enum);
const INDICATOR_STATUS = new Set(SCHEMA.$defs.indicatorStatus.enum);
const REQUIRED_ARRAYS = [
  "observedSince", "designations", "assessment", "campaigns", "capabilities", "malware",
  "indicators", "defensivePriorities", "sources"
];

// The homepage lists every actor under the country it works for.
const HOME_GROUPS = [
  { state: "Russia", flag: "ru" },
  { state: "China", flag: "cn" },
  { state: "Iran", flag: "ir" },
  { state: "North Korea", flag: "kp" },
  { state: "Criminal", title: "Criminals" }
];

const esc = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const jsonForHtml = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));

const writeOutput = (file, content) => {
  const normalized = content.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n");
  outputs.set(resolve(file), normalized);
  if (CHECK) {
    const current = existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n") : null;
    if (current !== normalized) errors.push(`${relative(ROOT, file)}: generated output is stale`);
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, normalized, "utf8");
};

const readActors = () => readdirSync(SOURCE_ROOT, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
  .map((entry) => {
    const file = resolve(SOURCE_ROOT, entry.name);
    try {
      return { ...JSON.parse(readFileSync(file, "utf8")), sourceFile: relative(ROOT, file).replaceAll("\\", "/") };
    } catch (error) {
      errors.push(`${relative(ROOT, file)}: invalid JSON (${error.message})`);
      return null;
    }
  })
  .filter(Boolean);

const validateSourceReferences = (value, sourceIds, actor, path = actor.slug) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateSourceReferences(item, sourceIds, actor, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "sourceIds") {
      if (!Array.isArray(child) || !child.length) errors.push(`${actor.sourceFile}: ${path}.sourceIds must be a non-empty array`);
      for (const sourceId of child || []) if (!sourceIds.has(sourceId)) errors.push(`${actor.sourceFile}: ${path} references unknown source ${sourceId}`);
      continue;
    }
    validateSourceReferences(child, sourceIds, actor, `${path}.${key}`);
  }
};

const validateClaimCollection = (actor, name) => {
  for (const [index, item] of (actor[name] || []).entries()) {
    if (!item || typeof item !== "object") errors.push(`${actor.sourceFile}: ${name}[${index}] must be an object`);
    else if (!Array.isArray(item.sourceIds) || !item.sourceIds.length) errors.push(`${actor.sourceFile}: ${name}[${index}] needs sourceIds`);
  }
};

const validateActor = (actor) => {
  for (const key of ["id", "slug", "name", "summary", "distribution", "status", "actorType", "primaryFocus", "knownFor", "lastReviewed", "overallConfidence", "stateAffiliation", "targets", "ttps", "indicatorNotice"]) {
    if (actor[key] === undefined || actor[key] === "") errors.push(`${actor.sourceFile}: missing ${key}`);
  }
  for (const key of REQUIRED_ARRAYS) if (!Array.isArray(actor[key])) errors.push(`${actor.sourceFile}: ${key} must be an array`);
  if (actor.schemaVersion !== SCHEMA_VERSION) errors.push(`${actor.sourceFile}: schemaVersion must be ${SCHEMA_VERSION}`);
  if (!/^actor-[a-z0-9-]+$/.test(actor.id || "")) errors.push(`${actor.sourceFile}: invalid actor id`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(actor.slug || "")) errors.push(`${actor.sourceFile}: invalid slug`);
  if ((actor.knownFor || "").length > 36) errors.push(`${actor.sourceFile}: knownFor is one short line on the homepage, 36 characters at most`);
  if (!HOME_GROUPS.some((group) => group.state === actor.stateAffiliation?.state)) errors.push(`${actor.sourceFile}: no homepage group for ${actor.stateAffiliation?.state}`);
  if (!isDate(actor.lastReviewed)) errors.push(`${actor.sourceFile}: invalid lastReviewed date`);
  if (!CONFIDENCE.has(actor.overallConfidence)) errors.push(`${actor.sourceFile}: unsupported overall confidence`);
  if (!CONFIDENCE.has(actor.stateAffiliation?.confidence)) errors.push(`${actor.sourceFile}: unsupported affiliation confidence`);
  if (!Array.isArray(actor.sources) || actor.sources.length < 2) errors.push(`${actor.sourceFile}: at least two sources are required`);

  const sourceIds = new Set();
  for (const source of actor.sources || []) {
    if (!source.id || sourceIds.has(source.id)) errors.push(`${actor.sourceFile}: duplicate or missing source id ${source.id || "missing"}`);
    sourceIds.add(source.id);
    try {
      const url = new URL(source.url);
      if (url.protocol !== "https:") throw new Error();
    } catch {
      errors.push(`${actor.sourceFile}: source ${source.id || "missing"} must use a valid HTTPS URL`);
    }
    if (!isDate(source.published)) errors.push(`${actor.sourceFile}: source ${source.id || "missing"} has invalid published date`);
    if (source.updated && !isDate(source.updated)) errors.push(`${actor.sourceFile}: source ${source.id || "missing"} has invalid updated date`);
  }

  for (const designation of actor.designations || []) {
    if (!RELATIONSHIPS.has(designation.relationship)) errors.push(`${actor.sourceFile}: unsupported designation relationship ${designation.relationship}`);
    if (!CONFIDENCE.has(designation.confidence)) errors.push(`${actor.sourceFile}: unsupported designation confidence`);
  }
  for (const collection of ["assessment", "campaigns", "capabilities", "malware"]) {
    for (const item of actor[collection] || []) if (item.confidence && !CONFIDENCE.has(item.confidence)) errors.push(`${actor.sourceFile}: ${collection} has unsupported confidence`);
  }

  const campaignIds = new Set();
  for (const campaign of actor.campaigns || []) {
    if (!campaign.id || campaignIds.has(campaign.id)) errors.push(`${actor.sourceFile}: duplicate or missing campaign id ${campaign.id || "missing"}`);
    campaignIds.add(campaign.id);
  }

  if (!actor.ttps?.enterprise) errors.push(`${actor.sourceFile}: enterprise TTPs are required`);
  for (const [domain, techniques] of Object.entries(actor.ttps || {})) {
    if (!ATTACK_DOMAINS.has(domain)) errors.push(`${actor.sourceFile}: unsupported ATT&CK domain ${domain}`);
    if (!Array.isArray(techniques) || !techniques.length) errors.push(`${actor.sourceFile}: ${domain} TTPs must be a non-empty array`);
    const ids = new Set();
    for (const technique of techniques || []) {
      if (!/^T\d{4}(?:\.\d{3})?$/.test(technique.id || "")) errors.push(`${actor.sourceFile}: invalid ${domain} ATT&CK id ${technique.id || "missing"}`);
      if (ids.has(technique.id)) errors.push(`${actor.sourceFile}: duplicate ${domain} ATT&CK id ${technique.id}`);
      ids.add(technique.id);
      if (!CONFIDENCE.has(technique.confidence)) errors.push(`${actor.sourceFile}: ${technique.id || "technique"} has unsupported confidence`);
      if (!Array.isArray(technique.sourceIds) || !technique.sourceIds.length) errors.push(`${actor.sourceFile}: ${technique.id || "technique"} needs sourceIds`);
    }
  }

  for (const indicator of actor.indicators || []) {
    if (!INDICATOR_TYPES.has(indicator.type)) errors.push(`${actor.sourceFile}: unsupported indicator type ${indicator.type}`);
    if (!INDICATOR_STATUS.has(indicator.status)) errors.push(`${actor.sourceFile}: unsupported indicator status ${indicator.status}`);
    if (!isDate(indicator.reported)) errors.push(`${actor.sourceFile}: indicator ${indicator.value || "missing"} has invalid reported date`);
    if (indicator.type === "sha256" && !/^[a-f0-9]{64}$/i.test(indicator.value || "")) errors.push(`${actor.sourceFile}: invalid SHA-256 ${indicator.value || "missing"}`);
    if (indicator.type === "ipv4") {
      const parts = String(indicator.value || "").split(".").map(Number);
      if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) errors.push(`${actor.sourceFile}: invalid IPv4 ${indicator.value || "missing"}`);
    }
  }

  for (const collection of ["observedSince", "designations", "assessment", "campaigns", "capabilities", "malware", "indicators", "defensivePriorities"]) validateClaimCollection(actor, collection);
  for (const collection of ["regions", "sectors", "technologies"]) validateClaimCollection(actor.targets || {}, collection);
  for (const techniques of Object.values(actor.ttps || {})) techniques.forEach((technique, index) => {
    if (!Array.isArray(technique.sourceIds) || !technique.sourceIds.length) errors.push(`${actor.sourceFile}: TTP[${index}] needs sourceIds`);
  });
  validateSourceReferences(actor, sourceIds, actor);
  for (const problem of checkTimeline(actor)) errors.push(`${actor.sourceFile}: ${problem}`);
};

const sourceMapFor = (actor) => new Map(actor.sources.map((source) => [source.id, source]));
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;
const csp = "default-src 'self'; script-src 'self' 'sha256-E78K00z4s7Xzzc3wFOrVriwQJVuws7A0CUbiVkRYqBQ='; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' https: data:; connect-src 'self'; object-src 'none'; base-uri 'self';";

const documentHead = ({ title, description, path, type = "website", jsonLd }) => `
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${SITE}${esc(path)}" />
    <meta property="og:type" content="${esc(type)}" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${SITE}${esc(path)}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />

    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="/threat-actors/dossier.css?v=dossier14" />
    <script type="application/ld+json">${jsonForHtml(jsonLd)}</script>`;

const actorSummary = (actor) => ({
  id: actor.id,
  slug: actor.slug,
  name: actor.name,
  summary: actor.summary,
  status: actor.status,
  actorType: actor.actorType,
  state: actor.stateAffiliation.state,
  sectors: actor.targets.sectors.map((item) => item.name),
  designations: actor.designations.map(({ provider, name, externalId, relationship }) => ({ provider, name, externalId, relationship })),
  lastReviewed: actor.lastReviewed,
  url: `/threat-actors/${actor.slug}/`
});

const actorPage = (actor) => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: `${actor.name} threat actor profile`,
        description: actor.summary,
        url: `${SITE}/threat-actors/${actor.slug}/`,
        dateModified: actor.lastReviewed,
        author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE },
        about: [actor.name, actor.actorType, actor.primaryFocus, ...actor.designations.map((item) => item.name)]
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Threat actors", item: `${SITE}/#threat-actors` },
          { "@type": "ListItem", position: 3, name: actor.name, item: `${SITE}/threat-actors/${actor.slug}/` }
        ]
      }
    ]
  };
  return `<!DOCTYPE html>
<html lang="en">
  <head>${documentHead({ title: `${actor.name} Threat Actor Profile | Paracausal Telemetry`, description: actor.summary, path: `/threat-actors/${actor.slug}/`, type: "article", jsonLd })}
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#actor-profile">Skip to actor profile</a>
    <div class="page-shell">
      ${renderHeader({ label: "Threat Actors" })}
      <main id="actor-profile" class="actor-profile-main">
        <nav class="actor-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/#threat-actors">Threat actors</a><span>/</span><span aria-current="page">${esc(actor.name)}</span></nav>
        <article class="actor-dossier">
          ${renderDossier(actor)}
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/threat-actors/threat-actors-page.js?v=dossier14"></script>
  </body>
</html>\n`;
};

const navigatorLayer = (actor, domain, techniques) => ({
  name: `${actor.name}: ${domain === "ics" ? "ICS" : "Enterprise"} ATT&CK`,
  versions: { attack: "20", navigator: "5.1.0", layer: "4.5" },
  domain: domain === "ics" ? "ics-attack" : "enterprise-attack",
  description: `Review-dated ${domain} ATT&CK layer for ${actor.name}. Technique comments retain their source and activity scope; overlapping designations are not asserted to be exact aliases. Last reviewed ${actor.lastReviewed}.`,
  filters: { platforms: [] },
  sorting: 0,
  layout: { layout: "side", aggregateFunction: "average", showID: true, showName: true, showAggregateScores: false, countUnscored: false },
  hideDisabled: false,
  techniques: techniques.map((technique) => ({
    techniqueID: technique.id,
    color: technique.confidence === "high" ? "#09bac9" : "#dcbb50",
    comment: `${technique.behaviour} Scope: ${technique.scope}. Sources: ${technique.sourceIds.map((id) => sourceMapFor(actor).get(id)?.publisher).filter(Boolean).join(", ")}.`,
    enabled: true,
    metadata: [
      { name: "Scope", value: technique.scope },
      { name: "Confidence", value: technique.confidence },
      { name: "Last reviewed", value: actor.lastReviewed }
    ]
  })),
  gradient: { colors: ["#fafaf8", "#09bac9"], minValue: 0, maxValue: 100 },
  legendItems: [
    { label: "High-confidence public mapping", color: "#09bac9" },
    { label: "Medium-confidence public mapping", color: "#dcbb50" }
  ],
  metadata: [
    { name: "Primary cluster", value: actor.name },
    { name: "Designation model", value: "Source-scoped relationships; see technique comments" },
    { name: "Distribution", value: actor.distribution }
  ],
  links: actor.sources.map((source) => ({ label: source.publisher, url: source.url })),
  showTacticRowBackground: false,
  tacticRowBackground: "#dddddd",
  selectTechniquesAcrossTactics: true,
  selectSubtechniquesWithParent: false
});

const actors = readActors();
const actorIds = new Set();
const slugs = new Set();
for (const actor of actors) {
  validateActor(actor);
  if (actorIds.has(actor.id)) errors.push(`${actor.sourceFile}: duplicate actor id ${actor.id}`);
  if (slugs.has(actor.slug)) errors.push(`${actor.sourceFile}: duplicate actor slug ${actor.slug}`);
  actorIds.add(actor.id);
  slugs.add(actor.slug);
}
actors.sort((left, right) => left.name.localeCompare(right.name));
if (!actors.length) errors.push("Threat actors: at least one actor is required");

const publicActors = actors.map((actor) => ({
  ...actor,
  sourceFile: undefined,
  url: `/threat-actors/${actor.slug}/`,
  artifacts: {
    json: `/threat-actors/data/${actor.slug}.json`,
    enterpriseNavigator: `/threat-actors/data/${actor.slug}-enterprise-navigator.json`,
    ...(actor.ttps.ics && { icsNavigator: `/threat-actors/data/${actor.slug}-ics-navigator.json` })
  }
}));
const latestReview = actors.map((actor) => actor.lastReviewed).sort().at(-1) || "";
const indexDocument = {
  schemaVersion: SCHEMA_VERSION,
  generatedAt: latestReview,
  actors: actors.map(actorSummary),
  entries: actors.map((actor) => ({
    label: actor.name,
    detail: actor.summary,
    href: `/threat-actors/${actor.slug}/`,
    type: "Threat Actor",
    terms: [actor.actorType, actor.stateAffiliation.state, ...actor.targets.sectors.map((item) => item.name), ...actor.designations.flatMap((item) => [item.provider, item.name, item.externalId]).filter(Boolean)]
  }))
};

/* The homepage section, between the markers in index.html. */
const homepage = () => {
  const current = readFileSync(resolve(ROOT, "index.html"), "utf8").replace(/\r\n/g, "\n");
  const marker = /(<!-- threat-actors:start -->)[\s\S]*?(\n *<!-- threat-actors:end -->)/;
  if (!marker.test(current)) throw new Error("index.html: threat-actors markers not found");
  const icon = (group) => group.flag
    ? `<img src="./space-desk/flags/${group.flag}.webp" alt="" width="20" height="15" loading="lazy" decoding="async" />`
    : '<svg viewBox="0 0 20 15" width="20" height="15" aria-hidden="true"><path d="M4 6.5h12V14H4zM6.5 6.5V4.5a3.5 3.5 0 0 1 7 0v2" /></svg>';
  const row = (actor) => `                <li><a href="/threat-actors/${actor.slug}/"><strong>${esc(actor.name)}</strong><span>${esc(actor.knownFor)}</span></a></li>`;
  const groups = HOME_GROUPS.map((group) => ({ ...group, actors: actors.filter((actor) => actor.stateAffiliation.state === group.state) })).filter((group) => group.actors.length);
  const block = groups.map((group) => `            <section class="actor-group">
              <h3>${icon(group)}${esc(group.title || group.state)}</h3>
              <ul>
${group.actors.map(row).join("\n")}
              </ul>
            </section>`).join("\n");
  return current.replace(marker, (_match, start, end) => `${start}\n          <div class="actor-board" id="actor-list">\n${block}\n          </div>${end}`);
};

writeOutput(resolve(ROOT, "index.html"), homepage());
writeOutput(resolve(OUTPUT_ROOT, "index.json"), `${JSON.stringify(indexDocument, null, 2)}\n`);
for (const [index, actor] of actors.entries()) {
  writeOutput(resolve(OUTPUT_ROOT, actor.slug, "index.html"), actorPage(actor));
  writeOutput(resolve(OUTPUT_ROOT, "data", `${actor.slug}.json`), `${JSON.stringify(publicActors[index], null, 2)}\n`);
  writeOutput(resolve(OUTPUT_ROOT, "data", `${actor.slug}-enterprise-navigator.json`), `${JSON.stringify(navigatorLayer(actor, "enterprise", actor.ttps.enterprise), null, 2)}\n`);
  if (actor.ttps.ics) writeOutput(resolve(OUTPUT_ROOT, "data", `${actor.slug}-ics-navigator.json`), `${JSON.stringify(navigatorLayer(actor, "ics", actor.ttps.ics), null, 2)}\n`);
}

if (errors.length) {
  for (const error of errors) console.error(`  FAIL ${error}`);
  console.error(`\nThreat actor build failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`Threat actor build: ${actors.length} actor${actors.length === 1 ? "" : "s"}, ${outputs.size} generated files${CHECK ? " checked" : " written"}.`);
