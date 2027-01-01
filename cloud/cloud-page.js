// The live figure on /cloud/: what a policy allowed when it was written, and what it allows now.
// The counting is in drift.js and the places of the squares in field.js. This only draws.
import { asLines, copyAfter, covered, growth, readPolicy, since, unpack } from "./drift.js?v=cl8";
import { blocksOf, layOut, placeOf, squareAt } from "./field.js?v=cl8";
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";

initTheme();
initSiteHeader();
initCommandPalette();

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...inside) => { const made = Object.assign(document.createElement(tag), props); made.append(...inside.filter((one) => one !== null && one !== undefined)); return made; };
const s = (tag, props = {}, text = "") => { const made = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [key, value] of Object.entries(props)) made.setAttribute(key, value); made.textContent = text; return made; };
const V = new URL(import.meta.url).searchParams.get("v");
const get = async (file) => (await fetch(`/cloud/${file}?v=${V}`)).json();
const n = (count) => count.toLocaleString("en-GB");
const long = (day) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const still = matchMedia("(prefers-reduced-motion: reduce)");

const START = "AmazonEC2FullAccess";
const canvas = $("field");
const pen = canvas.getContext("2d");
let dates = [];
let actions = [];
let whole = null; // every action, once anything but the first policy has been asked for
let policies = null;
let one = { name: START, edited: "2018-11-27", policy: null };
let written = "2018-11-27";
let allowed = [];
let counts = [];
let laid = null;
let shown = Infinity; // how far the filling-in has got, as a place in dates
let running = 0;
let pointed = null;

const days = (day) => Math.round((Date.parse(day) - Date.parse(dates[0])) / 864e5);
const dayAt = (count) => new Date(Date.parse(dates[0]) + count * 864e5).toISOString().slice(0, 10);
const copy = () => copyAfter(dates, written);
const denies = () => one.policy.effect === "Deny";

/* ---------- the squares ---------- */
function colours() {
  const style = getComputedStyle(canvas);
  const read = (name) => style.getPropertyValue(name).trim();
  return { text: read("--text"), muted: read("--muted"), red: read("--signal"), soft: style.color };
}
function place() {
  const width = canvas.clientWidth;
  laid = layOut(blocksOf(allowed), width, innerWidth < 640 ? 460 : 540);
  const ratio = Math.min(3, devicePixelRatio || 1);
  canvas.style.height = `${laid.height}px`;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(laid.height * ratio);
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
}
function drawField() {
  const ink = colours();
  const from = copy();
  pen.clearRect(0, 0, canvas.width, canvas.height);
  for (const block of laid.blocks) {
    const then = block.actions.filter((each) => each.first <= from).length;
    const sofar = block.actions.filter((each) => each.first <= Math.max(from, shown)).length;
    pen.font = `600 15px ${getComputedStyle(document.body).fontFamily}`;
    pen.fillStyle = ink.text;
    pen.fillText(block.title, 0, block.label);
    const at = pen.measureText(block.title).width + 10;
    pen.font = `400 15px ${getComputedStyle(document.body).fontFamily}`;
    pen.fillStyle = ink.muted;
    const words = then === block.actions.length ? n(then) : `${n(sofar)}, ${n(sofar - then)} of them new`;
    if (at + pen.measureText(words).width <= canvas.clientWidth) pen.fillText(words, at, block.label);
    block.actions.forEach((each, k) => {
      const fresh = each.first > from;
      if (fresh && each.first > shown) return;
      const [x, y] = placeOf(laid, block, k);
      pen.fillStyle = fresh ? (denies() ? ink.text : ink.red) : ink.soft;
      pen.fillRect(x, y, laid.side, laid.side);
      if (each === pointed) { pen.strokeStyle = ink.text; pen.lineWidth = 2; pen.strokeRect(x - 2, y - 2, laid.side + 4, laid.side + 4); }
    });
  }
}

/* ---------- the line under them: how many it allowed on any day ---------- */
const PAD = 14;
function drawTime() {
  const svg = $("time");
  const width = svg.clientWidth, tall = 92, floor = 70;
  const last = days(dates.at(-1));
  const x = (day) => PAD + (days(day) / last) * (width - PAD * 2);
  const most = Math.max(1, counts.at(-1));
  const y = (count) => floor - (count / most) * (floor - 12);
  const from = copy();
  const end = Math.min(dates.length - 1, Math.max(from, shown));
  const points = dates.slice(0, end + 1).map((day, k) => [x(day), y(counts[k])]);
  const at = Math.max(PAD, x(written));
  const line = (list) => list.map(([a, b], k) => `${k ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("");
  const level = y(counts[from]);
  const later = points.slice(from);
  const years = Array.from({ length: 7 }, (_, k) => 2020 + k).filter((_, k) => width > 560 || k % 2 === 0);
  svg.setAttribute("viewBox", `0 0 ${width} ${tall}`);
  svg.replaceChildren(
    s("path", { class: "is-old", d: `${line(points)}L${points.at(-1)[0]} ${floor}L${PAD} ${floor}Z` }),
    later.length > 1 ? s("path", { class: denies() ? "is-new is-deny" : "is-new", d: `${line(later)}L${later.at(-1)[0]} ${level}L${later[0][0]} ${level}Z` }) : s("g"),
    s("path", { class: "is-floor", d: `M${PAD} ${floor}H${width - PAD}` }),
    ...years.map((year) => s("text", { x: x(`${year}-01-01`).toFixed(1), y: tall - 4, "text-anchor": "middle" }, String(year))),
    s("path", { class: "is-handle", d: `M${at} 4V${floor}` }), s("circle", { class: "is-grip", cx: at, cy: floor, r: 8 }));
}

/* ---------- the words ---------- */
function drawWords() {
  const from = copy();
  const fresh = counts.at(-1) - counts[from];
  const does = denies() ? "refuse" : "allow";
  const real = one.edited && written === one.edited;
  const b = (words) => h("b", { textContent: words });
  const things = (count) => (count === 1 ? "action" : "actions");
  $("said").replaceChildren(...(real
    ? ["was last edited on ", b(long(written)), `. It ${does}s `, b(n(counts.at(-1))), ` ${things(counts.at(-1))} now, and `]
    : ["if written on ", b(long(written)), `, would ${does} `, b(n(counts.at(-1))), ` ${things(counts.at(-1))} now, and `]), ...(fresh ? ["at most ", b(n(counts[from])), " of them are that old."] : ["all of them may be that old."]));
  $("crux").textContent = !fresh ? "Nothing has been added since." : `The other ${n(fresh)} ${real ? (fresh === 1 ? "was" : "were") : "would have been"} ${denies() ? "kept out" : "let in"} without an edit.`;
  $("crux").classList.toggle("is-calm", !fresh || denies());
  $("allow").setAttribute("aria-pressed", String(!denies()));
  $("deny").setAttribute("aria-pressed", String(denies()));
  $("written").setAttribute("aria-valuetext", long(written));
  canvas.setAttribute("aria-label", `${n(counts.at(-1))} squares, one for each action this policy ${does}s. ${n(fresh)} came after ${long(written)}.`);
  $("names-of").textContent = fresh ? `Read the names of the ${n(fresh)}` : "There are no new names to read";
  if (!pointed) tellNothing();
  drawList();
}
const LEVEL = { r: "It only reads.", w: "It can change things.", p: "It manages permissions.", u: "Amazon does not say what kind it is." };
const was = (each) => (each.first === 0 ? `on the list by ${long(dates[0])}` : `first seen on the list of ${long(dates[each.first])}`);
function tellNothing() { $("point").textContent = `One square for each action. ${counts.at(-1) === counts[copy()] ? "None came" : `The ${denies() ? "stronger" : "red"} ones came`} after that date. Point at one for its name.`; }
function tell(each) {
  if (each === pointed) return;
  pointed = each;
  if (each) $("point").replaceChildren(h("code", { textContent: each.name }), ` was ${was(each)}. ${LEVEL[each.level]}`); else tellNothing();
  drawField();
}
const MOST = 600;
function drawList() {
  if (!$("list").parentElement.open) return;
  const fresh = since(allowed, copy()).sort((a, b) => b.first - a.first || a.name.localeCompare(b.name));
  const groups = new Map();
  for (const each of fresh.slice(0, MOST)) groups.set(each.first, [...(groups.get(each.first) ?? []), each.name]);
  $("list").replaceChildren(...[...groups].flatMap(([at, names]) => [h("h3", { textContent: `On the list by ${long(dates[at])}` }), h("p", {}, ...names.flatMap((name, k) => [k ? ", " : "", h("code", { textContent: name })]))]),
    ...(fresh.length > MOST ? [h("p", { textContent: `And ${n(fresh.length - MOST)} older ones.` })] : []));
}

/* ---------- changing it ---------- */
function draw() { drawWords(); drawField(); drawTime(); }
function stop() { cancelAnimationFrame(running); running = 0; shown = Infinity; }
// Time runs once from the day it was written to now, and the squares arrive as they did.
function play() {
  stop();
  const from = copy();
  const last = dates.length - 1;
  if (still.matches || from >= last || counts[from] === counts[last]) { draw(); return; }
  const began = performance.now();
  drawWords();
  const step = (time) => {
    const done = Math.max(0, Math.min(1, (time - began) / 2400)); // a frame's time can be a little before the click
    const day = dayAt(days(dates[from]) + done * (days(dates[last]) - days(dates[from])));
    const next = dates.findLastIndex((date) => date <= day);
    if (next !== shown) { shown = next; drawField(); drawTime(); }
    if (done < 1) running = requestAnimationFrame(step); else { stop(); drawField(); drawTime(); }
  };
  shown = from;
  drawField();
  drawTime();
  running = requestAnimationFrame(step);
}
function count() {
  allowed = covered(actions, one.policy);
  counts = growth(allowed, dates.length);
  pointed = null;
  place();
}
async function everything() {
  whole ??= get("actions.json").then((data) => { actions = unpack(data); });
  await whole;
}
const say = (words) => { $("problem").textContent = words ? `${words} ` : ""; $("patterns").toggleAttribute("aria-invalid", Boolean(words)); };

async function pick(name, { quiet = false } = {}) {
  policies ??= get("policies.json").then((data) => data.policies);
  const list = await policies;
  const found = list.find((each) => each.name.toLowerCase() === name.trim().toLowerCase());
  if (!found) { say(`“${name.trim().slice(0, 60)}” is not one of the ${list.length} that have grown.`); return false; }
  if (found.name !== START) await everything();
  const lines = asLines(found);
  one = { name: found.name, edited: found.edited, policy: readPolicy(lines) };
  written = found.edited;
  $("name").value = found.name;
  $("patterns").value = lines;
  $("written").value = Math.max(0, days(written));
  say("");
  fit();
  count();
  play();
  if (!quiet) history.replaceState(null, "", `#${found.name}`);
  return true;
}
let waiting = 0;
function typed() {
  clearTimeout(waiting);
  waiting = setTimeout(async () => {
    const policy = readPolicy($("patterns").value);
    if (policy.wrong) { say(policy.wrong); return; }
    await everything();
    if (written < dates[0]) written = dates[0];
    one = { name: "", edited: "", policy };
    $("name").value = "";
    say(policy.notes.join(" "));
    fit();
    stop();
    count();
    draw();
    if (location.hash) history.replaceState(null, "", location.pathname);
  }, 350);
}
const fit = () => { $("name").style.width = `${Math.max(11, $("name").value.length * 0.92 + 1.5)}ch`; };
const effect = (to) => { one.policy.effect = to; stop(); draw(); };

const first = await get("first.json");
dates = first.dates;
actions = unpack(first);
one.policy = readPolicy($("patterns").value);
$("name").placeholder = "Your policy";
$("written").max = days(dates.at(-1));
$("written").value = 0;
$("patterns").addEventListener("input", typed);
$("allow").addEventListener("click", () => effect("Allow"));
$("deny").addEventListener("click", () => effect("Deny"));
$("written").addEventListener("input", (event) => { stop(); written = dayAt(Number(event.target.value)); if (Number(event.target.value) === 0 && one.edited && one.edited < dates[0]) written = one.edited; draw(); });
$("name").addEventListener("focus", async () => {
  if ($("names").childElementCount) return;
  policies ??= get("policies.json").then((data) => data.policies);
  $("names").replaceChildren(...(await policies).map((each) => h("option", { value: each.name })));
});
$("name").addEventListener("input", fit);
$("name").addEventListener("change", () => $("name").value.trim() && pick($("name").value));
$("name").addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); $("name").blur(); } });
$("list").parentElement.addEventListener("toggle", drawList);
const where = (event) => { const box = canvas.getBoundingClientRect(); const each = squareAt(laid, event.clientX - box.left, event.clientY - box.top); return each && each.first <= Math.max(copy(), shown) ? each : null; };
canvas.addEventListener("pointermove", (event) => tell(where(event)));
canvas.addEventListener("pointerdown", (event) => tell(where(event)));
canvas.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && tell(null));
document.addEventListener("click", (event) => {
  const to = event.target.closest("[data-policy], [data-effect]");
  if (!to) return;
  $("live").scrollIntoView({ block: "start" });
  if (to.dataset.policy) pick(to.dataset.policy); else effect(to.dataset.effect);
});
for (const root of [document.documentElement, document.body]) new MutationObserver(() => laid && (drawField(), drawTime())).observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
let wide = 0;
new ResizeObserver(() => { if (!laid || canvas.clientWidth === wide) return; wide = canvas.clientWidth; place(); drawField(); drawTime(); }).observe(canvas);

fit();
count();
wide = canvas.clientWidth;
const asked = decodeURIComponent(location.hash.slice(1));
const heading = asked && document.getElementById(asked);
if (asked && !heading && asked !== START) { if (!(await pick(asked, { quiet: true }))) draw(); } else if (heading) { draw(); heading.scrollIntoView({ behavior: "instant" }); } else {
  // The squares start to arrive once there is somebody to see them.
  if (!still.matches) shown = copy();
  draw();
  if (!still.matches) new IntersectionObserver((seen, watcher) => { if (seen.some((each) => each.isIntersecting)) { watcher.disconnect(); if (shown !== Infinity && !running) play(); } }, { threshold: 0.3 }).observe(canvas);
}
window.addEventListener("hashchange", () => { const name = decodeURIComponent(location.hash.slice(1)); if (name && !document.getElementById(name)) pick(name, { quiet: true }); });
document.documentElement.classList.add("star-ready");
