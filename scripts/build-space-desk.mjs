import { FLAG_SIZE, flagUrl, ownerOf } from "../space-desk/owners.js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Space desk (/space-desk/): every working satellite, live. The stories come
 * from space-desk/content/stories.json and the cities from places.json. Writes
 * space-desk/index.html (every story in the page, so it reads without
 * JavaScript) and space-desk/index.json, the Ctrl+K entries. Run
 * `node scripts/build-space-desk.mjs`; CI runs it with --check.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."); const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com"; const V = "sd13"; // the page's scripts name it too
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const read = (file) => JSON.parse(readFileSync(resolve(ROOT, "space-desk", file), "utf8"));
const { stories } = read("content/stories.json"); const { places } = read("content/places.json");

/* ---------- checks ---------- */
for (const [i, s] of stories.entries()) {
  for (const key of ["year", "name", "hook", "text", "lesson", "view", "links", "sources"]) if (!s[key]) throw new Error(`space desk: ${s.id} has no ${key}`);
  if (!s.sat === !s.set) throw new Error(`space desk: ${s.id} needs one satellite or one set, not both`);
  if (i && s.year < stories[i - 1].year) throw new Error(`space desk: ${s.id} is out of order`);
  if (!s.sources.length || s.sources.some(([, url]) => !url.startsWith("https://"))) throw new Error(`space desk: ${s.id} needs https sources`);
  for (const [, href] of s.links) if (!existsSync(resolve(ROOT, `.${href}`, "index.html"))) throw new Error(`space desk: ${s.id} links to ${href}, which is not on the site`);
}
if (new Set(stories.map((s) => s.id)).size !== stories.length) throw new Error("space desk: two stories share an id");

// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;
const url = `${SITE}/space-desk/`;
const description = "Every working satellite, live on a globe or over your own city, with the security stories of twelve of them: hacked, hijacked, forgotten and spied on.";
const jsonLd = {
  "@context": "https://schema.org", "@type": "CollectionPage", name: "Space desk", description, url, isAccessibleForFree: true, image: SHARE_IMAGE,
  mainEntity: { "@type": "ItemList", numberOfItems: stories.length, itemListElement: stories.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: `${s.name}: ${s.hook}`, url: `${url}#${s.id}` })) }
};
const FAMILIES = [["starlink", "Starlink"], ["net", "Other networks"], ["nav", "Navigation"], ["watch", "Watching the Earth"], ["ring", "The high ring"], ["rest", "Everything else"]];

const row = (s) => `<li><a href="#${s.id}"><span class="sd-year">${s.year}</span><span class="sd-hook"><b>${esc(s.name)}</b> ${esc(s.hook)}</span></a></li>`;
const owned = (s) => { const { name, flags } = ownerOf(s.name, s.owner); return `<p class="sd-owner"><span class="sd-label">Owner</span> <span class="sd-flags">${flags.map((flag) => `<img src="${flagUrl(flag)}" alt="" width="${FLAG_SIZE[0]}" height="${FLAG_SIZE[1]}" loading="lazy" decoding="async" />`).join("")}</span>${esc(name)}</p>`; };
const article = (s, i) => {
  const next = stories[(i + 1) % stories.length];
  return `<article class="sd-story" id="${s.id}" data-year="${s.year}" ${s.sat ? `data-sat="${s.sat}"` : `data-set="${s.set}"`} data-view="${s.view}" aria-labelledby="${s.id}-name">
                <h2 id="${s.id}-name" tabindex="-1">${esc(s.hook)}</h2>
                <p class="sd-which">${esc(s.name)}, ${s.year}</p>
                ${s.owner ? owned(s) : ""}
                <p class="sd-now" hidden></p>
                ${s.text.map((p) => `<p>${esc(p)}</p>`).join("\n                ")}
                <p class="sd-lesson">${esc(s.lesson)}</p>
                ${s.links.length ? `<ul class="sd-links" aria-label="On this site">${s.links.map(([label, href]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("")}</ul>` : ""}
                <details class="sd-sources"><summary>Sources</summary><ul>${s.sources.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
                <a class="sd-next" href="#${next.id}"><span>${i + 1 < stories.length ? "Next" : "Back to the first"}</span> ${esc(next.name)}</a>
              </article>`.replace(/\n\s*\n/g, "\n");
};

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Space desk: every satellite, live | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Space desk: every satellite, live" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />
    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="/space-desk/space-desk.css?v=${V}" />
    <noscript><style>.sd-view,.sd-tools,.sd-list{display:none!important}.sd-desk{display:block!important;height:auto!important;border:0!important}.sd-story[data-view]{display:block!important;margin-bottom:3rem}</style></noscript>
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#desk">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Space desk", current: "" })}
      <main class="sd-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Space desk</span></nav>
        <div class="sd-desk" id="desk">
          <header class="sd-intro">
            <h1>Space desk<span class="signal-stop">.</span></h1>
            <p>Every working satellite, where it is now. Twelve of them have a security story.</p>
          </header>
          <section class="sd-view" aria-label="The view">
            <div class="sd-tabs" role="group" aria-label="Choose a view">
              <button type="button" data-view="low" aria-pressed="true">Low orbits</button>
              <button type="button" data-view="ring" aria-pressed="false">The high ring</button>
              <button type="button" data-view="sky" aria-pressed="false">Your sky</button>
            </div>
            <div class="sd-stage"><canvas id="sd-canvas" tabindex="0" role="img" aria-label="The Earth, with every working satellite as a dot around it. The arrow keys turn it."></canvas><p class="sd-wait" id="sd-wait" role="status">Finding the satellites</p></div>
            <div class="sd-foot">
              <p class="sd-caption" id="sd-caption"></p>
              <div class="sd-time"><time id="sd-clock"></time><div class="sd-rates" role="group" aria-label="Speed of time"><button type="button" data-rate="1" aria-pressed="true">Live</button><button type="button" data-rate="60" aria-pressed="false" aria-label="A minute every second">60&times;</button><button type="button" data-rate="600" aria-pressed="false" aria-label="Ten minutes every second">600&times;</button></div></div>
            </div>
          </section>
          <section class="sd-tools" aria-label="Pick out satellites">
            <div class="sd-families" role="group" aria-label="Pick out a group">${FAMILIES.map(([key, name]) => `<button type="button" data-family="${key}" aria-pressed="false"><span>${name}</span> <span class="sd-count"></span></button>`).join("")}</div>
            <form class="sd-find" id="sd-find" role="search"><label for="sd-q">Find a satellite</label><div class="sd-row"><input id="sd-q" type="search" autocomplete="off" spellcheck="false" placeholder="ISS, Hubble" /><button type="submit">Show</button></div><ul id="sd-found" aria-label="Satellites found"></ul></form>
            <div class="sd-place"><label for="sd-place">Your sky is over</label><select id="sd-place">${places.map(([name, lat, lon, zones]) => `<option value="${lat},${lon}"${zones ? ` data-zones="${zones}"` : ""}${name === "London" ? " selected" : ""}>${esc(name)}</option>`).join("")}</select><p id="sd-guess"></p></div>
          </section>
          <section class="sd-side" aria-label="Stories">
            <div class="sd-list" id="sd-list">
              <h2>Twelve with a past</h2>
              <ol>${stories.map(row).join("")}</ol>
            </div>
            <a class="sd-back" id="sd-back" href="#desk" hidden>All twelve stories</a>
            <article class="sd-story sd-one" id="sd-one" aria-labelledby="sd-one-name" hidden>
              <h2 id="sd-one-name" tabindex="-1">A satellite</h2>
              <p class="sd-which" id="sd-one-kind"></p>
              <p class="sd-owner" id="sd-one-owner"></p>
              <dl id="sd-one-facts"></dl>
              <p id="sd-one-story"></p>
            </article>
            ${stories.map(article).join("\n              ")}
          </section>
        </div>
        <section class="sd-about" aria-labelledby="sd-about-title">
          <h2 id="sd-about-title">How close is this to the truth?</h2>
          <p>The orbits come from <a href="https://celestrak.org/" target="_blank" rel="noopener noreferrer">CelesTrak</a>, twice a day, and your browser works out the rest. Owners come from its catalogue. A company has the flag of the country it is run from. A low satellite is usually within about 15 km of its dot. Groups are sorted by name and height, so a few will be in the wrong one. Spy satellites with secret orbits are missing. Times are by your own clock. <span id="sd-age"></span></p>
          <p>Your city is guessed from your clock setting, kept in this browser and sent nowhere. The land comes from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a>, and the flags from <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a>. For satellite links on real networks, see the <a href="/field-guides/satcom/">SatComs field guide</a>.</p>
          <noscript><p>The globe needs JavaScript to run. The stories do not.</p></noscript>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/space-desk/space-desk-page.js?v=${V}"></script>
  </body>
</html>
`;

const entries = [
  { label: "Your sky, live", type: "Live satellites", detail: "The satellites above your city right now", href: "/space-desk/#sky", terms: ["satellites overhead", "above me", "sky", "space desk"] },
  ...stories.map((s) => ({ label: s.name, type: "Satellite story", detail: `${s.hook} (${s.year})`, href: `/space-desk/#${s.id}`, terms: [s.id, s.name.toLowerCase(), "satellite", "space desk", String(s.year), ...s.hook.toLowerCase().split(/[^a-z0-9$]+/).filter((w) => w.length > 3)] }))
];

let stale = false;
for (const [file, content] of [["space-desk/index.html", page], ["space-desk/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file); const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-space-desk.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Space desk: ${stories.length} stories, ${places.length} cities${CHECK ? ", up to date" : ""}`);
