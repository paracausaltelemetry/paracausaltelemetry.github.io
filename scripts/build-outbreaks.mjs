import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EXHIBITS } from "../outbreaks/exhibits.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Outbreaks (/outbreaks/): the malware museum. The stories come from
 * outbreaks/content/exhibits.json and the drawings from outbreaks/exhibits.js.
 * Writes outbreaks/index.html (every story in the page, so it reads without
 * JavaScript) and outbreaks/index.json, the Ctrl+K entries. Run
 * `node scripts/build-outbreaks.mjs`; CI runs it with --check and fails if the
 * committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "ob10"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const { exhibits } = JSON.parse(readFileSync(resolve(ROOT, "outbreaks/content/exhibits.json"), "utf8"));

/* ---------- checks ---------- */
const observer = new Set(JSON.parse(readFileSync(resolve(ROOT, "observer/data/catalog.json"), "utf8")).entries.map((e) => e.id));
const drawn = Object.keys(EXHIBITS);
if (exhibits.map((e) => e.id).join() !== drawn.join()) throw new Error("outbreaks: exhibits.json and exhibits.js must list the same exhibits in the same order");
for (const [i, e] of exhibits.entries()) {
  for (const key of ["name", "year", "kind", "summary", "screen", "story", "spread", "stopped", "links", "sources"]) if (!e[key]) throw new Error(`outbreaks: ${e.id} has no ${key}`);
  if (i && e.year < exhibits[i - 1].year) throw new Error(`outbreaks: ${e.id} is out of order`);
  if (!e.sources.length || e.sources.some(([, url]) => !url.startsWith("https://"))) throw new Error(`outbreaks: ${e.id} needs https sources`);
  for (const [, href] of e.links) {
    const entry = /^\/observer\/\?id=(.+)$/.exec(href)?.[1];
    if (entry ? !observer.has(entry) : href.startsWith("/watchfloor/") ? !/\?cve=CVE-\d{4}-\d{4,}$/.test(href) : !existsSync(resolve(ROOT, `.${href}`, "index.html"))) throw new Error(`outbreaks: ${e.id} links to ${href}, which is not on the site`);
  }
}

// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;
const url = `${SITE}/outbreaks/`;
const description = "A malware museum. Set off twelve famous infections, from Cascade to NotPetya, watch what they did and stop each one the way it was really stopped.";
const jsonLd = {
  "@context": "https://schema.org", "@type": "CollectionPage", name: "Outbreaks", description, url, isAccessibleForFree: true, image: SHARE_IMAGE,
  mainEntity: { "@type": "ItemList", numberOfItems: exhibits.length, itemListElement: exhibits.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: `${e.name} (${e.year})`, url: `${url}#${e.id}` })) }
};

const nextLink = (i) => {
  const next = exhibits[(i + 1) % exhibits.length];
  return `<a class="ob-next" href="#${next.id}" data-go="${next.id}"><span>${i + 1 < exhibits.length ? "Next" : "Back to the start"}</span> ${esc(next.name)}, ${next.year}</a>`;
};
const article = (e, i) => `<article class="ob-exhibit" id="${e.id}" data-screen="${esc(e.screen)}" aria-labelledby="${e.id}-name">
              <p class="ob-when">${esc(e.kind)}, ${e.year}</p>
              <h2 id="${e.id}-name">${esc(e.name)}</h2>
              <p class="ob-summary">${esc(e.summary)}</p>
              ${e.story.map((p) => `<p>${esc(p)}</p>`).join("\n              ")}
              <h3>How it spread</h3>
              <p>${esc(e.spread)}</p>
              <h3>What stopped it</h3>
              <p>${esc(e.stopped)}</p>
              ${e.links.length ? `<ul class="ob-links" aria-label="On this site">${e.links.map(([label, href]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("")}</ul>` : ""}
              <details class="ob-sources"><summary>Sources</summary><ul>${e.sources.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
              ${nextLink(i)}
            </article>`.replace(/\n\s*\n/g, "\n");

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Outbreaks: a malware museum | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Outbreaks: a malware museum" />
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
    <link rel="stylesheet" href="/outbreaks/outbreaks.css?v=${V}" />
    <noscript><style>.ob-view{display:none!important}.ob-room{display:block!important}.ob-main .ob-exhibit{display:block!important;margin-bottom:3rem}</style></noscript>
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#outbreaks">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Outbreaks", current: "" })}
      <main class="ob-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Outbreaks</span></nav>
        <section class="page-hero ob-hero">
          <div class="page-hero-card">
            <canvas class="hero-dither" aria-hidden="true"></canvas>
            <div class="page-hero-copy">
              <p class="eyebrow">Malware museum</p>
              <h1>Outbreaks<span class="signal-stop">.</span></h1>
              <p>Twelve famous infections, redrawn. Set each one off, then stop it the way it was really stopped.</p>
            </div>
          </div>
        </section>
        <section class="ob" id="outbreaks" aria-label="Exhibits">
          <nav class="ob-line" aria-label="Exhibits by year">
            <ol>${exhibits.map((e) => `<li><a href="#${e.id}" data-go="${e.id}" data-exhibit-link="${e.id}"><span class="ob-year">${e.year}</span> <span class="ob-name">${esc(e.name)}</span> <span class="ob-mark"></span></a></li>`).join("")}</ol>
          </nav>
          <div class="ob-room">
            <div class="ob-view">
              <p class="ob-said" id="ob-said" role="status"></p>
              <div class="ob-buttons" id="ob-buttons" role="group" aria-label="This exhibit"></div>
              <div class="ob-bezel"><canvas id="ob-screen" width="1280" height="1000" role="img" aria-label="${esc(exhibits[0].screen)}"></canvas></div>
            </div>
            <div class="ob-labels">
            ${exhibits.map(article).join("\n            ")}
            </div>
          </div>
          <noscript><p>The exhibits need JavaScript to run. The stories do not.</p></noscript>
        </section>
        <section class="ob-about" aria-labelledby="ob-about-title">
          <h2 id="ob-about-title">Nothing here is malware</h2>
          <p>Every screen is a new drawing of what people saw. None of it holds any of the original code, and it cannot touch your files or your network. The wording on the screens is ours. Which ones you have stopped is saved in this browser: <span id="ob-count">0 of ${exhibits.length} stopped</span>.</p>
          <p>To see the real thing, with the harmful parts taken out, visit the <a href="https://archive.org/details/malwaremuseum" target="_blank" rel="noopener noreferrer">Malware Museum</a> at the Internet Archive.</p>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/outbreaks/outbreaks-page.js?v=${V}"></script>
  </body>
</html>
`;

const entries = [
  { label: "Outbreaks", type: "Malware museum", detail: `${exhibits.length} famous infections, redrawn. Set each one off, then stop it`, href: "/outbreaks/", terms: ["outbreaks", "malware museum", "museum", "virus", "worm", "ransomware", "history", "infections", "retro"] },
  ...exhibits.map((e) => ({ label: `${e.name} (${e.year})`, type: "Outbreak", detail: e.summary, href: `/outbreaks/#${e.id}`, terms: [e.id, e.name.toLowerCase(), e.kind.toLowerCase(), "outbreak", "malware", String(e.year)] }))
];

let stale = false;
for (const [file, content] of [["outbreaks/index.html", page], ["outbreaks/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-outbreaks.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Outbreaks: ${exhibits.length} exhibits${CHECK ? ", up to date" : ""}`);
