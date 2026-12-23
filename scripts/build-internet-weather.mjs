import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Internet weather (/internet-weather/): outages, attacks, route hijacks and
 * port scans on one map. Writes internet-weather/index.html, ports.json (the
 * port names from content/ports.json, and whether Observer has an entry) and
 * index.json, the Ctrl+K entries. Run `node scripts/build-internet-weather.mjs`;
 * CI runs it with --check.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."); const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com"; const V = "iw1"; // the page's scripts name it too
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/* ---------- the port names ---------- */
const { ports } = JSON.parse(readFileSync(resolve(ROOT, "internet-weather/content/ports.json"), "utf8"));
const known = new Set(JSON.parse(readFileSync(resolve(ROOT, "observer/data/catalog.json"), "utf8")).entries.filter((e) => e.kind === "port").flatMap((e) => e.identifiers.ports));
for (const [port, [name, after]] of Object.entries(ports)) if (!(port > 0 && port < 65_536) || name.length > 11 || !after || /[.\u2014]$/.test(after)) throw new Error(`internet weather: port ${port} needs a short name and what people want from it`);
const named = Object.fromEntries(Object.entries(ports).map(([port, [name, after]]) => [port, [name, `${after.startsWith("=") ? after.slice(1) : `Looking for ${after}`}.`, ...(known.has(port) ? [1] : [])]]));

// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;
const url = `${SITE}/internet-weather/`; const title = "Internet weather: outages, attacks and scans, live";
const description = "A live weather map of the internet: which countries are offline and why, where web attacks come from and land, suspected route hijacks, and the ports being scanned.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebPage", name: "Internet weather", description, url, isAccessibleForFree: true, image: SHARE_IMAGE };
const TABS = [["today", "Today"], ["outages", "Outages"], ["attacks", "Attacks"], ["routes", "Routes"], ["scans", "Scans"]];
const out = (label, href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${title}" />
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
    <link rel="stylesheet" href="/internet-weather/internet-weather.css?v=${V}" />
    <noscript><style>.iw-tabs,.iw-stage,.iw-foot,.iw-side{display:none!important}.iw-desk{display:block!important;height:auto!important}</style></noscript>
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#desk">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Internet weather", current: "" })}
      <main class="iw-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Internet weather</span></nav>
        <div class="iw-desk" id="desk">
          <header class="iw-intro">
            <h1>Internet weather<span class="signal-stop">.</span></h1>
            <p>What is offline, what is under attack and what is being scanned today.</p>
            <noscript><p>The map needs JavaScript to run.</p></noscript>
          </header>
          <nav class="iw-tabs" aria-label="Choose a map">${TABS.map(([key, name], k) => `<a href="/internet-weather/#${key}"${k ? "" : ' aria-current="true"'}>${name}</a>`).join("")}</nav>
          <div class="iw-stage"><canvas id="iw-canvas" role="img" aria-label="A map of the world."></canvas><div class="iw-tip" id="iw-tip" aria-hidden="true" hidden></div><button class="iw-world" id="iw-world" type="button" hidden>Whole world</button><p class="iw-wait" id="iw-wait" role="status">Drawing the map</p></div>
          <div class="iw-foot"><p id="iw-caption"></p><p id="iw-age"></p></div>
          <section class="iw-side" aria-label="In words">
            <div class="iw-panel" data-panel="today">
              <h2 tabindex="-1">The forecast</h2>
              <p class="iw-when" id="iw-when"></p>
              <dl class="iw-forecast" id="iw-forecast"></dl>
              <button class="iw-read" id="iw-read" type="button" hidden>Read it out</button>
              <div class="iw-place"><label for="iw-here">Where you are</label><select id="iw-here"><option value="">Choose a country</option></select><p id="iw-guess"></p></div>
            </div>
            <div class="iw-panel" data-panel="outages" hidden>
              <h2 tabindex="-1">Offline now</h2>
              <ul class="iw-list" id="iw-on"></ul>
              <h3>Over, in the last 30 days</h3>
              <ul class="iw-list" id="iw-over"></ul>
            </div>
            <div class="iw-panel" data-panel="attacks" hidden>
              <h2 tabindex="-1">Web attacks</h2>
              <p>Blocked by Cloudflare in the last day, as a share of them all.</p>
              <div class="iw-sides" role="group" aria-label="Which side of the attacks"><button type="button" data-side="to" aria-pressed="true">Landing on</button><button type="button" data-side="from" aria-pressed="false">Coming from</button></div>
              <ul class="iw-list" id="iw-top"></ul>
            </div>
            <div class="iw-panel" data-panel="routes" hidden>
              <h2 tabindex="-1">Suspected hijacks</h2>
              <p>Networks tell each other which addresses they hold. Sometimes one claims addresses that belong to another, and their traffic goes astray. Many are mistakes, not attacks.</p>
              <ul class="iw-list" id="iw-events"></ul>
            </div>
            <div class="iw-panel" data-panel="scans" hidden>
              <h2 tabindex="-1">What is being knocked on</h2>
              <p id="iw-level"></p>
              <ul class="iw-list" id="iw-ports"></ul>
            </div>
            <div class="iw-panel" data-panel="country" hidden>
              <a class="iw-back" id="iw-back" href="/internet-weather/#today">Back to today</a>
              <h2 id="iw-name" tabindex="-1">A country</h2>
              <div class="iw-country" id="iw-country"></div>
            </div>
          </section>
        </div>
        <section class="iw-about" aria-labelledby="iw-about-title">
          <h2 id="iw-about-title">Where does this come from?</h2>
          <p>Outages, attacks and hijacks come from ${out("Cloudflare Radar", "https://radar.cloudflare.com/")} every hour (${out("CC BY-NC 4.0", "https://creativecommons.org/licenses/by-nc/4.0/")}). Attacks are the ones Cloudflare blocked, which is much of the web but not all of it. An attack comes from where its machines are, which says nothing about who runs them, and lands where the website&#39;s owner is billed. An outage counts as still on until Cloudflare gives it an end. Only the hijacks it is most sure of are shown.</p>
          <p>Scans come from the ${out("SANS Internet Storm Center", "https://isc.sans.edu/")} once a day (${out("CC BY-NC-SA 4.0", "https://creativecommons.org/licenses/by-nc-sa/4.0/")}). A normal day is the middle one of the two weeks before, as a share of every address seen. Ports that only a few sensors saw are left out. Both sources are shortened and rounded here.</p>
          <p>Your country is guessed from your clock setting, kept in this browser and sent nowhere. The borders come from ${out("Natural Earth", "https://www.naturalearthdata.com/")}, with Crimea and Western Sahara drawn as the United Nations has them. For flaws under attack, see <a href="/watchfloor/">Watchfloor</a>.</p>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/internet-weather/weather-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, hash, terms) => ({ label, type: "Internet weather", detail, href: `/internet-weather/#${hash}`, terms: ["internet weather", ...terms] });
const entries = [
  entry("Internet outages", "Which countries and networks are offline now, and why", "outages", ["outage", "offline", "shutdown", "internet down", "cable cut"]),
  entry("Web attacks by country", "Where the last day's web attacks came from and landed", "attacks", ["ddos", "attack map", "live attack map", "threat map"]),
  entry("Route hijacks", "Suspected BGP hijacks of the last week", "routes", ["bgp", "bgp hijack", "hijack", "routing"]),
  entry("Ports being scanned", "The ports most knocked on, against a normal day", "scans", ["port scans", "scanning", "dshield", "internet storm center", "honeypot"])
];

let stale = false;
for (const [file, content] of [["index.html", page], ["ports.json", `${JSON.stringify(named)}\n`], ["index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, "internet-weather", file); const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE internet-weather/${file}: run node scripts/build-internet-weather.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote internet-weather/${file}`); }
}
if (stale) process.exit(1);
console.log(`Internet weather: ${Object.keys(named).length} ports named${CHECK ? ", up to date" : ""}`);
