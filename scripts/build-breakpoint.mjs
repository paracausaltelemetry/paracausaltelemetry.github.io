import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderMarkdown } from "../js/markdown.js?v=276fa973-th";
import { carryEvidence, changedLines, parseTrack, solveLevel } from "./lib/breakpoint-levels.mjs";
import { runExamples } from "./lib/breakpoint-examples.mjs";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";
import { LEVELS as BINGO_LEVELS } from "../breakpoint/bingo/bingo.js";
import { heatmapParts, launcherData, outbreakList, renderLauncher } from "./lib/launcher.mjs";

/*
 * Breakpoint: a small code-editor game that teaches Python, Bash and
 * PowerShell through security tasks, plus its field manual. Sources:
 *   breakpoint/content/levels/<track>.md   the levels (format in scripts/lib/breakpoint-levels.mjs)
 *   breakpoint/content/manual.md           the manual ("# Part", "## Title {#anchor}")
 *   breakpoint/content/bingo.json          ports bingo's ports and clues
 * Writes the game page breakpoint/index.html, the manual page
 * breakpoint/manual/index.html, ports bingo (breakpoint/bingo/index.html and
 * ports.json), one breakpoint/levels/<track>.json per track
 * (every level with its expected outputs, worked out here by running each
 * reference solution through the same engine the page uses), the Ctrl+K
 * entries breakpoint/index.json and the homepage cards between the
 * breakpoint: markers in index.html. Run `node scripts/build-breakpoint.mjs`;
 * CI runs it with --check and fails if the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = resolve(ROOT, "breakpoint", "content");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const CSS_V = "bp11";
const JS_V = "bp36";
const DATA_V = "bp11";
const BINGO_V = "bingo22"; // bingo-page.js names it too, for bingo.js and ports.json

const esc = (value = "") => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/* ---------- tracks and acts ---------- */
const TRACKS = [
  // Short puzzles with little or no typing, grouped by language. The kinds are explained in breakpoint-levels.mjs.
  { id: "warmups", name: "Warm-ups", open: true, blurb: "Two-minute puzzles. Work out what a script prints, put its lines in order or fill a gap.", acts: { 1: "Python", 2: "Bash", 3: "PowerShell" } },
  { id: "python", name: "Python", blurb: "From first script to classes, log hunting and a malware lab." },
  { id: "bash", name: "Bash", blurb: "From first command to real tools, persistence hunts and safe scripts." },
  { id: "powershell", name: "PowerShell", blurb: "From the console to classes, event logs, malware and containment." },
  // Mixed languages, so nothing is locked behind a language the player does not know.
  { id: "hunts", name: "Bug hunts", open: true, blurb: "Scripts that look right and are not. Find the bug or the security hole and fix it.", acts: { 1: "Wrong answers", 2: "Open doors", 3: "Cold cases" } },
  // Steps unlock in order inside a case; every case is open. Any of the three languages will do.
  { id: "cases", name: "Investigations", unit: "Case", blurb: "Work an incident step by step, from the first clue to the final report, in any language.", acts: { 1: "The Thursday invoice", 2: "The bookshop", 3: "Patient zero", 4: "The leaver", 5: "The hot server" } }
];
const LANG = { python: { name: "Python", file: "main.py" }, bash: { name: "Bash", file: "main.sh" }, powershell: { name: "PowerShell", file: "main.ps1" } };
const ACTS = { 1: "First shift", 2: "Core skills", 3: "Reading the logs", 4: "Building tools", 5: "Hunting", 6: "Malware lab", 7: "Hardening and response" };

/* ---------- the manual ---------- */
const manualSource = readFileSync(resolve(CONTENT, "manual.md"), "utf8").replace(/\r\n/g, "\n");
const manual = (() => {
  const parts = []; let part = null; let section = null;
  const close = () => { if (section) { section.body = runExamples(section.lines.join("\n").trim(), `manual #${section.id}`); delete section.lines; } section = null; };
  for (const line of manualSource.split("\n")) {
    const p = /^# (.+)$/.exec(line);
    const s = /^## (.+?)\s*\{#([a-z0-9-]+)\}\s*$/.exec(line);
    if (p) { close(); part = { title: p[1].trim(), sections: [] }; parts.push(part); continue; }
    if (s) { close(); if (!part) throw new Error(`manual: section ${s[2]} before any part`); section = { id: s[2], title: s[1], lines: [] }; part.sections.push(section); continue; }
    if (section) section.lines.push(line);
  }
  close();
  const title = parts.shift(); // the first "# " line is the document title; its notes are for authors
  return { title: title.title, parts };
})();
const sectionById = new Map(manual.parts.flatMap((p) => p.sections.map((s) => [s.id, { ...s, part: p.title }])));
{
  const seen = new Set();
  for (const id of sectionById.keys()) { if (seen.has(id)) throw new Error(`manual: duplicate anchor ${id}`); seen.add(id); }
  for (const s of sectionById.values()) for (const [, anchor] of s.body.matchAll(/\]\(#([a-z0-9-]+)\)/g)) if (!sectionById.has(anchor)) throw new Error(`manual: ${s.id} links to missing #${anchor}`);
}

/* ---------- the levels ---------- */
const tracks = TRACKS.map((track) => {
  const levels = parseTrack(readFileSync(resolve(CONTENT, "levels", `${track.id}.md`), "utf8"), track.id);
  for (const level of levels) {
    solveLevel(level); carryEvidence(level, levels);
    for (const anchor of level.read) if (!sectionById.has(anchor)) throw new Error(`${level.id}: read: #${anchor} is not a manual section`);
  }
  return { ...track, levels };
});
const ids = new Set();
for (const t of tracks) for (const l of t.levels) { if (ids.has(l.id)) throw new Error(`duplicate level id ${l.id}`); ids.add(l.id); }
const totalLevels = tracks.reduce((n, t) => n + t.levels.length, 0);

const levelData = (track) => ({
  schemaVersion: 1,
  track: track.id, name: track.name, ...(track.open ? { open: true } : {}), ...(track.unit ? { unit: track.unit } : {}),
  acts: track.acts || ACTS,
  levels: track.levels.map((l) => ({
    id: l.id, title: l.title, act: l.act, difficulty: l.difficulty, concepts: l.concepts,
    read: l.read.map((id) => ({ id, title: sectionById.get(id).title })),
    ...(l.learn ? { learn: l.learn } : {}), brief: l.brief, debrief: l.debrief, hints: l.hints,
    starter: l.starter, ...(l.variants ? { variants: Object.fromEntries(Object.entries(l.variants).map(([id, v]) => [id, { ...v, langName: LANG[id].name, file: LANG[id].file }])), finding: l.finding } : {}),
    solution: l.solution, lang: l.lang, langName: LANG[l.lang].name, file: LANG[l.lang].file, ...(l.kind ? { kind: l.kind } : {}), ...(track.id === "hunts" ? { par: changedLines(l.starter, l.solution) } : {}),
    files: l.files, visibleFiles: l.visibleFiles, tail: l.tail, ...(l.secretTail ? { secretTail: true } : {}), require: l.require, forbid: l.forbid,
    cases: l.cases
  }))
});

/* ---------- ports bingo ---------- */
// Every port on the call sheet must be in Observer, where the game sends
// players to read about the ones they missed.
const bingoPorts = (() => {
  const { ports } = JSON.parse(readFileSync(resolve(CONTENT, "bingo.json"), "utf8"));
  const known = new Set(JSON.parse(readFileSync(resolve(ROOT, "observer/data/catalog.json"), "utf8")).entries.map((e) => e.id));
  for (const p of ports) {
    if (!known.has(`port-${p.port}`)) throw new Error(`bingo: port ${p.port} is not in Observer`);
    if (!["TCP", "UDP"].includes(p.proto) || ![1, 2, 3, 4].includes(p.tier) || !p.name || !p.clue) throw new Error(`bingo: port ${p.port} is incomplete`);
    if (new RegExp(`\\b${p.port}\\b`).test(p.clue)) throw new Error(`bingo: the clue for port ${p.port} gives its number away`);
  }
  for (const key of ["port", "name", "clue"]) if (new Set(ports.map((p) => p[key])).size !== ports.length) throw new Error(`bingo: two ports share a ${key}`);
  return ports;
})();

/* ---------- shared page parts ---------- */
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const head = ({ title, description, url, jsonLd, css = "" }) => `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${esc(title)}" />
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
    <link rel="stylesheet" href="/breakpoint/breakpoint.css?v=${CSS_V}" />${css}
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>`;

const hero = ({ eyebrow, title, copy, actions = "", compact = false }) => `<section class="page-hero bp-hero"${compact ? " data-compact" : ""}>
          <div class="page-hero-card">
            <canvas class="hero-dither" aria-hidden="true"></canvas>
            <div class="page-hero-copy">
              <p class="eyebrow">${eyebrow}</p>
              <h1>${title}<span class="signal-stop">.</span></h1>
              <p>${copy}</p>
              ${actions}
            </div>
          </div>
        </section>`;

/* ---------- the game page ---------- */
const KIND_NAMES = { predict: "Predict", order: "Order", fill: "Fill in" };
const levelButton = (track, level, index) => `<li><a class="bp-level" href="#${esc(level.id)}" data-level="${esc(level.id)}" data-index="${index}"><span class="bp-level-num">${String(track.unit ? track.levels.slice(0, index + 1).filter((l) => l.act === level.act).length : index + 1).padStart(2, "0")}</span><span class="bp-level-title">${esc(level.title)}</span>${track.open ? `<span class="bp-level-lang">${esc(level.kind ? KIND_NAMES[level.kind] : LANG[level.lang].name)}</span>` : ""}${level.difficulty === "boss" ? `<span class="bp-level-boss">Boss</span>` : ""}<span class="bp-level-state" aria-hidden="true"></span></a></li>`;
const trackMap = (track) => {
  const byAct = new Map();
  track.levels.forEach((level, i) => { if (!byAct.has(level.act)) byAct.set(level.act, []); byAct.get(level.act).push([level, i]); });
  return `<section class="bp-map" id="map-${track.id}" data-track="${track.id}"${track.open ? " data-open-track" : ""}${track.unit ? ` data-unit="${track.unit}"` : ""} aria-labelledby="map-${track.id}-title"${track.id === "python" ? "" : " hidden"}>
            <h2 class="bp-visually-hidden" id="map-${track.id}-title">${esc(track.name)} levels</h2>
            ${[...byAct].map(([act, list]) => `<details class="bp-act" data-act="${act}">
              <summary class="bp-act-head"><h3 class="bp-act-title"><span>${track.unit || "Act"} ${act}</span> ${esc((track.acts || ACTS)[act] || "")}</h3><span class="bp-act-count">${list.length}</span></summary>
              <ol class="bp-levels" start="${track.unit ? 1 : list[0][1] + 1}">
                ${list.map(([level, i]) => levelButton(track, level, i)).join("\n                ")}
              </ol>
            </details>`).join("\n            ")}
          </section>`;
};

const gamePage = () => {
  const url = `${SITE}/breakpoint/`;
  const description = `A code-editor game: ${totalLevels} security scripting challenges in Python, Bash and PowerShell, checked in your browser.`;
  const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Breakpoint", applicationCategory: "EducationalApplication", operatingSystem: "Any (runs in the browser)", description, url, isAccessibleForFree: true };
  return `${head({ title: "Breakpoint", description, url, jsonLd })}
  <body class="bp-body">
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#bp-main">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Breakpoint", current: "" })}
      <main id="bp-main" class="bp-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Breakpoint</span></nav>
        ${hero({
          eyebrow: "Coding game",
          title: "Breakpoint",
          copy: `${totalLevels} security scripting challenges in Python, Bash and PowerShell. Everything runs in your browser.`,
          actions: `<p class="bp-hero-actions"><a class="action primary" id="bp-start" href="#bp-game">Start playing</a> <a class="action secondary" href="/breakpoint/manual/">Field manual</a> <a class="action secondary" href="/breakpoint/bingo/">Ports bingo</a></p>`
        })}
        <section class="bp-game" id="bp-game" aria-label="Breakpoint game">
          <div class="bp-tracks" role="group" aria-label="Choose a track">
            ${tracks.map((t) => `<button type="button" class="bp-track" data-track="${t.id}" data-name="${esc(t.name)}" aria-pressed="${t.id === "python"}"><span class="bp-track-name">${esc(t.name)}</span><span class="bp-track-progress" data-progress="${t.id}">${t.levels.length} levels</span></button>`).join("\n            ")}
            <button type="button" class="bp-track" data-track="play" data-name="The playground" aria-pressed="false"><span class="bp-track-name">Playground</span><span class="bp-track-progress">Your own scripts</span></button>
          </div>
          <div class="bp-today" id="bp-today" hidden>
            <p><span class="bp-today-label">Today's level</span> <button type="button" class="bp-link-button" id="bp-today-go"></button> <span id="bp-today-state"></span></p>
            <p class="bp-today-actions"><span id="bp-streak"></span> <button type="button" class="bp-button" id="bp-review" title="Levels you solved with help, or a while ago" hidden></button> <button type="button" class="bp-button" id="bp-surprise">Surprise me</button> <button type="button" class="bp-button" id="bp-progress-open">Your progress</button></p>
          </div>
          <dialog class="bp-dialog" id="bp-progress" aria-labelledby="bp-progress-title">
            <div class="bp-dialog-head"><h2 id="bp-progress-title">Your progress</h2><button type="button" class="bp-button" id="bp-progress-close">Close</button></div>
            <div id="bp-progress-body"></div>
            <h3>Keep it safe</h3>
            <p class="bp-file-note">Progress stays in this browser. Save it to a file to move it to another one.</p>
            <p class="bp-lab-actions"><button type="button" class="bp-button" id="bp-save">Save to a file</button> <button type="button" class="bp-button" id="bp-load">Load a file</button> <span class="bp-file-note" id="bp-backup-status" role="status"></span></p>
            <input type="file" id="bp-load-file" accept=".json,application/json" aria-label="Progress file" hidden />
          </dialog>
          <dialog class="bp-dialog is-narrow" id="bp-options" aria-labelledby="bp-options-title">
            <div class="bp-dialog-head"><h2 id="bp-options-title">Editor options</h2><button type="button" class="bp-button" id="bp-options-close">Close</button></div>
            <fieldset class="bp-option"><legend>Text size</legend>${["Small", "Normal", "Large"].map((name) => `<label><input type="radio" name="bp-size" value="${name.toLowerCase()}"${name === "Normal" ? " checked" : ""} /> ${name}</label>`).join("")}</fieldset>
            <div class="bp-option is-list" role="group" aria-label="As I type">${[["pairs", "Close brackets and quotes as I type"], ["words", "Suggest words as I type"], ["marks", "Mark mistakes as I type"]].map(([id, says]) => `<label><input type="checkbox" id="bp-${id}" checked /> ${says}</label>`).join("")}</div>
            <h3>Keys</h3>
            <dl class="bp-keys">${[["Ctrl+Enter", "Run"], ["Ctrl+Shift+Enter", "Check"], ["Tab, Shift+Tab", "Indent, or take it back"], ["Ctrl+/", "Turn lines into comments, or back"], ["F9", "Add a breakpoint, or remove it"], ["Tab", "Take the suggested word"], ["Ctrl+Space", "Suggest a word now"], ["Esc, then Tab", "Leave the editor"], ["Ctrl+Z", "Undo, even after Reset"]].map(([keys, does]) => `<div><dt><kbd>${keys}</kbd></dt><dd>${does}</dd></div>`).join("")}</dl>
          </dialog>
          <div class="bp-board" id="bp-board">
            <button type="button" class="bp-map-toggle" id="bp-map-toggle" aria-controls="bp-maps" aria-expanded="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M4 12h16M4 18h10" /></svg><span>Levels</span><span class="bp-map-at" id="bp-map-at"></span></button>
            <nav class="bp-maps" id="bp-maps" aria-label="Levels">
              <p class="bp-map-pin"><button type="button" class="bp-link-button" id="bp-map-pin">Keep the list open</button></p>
              <div class="bp-find">
                <label class="bp-visually-hidden" for="bp-find">Find a level by name or concept</label>
                <input type="search" id="bp-find" placeholder="Name or concept" autocomplete="off" />
                <label class="bp-visually-hidden" for="bp-show">Which levels to show</label>
                <select id="bp-show"><option value="all">All levels</option><option value="todo">Not solved yet</option><option value="revisit">Worth another go</option></select>
              </div>
              <p class="bp-map-note" id="bp-find-none" role="status" hidden></p>
              ${tracks.map(trackMap).join("\n              ")}
              <section class="bp-elsewhere" id="bp-elsewhere" aria-labelledby="bp-elsewhere-title" hidden><h2 class="bp-elsewhere-title" id="bp-elsewhere-title">In other tracks</h2><ul class="bp-levels" id="bp-elsewhere-list"></ul><p class="bp-map-note" id="bp-elsewhere-more" hidden></p></section>
              <p class="bp-map-note" id="bp-map-note">Levels unlock in order. <button type="button" class="bp-link-button" id="bp-unlock">Unlock every level</button></p>
            </nav>
            <div class="bp-panel bp-loading" id="bp-loading" role="status"><p>Loading the levels…</p></div>
            <div class="bp-workspace" id="bp-workspace" hidden>
              <section class="bp-panel bp-side" aria-label="Level information">
                <div class="bp-notice" id="bp-notice" role="status" hidden></div>
                <div class="bp-tabs" role="tablist" aria-label="Level information" id="bp-side-tabs"></div>
                <div class="bp-side-body" id="bp-side-body"></div>
              </section>
              <section class="bp-panel bp-edit" id="bp-edit" aria-label="Editor and output">
                <div class="bp-edit-bar">
                  <span class="bp-file" id="bp-file">main.py</span>
                  <span class="bp-langs" id="bp-langs" role="group" aria-label="Language" hidden>${Object.entries(LANG).map(([id, l]) => `<button type="button" class="bp-lang" data-lang="${id}" aria-pressed="false">${l.name}</button>`).join("")}</span>
                  <span class="bp-edit-actions">
                    <button type="button" class="bp-button" id="bp-reset">Reset</button>
                    <button type="button" class="bp-button" id="bp-hint">Hint</button>
                    <button type="button" class="bp-button" id="bp-step" title="Run one line at a time and watch the variables">Step</button>
                    <button type="button" class="bp-button bp-run" id="bp-run" title="Run (Ctrl+Enter)">Run</button>
                    <button type="button" class="bp-button bp-check" id="bp-check" title="Check (Ctrl+Shift+Enter)">Check</button>
                  </span>
                </div>
                <div class="bp-editor" id="bp-editor">
                  <div class="bp-gutter" id="bp-gutter" aria-hidden="true"><span id="bp-lines"></span><span id="bp-breaks"></span><span class="bp-mistake-at" id="bp-mistake-at" hidden></span></div>
                  <div class="bp-code-wrap">
                    <div class="bp-line-mark" id="bp-line-mark" aria-hidden="true" hidden></div>
                    <pre class="bp-highlight" aria-hidden="true"><code id="bp-highlight"></code><span class="bp-line-note" id="bp-line-note" hidden></span><span class="bp-mistake" id="bp-mistake" hidden></span></pre>
                    <textarea class="bp-input" id="bp-input" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Code editor" aria-describedby="bp-editor-help" aria-autocomplete="list" aria-controls="bp-suggest"></textarea>
                    <ul class="bp-suggest" id="bp-suggest" role="listbox" aria-label="Suggestions" hidden></ul>
                  </div>
                </div>
                <div class="bp-puzzle" id="bp-puzzle" hidden></div>
                <div class="bp-editor-foot"><p class="bp-editor-help" id="bp-editor-help">Tab indents. Press Esc, then Tab, to leave the editor. Ctrl+Enter runs, Ctrl+Shift+Enter checks.</p><p class="bp-wrong" id="bp-wrong" role="status"></p><button type="button" class="bp-link-button" id="bp-options-open">Options</button></div>
                <p class="bp-heard" id="bp-suggest-said" role="status"></p>
                <div class="bp-console-head" id="bp-console-head"><span id="bp-console-title">Output</span><span class="bp-status" id="bp-status" role="status" aria-live="polite"></span></div>
                <div class="bp-console" id="bp-console" tabindex="0" aria-label="Output"><p class="bp-console-empty">Press Run to see what your script prints.</p></div>
              </section>
            </div>
          </div>
          <noscript><p class="bp-noscript">Breakpoint runs your code in the browser, so it needs JavaScript. The <a href="/breakpoint/manual/">field manual</a> works without it.</p></noscript>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/breakpoint/breakpoint-page.js?v=${JS_V}" data-data-version="${DATA_V}"></script>
  </body>
</html>
`;
};

/* ---------- the manual page ---------- */
// Sections are not landmarks (several share a title, such as "Basics"); each
// table's scroll region is named after its section so the names stay unique.
const manualSection = (s) => {
  let tables = 0;
  const count = (s.body.match(/^\|.*\|\s*$\n^\|[\s:|-]+\|\s*$/gm) || []).length;
  const html = renderMarkdown(s.body, { headingOffset: 1 }).replace(/aria-label="Table"/g, () => {
    tables += 1;
    return `aria-label="Table: ${esc(`${s.part} ${s.title}`)}${count > 1 ? ` ${tables}` : ""}"`;
  });
  return `<section class="bp-manual-section" id="${esc(s.id)}">
              <h3><a class="bp-anchor" href="#${esc(s.id)}">${esc(s.title)}</a></h3>
              ${html}
            </section>`;
};
const manualPage = () => {
  const url = `${SITE}/breakpoint/manual/`;
  const description = "Python, Bash and PowerShell references, Linux and Windows background, and common vulnerabilities with secure alternatives.";
  const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: "Breakpoint field manual", description, url, isPartOf: { "@type": "WebApplication", name: "Breakpoint", url: `${SITE}/breakpoint/` } };
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${head({ title: "Breakpoint field manual", description, url, jsonLd })}
  <body class="bp-body">
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#bp-manual">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Breakpoint", current: "" })}
      <main id="bp-manual" class="bp-main bp-manual-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/breakpoint/">Breakpoint</a><span>/</span><span aria-current="page">Field manual</span></nav>
        ${hero({
          eyebrow: "Breakpoint",
          title: "Field manual",
          copy: "Python, Bash and PowerShell references, Linux and Windows background, and common vulnerabilities with secure alternatives.",
          actions: `<p class="bp-hero-actions"><a class="action primary" href="/breakpoint/">Play Breakpoint</a></p>`
        })}
        <div class="bp-manual-layout">
          <nav class="bp-manual-toc" aria-label="Manual contents">
            <p class="bp-manual-toc-title">Contents</p>
            <ol>
              ${manual.parts.map((p) => `<li><a href="#part-${slug(p.title)}">${esc(p.title)}</a>
                <ol>${p.sections.map((s) => `<li><a href="#${esc(s.id)}">${esc(s.title)}</a></li>`).join("")}</ol>
              </li>`).join("\n              ")}
            </ol>
          </nav>
          <article class="bp-manual-body markdown-body">
            ${manual.parts.map((p) => `<section class="bp-manual-part" id="part-${slug(p.title)}" aria-labelledby="part-${slug(p.title)}-title">
            <h2 id="part-${slug(p.title)}-title">${esc(p.title)}</h2>
            ${p.sections.map((section) => manualSection({ ...section, part: p.title })).join("\n            ")}
          </section>`).join("\n          ")}
          </article>
        </div>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/breakpoint/manual-page.js?v=${JS_V}"></script>
  </body>
</html>
`;
};

/* ---------- ports bingo's page ---------- */
const bingoPage = () => {
  const url = `${SITE}/breakpoint/bingo/`;
  const description = `Bingo for network ports: ${bingoPorts.length} ports, four levels and a new card every day. Hear the port, mark the service.`;
  const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Ports bingo", applicationCategory: "EducationalApplication", operatingSystem: "Any (runs in the browser)", description, url, isAccessibleForFree: true, isPartOf: { "@type": "WebApplication", name: "Breakpoint", url: `${SITE}/breakpoint/` } };
  return `${head({ title: "Ports bingo", description, url, jsonLd, css: `\n    <link rel="stylesheet" href="/breakpoint/bingo/bingo.css?v=${BINGO_V}" />` })}
  <body class="bp-body">
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#bingo-game">Skip to the content</a>
    <div class="page-shell">
      ${renderHeader({ label: "Breakpoint", current: "" })}
      <main id="bingo" class="bp-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/breakpoint/">Breakpoint</a><span>/</span><span aria-current="page">Ports bingo</span></nav>
        ${hero({
          eyebrow: "Breakpoint",
          title: "Ports bingo",
          copy: "Hear the port, mark the service.",
          compact: true,
          actions: `<p class="bp-hero-actions"><a class="action secondary" href="/breakpoint/">Breakpoint</a> <a class="action secondary" href="/observer/?q=port">Look up a port</a></p>`
        })}
        <section class="bp-game" id="bingo-game" aria-label="Ports bingo">
          <div class="bp-tracks bingo-levels" role="group" aria-label="Choose a level">
            ${Object.entries(BINGO_LEVELS).map(([id, l]) => `<button type="button" class="bp-track" data-level="${id}" aria-pressed="${id === "easy"}"><span class="bp-track-name">${esc(l.name)}</span><span class="bp-track-progress" data-best>${l.size} by ${l.size}</span></button>`).join("\n            ")}
          </div>
          <div class="bingo-table">
            <div class="bingo-caller" id="bingo-caller"><p>Shuffling the ports</p></div>
            <div class="bingo-card" id="bingo-card" role="group" aria-label="Your card" style="--size:3"></div>
          </div>
          <p class="bp-visually-hidden" id="bingo-said" role="status"></p>
          <noscript><p class="bp-noscript">Ports bingo needs JavaScript. The <a href="/observer/">Observer</a> lists every port it uses.</p></noscript>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/breakpoint/bingo/bingo-page.js?v=${BINGO_V}"></script>
  </body>
</html>
`;
};

/* ---------- Ctrl+K palette entries ---------- */
const paletteEntries = () => {
  const entries = [
    { label: "Breakpoint", type: "Game", detail: `A coding game: ${totalLevels} security scripting challenges in Python, Bash and PowerShell`, href: "/breakpoint/", terms: ["breakpoint", "game", "coding", "challenges", "python", "bash", "powershell", "learn", "scripting", "ctf", "bug hunt", "debugging", "code review", "investigation", "incident response", "dfir"] },
    { label: "Breakpoint playground", type: "Game", detail: "Run your own Python, Bash or PowerShell script in the browser, with your own files", href: "/breakpoint/#play", terms: ["breakpoint", "playground", "sandbox", "repl", "try", "run code", "python", "bash", "powershell"] },
    { label: "Breakpoint field manual", type: "Game", detail: "Language references, Linux and Windows background, vulnerabilities and secure alternatives", href: "/breakpoint/manual/", terms: ["breakpoint", "manual", "readme", "reference", "docs", "libraries", "secure alternatives"] },
    { label: "Ports bingo", type: "Game", detail: `Learn ${bingoPorts.length} network ports by playing bingo, with four levels and a new card every day`, href: "/breakpoint/bingo/", terms: ["breakpoint", "bingo", "ports", "port numbers", "network", "game", "quiz", "tcp", "udp", "learn"] }
  ];
  for (const t of tracks) entries.push({ label: `Breakpoint: ${t.name}`, type: "Game track", detail: `${t.levels.length} levels. ${t.blurb}`, href: `/breakpoint/#${t.id}`, terms: ["breakpoint", t.id, t.name.toLowerCase()] });
  for (const part of manual.parts) for (const s of part.sections) {
    entries.push({ label: `Manual: ${s.title}`, type: `Breakpoint · ${part.title}`, detail: s.body.split("\n").find((l) => l.trim() && !l.startsWith("```") && !l.startsWith("|") && !l.startsWith("#"))?.replace(/`([^`]*)`|[*[\]]/g, (_, code = "") => code).replace(/\(#[a-z0-9-]+\)/g, "").slice(0, 160) || part.title, href: `/breakpoint/manual/#${s.id}`, terms: ["breakpoint", "manual", part.title.toLowerCase(), s.title.toLowerCase()] });
  }
  // The levels come last, so that on equal terms the manual is listed first.
  for (const t of tracks) for (const l of t.levels) {
    entries.push({ label: l.title, type: "Breakpoint level", detail: `Breakpoint level · ${t.name} · ${l.kind ? "" : `${t.unit || "Act"} ${l.act}: `}${(t.acts || ACTS)[l.act] || ""}${l.concepts.length ? ` · ${l.concepts.join(", ")}` : ""}`, href: `/breakpoint/#${l.id}` });
  }
  return { schemaVersion: 1, entries };
};

/* ---------- homepage launcher, between the markers in index.html ---------- */
const heatmap = heatmapParts(ROOT);
const outbreaks = outbreakList(ROOT);
const homepage = () => {
  const current = readFileSync(resolve(ROOT, "index.html"), "utf8").replace(/\r\n/g, "\n");
  const marker = /(<!-- launcher:start -->)[\s\S]*?(\n *<!-- launcher:end -->)/;
  if (!marker.test(current)) throw new Error("index.html: launcher markers not found");
  return current.replace(marker, (_, start, end) => `${start}\n          ${renderLauncher(tracks, heatmap, outbreaks, bingoPorts)}${end}`);
};

// What the level finder looks through besides titles, so that it can search
// every track without loading any: concepts, manual sections, language, kind.
const KIND_WORDS = { predict: "predict read output", order: "order lines arrange", fill: "fill in the gap" };
const findWords = () => Object.fromEntries(tracks.flatMap((t) => levelData(t).levels.map((l) => [l.id, [...new Set([...l.concepts, ...l.read.flatMap((r) => [r.id, r.title]), t.open ? l.langName : "", KIND_WORDS[l.kind] ?? ""].join(" ").toLowerCase().split(/\s+/).filter(Boolean))].join(" ")])));

/* ---------- write or check ---------- */
const outputs = [
  ["index.html", homepage()],
  ["breakpoint/index.html", gamePage()],
  ["breakpoint/manual/index.html", manualPage()],
  ["breakpoint/bingo/index.html", bingoPage()],
  ["breakpoint/bingo/ports.json", `${JSON.stringify({ ports: bingoPorts })}\n`],
  ["breakpoint/launcher.json", `${JSON.stringify(launcherData(ROOT, tracks, heatmap, outbreaks))}\n`],
  ["breakpoint/index.json", `${JSON.stringify(paletteEntries())}\n`],
  ["breakpoint/find.json", `${JSON.stringify(findWords())}\n`],
  ...tracks.map((t) => [`breakpoint/levels/${t.id}.json`, `${JSON.stringify(levelData(t))}\n`])
];

let stale = 0;
for (const [rel, content] of outputs) {
  const path = resolve(ROOT, rel);
  const current = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : null;
  if (current === content) continue;
  stale += 1;
  if (CHECK) { console.error(`  stale: ${rel}`); continue; }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

if (CHECK && stale) {
  console.error(`Breakpoint: ${stale} file(s) are stale. Run: node scripts/build-breakpoint.mjs`);
  process.exit(1);
}
console.log(`Breakpoint build: ${totalLevels} levels across ${tracks.length} tracks, ${sectionById.size} manual sections ${CHECK ? "checked" : "written"}.`);
