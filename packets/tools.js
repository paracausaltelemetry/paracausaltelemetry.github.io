// Packets' two tools: take a packet apart, and what the labels cost. The sums and the words are in
// read.js and fit.js: this only draws. A pasted packet stays in this browser and out of the address.
import { EXAMPLES } from "./build.js?v=pk16";
import { TUNNELS, Unfit, answers, fit, readBytes, says, sum } from "./fit.js?v=pk16";
import { Misread, commas, pairs, read, startOf, tape, unpaste } from "./read.js?v=pk16";

export const $ = (id) => document.getElementById(id);
export const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, one] of Object.entries(value)) node.style.setProperty(name, one); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false)); return node;
};
const many = (n, word) => `${commas(n)} ${word}${n === 1 ? "" : "s"}`;

/* ---------- copying an answer ---------- */
let quiet = 0;
async function copy(node, value, name) {
  const say = $("copied"); clearTimeout(quiet); for (const one of document.querySelectorAll(".is-copied")) one.classList.remove("is-copied");
  try { await navigator.clipboard.writeText(value); } catch { say.textContent = "Copying is blocked here. Select the text instead."; return; }
  node.classList.add("is-copied"); say.textContent = `Copied: ${name}.`; quiet = setTimeout(() => { say.textContent = ""; node.classList.remove("is-copied"); }, 1800);
}
const copier = (name, value) => { const node = h("button", { type: "button", class: "seal-copy", "aria-label": `Copy, ${name}: ${value}`, onclick: () => copy(node, value, name) }, value); return node; };

/* ---------- take one apart ---------- */
const SHOWN = 8, side = matchMedia("(min-width: 64rem)"), words = h("div", { class: "seal-told", "aria-live": "polite" });
let doc, rows = [], cells = [], held = 0, told = -1, which = "page", mine = "";
export const changed = { to: () => {} };

const field = (f) => h("div", {}, h("p", { class: "seal-big" }, h("b", {}, f.name), " ", f.bits === 1 ? null : f.shown || "(blank)"), h("p", {}, f.about), [["Wireshark", f.ws], ["tcpdump", f.dump]].filter(([, filter]) => filter).map(([name, filter]) => h("p", { class: "seal-find" }, h("span", {}, name), copier(`the ${name} filter`, filter))));
// The bits of a piece that holds several fields, a full square for each one that is on.
const bits = ({ fields }) => h("p", { class: "seal-bits", "aria-hidden": "true" }, fields.map((f) => h("span", {}, h("span", {}, Array.from({ length: f.bits }, (_, i) => h("i", { class: doc.bytes[(f.from + i) >> 3] >> (7 - ((f.from + i) % 8)) & 1 ? "is-on" : "" }))), h("small", {}, f.short))));
function tell(at) {
  if (at === told) return; told = at; const { piece } = cells[at], bytes = doc.bytes.slice(piece.from, piece.to);
  words.replaceChildren(piece.fields.length > 1 ? bits(piece) : "", ...piece.told.map(field), piece.off.length ? h("p", { class: "seal-dim" }, `Not set: ${piece.off.join(", ")}.`) : "", bytes.length > SHOWN && !piece.sealed ? h("p", { class: "seal-dim" }, h("code", {}, pairs(bytes.slice(0, 256)).join(" "), bytes.length > 256 ? " …" : "")) : "");
  cells.forEach(({ node }, i) => node.classList.toggle("is-lit", i === at));
}
// Beside the packet where there is room. On a phone, under the line that the piece is in, without moving it.
function dock() {
  const { node } = cells[held]; if (side.matches) { $("read-apart").append(words); return; }
  const before = node.getBoundingClientRect().top; words.remove(); const line = cells.filter((one) => one.node.parentNode === node.parentNode && one.node.offsetTop === node.offsetTop).at(-1).node; line.after(words); const moved = node.getBoundingClientRect().top - before;
  if (Math.abs(moved) > 1 && told >= 0 && document.activeElement === node) scrollBy({ top: moved, behavior: "instant" });
}
function hold(at, focus = false) { held = at; cells.forEach(({ node }, i) => { node.setAttribute("aria-pressed", String(i === at)); node.tabIndex = i === at ? 0 : -1; }); if (focus) cells[at].node.focus({ preventScroll: side.matches }); tell(at); dock(); }

// Only a mouse that moves is pointing: after a link the page scrolls, and a still one may be over anything.
const cell = (piece, row) => {
  const at = cells.length, bytes = doc.bytes.slice(piece.from, piece.to), node = h("button", { type: "button", class: `seal-piece${row.sealed ? " is-sealed" : ""}`, "aria-pressed": "false", "aria-label": `${piece.name}: ${piece.says}`, onclick: () => hold(at, true), onpointermove: (event) => { if (event.pointerType === "mouse" && side.matches && (event.movementX || event.movementY)) tell(at); } },
    h("code", {}, row.sealed ? " " : `${pairs(bytes.slice(0, SHOWN)).join(" ")}${bytes.length > SHOWN ? " …" : ""}`), h("span", {}, piece.name), h("b", {}, piece.says));
  cells.push({ node, piece: { ...piece, sealed: row.sealed }, row }); return node;
};
function lay(bytes, { start = "ethernet", ours = true, want, look = [] } = {}) {
  doc = read(bytes, { start, made: ours }); rows = tape(doc); cells = []; told = -1; words.remove();
  $("read-tape").replaceChildren(...rows.map((row) => h("div", { class: "seal-label", role: "group", "aria-label": `${row.name}, ${row.line}` }, h("p", {}, h("b", {}, row.name), ` ${many(row.size, "byte")}. `, h("span", {}, row.what)), h("div", {}, row.pieces.map((piece) => cell(piece, row))))));
  const on = (id, name) => cells.findIndex((one) => one.row.id === id && (!name || one.piece.fields.some((f) => f.name === name))), sealed = rows.filter((row) => row.sealed).reduce((sum, row) => sum + row.size, 0);
  const first = want && want !== look[0] ? on(want) : on(...look); hold(first >= 0 ? first : Math.max(0, on(["tcp", "udp", "icmp", "icmpv6", "arp"].find((id) => on(id) >= 0))));
  $("read-said").textContent = ours ? (sealed ? `Anybody it passes can read ${commas(bytes.length - sealed)} of its ${commas(bytes.length)} bytes, and the rest is sealed.` : `Anybody it passes can read every one of its ${bytes.length} bytes.`) : `It is ${many(bytes.length, "byte")} long${sealed ? `, and ${commas(sealed)} of them are sealed` : ""}. ${doc.note}`.trim();
}
function paste() {
  mine = $("read-bytes").value; const stuck = (say) => { $("read-apart").classList.toggle("is-stuck", Boolean(say)); if (say) $("read-said").textContent = say; };
  if (!mine.trim()) { stuck("Paste one below."); return; }
  try { const bytes = unpaste(mine); lay(bytes, { start: startOf(bytes), ours: false }); stuck(""); } catch (error) { if (!(error instanceof Misread)) throw error; stuck(error.message); }
}
function take(id, want) {
  const one = EXAMPLES.find((example) => example.id === id); which = one ? id : "own"; $("read-which").value = which; $("read-own").hidden = Boolean(one); $("read-apart").classList.remove("is-stuck");
  if (one) lay(one.bytes, { look: one.look, want }); else { if (!doc) lay(EXAMPLES[0].bytes, { look: EXAMPLES[0].look }); paste(); }
}
$("read-which").addEventListener("change", (event) => { take(event.target.value); if (which === "own") $("read-bytes").focus(); changed.to(`#read-${which}`); });
$("read-bytes").addEventListener("input", paste);
$("read-tape").addEventListener("pointerleave", () => { if (side.matches) tell(held); });
$("read-tape").addEventListener("keydown", (event) => { const at = cells.findIndex(({ node }) => node === document.activeElement), next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: cells.length - 1 }[event.key]; if (at < 0 || next === undefined) return; event.preventDefault(); if (cells[next]) hold(next, true); });
new ResizeObserver(() => { if (cells.length) dock(); }).observe($("read-apart"));
take("page");

/* ---------- what the labels cost ---------- */
const MOST = 6; let now = { mtu: 1500, six: false, tunnel: "none", size: 4000 };
const wide = (box) => { if (!CSS.supports("field-sizing", "content")) box.style.width = `${Math.max(3, box.value.length + 1)}ch`; };
function cost(quietly) {
  for (const id of ["fit-size", "fit-mtu"]) wide($(id));
  now = { mtu: readBytes($("fit-mtu").value), size: readBytes($("fit-size").value), six: $("fit-six").value === "6", tunnel: $("fit-tunnel").value };
  let f; try { f = fit(now); } catch (error) { if (!(error instanceof Unfit)) throw error; $("fit-said").textContent = error.message; $("fit-drawn").classList.add("is-stuck"); return; }
  $("fit-drawn").classList.remove("is-stuck"); $("fit-said").textContent = says(f); $("fit-sum").textContent = sum(f);
  const drawn = f.count > MOST ? MOST - 1 : f.count, label = (one) => h("i", { class: `is-${one.id}`, style: { "flex-grow": one.bytes } }), end = (one) => one.name.endsWith("seal");
  $("fit-bars").replaceChildren(...Array.from({ length: drawn }, (_, i) => { const data = i === f.count - 1 ? f.last : f.room; return h("li", {}, f.parts.filter((one) => !end(one)).map(label), h("b", { style: { "flex-grow": data } }, data > f.mtu / 12 ? commas(data) : ""), f.parts.filter(end).map(label), h("s", { style: { "flex-grow": f.room - data } })); }), f.count > drawn ? h("li", { class: "is-more" }, `and ${commas(f.count - drawn)} more${f.last === f.room ? "" : `, the last with ${commas(f.last)}`}`) : "");
  $("fit-sums").replaceChildren(...answers(f).map((one) => h("div", {}, h("dt", {}, one.name), h("dd", {}, copier(one.name, one.value), h("small", {}, one.more)))));
  if (!quietly) changed.to(`#fit=${f.mtu},${f.six ? 6 : 4},${f.tunnel},${f.size}`);
}
for (const id of ["fit-size", "fit-mtu"]) $(id).addEventListener("input", () => cost());
for (const id of ["fit-six", "fit-tunnel"]) $(id).addEventListener("change", () => cost());
cost(true);

// #read-hello-tls, #read-own and #fit=1500,4,wireguard,4000 open a tool on something.
export const open = {
  read: (rest) => { const [id, want] = rest.split("-"); if (id) take(id, want); },
  fit: (rest) => { const [, mtu, six, tunnel, size] = /^(\d{1,6}),([46]),(\w+),(\d{1,13})$/.exec(rest) ?? []; if (!mtu || !Object.hasOwn(TUNNELS, tunnel)) return; $("fit-mtu").value = commas(mtu); $("fit-six").value = six; $("fit-tunnel").value = tunnel; $("fit-size").value = commas(size); cost(true); }
};
