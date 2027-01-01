// The live figure on /dns/: who a name rests on, and what happens if one of them lies or goes
// quiet. The sums are in reason.js and the asking in walk.js. This only draws and fetches.
import { walk, isGlued, ROOT } from "./walk.js?v=dn5";
import { canForge, canLose, forgedZones, foundZones, serversOf, shareForged, wayTo, isForged, openZone } from "./reason.js?v=dn5";
import { runs } from "./who-runs.js?v=dn5";
import { initCommandPalette } from "../js/command-palette.js?v=search25";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";

initTheme();
initSiteHeader();
initCommandPalette();

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...inside) => {
  const made = Object.assign(document.createElement(tag), props);
  made.append(...inside.filter((one) => one !== null && one !== undefined));
  return made;
};
const tree = $("tree");
const sky = tree.querySelector("svg");
const list = tree.querySelector("ol");
const V = "dn5";
let measured = new Map();
let day = "";
let graph = null;
let who = "CERN";
let lies = true;
let turn = 0;

/* ---------- words ---------- */
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const num = (count) => WORDS[count] ?? String(count);
const Num = (count) => num(count).replace(/^./, (first) => first.toUpperCase());
function odds(share) {
  if (share > 0.995) return "every fresh lookup";
  if (share < 0.005) return "fewer than one fresh lookup in 200";
  for (const of of [2, 3, 4, 5, 6, 7, 8, 9, 10]) for (let some = 1; some < of; some++) if (Math.abs(some / of - share) < 0.012) return `about ${num(some)} fresh ${some === 1 ? "lookup" : "lookups"} in ${num(of)}`;
  return share > 0.1 ? `about ${Math.round(share * 100)} fresh lookups in 100` : `about one fresh lookup in ${Math.round(1 / share)}`;
}
const zoneWord = (name) => (name.includes(".") ? name : `.${name}`);

/* ---------- rows ---------- */
// Zones of one operator that sit side by side and lead nowhere else are drawn as one row.
function rowsOf(one) {
  const under = (name) => one.zones.filter((zone) => zone.parent === name);
  const rows = [];
  const leaves = (zone) => one.path.filter((name, k) => one.homes[k] === zone.name);
  const add = (zone, deep) => {
    const own = leaves(zone);
    const itself = own.includes(zone.name);
    rows.push({ zones: [zone], deep, label: zone.name === ROOT ? "the root" : zone.name, name: itself });
    for (const name of own) if (name !== zone.name) rows.push({ zones: [zone], deep: deep + 1, label: name, name: true, leaf: true });
    const packs = new Map();
    for (const child of under(zone.name)) {
      const alone = new Set(child.servers.map(runs));
      const key = !under(child.name).length && !leaves(child).length && alone.size === 1 ? [...alone][0] : child.name;
      packs.set(key, [...(packs.get(key) ?? []), child]);
    }
    for (const [key, pack] of packs) {
      if (pack.length === 1) add(pack[0], deep + 1);
      else rows.push({ zones: pack, deep: deep + 1, label: `${pack.length} zones of ${key}'s`, small: pack.map((child) => child.name.split(".")[0]).join(", ") });
    }
  };
  add(one.zones.find((zone) => zone.name === ROOT), 0);
  return rows;
}

function drawTree() {
  const bad = (host) => runs(host) === who;
  const forged = lies ? forgedZones(graph, bad) : new Map();
  const found = lies ? null : foundZones(graph, bad);
  const rows = rowsOf(graph);
  tree.classList.toggle("is-quiet", !lies);
  list.replaceChildren(...rows.map((row) => {
    const names = row.zones.map((zone) => zone.name);
    const servers = row.leaf || row.zones[0].name === ROOT ? [] : row.zones.flatMap((zone) => zone.servers);
    const line = h("li", {}, h("span", { className: "rest-zone" }, row.label, row.small ? h("small", { textContent: ` ${row.small}` }) : null),
      h("span", { className: "rest-boxes" }, ...servers.map((host) => h("i", { title: `${host}, ${runs(host)}`, className: bad(host) ? "is-theirs" : "" }))));
    line.dataset.deep = row.deep;
    line.style.setProperty("--deep", row.deep);
    line.classList.toggle("is-name", Boolean(row.name));
    line.classList.toggle("is-false", names.some((name) => forged.has(name)));
    line.classList.toggle("is-lost", Boolean(found) && names.every((name) => !found.has(name)));
    return line;
  }));
  // A bow joins two rows when finding the first means finding the second: a server's name, or an alias.
  const rowOf = (name, leaf) => rows.findIndex((row) => (leaf ? row.name && row.label === leaf : !row.leaf && row.zones.some((zone) => zone.name === name)));
  const bows = new Map();
  for (const zone of graph.zones) for (const host of zone.servers) {
    if (zone.name === ROOT || isGlued(zone, host) || graph.homeOf[host] === zone.name) continue;
    const [from, to] = [rowOf(zone.name), rowOf(graph.homeOf[host])];
    if (from !== to) bows.set(`${from}-${to}`, { from, to, wrong: forged.has(graph.homeOf[host]) && forged.has(zone.name), off: Boolean(found) && !found.has(graph.homeOf[host]) });
  }
  for (let k = 1; k < graph.path.length; k++) { const [from, to] = [rowOf(null, graph.path[k - 1]), rowOf(null, graph.path[k])]; if (from >= 0 && to >= 0 && from !== to) bows.set(`${from}-${to}`, { from, to, wrong: forged.has(graph.homes[k]), off: Boolean(found) && !found.has(graph.homes[k]) }); }
  const wide = tree.clientWidth;
  const room = wide < 520 ? 56 : 150;
  tree.style.setProperty("--bows", `${room + 10}px`);
  const mid = [...list.children].map((line) => line.offsetTop + line.offsetHeight / 2);
  const longest = Math.max(1, ...[...bows.values()].map((bow) => Math.abs(bow.from - bow.to)));
  sky.replaceChildren(...[...bows.values()].sort((a, b) => a.wrong - b.wrong).map((bow) => {
    const reach = room * (0.25 + 0.75 * Math.sqrt(Math.abs(bow.from - bow.to) / longest)) * 1.3;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const x = wide - room;
    path.setAttribute("d", `M${x} ${mid[bow.from]}C${x + reach} ${mid[bow.from]} ${x + reach} ${mid[bow.to]} ${x} ${mid[bow.to]}`);
    path.setAttribute("class", `${bow.wrong ? "is-false" : ""} ${bow.off ? "is-off" : ""}`);
    return path;
  }));
}

/* ---------- what it comes to ---------- */
function drawWords() {
  const bad = (host) => runs(host) === who;
  const servers = serversOf(graph);
  const everyone = [...new Set(servers.map(runs))].sort((a, b) => a.localeCompare(b));
  const forge = new Set(canForge(graph, runs));
  const lose = new Set(canLose(graph, runs));
  $("servers").textContent = servers.length;
  $("people").textContent = everyone.length === 1 ? "one organisation" : `${num(everyone.length)} organisations`;
  $("forge").textContent = forge.size === everyone.length ? (forge.size === 1 ? "It" : "Any one of them") : Num(forge.size) + " of them";
  $("lose").textContent = lose.size === 0 ? "None of them alone could" : lose.size === 1 ? `Only ${[...lose][0]} could` : `${Num(lose.size)} of them could each`;
  $("who").replaceChildren(...everyone.map((name) => {
    const share = shareForged(graph, (host) => runs(host) === name);
    const button = h("button", { type: "button", onclick: () => { who = name; draw(); } }, h("b", { textContent: name }),
      h("span", { className: forge.has(name) ? "is-forge" : "is-no", textContent: forge.has(name) ? (share > 0.995 ? "all" : share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`) : "none" }),
      h("span", { className: lose.has(name) ? "" : "is-no", textContent: lose.has(name) ? "lost" : "still up" }));
    button.setAttribute("aria-pressed", String(name === who));
    return h("li", {}, button);
  }));
  $("act-who").textContent = who;
  $("act-lies").setAttribute("aria-pressed", String(lies));
  $("act-quiet").setAttribute("aria-pressed", String(!lies));

  const name = graph.start;
  const at = wayTo(graph, runs, who);
  const zone = at && graph.zones.find((one) => one.name === at.zone);
  const theirs = zone ? zone.servers.filter(bad).length : 0;
  const part = zone ? `${who} runs ${theirs === zone.servers.length ? (theirs === 1 ? "the only server" : `all ${num(theirs)} servers`) : `${num(theirs)} of the ${num(zone.servers.length)} servers`} for ${zoneWord(at.zone)}.` : "";
  const side = at?.way.findLast((step) => step.by !== "above");
  const reason = side ? `${part} That matters here because ${side.by} is a server for ${zoneWord(side.zone)}, and its address has to be looked up.` : part;
  if (lies) {
    const sure = isForged(graph, bad, { checked: true });
    $("then").replaceChildren(h("p", { textContent: `${name} can be forged, in ${odds(shareForged(graph, bad))}. ${reason}` }),
      h("p", { textContent: sure ? `Checking signatures would not help, because ${openZone(graph)} is unsigned.` : "A resolver that checks signatures would throw the answer away." }));
  } else {
    $("then").replaceChildren(h("p", { textContent: lose.has(who) ? `${name} cannot be found. ${reason}` : `${name} can still be found. ${reason}` }),
      h("p", { textContent: lose.has(who) ? "Resolvers go on repeating the answers they already have until those run out." : "Resolvers try another server, and nobody sees more than a short delay." }));
  }
  for (const row of document.querySelectorAll("[data-name]")) row.closest("tr")?.classList.toggle("is-here", row.dataset.name === name);
}
function draw() { drawWords(); drawTree(); }

/* ---------- asking ---------- */
async function askGoogle(name, type) {
  const reply = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, { referrerPolicy: "no-referrer" });
  const body = await reply.json();
  return { status: body.Status, records: (body.Answer ?? []).map(({ name: owner, type: kind, data }) => ({ name: owner, type: kind, data })) };
}
const SAID = { "no-such-name": "There is no such name.", "too-many": "That name leads to more servers than this page will follow." };
async function look(typed, { quiet = false } = {}) {
  const name = typed.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/\.$/, "");
  const mine = ++turn;
  if (!/^(?=.{3,253}$)([a-z0-9_-]{1,63}\.)+[a-z0-9-]{2,63}$/.test(name)) { $("note").textContent = "Type a name such as www.example.org."; return; }
  let next = measured.get(name);
  $("note").textContent = next ? `As measured on ${day}.` : "Asking…";
  try {
    next ??= await walk(name, askGoogle, { onStep: (_, __, count) => { if (mine === turn) $("note").textContent = `Asking. ${count} questions so far.`; } });
  } catch (error) {
    if (mine === turn) $("note").textContent = `${SAID[error.message] ?? "The resolver could not be reached, so only the thirty measured names will work."} The map still shows ${graph.start}.`;
    return;
  }
  if (mine !== turn) return;
  if (!measured.has(name)) $("note").textContent = `Looked up just now, with ${next.queries} questions.`;
  graph = next;
  // The name goes after the #, so that what is on the screen can be sent to somebody. It is never sent anywhere from there.
  if (!quiet) history.replaceState(null, "", `#${name}`);
  $("name").value = name;
  fit();
  const outsiders = canForge(graph, runs).map((one) => [one, wayTo(graph, runs, one)]).sort((a, b) => b[1].way.length - a[1].way.length);
  who = name === "www.who.int" ? "CERN" : outsiders[0][0];
  draw();
}

const fit = () => { $("name").style.width = `${Math.max(9, $("name").value.length * 0.88 + 1)}ch`; };
$("name").addEventListener("input", fit);
const data = await (await fetch(`/dns/measured.json?v=${V}`)).json();
measured = new Map(data.names.map((one) => [one.start, one]));
day = new Date(data.measured).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
$("ask").addEventListener("submit", (event) => { event.preventDefault(); look($("name").value); });
$("act-lies").addEventListener("click", () => { lies = true; draw(); });
$("act-quiet").addEventListener("click", () => { lies = false; draw(); });
document.addEventListener("click", (event) => { const to = event.target.closest("[data-name]"); if (to) { look(to.dataset.name); if (to.closest("table")) $("live").scrollIntoView({ block: "start" }); } });
new ResizeObserver(() => graph && drawTree()).observe(tree);

// A name in the address is drawn at once if it has been measured. Any other waits for its reader to
// press the button, because asking means telling Google.
async function fromAddress() {
  const name = decodeURIComponent(location.hash.slice(1)).toLowerCase();
  if (!name.includes(".")) return false;
  if (measured.has(name)) { await look(name, { quiet: true }); return true; }
  if (!graph) await look("www.who.int", { quiet: true });
  $("name").value = name.slice(0, 253);
  fit();
  $("note").textContent = `The map shows ${graph.start}. Press the button to look up ${$("name").value}.`;
  return true;
}
window.addEventListener("hashchange", fromAddress);
if (!(await fromAddress())) {
  await look("www.who.int", { quiet: true });
  // The figure has just grown above whatever heading the address asked for.
  if (location.hash) $(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}
document.documentElement.classList.add("rest-ready");
