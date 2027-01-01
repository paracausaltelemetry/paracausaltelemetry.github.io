// Certificates (/certificates/): draws four views of what is in make.js, read.js,
// check.js, sign.js and journey.js, which hold every rule and every word. The keys are
// made in this browser each time the page opens. A pasted certificate stays here too,
// and is never put in the address.
import { initCommandPalette } from "../js/command-palette.js?v=search26";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { CASES, check, scene, verdict } from "./check.js?v=ct13";
import { hex } from "./der.js?v=ct13";
import { PARTIES, journey } from "./journey.js?v=ct13";
import { SITE, makeWorld, request, sha256 } from "./make.js?v=ct13";
import { DAY, Misread, colons, day, describe, listed, notices, open, pem, plural, sameName, signedBy, unpaste } from "./read.js?v=ct13";
import { apart, bitsOf, hashOf, holds, newSeal, nudge, stamp, unseal } from "./sign.js?v=ct13";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const said = $("ct-said"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };

let quiet = 0;
const copy = async (button, value) => {
  try { await navigator.clipboard.writeText(value); } catch { said.textContent = "Copying is blocked here. Select the text instead."; return; }
  button.classList.add("is-copied"); said.textContent = "Copied."; clearTimeout(quiet); quiet = setTimeout(() => { said.textContent = ""; for (const b of document.querySelectorAll(".is-copied")) b.classList.remove("is-copied"); }, 1600);
};
const copier = (name, value, { more, shown = value } = {}) => h("button", { type: "button", class: "ct-answer", "aria-label": `Copy ${name}: ${value}`, onclick: (event) => copy(event.currentTarget, value) }, h("span", { class: "ct-name" }, name), h("span", { class: "ct-value" }, shown, more ? h("small", {}, more) : null), h("span", { class: "ct-copy", "aria-hidden": "true" }));

/* ---------- drawing keys and hashes ---------- */
const squares = (on, wide) => on.map((lit, i) => (lit ? `M${i % wide} ${Math.floor(i / wide)}h1v1h-1z` : "")).join("");
// Every key has its own pattern, made from its fingerprint and the same on both sides, so two
// that are alike can be seen to be alike. No print means nobody can tell which key it was.
const pattern = (print) => {
  const svg = s("svg", { class: `ct-pattern${print ? "" : " is-unknown"}`, viewBox: "-1 -1 10 10", "aria-hidden": "true" }); if (!print) { svg.append(s("path", { d: "M3 3.2c0-2.4 3.4-2.3 3.1 0-.2 1.2-1.6 1.2-1.6 2.6M4.5 7.2v.1" })); return svg; }
  const on = Array.from({ length: 64 }, (_, i) => { const x = i % 8, y = i >> 3; return print[y * 4 + (x < 4 ? x : 7 - x)] > 127; }); svg.append(s("path", { d: squares(on, 8) })); return svg;
};
const tag = (print) => (print ? hex(print.slice(0, 2)) : "");
const keyed = (caption, print, more = "") => h("span", { class: `ct-keyed ${more}` }, h("span", {}, caption, print ? h("code", {}, ` ${tag(print)}`) : null), pattern(print));
const grid = (bytes, differ) => { const bits = bitsOf(bytes), wide = bytes.length > 32 ? 64 : 16; const svg = s("svg", { class: "ct-grid", viewBox: `0 0 ${wide} ${bits.length / wide}`, "shape-rendering": "crispEdges", "aria-hidden": "true" }, s("path", { d: squares(bits.map((bit, i) => bit && !differ?.[i]), wide) })); if (differ) svg.append(s("path", { class: "is-other", d: squares(differ.map((off, i) => off && bits[i]), wide) }), s("path", { class: "is-other is-off", d: squares(differ.map((off, i) => off && !bits[i]), wide) })); return svg; };

let world = null; const prints = new Map(); const printOf = async (c) => { const id = hex(c.key.spki); if (!prints.has(id)) prints.set(id, await sha256(c.key.spki)); return prints.get(id); };

/* ---------- check one ---------- */
const checker = (() => {
  const p = part("check"); const now = { id: "well", address: SITE, days: 0 }; let result = null, picked = "name", turn = 0, faces = [];
  const FROM = -60, TO = 400; const across = (days) => `${Math.max(0, Math.min(1, (days - FROM) / (TO - FROM))) * 100}%`;
  const KIND = (c, at) => (at === 0 ? "Web site" : c.selfmade ? "Root" : c.ca ? "The CA in the middle" : "Another web site");
  // The one thing on each certificate that the check in hand is about.
  const line = (c, at) => ({ name: at ? "" : c.names.length ? `For ${listed(c.names)}` : "For no names", dates: `${day(c.from)} to ${day(c.to)}`, may: c.ca ? "May sign others" : "May not sign others", withdrawn: c.selfmade ? "" : `Number ${c.serial.slice(0, 12)}…`, logged: at ? "" : `${plural(c.exts.some((one) => one.id === "1.3.6.1.4.1.11129.2.4.2") ? 2 : 0, "promise")} from logs`, signed: c.selfmade ? "Signed by itself" : `Says ${c.issuer} signed it`, ends: c.selfmade ? "Signed by itself" : `Signed by ${c.issuer}`, key: at ? "" : "Anyone may have a copy of this" })[picked];
  const lights = () => { const step = result.steps.find((one) => one.id === picked); for (const face of faces) { const lit = step.about.includes(face.at) && step.state !== "skip"; face.box.classList.toggle("is-lit", lit); face.box.classList.toggle("is-wrong", lit && step.state === "no"); face.fact.textContent = line(face.c, face.at) || face.rest; } p("chain").dataset.show = picked; };
  const choose = (id, focus) => { picked = id; for (const b of p("steps").querySelectorAll("button")) { const on = b.value === id; b.setAttribute("aria-expanded", String(on)); b.nextElementSibling.hidden = !on; if (on && focus) b.focus(); } lights(); };
  const card = (c, at, { print, signer, joined, top }) => {
    const fact = h("p", { class: "ct-fact" }); const box = h("div", { class: `ct-card${joined === undefined ? "" : joined ? " is-joined" : " is-broken"}` }, h("div", { class: "ct-who" }, h("small", {}, KIND(c, at)), h("strong", {}, c.name), fact), h("div", { class: "ct-keys" }, top ? null : keyed("Signed with", signer, "is-seal"), keyed("Its key", print, "is-own")), h("button", { type: "button", class: "ct-link", "aria-label": `Read ${c.name}, byte by byte`, onclick: () => { reader.own([c.bytes], true); go("read"); } }, "Read it"));
    faces.push({ box, fact, c, at, rest: c.ca ? "A CA" : `For ${listed(c.names)}` }); return box;
  };
  const draw = async () => {
    const mine = ++turn; const set = await scene(world, now.id, now); const next = await check(set); if (mine !== turn) return; result = next; const { chain, end, broken, steps } = result; const all = await Promise.all(chain.map(printOf)); const roots = await Promise.all(set.device.map(async (one) => { const c = open(one.bytes); return { c, added: one.added, print: await printOf(c) }; })); if (mine !== turn) return;
    faces = []; const known = end ? chain.at(-1) : null; const sent = end ? chain.slice(0, -1) : chain; const good = (at) => chain[at] !== broken;
    const others = roots.filter((one) => !known || hex(one.c.bytes) !== hex(known.bytes)).map((one) => h("p", { class: "ct-spare" }, h("span", {}, one.c.name), pattern(one.print)));
    const root = known ? card(known, chain.length - 1, { print: all.at(-1), top: true }) : null;
    const cards = sent.map((c, at) => { const up = at + 1 < chain.length; const itself = !up && c.selfmade; return card(c, at, { print: all[at], signer: up ? (good(at) ? all[at + 1] : null) : itself ? all[at] : null, joined: up ? good(at) : itself ? undefined : false }); }).reverse();
    const proven = steps.at(-1).state === "yes"; const server = h("div", { class: `ct-card ct-server ${proven ? "is-joined" : "is-broken"}` }, h("div", { class: "ct-who" }, h("small", {}, "The server, just now"), h("strong", {}, proven ? "Signed something new" : "Cannot sign with that key")), h("div", { class: "ct-keys" }, keyed("Signed with", proven ? all[0] : null, "is-seal")));
    p("chain").replaceChildren(h("div", { class: `ct-device${known ? "" : " is-apart"}` }, h("h3", {}, "On your device already"), others, root), h("div", { class: "ct-sent" }, h("h3", {}, "Sent by the web site"), cards, server));
    const v = verdict(result, now.id, now.address); p("verdict").className = `ct-verdict ${v.opens ? "is-good" : "is-bad"}`; p("title").textContent = v.title; p("code").textContent = v.code ?? ""; p("code").hidden = !v.code; p("words").textContent = v.words;
    const first = steps.find((one) => one.state === "no")?.id; const wanted = first ?? ({ wild: "name", company: "ends" }[now.id] ?? "signed");
    p("steps").replaceChildren(...steps.map((step) => h("li", { class: `is-${step.state}` }, h("button", { type: "button", value: step.id, "aria-expanded": "false", onclick: () => choose(step.id) }, h("i", { "aria-hidden": "true" }), h("span", {}, step.title), h("span", { class: "visually-hidden" }, { yes: ": yes", no: ": no", skip: ": not looked at" }[step.state])), h("p", { hidden: true }, step.words))));
    if (now.fresh) { picked = wanted; now.fresh = false; } else if (first && steps.find((one) => one.id === picked).state !== "no") picked = first; choose(picked); clock(set.now);
    p("chain").classList.remove("is-new"); if (!calm.matches && now.moved) { void p("chain").offsetWidth; p("chain").classList.add("is-new"); } now.moved = false;
  };
  const clock = (when) => {
    const off = result.steps[1].state === "no"; p("today").textContent = day(when); p("reset").hidden = !now.days; p("days").value = now.days; p("days").setAttribute("aria-valuetext", day(when)); p("lives").style.setProperty("--at-number", (now.days - FROM) / (TO - FROM)); p("lives").classList.toggle("is-off", off);
    p("lives").replaceChildren(...result.chain.map((c) => { const from = (c.from - world.now) / DAY, to = (c.to - world.now) / DAY; return h("li", {}, h("span", {}, c.name), h("i", {}, h("b", { style: { left: across(from), right: `calc(100% - ${across(to)})` } }))); }).reverse());
  };
  const host = (text) => { const m = /^\s*(?:https?:\/\/)?([^\s/:?#]+)(?:[:/?#].*)?\s*$/i.exec(text); return m && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.?$/i.test(m[1]) ? m[1].toLowerCase() : null; };
  const set = (id, more = {}) => { Object.assign(now, { id, address: SITE, days: CASES[id].days ?? 0, fresh: true, moved: true }, more); p("case").value = id; p("address").value = now.address; bad(""); draw(); };
  const bad = (words) => { p("note").textContent = words; p("note").hidden = !words; };
  p("case").onchange = () => { set(p("case").value); remember(); }; p("another").onclick = () => { const ids = Object.keys(CASES); set(ids[(ids.indexOf(now.id) + 1) % ids.length]); remember(); };
  p("address").oninput = () => { const name = host(p("address").value); if (!name) { bad("Type a web address, such as www.example.com."); return; } bad(""); now.address = name; draw(); }; p("days").oninput = () => { now.days = Number(p("days").value); draw(); }; p("reset").onclick = () => { now.days = 0; draw(); p("days").focus(); };
  return { hash: () => `check${now.id === "well" ? "" : `-${now.id}`}`, open: (words) => set(CASES[words] ? words : "well"), show: () => { if (!result) set(now.id); } };
})();

/* ---------- sign one ---------- */
const signer = (() => {
  const p = part("sign"); const now = { text: "Pay Sam 100 pounds", came: "Pay Sam 100 pounds", other: false }; let keys = null, turn = 0;
  const draw = async () => {
    const mine = ++turn; if (!keys) { const made = await Promise.all([newSeal(), newSeal()]); keys ??= await Promise.all(made.map(async (key) => ({ ...key, print: await sha256(new Uint8Array(await crypto.subtle.exportKey("spki", key.open))) }))); } const used = keys[now.other ? 1 : 0], theirs = keys[0];
    const signature = await stamp(now.text, used); const [first, last, good] = await Promise.all([hashOf(now.text), hashOf(now.came), holds(now.came, signature, theirs)]); if (mine !== turn) return; const opened = unseal(signature, theirs); const differ = apart(last, opened.hash), many = differ.filter(Boolean).length;
    p("hash").replaceChildren(grid(first)); p("signature").replaceChildren(grid(signature)); p("opened").replaceChildren(grid(opened.hash)); p("arrived").replaceChildren(grid(last, opened.fits && many ? differ : null)); p("with").replaceChildren(keyed(now.other ? "Somebody else's private key" : "Your private key", used.print)); p("by").replaceChildren(keyed("Your public key", theirs.print));
    p("opened").parentElement.classList.toggle("is-noise", !opened.fits); p("about").textContent = opened.fits ? "The hash that was signed" : "Only noise: not a hash at all"; p("verdict").className = `ct-verdict ${good ? "is-good" : "is-bad"}`;
    p("title").textContent = good ? "It is yours, and nobody has changed it" : opened.fits ? `${many} of the 256 squares are different` : "You did not sign this"; p("words").textContent = good ? "Both hashes are the same, square for square. Only your private key could have made a signature that opens to this." : opened.fits ? "Any change, however small, changes about half of the hash. The signature still holds the hash of the old words, so everybody can see that this is not what you signed." : "It was signed with another key, so your public key opens it to nonsense. A name on a message proves nothing. The key does.";
    p("change").disabled = now.came !== now.text; p("swap").setAttribute("aria-pressed", String(now.other)); p("mend").hidden = now.came === now.text && !now.other;
    p("answers").replaceChildren(...[["SHA-256 of what you signed", hex(first)], ["SHA-256 of what arrived", hex(last)], ["The signature", hex(signature), `${hex(signature).slice(0, 48)}…`]].map(([name, value, shown]) => h("li", {}, copier(name, value, { shown, more: shown ? plural(signature.length, "byte") : null }))));
  };
  const put = () => { p("text").value = now.text; p("came").value = now.came; }; p("text").oninput = () => { now.text = now.came = p("text").value; p("came").value = now.came; draw(); }; p("came").oninput = () => { now.came = p("came").value; draw(); };
  p("change").onclick = () => { now.came = nudge(now.came); put(); draw(); }; p("swap").onclick = () => { now.other = !now.other; draw(); }; p("mend").onclick = () => { now.came = now.text; now.other = false; put(); draw(); p("change").focus(); };
  return { hash: () => "sign", show: () => { if (!turn) { put(); draw(); } } };
})();

/* ---------- get one ---------- */
const ICONS = { visitor: "M5 5h14v10H5zM2.5 19h19", owner: "M4 4h16v6.5H4zM4 13.5h16V20H4zM7.5 7.2h.01M7.5 16.8h.01", dns: "M4 4h16v16H4zM8 9h8M8 12h8M8 15h5", ca: "M12 3l7.5 2.8v5.4c0 4.8-3.1 7.9-7.5 9.8-4.4-1.9-7.5-5-7.5-9.8V5.8zM9 12l2.2 2.2L15.2 10", logs: "M5 3.5h14V8H5zM5 10h14v4.5H5zM5 16.5h14V21H5zM8 5.8h.01M8 12.2h.01M8 18.8h.01" };
const getter = (() => {
  const p = part("get"); const ids = Object.keys(PARTIES); let steps = [], at = 0, playing = 0, starting = null, rows = [];
  const to = (next, focus = false) => {
    at = next; const step = steps[at]; rows.forEach((row, i) => { row.classList.toggle("is-past", i < at); if (i === at) row.setAttribute("aria-current", "step"); else row.removeAttribute("aria-current"); row.tabIndex = i === at ? 0 : -1; }); if (focus) rows[at].focus({ preventScroll: true });
    for (const name of p("ladder").querySelectorAll(".ct-party")) name.classList.toggle("is-here", [step.from, step.to].includes(name.dataset.party)); p("title").textContent = step.title; p("says").textContent = step.words; p("count").textContent = `${at + 1} of ${steps.length}`; p("back").disabled = !at; p("next").disabled = at === steps.length - 1;
    p("shows").replaceChildren(...step.shows.map(([name, value, dull, key]) => h("div", { class: key ? "has-key" : "" }, h("dt", {}, name), h("dd", { class: dull ? "is-words" : "" }, value), key ? pattern(key) : null))); p("read").hidden = !step.read; if (step.read) p("read").textContent = `${step.read.label}, byte by byte`;
  };
  const halt = () => { clearInterval(playing); playing = 0; p("play").textContent = "Play"; };
  const start = () => (starting ??= journey(world).then((made) => {
    steps = made; rows = steps.map((step, i) => { const a = ids.indexOf(step.from), b = ids.indexOf(step.to); const way = a === b ? "is-self" : a < b ? "is-right" : "is-left"; return h("button", { type: "button", class: `ct-rung ${way}`, style: { "--from": Math.min(a, b), "--span": Math.max(1, Math.abs(a - b)) }, "aria-label": `Step ${i + 1}: ${step.title}`, onclick: () => { halt(); to(i, true); } }, h("i", { "aria-hidden": "true" }), h("span", { "aria-hidden": "true" }, step.short)); });
    p("ladder").replaceChildren(h("div", { class: "ct-parties" }, ids.map((id) => h("span", { class: "ct-party", "data-party": id }, s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: ICONS[id] })), h("b", {}, PARTIES[id])))), h("div", { class: "ct-rungs" }, rows)); to(0);
  }));
  p("back").onclick = () => { halt(); to(at - 1); if (!at) p("next").focus(); }; p("next").onclick = () => { halt(); to(at + 1); if (at === steps.length - 1) p("back").focus(); }; p("read").onclick = () => { halt(); reader.own([steps[at].read.bytes], true); go("read"); };
  p("play").onclick = () => { if (playing) { halt(); return; } if (at === steps.length - 1) to(0); p("play").textContent = "Pause"; playing = setInterval(() => { to(at + 1); if (at === steps.length - 1) halt(); }, 5000); };
  p("ladder").onkeydown = (event) => { const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: steps.length - 1 }[event.key]; if (next === undefined) return; event.preventDefault(); if (steps[next]) { halt(); to(next, true); } };
  return { hash: () => "get", show: start, leave: halt };
})();

/* ---------- read one ---------- */
const reader = (() => {
  const p = part("read"); let docs = [], doc = null, parts = [], group = 0, held = 0, which = "site", mine = null, buttons = [], cells = [], shown = null, turn = 0, still = false, clicked = "";
  const detail = (field) => { const size = field.end - field.from; p("detail").replaceChildren(h("h3", {}, field.name, " ", h("small", {}, `${plural(size, "byte")}, from byte ${field.from}`)), h("p", { class: `ct-big${field.value.length > 60 ? " is-long" : ""}` }, field.value), h("p", {}, field.about)); };
  const light = (at) => { const field = parts[group]?.fields[at]; if (!field) return; if (shown !== field) detail(field); shown = field; cells.forEach((cell, i) => cell.classList.toggle("is-lit", i >= field.from && i < field.end)); buttons.forEach((b, i) => b.classList.toggle("is-lit", i === at)); };
  // A byte that was clicked is in sight already, and must not move from under the mouse.
  const see = (at) => { if (still) return; const box = p("hex"), first = cells[parts[group].fields[at].from]; const top = first.closest("p").offsetTop - box.offsetTop; if (top < box.scrollTop || top + first.offsetHeight * 2 > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top - first.offsetHeight); };
  const hold = (at, focus = false) => { held = at; buttons.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === at)); b.tabIndex = i === at ? 0 : -1; }); light(at); see(at); if (focus) buttons[at].focus({ preventScroll: true }); };
  const into = (at, field = 0) => {
    group = at; shown = null; const one = parts[at]; for (const [i, b] of [...p("groups").children].entries()) b.setAttribute("aria-pressed", String(i === at)); p("what").textContent = one.what; const first = one.fields[0].from, last = one.fields.at(-1).end; cells.forEach((cell, i) => cell.classList.toggle("is-part", i >= first && i < last));
    buttons = one.fields.map((f, i) => h("button", { type: "button", class: "ct-field-box", "aria-pressed": "false", "aria-label": `${f.name}: ${f.value}`, onclick: () => hold(i), onpointerenter: (event) => { if (event.pointerType === "mouse") light(i); }, onpointerleave: () => light(held) }, h("small", {}, f.name), h("b", {}, f.value))); p("fields").replaceChildren(...buttons); hold(Math.min(field, one.fields.length - 1));
  };
  const dump = () => { const wide = 16; cells = Array.from(doc.bytes, (b) => h("i", {}, b.toString(16).padStart(2, "0"))); p("hex").replaceChildren(...Array.from({ length: Math.ceil(cells.length / wide) }, (_, row) => { const from = row * wide; return h("p", {}, h("span", { class: "ct-at" }, from.toString(16).padStart(4, "0")), h("span", { class: "ct-pairs" }, h("span", {}, cells.slice(from, from + 8)), h("span", {}, cells.slice(from + 8, from + wide)))); })); p("length").textContent = plural(cells.length, "byte"); p("hex").scrollTop = 0; };
  const list = (rows) => rows.map(([name, value, more]) => h("li", {}, copier(name, value, more)));
  const pickOne = async (at, field) => {
    doc = docs[at]; const now = new Date(); for (const [i, b] of [...p("several").children].entries()) b.setAttribute("aria-pressed", String(i === at)); parts = describe(doc); dump(); const total = doc.bytes.length;
    p("groups").replaceChildren(...parts.map((one, i) => h("button", { type: "button", "aria-pressed": "false", style: { "--size": Math.sqrt(one.size / total) }, onclick: () => into(i) }, h("b", {}, one.name), h("small", {}, plural(one.fields.length, "field")))));
    const wanted = field ? parts.findIndex((one) => one.fields.some((f) => f.id === field)) : -1; into(Math.max(0, wanted), wanted < 0 ? 0 : parts[wanted].fields.findIndex((f) => f.id === field));
    const cert = doc.kind === "certificate"; const print = colons(await sha256(doc.bytes)).toUpperCase(); if (doc !== docs[at]) return; const left = cert ? Math.floor((doc.to - now) / DAY) : 0;
    p("answers").replaceChildren(...list([[doc.ca ? "CA" : "For", doc.ca || !doc.names.length ? doc.name : listed(doc.names)], cert ? ["Vouched for by", doc.selfmade ? "Itself" : doc.issuer] : null, cert ? ["Good until", day(doc.to)] : null, ["Key", doc.key.name], cert ? ["Serial number", doc.serial] : null, cert ? ["SHA-256 fingerprint", print] : null, ["As text, to paste elsewhere", pem(doc.bytes, cert ? "CERTIFICATE" : "CERTIFICATE REQUEST"), { shown: `-----BEGIN ${cert ? "CERTIFICATE" : "CERTIFICATE REQUEST"}-----…` }]].filter(Boolean)));
    p("life").hidden = !cert; if (cert) p("span").replaceChildren(h("i", {}, h("b", { style: { width: `${Math.max(0, Math.min(1, (now - doc.from) / (doc.to - doc.from))) * 100}%` } })), h("p", {}, h("span", {}, day(doc.from)), h("strong", {}, now < doc.from ? "Not yet good" : left < 0 ? `Ran out ${plural(-left, "day")} ago` : `${plural(left, "day")} left`), h("span", {}, day(doc.to))));
    const notes = notices(doc, now); p("notices").replaceChildren(...(notes.length ? notes : [{ text: "Nothing stands out." }]).map((one) => h("li", { class: one.watch ? "is-watch" : "" }, one.text)));
  };
  // When there are several, each should be signed by the next.
  const tabs = async () => { const all = docs, box = p("several"); box.hidden = all.length < 2; if (box.hidden) { box.replaceChildren(); return; } const by = await Promise.all(all.map((c, i) => (c.kind !== "certificate" || !all[i + 1] || all[i + 1].kind !== "certificate" ? null : sameName(c, all[i + 1]) ? signedBy(c, all[i + 1]) : "no"))); if (docs !== all) return; box.replaceChildren(...all.map((c, i) => h("button", { type: "button", "aria-pressed": String(c === doc), onclick: () => pickOne(i) }, h("b", {}, c.name), h("small", {}, i === all.length - 1 ? (c.selfmade ? "Signed by itself" : `Signed by ${c.issuer ?? "itself"}`) : by[i] === true ? "Signed by the next" : by[i] === null ? "Cannot be checked here" : by[i] === "no" ? "Not signed by the next" : "The signature does not fit")))); };
  const note = (words, wrong = false) => { const box = p("note"); box.hidden = !words; box.textContent = words; box.classList.toggle("is-wrong", wrong); p("reading").classList.toggle("is-stuck", wrong); };
  const show = async (list, field) => { const next = list.map(open); docs = next; note(""); await pickOne(0, field); await tabs(); };
  const example = async (id, field) => { which = id; p("which").value = id; p("own").hidden = true; const mineTurn = ++turn; const bytes = id === "request" ? await request([SITE, "example.com"], world.keys.site) : world.certs[id]; if (mineTurn === turn) await show([bytes], field); };
  const paste = () => { const text = p("text").value; if (!text.trim()) { note("Paste a certificate above. Until then, this is the last example."); return; } turn += 1; try { const list = unpaste(text); mine = text; show(list); } catch (error) { if (!(error instanceof Misread)) throw error; note(error.message, true); } };
  const own = (list) => { which = "own"; p("which").value = "own"; p("own").hidden = false; if (list) p("text").value = list.map((bytes) => { const asks = open(bytes).kind === "request"; return pem(bytes, asks ? "CERTIFICATE REQUEST" : "CERTIFICATE"); }).join(""); if (!docs.length) show([world.certs.site]).then(paste); else paste(); };
  p("which").onchange = () => { if (p("which").value === "own") { own(); p("text").focus(); } else example(p("which").value); remember(); }; p("paste").onclick = () => { own(); p("text").focus(); p("text").select(); remember(); }; p("text").oninput = paste;
  p("fields").onkeydown = (event) => { const at = buttons.indexOf(document.activeElement); const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key]; if (at < 0 || next === undefined) return; event.preventDefault(); if (buttons[next]) hold(next, true); };
  const find = (event) => { const at = cells.indexOf(event.target); if (at < 0) return null; for (const g of [group, ...parts.keys()]) { const i = parts[g].fields.findIndex((f) => at >= f.from && at < f.end); if (i >= 0) return [g, i]; } return null; };
  // The list above can change its length, so keep a clicked byte where it is, and do not take that for the mouse moving.
  const spot = (event) => `${Math.floor(event.clientX)} ${Math.floor(event.clientY)}`; p("hex").onpointerover = (event) => { if (event.pointerType !== "mouse" || clicked === spot(event)) return; clicked = ""; const found = find(event); light(found && found[0] === group ? found[1] : held); }; p("hex").onpointerleave = () => light(held); p("hex").onclick = (event) => { const found = find(event); if (!found) return; clicked = spot(event); const top = event.target.getBoundingClientRect().top; still = true; if (found[0] !== group) into(...found); else hold(found[1]); still = false; scrollBy({ top: event.target.getBoundingClientRect().top - top, behavior: "instant" }); };
  p("commands").replaceChildren(...list([["From a web site, with OpenSSL", "openssl s_client -connect www.example.com:443 -showcerts"], ["In words, with OpenSSL", "openssl x509 -in site.pem -noout -text"], ["In words, on Windows", "certutil -dump site.cer"]]));
  // How far down the words may go, and how tall they are: the grid in certificates.css needs both.
  const box = p("detail").parentElement; const fitted = new ResizeObserver(() => { const dock = getComputedStyle(box).display === "contents" ? p("detail") : box; const all = p("fields").offsetHeight; if (!all) return; p("reach").style.setProperty("--lead", `${Math.min(all, 124)}px`); p("reach").style.setProperty("--dock", `${dock.offsetHeight}px`); }); for (const one of [p("fields"), p("detail"), box]) fitted.observe(one);
  return { own, hash: () => `read-${which}`, open: (words) => { const [id, ...field] = words.split("-"); if (id === "own") { p("text").value ||= mine ?? ""; own(); } else example(id === "request" || world.certs[id] ? (p("which").querySelector(`[value="${id}"]`) ? id : "site") : "site", field.join("-") || null); }, show: () => { if (!docs.length) example("site"); else see(held); } };
})();

/* ---------- moving between them ---------- */
const views = { check: checker, sign: signer, get: getter, read: reader }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
const remember = () => { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); };
const show = (id, words) => { if (current && current !== id) views[current].leave?.(); current = id; for (const view of document.querySelectorAll(".ct-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".ct-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words && views[id].open) views[id].open(words); else views[id].show(); };
const go = (id) => { show(id); history.pushState(null, "", address()); $("certificates").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); };
const route = () => { const m = /^#(check|sign|get|read)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("check"); };

initTheme(); initSiteHeader(); initCommandPalette();
if (globalThis.crypto?.subtle) {
  world = await makeWorld(); for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); history.pushState(null, "", address()); });
  window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("ct-ready");
} else $("ct-stopped").hidden = false;
