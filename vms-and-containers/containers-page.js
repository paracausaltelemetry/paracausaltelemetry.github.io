// VMs and containers (/vms-and-containers/): draws five views of what is in stacks.js,
// guest.js, walls.js, image.js and out.js, which hold every rule and every word. A solid
// block is the wall between two apps. Red means that somebody has got through.
import { initCommandPalette } from "../js/command-palette.js?v=search28";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { ACTS, PAGES, PARTS, PROGRAM, TABLES, give, owner, real } from "./guest.js?v=vc10";
import { CHANGES, make, see, short } from "./image.js?v=vc10";
import { ENDS, HOMES, REACH, ROADS, outcome } from "./out.js?v=vc10";
import { KINDS, WAYS, between, spans, starts } from "./stacks.js?v=vc10";
import { CAN, PRESETS, WALLS, can, preset, verdict, why } from "./walls.js?v=vc10";

const $ = (id) => document.getElementById(id), SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button[data-id]")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
/** Buttons in their groups, each group with its name above it. */
const choices = (list, pick) => [...new Set(list.map((one) => one.group))].map((group) => h("div", { role: "group", "aria-label": group }, h("h3", {}, group), h("div", {}, list.filter((one) => one.group === group).map((one) => h("button", { type: "button", "data-id": one.id, "aria-pressed": "false", onclick: () => { pick(one.id); remember(); } }, one.name)))));
const fact = (name, ...words) => h("div", {}, h("dt", {}, name), h("dd", {}, ...words));
/** Where a thing is, measured from the corner of the drawing it is in. */
const place = (node, box) => { const a = node.getBoundingClientRect(), b = box.getBoundingClientRect(); return { left: a.left - b.left, right: a.right - b.left, top: a.top - b.top, bottom: a.bottom - b.top, x: (a.left + a.right) / 2 - b.left, y: (a.top + a.bottom) / 2 - b.top, wide: a.width, tall: a.height }; };
const line = (points) => points.map(([x, y], k) => `${k ? "L" : "M"}${Math.round(x) + 0.5} ${Math.round(y) + 0.5}`).join("");
/** Draws a line from its start, the way somebody would go along it. */
const run = (path, long = 650, wait = 0, held = 0) => {
  const all = path.getTotalLength(), at = (part) => `${all * part} ${all + 9}`; if (calm.matches || !all) return;
  path.animate(held ? [{ strokeDasharray: at(0) }, { strokeDasharray: at(held), offset: 0.3 }, { strokeDasharray: at(held), offset: 0.7 }, { strokeDasharray: at(1) }] : [{ strokeDasharray: at(0) }, { strokeDasharray: at(1) }], { duration: long, delay: wait, fill: "backwards" });
};

/* ---------- side by side ---------- */
const side = (() => {
  const p = part("side"); let way = WAYS[1], picked = null;
  const trace = (fresh) => {
    const box = p("stack"), wall = box.querySelector(".is-wall"), apps = box.querySelectorAll(".vc-app"), lines = p("lines"); if (!wall || !box.offsetWidth) return;
    // Where each block comes to rest, not where it is while it moves there.
    const still = (node) => ({ left: node.offsetLeft, right: node.offsetLeft + node.offsetWidth, top: node.offsetTop, y: node.offsetTop + node.offsetHeight / 2, wide: node.offsetWidth, tall: node.offsetHeight }), a = still(apps[0]), b = still(apps[1]), c = still(wall), mid = (a.right + b.left) / 2, far = Math.min(30, a.wide * 0.14), down = c.top + Math.min(20, c.tall * 0.36);
    const path = s("path", { d: line([[mid - far, a.y], [mid - far, down], [mid + far, down], [mid + far, b.y]]) }), over = s("path", { d: line([[mid - far, c.top], [mid - far, down], [mid + far, down], [mid + far, c.top]]), class: "is-over" });
    lines.replaceChildren(path, over, ...[[mid - far, a.y], [mid + far, b.y]].map(([x, y]) => s("rect", { x: x - 4, y: y - 4, width: 9, height: 9 }))); if (fresh) { const all = path.getTotalLength(), mine = over.getTotalLength(); run(path, 700); run(over, 700 * mine / all, 350 * (all - mine) / all); }
  };
  const tell = (one) => { picked = one; p("layer").replaceChildren(h("b", {}, one.name), ` ${[KINDS[one.kind], one.more].filter(Boolean).join(" ")}`); for (const block of p("stack").querySelectorAll("button")) block.setAttribute("aria-pressed", String(block.one === one)); };
  const draw = (fresh = false) => {
    const box = p("stack"), wall = between(way), old = new Map([...box.querySelectorAll("button")].map((node) => [`${node.one.kind}${node.one.from}`, node.getBoundingClientRect().top])); press(p("ways"), way.id); let under = false;
    box.style.setProperty("--cols", way.cols.length); box.querySelectorAll(":scope > :not(svg)").forEach((node) => node.remove());
    box.append(...way.rows.flatMap((row) => spans(row).map((one) => { const mine = one.kind === wall.kind && one.from === 0; const node = h("button", { type: "button", class: `vc-${one.kind === "app" ? "app" : "block"}${mine ? " is-wall" : under && one.to > one.from ? " is-under" : ""}${one.from === 1 ? " is-right" : ""}${one.to > one.from ? " is-shared" : ""}`, style: { "--from": one.from + 1, "--wide": one.to - one.from + 1 }, "aria-pressed": "false", onclick: () => tell(node.one) }, one.name); node.one = one; if (mine) under = true; return node; })));
    p("name").textContent = way.name; p("what").textContent = way.what; const begins = starts(way), secure = way.id === "windows";
    p("facts").replaceChildren(...[h("div", { class: "is-wall-fact" }, h("dt", {}, "Between them"), h("dd", {}, h("b", {}, wall.name), h("span", {}, way.wall))), begins && fact("To start one more", begins), fact(secure ? "What shows from Windows" : "What shows from outside", way.seen), fact("Good for", way.good)].filter(Boolean));
    tell([...box.querySelectorAll("button")].find((node) => node.classList.contains("is-wall")).one); trace(fresh);
    if (fresh && !calm.matches) for (const node of box.querySelectorAll("button")) { const was = old.get(`${node.one.kind}${node.one.from}`), now = node.getBoundingClientRect().top; if (was === undefined) node.animate([{ opacity: 0 }, { opacity: 1 }], 320); else if (Math.abs(was - now) > 1) node.animate([{ transform: `translateY(${was - now}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }); }
  };
  p("ways").append(...choices(WAYS, (id) => { way = WAYS.find((one) => one.id === id); draw(true); })); new ResizeObserver(() => trace(false)).observe(p("stack"));
  return { hash: () => `side-${way.id}`, open: (id) => { way = WAYS.find((one) => one.id === id) ?? way; }, show: () => draw(), picked: () => picked };
})();

/* ---------- in a VM ---------- */
const guest = (() => {
  const p = part("vm"); let act = ACTS[1], tables = TABLES, number = 2; const cell = (row, id) => p().querySelector(`[data-cell="${row}-${id}"]`);
  const square = (words, name, kind) => h("i", { class: kind, title: name }, words);
  const memory = () => {
    const at = act.shows === "read" ? PROGRAM[0] : act.shows === "more" ? PROGRAM[3] : act.shows === "reach" ? number : null, hit = at === null ? null : real(at, tables);
    p("pages").replaceChildren(...tables.shop.map((_, k) => square(k, `The VM's page ${k}`, k === at ? "is-on" : "")));
    p("table").replaceChildren(...tables.shop.map((one, k) => square(one < 0 ? "" : one, one < 0 ? `Page ${k}: nothing yet` : `Page ${k} is the computer's page ${one}`, `${one < 0 ? "is-empty" : ""}${k === at ? " is-on" : ""}`)));
    p("real").replaceChildren(...Array.from({ length: PAGES }, (_, k) => square(k, { shop: "The shop's", payroll: "Payroll's", hypervisor: "The hypervisor's", free: "Nobody's" }[owner(k, tables)], `is-${owner(k, tables)}${k === hit ? " is-on" : ""}`))); return { at, hit };
  };
  const trace = (fresh) => {
    const box = p("drawing"), lines = p("lines"); if (!box.offsetWidth) return; const spot = (node) => place(node, box), drawn = []; let points, stop = null;
    if (act.part === "memory") {
      const on = [p("pages"), p("table"), p("real")].map((one) => one.querySelector(".is-on")); if (!on[0]) { const a = spot(cell("vm", "memory")), b = spot(cell("mid", "memory")); points = [[a.right - 14, a.bottom - 10], [a.right - 14, b.top]]; stop = points[1]; }
      else { const a = spot(on[0]), b = spot(on[1]); points = [[a.x, a.bottom], [b.x, b.top]]; if (on[2] && act.ends === "real") { const c = spot(on[2]), half = (b.bottom + spot(cell("real", "memory")).top) / 2; drawn.push(s("path", { d: line([[b.x, b.bottom], [b.x, half], [c.x, half], [c.x, c.top]]) })); } }
    } else {
      const a = spot(cell("vm", act.part)), b = spot(cell("mid", act.part)), c = spot(cell("real", act.part)), x = a.left + 4;
      points = act.ends === "real" ? [[x, a.bottom - 12], [x, c.top + 1]] : [[x, a.bottom - 12], [x, b.bottom - 16]]; if (act.stops) stop = [x, b.bottom - 16];
      if (act.ends === "payroll") { const d = spot(p("payroll")), dx = d.left + d.wide / 2; points.push([dx, b.bottom - 16], [dx, d.bottom - 1]); }
    }
    drawn.unshift(s("path", { d: line(points) })); if (stop) drawn.push(s("rect", { x: stop[0] - 5, y: stop[1] - 5, width: 11, height: 11, class: "is-stop" }));
    // The hypervisor is a light band on a dark page, or a dark one on a light page, so the line is drawn twice: once outside it, and once the other way round inside it.
    const band = spot(box.querySelector(".is-mid")), clip = (id, d) => { const one = s("clipPath", { id }); one.append(s("path", { d, "clip-rule": "evenodd" })); return one; }, inside = `M${band.left} ${band.top}h${band.wide}v${band.tall}h${-band.wide}z`, whole = `M-9 -9h${box.offsetWidth + 18}v${box.offsetHeight + 18}h${-box.offsetWidth - 18}z`;
    const layer = (id, kind) => { const one = s("g", { "clip-path": `url(#${id})`, class: kind }); one.append(...drawn.map((each) => each.cloneNode())); return one; }; lines.replaceChildren(clip("vc-in-band", inside), clip("vc-off-band", whole + inside), layer("vc-off-band", ""), layer("vc-in-band", "is-over")); if (!fresh) return;
    // It goes as far as the hypervisor, waits there if the VM has been stopped, and then goes on.
    const wait = act.stops ? 750 : 260, first = points.slice(0, 2), part = act.part === "memory" || !stop ? 0 : Math.hypot(stop[0] - first[0][0], stop[1] - first[0][1]) / drawn[0].getTotalLength(); for (const group of lines.querySelectorAll("g")) group.querySelectorAll("path").forEach((one, k) => (act.part === "memory" ? run(one, k ? 420 : 220, k ? wait : 0) : run(one, part ? 1300 : 420, 0, part < 0.99 ? part : 0)));
  };
  const draw = (fresh = false) => {
    press(p("acts"), act.id); if (act.shows === "more") { tables = TABLES; const made = give(PROGRAM[3], TABLES); tables = made.tables; } else tables = TABLES;
    const { at, hit } = memory(); p().dataset.now = act.part; p().dataset.ends = act.ends; for (const { id } of PARTS) for (const row of ["vm", "mid", "real"]) cell(row, id).classList.toggle("is-named", id === act.part);
    p("payroll").classList.toggle("is-here", act.ends === "payroll"); p("files").textContent = act.shows === "copy" ? "Two files: shop.vmdk and shop.vmem" : PARTS[2].real;
    p("title").textContent = act.title; p("steps").replaceChildren(...act.steps.map((one) => h("li", {}, one))); p("so").textContent = act.so; p("stops").textContent = act.stops ? "The VM stops for a moment" : "The VM never stops"; p("stops").classList.toggle("is-stop", act.stops);
    p("try").hidden = act.shows !== "reach"; if (act.shows === "reach") { p("told").textContent = `Page ${number}`; p("number").value = number; const words = hit === "none" ? "Nothing there. The table ends at page 7" : hit === "not yet" ? "Nothing there yet. Used, it would get a free page" : `The computer's page ${hit}, which is the shop's own`; p("found").textContent = words; p("number").setAttribute("aria-valuetext", `Page ${at}. ${words}`); } trace(fresh);
  };
  p("acts").append(...ACTS.map((one) => h("button", { type: "button", "data-id": one.id, "aria-pressed": "false", onclick: () => { act = one; draw(true); remember(); } }, one.name))); p("number").oninput = () => { number = Number(p("number").value); draw(); }; new ResizeObserver(() => trace(false)).observe(p("drawing"));
  return { hash: () => `vm-${act.id}`, open: (id) => { act = ACTS.find((one) => one.id === id) ?? act; }, show: () => draw() };
})();

/* ---------- in a container ---------- */
const container = (() => {
  const p = part("container"); let up = new Set(PRESETS[1].up), last = null; const rows = new Map(), said = (words) => (words.startsWith("`") ? h("code", {}, words.slice(1)) : h("span", {}, words));
  const draw = () => {
    press(p("presets"), preset(up)); for (const [one, row] of rows) { const on = up.has(one.id), k = Number(on); row.root.classList.toggle("is-up", on); row.brick.setAttribute("aria-pressed", String(on)); row.in.replaceChildren(...one.in[k].map(said)); row.out.replaceChildren(...one.out[k].map(said)); }
    p("verdict").textContent = verdict(up); p("can").replaceChildren(...CAN.map((one) => { const yes = can(one, up), words = why(one, up); return h("div", { class: yes ? "is-red" : "" }, h("dt", {}, one.ask), h("dd", {}, h("b", {}, yes ? "Yes" : "No"), words ? h("span", {}, words) : null)); })); tell(last);
  };
  const tell = (one) => { last = one; p("about").replaceChildren(...(one ? [h("b", {}, one.name), h("i", {}, ` (${one.real}) `), one.about] : ["Put a wall up, or take one down. Each is a separate part of Linux, and none of them knows what a container is."])); };
  p("presets").append(...PRESETS.map((one) => h("button", { type: "button", "data-id": one.id, "aria-pressed": "false", onclick: () => { up = new Set(one.up); last = null; draw(); remember(); } }, one.name)));
  p("wall").append(...WALLS.map((one) => { const row = { in: h("div", { class: "vc-in" }), out: h("div", { class: "vc-out" }), brick: h("button", { type: "button", class: "vc-brick", "aria-pressed": "false", onclick: () => { if (up.has(one.id)) up.delete(one.id); else up.add(one.id); last = one; draw(); remember(); } }, one.name) }; row.root = h("li", {}, row.in, row.brick, row.out); rows.set(one, row); return row.root; }));
  return { hash: () => (preset(up) ? `container-${preset(up)}` : "container"), open: (id) => { const one = PRESETS.find((each) => each.id === id); if (one) { up = new Set(one.up); last = null; } }, show: draw };
})();

/* ---------- in an image ---------- */
const image = (() => {
  const p = part("image"); let id = "written", opened = 3, turn = 0;
  const layer = (one, made) => h("li", { class: `${one.fresh ? "is-new" : ""}${one.broken ? " is-broken" : ""}${one.leaks ? " is-leak" : ""}` },
    h("button", { type: "button", "aria-expanded": String(opened === one.number), onclick: () => { opened = opened === one.number ? null : one.number; draw(); } }, h("code", {}, one.line), h("span", { class: "vc-slab" }, h("b", {}, `Layer ${one.number}`), h("code", {}, short(one.broken ? one.found : one.digest)), h("em", {}, one.broken ? "Refused" : one.fresh ? "Built again" : made.change.lines ? "As it was" : one.leaks ? "Holds the key" : one.files.some(([name]) => name.includes(".wh.")) ? "Only hides it" : ""))),
    opened === one.number ? h("div", { class: "vc-inside" }, one.broken ? h("p", {}, "The list says ", h("code", {}, short(one.digest)), ", and this is ", h("code", {}, short(one.found)), ". One byte is enough.") : null, h("ul", {}, one.files.map(([name, size, text]) => h("li", {}, h("code", {}, `/${name}`), h("span", {}, name.includes(".wh.") ? "Empty. The name alone says: this file is gone" : /deploy\.key$/.test(name) ? h("strong", {}, text.trim()) : `${size} bytes`))))) : null);
  const draw = async () => {
    const mine = turn += 1, made = await make(id); if (mine !== turn) return; const { change, now, old, layers, extra } = made, seen = see(layers, extra), changed = now.digest !== old.digest; press(p("changes"), id);
    p("title").textContent = change.title; p("say").textContent = change.say;
    const setting = now.lines.find((one) => !one.files); p("layers").replaceChildren(...layers.map((one) => layer(one, made)), h("li", { class: "is-setting" }, h("div", {}, h("code", {}, setting.line), h("span", { class: "vc-slab" }, h("b", {}, "A setting"), h("em", {}, "Makes no layer")))), ...(extra ? [h("li", { class: "is-own is-new" }, h("div", {}, h("span", { class: "vc-running" }, "While it runs"), h("span", { class: "vc-slab" }, h("b", {}, "Its own layer"), h("em", {}, "Can be written to")))) ] : []));
    p("name").replaceChildren(h("b", {}, "shop:1.4"), h("code", {}, short(now.digest)), h("em", {}, id === "byte" ? "The list is as it was, so the changed layer is found" : changed ? `Another image. It was ${short(old.digest)}` : "The digest of the list of layers"));
    p("name").classList.toggle("is-new", changed); p("name").classList.toggle("is-red", id === "name");
    if (id === "byte") p("seen").replaceChildren(h("li", {}, "Nothing. It was never started.")); else p("seen").replaceChildren(...seen.files.map(({ name, from }) => h("li", { class: from === "own" ? "is-new" : "" }, h("code", {}, `/${name}`), h("span", {}, from === "own" ? "its own" : `layer ${from}`))), ...seen.hidden.map(({ name, from, by }) => h("li", { class: "is-red" }, h("code", {}, h("s", {}, `/${name}`)), h("span", {}, `hidden by layer ${by}, still in ${from}`))));
  };
  p("changes").append(...choices(CHANGES, (next) => { id = next; opened = { written: 3, code: 6, base: 1, clean: 4, run: null, byte: 2, name: 6 }[next]; draw(); }));
  return { hash: () => `image-${id}`, open: (next) => { if (CHANGES.some((one) => one.id === next)) { id = next; opened = { byte: 2, name: 6, written: 3 }[next] ?? null; } }, show: draw };
})();

/* ---------- getting out ---------- */
const out = (() => {
  const p = part("out"); let home = "container", road = "kernel"; const cells = p("grid").querySelectorAll("button");
  const trace = (fresh) => {
    const box = p("drawing"), lines = p("lines"), told = outcome(home, road); if (!box.offsetWidth) return; const spot = (name) => place(box.querySelector(`[data-box="${name}"]`), box), start = spot("shop"), walls = HOMES[home].walls.map((one) => spot(one.id)), x = start.left + 26, edge = Math.max(6, start.left - 16), ends = told.reach.map(spot);
    lines.replaceChildren(); if (told.result === "none") return; const around = told.road === "round" || told.road === "behind", points = [[x, start.y]];
    if (told.held) { const k = HOMES[home].walls.findIndex((one) => one.id === told.held); points.push([x, walls[k].top - 1]); } else if (around) { points[0] = [start.left + 14, start.y]; points.push([edge, start.y], [edge, ends.at(-1).y], [ends.at(-1).left + 14, ends.at(-1).y]); } else points.push([x, ends.at(-1).y]);
    const path = s("path", { d: line(points) }); lines.append(path); const mark = ([a, b]) => lines.append(s("rect", { x: a - 5, y: b - 5, width: 11, height: 11 })); mark(points[0]);
    if (told.held) lines.append(s("path", { d: line([[x - 13, points[1][1]], [x + 13, points[1][1]]]), class: "is-held" })); else for (const one of ends) { if (around && one !== ends.at(-1)) lines.append(s("path", { d: line([[edge, one.y], [one.left + 14, one.y]]) })); mark([around ? one.left + 14 : x, one.y]); } if (fresh) run(path, 750);
  };
  const draw = (fresh = false) => {
    const told = outcome(home, road), way = ROADS.find((one) => one.id === road), { long, walls } = HOMES[home];
    for (const cell of cells) cell.setAttribute("aria-pressed", String(cell.dataset.home === home && cell.dataset.road === road)); p("grid").querySelectorAll("[data-head]").forEach((one) => one.classList.toggle("is-here", one.dataset.head === home || one.dataset.head === road));
    p("drawing").querySelectorAll("[data-box]").forEach((one) => one.remove()); const broken = told.road === "through" || told.road === "door";
    p("drawing").append(h("div", { "data-box": "shop", class: "is-red" }, h("b", {}, "The shop"), "Broken into"), ...walls.map((one, k) => h("div", { "data-box": one.id, class: `vc-bar${broken && k < told.passed ? ` is-open is-${told.road}` : ""}${told.held === one.id && told.result === "in" ? " is-holding" : ""}` }, one.name)), ...Object.entries(REACH).map(([id, name]) => h("div", { "data-box": id, class: told.reach.includes(id) ? (told.result === "some" ? "is-some" : "is-red") : "" }, h("b", {}, name), told.reach.includes(id) ? (told.result === "some" ? "May be reached" : "Reached") : "")));
    p("title").textContent = `${way.name}: ${ENDS[told.result].toLowerCase()}`; p("title").className = `vc-end is-${told.result}`; p("home").textContent = long; p("asks").textContent = way.asks; p("words").textContent = told.words; p("helps").textContent = way.helps; trace(fresh);
  };
  for (const cell of cells) cell.onclick = () => { home = cell.dataset.home; road = cell.dataset.road; draw(true); remember(); }; new ResizeObserver(() => trace(false)).observe(p("drawing"));
  return { hash: () => `out-${home}-${road}`, open: (id) => { const [a, b] = id.split("-"); if (HOMES[a] && ROADS.some((one) => one.id === b)) { home = a; road = b; } }, show: () => draw() };
})();

/* ---------- moving between them ---------- */
const views = { side, vm: guest, container, image, out }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
const remember = () => { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); };
const show = (id, words) => { current = id; for (const view of document.querySelectorAll(".vc-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".vc-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words) views[id].open(words); views[id].show(); };
const route = () => { const m = /^#(side|vm|container|image|out)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("side"); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
document.fonts?.ready.then(() => { if (current) views[current].show(); }); window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("vc-ready");
