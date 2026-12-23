// The homepage launcher: Breakpoint's tracks, ports bingo, Operation Heatmap,
// Outbreaks, Internet weather, Space desk, Watchfloor and Observer in one
// panel, in two groups: things to play and things to use. build-breakpoint.mjs
// writes the markup into index.html and the level names js/launcher.js needs into
// breakpoint/launcher.json.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// The first of the utilities. Everything before it is a game or an activity.
const USE_FROM = "internet-weather";
const ORDER = ["cases", "hunts", "warmups", "python", "bash", "powershell"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Heatmap's questions live in activity/quiz.js, so the totals are counted there.
export const heatmapParts = (root) => {
  const quiz = readFileSync(resolve(root, "activity/quiz.js"), "utf8");
  const parts = [...quiz.matchAll(/\{ n: \d, key: "(\w+)", title: "([^"]+)".*/g)].map(([line, key, title]) => ({ key, title, total: line.split('"prompt":').length - 1 }));
  if (parts.length !== 3 || parts.some((p) => !p.total)) throw new Error("activity/quiz.js: could not count the Heatmap questions");
  return [...parts, { key: "pt_heatmap_matrix", title: "Assess", total: 1 }];
};

export const outbreakList = (root) => JSON.parse(readFileSync(resolve(root, "outbreaks/content/exhibits.json"), "utf8")).exhibits.map((e) => [e.id, e.name]);

export const launcherData = (tracks, heatmap, outbreaks) => ({
  tracks: Object.fromEntries(tracks.map((t) => [t.id, t.levels.map((l) => [l.id, l.title])])),
  heatmap,
  outbreaks
});

const progress = (total, unit) => `<div class="launch-bar" style="--n:${total}" aria-hidden="true"></div>
                <p class="launch-status">${total} ${unit}</p>`;

export const renderLauncher = (tracks, heatmap, outbreaks) => {
  const items = ORDER.map((id) => {
    const t = tracks.find((track) => track.id === id);
    const unit = t.unit ? "steps" : "levels";
    return {
      id, name: t.name, unit, count: `${t.levels.length} ${unit}`, kicker: "Breakpoint, the coding game", blurb: t.blurb,
      body: `${progress(t.levels.length, unit)}
                <div class="launch-actions"><a class="action primary" data-go href="/breakpoint/#${id}">Start</a><a class="action secondary" href="/breakpoint/manual/">Field manual</a></div>`
    };
  });
  const total = heatmap.reduce((sum, part) => sum + part.total, 0);
  const searchForm = ({ action, id, label, placeholder, button }) => `<form class="observer-launch" action="${action}" method="get" role="search">
                  <label class="observer-launch-label" for="${id}">${label}</label>
                  <div class="observer-launch-row">
                    <input class="observer-launch-input" id="${id}" name="q" type="search" autocomplete="off" placeholder="${placeholder}&hellip;" />
                    <button class="action primary" type="submit">${button}</button>
                  </div>
                </form>`;
  items.push({
    id: "bingo", name: "Ports bingo", unit: "levels", count: "4 levels", kicker: "Breakpoint, the coding game",
    blurb: "Hear the port, mark the service. Four levels, from nine easy squares to control systems against the clock.",
    body: `${progress(4, "levels")}
                <div class="launch-actions"><a class="action primary" data-go href="/breakpoint/bingo/">Start</a></div>`
  }, {
    id: "heatmap", name: "Operation Heatmap", unit: "tasks", count: `${total} tasks`, kicker: "OSINT exercise",
    blurb: "Find one person from what they post, then expose the crew behind them. Everyone in it is fictional.",
    body: `${progress(total, "tasks")}
                <div class="launch-actions"><a class="action primary" data-go href="/activity/">Start</a></div>`
  }, {
    id: "outbreaks", name: "Outbreaks", unit: "outbreaks", count: `${outbreaks.length} outbreaks`, kicker: "Malware museum",
    blurb: "Set off famous infections, from Cascade's falling letters to WannaCry, then stop each one the way it was really stopped.",
    body: `${progress(outbreaks.length, "outbreaks")}
                <div class="launch-actions"><a class="action primary" data-go href="/outbreaks/">Start</a></div>`
  }, {
    id: "internet-weather", name: "Internet weather", unit: "", count: "live", kicker: "Outages and attacks",
    blurb: "What is offline, what is under attack and what is being scanned today, on one live map.",
    body: `<div class="launch-actions"><a class="action primary" href="/internet-weather/">Open the map</a><a class="action secondary" href="/internet-weather/#scans">See the scans</a></div>`
  }, {
    id: "space-desk", name: "Space desk", unit: "", count: "live", kicker: "Satellites",
    blurb: "Every working satellite, where it is now, and twelve with a security story. See which ones are above your city.",
    body: `<div class="launch-actions"><a class="action primary" href="/space-desk/">Open the globe</a><a class="action secondary" href="/space-desk/#sky">See your sky</a></div>`
  }, {
    id: "watchfloor", name: "Watchfloor", unit: "", count: "live", kicker: "Threat intelligence",
    blurb: "Vulnerabilities under attack, new critical CVEs and the latest threat research, refreshed through the day.",
    body: searchForm({ action: "/watchfloor/", id: "watchfloor-q", label: "Look up a CVE or a product", placeholder: "CVE-2024-3400, Fortinet", button: "Look up" }) + `
                <div class="launch-actions"><a class="action secondary" href="/watchfloor/wall/">Open the wall screen</a></div>`
  }, {
    id: "observer", name: "Observer", unit: "", count: "search", kicker: "Reference search",
    blurb: "Look up ports, services, Windows events, ATT&CK techniques and artefacts.",
    body: searchForm({ action: "/observer/", id: "observer-q", label: "Search Observer", placeholder: "Port 445, T1110, event 4625", button: "Search" })
  });

  const use = items.findIndex((i) => i.id === USE_FROM);
  const groups = [["play", "Games and activities", items.slice(0, use)], ["use", "Utilities", items.slice(use)]];
  return `<div class="launch" id="launcher">
            <div class="launch-list">
              ${groups.map(([key, name, list]) => `<p class="launch-group-name" id="launch-group-${key}">${name}</p>
              <div class="launch-group" aria-labelledby="launch-group-${key}">
                ${list.map((i) => `<a id="launch-tab-${i.id}" href="#launch-${i.id}" data-launch="${i.id}" data-unit="${i.unit}"><span>${esc(i.name)}</span> <span class="launch-count">${i.count}</span></a>`).join("\n                ")}
              </div>`).join("\n              ")}
            </div>
            <div class="launch-panels">
              ${items.map((i) => `<div class="launch-panel" id="launch-${i.id}" aria-labelledby="launch-tab-${i.id}">
                <p class="launch-kicker">${esc(i.kicker)}</p>
                <h3>${esc(i.name)}</h3>
                <p class="launch-blurb">${esc(i.blurb)}</p>
                ${i.body}
              </div>`).join("\n              ")}
            </div>
          </div>`;
};
