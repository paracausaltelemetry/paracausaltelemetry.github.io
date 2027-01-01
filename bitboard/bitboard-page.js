// Bitboard (/bitboard/): one view at a time, each with a box to type in, a
// drawing that is worked out from it, the answers, and how they were reached.
// The sums are in model.js. What is typed stays in this browser: it goes in the
// address after the #, which is never sent, and the text view leaves it out.
import { initCommandPalette } from "../js/command-palette.js?v=search23";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import * as m from "./model.js?v=bb14";

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat().filter((one) => one !== null && one !== undefined && one !== false)); return node;
};
const now = () => BigInt(Date.now()) * 1_000_000n;
const said = $("bb-said");

/* ---------- parts every view uses ---------- */
let quiet = 0;
const copy = async (button, value) => {
  try { await navigator.clipboard.writeText(value); } catch { said.textContent = "Copying is blocked here. Select the text instead."; return; }
  button.classList.add("is-copied"); said.textContent = "Copied."; clearTimeout(quiet); quiet = setTimeout(() => { said.textContent = ""; for (const b of document.querySelectorAll(".is-copied")) b.classList.remove("is-copied"); }, 1600);
};
// One answer: what it is, the answer, and a press copies it.
const answer = ([name, value, { note, copy: exact, plain } = {}]) => h("li", {}, plain ? h("div", { class: "bb-answer" }, h("span", { class: "bb-name" }, name), h("span", { class: "bb-value bb-words" }, value)) : (() => {
  const button = h("button", { type: "button", class: "bb-answer", "aria-label": `Copy ${name}: ${value.length > 200 ? `${value.slice(0, 200)}, cut short` : value}`, onclick: () => copy(button, exact ?? value) }, h("span", { class: "bb-name" }, name), h("span", { class: "bb-value" }, value.split(/(?<=:)/).flatMap((part, i) => (i ? [document.createElement("wbr"), part] : [part])), note ? h("small", {}, note) : null), h("span", { class: "bb-copy", "aria-hidden": "true" })); return button;
})());
const fill = (place, ...inside) => place.replaceChildren(...inside.flat().filter(Boolean));
const answers = (view, rows) => fill(view.part("answers"), rows.filter(Boolean).map(answer));

// The steps. Pressing or pointing at one lights the part of the drawing it is about.
const steps = (view, list, lights = []) => { view.part("hint").hidden = !lights.length; fill(view.part("steps"), list.map(({ show, text, watch }) => {
  const words = lights.some((name) => show.startsWith(name)) ? h("button", { type: "button", "aria-pressed": "false", onclick: (event) => { const on = view.root.dataset.held !== show; view.letGo?.(); view.root.dataset.held = on ? show : ""; light(view, on ? show : ""); for (const b of view.part("steps").querySelectorAll("button")) b.setAttribute("aria-pressed", String(on && b === event.currentTarget)); }, onpointerenter: (event) => { if (event.pointerType === "mouse") light(view, show); }, onpointerleave: () => light(view, view.root.dataset.held ?? "") }, text) : h("p", {}, text);
  return h("li", { class: watch ? "is-watch" : "" }, words);
})); };
const light = (view, show) => { if (show) view.root.dataset.show = show; else delete view.root.dataset.show; };

const pick = (box, value) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === String(value))); };
const VIEW_NAMES = { subnet: "Subnets", range: "Subnets", number: "Numbers", text: "Text", size: "Sizes", time: "Dates", mode: "Permissions" };

/* ---------- the board of switches ---------- */
// Cells in a row that act as one stop for the Tab key: arrows move along it.
const ORDINAL = ["first", "second", "third", "fourth"];
const rove = (box, ...lists) => { box.onkeydown = (event) => { for (const list of lists) { const at = list.indexOf(document.activeElement); const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key]; if (to === undefined || at < 0) continue; event.preventDefault(); const next = list[Math.max(0, Math.min(list.length - 1, to))]; for (const one of list) one.tabIndex = one === next ? 0 : -1; next.focus(); return; } }; };
const switches = (box, count, { worth, name, flip }) => {
  if (box.children.length === count && box.dataset.count === String(count)) return [...box.children];
  box.dataset.count = count; box.style.setProperty("--cells", count);
  const cells = Array.from({ length: count }, (_, i) => h("button", { type: "button", class: "bb-cell", tabIndex: i ? -1 : 0, "aria-label": name(i), onclick: () => flip(count - 1 - i) }, h("small", {}, worth(i)), h("b")));
  rove(box, cells); box.replaceChildren(...cells); return cells;
};
const setCell = (cell, on) => { cell.setAttribute("aria-pressed", String(Boolean(on))); cell.lastChild.textContent = on ? "1" : "0"; };

// A row of 32 characters lined up under the switches.
const line = (box, text, prefix, bitsEach = 1) => {
  if (box.children.length !== text.length) box.replaceChildren(...Array.from(text, () => h("i")));
  [...text].forEach((ch, i) => { const cell = box.children[i]; cell.textContent = ch; paint(cell, i, prefix, bitsEach); });
};
const paint = (cell, i, prefix, bitsEach) => { const start = i * bitsEach, inside = Math.max(0, Math.min(bitsEach, prefix - start)); cell.classList.toggle("is-net", inside === bitsEach); cell.classList.toggle("is-cut", inside > 0 && inside < bitsEach); cell.classList.toggle("is-host", inside === 0); cell.classList.toggle("is-edge", start === prefix && prefix > 0); };

/* ---------- the views ---------- */
class View {
  constructor(id) { this.id = id; this.root = document.querySelector(`[data-view="${id}"]`); this.now = {}; this.parts = {}; }
  part(name) { return this.parts[name] ??= this.root.querySelector(`[data-part="${name}"]`); }
  // Reads the boxes, draws, and says what is wrong instead when something is.
  show(typed = false) {
    const note = this.part("note"); note.replaceChildren(); note.classList.remove("is-wrong");
    try { this.draw(typed); this.root.classList.remove("is-stuck"); } catch (error) {
      if (!(error instanceof m.Misread)) throw error;
      this.root.classList.add("is-stuck"); note.classList.add("is-wrong"); note.append(error.message);
      const text = this.first?.value ?? ""; const other = m.guess(text, now()).find((id) => id !== this.id && id !== "text" && VIEW_NAMES[id] !== VIEW_NAMES[this.id]); if (other) note.append(" ", this.offer(`Open it in ${VIEW_NAMES[other]}`, () => go(other, text)));
    }
    if (typed || current === this) remember();
  }
  offer(words, run) { return h("button", { type: "button", class: "bb-offer", onclick: run }, words); }
  say(...inside) { this.part("note").append(...inside); }
}
const box = (view, name, key, first = false) => { const input = view.part(name); if (first) view.first = input; input.addEventListener("input", () => { view.now[key] = input.value; view.show(true); }); return input; };
const put = (input, value) => { if (input.value !== value) input.value = value; };

/* One network. */
const subnet = new View("subnet");
{
  const v = subnet; const input = box(v, "address", "address", true); const slider = v.part("slider");
  const change = (net) => { v.now.address = `${m.write(net.value, net.version)}/${net.prefix}`; v.show(true); };
  slider.addEventListener("input", () => change({ ...v.net, prefix: Number(slider.value) }));
  v.part("before").addEventListener("click", () => v.move(-1)); v.part("after").addEventListener("click", () => v.move(1));
  v.move = (by) => { const near = m.neighbours(v.net); if (near) v.jump((near.at + by + near.count) % near.count); };
  v.jump = (i) => { const near = m.neighbours(v.net); change({ ...v.net, value: near.block(i) + (v.net.value - v.net.first) }); };
  v.part("map").addEventListener("click", (event) => { const i = [...v.part("map").children].indexOf(event.target.closest("i")); if (i >= 0) v.jump(i); });
  v.draw = () => {
    const read = m.readAddress(v.now.address); const net = v.net = m.network(read); const six = net.version === 6; if (document.activeElement !== input) put(input, v.now.address);
    if (read.guessed) v.say(`No size was given, so this is worked out as a /${net.prefix}. Move the slider to change it.`);
    slider.max = net.bits; slider.value = net.prefix; slider.style.setProperty("--at", net.prefix / net.bits); slider.setAttribute("aria-valuetext", `/${net.prefix}`);
    v.root.classList.toggle("is-six", six); fill(v.part("prefix"), `/${net.prefix}`);
    if (six) {
      v.part("cells").hidden = true; const hex = (value) => value.toString(16).padStart(32, "0"); v.part("digits").hidden = false;
      line(v.part("digits"), hex(net.value), net.prefix, 4); line(v.part("first"), hex(net.first), net.prefix, 4); line(v.part("last"), hex(net.last), net.prefix, 4);
    } else {
      v.part("cells").hidden = false; v.part("digits").hidden = true; const bin = (value) => value.toString(2).padStart(32, "0");
      const cells = switches(v.part("cells"), 32, { worth: (i) => 128 >> (i % 8), name: (i) => `The ${ORDINAL[Math.floor(i / 8)]} number, worth ${128 >> (i % 8)}`, flip: (bit) => change({ ...v.net, value: v.net.value ^ (1n << BigInt(bit)) }) });
      cells.forEach((cell, i) => { setCell(cell, net.value >> BigInt(31 - i) & 1n); cell.dataset.octet = Math.floor(i / 8); paint(cell, i, net.prefix, 1); });
      line(v.part("mask"), bin(net.mask), net.prefix); line(v.part("first"), bin(net.first), net.prefix); line(v.part("last"), bin(net.last), net.prefix);
      for (const name of ["mask", "first", "last"]) [...v.part(name).children].forEach((cell, i) => { cell.dataset.octet = Math.floor(i / 8); });
    }
    v.part("mask").closest(".bb-row").hidden = six;
    for (const [name, value] of [["address", net.value], ["mask", net.mask], ["first", net.first], ["last", net.last]]) fill(v.part(`${name}-says`), six ? "" : m.write4(value));
    const w = (value) => m.write(value, net.version), kind = m.kindOf(net.value, net.version), card = six && m.cardIn(net.value);
    const whole = net.size > 10n ** 15n ? `2 to the power ${net.bits - net.prefix}` : m.commas(net.size);
    answers(v, [
      ["Network", m.cidr(net)], ["Machines can use", net.from === net.to ? w(net.from) : `${w(net.from)} to ${w(net.to)}`, { copy: net.from === net.to ? undefined : `${w(net.from)}-${w(net.to)}` }],
      !six && net.plain && ["Broadcast", w(net.last)], ["Addresses", whole, { copy: String(net.size), note: net.plain ? `${m.commas(net.hosts)} to give out` : undefined }],
      !six && ["Mask", w(net.mask)], !six && ["Wildcard", w(net.mask ^ 0xffffffffn)], six && ["Written in full", m.writeLong6(net.value)], six && ["Written short", m.write6(net.value)], card && ["Network card inside it", card],
      !six && ["As a number", String(net.value), { note: `0x${net.value.toString(16).toUpperCase().padStart(8, "0")}` }], ["What it is for", `${kind.words}${kind.rfc ? ` (${kind.rfc})` : ""}`, { plain: true }]
    ]);
    steps(v, m.explainNetwork(net), ["network", "host", "line", "octet", ...(net.prefix < net.bits ? ["ends"] : [])]);
    const near = m.neighbours(net); v.part("map-box").hidden = !near;
    if (near) {
      const map = v.part("map"), across = near.count <= 4 ? near.count : near.count <= 32 ? 8 : 16; map.style.setProperty("--across", across); map.classList.toggle("is-small", near.count > 32);
      if (map.children.length !== near.count) map.replaceChildren(...Array.from({ length: near.count }, () => h("i")));
      const from = six ? null : 24 - Math.floor((net.prefix - 1) / 8) * 8; [...map.children].forEach((cell, i) => { cell.classList.toggle("is-here", i === near.at); cell.textContent = near.count > 32 ? "" : six ? ((near.block(i) >> BigInt(128 - Math.ceil(net.prefix / 8) * 8)) & 255n).toString(16).padStart(2, "0") : String((near.block(i) >> BigInt(from)) & 255n); });
      fill(v.part("map-says"), `Block ${m.commas(near.at + 1)} of the ${m.commas(near.count)} this size in ${m.cidr(near.parent)}. Pick another to move there.`);
    }
  };
  v.hash = () => v.now.address.trim().replace(/\s+/g, "/"); v.open = (text) => { v.now.address = text; put(input, text); };
}

/* Two addresses. */
const same = new View("same");
{
  const v = same; const one = box(v, "one", "one", true), two = box(v, "two", "two"), slider = v.part("slider");
  slider.addEventListener("input", () => { v.now.one = `${v.now.one.split(/\/|\s/)[0]}/${slider.value}`; put(one, v.now.one); v.show(true); });
  v.draw = () => {
    if (!v.now.two.trim()) throw new m.Misread("Type a second address to compare it with."); const a = m.readAddress(v.now.one), b = m.readAddress(v.now.two), c = m.compare(a, b); const each = c.bits / 32, digits = (value) => (each === 1 ? value.toString(2) : value.toString(16)).padStart(32, "0");
    slider.max = c.bits; slider.value = c.prefix; slider.style.setProperty("--at", c.prefix / c.bits); slider.setAttribute("aria-valuetext", `/${c.prefix}`); fill(v.part("prefix"), `/${c.prefix}`);
    const [x, y] = [digits(a.value), digits(b.value)]; line(v.part("one-bits"), x, c.prefix, each); line(v.part("two-bits"), y, c.prefix, each); const odd = c.same === c.bits ? -1 : Math.floor(c.same / each);
    for (const name of ["one-bits", "two-bits"]) [...v.part(name).children].forEach((cell, i) => { cell.classList.toggle("is-odd", x[i] !== y[i]); cell.classList.toggle("is-parting", i === odd); });
    fill(v.part("verdict"), h("b", {}, c.together ? "Yes." : "No."), c.together ? ` Both are in ${m.cidr(c.one)}, so they talk directly.` : " They are on different networks, so a router has to sit between them.");
    answers(v, [["The first one is in", m.cidr(c.one)], ["The second one is in", m.cidr(c.other)], ["Bits that match", `${c.same} of ${c.bits}`, { plain: true }], ["Smallest network with both", m.cidr(c.smallest)]]); steps(v, m.explainPair(c), ["same", "network"]);
  };
  v.hash = () => `${v.now.one}+${v.now.two}`; v.open = (text) => { const [a, b = ""] = text.split("+"); v.now = { one: a, two: b }; put(one, a); put(two, b); };
}

/* Cutting one up. */
const split = new View("split");
{
  const v = split; const whole = box(v, "whole", "whole", true); whole.addEventListener("input", () => { v.now.sizes = ""; v.names = null; v.show(true); }); const teams = v.part("teams");
  const set = (list) => { v.now.sizes = list.map((p) => p.prefix).join(","); v.names = null; v.show(true); };
  for (const b of v.part("equal").querySelectorAll("button")) b.addEventListener("click", () => { try { set(m.equalParts(m.readAddress(v.now.whole), Number(b.value))); } catch (error) { v.stuck(error); } });
  v.stuck = (error) => { if (!(error instanceof m.Misread)) throw error; const note = v.part("note"); note.classList.add("is-wrong"); note.replaceChildren(error.message); };
  v.part("fit").addEventListener("submit", (event) => {
    event.preventDefault(); const needs = teams.value.split(/[\s,;+]+/).filter(Boolean).map(Number);
    try { if (!needs.length || needs.some((n) => !Number.isInteger(n) || n < 1 || n > 1e9)) throw new m.Misread("Type how many machines each team has, such as 50, 20, 10."); if (needs.length > 32) throw new m.Misread("That is more teams than fit on the board. Try 32 or fewer."); const list = m.fitTeams(m.readAddress(v.now.whole), needs); v.now.sizes = list.map((p) => p.prefix).join(","); v.names = list.map((p) => (p.spare ? "Spare" : `Team of ${m.commas(p.need)}`)); v.show(true); } catch (error) { v.stuck(error); }
  });
  v.draw = () => {
    const base = m.readAddress(v.now.whole); const list = m.pieces(base, v.now.sizes ? v.now.sizes.split(",").map(Number) : [base.prefix]); const nets = list.map((p) => m.network(p)); const words = (n) => (n.size > 10n ** 12n ? `2 to the power ${n.bits - n.prefix}` : m.commas(n.hosts)); const held = v.focusAt;
    fill(v.part("strip"), nets.map((n, i) => h("i", { class: v.names?.[i] === "Spare" ? "is-spare" : "", style: { "flex-grow": 2 ** Math.max(-20, base.prefix - n.prefix) } }, h("span", {}, `/${n.prefix}`))));
    fill(v.part("pieces"), nets.map((n, i) => { const full = nets.length >= m.MOST_PIECES || n.prefix >= n.bits; return h("li", { onpointerenter: () => v.part("strip").children[i]?.classList.add("is-lit"), onpointerleave: () => v.part("strip").children[i]?.classList.remove("is-lit") }, h("b", {}, m.cidr(n)), h("span", { class: "bb-span" }, n.from === n.to ? m.write(n.from, n.version) : `${m.write(n.from, n.version)} to ${m.write(n.to, n.version)}`), h("span", { class: "bb-room" }, v.names?.[i] ? `${v.names[i]}, ` : "", `room for ${words(n)}`), h("span", { class: "bb-cut" }, h("button", { type: "button", disabled: full, "aria-label": `Halve ${m.cidr(n)}`, onclick: () => { v.focusAt = [i, 0]; set(m.halve(list, i)); } }, "Halve"), h("button", { type: "button", disabled: n.prefix <= base.prefix, "aria-label": `Join ${m.cidr(n)} to its other half`, onclick: () => { v.focusAt = [i, 1]; set(m.join(list, i, base)); } }, "Join"))); }));
    if (held) { v.focusAt = null; const row = v.part("pieces").children[Math.min(held[0], nets.length - 1)]; const [half, joined] = row.querySelectorAll("button"); (held[1] && !joined.disabled ? joined : half).focus({ preventScroll: true }); }
    const all = v.part("copy-all"); all.onclick = () => copy(all, list.map(m.cidr).join("\n")); fill(v.part("many"), nets.length === 1 ? "In one piece" : `${nets.length} pieces`);
    steps(v, [{ show: "all", text: "Moving the line one bit to the right cuts a network into two equal halves. Move it two bits for quarters, and three for eighths." }, { show: "all", text: base.version === 4 ? "Every piece loses two addresses, one for its name and one for broadcast. Cut too finely and you give away more than you use." : "Cut IPv6 no finer than /64 for a network with machines on it: they need all of that second half to name themselves." }, { show: "all", text: "To fit teams of different sizes, place the biggest first. Each one then starts where a block of its size is allowed to start, so nothing overlaps. Count the router as one of the machines." }]);
  };
  v.hash = () => `${v.now.whole}${v.now.sizes ? `:${v.now.sizes}` : ""}`; v.open = (text) => { const cut = /^(.*\/\d+):([\d,]+)$/.exec(text); v.now.whole = cut ? cut[1] : text; v.now.sizes = cut ? cut[2] : ""; v.names = null; put(whole, v.now.whole); };
}

/* A range, as blocks. */
const range = new View("range");
{
  const v = range; const from = box(v, "from", "from", true), to = box(v, "to", "to");
  from.addEventListener("input", () => { const both = /^\s*(\S+?)\s*(?:-|\bto\b)\s*(\S+)\s*$/.exec(from.value); if (both) { v.open(`${both[1]}-${both[2]}`); v.show(true); } });
  v.draw = () => {
    if (!v.now.to.trim()) throw new m.Misread("Type the last address of the range."); const a = m.readAddress(v.now.from), b = m.readAddress(v.now.to), list = m.cover(a, b), total = b.value - a.value + 1n; const big = total > 10n ** 12n;
    fill(v.part("count"), h("b", {}, list.length === 1 ? "One block" : `${list.length} blocks`), ` cover exactly those ${big ? "addresses" : `${m.commas(total)} addresses`}.`.replace("those 1 addresses", "that one address"));
    fill(v.part("strip"), list.map((p) => h("i", { style: { "flex-grow": big ? 1 : Number(m.network(p).size) } }, h("span", {}, `/${p.prefix}`)))); answers(v, list.map((p) => { const n = m.network(p); return [`${n.size > 10n ** 12n ? `2 to the power ${n.bits - n.prefix}` : m.commas(n.size)} address${n.size === 1n ? "" : "es"}`, m.cidr(p)]; }));
    const all = v.part("copy-all"); all.onclick = () => copy(all, list.map(m.cidr).join("\n"));
    steps(v, [{ show: "all", text: "Firewalls and block lists want networks, but reports often give a range. A block can only start at a multiple of its own size, so an untidy range takes several." }, { show: "all", text: `Start at ${m.write(a.value, a.version)} and take the biggest block that may start there and does not run past the end. That is ${m.cidr(list[0])}. Then do the same from the next address.` }, { show: "all", text: "A /32 in IPv4, or a /128 in IPv6, is one single address." }]);
  };
  v.hash = () => `${v.now.from}-${v.now.to}`.replace(/\s+/g, ""); v.open = (text) => { const [a, b = ""] = text.split(/\s*(?:-|\bto\b)\s*/); v.now = { from: a, to: b }; put(from, a); put(to, b); };
}

/* Numbers. */
// One number, four ways. Hex sits on top of its switches, octal hangs under them,
// and decimal is what they add up to. Pointing at any part lights what it is made of.
const number = new View("number");
{
  const v = number; const input = box(v, "number", "text", true); const forms = { decimal: (f) => f.decimal, hex: (f) => f.hex.replace(/^0x0+(?=.)/, "0x"), binary: (f) => `0b${f.binary.replaceAll(" ", "").replace(/^0+(?=.)/, "")}`, octal: (f) => f.octal };
  const change = (value) => { v.now.text = forms[v.now.base](m.numberForms(value, v.now.width)); put(input, v.now.text); v.show(true); };
  for (const b of v.part("base").querySelectorAll("button")) b.addEventListener("click", () => { const was = v.now.base; v.chosen = true; v.now.base = b.value; if (/^0[xbo]/i.test(v.now.text.trim()) || (was === "hex" && /[a-f]/i.test(v.now.text))) v.now.text = forms[b.value](m.numberForms(v.value, v.now.width)); put(input, v.now.text); v.show(true); });
  for (const b of v.part("width").querySelectorAll("button")) b.addEventListener("click", () => { const wide = Number(b.value); const low = m.widthFor(v.value); if (wide < low) { const note = v.part("note"); note.classList.add("is-wrong"); note.replaceChildren(`${m.commas(v.value)} does not fit in ${wide} bits.`); return; } v.wide = wide; v.show(true); });
  // Counting: a full board goes round to 0, as it does in a real program.
  const count = (by) => { const width = v.wide = v.now.width, top = 1n << BigInt(width), next = (v.value + by + top) % top; change(next); if (next === 0n && by > 0n) v.say(`All ${width} switches were on, so adding one turns them all off. Programs call that an overflow.`); else if (by < 0n && next === top - 1n) v.say(`There is nothing below 0 on this board, so it goes round to the biggest number ${width} switches can hold.`); };
  v.part("less").addEventListener("click", () => count(-1n)); v.part("more").addEventListener("click", () => count(1n));

  // Following one digit or one switch through the picture.
  const bases = v.part("bases"), key = v.part("key"); const parts = () => [...bases.querySelectorAll("[data-low]")]; const PARTS = ".bb-digit, .bb-trio, .bb-cell, .bb-term";
  const follow = (part) => {
    const low = Number(part?.dataset.low), high = Number(part?.dataset.high); const bit = part && !part.matches(".bb-digit, .bb-trio");
    for (const one of parts()) one.classList.toggle("is-lit", Boolean(part) && (one === part || (Number(one.dataset.low) <= high && Number(one.dataset.high) >= low && (bit || one.matches(".bb-cell, .bb-term")))));
    bases.classList.toggle("is-following", Boolean(part) && !bit);
    fill(key, part ? low === high && bit ? m.aboutBit(v.value, low) : part.about ?? "" : `Each switch shows ${v.now.width <= 16 ? "what it is worth" : "its number, counted from the right"}. Pick any digit to see the switches that make it.`);
  };
  const back = () => follow(v.held?.isConnected ? v.held : null);
  v.letGo = () => { if (v.held) hold(v.held); }; // a step and a digit are never both picked
  const hold = (part) => { v.held = v.held === part ? null : part; if (v.held && v.root.dataset.held) { v.root.dataset.held = ""; light(v, ""); for (const b of v.part("steps").querySelectorAll("button")) b.setAttribute("aria-pressed", "false"); } for (const one of bases.querySelectorAll(".bb-digit, .bb-trio")) one.setAttribute("aria-pressed", String(one === v.held)); follow(v.held); };
  bases.addEventListener("pointerover", (event) => { if (event.pointerType !== "mouse") return; const part = event.target.closest(PARTS); if (part && !part.classList.contains("is-more")) { v.over = part; follow(part); } else { v.over = null; back(); } });
  bases.addEventListener("pointerleave", () => { v.over = null; back(); });
  bases.addEventListener("focusin", (event) => { if (event.target.matches(":focus-visible")) follow(event.target.closest(PARTS)); }); bases.addEventListener("focusout", back);

  const mark = (node, { low, high }) => { node.dataset.low = low; node.dataset.high = high; return node; };
  const say = (node, text) => { if (node.textContent === text) return; const first = !node.textContent; node.textContent = text; if (!first) { node.classList.remove("is-new"); void node.offsetWidth; node.classList.add("is-new"); } };
  // The buttons are made once for each width, so the one in use keeps its focus.
  const build = (width, four, three) => {
    const cells = Array.from({ length: width }, (_, i) => { const bit = width - 1 - i; return mark(h("button", { type: "button", class: `bb-cell is-net${i ? "" : " is-top"}`, tabIndex: i ? -1 : 0, "aria-label": `Bit ${bit}, worth ${bit < 40 ? m.commas(2 ** bit) : `2 to the power ${bit}`}`, onclick: () => { v.held = null; change(v.value ^ (1n << BigInt(bit))); follow(cells[i]); } }, h("small", {}, width <= 16 ? 2 ** bit : bit), h("b")), { low: bit, high: bit }); });
    const digits = four.map((one, i) => mark(h("button", { type: "button", class: "bb-digit", tabIndex: i ? -1 : 0, "aria-pressed": "false", onclick: (event) => hold(event.currentTarget) }, h("b")), one));
    const trios = three.map((one, i) => mark(h("button", { type: "button", class: "bb-trio", tabIndex: i ? -1 : 0, "aria-pressed": "false", style: { "--n": one.high - one.low + 1 }, onclick: (event) => hold(event.currentTarget) }, h("small", { "aria-hidden": "true" }), h("b")), one));
    bases.dataset.bits = width; bases.style.setProperty("--cells", width); bases.style.setProperty("--trios", three.length); v.held = null;
    v.part("cells").replaceChildren(...digits.map((digit, i) => h("div", { class: "bb-quad" }, digit, h("div", {}, cells.slice(i * 4, i * 4 + 4))))); v.part("trios").replaceChildren(...trios); rove(v.part("cells"), cells, digits); rove(v.part("trios"), trios);
    v.made = { width, cells, digits, trios };
  };
  v.draw = (typed) => {
    if (!v.now.text.trim() && !v.chosen) v.now.base = "decimal"; // hex noticed for one number is not kept for the next
    const read = m.readNumber(v.now.text, typed && /^\s*0[xbo]/i.test(v.now.text) ? undefined : v.now.base === "decimal" && !/^[\s\d,_-]+$/.test(v.now.text) ? undefined : v.now.base); const value = v.value = read.value; v.now.base = read.base; const width = v.now.width = Math.max(read.width, v.wide ?? 16); pick(v.part("base"), read.base); pick(v.part("width"), width);
    const f = m.numberForms(value, width), four = m.cut(value, width, 4), three = m.cut(value, width, 3), sum = m.terms(value, width);
    if (v.made?.width !== width) build(width, four, three);
    v.made.cells.forEach((cell, i) => setCell(cell, value >> BigInt(width - 1 - i) & 1n));
    for (const [nodes, all, each, name] of [[v.made.digits, four, 4, "Hex"], [v.made.trios, three, 3, "Octal"]]) nodes.forEach((node, i) => { say(node.lastChild, all[i].digit); node.about = m.aboutDigit(all[i], each); node.setAttribute("aria-label", `${name} digit ${node.about}`); if (each === 3) node.firstChild.replaceChildren(h("s", {}, "0".repeat(all[i].short)), all[i].bits); });
    fill(v.part("sum"), sum.flatMap((one, i) => [i ? h("span", { class: "bb-plus" }, "+") : null, mark(h("span", { class: `bb-term${one.more ? " is-more" : ""}` }, one.text), one)]), h("span", { class: "bb-total" }, sum.length ? h("span", { class: "bb-plus" }, "=") : null, h("strong", {}, m.commas(value))));
    if (v.over && !v.over.isConnected) v.over = null; if (v.over) follow(v.over); else back();
    answers(v, [["Decimal", m.commas(value), { copy: f.decimal }], ["Hex", f.hex], ["Binary", f.binary, { copy: f.binary.replaceAll(" ", "") }], ["Octal", f.octal], f.negative && ["With a sign", m.commas(f.signed), { copy: f.signed }], f.character && ["As a character", f.character, { plain: f.character.length > 1 }], width > 8 && ["Bytes in memory", f.little, { note: "smallest first" }], width === 32 && ["As an IPv4 address", m.write4(value)], ["Most it can hold", m.commas((1n << BigInt(width)) - 1n), { note: `with ${width} bits`, copy: String((1n << BigInt(width)) - 1n) }]]);
    steps(v, m.explainNumber(value, width), ["hex", "decimal", "octal", "top"]);
  };
  v.hash = () => (v.now.base === "decimal" || /^0[xbo]/i.test(v.now.text.trim()) ? v.now.text : forms[v.now.base](m.numberForms(v.value, v.now.width))); v.open = (text) => { v.now.text = text; v.now.base = "decimal"; v.wide = undefined; put(input, text); };
}

/* Text. */
const text = new View("text");
{
  const v = text; const input = box(v, "text", "text", true); input.addEventListener("input", () => { v.now.at = 0; });
  const hold = (form) => { v.now.form = form; v.now.at = 0; v.show(true); }; for (const b of v.part("form").querySelectorAll("button")) b.addEventListener("click", () => hold(b.value));
  v.part("back").addEventListener("click", () => { v.now.at--; v.show(); }); v.part("on").addEventListener("click", () => { v.now.at++; v.show(); });
  v.draw = () => {
    const bytes = m.readBytes(v.now.text, v.now.form); const f = m.textForms(bytes); pick(v.part("form"), v.now.form); const like = v.now.form === "text" && m.looksLike(v.now.text), hash = m.hashIn(v.now.text);
    if (hash) v.say(`This is as long as a ${hash} hash. A hash cannot be turned back into what it was made from.`); else if (like) v.say(`This looks like ${m.FORMS[like]}. `, v.offer(`Read it as ${m.FORMS[like]}`, () => hold(like))); else if (f.as === "utf-16") v.say("Read as UTF-16, the two-byte text that Windows and PowerShell use."); else if (f.as === "data") v.say("These bytes are not text, so only the other forms are shown.");
    const groups = Math.max(1, Math.ceil(bytes.length / 3)); v.now.at = Math.max(0, Math.min(groups - 1, v.now.at)); const g = m.group(bytes, v.now.at); const letters = m.lettersOf(bytes).slice(v.now.at * 3, v.now.at * 3 + 3);
    fill(v.part("letters"), [0, 1, 2].map((i) => { const one = letters[i]; return h("i", { class: `is-byte-${i}${one ? "" : " is-none"}` }, one ? (one.from ? (one.letter === " " ? "space" : /\s/.test(one.letter) ? "line end" : one.letter || "?") : "↳") : "none"); })); fill(v.part("three"), [0, 1, 2].map((i) => h("i", { class: `is-byte-${i}${g.three[i] === undefined ? " is-none" : ""}` }, g.three[i] === undefined ? "" : `${g.three[i]}`, g.three[i] === undefined ? "" : h("small", {}, `0x${g.three[i].toString(16).toUpperCase().padStart(2, "0")}`))));
    fill(v.part("bits"), [...g.bits].map((bit, i) => h("i", { class: `is-byte-${Math.floor(i / 8)}${bit === " " ? " is-none" : ""}` }, bit === " " ? (g.four[Math.floor(i / 6)].value === null ? "" : "0") : bit)));
    fill(v.part("sixes"), g.four.map((one) => h("i", { class: one.value === null ? "is-none" : "" }, one.value === null ? "" : String(one.value)))); fill(v.part("four"), g.four.map((one) => h("i", {}, one.letter)));
    fill(v.part("where"), bytes.length ? `Bytes ${v.now.at * 3 + 1} to ${Math.min(bytes.length, v.now.at * 3 + 3)} of ${m.commas(bytes.length)}`.replace(/Bytes (\d+) to \1 of/, "Byte $1 of") : "Nothing to show yet"); v.part("back").disabled = v.now.at === 0; v.part("on").disabled = v.now.at >= groups - 1;
    const plain = f.text ?? ""; answers(v, [v.now.form !== "text" && (f.text === null ? ["Text", "Not text", { plain: true }] : ["Text", plain]), ["Base64", f.base64], ["Hex", f.hex], ["URL", f.url], bytes.length <= 64 && ["Binary", f.binary], f.powershell && ["For PowerShell", f.powershell, { note: "UTF-16, then Base64" }], f.text && (m.isDefanged(plain) ? ["As a real link", m.refang(plain)] : m.hasLink(plain) && ["Safe to share", m.defang(plain), { note: "nobody can open it by mistake" }])]);
    steps(v, m.explainText(bytes));
  };
  v.hash = () => ""; v.open = (words) => { v.now = { text: words, form: "text", at: 0 }; put(input, words); };
}

/* Sizes. */
const size = new View("size");
{
  const v = size; const input = box(v, "size", "size", true), speed = box(v, "speed", "speed");
  const ruler = (bits, power, binary) => { const each = (binary ? 1024 : 1000) ** power * 8, many = Number(bits) / each; const step = [1, 2, 2.5, 5, 10].map((n) => n * 10 ** Math.floor(Math.log10(many / 10))).find((n) => many / n <= 10.01) ?? many / 10; const marks = []; for (let at = 0; at <= many + step * 1e-6; at += step) marks.push(at); return { many, marks: marks.map((at) => [at / many, m.commas(Number(at.toPrecision(4)))]) }; };
  v.draw = () => {
    const { bits, small, power } = m.readSize(v.now.size); if (!bits) throw new m.Misread("That is nothing at all. Try 1.5 GB.");
    if (small) v.say(`Read as ${["", "kilo", "mega", "giga", "tera", "peta", "exa"][power]}bytes, not bits.`); const f = m.sizeForms(bits);
    let at = Math.min(5, m.bestPower(bits, false)); if (at && bits < 2n * 1000n ** BigInt(at) * 8n) at--; const draw = (name, binary) => { const r = ruler(bits, at, binary); fill(v.part(name), r.marks.map(([where, label], i) => h("i", { style: { left: `${where * 100}%` }, class: i % 2 && r.marks.length > 7 ? "is-odd" : "" }, h("span", {}, label)))); }; draw("top", false); draw("low", true); const places = at ? 1 : 0;
    fill(v.part("top-says"), h("b", {}, `${m.inUnits(bits, at, false, places)} ${m.unitName(at, false)}`), " on the box, counted in thousands"); fill(v.part("low-says"), h("b", {}, `${m.inUnits(bits, at, true, places)} ${m.unitName(at, true)}`), at ? " in Windows, counted in 1,024s" : " either way, below a thousand");
    answers(v, [["Bytes", f.bytes, { copy: f.bytes.replaceAll(",", "") }], ["Bits", f.bits, { copy: f.bits.replaceAll(",", "") }], ...f.rows.flatMap((r) => [[`In ${m.unitName(r.power, false)}`, r.thousand], [`In ${m.unitName(r.power, true)}`, r.binary]]).filter(([, value]) => value !== "0")]);
    steps(v, m.explainSize(bits)); const own = m.readSpeed(v.now.speed), takes = (s) => m.inWords(Number(bits) / Number(s)); fill(v.part("takes"), h("b", {}, takes(own.bits)), ` to send at ${v.now.speed.trim()}, if nothing else is using the line.`); fill(v.part("speeds"), m.SPEEDS.map((s) => h("li", {}, h("span", {}, s), h("span", {}, takes(m.readSpeed(s).bits)))));
  };
  v.hash = () => `${v.now.size}@${v.now.speed}`.replace(/\s+/g, ""); v.open = (words) => { const [a, b] = words.split("@"); v.now.size = a; if (b) v.now.speed = b; put(input, v.now.size); put(speed, v.now.speed); };
}

/* Dates. */
const time = new View("time");
{
  const v = time; const input = box(v, "time", "text", true); input.addEventListener("input", () => { v.now.clock = ""; v.show(true); }); v.part("now").addEventListener("click", () => { v.open(m.iso(BigInt(Math.floor(Date.now() / 1000)) * 1_000_000_000n)); v.show(true); });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; const [START, END] = [1580, 2060]; const across = (year) => Math.max(0, Math.min(1, (year - START) / (END - START)));
  const long = (moment, timeZone) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone, timeZoneName: "short" }).format(new Date(Number(moment / 1_000_000n)));
  const clock = (moment, timeZone) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "medium", timeZone }).format(new Date(Number(moment / 1_000_000n)));
  v.draw = () => {
    const read = m.readMoment(v.now.text, now(), v.now.clock); const { moment } = read; if (!read.zoned) v.say("No time zone was given, so this is read as UTC.");
    fill(v.part("says"), h("b", {}, long(moment, "UTC")), clock(moment, zone) !== clock(moment, "UTC") ? h("span", {}, `${long(moment, zone)}, where you are`) : null);
    const could = v.part("could"); could.hidden = read.could.length < 2; if (!could.hidden) fill(could, h("span", {}, "It could be"), read.could.map((id) => { const c = m.CLOCKS.find((one) => one.id === id); return h("button", { type: "button", value: id, "aria-pressed": String(id === read.clock), onclick: () => { v.now.clock = id; v.show(true); } }, `${c.name}, ${m.iso(m.readMoment(v.now.text, now(), id).moment).slice(0, 4)}`); }));
    const year = Number(m.iso(moment).slice(0, 4)) + Number(m.iso(moment).slice(5, 7)) / 12;
    fill(v.part("lanes"), m.CLOCKS.map((c) => { const value = String(m.count(c, moment)); const [a, b] = [across(c.year), across(year)].sort((p, q) => p - q); const button = h("button", { type: "button", class: `bb-lane${c.id === read.clock ? " is-read" : ""}`, "aria-label": `Copy ${c.name}: ${value}`, onclick: () => copy(button, value) }, h("span", { class: "bb-clock" }, h("b", {}, c.name), h("small", {}, c.where)), h("span", { class: "bb-track", "aria-hidden": "true" }, h("i", { class: c.year < START ? "is-older" : "", style: { left: `${a * 100}%`, width: `${Math.max(0.4, (b - a) * 100)}%` } }), h("em", { style: across(c.year) > 0.5 ? { right: `${(1 - a) * 100}%` } : { left: `${a * 100}%` }, class: across(c.year) > 0.5 ? "is-before" : "" }, `1 Jan ${c.year === 1 ? "in the year 1" : c.year}`)), h("span", { class: "bb-value" }, value), h("span", { class: "bb-copy", "aria-hidden": "true" })); return h("li", {}, button); }));
    answers(v, [["ISO 8601", `${m.iso(moment).replace(" ", "T")}Z`], ["FILETIME in hex", (() => { const ft = m.count(m.CLOCKS.find((c) => c.id === "filetime"), moment); return ft < 0n ? "Before 1601" : `0x${ft.toString(16).toUpperCase().padStart(16, "0")}`; })()], ["From now", (() => { const gone = Number(now() - moment) / 1e9; return Math.abs(gone) < 1 ? "Right now" : `${m.inWords(Math.abs(gone))} ${gone > 0 ? "ago" : "from now"}`; })(), { plain: true }]]); steps(v, m.explainMoment(moment, read.clock));
  };
  v.hash = () => v.now.text.trim().replace(/^(\d{4}-\d+-\d+) +(?=\d)/, "$1T"); v.open = (words) => { v.now = { text: words, clock: "" }; put(input, words); };
}

/* Permissions. */
const mode = new View("mode");
{
  const v = mode; const input = box(v, "mode", "text", true); const bits = [...v.root.querySelectorAll("[data-bit]")]; for (const b of v.part("kind").querySelectorAll("button")) b.addEventListener("click", () => { v.now.folder = b.value === "folder"; v.show(true); });
  for (const b of bits) b.addEventListener("click", () => { v.now.text = m.octal(v.mode ^ Number(b.dataset.bit)); put(input, v.now.text); v.show(true); });
  v.draw = () => {
    const value = v.mode = m.readMode(v.now.text), folder = v.now.folder; pick(v.part("kind"), folder ? "folder" : "file"); for (const b of bits) b.setAttribute("aria-pressed", String(Boolean(value & Number(b.dataset.bit))));
    [6, 3, 0].forEach((by, i) => fill(v.part(`sum-${i}`), String(value >> by & 7))); const letters = `${folder ? "d" : "-"}${m.writeMode(value)}`, digits = m.octal(value);
    answers(v, [["Digits", digits], ["As ls shows it", letters], ["To set it", `chmod ${digits} ${folder ? "folder" : "file"}`], ["In symbols", `u=${[..."rwx"].filter((_, i) => value & (0o400 >> i)).join("")}${value & 0o4000 ? "s" : ""},g=${[..."rwx"].filter((_, i) => value & (0o40 >> i)).join("")}${value & 0o2000 ? "s" : ""},o=${[..."rwx"].filter((_, i) => value & (4 >> i)).join("")}${value & 0o1000 ? ",+t" : ""}`]]); steps(v, m.explainMode(value, folder));
  };
  v.hash = () => v.now.text; v.open = (words) => { v.now = { folder: false, ...v.now, text: words }; if (/^d/.test(words.trim())) v.now.folder = true; put(input, words); };
}

/* ---------- moving between them ---------- */
const views = { subnet, same, split, range, number, text, size, time, mode }; const GROUPS = { same: "subnet", split: "subnet", range: "subnet" }; let current = null, saving = 0;
const keep = (words) => encodeURIComponent(words).replace(/%(2F|3A|2C|40|2B)/g, (code) => decodeURIComponent(code));
const address = (view) => { const words = view.hash(); return `#${view.id}${words ? `=${keep(words)}` : ""}`; };
const remember = () => { clearTimeout(saving); const view = current; saving = setTimeout(() => { if (view === current && view && !view.root.classList.contains("is-stuck")) history.replaceState(null, "", address(view)); }, 250); };
const show = (view, focus = false) => {
  current = view; for (const other of Object.values(views)) other.root.hidden = other !== view; const group = GROUPS[view.id] ?? view.id; $("bb-modes").hidden = $("bb-table").hidden = group !== "subnet";
  for (const link of document.querySelectorAll("[data-go]")) { const on = link.closest("#bb-modes") ? link.dataset.go === view.id : link.dataset.go === group; if (on) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (on && link.closest(".bb-tabs")) { const tabs = link.closest(".bb-tabs"); if (tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = link.offsetLeft - (tabs.clientWidth - link.offsetWidth) / 2; } }
  view.show(); if (focus) view.first.focus({ preventScroll: true });
};
const go = (id, words) => { const view = views[id]; if (words !== undefined) view.open(words); show(view, true); history.replaceState(null, "", address(view)); };
const route = () => {
  const found = /^#([a-z]+)(?:=(.*))?$/s.exec(location.hash); const view = views[found?.[1]]; if (!view) { if (!current) show(subnet); return; }
  if (found[2]) { let words = null; try { words = decodeURIComponent(found[2]); } catch { /* a broken address: open the view as it was */ } if (words !== null && words.length < 20_000) view.open(words); }
  show(view);
};
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); const view = views[link.dataset.go]; if (view === current) return; show(view); history.pushState(null, "", address(view)); });
for (const button of document.querySelectorAll("[data-try]")) button.addEventListener("click", () => { const view = current; view.open(button.dataset.try); view.show(true); });

for (const [view, start] of [[subnet, "192.168.10.77/26"], [same, "192.168.10.77/24+192.168.10.200"], [split, "10.20.0.0/24:25,26,27,27"], [range, "10.0.0.5-10.0.0.20"], [number, "443"], [text, "Hello, world"], [size, "1 TB@100 Mbit/s"], [time, String(Math.floor(Date.now() / 1000))], [mode, "4755"]]) view.open(start);
window.addEventListener("hashchange", route); window.addEventListener("popstate", route);
document.body.classList.add("bb-ready"); route();
initTheme(); initSiteHeader(); initCommandPalette();
