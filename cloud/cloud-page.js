// The cloud (/cloud/): draws five views of what is in job.js, rights.js, open.js, stolen.js and
// log.js, and puts a pasted policy into words with policy.js. They hold every rule and every
// word. Blue (red in light mode) is what is being looked at, solid is yours or is written down,
// hatching is found nowhere, and red is a stranger or a thief who gets in, and nothing else.
import { initCommandPalette } from "../js/command-palette.js?v=search24";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { TROUBLE, answer } from "./job.js?v=cl3";
import { EVENTS, PLACES, about, flip, found, where, words as logWords } from "./log.js?v=cl3";
import { THING, ends, play, verdict } from "./open.js?v=cl3";
import { EXAMPLES, explain } from "./policy.js?v=cl3";
import { ASK, GATES, PERSON, ask, empty, gates, words, written } from "./rights.js?v=cl3";
import { START, STEPS, after, along, holds, left, opens, person, reach } from "./stolen.js?v=cl3";

const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button[data-id]")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
const clicks = (group, act) => { for (const one of group.querySelectorAll("button[data-id]")) one.onclick = () => { act(one.dataset.id); remember(); }; };
/** A group of switches that can be on together. */
const switches = (root, on, draw, turn) => { for (const one of root.querySelectorAll("button[data-flip]")) one.onclick = () => { const { flip: id } = one.dataset; if (turn) turn(id); else if (on.has(id)) on.delete(id); else on.add(id); draw(); }; };
const show1 = (root, on) => { for (const one of root.querySelectorAll("button[data-flip]")) one.setAttribute("aria-pressed", String(on.has(one.dataset.flip))); };
const hidden = (text) => h("span", { class: "visually-hidden" }, text);
/** Where a box is inside a drawing, whatever is still moving. */
const place = (node, box) => { let x = 0, y = 0; for (let one = node; one && one !== box; one = one.offsetParent) { x += one.offsetLeft; y += one.offsetTop; } return { left: x, right: x + node.offsetWidth, top: y, bottom: y + node.offsetHeight, y: y + node.offsetHeight / 2, x: x + node.offsetWidth / 2 }; };
/** A long name may break after a slash, a colon or a dot. */
const broken = (text) => text.split(/(?<=[/:.])/).flatMap((one, k) => (k ? [document.createElement("wbr"), one] : [one]));

/* ---------- whose job ---------- */
const job = (() => {
  const p = part("job"); let id = "system";
  const draw = () => {
    press(p("stacks"), id); const got = answer(id); p("title").textContent = got.title; p("verdict").textContent = got.verdict;
    p("parts").replaceChildren(...got.parts.map((one) => h("div", { class: one.yours ? "is-yours" : "is-theirs" }, h("dt", {}, h("b", {}, one.yours ? "Yours" : "Theirs"), h("span", {}, one.who)), h("dd", {}, one.text))));
    p("real").textContent = got.real; p("real").hidden = !got.real; p("more").replaceChildren(...(got.more ? [h("a", { href: got.more[0] }, got.more[1])] : [])); p("more").hidden = !got.more;
  };
  clicks(p("stacks"), (next) => { id = next; draw(); });
  return { hash: () => `job-${id}`, open: (next) => { if (TROUBLE[next]) id = next; }, show: draw };
})();

/* ---------- who may do what ---------- */
const rights = (() => {
  const p = part("rights"), on = new Set(["limit"]), box = Object.fromEntries([...p("path").querySelectorAll("[data-gate]")].map((node) => [node.dataset.gate, node])); let who = "dev", what = "log", gate = null;
  const draw = () => {
    press(p("people"), who); press(p("asks"), what); show1(p("path"), on); const all = gates(who, what, on), got = ask(who, what, on), line = words(who, what, on), here = gate ?? (got.by);
    for (const one of all) { const node = box[one.id], name = node.querySelector(".cloud-name"); node.className = `cloud-gate${one.past ? " is-past" : ""}${one.stops ? " is-stop" : ""}${one.settles ? " is-it" : ""}${one.says === "none" || one.skipped ? " is-quiet" : ""}`; name.setAttribute("aria-pressed", String(one.id === here)); node.querySelector("[data-says]").textContent = one.words; }
    p("answer").className = `cloud-answer${got.allowed ? " is-past" : ""}`; p("short").textContent = got.allowed ? "Allowed" : "Refused"; p("title").textContent = line.title; p("say").textContent = line.say;
    const text = written(who, what, on, here); p("paper").textContent = GATES.find((one) => one.id === here).name; p("empty").hidden = Boolean(text); p("empty").textContent = text ? "" : empty(who, what, here); p("text").hidden = !text; if (text) p("text").replaceChildren(...text.map((one) => h("pre", { class: one.here ? "is-here" : "" }, one.here && hidden("This is the line that counts: "), h("code", {}, one.text))));
  };
  const note = (one) => h("li", { class: one.kind === "wide" ? "is-wide" : "" }, one.text);
  const names = (all) => all.flatMap((one, k) => [k ? (k === all.length - 1 ? " or " : ", ") : "", one]);
  const plain = () => {
    const got = explain(p("typed").value), out = p("plain"); for (const button of p("examples").querySelectorAll("button")) button.setAttribute("aria-pressed", String(EXAMPLES.find((one) => one.id === button.dataset.id).text === p("typed").value));
    if (got.empty) { out.replaceChildren(h("p", { class: "cloud-under" }, "Nothing to read yet.")); return; } if (got.wrong) { out.replaceChildren(h("p", {}, got.wrong)); return; }
    out.replaceChildren(h("p", { class: "cloud-under" }, got.kind), h("ol", {}, got.rows.map((row) => h("li", {}, h("h4", {}, row.yes ? "Yes" : "No", row.id && h("small", {}, row.id)), h("dl", {},
      row.who.length > 0 && h("div", {}, h("dt", {}, "Who"), h("dd", {}, row.except && "everybody except ", names(row.who).flatMap((one) => broken(String(one))))),
      h("div", {}, h("dt", {}, row.yes ? "May" : "May not"), h("dd", {}, row.butNot && "do anything except: ", names(row.does.map((one) => one.words)))),
      row.on.length > 0 && h("div", {}, h("dt", {}, "On"), h("dd", {}, row.butNotOn && "everything except ", names(row.on.map((one) => one.words)).flatMap((one) => broken(String(one))))),
      row.when.length > 0 && h("div", {}, h("dt", {}, "Only if"), h("dd", {}, row.when.flatMap((one, k) => [k ? ", and " : "", ...broken(one)])))), row.notes.length > 0 && h("ul", { class: "cloud-notes" }, row.notes.map(note))))), ...(got.notes.length ? [h("ul", { class: "cloud-notes" }, got.notes.map(note))] : []));
  };
  clicks(p("people"), (next) => { who = next; gate = null; draw(); }); clicks(p("asks"), (next) => { what = next; gate = null; draw(); }); switches(p("path"), on, () => { gate = null; draw(); }); for (const [id, node] of Object.entries(box)) node.querySelector(".cloud-name").onclick = () => { gate = id; draw(); };
  for (const button of p("examples").querySelectorAll("button")) button.onclick = () => { p("typed").value = EXAMPLES.find((one) => one.id === button.dataset.id).text; plain(); }; p("typed").oninput = plain; p("typed").value = EXAMPLES[0].text; plain();
  return { hash: () => `rights-${who}-${what}`, open: (next) => { const [a, b] = next.split("-"); if (PERSON[a]) who = a; if (ASK[b]) what = b; gate = null; }, show: draw };
})();

/* ---------- left open ---------- */
const open = (() => {
  const p = part("open"), on = new Set(THING.file.starts[0][2]); let id = "file", look = null;
  const begin = (list) => { on.clear(); for (const one of list) on.add(one); };
  const draw = (focus) => {
    const thing = THING[id], all = play(id, on), line = verdict(id, on), here = look ?? (all.find((one) => one.bad && one.gets) ?? all.find((one) => one.bad)).id, shown = all.find((one) => one.id === here); press(p("things"), id);
    p("starts").replaceChildren(...thing.starts.map(([key, name, list]) => h("button", { type: "button", "data-start": key, "aria-pressed": String(list.length === on.size && list.every((one) => on.has(one))), onclick: () => { begin(list); look = null; draw(`[data-start="${key}"]`); } }, name)));
    const tone = (one) => (one.bad ? "is-bad" : "is-good"), lane = (k) => ({ "--l": k + 2 });
    p("lanes").style.setProperty("--n", all.length); p("lanes").style.setProperty("--g", thing.guards.length); p("lanes").replaceChildren(
      ...all.map((one, k) => h("button", { type: "button", class: `cloud-try ${tone(one)}`, "data-try": one.id, "aria-pressed": String(one.id === here), style: lane(k), onclick: () => { look = one.id; draw(`[data-try="${one.id}"]`); } }, one.short)),
      ...thing.guards.flatMap((guard, row) => [
        guard.always ? h("p", { class: "cloud-guard is-fixed", style: { "--r": row + 2 } }, h("b", {}, guard.name), h("small", {}, guard.what)) : h("button", { type: "button", class: "cloud-guard cloud-switch", "data-flip": guard.id, "aria-pressed": String(on.has(guard.id)), style: { "--r": row + 2 }, onclick: () => { if (on.has(guard.id)) on.delete(guard.id); else on.add(guard.id); look = null; draw(`[data-flip="${guard.id}"]`); } }, guard.name, h("small", {}, guard.what)),
        ...all.map((one, k) => { const step = one.steps[row], always = guard.always && step.covers; return h("i", { class: `cloud-cell ${tone(one)}${step.reached && !step.stops ? " is-through" : ""}${step.stops ? " is-stop" : ""}${step.could && step.is ? " is-shut" : ""}${step.could && !step.is ? " is-open" : ""}${always ? " is-pass" : ""}`, "data-cell": `${guard.id} ${one.id}`, style: { ...lane(k), "--r": row + 2 } }); })
      ]),
      ...all.map((one, k) => h("p", { class: `cloud-end ${tone(one)}${one.gets ? " is-in" : ""}`, "data-end": one.id, style: { ...lane(k), "--r": thing.guards.length + 2 } }, one.gets ? (one.bad ? "Gets in" : "Works") : "Stopped")), h("p", { class: "cloud-goal", style: { "--r": thing.guards.length + 2 } }, h("b", {}, thing.end)));
    p("title").textContent = line.title; p("say").textContent = line.say; p("try").textContent = shown.name; p("about").textContent = `${shown.say} ${ends(id, shown)}.`; p("written").replaceChildren(...thing.written(on).map(([name, text]) => h("div", { class: text.startsWith("{") ? "is-code" : "" }, h("dt", {}, name), h("dd", {}, text.startsWith("{") ? h("code", {}, text.replace(/,(?=")|:(?=[{"])/g, "$& ")) : text))));
    if (focus) p().querySelector(focus)?.focus({ preventScroll: true });
  };
  clicks(p("things"), (next) => { id = next; begin(THING[id].starts[0][2]); look = null; draw(); });
  return { hash: () => `open-${id}`, open: (next) => { if (THING[next]) { id = next; begin(THING[id].starts[0][2]); look = null; } }, show: () => draw() };
})();

/* ---------- a stolen key ---------- */
const stolen = (() => {
  const p = part("stolen"), on = new Set(), done = new Set(), things = Object.fromEntries([...p("map").querySelectorAll("[data-thing]")].map((node) => [node.dataset.thing, node])); let id = "code";
  const card = (who) => { const one = person(who); return [h("h3", {}, one.name), h("p", {}, one.what)]; };
  const lines = () => {
    const map = p("map"), svg = p("lines"); if (!map.offsetWidth) return; const got = reach(id, on), first = place(p("first"), map), boxes = Object.fromEntries([...p("steps").querySelectorAll("[data-who]")].map((node) => [node.dataset.who, place(node, map)])), marks = [], wide = place(things.pictures, map).left > first.right;
    const way = (from, to, k = 0) => { const middle = Math.round((from.right + to.left) / 2) + k * 7; return `M${from.right} ${Math.round(from.y) + 0.5}H${middle}V${Math.round(to.y) + 0.5}H${to.left}`; };
    svg.toggleAttribute("hidden", !wide); if (!wide) return;
    for (const box of Object.values(boxes)) marks.push(s("path", { d: way(first, box), class: "is-step" })); for (const [thing, who] of Object.entries(got.by)) { const mine = who === got.first, to = place(things[thing], map); if (mine && got.steps.length) { const y = Math.round(to.y) + 0.5, out = first.right + 11; marks.push(s("path", { d: `M${first.right} ${Math.round(first.y) + 0.5}H${out}V${y}H${to.left}` })); } else marks.push(s("path", { d: way(mine ? first : boxes[who], to) })); } svg.replaceChildren(...marks);
  };
  const draw = (focus) => {
    const got = reach(id, on), line = opens(id, on), list = STEPS[id], all = after(id, on, done), rest = left(id, on, done), useful = new Set(holds(id, on).flatMap((one) => one.ends)), trap = { code: "password", laptop: "wipe" }[id]; press(p("keys"), id); show1(p("cuts"), on); p("title").textContent = line.title; p("say").textContent = line.say;
    p("first").replaceChildren(h("span", {}, START[id].title), ...card(got.first)); p("steps").replaceChildren(...got.steps.map((who) => h("div", { class: "cloud-card is-in", "data-who": who }, h("span", {}, "So it can be"), ...card(who)))); p("map").classList.toggle("is-short", !got.steps.length);
    for (const [thing, node] of Object.entries(things)) { const by = got.by[thing]; node.className = by ? "is-in" : ""; node.querySelector("[data-by]").textContent = by ? (by === got.first ? START[id].with : "through that role") : "shut"; }
    p("do").replaceChildren(...list.map(([step, name]) => h("button", { type: "button", class: "cloud-switch", "data-flip": step, "aria-pressed": String(done.has(step)), disabled: !useful.has(step) && step !== trap, onclick: () => { if (done.has(step)) done.delete(step); else done.add(step); draw(`[data-flip="${step}"]`); } }, name)));
    p("bars").replaceChildren(...all.map((one) => h("li", { class: one.over ? "is-over" : "", "data-held": one.id }, h("p", {}, h("b", {}, one.name), h("span", {}, one.over ? "ended" : one.hours === Infinity ? "goes on" : `up to ${one.hours} hours`)), h("i", { style: { "--long": one.over ? 0 : along(one.hours) } }, h("em", { class: one.hours === Infinity ? "is-endless" : "" }))))); p("left").textContent = rest.title; p("why").replaceChildren(rest.next ? h("b", {}, `${rest.next}. `) : "", rest.say); lines(); if (focus) p("do").querySelector(focus)?.focus({ preventScroll: true });
  };
  const tidy = () => { const useful = new Set(holds(id, on).flatMap((one) => one.ends)), trap = { code: "password", laptop: "wipe" }[id]; for (const one of [...done]) if (!useful.has(one) && one !== trap) done.delete(one); };
  clicks(p("keys"), (next) => { id = next; done.clear(); draw(); }); switches(p("cuts"), on, () => { tidy(); draw(); }); new ResizeObserver(() => lines()).observe(p("map"));
  return { hash: () => `stolen-${id}`, open: (next) => { if (START[next]) { id = next; done.clear(); } }, show: () => draw() };
})();

/* ---------- what is written down ---------- */
const log = (() => {
  const p = part("log"), rows = [...p("hour").querySelectorAll("button")]; let on = new Set(), when = "week", id = "copy";
  const draw = () => {
    show1(p("logs"), on); press(p("when"), when); press(p("hour"), id); const line = logWords(on, when), got = new Set(found(on, when)), one = about(id, on, when); p("title").textContent = line.title; p("say").textContent = line.say; p("name").textContent = one.title; p("real").textContent = one.real; p("where").textContent = one.where; p("note").textContent = one.note;
    for (const row of rows) { const at = where(row.dataset.id, on, when); row.classList.toggle("is-lost", !got.has(row.dataset.id)); for (const cell of row.querySelectorAll("[data-place]")) { const there = at[cell.dataset.place]; cell.className = there ? "is-there" : ""; cell.firstChild.textContent = there ? `${PLACES.find((place1) => place1.id === cell.dataset.place).name}: yes. ` : ""; } }
  };
  switches(p("logs"), on, draw, (which) => { on = flip(on, which); }); clicks(p("when"), (next) => { when = next; draw(); }); clicks(p("hour"), (next) => { id = next; draw(); });
  return { hash: () => `log-${id}`, open: (next) => { if (EVENTS.some((one) => one.id === next)) id = next; }, show: draw };
})();

/* ---------- moving between them ---------- */
const views = { job, rights, open, stolen, log }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, more) => { current = id; for (const view of document.querySelectorAll(".cloud-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".cloud-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (more) views[id].open(more); views[id].show(); };
const route = () => { const m = /^#(job|rights|open|stolen|log|read)(?:-(.*))?$/.exec(location.hash); if (!m) { if (!current) show("job"); return; } show(m[1] === "read" ? "rights" : m[1], m[1] === "read" ? "" : m[2]); if (m[1] === "read") document.getElementById("read").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
document.fonts?.ready.then(() => { if (current) views[current].show(); }); window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("cloud-ready");
