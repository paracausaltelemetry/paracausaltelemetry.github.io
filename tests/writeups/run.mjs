#!/usr/bin/env node
// The writeups: the rules behind search and the filters, the hand-written
// summaries and attack paths, and the contents list baked into each page.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, matchWriteup, systemOf, filtersFrom, filtersInto } from "../../js/writeup-filters.js?v=wf1";
import { attackPathHtml } from "../../js/attack-path.js?v=ap1";
import { localiseImages, sizeImages } from "../../js/writeup-images.js?v=wi2";
import { withHeadingIds, contentsHtml } from "../../scripts/lib/writeup-contents.mjs";
import { webpSize } from "../../scripts/lib/webp-size.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const index = JSON.parse(read("writeups/index.json"));
const notes = JSON.parse(read("writeups/meta/notes.json"));
const words = new Map(JSON.parse(read("writeups/search.json")).entries.map((entry) => [entry.href, entry.words]));
const writeups = index.foldersMeta.flatMap((folder) => index.folders[folder.path].map((writeup) => ({ ...writeup, folderLabel: folder.label })));
const byPath = new Map(writeups.map((writeup) => [writeup.path, writeup]));

let passed = 0;
const test = (name, run) => { run(); passed += 1; console.log(`ok  ${name}`); };

const find = (query, kind) =>
  writeups.filter((writeup) => matchWriteup(writeup, query, words.get(writeup.url)) === kind).map((writeup) => writeup.title);

test("a search covers the details, then the text", () => {
  assert.equal(find("", "direct").length, writeups.length);
  assert.deepEqual(find("insane", "direct").sort(), writeups.filter((w) => w.difficulty === "insane").map((w) => w.title).sort());
  for (const writeup of writeups.filter((w) => systemOf(w.os) === "linux")) assert.equal(matchWriteup(writeup, "linux"), "direct", writeup.title);
  assert.ok(find("bloodhound", "mentioned").length > 5);
  // every word has to be there, in any order
  assert.ok(find("ethan insane", "direct").length > 0);
  assert.deepEqual(find("insane linux tryhackme", "direct"), []);
  // text words match from their start, and only once they are loaded
  const writeup = { title: "Box", summary: "", path: "", folderLabel: "", tags: [] };
  assert.equal(matchWriteup(writeup, "kerb", "smb kerberoast"), "mentioned");
  assert.equal(matchWriteup(writeup, "roast", "smb kerberoast"), "");
  assert.equal(matchWriteup(writeup, "kerb"), "");
});

test("a number in a search is a whole number", () => {
  const writeup = (summary) => ({ title: "Box", summary, path: "", folderLabel: "", tags: [] });
  assert.equal(matchWriteup(writeup("ends in ESC16"), "esc1"), "");
  assert.equal(matchWriteup(writeup("ESC16, then ESC1."), "esc1"), "direct");
  assert.equal(matchWriteup(writeup("ends in ESC16"), "esc"), "direct");
  assert.equal(matchWriteup(writeup(""), "esc1", "esc16 esc10"), "");
});

test("the filters survive a trip through the address", () => {
  const platforms = ["htb", "thm"];
  const chosen = { query: "golden ticket", platform: "htb", difficulty: "insane", system: "windows", sort: "title" };
  const params = new URLSearchParams("path=HTB/x.md");
  filtersInto(params, chosen);
  assert.deepEqual(filtersFrom(params, platforms), chosen);
  assert.equal(params.get("path"), "HTB/x.md");
  const none = filtersFrom(new URLSearchParams("platform=<b>&difficulty=huge&os=beos&sort=worst"), platforms);
  assert.deepEqual(none, { query: "", platform: "all", difficulty: "all", system: "all", sort: "newest" });
  filtersInto(params, none);
  assert.equal(String(params), "path=HTB%2Fx.md");
});

test("every difficulty and system has its filter", () => {
  const odd = writeups.filter((w) => w.difficulty && !DIFFICULTIES.includes(w.difficulty)).map((w) => `${w.path}: ${w.difficulty}`);
  assert.deepEqual(odd, []);
  // front-matter leaves it out of a few, so it comes from the saved details
  assert.equal(byPath.get("HTB/ethan-bauer/htb-checkpoint.md").difficulty, "medium");
  for (const { path, difficulty, room } of writeups) {
    if (room?.difficulty) assert.equal(difficulty, room.difficulty.toLowerCase(), `${path}: its card says something else`);
    assert.doesNotMatch(room?.description || "", /\]\(/, path);
  }
  assert.equal(systemOf("Windows Server 2016"), "windows");
  assert.equal(systemOf("N/A"), "");
});

test("the summaries are plain sentences", () => {
  const held = new Set(index.held || []);
  for (const [path, { summary }] of Object.entries(notes)) {
    if (!byPath.has(path)) { assert.ok(held.size, `${path} is not a writeup`); continue; }
    if (!summary) continue;
    assert.equal(byPath.get(path).summary, summary, `${path}: rebuild the writeups`);
    assert.ok(summary.length >= 60 && summary.length <= 180, `${path}: ${summary.length} characters`);
    assert.match(summary, /^[A-Z].*\.$/, path);
    assert.doesNotMatch(summary, /[\u2013\u2014]|Hack The Box|Ethan/, path);
  }
});

test("every step of an attack path goes to a heading on its page", () => {
  const drawn = Object.entries(notes).filter(([path, note]) => note.path && byPath.has(path));
  assert.ok(drawn.length >= 5);
  for (const [path, { path: legs }] of drawn) {
    const writeup = byPath.get(path);
    const html = read(`.${writeup.url}index.html`);
    assert.equal(writeup.attackPath.flatMap((leg) => leg.steps).length, legs.flatMap((leg) => leg.steps).length, path);
    for (const { steps } of writeup.attackPath) {
      // more than this do not fit side by side: split them by host instead
      assert.ok(steps.length >= 2 && steps.length <= 6, `${path}: ${steps.length} steps in one row`);
      for (const { who, how, id } of steps) {
        assert.ok(id, `${path}: "${who}" goes nowhere`);
        assert.equal(html.split(` id="${id}"`).length, 2, `${path}: ${id}`);
        assert.ok(who.length <= 16 && how.length <= 44, `${path}: "${who}: ${how}" is too long to draw`);
      }
    }
    assert.ok(html.includes(attackPathHtml(writeup.attackPath)), `${path}: not drawn`);
  }
  assert.equal(attackPathHtml(null), "");
  assert.ok(!attackPathHtml([{ steps: [{ who: "<b>", how: "\"" }] }]).includes("<b>"));
});

test("the contents list goes to real headings", () => {
  const { html, headings } = withHeadingIds("<h2>Don&#39;t</h2><h3>a</h3><h3>Answer</h3><h2>Don&#39;t</h2><h3>Answer</h3><h2>C</h2><h3>Answer</h3>");
  assert.deepEqual(headings.map(({ id }) => id), ["don-t", "a", "answer", "don-t-2", "answer-2", "c", "answer-3"]);
  assert.ok(html.startsWith('<h2 id="don-t">Don&#39;t</h2>'));
  const list = contentsHtml(headings);
  assert.ok(list.includes('href="#don-t-2"') && !list.includes("Answer"));
  assert.equal(contentsHtml(headings.slice(0, 2)), "");

  let listed = 0;
  for (const writeup of writeups) {
    const page = read(`.${writeup.url}index.html`);
    const contents = page.match(/<div class="writeup-contents">[\s\S]*?<\/div>/)?.[0] || "";
    if (contents) listed += 1;
    for (const [, id] of contents.matchAll(/href="#([^"]+)"/g)) assert.equal(page.split(` id="${id}"`).length, 2, `${writeup.path}: ${id}`);
  }
  assert.ok(listed > 80, `${listed} contents lists`);
});

test("images know their size, so the page keeps still", () => {
  const { body, images } = localiseImages("![a](x/One.png)\n![b](two.jpg)", { path: "HTB/box.md", url: "/writeups/htb/box/" });
  const sized = sizeImages(body.replace(/!\[(\w)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />'), images, "10x20 -");
  assert.equal(sized, '<img src="/writeups/htb/box/one.webp" width="10" height="20" alt="a" />\n<img src="/writeups/htb/box/two.webp" alt="b" />');
  assert.equal(webpSize(resolve(ROOT, "nothing.webp")), "-");
  for (const { dest } of JSON.parse(read("writeups/meta/writeup-images.json"))) {
    if (!existsSync(resolve(ROOT, dest))) continue; // the content-index job copies a new one in
    assert.match(webpSize(resolve(ROOT, dest)), /^[1-9]\d*x[1-9]\d*$/, dest);
  }
});

console.log(`\n${passed} writeup checks passed`);
