// Inside Windows (/windows/): draws four views of one office computer. What runs is in
// machine.js, where things are kept in files.js, what is written down in logs.js and what
// the commands print in tools.js. Nothing here is sent anywhere.
import { initCommandPalette } from "../js/command-palette.js?v=search25";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { BOXES, HIVES, LAB, PEOPLE, counts, fileAt, inBox, lab, labCan, loaded, rights, tellLab, why } from "./files.js?v=wn10";
import { EVENTS, PLACES, POLICY, speakers, tellLeft, unasked, ways, written } from "./logs.js?v=wn10";
import { ACTIONS, KINDS, PROGRAMS, level, line, play, tree } from "./machine.js?v=wn10";
import { TOOLS, commandOf, output } from "./tools.js?v=wn10";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const fill = (box, ...inside) => box.replaceChildren(...inside.flat(3).filter(Boolean));
const calm = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 59.99rem)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const pick = (box, value) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === String(value))); };
const observer = (id, words = "More in Observer") => (id ? h("a", { href: `/observer/?id=${id}` }, words) : null);
const list = (all) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);
// In an address the backslashes are turned round, as browsers turn them round anyway.
const place = (path) => `/windows/#files/${encodeURI(path.replaceAll("\\", "/"))}`;
// A long path may break after a backslash, and only inside a name when there is no other way.
const soft = (path) => path.split(/(?<=\\)/).flatMap((bit, i) => (i ? [h("wbr"), bit] : [bit]));
const toFile = (path) => (fileAt(path) ? h("a", { href: place(path) }, h("code", {}, soft(path))) : h("code", {}, soft(path)));
const facts = (rows) => h("dl", { class: "lx-facts" }, rows.filter(([, value]) => value).map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value))));
// On a narrow screen what is said about a row opens under the row, and not below the whole list.
const settleAbout = (about, slot, row) => { if (narrow.matches && row) row.append(about); else slot.append(about); };
// What was drawn again has a new button in the old place. Keep the reader on it, and the page still.
const holdStill = (box, b, draw) => { const value = b.value, top = b.getBoundingClientRect().top; draw(); const again = [...box.querySelectorAll("button")].find((one) => one.value === value); again.focus({ preventScroll: true }); scrollBy({ top: again.getBoundingClientRect().top - top, behavior: "instant" }); };

/* ---------- what is running ---------- */
const RIGHTS = { system: "Everything. It is Windows itself", admin: "An administrator's", plain: "Ordinary" }, SQUARES = { system: "root", admin: "admin", plain: "other" }, SESSIONS = ["0, where nobody sees it", "1, at the screen"];
const running = (() => {
  const p = part("running"); const about = p("about"), slot = about.parentNode; const now = { id: "boot", at: 0, pid: null, asked: false }; let steps = null, playing = 0;
  const most = () => Math.max(...steps.map((one) => one.machine.all.size)); const last = () => ACTIONS.boot.steps.length - 1;
  // Which of the lines in the drawing lead from the picked one back to the start. A parent that is gone leaves a stub.
  const cells = (rows, i, lit) => rows[i].ups.map((up, c) => {
    const branch = c === rows[i].ups.length - 1, below = rows[i].more[c]; if (up === null) return h("i", { class: branch ? "is-lost" : "" }); const child = lit.get(up), reach = child === undefined ? -1 : rows.findIndex((next) => next.pid === child), on = reach >= i;
    return h("i", { class: `${branch ? "is-branch" : below ? "is-past" : ""} ${below ? "goes-on" : ""} ${on && (reach === i ? branch : true) ? "is-lit" : ""} ${on && reach > i ? "is-lit-on" : ""}` });
  });
  const called = (one) => `${PROGRAMS[one.key].name} (${one.pid})`; const inside = (program) => (program.name === "svchost.exe" ? program.service : program.note);
  const choose = (step) => { const all = step.machine.all, had = now.last; if (now.id === "boot") return now.at === last() ? 940 : step.fresh[0] ?? null; return step.fresh.at(-1) ?? [had, 5276, 940].find((pid) => all.has(pid)) ?? null; };
  const draw = () => {
    const step = steps[now.at], m = step.machine, rows = tree(m); if (!m.all.has(now.pid)) { now.pid = choose(step); now.asked = false; } now.last = now.pid; const picked = m.all.get(now.pid), show = picked && (!narrow.matches || now.asked); const chain = picked ? line(m, picked) : []; const lit = new Map(chain.slice(1).map((up, i) => [up.pid, chain[i].pid])); const on = new Set(show ? chain.map((one) => one.pid) : []);
    p("title").textContent = step.short; p("words").textContent = step.words; p("tree").style.setProperty("--rows", most()); p("empty").hidden = rows.length > 0;
    p("tree").replaceChildren(...rows.map((one, i) => { const program = PROGRAMS[one.key], fresh = step.fresh.includes(one.pid), what = inside(program), rank = level(one); return h("li", { class: fresh ? "is-fresh" : "" }, h("button", { type: "button", value: one.pid, class: on.has(one.pid) ? "is-on" : "", "aria-pressed": String(Boolean(show) && one.pid === now.pid), "aria-label": `${one.pid}, ${program.name}${what ? `, ${what}` : ""}, run by ${one.user}${rank === "admin" ? " with an administrator's rights" : ""}${one.lost ? ", its parent has ended" : ""}${fresh ? ", new" : ""}` }, h("span", { class: "lx-pid" }, String(one.pid)), h("span", { class: "lx-guides", "aria-hidden": "true" }, cells(rows, i, show ? lit : new Map())), h("span", { class: `lx-dot is-${SQUARES[rank]}` }), h("span", { class: "lx-name" }, program.name.replace(/\.exe$/, ""), program.name.endsWith(".exe") ? h("span", { class: "wn-ext" }, ".exe") : null), what ? h("span", { class: "wn-inside" }, what) : null, h("span", { class: "lx-user" }, one.user))); }));
    fill(p("gone"), step.gone.length ? [h("span", {}, "Gone: "), step.gone.map(called).join(", ")] : []);
    p("ticks").replaceChildren(...steps.map((one, i) => h("li", {}, h("button", { type: "button", class: i <= now.at ? "is-done" : "", "aria-current": i === now.at ? "step" : null, "aria-label": `Step ${i + 1}: ${one.short}`, onclick: () => { stop(); go(i); p("ticks").querySelectorAll("button")[i].focus(); } }))));
    p("back").disabled = now.at === 0; p("next").disabled = now.at === steps.length - 1; if (!show) { about.hidden = true; slot.append(about); return; }
    const program = PROGRAMS[picked.key], up = m.all.get(picked.ppid), was = PROGRAMS[m.was.get(picked.ppid)]; about.hidden = false; const from = up ? called(up) : picked.ppid ? `${was ? `${was.name} (${picked.ppid})` : `Number ${picked.ppid}`}, which has ended` : "Nothing. It is the first";
    fill(about, h("h3", {}, program.name), h("p", { class: "lx-kind" }, program.title ?? KINDS[program.kind]), h("p", {}, `${program.is} ${program.does}`), facts([["Number", String(picked.pid)], ["Account", picked.user], ["Rights", RIGHTS[level(picked)]], ["Session", SESSIONS[picked.session]], ["Started by", from], ["Command line", h("code", {}, picked.args)], ["Program", program.file ? toFile(program.file) : "None. It only holds memory"], ["Settings", program.settings ? toFile(program.settings) : null]]), h("p", {}, h("strong", {}, "What would be odd: "), program.wrong), program.observer ? h("p", {}, observer(program.observer)) : null);
    settleAbout(about, slot, [...p("tree").querySelectorAll("button")].find((b) => b.value === String(now.pid))?.parentNode);
  };
  const go = (at) => { now.at = Math.max(0, Math.min(steps.length - 1, at)); now.last = now.pid; now.pid = null; now.asked = false; draw(); };
  const stop = () => { clearTimeout(playing); playing = 0; p("play").textContent = "Play"; };
  const tick = () => { playing = setTimeout(() => { if (now.at >= steps.length - 1) { stop(); return; } go(now.at + 1); tick(); }, 1200 + steps[now.at].words.length * 34); };
  const load = (id, at = 0) => { stop(); now.id = id; now.pid = null; steps = play(id); pick(p("tries"), id); go(at); };
  p("tries").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("back").onclick = () => { stop(); go(now.at - 1); }; p("next").onclick = () => { stop(); go(now.at + 1); };
  p("play").onclick = () => { if (playing) { stop(); return; } if (now.at >= steps.length - 1) go(0); p("play").textContent = "Pause"; tick(); };
  p("tree").onclick = (event) => { const b = event.target.closest("button"); if (!b || !b.value) return; const same = Number(b.value) === now.pid && now.asked; now.pid = Number(b.value); now.asked = narrow.matches ? !same : true; holdStill(p("tree"), b, draw); };
  p().addEventListener("keydown", (event) => { if (event.target.closest("a, .lx-tries") || !["ArrowLeft", "ArrowRight"].includes(event.key)) return; event.preventDefault(); stop(); go(now.at + (event.key === "ArrowLeft" ? -1 : 1)); if (!p().contains(document.activeElement)) p("next").focus(); }); narrow.addEventListener("change", () => { if (steps) draw(); });
  return { hash: () => `running${now.id === "boot" ? "" : `-${now.id}`}`, open: (id) => load(ACTIONS[id] ? id : "boot", ACTIONS[id] && id !== "boot" ? 0 : last()), show: () => { if (!steps) load("boot", last()); }, hide: () => { if (steps) stop(); } };
})();

/* ---------- lines between boxes, measured from where the boxes are ---------- */
const boxOf = (root, node) => { const all = root.getBoundingClientRect(), r = node.getBoundingClientRect(); return { l: r.left - all.left, r: r.right - all.left, t: r.top - all.top, b: r.bottom - all.top, x: (r.left + r.right) / 2 - all.left, y: (r.top + r.bottom) / 2 - all.top }; };
const canvas = (root, svg) => { svg.setAttribute("viewBox", `0 0 ${root.clientWidth} ${root.clientHeight}`); svg.setAttribute("width", root.clientWidth); svg.setAttribute("height", root.clientHeight); };
const half = (n) => Math.round(n) + 0.5; const road = (...points) => points.map(([x, y], i) => `${i ? "L" : "M"}${half(x)} ${half(y)}`).join("");

/* ---------- where things are kept, and who may open them ---------- */
const files = (() => {
  const p = part("files"); const about = p("about"), slot = about.parentNode; const FIRST = "C:\\Windows\\System32\\config\\SAM"; const now = { who: "r.lopez", path: FIRST, asked: false }; let made = false, bench = LAB, step = null;
  const words = (path) => { const may = rights(path, now.who), can = [may.read && "read", may.write && "write", !may.write && may.folders && "add folders"].filter(Boolean); return can.length ? `may ${list(can)}` : "may not open it"; };
  const marks = (path) => { const may = rights(path, now.who); return h("span", { class: "lx-marks", "aria-hidden": "true" }, [["read", "R"], ["write", "W"]].map(([key, letter]) => h("i", { class: may[key] ? "is-yes" : "" }, may[key] ? letter : "-"))); };
  const row = (file, top) => h("li", {}, h("button", { type: "button", value: file.path, class: file.path === top ? "is-top" : "", "aria-pressed": String(file.path === now.path && (!narrow.matches || now.asked)), "aria-label": `${file.path}: ${PEOPLE[now.who].label ?? now.who} ${words(file.path)}` }, h("span", { class: "lx-path" }, soft(file.path === top ? file.path : file.short ?? file.path)), marks(file.path)));
  const map = () => p("map").replaceChildren(...BOXES.map(({ top }) => { const inside = inBox(top); return h("ul", { class: `lx-folder ${inside[0].memory ? "is-memory" : ""}`, "aria-label": top }, inside[0].path === top ? null : h("li", { class: "wn-top" }, top), inside.map((file) => row(file, top))); }));
  const tellIt = () => {
    const file = fileAt(now.path), show = !narrow.matches || now.asked, who = PEOPLE[now.who]; map(); pick(p("people"), now.who); p("is").textContent = who.is; about.hidden = !show; if (!show) { slot.append(about); return; }
    const log = Object.keys(PLACES).find((key) => PLACES[key].path === file.path), first = log && Object.keys(EVENTS).find((id) => written(id).some((one) => one.place === log)); const name = (one) => (one.who === "you" ? "The person it belongs to" : one.who);
    fill(about, h("h3", {}, h("code", {}, soft(file.path))), h("p", {}, file.what), file.to ? h("p", {}, "It leads to ", toFile(file.to), ".") : null,
      h("ol", { class: "wn-list", "aria-label": "Who may do what" }, counts(file.path, now.who).map((one) => h("li", { class: `${one.on ? "is-on" : ""} ${one.aside ? "is-aside" : ""}` }, h("b", {}, name(one)), h("span", {}, one.says), one.aside ? h("small", {}, "set aside") : null))),
      h("p", { class: "lx-why" }, why(file.path, now.who)), file.held ? h("p", {}, "Windows keeps this file open all the time, so nobody can simply open or copy it, whatever the list says.") : null, file.file ? h("p", {}, "On the disk it is in ", toFile(file.file), ".") : null, file.own ? h("p", {}, "On the disk it is NTUSER.DAT, in that person's own folder.") : null,
      h("p", { class: "lx-more" }, first ? h("a", { href: `/windows/#logs-${first}-${log}` }, "See what goes in it") : null, observer(file.observer)));
    settleAbout(about, slot, [...p("map").querySelectorAll("button")].find((b) => b.value === now.path)?.parentNode);
  };
  p("people").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.who = b.value; tellIt(); } };
  p("map").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; const same = b.value === now.path && now.asked; now.path = b.value; now.asked = narrow.matches ? !same : true; holdStill(p("map"), b, tellIt); remember(); };
  /* the registry, and the files that it is made of */
  const wires = () => {
    const root = p("lab"), svg = p("wires"); if (!root.offsetWidth) return; canvas(root, svg); const at = (name) => boxOf(root, root.querySelector(`[data-node="${CSS.escape(name)}"]`)); const out = loaded(bench).filter((one) => one.file).map((one) => { const from = at(one.id), to = at(`${one.id}>`); return s("path", { d: road([from.r, from.y], [to.l, to.y]) }); });
    if (bench.asks) { const from = at("HKCU"), to = at(bench.asks), lane = from.l - 11; out.push(s("path", { class: "is-shortcut", d: road([from.l, from.y], [lane, from.y], [lane, to.y], [to.l, to.y]) })); } svg.replaceChildren(...out);
  };
  const tellBench = () => {
    const there = new Set(loaded(bench).map((one) => one.id)); const short = (path) => path.replace("C:\\Windows\\System32\\", "").replace("C:\\Users\\", "");
    fill(p("hives"), HIVES.map((one, i) => { const on = there.has(one.id), at = { "--row": i + 2 }; return [h("li", { "data-node": one.id, style: at, class: `wn-key ${on ? "" : "is-empty"} ${one.file ? "" : "is-memory"}` }, h("b", {}, soft(one.key)), one.person ? h("span", {}, one.person) : null), h("li", { "data-node": `${one.id}>`, style: at, class: `wn-file ${one.file ? "" : "is-empty"}` }, h("b", {}, one.file ? soft(short(one.file)) : "No file"), one.file ? h("span", {}, on ? "kept open" : "closed") : null)]; }), h("li", { "data-node": "HKCU", style: { "--row": HIVES.length + 2 }, class: `wn-key wn-sign ${bench.asks ? "" : "is-empty"}` }, h("b", {}, "HKCU"), h("span", {}, bench.asks ? `${bench.asks} is asking` : "nobody is asking")));
    p("said").textContent = tellLab(bench, step); for (const b of p("steps").querySelectorAll("button")) b.disabled = !labCan(bench, b.value); wires();
  };
  p("steps").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; step = b.value; bench = lab(bench, step); tellBench(); if (b.disabled) p("steps").querySelector("button:not(:disabled)")?.focus(); }; new ResizeObserver(wires).observe(p("lab")); narrow.addEventListener("change", () => { if (made) tellIt(); });
  return { hash: () => (now.path === FIRST && !now.asked ? "files" : place(now.path).split("#")[1]), open: (path) => { const file = fileAt(path.replaceAll("/", "\\")); if (file) { now.path = file.path; now.asked = true; } made = true; tellIt(); tellBench(); }, show: () => { if (!made) { made = true; tellIt(); } tellBench(); } };
})();

/* ---------- what is written down ---------- */
// The event logs together, beside the service that writes to them, and the two text files below.
const CARRIERS = ["policy", "eventlog"], ORDER = ["security", "system", "shell", "remote", "devices", "sysmon", "away", "setup", "history"];
const logs = (() => {
  const p = part("logs"); const now = { id: "signin", place: "security", options: { audit: false, sysmon: false, away: false }, wiped: new Set() }; let made = false, moving = 0;
  const shown = () => ORDER.filter((id) => !PLACES[id].needs || now.options[PLACES[id].needs]); const standing = () => [["policy", "eventlog"], ...shown().filter((id) => !PLACES[id].text).map((id) => ["eventlog", id])];
  const wires = () => {
    const root = p("flow"), svg = p("wires"); if (!root.offsetWidth) return []; canvas(root, svg); const at = (name) => boxOf(root, root.querySelector(`[data-node="${name}"]`)); const wide = getComputedStyle(root).getPropertyValue("--wide").trim() === "1"; const speak = boxOf(root, p("speak")), policy = at("policy");
    const path = (from, to) => {
      const b = at(to); if (!wide) { if (to === "policy") return road([b.l + 22, speak.b], [b.l + 22, b.t]); const rail = (CARRIERS.includes(from) ? at(from).l : speak.l) + 6; return road([rail, CARRIERS.includes(from) ? at(from).b : speak.b], [rail, b.y], [b.l, b.y]); }
      const a = at(from); if (from === "policy") return road([a.r, a.y], [b.x, a.y], [b.x, b.t]); if (from === "eventlog") { const lane = (a.r + b.l) / 2, y = Math.abs(b.y - a.y) < 10 ? b.y : a.y; return road([a.r, y], [lane, y], [lane, b.y], [b.l, b.y]); }
      const lane = a.r + (policy.l - a.r) * (to === "policy" ? 0.5 : to === "eventlog" ? 0.76 : 0.24); return road([a.r, a.y], [lane, a.y], [lane, b.y], [b.l, b.y]);
    };
    const used = ways(now.id, now.options), lit = new Set(used.map((one) => `${one.from}>${one.to}`)); const roads = used.map((one) => ({ ...one, node: s("path", { class: `is-lit ${one.stop ? "is-stopped" : ""}`, d: path(one.from, one.to) }) }));
    svg.replaceChildren(...standing().filter(([from, to]) => !lit.has(`${from}>${to}`)).map((way) => s("path", { d: path(...way) })), ...roads.map((one) => one.node)); return roads;
  };
  // A dot runs along each part of the way, one stretch after another.
  const travel = (roads) => {
    cancelAnimationFrame(moving); if (calm.matches || !roads.length) return; const svg = p("wires"), late = roads.some((one) => one.from === "policy") ? 2 : roads.some((one) => one.to === "eventlog") ? 1 : 0; const stage = (one) => (one.from === "eventlog" ? late : one.from === "policy" ? 1 : one.to === "eventlog" ? late - 1 : 0); const dots = roads.map((one) => ({ stage: stage(one), node: one.node, long: one.node.getTotalLength(), dot: s("rect", { width: 8, height: 8, x: -4, y: -4 }) })); const STRETCH = 460; let begun = 0; svg.append(...dots.map((one) => one.dot));
    const step = (t) => { begun ||= t; const gone = (t - begun) / STRETCH; for (const one of dots) { const k = gone - one.stage; one.dot.style.visibility = k < 0 || k > 1 ? "hidden" : "visible"; if (k >= 0 && k <= 1) { const at = one.node.getPointAtLength(one.long * k); one.dot.setAttribute("transform", `translate(${at.x} ${at.y})`); } } if (gone < 3) moving = requestAnimationFrame(step); else for (const one of dots) one.dot.remove(); }; moving = requestAnimationFrame(step);
  };
  const record = (one) => (one.line ? h("li", {}, h("code", {}, one.line)) : h("li", { class: "wn-record" }, h("p", {}, h("time", {}, one.at), h("b", {}, String(one.id)), h("span", {}, one.title)), h("dl", {}, one.fields.map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value)))), h("small", {}, one.from ? `A copy, from the log ${PLACES[one.from].name}` : `Source: ${one.source}`)));
  const lines = () => {
    const spot = PLACES[now.place], here = written(now.id, now.options).filter((one) => one.place === now.place), gone = now.wiped.has(now.place); const may = here.length && spot.read && now.id !== "clear";
    fill(p("place"), h("h3", {}, spot.name), h("p", {}, spot.what), facts([[spot.needs === "away" ? "Computer" : "File", fileAt(spot.path) ? toFile(spot.path) : h("code", {}, spot.path)], ["Read it with", spot.read ? h("code", {}, spot.read) : null], ["Who may read it", spot.who]]), here.length ? h("ol", { class: `lx-lines ${gone ? "is-gone" : ""}` }, here.map(record)) : h("p", { class: "lx-nothing" }, "Nothing about this is written here."), may ? h("p", {}, h("button", { type: "button", class: "lx-button", "aria-pressed": String(gone), onclick: () => { if (gone) now.wiped.delete(now.place); else now.wiped.add(now.place); tellIt(); p("place").querySelector(".lx-button").focus({ preventScroll: true }); } }, gone ? "Put it back" : `What if somebody ${spot.text ? "empties" : "clears"} it?`)) : null); p("left").textContent = tellLeft(now.id, now.options, now.wiped);
  };
  const tellIt = (moved = false) => {
    const event = EVENTS[now.id], all = written(now.id, now.options), used = ways(now.id, now.options), missed = unasked(now.id, now.options); pick(p("tries"), now.id); for (const b of p("options").querySelectorAll("button")) b.setAttribute("aria-pressed", String(now.options[b.value])); p("words").textContent = event.words; fill(p("odd"), h("strong", {}, "What would be odd: "), `${event.odd} `, observer(event.observer));
    const asked = [...new Set(missed.map((one) => one.policy))], numbers = [...new Set(missed.map((one) => one.id))]; fill(p("missed"), missed.length ? [h("strong", {}, "Not written down: "), `${list(numbers)}. The audit policy does not ask for ${list(asked)}, unless somebody changes it.`] : []); p("policy").textContent = asked.length ? "does not ask for this" : event.says.some((one) => POLICY[one.policy] !== undefined) ? "asks for this" : "has no say in this";
    p("speak").replaceChildren(...speakers(now.id, now.options).map((name) => h("li", { "data-node": name }, name === "System" ? "The kernel" : name))); for (const name of CARRIERS) p("flow").querySelector(`[data-node="${name}"]`).classList.toggle("is-on", used.some((one) => one.from === name || (one.to === name && !one.stop)));
    const rows = shown(), flow = p("flow").style; flow.setProperty("--n", rows.length); flow.setProperty("--logs", rows.filter((id) => !PLACES[id].text).length + 1);
    p("places").replaceChildren(...rows.map((id, i) => { const n = all.filter((entry) => entry.place === id).length, gone = now.wiped.has(id) && n, thing = PLACES[id].text ? (id === "setup" ? "2 lines" : "1 line") : `${n} record${n === 1 ? "" : "s"}`; return h("li", { style: { "--row": i + 1 }, class: PLACES[id].text ? "is-text" : "" }, h("button", { type: "button", value: id, "data-node": id, class: `${n ? "is-on" : ""} ${gone ? "is-gone" : ""}`, "aria-pressed": String(id === now.place) }, h("span", {}, PLACES[id].name), h("small", {}, gone ? (PLACES[id].text ? "emptied" : "cleared") : n ? thing : "nothing"))); })); lines(); const roads = wires(); if (moved) travel(roads); else cancelAnimationFrame(moving);
  };
  const first = () => written(now.id, now.options)[0]?.place ?? "security";
  const load = (id, spot) => { now.id = id; now.wiped = new Set(); now.place = PLACES[spot] && !PLACES[spot].needs ? spot : first(); tellIt(true); };
  p("tries").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("options").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; const id = b.value; now.options[id] = !now.options[id]; const used = written(now.id, now.options).map((one) => one.place), show = id === "audit" ? "security" : id; if (now.options[id] && used.includes(show)) now.place = show; else if (PLACES[now.place].needs && !now.options[PLACES[now.place].needs]) now.place = first(); tellIt(true); };
  p("places").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; now.place = b.value; tellIt(); [...p("places").querySelectorAll("button")].find((one) => one.value === now.place).focus({ preventScroll: true }); remember(); }; new ResizeObserver(() => { if (made) wires(); }).observe(p("flow"));
  return { hash: () => { const usual = now.place === first() || PLACES[now.place].needs; return `logs${now.id === "signin" && usual ? "" : `-${now.id}${usual ? "" : `-${now.place}`}`}`; }, open: (said) => { const [id, spot] = said.split("-"); made = true; load(EVENTS[id] ? id : "signin", spot); }, show: () => { if (!made) { made = true; load("signin"); } else wires(); } };
})();

/* ---------- which command ---------- */
const tools = (() => {
  const p = part("tools"); const now = { id: "tree", wrong: false }; let made = false;
  const tellIt = () => {
    const one = TOOLS[now.id], lines = output(now.id, now.wrong); pick(p("asks"), now.id); p("choose").value = now.id; pick(p("state"), now.wrong ? "wrong" : "good"); p("ask").textContent = one.ask; p("command").textContent = commandOf(now.id, now.wrong); p("copied").textContent = ""; p("admin").hidden = !one.admin;
    p("screen").replaceChildren(...lines.map((entry) => h("span", { class: `${entry.odd ? "is-odd" : ""} ${entry.note ? "is-note" : ""}` }, entry.text || " "))); p("screen").scrollLeft = 0;
    p("from").replaceChildren(...one.from.map((from) => h("li", { class: from === "The kernel" ? "is-memory" : "" }, /^(C:|HK)/.test(from) ? toFile(from) : from))); p("tells").textContent = one.tells; p("odd").hidden = !now.wrong; fill(p("odd"), h("h3", {}, "What is odd"), h("p", {}, one.odd)); p("misses").textContent = one.misses; fill(p("more"), observer(one.observer));
  };
  const load = (id) => { now.id = TOOLS[id] ? id : "tree"; tellIt(); }; p("asks").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("choose").onchange = () => { load(p("choose").value); remember(); }; p("state").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.wrong = b.value === "wrong"; tellIt(); } };
  p("copy").onclick = async () => { try { await navigator.clipboard.writeText(p("command").textContent); p("copied").textContent = "Copied"; } catch { p("copied").textContent = "Select it and copy it by hand"; } };
  return { hash: () => `tools${now.id === "tree" ? "" : `-${now.id}`}`, open: (id) => { made = true; load(id); }, show: () => { if (!made) { made = true; tellIt(); } } };
})();

/* ---------- moving between them ---------- */
const views = { running, files, logs, tools }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, words) => { if (current && current !== id) views[current].hide?.(); current = id; for (const view of document.querySelectorAll(".lx-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".lx-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words) views[id].open(words); else views[id].show(); };
const asked = () => { try { return decodeURI(location.hash); } catch { return ""; } };
const route = () => { const m = /^#(running|files|logs|tools)(?:[-/](.*))?$/.exec(asked()); if (m) show(m[1], m[2]); else if (!current) show("running"); };
const settle = () => { const top = $("windows").getBoundingClientRect().top; if (top < 0) $("windows").scrollIntoView({ block: "start", behavior: "instant" }); };
for (const link of document.querySelectorAll(".lx-tabs a")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; clearTimeout(saving); show(link.dataset.go); history.pushState(null, "", address()); });
window.addEventListener("hashchange", () => { clearTimeout(saving); route(); settle(); }); route(); document.body.classList.add("lx-ready");
initTheme(); initSiteHeader(); initCommandPalette();
