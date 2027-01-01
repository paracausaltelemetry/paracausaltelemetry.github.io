#!/usr/bin/env node
/**
 * Bakes the writeups index, the site feed, and the sitemap.
 *
 * - writeups/index.json: listing of the CTF-Writeups repo (per folder) with
 *   frontmatter metadata, so the writeups page doesn't depend on visitors
 *   hitting the rate-limited GitHub API. Skipped (not overwritten) if the
 *   GitHub listing is unavailable: the page then falls back to the live API.
 * - feed.xml: RSS 2.0 feed of writeups and talks. Always written; writeup items are included
 *   when the GitHub listing is available.
 * - sitemap.xml: static pages, writeups, and threat-actor dossiers.
 * - writeups/search.json: Ctrl+K palette entries for every writeup, with the
 *   distinctive words of its body (spoilers and flags stripped).
 * - writeups/meta/writeup-images.json: every image the writeups embed, which
 *   scripts/fetch-writeup-images.py copies beside each page (the served CSP
 *   only allows same-origin images).
 * - writeups/meta/notes.json (written by hand) gives a writeup a better summary
 *   than its own, and a machine its attack path.
 * - Guest writeups (front-matter `author:`) are credited to their author; see
 *   isHeldGuestWriteup for the Hack The Box rule.
 *
 * Run locally (best-effort) or in CI with GITHUB_TOKEN for reliable API access.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { renderMarkdown } from "../js/markdown.js?v=276fa973-th";
import { renderHeader, renderFooter } from "./lib/site-shell.mjs";
import { searchWords } from "./lib/search-words.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";
import { roomCardHtml } from "../js/room-card.js?v=rc8";
import { stripWriteupHeader, takeChallengePrompt } from "../js/writeup-header.js?v=wh2";
import { osIcon, isBlankOs } from "../js/os-icons.js?v=os1";
import { writeupCreditHtml } from "../js/writeup-credit.js?v=wc2";
import { localiseImages, sizeImages } from "../js/writeup-images.js?v=wi2";
import { attackPathHtml } from "../js/attack-path.js?v=ap1";
import { withHeadingIds, contentsHtml } from "./lib/writeup-contents.mjs";
import { webpSize } from "./lib/webp-size.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://paracausaltelemetry.com";
// WRITEUPS_BRANCH previews a CTF-Writeups branch locally; CI always builds main
const REPO = { owner: "paracausaltelemetry", repo: "CTF-Writeups", branch: process.env.WRITEUPS_BRANCH || "main" };

// The exact inline theme script gated by the served CSP's script-src sha256.
// Must stay byte-identical to the copy in every other page (see CLAUDE.md).
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const esc = (value = "") =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const slugSegment = (value) =>
  value.toLowerCase().replace(/\.md$/i, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// "THM/PURPLE/thm-h4cked.md" -> "/writeups/thm/purple/thm-h4cked/"
const writeupUrl = (path) => `/writeups/${path.split("/").filter(Boolean).map(slugSegment).join("/")}/`;

const clampDescription = (text) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

// Folders are auto-discovered from the writeups repo root, so a new platform
// folder needs no code change. Known keys get a polished label; anything else
// is titleized from the folder name (and the frontend shows a generic mark).
const KNOWN_LABELS = { ctf: "CTF", htb: "Hack The Box", thm: "TryHackMe" };

const titleizeName = (name) =>
  name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

// CTF event challenges (<Platform>/<event>/<Category>/<file>.md, e.g.
// HTB/cyber-apocalypse-2026/Hardware/saltlock-drift.md) have no platform
// details to fetch, so their info card is built from the path and the
// front-matter. Names prefer a matching tag ("AIML" -> "AI/ML"). Event
// artwork goes in writeups/meta/events/<event-folder>.webp (96px square);
// without it the card draws the challenge category. The official prompt
// from the writeup's "## Challenge" section goes in the card too.
const eventCard = (record, path, organiser, body) => {
  const parts = path.split("/");
  if (parts.length < 4 || record.room) return null;
  const letters = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const artwork = `/writeups/meta/events/${parts[1].toLowerCase()}.webp`;
  const named = (segment) =>
    record.tags.find((tag) => letters(tag) === letters(segment)) ||
    (segment === segment.toUpperCase() ? segment : titleizeName(segment));
  return {
    platform: "event",
    kind: "challenge",
    name: record.title,
    event: named(parts[1]),
    category: named(parts[2]),
    organiser,
    difficulty: record.difficulty,
    description: record.summary,
    challenge: takeChallengePrompt(body).prompt,
    ...(existsSync(resolve(ROOT, `.${artwork}`)) ? { iconSrc: artwork } : {}),
    ...(record.roomUrl ? { url: record.roomUrl } : {})
  };
};

const folderMetaFromName = (name) => {
  const key = name.toLowerCase();
  return { key, label: KNOWN_LABELS[key] || titleizeName(name), path: name };
};

const headers = { "User-Agent": "paracausaltelemetry-site-build" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const parseFrontMatter = (markdown) => {
  const match = markdown.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  const metadata = {};
  if (match) {
    for (const line of match[1].split("\n")) {
      const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
      if (kv) metadata[kv[1].toLowerCase()] = kv[2].trim().replace(/^['"]|['"]$/g, "");
    }
  }
  return { metadata, body: match ? markdown.slice(match[0].length) : markdown };
};

const normalizeTags = (value = "") =>
  value
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);

const titleFromBody = (body, fileName) => {
  const heading = body.match(/^#\s+(.+)$/m);
  if (heading) return heading[1].trim();
  return fileName
    .replace(/\.md$/i, "")
    .replace(/^(htb|thm|ctf)-/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const summaryFromBody = (body) => {
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!") || trimmed.startsWith("```")) continue;
    return trimmed.replace(/[*_`>]/g, "").slice(0, 240);
  }
  return "";
};

const fetchJson = async (url) => {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} -> ${response.status}`);
  return response.json();
};

const fetchText = async (url) => {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} -> ${response.status}`);
  return response.text();
};

// Eight at a time: quick, and light on GitHub
const fetchTexts = async (urls) => {
  const texts = new Map();
  const queue = [...urls];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) texts.set(url, await fetchText(url));
  }));
  return texts;
};

const encodeRepoPath = (path) => path.split("/").map(encodeURIComponent).join("/");

const getTreeApiUrl = (repo = REPO) =>
  `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/git/trees/${encodeURIComponent(repo.branch)}?recursive=1`;

const getRawUrl = (path, repo = REPO) =>
  `https://raw.githubusercontent.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/${encodeURIComponent(repo.branch)}/${encodeRepoPath(path)}`;

const getHtmlUrl = (path, repo = REPO) =>
  `https://github.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/blob/${encodeURIComponent(repo.branch)}/${encodeRepoPath(path)}`;

const pathSegments = (path) => path.split("/").filter(Boolean);

const fileNameFromPath = (path) => pathSegments(path).at(-1) || path;

const isVisibleSegment = (segment) => {
  const normalized = segment.toLowerCase();
  return !segment.startsWith(".") && !segment.startsWith("_") && normalized !== "hidden";
};

const isVisibleMarkdownPath = (path) => {
  const segments = pathSegments(path);
  const fileName = segments.at(-1) || "";
  return /\.md$/i.test(fileName) && segments.every(isVisibleSegment);
};

const isUnderFolder = (path, folderPath) => path.startsWith(`${folderPath.replace(/\/+$/, "")}/`);

const toMarkdownFile = (entry) => ({
  name: fileNameFromPath(entry.path),
  path: entry.path,
  download_url: getRawUrl(entry.path),
  html_url: getHtmlUrl(entry.path)
});

const fetchRecursiveTree = async (repo = REPO) => {
  const data = await fetchJson(getTreeApiUrl(repo));
  if (data.truncated) throw new Error("GitHub recursive tree response was truncated.");
  if (!Array.isArray(data.tree)) throw new Error("GitHub recursive tree response was invalid.");
  return data.tree;
};

// Keep every real top-level directory as a platform folder. Dot/underscore-
// prefixed dirs and "hidden" folders are treated as private.
const discoverFolders = (tree) =>
  tree
    .filter((entry) => entry.type === "tree" && !entry.path.includes("/") && isVisibleSegment(entry.path))
    .map((entry) => folderMetaFromName(entry.path))
    .sort((a, b) => a.label.localeCompare(b.label));

const filesForFolder = (tree, folder) =>
  tree
    .filter((entry) => entry.type === "blob" && isUnderFolder(entry.path, folder.path) && isVisibleMarkdownPath(entry.path))
    .map(toMarkdownFile)
    .sort((left, right) => left.path.localeCompare(right.path));

// Upstream writeups sometimes link a personal TryHackMe/Hack The Box profile
// or badge. Those carry an identity this site does not publish, so drop the
// link and keep its text.
const stripProfileLinks = (markdown) =>
  markdown
    .replace(/\[([^\]]*)\]\(https?:\/\/(?:www\.)?tryhackme\.com\/(?!room\/)[^)]*\)/gi, "$1")
    .replace(/\[([^\]]*)\]\(https?:\/\/(?:www\.|profile\.)?hackthebox\.com\/(?:profile|users|badge)[^)]*\)/gi, "$1")
    .replace(/<https?:\/\/(?:www\.)?tryhackme\.com\/(?!room\/)[^>]*>/gi, "")
    .replace(/<https?:\/\/(?:www\.|profile\.)?hackthebox\.com\/(?:profile|users|badge)[^>]*>/gi, "");

const wordCountReadingTime = (body) => {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};

// ---------- room / machine info cards ----------
// scripts/fetch-writeup-meta.py saves each writeup's room (from roomUrl) under
// writeups/meta/; when a file is there the article opens with an info card.
// roomKey mirrors room_key() in that script.
const roomKey = (url) => {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  const host = parsed.hostname.toLowerCase();
  if (host.endsWith("tryhackme.com")) {
    const m = parsed.pathname.match(/^\/(?:room|jr)\/([A-Za-z0-9_-]+)/);
    return m ? { platform: "thm", kind: "room", id: m[1].toLowerCase() } : null;
  }
  if (host.endsWith("hackthebox.com") && !host.startsWith("academy.")) {
    const m = parsed.pathname.match(/^\/(machines|challenges)\/([^/?#]+)/);
    if (m) return { platform: "htb", kind: m[1] === "machines" ? "machine" : "challenge", id: decodeURIComponent(m[2]) };
  }
  return null;
};

const loadRoomMeta = (url) => {
  const key = url && roomKey(url);
  if (!key) return null;
  const slug = key.id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const dir = `/writeups/meta/${key.platform}/`;
  const file = key.platform === "thm" ? `${slug}.json` : `${key.kind}-${slug}.json`;
  try {
    // "fetched" only drives the refresh schedule; leave it out of the index
    const { fetched, icon, ...meta } = JSON.parse(readFileSync(resolve(ROOT, `.${dir}${file}`), "utf8"));
    // Hack The Box writes some descriptions in markdown: keep a link's text
    if (meta.description) meta.description = meta.description.replace(/\[([^\]]+)\]\([^)\s]*\)?/g, "$1");
    return { ...meta, iconSrc: icon ? `${dir}${icon}` : null };
  } catch {
    return null;
  }
};

// A room whose details haven't been fetched yet still gets a card, built from
// the writeup's own front-matter: name, difficulty and the link. TryHackMe
// refuses the CI runners (see fetch-writeup-meta.py), so a new THM writeup
// shows this until its details are refreshed locally with --browser; the next
// rebuild after that swaps in the full card.
const basicRoomCard = (record) => {
  const key = record.roomUrl && roomKey(record.roomUrl);
  if (!key) return null;
  const common = { difficulty: record.difficulty, url: record.roomUrl, basic: true };
  return key.platform === "thm"
    ? { platform: "thm", type: "room", title: record.title, ...common }
    : { platform: "htb", kind: key.kind, name: record.title, ...common };
};

// ---------- guest authors ----------
// A writeup by someone else names them in its front-matter: `author:` (their
// name), `author_url:` (their GitHub profile) and `source:` (the original
// file). Its page and the reader open with their credit (js/writeup-credit.js).
//
// Hack The Box forbids publishing writeups of active machines. The site's own
// writeups are only ever written after a machine retires, but a guest's may
// not be, so a guest HTB machine writeup is published only once its saved
// details (writeups/meta/htb/, scripts/fetch-writeup-meta.py) say the machine
// has retired. Until then its roomUrl is listed under "held" in
// writeups/index.json, which is how the fetcher knows to look it up.
const IMAGE_MANIFEST = resolve(ROOT, "writeups/meta/writeup-images.json");

const authorOf = (metadata) =>
  metadata.author ? { name: metadata.author, url: metadata.author_url || "", source: metadata.source || "" } : null;

const isHeldGuestWriteup = (record) => {
  const key = record.author && record.roomUrl ? roomKey(record.roomUrl) : null;
  return Boolean(key && key.platform === "htb" && key.kind === "machine" && record.room?.retired !== true);
};

// Static, crawlable article page for one writeup. Search engines never saw the
// client-side ?path= reader; these give each writeup a real URL, real content
// and structured data. Same served CSP as the rest of the site (no meta tag);
// writeup-specific chrome is a small inline <style> (style-src allows inline).
const pagerLink = (target, direction) =>
  target
    ? `<a class="action secondary writeup-nav-button" href="${esc(target.url)}" rel="${direction === "Previous" ? "prev" : "next"}"><span class="writeup-nav-direction">${direction}</span><span class="writeup-nav-title">${esc(target.title)}</span></a>`
    : "<span></span>";

// ---------- notes: summaries and attack paths ----------
// Keyed by the writeup's path in CTF-Writeups. A step is [who you are now, how
// you got there, the id of the heading that explains it].
const NOTES = JSON.parse(readFileSync(resolve(ROOT, "writeups/meta/notes.json"), "utf8"));

const attackPathFor = (path, headings) => {
  const ids = new Set(headings.map((heading) => heading.id));
  return NOTES[path]?.path?.map(({ on, steps }) => ({
    ...(on ? { on } : {}),
    steps: steps.map(([who, how, id]) => {
      if (!ids.has(id)) console.warn(`  ${path}: no heading "${id}" for the attack path's "${who}"`);
      return { who, how, ...(ids.has(id) ? { id } : {}) };
    })
  }));
};

// The article as its page shows it, with the headings the contents list and
// attack path link to. The page header carries the title, so it goes, along
// with the hand-written facts the info card and chips now show. An event card
// carries the challenge prompt, so that leaves the body too.
const renderArticle = (record, body, images) => {
  const text = record.room?.challenge ? takeChallengePrompt(body).body : body;
  return withHeadingIds(sizeImages(renderMarkdown(stripWriteupHeader(text, { dropTitle: true })), images, record.imageSizes));
};

const writeupPageHtml = (record, folderLabel, article, neighbours = {}) => {
  const pager = neighbours.prev || neighbours.next
    ? `<nav class="writeup-viewer-pagination writeup-page-pager" aria-label="More writeups">${pagerLink(neighbours.prev, "Previous")}${pagerLink(neighbours.next, "Next")}</nav>`
    : "";
  const contents = contentsHtml(article.headings);
  const image = SHARE_IMAGE;
  const description = clampDescription(record.summary || record.title);
  const readTime = `${record.readingTimeMin} min read`;
  const metaBits = [folderLabel, record.date, readTime].filter(Boolean).map(esc).join(" · ");
  const chips = [
    record.difficulty ? `<span class="writeup-chip">Difficulty · ${esc(record.difficulty)}</span>` : "",
    record.os && !isBlankOs(record.os) ? `<span class="writeup-chip writeup-chip-os">${osIcon(record.os)}OS · ${esc(record.os)}</span>` : "",
    ...record.tags.map((tag) => `<span class="writeup-chip writeup-chip-tag">${esc(tag)}</span>`)
  ].filter(Boolean).join("");
  const sourceLinks = [
    record.roomUrl ? `<a href="${esc(record.roomUrl)}" rel="noreferrer" target="_blank">Original room</a>` : "",
    `<a href="${esc(record.html_url)}" rel="noreferrer" target="_blank">Source markdown</a>`
  ].filter(Boolean).join("");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: record.title,
        description,
        url: `${SITE}${record.url}`,
        datePublished: record.date || undefined,
        keywords: record.tags.join(", ") || undefined,
        author: record.author
          ? { "@type": "Person", name: record.author.name, ...(record.author.url ? { url: record.author.url } : {}) }
          : { "@type": "Organization", name: "Paracausal Telemetry", url: `${SITE}/` }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Writeups", item: `${SITE}/writeups/` },
          { "@type": "ListItem", position: 3, name: record.title, item: `${SITE}${record.url}` }
        ]
      }
    ]
  };
  // Only what is genuinely page-specific: the container, breadcrumbs and
  // fluid type all live in styles.css now.
  const style = ".writeup-article-head{margin:0 0 2rem}.writeup-meta{display:flex;flex-wrap:wrap;gap:0.5rem;margin:1.2rem 0 0}.writeup-chip{border:1px solid var(--line-strong);color:var(--muted);font:600 0.72rem/1 var(--font-mono,ui-monospace,monospace);letter-spacing:0.06em;padding:0.35rem 0.55rem;text-transform:uppercase}.writeup-chip-tag{text-transform:none;letter-spacing:0}.writeup-sources{display:flex;flex-wrap:wrap;gap:1.2rem;margin:1rem 0 0;font-size:0.82rem}.writeup-sources a,.writeup-article-footer a{display:inline-flex;align-items:center;min-height:24px}.writeup-article-footer{border-top:1px solid var(--line);margin:2.5rem 0 0;padding:1.2rem 0 0}.writeup-page-pager{margin:0 0 1.2rem}";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(record.title)} | Paracausal Telemetry</title><meta name="description" content="${esc(description)}" />${record.author ? `<meta name="author" content="${esc(record.author.name)}" />` : ""}<meta name="robots" content="index,follow" /><meta name="theme-color" content="#0a0b0c" /><meta name="referrer" content="strict-origin-when-cross-origin" /><link rel="canonical" href="${SITE}${record.url}" /><meta property="og:type" content="article" /><meta property="og:site_name" content="Paracausal Telemetry" /><meta property="og:title" content="${esc(record.title)}" /><meta property="og:description" content="${esc(description)}" /><meta property="og:url" content="${SITE}${record.url}" /><meta property="og:image" content="${image}" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${esc(record.title)}" /><meta name="twitter:description" content="${esc(description)}" /><meta name="twitter:image" content="${image}" /><link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" /><link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin /><link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin /><link rel="stylesheet" href="/styles.css?v=276fa973-site17" /><link rel="stylesheet" href="/writeups.css?v=w2" /><style>${style}</style><script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("</", "<\\/")}</script></head><body><script>${themeScript}</script><a class="skip-to-content" href="#writeup">Skip to writeup</a><div class="page-shell">${renderHeader({ label: "Writeups", current: "writeups" })}<main id="writeup" class="learn-library-main"><nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/writeups/">Writeups</a><span>/</span><span aria-current="page">${esc(record.title)}</span></nav><article class="writeup-article${contents ? " has-contents" : ""}"><header class="writeup-article-head"><p class="eyebrow">${metaBits}</p><h1>${esc(record.title)}</h1>${writeupCreditHtml(record.author)}<p>${esc(record.summary)}</p><div class="writeup-meta">${chips}</div><p class="writeup-sources">${sourceLinks}</p></header>${contents}${attackPathHtml(record.attackPath)}${roomCardHtml(record.room, { os: record.os })}<div class="markdown-body">${article.html}</div><footer class="writeup-article-footer">${pager}<a href="/writeups/">← All writeups</a></footer></article></main>${renderFooter()}</div><script type="module" src="/js/writeup-page.js?v=toc18"></script></body></html>\n`;
};

const titleizeSegment = (segment) =>
  /^[A-Z0-9]+$/.test(segment) ? segment : segment.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

const newestFirst = (a, b) =>
  a.date && b.date && a.date !== b.date ? b.date.localeCompare(a.date)
    : a.date && !b.date ? -1
    : !a.date && b.date ? 1
    : a.title.localeCompare(b.title);

// One platform folder's writeups in the reader's order: the folder's own
// writeups newest first, then each subfolder (by titleized name), recursively.
const readerOrder = (records, depth = 1) => {
  const own = [];
  const groups = new Map();
  for (const record of records) {
    const parts = record.path.split("/").filter(Boolean).slice(1, -1);
    if (parts.length < depth) { own.push(record); continue; }
    const segment = parts[depth - 1];
    const key = titleizeSegment(segment);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [
    ...own.sort(newestFirst),
    ...[...groups.keys()].sort((a, b) => a.localeCompare(b)).flatMap((key) => readerOrder(groups.get(key), depth + 1))
  ];
};

const buildWriteupsIndex = async () => {
  const tree = await fetchRecursiveTree();
  const foldersMeta = discoverFolders(tree);
  const folders = {};
  const pages = [];
  const search = [];
  const jobs = [];
  const images = [];
  const held = [];

  for (const folder of foldersMeta) {
    const files = filesForFolder(tree, folder);
    const markdowns = await fetchTexts(files.map((file) => file.download_url));
    const records = [];
    for (const file of files) {
      const rawUrl = file.download_url;
      const markdown = markdowns.get(rawUrl);
      const { metadata, body } = parseFrontMatter(markdown);
      // Bake everything the tree + Box Info need so the frontend renders the
      // listing from index.json alone and only fetches a body when opened.
      const record = {
        name: file.name,
        path: file.path,
        url: writeupUrl(file.path),
        download_url: rawUrl,
        html_url: file.html_url,
        title: metadata.title || titleFromBody(body, file.name),
        summary: NOTES[file.path]?.summary || metadata.summary || summaryFromBody(body),
        tags: normalizeTags(metadata.tags),
        date: metadata.date || "",
        difficulty: (metadata.difficulty || "").trim().toLowerCase(),
        os: (metadata.os || "").trim(),
        roomUrl: (metadata.url || metadata.link || metadata.room || "").trim(),
        readingTimeMin: wordCountReadingTime(body)
      };
      const author = authorOf(metadata);
      if (author) record.author = author;
      // room/machine details for the info card, shown on the static page
      // and by the in-page reader (js/writeups.js) from this index
      const room = loadRoomMeta(record.roomUrl);
      if (room) record.room = room;
      const event = eventCard(record, file.path, folder.label, body);
      if (event) record.room = event;
      if (!record.room) {
        const basic = basicRoomCard(record);
        if (basic) record.room = basic;
      }
      // the platform's own rating, so the page, its card and the filters agree;
      // the saved details also fill in an OS the front-matter leaves out
      record.difficulty = (record.room?.difficulty || record.difficulty).toLowerCase();
      record.os ||= record.room?.os || "";
      if (isHeldGuestWriteup(record)) {
        held.push(record.roomUrl);
        // take down a page an earlier build published (and its share card and images)
        const page = resolve(ROOT, `.${record.url}`);
        if (record.url.startsWith("/writeups/") && existsSync(page)) {
          rmSync(page, { recursive: true, force: true });
          console.log(`  removed ${record.url} (machine not confirmed retired)`);
        }
        continue;
      }
      // images are served from beside the page, not from GitHub
      const local = localiseImages(body, { path: file.path, url: record.url });
      for (const image of local.images) images.push({ src: getRawUrl(image.path), dest: image.dest.slice(1) });
      if (local.images.length) record.imageSizes = local.images.map((image) => webpSize(resolve(ROOT, `.${image.dest}`))).join(" ");
      const article = renderArticle(record, stripProfileLinks(local.body), local.images);
      const attackPath = attackPathFor(file.path, article.headings);
      if (attackPath) record.attackPath = attackPath;
      records.push(record);
      // the summary, the path and the headings say what a writeup is about, so
      // their words count for more than the body's
      const gist = [
        record.summary,
        ...(attackPath || []).flatMap(({ on, steps }) => [on || "", ...steps.flatMap(({ who, how }) => [who, how])]),
        ...article.headings.map(({ text }) => text)
      ].join("\n");
      search.push({
        label: record.title,
        detail: `Writeup · ${folder.label}${author ? ` · by ${author.name}` : ""} · ${record.summary}`,
        href: record.url,
        type: "Writeup",
        category: folder.label,
        terms: [...record.tags, record.difficulty, record.os, author?.name].filter(Boolean),
        words: searchWords(`${`${gist}\n`.repeat(5)}${body}`)
      });
      jobs.push({ record, folderLabel: folder.label, article });
    }
    folders[folder.path] = records;
  }

  // Previous/Next on each static page follows the in-page reader's order
  // (js/writeups.js writeupsInDisplayOrder): platforms in folder order, then
  // within one, a folder's own writeups (newest first) before its subfolders
  // (by name).
  const order = foldersMeta.flatMap((folder) => readerOrder(folders[folder.path] || []));
  const position = new Map(order.map((record, index) => [record.path, index]));
  for (const { record, folderLabel, article } of jobs) {
    const index = position.get(record.path);
    const neighbours = { prev: order[index - 1] || null, next: order[index + 1] || null };
    pages.push({ file: resolve(ROOT, `.${record.url}index.html`), html: writeupPageHtml(record, folderLabel, article, neighbours) });
  }

  const all = Object.entries(folders).flatMap(([path, records]) =>
    records.map((record) => ({ ...record, folderPath: path }))
  );
  all.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const newest = all[0] || null;

  return {
    pages,
    search: { schemaVersion: 1, generated: isoDate(newest?.date) || null, entries: search },
    index: {
      // Derived from the newest writeup, not the clock: the workflow commits this
      // file only when it changes, and a wall-clock stamp made every scheduled run
      // a two-line commit.
      generated: isoDate(newest?.date) || null,
      repo: REPO,
      foldersMeta,
      latest: newest
        ? { title: newest.title, date: newest.date, summary: newest.summary, path: newest.path, url: newest.url, href: `${SITE}${newest.url}` }
        : null,
      folders,
      // guest HTB machines not yet confirmed retired (see isHeldGuestWriteup)
      ...(held.length ? { held: [...new Set(held)].sort() } : {})
    },
    images: images.sort((a, b) => a.dest.localeCompare(b.dest))
  };
};

const escapeXml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const rfc822 = (date) => {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toUTCString();
};

const buildFeed = (writeupsIndex) => {
  const items = [];

  if (writeupsIndex) {
    for (const [, records] of Object.entries(writeupsIndex.folders)) {
      for (const record of records) {
        items.push({
          title: `Writeup: ${record.title}${record.author ? ` (by ${record.author.name})` : ""}`,
          link: `${SITE}${record.url || writeupUrl(record.path)}`,
          date: record.date || "",
          description: record.summary || ""
        });
      }
    }
  }

  // talks, from their content files (talks/content/<slug>.json)
  const talksDir = resolve(ROOT, "talks", "content");
  for (const file of existsSync(talksDir) ? readdirSync(talksDir).filter((name) => name.endsWith(".json")) : []) {
    const talk = JSON.parse(readFileSync(resolve(talksDir, file), "utf8"));
    items.push({
      title: `Talk: ${talk.title}`,
      link: `${SITE}/talks/${talk.slug}/`,
      date: talk.added || "",
      description: talk.summary || ""
    });
  }

  items.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const itemsXml = items
    .map((item) => {
      const pubDate = rfc822(item.date);
      return [
        "    <item>",
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(`${item.link}#${item.title}`)}</guid>`,
        pubDate ? `      <pubDate>${pubDate}</pubDate>` : "",
        `      <description>${escapeXml(item.description)}</description>`,
        "    </item>"
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  // The newest item's date, not the clock, so an unchanged feed rebuilds to
  // identical bytes and the workflow has nothing to commit.
  const newestPubDate = rfc822(items[0]?.date);
  const lastBuildLine = newestPubDate ? `    <lastBuildDate>${newestPubDate}</lastBuildDate>\n` : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Paracausal Telemetry</title>
    <link>${SITE}/</link>
    <description>CTF writeups, threat-actor dossiers, and defensive security notes.</description>
    <language>en-gb</language>
${lastBuildLine}${itemsXml}
  </channel>
</rss>
`;
};

// --- Sitemap ---
// Core static pages (kept in sync by hand; they change rarely) plus one entry
// per writeup deep link, so search engines can discover individual writeups.

const STATIC_PAGES = [
  "/",
  "/observer/",
  "/cpts/",
  "/breakpoint/",
  "/breakpoint/manual/",
  "/breakpoint/bingo/",
  "/watchfloor/",
  "/outbreaks/",
  "/space-desk/",
  "/internet-weather/",
  "/bitboard/",
  "/packets/",
  "/certificates/",
  "/quantum/",
  "/linux/",
  "/windows/",
  "/signing-in/",
  "/signals/",
  "/vms-and-containers/",
  "/active-directory/",
  "/dns/",
  "/cloud/",
  "/web-pages/",
  "/links/",
  "/talks/",
  "/talks/fake-people-real-consequences/",
  "/writeups/"
];
const STATIC_LASTMOD = "2026-08-17";
// Per-page lastmod for static pages that changed after the baseline date.
const STATIC_LASTMOD_OVERRIDES = {
  "/": "2027-01-01",
  "/links/": "2026-12-21",
  "/talks/": "2026-12-21",
  "/talks/fake-people-real-consequences/": "2026-11-06",
  "/cpts/": "2026-12-21",
  "/breakpoint/": "2026-12-27",
  "/breakpoint/manual/": "2026-12-27",
  "/breakpoint/bingo/": "2026-12-23",
  "/watchfloor/": "2026-12-23",
  "/outbreaks/": "2026-12-23",
  "/space-desk/": "2026-12-23",
  "/internet-weather/": "2026-12-23",
  "/bitboard/": "2027-01-01",
  "/packets/": "2027-01-01",
  "/certificates/": "2027-01-01",
  "/quantum/": "2026-12-28",
  "/linux/": "2026-12-28",
  "/windows/": "2026-12-30",
  "/signing-in/": "2026-12-30",
  "/signals/": "2026-12-30",
  "/vms-and-containers/": "2026-12-30",
  "/active-directory/": "2026-12-30",
  "/dns/": "2027-01-01",
  "/cloud/": "2027-01-01",
  "/web-pages/": "2027-01-01",
  "/observer/": "2026-12-28",
  "/writeups/": "2026-12-23",
};

// Only pages the site serves now go in: the file is here and is not noindex.
const isLive = (path) => {
  const file = resolve(ROOT, `.${decodeURI(path)}`, "index.html");
  const live = existsSync(file) && !readFileSync(file, "utf8").includes('<meta name="robots" content="noindex');
  if (!live) console.warn(`sitemap: ${path} left out, it is not a live page`);
  return live;
};

const isoDate = (value) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
};

const buildSitemap = (threatActors, writeupsIndex) => {
  const urls = [];

  // The /writeups/ hub changes with its newest writeup, or when an older one is added.
  const writeupRecords = writeupsIndex
    ? Object.values(writeupsIndex.folders).flat()
    : [];
  const newestDate = writeupRecords
    .map((record) => isoDate(record.date))
    .filter(Boolean)
    .sort()
    .pop();

  for (const page of STATIC_PAGES) {
    const changed = STATIC_LASTMOD_OVERRIDES[page] || STATIC_LASTMOD;
    const lastmod = page === "/writeups/" && newestDate > changed ? newestDate : changed;
    urls.push({ loc: `${SITE}${page}`, lastmod });
  }

  // field guides: the hub, then one page per guide, from their own registry
  const guides = JSON.parse(readFileSync(resolve(ROOT, "field-guides", "content", "guides.json"), "utf8"));
  urls.push({ loc: `${SITE}/field-guides/`, lastmod: guides.map((guide) => guide.updated).sort().pop() });
  for (const guide of guides) urls.push({ loc: `${SITE}/field-guides/${guide.slug}/`, lastmod: guide.updated });

  for (const record of writeupRecords) {
    // Static, crawlable article URL (the ?path= reader is a client-side view).
    urls.push({
      loc: `${SITE}${record.url || writeupUrl(record.path)}`,
      lastmod: isoDate(record.date)
    });
  }

  for (const actor of threatActors) {
    urls.push({ loc: `${SITE}${actor.url}`, lastmod: isoDate(actor.lastReviewed) });
  }

  const body = urls
    .filter(({ loc }) => isLive(loc.slice(SITE.length)))
    .map(({ loc, lastmod }) =>
      ["  <url>", `    <loc>${escapeXml(loc)}</loc>`, lastmod ? `    <lastmod>${lastmod}</lastmod>` : "", "  </url>"]
        .filter(Boolean)
        .join("\n")
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
};

const main = async () => {
  const threatActorDoc = JSON.parse(readFileSync(resolve(ROOT, "threat-actors/index.json"), "utf8"));
  const threatActors = Array.isArray(threatActorDoc.actors) ? threatActorDoc.actors : [];

  let writeupsIndex = null;
  try {
    const { pages, index, search, images } = await buildWriteupsIndex();
    writeupsIndex = index;
    writeFileSync(resolve(ROOT, "writeups/index.json"), JSON.stringify(writeupsIndex, null, 2) + "\n");
    console.log("writeups/index.json written");
    writeFileSync(resolve(ROOT, "writeups/search.json"), JSON.stringify(search) + "\n");
    console.log(`writeups/search.json written (${search.entries.length} entries)`);
    for (const page of pages) {
      mkdirSync(dirname(page.file), { recursive: true });
      writeFileSync(page.file, page.html);
    }
    console.log(`${pages.length} writeup pages written${index.held ? `, ${index.held.length} guest writeups held until their machine retires` : ""}`);
    writeFileSync(IMAGE_MANIFEST, JSON.stringify(images, null, 2) + "\n");
    console.log(`writeups/meta/writeup-images.json written (${images.length} images)`);
  } catch (error) {
    // Keep the saved list, or the feed and sitemap would lose every writeup.
    console.warn(`writeups index skipped (${error.message}): using the last saved one`);
    writeupsIndex = JSON.parse(readFileSync(resolve(ROOT, "writeups/index.json"), "utf8"));
  }

  writeFileSync(resolve(ROOT, "feed.xml"), buildFeed(writeupsIndex));
  console.log("feed.xml written");

  writeFileSync(resolve(ROOT, "sitemap.xml"), buildSitemap(threatActors, writeupsIndex));
  console.log("sitemap.xml written");
};

await main();
