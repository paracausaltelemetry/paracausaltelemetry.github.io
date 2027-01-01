// Bitboard (/bitboard/): the figure at the top, the map, and the address of the page. The sums are
// in table.js and model.js, and the five converters are in tools.js: this only draws. What is
// typed stays in this browser. It goes in the address after the #, which is never sent anywhere.
import { initCommandPalette } from "../js/command-palette.js?v=search27";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { LIMIT, block, described, holding, judge, naming, readTyped, spot, sums, told, unpackRoutes } from "./table.js?v=bb18";
import { Misread, write as address } from "./model.js?v=bb18";
import { $, answers, button, h, tools } from "./tools.js?v=bb18";

initTheme();
initSiteHeader();
initCommandPalette();

const at = (name) => new URL(`${name}?v=bb18`, import.meta.url);
const files = new Map();
let names = {}, typed = readTyped($("typed").value), routes = [], asked = 0;
const nameOf = (owner) => naming(names)(owner);

async function routesFor({ version, value, other, parts }) {
  const first = Number(value >> 24n);
  if (version === 6 || other !== undefined || parts || !first || first > 223) return [];
  if (!files.has(first)) files.set(first, fetch(at(`routes/${first}.bin`)).then(async (got) => (got.ok ? unpackRoutes(new Uint8Array(await got.arrayBuffer()), first) : [])));
  return holding(await files.get(first), value);
}

/* ---------- the figure ---------- */
// Under the address, its 32 bits, or the 32 hex digits of an IPv6 one.
const digitsOf = (value) => (typed.version === 6 ? value.toString(16) : value.toString(2)).padStart(32, "0");
function numbers(value, other) {
  const six = typed.version === 6, row = h("div", { class: `cut-row${six ? " is-six" : ""}` }), bits = h("div", { class: "cut-row cut-bits" }), each = six ? 4 : 1, width = six ? 16 : 8;
  for (let i = six ? 7 : 3; i >= 0; i--) { const part = value >> BigInt(i * width) & (1n << BigInt(width)) - 1n; row.append(h("span", { class: "cut-number" }, six ? part.toString(16) : String(part))); }
  [...digitsOf(value)].forEach((digit, i) => bits.append(h("span", { class: `${(i + 1) * each <= typed.prefix ? "is-front" : ""}${other !== undefined && digit !== digitsOf(other)[i] ? " is-other" : ""}` }, digit)));
  return [row, bits];
}
const bar = (kind, words, from, to) => h("li", { class: kind }, h("span", { class: "cut-words" }, words), h("div", { class: "cut-bar", style: { "--from": from, "--to": to } }));
function drawBoard() {
  const { version, value, other, prefix } = typed, best = routes.at(-1), pair = other !== undefined, verdict = judge(typed, routes, nameOf), of = version === 6 ? 128 : 32;
  $("digits").replaceChildren(...numbers(value, other), ...(pair ? numbers(other, value).reverse() : []));
  const list = routes.map((one) => bar(one === best ? "is-best" : "", [h("b", {}, names[one.owner] ?? `AS${one.owner}`), ` ${block(value, one.length)}`], 0, one.length));
  if (best && best.length < LIMIT[4]) list.push(bar("is-room", "Room for somebody more exact", best.length, LIMIT[4]));
  if (!pair) list.push(bar(`is-cut is-${verdict.state}`, `A route for ${block(value, prefix, version)}`, 0, prefix));
  $("bars").replaceChildren(...list);
  $("board").style.setProperty("--cut", prefix); $("board").style.setProperty("--of", of);
  $("cut").max = of; $("cut").value = prefix; $("cut").setAttribute("aria-valuetext", `after ${prefix} bits`);
  $("grip").textContent = `/${prefix}`;
  $("verdict").textContent = verdict.words;
}
// A network cut up, or a range: to scale, then one to a line.
function drawParts() {
  const list = described(typed), most = Number(list.reduce((top, one) => (one.size > top ? one.size : top), 0n));
  const strip = list.map((one) => h("i", { class: one.spare ? "is-spare" : "", style: { "flex-grow": Math.max(Number(one.size) / most, 0.004) } }));
  const rows = list.map((one, i) => h("li", { class: one.spare ? "is-spare" : "", onpointerenter: () => strip[i].classList.add("is-lit"), onpointerleave: () => strip[i].classList.remove("is-lit") }, button(one.name, "block", "cut-copy"), h("span", {}, one.ends), h("span", {}, one.need ? `${one.need} machines, in room for ${one.room}` : one.spare ? `Spare, with room for ${one.room}` : typed.how === "range" ? `${one.many} address${one.many === "1" ? "" : "es"}` : `Room for ${one.room}`)));
  $("parts").replaceChildren(h("div", { class: "cut-strip", "aria-hidden": "true" }, strip), h("ul", { class: "cut-pieces" }, rows), h("p", {}, button("Copy the whole list", "list of blocks", "cut-see", list.map((one) => one.name).join("\n"))));
}
function draw() {
  const { said, crux, calm } = told(typed, routes, nameOf), cut = Boolean(typed.parts);
  $("said").textContent = said; $("crux").textContent = crux; $("crux").classList.toggle("is-calm", calm);
  $("board").hidden = $("verdict").hidden = cut; $("parts").hidden = !cut; $("sums").hidden = typed.how === "range";
  if (cut) drawParts(); else drawBoard();
  answers("sums", sums(typed));
  mark();
}
async function look() {
  const mine = ++asked, got = await routesFor(typed);
  if (mine === asked) { routes = got; draw(); }
}
const stale = (on) => { for (const id of ["board", "parts", "verdict", "sums"]) $(id).classList.toggle("is-stale", on); };
let unread = false; // what is in the box could not be read
async function read(loud) {
  try { typed = readTyped($("typed").value); unread = false; stale(false); await look(); } catch (wrong) { if (!(wrong instanceof Misread)) throw wrong; unread = true; asked++; $("said").textContent = loud ? `cannot be read. ${wrong.message}` : ""; $("crux").textContent = ""; stale(true); }
}
const fit = () => { $("typed").style.width = `${Math.max(13, $("typed").value.length + 1)}ch`; };
const write = (words) => { $("typed").value = words; fit(); };
const keep = (words) => encodeURIComponent(words.trim()).replace(/%20/g, "+").replace(/%(2F|3A|2C)/g, (code) => decodeURIComponent(code));
const note = () => remember(`#subnet=${keep($("typed").value)}`);
$("typed").addEventListener("input", () => { fit(); read(false); note(); });
// Leaving the box only says what is wrong. Drawing again would take away the answer being pressed.
$("typed").addEventListener("change", () => { if (unread) read(true); });
$("typed").addEventListener("keydown", (event) => { if (event.key === "Enter") read(true); });
$("cut").addEventListener("input", () => {
  typed = { ...typed, prefix: Number($("cut").value) };
  write(`${address(typed.value, typed.version)}/${typed.prefix}${typed.other === undefined ? "" : `, ${address(typed.other, typed.version)}`}`);
  draw(); note();
});
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Words in the text that put something in the figure, or in one of the converters.
document.addEventListener("click", (event) => {
  const ask = event.target.closest("[data-ask]"); if (!ask) return;
  const tool = tools[ask.dataset.in], place = tool ? tool.figure : $("subnet");
  if (tool) { tool.open(ask.dataset.ask); tool.show(); } else { write(ask.dataset.ask); read(true); note(); }
  place.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
});

/* ---------- the map ---------- */
const canvas = $("map"), pen = canvas.getContext("2d"), back = new Map();
let squares = null;
for (let i = 0; i < 65536; i++) { const [x, y] = spot(i); back.set(y * 256 + x, i); }
const colour = (name) => { const dot = h("canvas").getContext("2d", { willReadFrequently: true }); dot.fillStyle = getComputedStyle(document.body).getPropertyValue(name).trim(); dot.fillRect(0, 0, 1, 1); return dot.getImageData(0, 0, 1, 1).data; };
function paint() {
  if (!squares) return;
  const red = colour("--signal"), ink = colour("--text"), ground = colour("--bg"), picture = pen.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const long = squares[back.get(i)] / 10, full = long >= 23.5, over = full ? ink : red;
    const much = full ? 0.9 : long ? 0.1 + 0.9 * Math.min(1, (LIMIT[4] - long) / 15) ** 1.35 : 0;
    for (let c = 0; c < 3; c++) picture.data[i * 4 + c] = ground[c] + (over[c] - ground[c]) * much;
    picture.data[i * 4 + 3] = 255;
  }
  pen.putImageData(picture, 0, 0);
}
function mark() {
  $("here").hidden = typed.version === 6; if (typed.version === 6) return;
  const [x, y] = spot(Number(typed.value >> 16n)); $("here").style.left = `${((x + 0.5) / 256) * 100}%`; $("here").style.top = `${((y + 0.5) / 256) * 100}%`;
}
const under = (event) => { const box = canvas.getBoundingClientRect(), on = (where, from, size) => Math.min(255, Math.max(0, Math.floor(((where - from) / size) * 256))); return back.get(on(event.clientY, box.top, box.height) * 256 + on(event.clientX, box.left, box.width)); };
canvas.addEventListener("pointermove", (event) => {
  if (!squares) return;
  const where = under(event), long = squares[where] / 10;
  $("point").textContent = `${where >> 8}.${where & 255}.0.0/16. ${long ? `The longest routes here are /${Math.round(long)} on average.` : "Nobody announces any of it."}`;
});
canvas.addEventListener("click", (event) => { const where = under(event); write(`${where >> 8}.${where & 255}.0.1`); read(true); note(); });
new IntersectionObserver(async ([seen], watch) => { if (!seen.isIntersecting) return; watch.disconnect(); squares = new Uint8Array(await (await fetch(at("map.bin"))).arrayBuffer()); paint(); }, { rootMargin: "600px" }).observe(canvas);
new MutationObserver(paint).observe(document.body, { attributes: true, attributeFilter: ["class"] });

/* ---------- the address of the page ---------- */
// #number=443 opens the numbers with 443 in the box. The older addresses still work.
let saving = 0;
function remember(hash) { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", hash), 250); }
const FIRST = { same: "192.168.10.77/26, 192.168.10.200", split: "10.20.0.0/24 for 50, 20, 10, 2", range: "10.0.0.5 to 10.0.0.20" };
const older = (id, words) => { const sizes = id === "split" && /^(.+\/\d+):([\d,]+)$/.exec(words); return sizes ? `${sizes[1]} into ${sizes[2].split(",").map((one) => `/${one}`).join(", ")}` : words; };
function arrive() {
  const [, id, rest] = /^#([a-z]+)(?:=(.*))?$/s.exec(location.hash) ?? []; if (!id) return;
  let words = ""; try { words = decodeURIComponent(rest ?? ""); } catch { /* a broken address: open the page as it was */ }
  if (words.length > 2000) words = "";
  if (tools[id]) { if (words) tools[id].open(words); $(id).scrollIntoView(); } else if (id === "subnet" || FIRST[id]) { const ask = older(id, words.replaceAll("+", " ")) || FIRST[id]; if (ask) { write(ask); read(true); } $("subnet").scrollIntoView(); }
}
for (const tool of Object.values(tools)) tool.changed = remember;
window.addEventListener("hashchange", arrive);

names = await (await fetch(at("names.json"))).json();
fit(); await look(); arrive();
document.querySelector(".cut").classList.add("cut-ready");
