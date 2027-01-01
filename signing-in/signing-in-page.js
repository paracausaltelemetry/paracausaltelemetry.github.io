// Signing in (/signing-in/): draws four views of what is in ways.js, stops.js, after.js and
// read.js, which hold every rule and every word. The keys, codes and tokens are made in this
// browser each time the page opens. A pasted token stays here too, and is never put in the
// address. Red means that a thief has it or gets in, and nothing else.
import { initCommandPalette } from "../js/command-palette.js?v=search27";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { BEFORE, MARKS, SINCE, STOLEN, along, inWords, summary, until, useless } from "./after.js?v=si11";
import { IDP, WHO, letters, makeWorld, token, url64 } from "./make.js?v=si11";
import { Misread, clock, read } from "./read.js?v=si11";
import { ANSWERS, ATTACKS, KINDS, outcome } from "./stops.js?v=si11";
import { THINGS, WAYS, ending, follow } from "./ways.js?v=si11";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
let world = null;

/* ---------- follow one ---------- */
const ICONS = { phone: "M8 2.5h8v19H8zM11 18.5h2", you: "M5 5h14v10H5zM2.5 19h19", thief: "M3 9.5h18M6.5 9.5L8 4h8l1.5 5.5M8 15a2.2 2.2 0 1 0 .01 0M16 15a2.2 2.2 0 1 0 .01 0M10.2 16.6c1-.8 2.6-.8 3.6 0", site: "M4 4h16v6.5H4zM4 13.5h16V20H4zM7.5 7.2h.01M7.5 16.8h.01", server: "M4 4h16v6.5H4zM4 13.5h16V20H4zM7.5 7.2h.01M7.5 16.8h.01", notes: "M5 3.5h14v17H5zM8.5 8h7M8.5 12h7M8.5 16h4", idp: "M3.5 5h17v14h-17zM9 9.2a1.8 1.8 0 1 0 .01 0M6 16c.4-2 5.6-2 6 0M14.5 10h3.5M14.5 13.5h3.5", dc: "M12 3l7.5 2.8v5.4c0 4.8-3.1 7.9-7.5 9.8-4.4-1.9-7.5-5-7.5-9.8V5.8zM12 9v5M10 11.5h4" };
const follower = (() => {
  const p = part("follow"), made = new Map(); let way = "password", middle = false, scene = null, at = 0, playing = 0, rows = [], turn = 0, about = null;
  const halt = () => { clearInterval(playing); playing = 0; p("play").textContent = "Play"; };
  const tell = (who, id) => { const same = about && about[0] === who && about[1] === id; about = same ? null : [who, id]; hold(); if (!same) p("holds").querySelector("[aria-expanded=true]")?.focus({ preventScroll: true }); };
  // What everybody has after this step. A thing that was not there a step ago is marked, and one that is picked says what it is.
  const hold = () => {
    const now = scene.steps[at].holds, was = at ? scene.steps[at - 1].holds : Object.fromEntries(scene.parties.map(([id]) => [id, scene.start[id] ?? []])); if (about && !now[about[0]]?.includes(about[1])) about = null;
    p("holds").replaceChildren(...scene.parties.map(([id, name]) => h("li", { class: id === "thief" ? "is-thief" : "" }, h("h4", {}, name), now[id].length ? h("div", { class: "si-things" }, now[id].map((thing) => h("button", { type: "button", class: was[id].includes(thing) ? "" : "is-new", "aria-expanded": String(about?.[0] === id && about[1] === thing), onclick: () => tell(id, thing) }, THINGS[thing].name))) : h("p", {}, id === "thief" ? "Nothing yet" : "Nothing"))));
    p("about").hidden = !about; if (about) { const thing = THINGS[about[1]]; p("about").replaceChildren(h("strong", {}, `${thing.name}. `), `${thing.is} `, ...(thing.after ? [h("a", { href: "/signing-in/#after", onclick: (event) => { event.preventDefault(); after.pick(thing.after); go("after"); } }, "What if it is stolen?")] : [])); }
  };
  const to = (next, focus = false) => {
    at = next; const step = scene.steps[at]; rows.forEach((row, i) => { row.classList.toggle("is-past", i < at); if (i === at) row.setAttribute("aria-current", "step"); else row.removeAttribute("aria-current"); row.tabIndex = i === at ? 0 : -1; }); if (focus) rows[at].focus({ preventScroll: true });
    for (const name of p("ladder").querySelectorAll(".si-party")) name.classList.toggle("is-here", [step.from, step.to].includes(name.dataset.party)); p("title").textContent = step.title; p("says").textContent = step.words; p("count").textContent = `${at + 1} of ${scene.steps.length}`; p("back").disabled = !at; p("next").disabled = at === scene.steps.length - 1;
    p("shows").replaceChildren(...step.shows.map(([name, value, kind]) => h("div", { class: kind === "sealed" ? "is-sealed" : "" }, h("dt", {}, name), h("dd", { class: kind ? "is-words" : "" }, value))), step.log ? h("div", {}, h("dt", {}, "Written down as"), h("dd", { class: "is-words" }, h("a", { href: `/observer/?id=${step.log[0]}` }, step.log[1]))) : ""); p("shows").hidden = !step.shows.length && !step.log; p("read").hidden = !step.read; if (step.read) p("read").textContent = step.read === "cookie" ? "Read the cookie" : "Read the ID token"; hold();
  };
  const draw = (keep = 0) => {
    const ids = scene.parties.map(([id]) => id); rows = scene.steps.map((step, i) => { const a = ids.indexOf(step.from), b = ids.indexOf(step.to); return h("button", { type: "button", class: `si-rung ${a === b ? "is-self" : a < b ? "is-right" : "is-left"}${a === b && a === ids.length - 1 ? " is-last" : ""}${step.gets.thief ? " is-taken" : ""}`, style: { "--from": Math.min(a, b), "--span": Math.max(1, Math.abs(a - b)) }, "aria-label": `Step ${i + 1}: ${step.title}`, onclick: () => { halt(); to(i, true); } }, h("i", { "aria-hidden": "true" }), h("span", { "aria-hidden": "true" }, step.short)); });
    p("ladder").style.setProperty("--slot", `${100 / ids.length}%`); p("ladder").replaceChildren(h("div", { class: "si-parties" }, scene.parties.map(([id, name]) => h("span", { class: `si-party${id === "thief" ? " is-thief" : ""}`, "data-party": id }, s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: ICONS[id] })), h("b", {}, name)))), h("div", { class: "si-rungs" }, rows));
    p("end").className = `si-end${scene.thief ? " is-thief" : ""}`; p("end").textContent = `${ending(way, middle)}.`; to(Math.min(keep, rows.length - 1));
  };
  const show = async (keep = 0) => { const mine = ++turn, key = `${way}-${middle}`; halt(); press(p("ways"), way); p("middle").setAttribute("aria-pressed", String(middle)); if (!made.has(key)) made.set(key, follow(way, middle, world)); const next = await made.get(key); if (mine !== turn) return; scene = next; about = null; draw(keep); };
  p("ways").append(...Object.entries(WAYS).map(([id, name]) => h("button", { type: "button", "data-id": id, "aria-pressed": "false", onclick: () => { way = id; show(); remember(); } }, name)));
  p("middle").onclick = () => { middle = !middle; show(); remember(); }; p("back").onclick = () => { halt(); to(at - 1); if (!at) p("next").focus(); }; p("next").onclick = () => { halt(); to(at + 1); if (at === rows.length - 1) p("back").focus(); }; p("read").onclick = () => { reader.example(scene.steps[at].read); go("read"); };
  p("play").onclick = () => { if (playing) { halt(); return; } if (at === rows.length - 1) to(0); p("play").textContent = "Pause"; playing = setInterval(() => { to(at + 1); if (at === rows.length - 1) halt(); }, 5000); };
  p("ladder").onkeydown = (event) => { const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[event.key]; if (next === undefined) return; event.preventDefault(); if (rows[next]) { halt(); to(next, true); } };
  return { hash: () => `follow-${way}${middle ? "-middle" : ""}`, open: (words) => { const [id, mid] = words.split("-"); if (WAYS[id]) { way = id; middle = mid === "middle"; } show(); }, show: () => (scene ? undefined : show()), leave: halt };
})();

/* ---------- what stops what ---------- */
const grid = (() => {
  const p = part("stops"), kinds = Object.keys(KINDS), attacks = Object.keys(ATTACKS); let kind = "number", attack = "middle", cells = new Map();
  const pick = (k, a, focus = false) => {
    kind = k; attack = a; const { result, words } = outcome(k, a); for (const [key, cell] of cells) { const on = key === `${k} ${a}`; cell.setAttribute("aria-pressed", String(on)); cell.tabIndex = on ? 0 : -1; if (on && focus) cell.focus({ preventScroll: true }); }
    for (const one of p("grid").querySelectorAll("[data-kind], [data-attack]")) one.classList.toggle("is-here", one.dataset.kind === k || one.dataset.attack === a); p("answer").className = `is-${result}`; p("answer").textContent = ANSWERS[result]; p("attack").textContent = ATTACKS[a].long; p("kind").textContent = KINDS[k].long; p("words").textContent = words;
  };
  const draw = () => { p("grid").replaceChildren(h("thead", {}, h("tr", {}, h("td", {}), kinds.map((k) => h("th", { scope: "col", "data-kind": k }, h("span", {}, KINDS[k].name))))), h("tbody", {}, attacks.map((a) => h("tr", {}, h("th", { scope: "row", "data-attack": a }, ATTACKS[a].name), kinds.map((k) => { const { result } = outcome(k, a); const cell = h("button", { type: "button", class: `is-${result}`, "aria-label": `${ATTACKS[a].name}, ${KINDS[k].long}: ${ANSWERS[result]}`, onclick: () => { pick(k, a); remember(); } }); cells.set(`${k} ${a}`, cell); return h("td", {}, cell); }))))); pick(kind, attack); };
  p("grid").onkeydown = (event) => { const x = kinds.indexOf(kind), y = attacks.indexOf(attack); const next = { ArrowRight: [x + 1, y], ArrowLeft: [x - 1, y], ArrowDown: [x, y + 1], ArrowUp: [x, y - 1], Home: [0, y], End: [kinds.length - 1, y] }[event.key]; if (!next) return; event.preventDefault(); if (kinds[next[0]] && attacks[next[1]]) { pick(kinds[next[0]], attacks[next[1]], true); remember(); } };
  p("on").onclick = () => go("after");
  return { hash: () => `stops-${attack}-${kind}`, open: (words) => { if (!cells.size) draw(); const [a, k] = words.split("-"); if (ATTACKS[a] && KINDS[k]) pick(k, a); }, show: () => { if (!cells.size) draw(); } };
})();

/* ---------- after a theft ---------- */
const after = (() => {
  const p = part("after"), before = new Set(), since = new Set(); let open = "tgt", rows = null, last = null;
  const why = (id) => { const { why: words } = until(id, before, since), idle = [...since].map((act) => [act, useless(id, act, before)]).filter(([, text]) => text); const said = new Set([words]); return [h("p", {}, words), ...idle.filter(([, text]) => !said.has(text) && said.add(text)).map(([act, text]) => h("p", { class: "is-idle" }, h("strong", {}, `${SINCE[act].name}: no help. `), text)), h("p", { class: "si-where" }, `Taken from: ${STOLEN[id].where[0].toLowerCase()}${STOLEN[id].where.slice(1)}.`)]; };
  const draw = () => {
    for (const [name, set] of [["before", before], ["since", since]]) for (const b of p(name).querySelectorAll("button")) b.setAttribute("aria-pressed", String(set.has(b.dataset.id))); p("sum").textContent = summary(before, since); p("reset").hidden = !before.size && !since.size;
    for (const [id, row] of rows) { const { hours, unsure } = until(id, before, since); row.item.className = hours === null ? "is-safe" : hours === 0 ? "is-gone" : unsure ? "is-unsure" : ""; row.bar.style.setProperty("--long", hours === null ? 0 : along(hours)); row.left.textContent = unsure ? "The site decides" : inWords(hours); const on = open === id; row.button.setAttribute("aria-expanded", String(on)); row.more.hidden = !on; if (on) row.more.replaceChildren(...why(id)); }
  };
  const build = () => {
    const toggle = (set, act) => { last = act; if (set.has(act)) set.delete(act); else set.add(act); draw(); remember(); };
    for (const [name, from, set] of [["before", BEFORE, before], ["since", SINCE, since]]) p(name).append(...Object.entries(from).map(([id, one]) => h("button", { type: "button", class: "si-switch", "data-id": id, "aria-pressed": "false", title: one.is, onclick: () => toggle(set, id) }, one.name)));
    p("marks").append(...MARKS.map(([hours, name]) => h("span", { style: { "--at": along(hours) } }, name))); rows = new Map(Object.entries(STOLEN).map(([id, one]) => { const bar = h("i", { "aria-hidden": "true" }), left = h("span", { class: "si-left" }), button = h("button", { type: "button", "aria-expanded": "false", onclick: () => { open = open === id ? null : id; draw(); } }, h("b", {}, one.name), left, h("span", { class: "si-bar" }, bar)), more = h("div", { class: "si-why" }); return [id, { item: h("li", {}, button, more), button, bar, left, more }]; })); p("rows").append(...[...rows.values()].map((row) => row.item));
    p("reset").onclick = () => { before.clear(); since.clear(); draw(); remember(); (last && p("since").querySelector(`[data-id="${last}"]`) || p("since").querySelector("button")).focus({ preventScroll: true }); }; draw();
  };
  return { hash: () => ["after", ...before, ...since].join("-"), pick: (id) => { open = id; if (rows) draw(); }, open: (words) => { before.clear(); since.clear(); for (const id of words.split("-")) if (BEFORE[id]) before.add(id); else if (SINCE[id]) since.add(id); if (rows) draw(); else build(); }, show: () => { if (!rows) build(); } };
})();

/* ---------- read one ---------- */
const reader = (() => {
  const p = part("read"); let which = null, mine = "", turn = 0;
  const seconds = () => Math.floor(Date.now() / 1000);
  const EXAMPLES = {
    id: async () => world.idToken, access: async () => world.accessToken,
    app: async () => token({ iss: IDP.origin, sub: "backup-job", aud: "https://api.example.com", azp: "backup-job", idtyp: "app", roles: ["files.read.all"], iat: seconds(), nbf: seconds(), exp: seconds() + 3600 }, world.signer, { kid: world.kid, typ: "at+jwt" }),
    forged: async () => `${url64(letters(JSON.stringify({ alg: "none", typ: "JWT" })))}.${url64(letters(JSON.stringify({ iss: IDP.origin, sub: "admin", name: "Not really the administrator" })))}.`,
    cookie: async () => `Set-Cookie: __Host-session=${world.cookie}; Secure; HttpOnly; SameSite=Lax; Path=/`, weak: async () => `Set-Cookie: session=${WHO}-${world.number}; Domain=example.com; Path=/; Max-Age=31536000`
  };
  const list = (rows) => rows.map(({ name, value, says, plain }) => h("div", {}, h("dt", {}, name), h("dd", {}, h("code", {}, value), plain ? h("strong", {}, plain) : null, says ? h("span", {}, says) : null)));
  const draw = (text) => {
    let one; try { one = read(text); } catch (error) { if (!(error instanceof Misread)) throw error; p("note").textContent = error.message; p("note").classList.toggle("is-wrong", Boolean(text.trim())); p("note").hidden = false; p("reading").hidden = true; return; } p("note").hidden = true; p("reading").hidden = false;
    p("what").textContent = `${one.what}${one.signed ? `, signed ${one.signed === "nobody" ? "by" : "with"} ${one.signed}` : ""}`; p("text").replaceChildren(...(one.parts ? one.parts.flatMap((bit, i) => [i ? "." : "", h("span", { class: `is-${["head", "body", "seal"][i]}` }, bit)]) : [text.trim()])); p("key").hidden = !one.parts;
    p("life").hidden = !one.life; if (one.life) { const { from, until: end } = one.life, now = new Date(); p("life").replaceChildren(h("i", { "aria-hidden": "true" }, h("b", { style: { "--done": Math.max(0, Math.min(1, (now - from) / (end - from))) } })), h("p", {}, h("span", {}, "From ", h("time", {}, clock(from))), h("span", {}, "Until ", h("time", {}, clock(end))))); }
    p("notices").replaceChildren(...one.notices.map(({ words, watch }) => h("li", { class: watch ? "is-watch" : "" }, words))); p("claims").replaceChildren(...list(one.claims)); p("head").replaceChildren(...list(one.head)); p("top").hidden = !one.head.length;
  };
  const example = async (id) => { const mineNow = ++turn; which = EXAMPLES[id] ? id : "id"; p("which").value = which; p("own").hidden = true; const text = await EXAMPLES[which](); if (mineNow === turn) draw(text); };
  const own = () => { turn += 1; which = "own"; p("which").value = "own"; p("own").hidden = false; draw(mine); };
  p("which").onchange = () => { if (p("which").value === "own") own(); else example(p("which").value); remember(); }; p("paste").onclick = () => { own(); remember(); p("typed").focus(); }; p("typed").oninput = () => { mine = p("typed").value; draw(mine); };
  return { example, hash: () => `read-${which ?? "id"}`, open: (words) => (words === "own" ? own() : example(words)), show: () => { if (!which) example("id"); } };
})();

/* ---------- moving between them ---------- */
const views = { follow: follower, stops: grid, after, read: reader }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
const remember = () => { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); };
const show = (id, words) => { if (current && current !== id) views[current].leave?.(); current = id; for (const view of document.querySelectorAll(".si-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".si-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words && views[id].open) views[id].open(words); else views[id].show(); };
const go = (id) => { show(id); clearTimeout(saving); history.pushState(null, "", address()); $("signing-in").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); };
const route = () => { const m = /^#(follow|stops|after|read)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("follow"); };

initTheme(); initSiteHeader(); initCommandPalette();
if (globalThis.crypto?.subtle) {
  world = await makeWorld(); for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
  window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("si-ready");
} else $("si-stopped").hidden = false;
