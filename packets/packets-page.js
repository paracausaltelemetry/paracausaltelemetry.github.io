// Packets (/packets/): the live figure. A page is opened, and every page that could look the same from
// outside is lit. The sums are in weigh.js, and the two tools further down in tools.js.
import { initCommandPalette } from "../js/command-palette.js?v=search27";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { $, changed, h, open } from "./tools.js?v=pk15";
import { cost, fits, packets, padded, unpack } from "./weigh.js?v=pk15";

initTheme(); initSiteHeader(); initCommandPalette();

/* ---------- the address of the page ---------- */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let saving = 0;
changed.to = (hash) => { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", hash), 250); };
// #follow was a drawing that is gone. What each machine on the way can read is now in the packet reader.
function arrive() { const [, id, rest = ""] = /^#(read|fit|follow)(?:[-=](.*))?$/.exec(location.hash) ?? []; if (!id) return; if (id === "follow") open.read(rest.includes("vpn") ? "vpn" : rest.includes("https") ? "page" : "http"); else open[id](rest); $(id === "fit" ? "fit" : "read-tool").scrollIntoView(); }
window.addEventListener("hashchange", arrive); arrive();
// A link in the text that is pressed twice changes nothing in the address, so open it again here.
document.addEventListener("click", (event) => { const link = event.target.closest?.("a.seal-see"); if (link && link.hash === location.hash) arrive(); });

const n = (count) => count.toLocaleString("en-GB");
const ROOM = 1460, WRAP = 26, STEPS = [1, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192], ROWS = 4;
const list = await fetch(new URL("pages.json?v=pk15", import.meta.url)).then((answer) => (answer.ok ? answer.json() : null)).catch(() => null);
if (!list) { $("much").textContent = "The list of pages did not arrive, so the drawing is missing. Load this page again to get it."; document.body.classList.add("pk-ready"); throw new Error("packets: pages.json did not arrive"); }
const pages = unpack(list);
let walk = [pages.findIndex((page) => page.path === "/conditions/asthma/")], block = 1, now = [];

/* ---------- the words ---------- */
const seen = (id) => padded(pages[id].size, block);
function say() {
  const last = pages[walk.at(-1)], many = now.length, one = walk.length === 1;
  const sizes = walk.map((id) => n(seen(id))), WORDS = ["two", "three", "four", "five", "six", "seven", "eight", "nine"], counted = (k) => WORDS[k - 2] ?? n(k);
  $("then").textContent = one ? "." : walk.length === 2 ? `, then ${last.title}.` : `, follow ${counted(walk.length - 1)} links, and end up at ${last.title}.`;
  $("said").textContent = one ? `Nobody on the way can read it, but everybody on the way can see that it is ${block > 1 ? "sent as " : ""}${sizes[0]} bytes${block > 1 ? "" : " long"}.` : walk.length === 2 ? `All that shows is ${sizes[0]} bytes, then ${sizes[1]}.` : `All that shows is ${counted(walk.length)} lengths.`;
  $("crux").textContent = many === 1 ? (one ? "No other page on the site is." : "Only one page on the site can be where you are now.") : one ? (many === 2 ? "One other page is too." : `So are ${n(many - 1)} other pages.`) : many === 2 ? "You could be on either of two pages." : `You could be on any of ${n(many)} pages.`;
  $("crux").classList.toggle("is-calm", many > 1);
  $("first").value = pages[walk[0]].title; fit();
  return last;
}
const fit = () => { if (!CSS.supports("field-sizing", "content")) $("first").style.width = `${Math.max(6, $("first").value.length + 1)}ch`; };

/* ---------- what is opened, and what goes down the line ---------- */
function strip(id) {
  const { size } = pages[id], sent = seen(id), { full, last } = packets(sent, ROOM), all = [...Array(full).fill(ROOM), last]; let left = size;
  return h("li", {}, h("span", { class: "seal-name" }, pages[id].title), h("div", { class: "seal-sent" }, h("span", {}, n(sent + WRAP)), h("div", { class: "seal-strip", "aria-hidden": "true" }, all.map((bytes) => { const real = Math.min(bytes, Math.max(0, left)); left -= bytes; return h("i", { style: { "flex-grow": bytes, "--real": `${(real / bytes) * 100}%` } }); }), h("i", { class: "is-room", style: { "flex-grow": Math.max(0, 12 * ROOM - sent) } }))));
}
function trail(last) {
  const on = last.links.filter((id) => id !== walk.at(-2)).slice(0, 9);
  $("next").replaceChildren(...(on.length ? [h("p", {}, `${walk.length === 1 ? last.title : "That page"} links to ${last.links.length > 9 ? "these, among others" : "these"}. Open one:`), h("ul", {}, on.map((id) => h("li", {}, h("button", { type: "button", class: "seal-see", onclick: () => go([...walk, id]) }, pages[id].title))))] : [h("p", {}, "This page links to no other on the site.")]));
  $("back").hidden = walk.length === 1;
  $("filler").hidden = block === 1;
  $("line").replaceChildren(...walk.slice(-ROWS).map(strip));
}

/* ---------- the hill: every page on the site, in order of length ---------- */
const canvas = $("hill"), pen = canvas.getContext("2d");
const LOW = 4000, HIGH = 14000, order = pages.map((page) => page.id).sort((a, b) => pages[a].size - pages[b].size);
let wide = 0, tall = 0, cell = 4, spots = new Float32Array(pages.length * 2), from = spots.slice(), began = 0, moving = 0, hovered = -1;
const x = (size) => ((Math.min(size, HIGH) - LOW) / (HIGH - LOW)) * wide;
function gather(step) { const groups = new Map(); for (const id of order) { const at = Math.ceil(Math.min(pages[id].size, HIGH) / step); if (!groups.has(at)) groups.set(at, []); groups.get(at).push(id); } return groups; }
const narrow = () => (HIGH - LOW) / Math.floor(wide / cell);
function place() {
  const step = Math.max(block, narrow()), groups = gather(step);
  const next = new Float32Array(pages.length * 2);
  for (const [at, ids] of groups) {
    const left = Math.max(0, x((at - 1) * step)), right = Math.min(wide, x(at * step)), gap = block > step - 1 && right - left > 12 ? 3 : 0, columns = Math.max(1, Math.round((right - left - gap) / cell)), rows = Math.ceil(ids.length / columns);
    ids.forEach((id, i) => { next[id * 2] = left + Math.floor(i / rows) * cell; next[id * 2 + 1] = tall - ((i % rows) + 1) * cell; });
  }
  return next;
}
const ink = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
function paint(time = performance.now()) {
  const along = calm.matches || time === Infinity ? 1 : Math.min(1, (time - began) / 520), ease = 1 - (1 - along) ** 3, target = spots, at = (i) => from[i] + (target[i] - from[i]) * ease;
  const lit = new Set(now), size = cell - 1, me = walk.at(-1), alone = now.length === 1;
  pen.clearRect(0, 0, wide, tall + 2);
  pen.fillStyle = ink("--text"); pen.globalAlpha = 0.3;
  for (let id = 0; id < pages.length; id++) if (!lit.has(id)) pen.fillRect(at(id * 2), at(id * 2 + 1), size, size);
  pen.globalAlpha = 1; pen.fillStyle = ink(alone ? "--signal" : "--text");
  for (const id of lit) pen.fillRect(at(id * 2), at(id * 2 + 1), size, size);
  const [px, py] = [at(me * 2), at(me * 2 + 1)];
  pen.strokeStyle = ink(alone ? "--signal" : "--text"); pen.lineWidth = 2; pen.strokeRect(px - 3, py - 3, size + 6, size + 6);
  if (hovered >= 0) pen.strokeRect(at(hovered * 2) - 3, at(hovered * 2 + 1) - 3, size + 6, size + 6);
  if (along < 1) moving = requestAnimationFrame(paint); else { moving = 0; from = target.slice(); }
}
const repaint = () => { if (!moving) paint(Infinity); };
function settle(move = true) { if (moving) cancelAnimationFrame(moving); moving = 0; const next = place(); from = move ? spots.slice() : next.slice(); spots = next; began = performance.now(); paint(); }
function measure() {
  wide = canvas.clientWidth; tall = canvas.clientHeight; cell = 9; while (cell > 2 && Math.max(...[...gather(narrow()).values()].map((ids) => ids.length)) * cell > tall - 6) cell--; const scale = devicePixelRatio || 1;
  canvas.width = wide * scale; canvas.height = (tall + 2) * scale; pen.setTransform(scale, 0, 0, scale, 0, 0); settle(false);
}
const under = (event) => { const box = canvas.getBoundingClientRect(), [mx, my] = [event.clientX - box.left, event.clientY - box.top]; let best = -1, near = 14 ** 2; for (let id = 0; id < pages.length; id++) { const far = (spots[id * 2] + 1.5 - mx) ** 2 + (spots[id * 2 + 1] + 1.5 - my) ** 2; if (far < near) [near, best] = [far, id]; } return best; };
const REST = "Each square is one page. Point at one to see which, or press it to open it.";
canvas.addEventListener("pointermove", (event) => { const id = under(event); if (id === hovered) return; hovered = id; $("point").textContent = id < 0 ? REST : `${pages[id].title}: ${n(pages[id].size)} bytes${block > 1 ? `, sent as ${n(seen(id))}` : ""}.`; repaint(); });
canvas.addEventListener("pointerleave", () => { hovered = -1; $("point").textContent = REST; repaint(); });
canvas.addEventListener("click", (event) => { const id = under(event); if (id >= 0) go([id]); });

/* ---------- moving about ---------- */
function go(next, move = false) { walk = next; now = fits(pages, walk, block); trail(say()); if (move) settle(); else repaint(); }
function pad(to) { block = to; $("pad").value = STEPS.indexOf(to); const extra = cost(pages, block) * 100; $("much").textContent = block === 1 ? "Nothing is added. This is how the site is today." : `Every page is filled up to the next ${n(block)} bytes, which adds ${extra < 1 ? extra.toFixed(1) : Math.round(extra)}% to what the site sends.`; $("pad").setAttribute("aria-valuetext", block === 1 ? "no padding" : `${n(block)} bytes`); go(walk, true); }
$("pad").max = STEPS.length - 1;
$("pad").addEventListener("input", () => pad(STEPS[Number($("pad").value)]));
$("back").addEventListener("click", () => go(walk.slice(0, 1)));
document.addEventListener("click", (event) => { const ask = event.target.closest("[data-walk], [data-pad]"); if (!ask) return; if (ask.dataset.walk) walk = ask.dataset.walk.split(" ").map((path) => pages.findIndex((page) => page.path === path)); pad(Number(ask.dataset.pad ?? block)); $("figure").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); });

/* ---------- picking a page by name ---------- */
let found = [], chosen = -1;
const choices = $("found"), box = $("first");
function close() { found = []; chosen = -1; choices.hidden = true; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); }
function search() {
  const words = box.value.trim().toLowerCase(); fit(); if (!words) return close();
  const rank = (page) => { const title = page.title.toLowerCase(); return title === words ? 0 : title.startsWith(words) ? 1 : title.includes(` ${words}`) ? 2 : title.includes(words) ? 3 : 9; };
  found = pages.filter((page) => rank(page) < 9).sort((a, b) => rank(a) - rank(b) || a.title.length - b.title.length).slice(0, 7); chosen = found.length ? 0 : -1; show();
}
function show() {
  choices.replaceChildren(...(found.length ? found.map((page, i) => h("li", { role: "option", id: `found-${i}`, "aria-selected": String(i === chosen), onpointerdown: (event) => { event.preventDefault(); pick(i); } }, page.title, pages.some((other) => other !== page && other.title === page.title) ? h("small", {}, page.path) : null)) : [h("li", { role: "option", "aria-disabled": "true", "aria-selected": "false" }, "No page has that in its title.")]));
  choices.hidden = false; box.setAttribute("aria-expanded", "true"); if (chosen >= 0) box.setAttribute("aria-activedescendant", `found-${chosen}`);
}
function pick(i) { const page = found[i]; close(); if (page) { go([page.id]); box.blur(); } }
box.addEventListener("focus", () => box.select());
box.addEventListener("input", search);
box.addEventListener("keydown", (event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { if (!found.length) return; event.preventDefault(); chosen = (chosen + (event.key === "ArrowDown" ? 1 : found.length - 1)) % found.length; show(); } else if (event.key === "Enter") pick(Math.max(0, chosen)); else if (event.key === "Escape") { close(); box.value = pages[walk[0]].title; fit(); } });
box.addEventListener("blur", () => { close(); box.value = pages[walk[0]].title; fit(); });

new ResizeObserver(() => { if (canvas.clientWidth !== wide) measure(); }).observe(canvas);
new MutationObserver(repaint).observe(document.body, { attributes: true, attributeFilter: ["class"] });
measure(); pad(1); document.body.classList.add("pk-ready");
