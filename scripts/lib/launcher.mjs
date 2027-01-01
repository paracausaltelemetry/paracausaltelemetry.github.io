// The homepage launcher: a board of small windows, one per app, in three groups:
// things to play, things to use, and drawings of how things work. Breakpoint's six tracks share one wide tile.
// build-breakpoint.mjs writes the markup into index.html, and what the scripts
// need (level names, a small world map) into
// breakpoint/launcher.json. js/launcher.js adds progress, js/launcher-views.js
// draws the windows, and launcher.css has the looks. It all works as plain links.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Heatmap's questions live in activity/quiz.js, so the totals are counted there.
export const heatmapParts = (root) => {
  const quiz = readFileSync(resolve(root, "activity/quiz.js"), "utf8");
  const parts = [...quiz.matchAll(/\{ n: \d, key: "(\w+)", title: "([^"]+)".*/g)].map(([line, key, title]) => ({ key, title, total: line.split('"prompt":').length - 1 }));
  if (parts.length !== 3 || parts.some((p) => !p.total)) throw new Error("activity/quiz.js: could not count the Heatmap questions");
  return [...parts, { key: "pt_heatmap_matrix", title: "Assess", total: 1 }];
};

export const outbreakList = (root) => JSON.parse(readFileSync(resolve(root, "outbreaks/content/exhibits.json"), "utf8")).exhibits.map((e) => [e.id, e.name]);

// Space desk's land outline at one cell for every three degrees, a string of
// 0s and 1s per row from 84 north to 57 south: enough for a map this small.
export const LAND = { cols: 120, north: 84, south: -57 };
const smallLand = (root) => {
  const { cols, rows } = JSON.parse(readFileSync(resolve(root, "space-desk/land.json"), "utf8"));
  const out = [];
  for (let lat = LAND.north - 1.5; lat > LAND.south; lat -= 3) {
    const runs = rows[Math.floor((90 - lat) / 180 * rows.length)];
    out.push(Array.from({ length: LAND.cols }, (_, c) => { const at = (c + 0.5) / LAND.cols * cols; return runs.some((start, i) => i % 2 === 0 && at >= start && at < runs[i + 1]) ? 1 : 0; }).join(""));
  }
  return { ...LAND, rows: out };
};

export const launcherData = (root, tracks, heatmap, outbreaks) => ({
  tracks: Object.fromEntries(tracks.map((t) => [t.id, t.levels.map((l) => [l.id, l.title])])),
  heatmap,
  outbreaks,
  land: smallLand(root)
});

// Languages on the left, everything else on the right.
const TRACKS = [["python", "from your first script"], ["warmups", "two-minute puzzles"], ["bash", "from your first command"], ["hunts", "find the flaw"], ["powershell", "from your first cmdlet"], ["cases", "work an incident"]];

// The script in Breakpoint's window. js/launcher-views.js steps through it.
const CODE = ["fails = {}", "for line in log:", "    if \"Failed\" in line:", "        ip = line.split()[-1]", "        fails[ip] = fails.get(ip, 0) + 1", "print(max(fails, key=fails.get))"];
const colour = (line) => esc(line).replace(/&quot;.*?&quot;/g, "<i>$&</i>").replace(/\b(for|in|if|print)\b(?![^<]*<\/i>)/g, "<b>$1</b>");

// The bingo window's card: not the day's own, so it gives nothing away. The
// first three are marked and the fourth is being called.
const CARD = [[443], [22, "is-marked"], [53], [445, "is-marked"], [25], [80, "is-marked"], [21], [3389], [23]];

const meter = `<span class="launch-meter" aria-hidden="true"></span>`;
const canvas = (view) => `<div class="launch-view" data-view="${view}" aria-hidden="true"><canvas></canvas></div>`;

export const renderLauncher = (tracks, heatmap, outbreaks, bingo) => {
  const levels = tracks.reduce((sum, t) => sum + t.levels.length, 0);
  const tasks = heatmap.reduce((sum, part) => sum + part.total, 0);

  const game = ({ id, name, href, note, total, unit, view }) => `<li class="launch-tile" id="launch-${id}">
                ${view}
                <div class="launch-words">
                  <h4><a class="launch-open" href="${href}" data-launch="${id}" data-unit="${unit}">${esc(name)}</a></h4>
                  <p class="launch-note">${esc(note)}</p>
                  <p class="launch-foot"><span class="launch-count">${total} ${unit}</span><span class="launch-verb" aria-hidden="true">Play</span></p>
                  ${meter}
                </div>
              </li>`;

  const search = ({ action, id, label, placeholder, button }) => `<form class="launch-find" action="${action}" method="get" role="search">
                    <label class="visually-hidden" for="${id}">${label}</label>
                    <input id="${id}" name="q" type="search" autocomplete="off" placeholder="${placeholder}" />
                    <button type="submit">${button}</button>
                  </form>`;

  const tool = ({ id, name, href, note, verb, more, form = "" }) => `<li class="launch-tile" id="launch-${id}">
                ${canvas(id)}
                <div class="launch-words">
                  <h4><a class="launch-open" href="${href}">${esc(name)}</a></h4>
                  <p class="launch-note">${esc(note)}</p>${form ? `
                  ${form}` : ""}
                  <p class="launch-foot">${more ? `<a class="launch-more" href="${more[0]}">${more[1]}</a>` : ""}<span class="launch-verb" aria-hidden="true">${verb}</span></p>
                </div>
              </li>`;

  return `<div class="launch" id="launcher">
            <a class="launch-resume" id="launch-resume" href="/breakpoint/" hidden><span class="launch-resume-words">Where you left off <strong></strong></span><span class="launch-verb" aria-hidden="true">Continue</span></a>
            <h3 id="launch-play">Games and activities</h3>
            <ul class="launch-board launch-board-play" aria-labelledby="launch-play">
              <li class="launch-tile launch-tile-wide" id="launch-breakpoint">
                <div class="launch-view launch-code" data-view="code" aria-hidden="true">
                  <ol>${CODE.map((line, i) => `<li${i === 4 ? ' class="is-stop is-here"' : ""}><code>${colour(line)}</code></li>`).join("")}</ol>
                  <p class="launch-value">fails = {"203.0.113.9": 1}</p>
                </div>
                <div class="launch-words">
                  <h4><a class="launch-open" href="/breakpoint/">Breakpoint</a></h4>
                  <p class="launch-note">${levels} security puzzles in Python, Bash and PowerShell. Your code runs in the browser.</p>
                  <ul class="launch-tracks">
                    ${TRACKS.map(([id, hint]) => {
                      const t = tracks.find((track) => track.id === id);
                      const unit = t.unit ? "steps" : "levels";
                      return `<li><a href="/breakpoint/#${id}" data-launch="${id}" data-unit="${unit}"><span class="launch-track">${esc(t.name)}</span> <span class="launch-hint">${hint}</span> <span class="launch-count">${t.levels.length} ${unit}</span>${meter}</a></li>`;
                    }).join("\n                    ")}
                  </ul>
                  <p class="launch-foot"><a class="launch-more" href="/breakpoint/manual/">Field manual</a><a class="launch-more" href="/breakpoint/#play">Playground</a><span class="launch-verb" aria-hidden="true">Play</span></p>
                </div>
              </li>
              ${[
                { id: "bingo", name: "Ports bingo", href: "/breakpoint/bingo/", note: "Hear the port, mark the service. Everyone gets the same new card each day.", total: 4, unit: "levels", view: `<div class="launch-view launch-bingo" data-view="bingo" aria-hidden="true"><p>Port <strong>3389</strong></p><ol>${CARD.map(([port, marked]) => `<li data-port="${port}"${marked ? ` class="${marked}"` : ""}>${esc(bingo.find((p) => p.port === port).name)}</li>`).join("")}</ol></div>` },
                { id: "heatmap", name: "Operation Heatmap", href: "/activity/", note: "Find one person from what they post, then expose the crew behind them. All of it is fictional.", total: tasks, unit: "tasks", view: canvas("heatmap") },
                { id: "outbreaks", name: "Outbreaks", href: "/outbreaks/", note: "A malware museum. Set off famous infections, then stop each one the way it was really stopped.", total: outbreaks.length, unit: "outbreaks", view: canvas("outbreaks") }
              ].map(game).join("\n              ")}
            </ul>
            <h3 id="launch-use">Utilities</h3>
            <ul class="launch-board launch-board-use" aria-labelledby="launch-use">
              ${[
                { id: "internet-weather", name: "Internet weather", href: "/internet-weather/", note: "What is offline, under attack and being scanned today, on one live map.", verb: "Open the map", more: ["/internet-weather/#scans", "See the scans"] },
                { id: "space-desk", name: "Space desk", href: "/space-desk/", note: "Every working satellite, where it is now, and twelve with a security story.", verb: "Open the globe", more: ["/space-desk/#sky", "See your sky"] },
                { id: "watchfloor", name: "Watchfloor", href: "/watchfloor/", note: "Flaws under attack, new critical CVEs and the latest threat research.", verb: "Open", more: ["/watchfloor/wall/", "Wall screen"], form: search({ action: "/watchfloor/", id: "watchfloor-q", label: "Look up a CVE or a product", placeholder: "CVE or product", button: "Look up" }) },
                { id: "observer", name: "Observer", href: "/observer/", note: "Look up ports, Windows events, ATT&CK techniques and artefacts.", verb: "Open", form: search({ action: "/observer/", id: "observer-q", label: "Search Observer", placeholder: "Port or event", button: "Search" }) },
                { id: "bitboard", name: "Bitboard", href: "/bitboard/", note: "Who any address belongs to, and how to cut a network up. Then hex, Base64, sizes, timestamps and permissions.", verb: "Open the board", more: ["/bitboard/#time", "Convert a timestamp"] }
              ].map(tool).join("\n              ")}
            </ul>
            <h3 id="launch-how">How it works</h3>
            <ul class="launch-board launch-board-how" aria-labelledby="launch-how">
              ${[
                { id: "packets", name: "Packets", href: "/packets/", note: "Nobody on the way can read a sealed page, but they can all see how long it is, and that is often enough to name it. Then take a packet apart, byte by byte.", verb: "Weigh one", more: ["/packets/#read-own", "Paste a packet"] },
                { id: "certificates", name: "Certificates", href: "/certificates/", note: "A web site's certificate can be cancelled, and Chrome will most likely go on accepting it. See what six programs did with 106 of them, then read one of your own.", verb: "See who looks", more: ["/certificates/#read-own", "Paste a certificate"] },
                { id: "quantum", name: "Quantum", href: "/quantum/", note: "It tries every answer at once and can only tell you one. See how it breaks a small key all the same, why AES is safe, and who has changed their locks.", verb: "Take a look", more: ["/quantum/#do", "What to change"] },
                { id: "linux", name: "Inside Linux", href: "/linux/", note: "Sign in to a small server, run something, and watch what starts, what it may open and what gets written down.", verb: "Open it up", more: ["/linux/#logs", "Follow a log"] },
                { id: "windows", name: "Inside Windows", href: "/windows/", note: "Start up an office computer, open something you should not have, and see who may open what and which parts the logs miss.", verb: "Open it up", more: ["/windows/#logs", "Follow a record"] },
                { id: "signing-in", name: "Signing in", href: "/signing-in/", note: "Sign in with a password, a code, a passkey or Kerberos, then put a thief in the middle. See what they get, and how long it goes on working.", verb: "Follow one", more: ["/signing-in/#read-own", "Paste a token"] },
                { id: "signals", name: "Invisible signals", href: "/signals/", note: "Turn a dial from a door badge to a satellite, and see what each signal gives away. Then jam GPS, or lead it into a river.", verb: "Turn the dial", more: ["/signals/#read-own", "Paste an aircraft's message"] },
                { id: "vms-and-containers", name: "VMs and containers", href: "/vms-and-containers/", note: "Two apps share one computer, and somebody breaks into one. See what stands between them, and which ways out work.", verb: "Compare them", more: ["/vms-and-containers/#container-docker", "Build a container"] },
                { id: "active-directory", name: "Active Directory", href: "/active-directory/", note: "Look round a company's list as three of its people, and see who can change what. Then follow a thief up it, and cut them off.", verb: "Look round", more: ["/active-directory/#way", "Follow the way up"] },
                { id: "dns", name: "DNS", href: "/dns/", note: "CERN can answer for the World Health Organization. See who could forge a name, who could take it down, and why helping one makes the other worse.", verb: "Look one up", more: ["/dns/#thirty", "Thirty names, measured"] },
                { id: "cloud", name: "The cloud", href: "/cloud/", note: "Amazon last edited this policy in 2018, and it allows more than twice as much now. See what a star lets in, and what you can still be sure of.", verb: "See what it allows", more: ["/cloud/#live", "Try a policy of your own"] },
                { id: "web-pages", name: "Web pages", href: "/web-pages/", note: "Watch one come together, file by file. Then change the price before you send it, and see what the page next door can do.", verb: "Open a page", more: ["/web-pages/#says", "Read a site's headers"] }
              ].map(tool).join("\n              ")}
            </ul>
          </div>`;
};
