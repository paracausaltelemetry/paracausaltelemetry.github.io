// Packets (/packets/): draws three views of what is in build.js, read.js, journey.js
// and fit.js, which hold every rule and every word about a packet. A pasted packet
// stays in this browser, and is never put in the address.
import { initCommandPalette } from "../js/command-palette.js?v=search26";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { EXAMPLES } from "./build.js?v=pk14";
import { TUNNELS, Unfit, answers, explain, fit, share } from "./fit.js?v=pk14";
import { PLACES, ROWS, journey, moral, ownerOf, readers } from "./journey.js?v=pk14";
import { Misread, bitsOf, commas, pairs, read, rows, startOf, unpaste } from "./read.js?v=pk14";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); return node; };
const said = $("pk-said"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const pick = (box, value) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === String(value))); };
const plural = (n, word) => `${commas(n)} ${word}${n === 1 ? "" : "s"}`;

let quiet = 0;
const copy = async (button, value) => {
  try { await navigator.clipboard.writeText(value); } catch { said.textContent = "Copying is blocked here. Select the text instead."; return; }
  button.classList.add("is-copied"); said.textContent = "Copied."; clearTimeout(quiet); quiet = setTimeout(() => { said.textContent = ""; for (const b of document.querySelectorAll(".is-copied")) b.classList.remove("is-copied"); }, 1600);
};
const copier = (name, value, more) => h("button", { type: "button", class: "pk-answer", "aria-label": `Copy ${name}: ${value}`, onclick: (event) => copy(event.currentTarget, value) }, h("span", { class: "pk-name" }, name), h("span", { class: "pk-value" }, value, more ? h("small", {}, more) : null), h("span", { class: "pk-copy", "aria-hidden": "true" }));

/* ---------- follow one ---------- */
const ICONS = {
  laptop: "M5 5h14v10H5zM2.5 19h19", switch: "M3 8h18v8H3zM7 12h.01M11 12h.01M15 12h.01", router: "M3 12h18v7H3zM7.5 12V5M16.5 12V5M7 15.5h.01M11 15.5h.01", net: "M7.2 18.5h9.9a4.1 4.1 0 0 0 .5-8.1A6 6 0 0 0 6.1 11.3a3.7 3.7 0 0 0 1.1 7.2z", vpn: "M12 3l7.5 2.8v5.4c0 4.8-3.1 7.9-7.5 9.8-4.4-1.9-7.5-5-7.5-9.8V5.8zM9 12l2.2 2.2L15.2 10", site: "M4 4h16v6.5H4zM4 13.5h16V20H4zM7.5 7.2h.01M7.5 16.8h.01"
}; ICONS.beyond = ICONS.net;
const icon = (place) => { const svg = s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); svg.append(s("path", { d: ICONS[place] })); return svg; };

const follow = (() => {
  const p = part("follow"), path = p("path"); const now = { https: false, tunnel: false, at: 0 }; let stops = [], cells = [], points = [], line, done, dot, playing = 0, moving = 0, length = 0;
  // The grid: a row for each layer, a column for each machine, and a cell where one meets the other.
  const lay = () => {
    const used = Object.keys(ROWS).filter((row) => stops.some((one) => one.row === row)), places = Object.keys(PLACES).filter((place) => stops.some((one) => one.place === place)); const rowOf = (row) => used.indexOf(row) + 1, last = used.length;
    path.style.setProperty("--columns", places.map((place) => (place === "vpn" ? "minmax(0, var(--wider))" : "minmax(0, 1fr)")).join(" "));
    const svg = s("svg", { class: "pk-line", "aria-hidden": "true" }); line = s("path", { class: "pk-way" }); done = s("path", { class: "pk-done" }); dot = s("rect", { class: "pk-dot", x: -6, y: -6, width: 12, height: 12 }); svg.append(line, done, dot);
    const labels = used.map((row) => h("span", { class: "pk-row", style: { "grid-row": rowOf(row) } }, ROWS[row])); cells = [];
    const columns = places.map((place, x) => {
      const rows = [...new Set([...stops.filter((one) => one.place === place).map((one) => one.row), "link"])];
      // A router opens everything down to the layer it is named for, so those cells are drawn as well.
      const deep = Math.min(...rows.map(rowOf)); const only = place === "beyond" || place === "site" ? ["message", "tls", "tcp", "ip", "link"] : null;
      return used.filter((row) => rowOf(row) >= deep && (!only || only.includes(row))).map((row) => {
        const at = stops.findIndex((one) => one.place === place && one.row === row); const half = place === "vpn" && ["wireguard", "udp", "outer"].includes(row); const props = { class: `pk-cell${half ? " is-half" : ""}`, style: { "grid-row": rowOf(row), "grid-column": x + 2 } };
        const cell = at < 0 ? h("i", props) : h("button", { ...props, type: "button", "aria-label": `${PLACES[place]}, ${ROWS[row]}: ${stops[at].title}`, onclick: () => { halt(); to(at, true); } }); cells.push({ cell, place, row, at }); return cell;
      });
    });
    const names = places.map((place, x) => h("span", { class: "pk-place", "data-place": place, style: { "grid-row": last + 1, "grid-column": x + 2 } }, icon(place), h("b", {}, PLACES[place])));
    path.replaceChildren(svg, ...labels, ...columns.flat(), ...names); route();
  };
  const cellOf = (place, row) => cells.find((c) => c.place === place && c.row === row)?.cell;
  // The way itself: down through the laptop, along the wire, and up as far as each machine reads.
  const route = () => {
    if (!cells.length || !path.offsetWidth) return; const box = path.getBoundingClientRect(); const mid = (place, row, part = 0.5) => { const r = cellOf(place, row).getBoundingClientRect(); return [r.left - box.left + r.width * part, r.top - box.top + r.height / 2]; };
    const spots = []; const wire = mid("laptop", "link")[1]; points = []; const put = (x, y, at) => { points.push([x, y]); if (at !== undefined) spots[at] = points.length - 1; };
    for (const place of Object.keys(PLACES).filter((name) => cellOf(name, "link"))) {
      const here = stops.map((one, at) => ({ ...one, at })).filter((one) => one.place === place);
      if (place === "laptop" || place === "site") for (const one of here) put(...mid(place, one.row), one.at);
      else if (place === "switch") put(...mid(place, "link"), here[0].at);
      else if (place === "vpn") { const x = mid(place, "outer")[0]; put(x, wire); for (const one of here.filter((stop) => stop.row !== "ip")) put(x, mid(place, one.row)[1], one.at); const top = mid(place, "ip", 0.84); put(x, top[1]); put(...top, here.at(-1).at); put(top[0], wire); }
      else { const row = here[0].row, [left, y] = mid(place, row, 0.28), [right] = mid(place, row, 0.72); put(left, wire); put(left, y); put((left + right) / 2, y, here[0].at); put(right, y); put(right, wire); }
    }
    let sum = 0; const lengths = points.map(([x, y], i) => (sum += i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0)); length = sum; stops.forEach((one, at) => { one.along = lengths[spots[at]]; });
    const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""); for (const one of [line, done]) one.setAttribute("d", d); done.style.strokeDasharray = `${length} ${length}`; place(stops[now.at].along);
  };
  let along = 0; const place = (to) => { along = to; done.style.strokeDashoffset = length - to; let left = to; let [x, y] = points[0]; for (let i = 1; i < points.length; i++) { const [ax, ay] = points[i - 1], [bx, by] = points[i], size = Math.hypot(bx - ax, by - ay); if (left <= size) { const t = size ? left / size : 0; x = ax + (bx - ax) * t; y = ay + (by - ay) * t; break; } left -= size; [x, y] = [bx, by]; } dot.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
  const glide = (from, to) => { cancelAnimationFrame(moving); if (calm.matches || Math.abs(to - from) < 1 || !path.offsetWidth) { place(to); return; } const time = Math.min(900, 260 + Math.abs(to - from) * 1.1); let start = 0; const step = (t) => { start ||= t; const k = Math.min(1, (t - start) / time); place(from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k < 1) moving = requestAnimationFrame(step); }; moving = requestAnimationFrame(step); };

  // The packet as it is at this stop: a box for each layer, each holding the next.
  const fact = (f) => h("span", { class: "pk-fact" }, h("small", {}, f.label), " ", f.was ? h("s", {}, h("span", { class: "visually-hidden" }, "was "), f.was) : null, f.was ? " " : null, h("b", { class: f.was ? "is-new" : "" }, f.value), f.who ? h("small", {}, ` ${f.who}`) : null);
  const LAYER = { message: "http", tls: "tls", tcp: "tcp", ip: "ip", outer: "ip", wireguard: "wireguard", udp: "udp", link: "ethernet" };
  const packet = (stop) => {
    const { parts } = stop; const about = LAYER[stop.row]; const outer = parts.findIndex((one) => one.id === about); const box = (i) => {
      const one = parts[i]; const seal = one.id === "sealed"; const lit = stop.act !== "open" && i === outer;
      return h("div", { class: `pk-box${lit ? " is-now" : ""}${seal ? " is-sealed" : ""}${one.fresh && stop.act === "add" && i === 0 ? " is-added" : ""}`, "data-layer": one.id }, h("p", {}, h("strong", {}, one.name), h("i", {}, plural(one.size, "byte")), h("span", { class: "pk-facts" }, seal ? h("span", { class: "pk-fact" }, "Nobody here can read this") : one.facts.map(fact))), parts[i + 1] ? box(i + 1) : null, i === 0 && stop.check ? h("p", { class: "pk-tail" }, h("strong", {}, "Check"), h("i", {}, `${stop.check} bytes`), h("span", { class: "pk-facts" }, h("span", { class: "pk-fact" }, "Shows if anything was damaged on this hop"))) : null);
    }; p("packet").replaceChildren(box(0));
  };
  const to = (at, focus = false) => {
    const from = along; now.at = at; const stop = stops[at];
    for (const { cell, at: its, place, row } of cells) { const current = its === at; if (cell.tagName === "BUTTON") { if (current) cell.setAttribute("aria-current", "step"); else cell.removeAttribute("aria-current"); cell.tabIndex = current ? 0 : -1; } cell.classList.toggle("is-past", its >= 0 ? its < at : stops.findLastIndex((one) => one.place === place) <= at); }
    for (const name of path.querySelectorAll(".pk-place")) name.classList.toggle("is-here", name.dataset.place === stop.place);
    p("title").textContent = stop.title; p("says").textContent = stop.words; p("count").textContent = `${at + 1} of ${stops.length}`; p("back").disabled = at === 0; p("next").disabled = at === stops.length - 1;
    packet(stop); const readable = ["ethernet", "ipv4"].includes(stop.start); p("open").hidden = !readable; const mine = stops[0].bytes.length; p("total").textContent = stop.total === mine ? `${plural(stop.total, "byte")}, all of it the message.` : `${plural(stop.total, "byte")} in all, and ${mine} of them are the message.`;
    const near = { laptop: "switch", switch: "switch", router: "switch" }[stop.place] ?? stop.place; for (const row of p("sees").rows) row.classList.toggle("is-here", row.dataset.place === near && stop.place !== "laptop");
    if (focus) cells.find((c) => c.at === at)?.cell.focus({ preventScroll: true }); glide(from, stop.along ?? 0);
  };
  const halt = () => { clearInterval(playing); playing = 0; p("play").textContent = "Play"; };
  const play = () => { if (playing) { halt(); return; } if (now.at === stops.length - 1) to(0); p("play").textContent = "Pause"; playing = setInterval(() => { to(now.at + 1); if (now.at === stops.length - 1) halt(); }, 4500); };
  const table = () => { const who = (value) => { const name = ownerOf(value); return h("td", {}, h("b", {}, name ? name[0].toUpperCase() + name.slice(1) : value), h("small", {}, value)); }; p("sees").replaceChildren(...readers(now).map((r) => h("tr", { "data-place": r.place }, h("th", { scope: "row" }, r.who), who(r.from), who(r.to), h("td", { class: r.message ? "pk-can" : "pk-cannot" }, h("b", {}, r.message ? "Readable" : "Sealed"))))); p("moral").textContent = moral(now); };
  const build = (keep) => { const old = keep && stops[now.at]; stops = journey(now); const same = old ? stops.findIndex((one) => one.place === old.place && one.row === old.row) : 0; halt(); lay(); table(); along = 0; now.at = Math.max(0, same); route(); along = stops[now.at].along ?? 0; to(now.at); for (const name of ["https", "tunnel"]) p(name).setAttribute("aria-pressed", String(now[name])); };
  for (const name of ["https", "tunnel"]) p(name).onclick = () => { now[name] = !now[name]; build(true); remember(); };
  p("back").onclick = () => { halt(); to(now.at - 1); if (now.at === 0) p("next").focus(); }; p("next").onclick = () => { halt(); to(now.at + 1); if (now.at === stops.length - 1) p("back").focus(); }; p("play").onclick = play; p("open").onclick = () => { halt(); reader.own(stops[now.at].bytes, true); go("read"); };
  path.onkeydown = (event) => { const next = { ArrowRight: now.at + 1, ArrowDown: now.at + 1, ArrowLeft: now.at - 1, ArrowUp: now.at - 1, Home: 0, End: stops.length - 1 }[event.key]; if (next === undefined) return; event.preventDefault(); if (stops[next]) { halt(); to(next, true); } };
  new ResizeObserver(route).observe(path); document.fonts?.ready.then(route);
  return { hash: () => `follow${now.https ? "-https" : ""}${now.tunnel ? "-vpn" : ""}`, open: (words) => { now.https = words.includes("https"); now.tunnel = words.includes("vpn"); build(true); }, show: () => { if (!stops.length) build(false); else route(); }, leave: halt };
})();

/* ---------- read one ---------- */
const reader = (() => {
  const p = part("read"); let doc = null, layer = 0, held = 0, which = "syn", buttons = [], cells = [], shown = null, mine = null, made = true;
  const fieldsOf = () => doc.layers[layer].fields; const bytesIn = (field) => [field.from >> 3, (field.from + field.bits - 1) >> 3];
  const detail = (field) => {
    const bits = bitsOf(doc, field), [first, last] = bytesIn(field); const size = field.bits % 8 || field.bits < 8 ? plural(field.bits, "bit") : plural(field.bits / 8, "byte");
    p("detail").replaceChildren(h("h3", {}, field.name, " ", h("small", {}, `${size}, ${first === last ? `in byte ${first}` : `bytes ${first} to ${last}`}`)), h("p", { class: "pk-big" }, field.shown || "(nothing)"), h("p", {}, field.about),
      bits ? h("p", { class: "pk-bits" }, bits.map((one) => h("span", {}, h("code", {}, one.hex), h("span", { class: "pk-eight" }, one.bits.map(([bit, own]) => h("i", { class: own ? "is-own" : "" }, bit)))))) : "");
    p("filters").hidden = !field.ws && !field.dump; p("finds").replaceChildren(...[["Wireshark", field.ws], ["tcpdump", field.dump]].filter(([, filter]) => filter).map(([name, filter]) => h("li", {}, copier(name, filter))));
  };
  const light = (at) => { const field = fieldsOf()[at]; if (!field) return; if (shown !== field) detail(field); shown = field; const [first, last] = bytesIn(field); cells.forEach((cell, i) => cell.classList.toggle("is-lit", i >= first && i <= last)); buttons.forEach((b, i) => b.classList.toggle("is-lit", i === at)); };
  const hold = (at, focus = false) => { held = at; buttons.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === at)); b.tabIndex = i === at ? 0 : -1; }); light(at); see(at); if (focus) buttons[at].focus({ preventScroll: true }); };
  // A long packet scrolls in its own box, so bring the picked bytes into it.
  const see = (at) => { const box = p("hex"), cell = cells[bytesIn(fieldsOf()[at])[0]]; if (box.scrollHeight <= box.clientHeight + 1) return; const top = cell.closest("p").offsetTop - box.offsetTop; if (top < box.scrollTop || top + cell.offsetHeight * 2 > box.scrollTop + box.clientHeight) box.scrollTop = top - cell.offsetHeight; };
  const open = (at, field = 0) => {
    layer = at; shown = null; const l = doc.layers[at]; for (const [i, b] of [...p("layers").children].entries()) b.setAttribute("aria-pressed", String(i === at)); p("name").textContent = l.name; p("what").textContent = l.what; buttons = [];
    const grid = l.wide; p("fields").style.setProperty("--wide", grid ?? 1); p("fields").classList.toggle("is-list", !grid); p("ruler").hidden = !grid; if (grid) p("ruler").replaceChildren(...Array.from({ length: grid / 8 + 1 }, (_, i) => h("i", { style: { left: `${i * 800 / grid}%` } }, String(i * 8))));
    p("fields").replaceChildren(...rows(l).map((row) => h("div", { class: "pk-fields-row" }, row.map((f) => { const i = l.fields.indexOf(f); const tiny = f.bits <= 3 && grid; const b = h("button", { type: "button", class: `pk-field-box${tiny ? " is-tiny" : ""}`, style: { "--bits": Math.min(f.bits, grid ?? f.bits), "--fit": `${Math.max(4, Math.min(22, tiny ? 4 : Math.max(f.name.length, f.shown.length * 1.1)))}ch` }, "aria-pressed": "false", "aria-label": `${f.name}: ${f.shown}`, title: tiny && f.short !== f.name ? f.name : undefined, onclick: () => hold(i), onpointerenter: (event) => { if (event.pointerType === "mouse") light(i); }, onpointerleave: () => light(held) }, h("small", {}, tiny ? f.short : f.name), h("b", {}, f.shown)); buttons[i] = b; return b; }))));
    const end = Math.max(...l.fields.map((f) => bytesIn(f)[1])); cells.forEach((cell, i) => cell.classList.toggle("is-layer", l.fields.some((f) => { const [a, b] = bytesIn(f); return i >= a && i <= b; }) && i <= end)); hold(Math.min(field, l.fields.length - 1));
  };
  const dump = () => {
    const width = 16; cells = pairs(doc.bytes).map((pair) => h("i", {}, pair)); const letters = doc.bytes.map((b) => (b > 32 && b < 127 ? String.fromCharCode(b) : b === 32 ? "\u00a0" : "."));
    p("hex").replaceChildren(...Array.from({ length: Math.ceil(cells.length / width) }, (_, row) => { const from = row * width; return h("p", {}, h("span", { class: "pk-at" }, from.toString(16).padStart(4, "0")), h("span", { class: "pk-pairs" }, h("span", {}, cells.slice(from, from + 8)), h("span", {}, cells.slice(from + 8, from + width))), h("span", { class: "pk-text", "aria-hidden": "true" }, letters.slice(from, from + width).join(""))); })); p("length").textContent = plural(cells.length, "byte");
  };
  // The field that owns a byte, looking first in the layer that is open.
  const find = (at) => { const order = [layer, ...doc.layers.keys()]; for (const l of order) { const i = doc.layers[l].fields.findIndex((f) => { const [a, b] = bytesIn(f); return at >= a && at <= b; }); if (i >= 0) return [l, i]; } return null; };
  const show = (bytes, { layer: want, look, start = "ethernet", ours = true } = {}) => {
    doc = read(bytes, { start, made: ours }); dump(); p("layers").replaceChildren(...doc.layers.map((l, i) => h("button", { type: "button", "aria-pressed": "false", style: { "--size": Math.sqrt(l.id === "sealed" ? l.end - l.at : l.size) }, onclick: () => open(i) }, h("b", {}, l.name), h("small", {}, l.line || plural(l.size, "byte")))));
    const [first, name] = look ?? []; const at = Math.max(0, doc.layers.findIndex((l) => l.id === (want ?? first ?? doc.layers.find((one) => ["tcp", "udp", "icmp", "icmpv6", "arp"].includes(one.id))?.id))); open(at, doc.layers[at].id === first ? Math.max(0, doc.layers[at].fields.findIndex((f) => f.name === name)) : 0); note(doc.note);
  };
  const note = (words, wrong = false) => { const box = p("note"); box.hidden = !words; box.textContent = words; box.classList.toggle("is-wrong", wrong); p("reading").classList.toggle("is-stuck", wrong); };
  const example = (id, want) => { const one = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]; which = one.id; p("which").value = one.id; p("own").hidden = true; show(one.bytes, { layer: want, look: one.look }); };
  const paste = () => { const text = p("bytes").value; if (!text.trim()) { note("Paste a packet above. Until then, this is the last example."); return; } try { const bytes = unpaste(text); mine = bytes; show(bytes, { start: startOf(bytes), ours: made }); } catch (error) { if (!(error instanceof Misread)) throw error; note(error.message, true); } };
  const own = (bytes, ours) => { which = "own"; made = Boolean(ours); p("which").value = "own"; p("own").hidden = false; if (bytes) p("bytes").value = pairs(bytes).join(" "); if (!doc) show(EXAMPLES[0].bytes); paste(); };
  p("which").onchange = () => { if (p("which").value === "own") { own(null, false); p("bytes").focus(); } else example(p("which").value); remember(); }; p("paste").onclick = () => { own(null, false); p("bytes").focus(); p("bytes").select(); remember(); }; p("bytes").oninput = () => { made = false; paste(); };
  // How far down the words may go, and how tall they are: the grid in packets.css needs both.
  const box = p("detail").parentElement; const fitted = new ResizeObserver(() => {
    const dock = getComputedStyle(box).display === "contents" ? p("detail") : box;
    const all = p("fields").offsetHeight; if (!all) return; p("reach").style.setProperty("--lead", `${Math.min(all, 124)}px`); p("reach").style.setProperty("--dock", `${dock.offsetHeight}px`);
  }); for (const one of [p("fields"), p("detail"), box]) fitted.observe(one);
  p("fields").onkeydown = (event) => { const at = buttons.indexOf(document.activeElement); const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key]; if (at < 0 || next === undefined) return; event.preventDefault(); if (buttons[next]) hold(next, true); };
  const byte = (event) => { const at = cells.indexOf(event.target); return at < 0 ? null : find(at); };
  p("hex").onpointerover = (event) => { if (event.pointerType !== "mouse") return; const found = byte(event); if (found && found[0] === layer) light(found[1]); else light(held); }; p("hex").onpointerleave = () => light(held); p("hex").onclick = (event) => { const found = byte(event); if (!found) return; if (found[0] !== layer) open(found[0], found[1]); else hold(found[1]); };
  return { own, hash: () => (which === "own" ? "read-own" : `read-${which}${doc ? `-${doc.layers[layer].id}` : ""}`), open: (words) => { const [id, want] = words.split("-"); if (id === "own") own(mine, made); else example(id || "syn", want); }, show: () => { if (!doc) example("syn"); } };
})();

/* ---------- what fits ---------- */
const sizes = (() => {
  const p = part("fit"); const now = { mtu: 1500, six: false, tunnel: "none", size: 4000 }; const MOST = 7; let held = "";
  const number = (text) => { const m = /^\s*([\d.,\s]+?)\s*(k|m|g)?b?(?:ytes?)?\s*$/i.exec(text); if (!m) return NaN; return Math.round(Number(m[1].replace(/[,\s]/g, "")) * { k: 1e3, m: 1e6, g: 1e9 }[(m[2] ?? "").toLowerCase()] || Number(m[1].replace(/[,\s]/g, ""))); };
  const light = (what) => { if (what) p("cut").dataset.show = what; else delete p("cut").dataset.show; };
  const bar = (f, data, i) => { const slice = (one) => h("i", { class: `is-${one.id}`, "data-part-name": one.name, style: { "flex-grow": one.bytes } }); const ends = f.parts.filter((one) => /seal/i.test(one.name)); const fronts = f.parts.filter((one) => !ends.includes(one)); return h("div", { class: "pk-bar" }, h("span", {}, commas(i + 1)), h("p", {}, fronts.map(slice), h("i", { class: "is-room", style: { "flex-grow": data } }, h("b", {}, commas(data))), ends.map(slice), f.room > data ? h("i", { class: "is-spare", style: { "flex-grow": f.room - data } }) : null)); };
  const draw = () => {
    let f; const box = p("note"); try { f = fit(now); } catch (error) { if (!(error instanceof Unfit)) throw error; box.hidden = false; box.textContent = error.message; box.classList.add("is-wrong"); p().classList.add("is-stuck"); return; } box.hidden = true; p().classList.remove("is-stuck");
    pick(p("six"), now.six ? 6 : 4); pick(p("tunnel"), now.tunnel); const many = Math.min(f.count, f.count > MOST ? MOST - 1 : MOST);
    p("bars").replaceChildren(...Array.from({ length: many }, (_, i) => bar(f, i === f.count - 1 ? f.last : f.room, i)), ...(f.count > many ? [h("p", { class: "pk-more" }, `and ${commas(f.count - many)} more${f.last === f.room ? "" : `, the last with ${commas(f.last)}`}`)] : []));
    p("key").replaceChildren(h("strong", {}, `${plural(f.count, "packet")}.`), ` ${commas(f.sent)} bytes are sent to deliver ${commas(f.size)}, so ${share(f.size, f.sent)} of it is yours. Each bar is one packet, to scale.`);
    p("parts").replaceChildren(...[...f.parts, { id: "room", name: "Your data", bytes: f.room, about: "What is left." }].map((one) => h("li", { "data-kind": one.id, onpointerenter: () => light(one.id), onpointerleave: () => light(held) }, h("i", { class: `is-${one.id}` }), h("b", {}, one.name), h("span", {}, commas(one.bytes)), h("small", {}, one.about)))); p("answers").replaceChildren(...answers(f).map((a) => h("li", {}, copier(a.name, a.value, a.more))));
    held = ""; light(""); p("steps").replaceChildren(...explain(f).map(({ show, text, watch }) => h("li", { class: watch ? "is-watch" : "" }, h("button", { type: "button", "aria-pressed": "false", onclick: (event) => { const on = event.currentTarget.getAttribute("aria-pressed") !== "true"; held = on ? show : ""; for (const b of p("steps").querySelectorAll("button")) b.setAttribute("aria-pressed", String(on && b === event.currentTarget)); light(held); }, onpointerenter: (event) => { if (event.pointerType === "mouse") light(show); }, onpointerleave: () => light(held) }, text))));
  };
  const put = () => { p("mtu").value = String(now.mtu); p("size").value = commas(now.size); };
  for (const name of ["mtu", "size"]) p(name).oninput = () => { now[name] = number(p(name).value); draw(); remember(); };
  p("six").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.six = b.value === "6"; draw(); remember(); } }; p("tunnel").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.tunnel = b.value; draw(); remember(); } };
  for (const b of p().querySelectorAll("[data-try]")) b.onclick = () => { const [name, value] = b.dataset.try.split("="); now[name] = Number(value); put(); draw(); remember(); };
  return { hash: () => `fit${now.mtu === 1500 && !now.six && now.tunnel === "none" && now.size === 4000 ? "" : `=${now.mtu},${now.six ? 6 : 4},${now.tunnel},${now.size}`}`, open: (words) => { const m = /^=(\d{1,6}),([46]),(\w+),(\d{1,13})$/.exec(words); if (m && TUNNELS[m[3]]) Object.assign(now, { mtu: Number(m[1]), six: m[2] === "6", tunnel: m[3], size: Number(m[4]) }); put(); draw(); }, show: () => { if (!p("bars").children.length) { put(); draw(); } } };
})();

/* ---------- moving between them ---------- */
const views = { follow, read: reader, fit: sizes }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
const remember = () => { clearTimeout(saving); saving = setTimeout(() => { if (!document.querySelector(".pk-view.is-stuck:not([hidden])")) history.replaceState(null, "", address()); }, 250); };
const show = (id) => { if (current && current !== id) views[current].leave?.(); current = id; for (const view of document.querySelectorAll(".pk-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".pk-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); views[id].show(); };
const go = (id) => { show(id); history.pushState(null, "", address()); $("packets").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); };
const route = () => { const m = /^#(follow|read|fit)(.*)$/.exec(location.hash); if (!m) { if (!current) show("follow"); return; } show(m[1]); if (m[2]) views[m[1]].open(m[2].replace(/^-/, "")); };
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); history.pushState(null, "", address()); });
window.addEventListener("hashchange", route); window.addEventListener("popstate", route);
document.body.classList.add("pk-ready"); route();
initTheme(); initSiteHeader(); initCommandPalette();
