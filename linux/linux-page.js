// Inside Linux (/linux/): draws four views of one small server. What runs is in machine.js,
// where things are kept in files.js, what is written down in logs.js and what the tools
// print in tools.js. Nothing here is sent anywhere.
import { initCommandPalette } from "../js/command-palette.js?v=search28";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { FILES, LAB, LAB_STEPS, PEOPLE, fileAt, lab, labCan, letters, rights, tellLab, which, why } from "./files.js?v=lx14";
import { EVENTS, PLACES, RULES, speakers, tellLeft, ways, written } from "./logs.js?v=lx14";
import { ACTIONS, KINDS, PROGRAMS, line, play, tree } from "./machine.js?v=lx14";
import { TOOLS, commandOf, output } from "./tools.js?v=lx14";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 59.99rem)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const pick = (box, value) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === String(value))); };
const observer = (id, words = "More in Observer") => (id ? h("a", { href: `/observer/?id=${id}` }, words) : null);
const toFile = (path) => (fileAt(path)?.what ? h("a", { href: `/linux/#files${path}` }, h("code", {}, path)) : h("code", {}, path));
const facts = (rows) => h("dl", { class: "lx-facts" }, rows.filter(([, value]) => value).map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value))));
// On a narrow screen what is said about a row opens under the row, and not below the whole list.
const settleAbout = (about, slot, row) => { if (narrow.matches && row) row.append(about); else slot.append(about); };

/* ---------- what is running ---------- */
const running = (() => {
  const p = part("running"); const about = p("about"), slot = about.parentNode; const now = { id: "boot", at: 0, pid: null, asked: false }; let steps = null, playing = 0;
  const most = () => Math.max(...steps.map((one) => one.machine.all.size));
  // Which of the lines in the drawing lead from the picked one back to the start.
  const cells = (rows, i, lit) => { const one = rows[i]; return Array.from({ length: one.depth }, (_, c) => {
    const branch = c === one.depth - 1; let up = null; for (let k = i; k >= 0; k -= 1) if (rows[k].depth === c) { up = rows[k]; break; } const later = rows.slice(i + 1).findIndex((next) => next.depth <= c), below = rows.slice(i + 1, later < 0 ? undefined : i + 1 + later).some((next) => next.depth === c + 1);
    const child = lit.get(up.pid); const reach = child === undefined ? -1 : rows.findIndex((next) => next.pid === child); const on = reach >= i; return h("i", { class: `${branch ? "is-branch" : below ? "is-past" : ""} ${below ? "goes-on" : ""} ${on && (reach === i ? branch : true) ? "is-lit" : ""} ${on && reach > i ? "is-lit-on" : ""}` }); }); };
  const draw = () => {
    const step = steps[now.at], m = step.machine, rows = tree(m); if (!m.all.has(now.pid)) { now.pid = (now.id === "boot" ? (now.at === steps.length - 1 ? 1 : step.fresh[0]) : step.fresh.at(-1)) ?? (m.all.has(1) ? 1 : null); now.asked = false; } const picked = m.all.get(now.pid); const show = picked && (!narrow.matches || now.asked); const chain = picked ? line(m, picked) : []; const lit = new Map(chain.slice(1).map((up, i) => [up.pid, chain[i].pid])); const on = new Set(show ? chain.map((one) => one.pid) : []);
    p("title").textContent = step.short; p("words").textContent = step.words; p("tree").style.setProperty("--rows", most()); p("empty").hidden = rows.length > 0;
    p("tree").replaceChildren(...rows.map((one, i) => { const program = PROGRAMS[one.key], fresh = step.fresh.includes(one.pid), ended = one.state === "Z"; return h("li", { class: fresh ? "is-fresh" : "" }, h("button", { type: "button", value: one.pid, class: `${on.has(one.pid) ? "is-on" : ""} ${ended ? "is-ended" : ""}`, "aria-pressed": String(Boolean(show) && one.pid === now.pid), "aria-label": `${one.pid}, ${program.name}, run by ${one.user}${ended ? ", ended" : fresh ? ", new" : ""}` }, h("span", { class: "lx-pid" }, String(one.pid)), h("span", { class: "lx-guides", "aria-hidden": "true" }, cells(rows, i, show ? lit : new Map())), h("span", { class: `lx-dot is-${one.key === "kthreadd" || one.key === "kworker" ? "kernel" : one.user === "root" ? "root" : "other"}` }), h("span", { class: "lx-name" }, program.name), ended ? h("em", {}, "ended") : null, h("span", { class: "lx-user" }, one.user))); }));
    p("gone").replaceChildren(...(step.gone.length ? [h("span", {}, "Gone: "), step.gone.map((one) => `${PROGRAMS[one.key].name} (${one.pid})`).join(", ")] : []));
    p("ticks").replaceChildren(...steps.map((one, i) => h("li", {}, h("button", { type: "button", class: i <= now.at ? "is-done" : "", "aria-current": i === now.at ? "step" : null, "aria-label": `Step ${i + 1}: ${one.short}`, onclick: () => { stop(); go(i); p("ticks").querySelectorAll("button")[i].focus(); } }))));
    p("back").disabled = now.at === 0; p("next").disabled = now.at === steps.length - 1; if (!show) { about.hidden = true; slot.append(about); return; }
    const program = PROGRAMS[picked.key], up = m.all.get(picked.ppid); about.hidden = false; const file = program.file ? toFile(program.file) : "None. It is part of the kernel."; about.replaceChildren(h("h3", {}, program.name), h("p", { class: "lx-kind" }, KINDS[program.kind]), h("p", {}, `${program.is} ${program.does}`), facts([["Number", String(picked.pid)], ["Account", picked.user], ["Started by", up ? `${PROGRAMS[up.key].name} (${up.pid})` : "The kernel"], ["Command line", h("code", {}, picked.args)], ["Program", file], ["Settings", program.settings ? toFile(program.settings) : null]]), h("p", {}, h("strong", {}, "What would be odd: "), program.wrong), program.observer ? h("p", {}, observer(program.observer)) : "");
    settleAbout(about, slot, [...p("tree").querySelectorAll("button")].find((b) => b.value === String(now.pid))?.parentNode);
  };
  const go = (at) => { now.at = Math.max(0, Math.min(steps.length - 1, at)); now.pid = null; now.asked = false; draw(); };
  const stop = () => { clearTimeout(playing); playing = 0; p("play").textContent = "Play"; };
  const tick = () => { playing = setTimeout(() => { if (now.at >= steps.length - 1) { stop(); return; } go(now.at + 1); tick(); }, 1200 + steps[now.at].words.length * 34); };
  const load = (id, at = 0) => { stop(); now.id = id; steps = play(id); pick(p("tries"), id); go(at); };
  p("tries").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("back").onclick = () => { stop(); go(now.at - 1); }; p("next").onclick = () => { stop(); go(now.at + 1); };
  p("play").onclick = () => { if (playing) { stop(); return; } if (now.at >= steps.length - 1) go(0); p("play").textContent = "Pause"; tick(); };
  p("tree").onclick = (event) => { const b = event.target.closest("button"); if (!b || !b.value) return; const same = Number(b.value) === now.pid && now.asked; now.pid = Number(b.value); now.asked = narrow.matches ? !same : true; const top = b.getBoundingClientRect().top; draw(); const again = [...p("tree").querySelectorAll("button")].find((one) => one.value === b.value); again.focus({ preventScroll: true }); scrollBy({ top: again.getBoundingClientRect().top - top, behavior: "instant" }); };
  p().addEventListener("keydown", (event) => { if (event.target.closest("a, .lx-tries") || !["ArrowLeft", "ArrowRight"].includes(event.key)) return; event.preventDefault(); stop(); go(now.at + (event.key === "ArrowLeft" ? -1 : 1)); if (!p().contains(document.activeElement)) p("next").focus(); }); narrow.addEventListener("change", () => { if (steps) draw(); });
  return { hash: () => `running${now.id === "boot" ? "" : `-${now.id}`}`, open: (id) => load(ACTIONS[id] ? id : "boot", ACTIONS[id] && id !== "boot" ? 0 : ACTIONS.boot.steps.length - 1), show: () => { if (!steps) load("boot", ACTIONS.boot.steps.length - 1); }, hide: () => { if (steps) stop(); } };
})();

/* ---------- lines between boxes, measured from where the boxes are ---------- */
const boxOf = (root, node) => { const all = root.getBoundingClientRect(), r = node.getBoundingClientRect(); return { l: r.left - all.left, r: r.right - all.left, t: r.top - all.top, b: r.bottom - all.top, x: (r.left + r.right) / 2 - all.left, y: (r.top + r.bottom) / 2 - all.top }; };
const canvas = (root, svg) => { svg.setAttribute("viewBox", `0 0 ${root.clientWidth} ${root.clientHeight}`); svg.setAttribute("width", root.clientWidth); svg.setAttribute("height", root.clientHeight); };
const half = (n) => Math.round(n) + 0.5; const road = (...points) => points.map(([x, y], i) => `${i ? "L" : "M"}${half(x)} ${half(y)}`).join("");

/* ---------- where things are kept, and who may open them ---------- */
const files = (() => {
  const p = part("files"); const about = p("about"), slot = about.parentNode; const now = { who: "alex", path: "/etc/shadow", asked: false }; let made = false, lit = LAB, last = null;
  const marks = (path) => { const may = rights(path, now.who); return h("span", { class: "lx-marks", "aria-hidden": "true" }, [["read", "r"], ["write", "w"], ["enter", "x"]].map(([key, letter]) => h("i", { class: may[key] ? "is-yes" : "" }, may[key] ? letter : "-"))); };
  const words = (path) => { const may = rights(path, now.who); const can = Object.keys(may).filter((key) => may[key]); return can.length ? `may ${can.map((key) => (key === "enter" ? "open or run" : key)).join(", ")}` : "may do nothing"; };
  const top = (path) => (path === "/" ? "/" : `/${path.split("/")[1]}`);
  const map = () => { const groups = [...new Set(FILES.map((file) => top(file.path)))]; p("map").replaceChildren(...groups.map((up) => { const inside = FILES.filter((file) => top(file.path) === up); return h("ul", { class: `lx-folder ${inside[0].on === "memory" ? "is-memory" : ""}` }, inside.map((file) => h("li", {}, h("button", { type: "button", value: file.path, class: file.path === up ? "is-top" : "", "aria-pressed": String(file.path === now.path && (!narrow.matches || now.asked)), "aria-label": `${file.path}: ${now.who} ${words(file.path)}` }, h("span", { class: "lx-path" }, file.path === up ? file.path : file.path.slice(up.length + 1), file.type === "d" && file.path !== up ? "/" : ""), marks(file.path))))); })); };
  const tellIt = () => {
    const file = fileAt(now.path), show = !narrow.matches || now.asked; map(); pick(p("people"), now.who); p("is").textContent = PEOPLE[now.who].is; about.hidden = !show; if (!show) { slot.append(about); return; }
    const text = letters(file.mode, file.type), part = which(file, now.who), root = now.who === "root", link = file.type === "l"; const names = { "-": "a file", d: "a folder", l: "a shortcut", c: "a device", b: "a disk", s: "a socket" }; const box = (id, letterings, who) => h("li", { class: !root && !link && id === part ? "is-on" : "" }, h("b", {}, letterings), h("span", {}, who));
    const place = Object.keys(PLACES).find((key) => PLACES[key].path === file.path);
    about.replaceChildren(...[h("h3", {}, h("code", {}, file.path)), h("p", {}, file.what), link ? h("p", {}, "It leads to ", toFile(`/${file.to}`), ".") : h("ol", { class: "lx-mode" }, box("type", text[0], names[file.type]), box("owner", text.slice(1, 4), file.owner), box("group", text.slice(4, 7), `group ${file.group}`), box("others", text.slice(7), "the rest")), h("p", { class: "lx-why" }, why(file.path, now.who)), file.on === "memory" ? h("p", {}, "It is only in memory. Switch the computer off and it is gone.") : null, h("p", { class: "lx-more" }, place ? h("a", { href: `/linux/#logs-${Object.keys(EVENTS).find((id) => written(id).some((one) => one.place === place))}-${place}` }, "See what goes in it") : null, observer(file.observer))].filter(Boolean));
    settleAbout(about, slot, [...p("map").querySelectorAll("button")].find((b) => b.value === now.path)?.parentNode);
  };
  p("people").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.who = b.value; tellIt(); } };
  p("map").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; const same = b.value === now.path && now.asked; const top = b.getBoundingClientRect().top; now.path = b.value; now.asked = narrow.matches ? !same : true; tellIt(); const again = [...p("map").querySelectorAll("button")].find((one) => one.value === b.value); again.focus({ preventScroll: true }); scrollBy({ top: again.getBoundingClientRect().top - top, behavior: "instant" }); remember(); };
  /* names, an inode and the bytes */
  const wires = () => {
    const root = p("lab"), svg = p("wires"); if (!root.offsetWidth) return; canvas(root, svg); const at = (name) => { const node = root.querySelector(`[data-node="${name}"]`); return node ? boxOf(root, node) : null; }; const inode = at("inode"), bytes = at("bytes"); const out = [];
    const middle = (from) => (from.r + inode.l) / 2; for (const { name } of lit.names) { const from = at(name); out.push(s("path", { d: road([from.r, from.y], [middle(from), from.y], [middle(from), inode.y], [inode.l, inode.y]) })); } if (lit.open) { const from = at("program"); out.push(s("path", { class: "is-held", d: road([from.r, from.y], [middle(from), from.y], [middle(from), inode.y], [inode.l, inode.y]) })); }
    if (lit.shortcut) { const from = at("shortcut"), to = at("report.txt"); out.push(s("path", { class: `is-shortcut ${lit.names.some((one) => one.name === "report.txt") ? "" : "is-broken"}`, d: road([from.l, from.y], [from.l - 11, from.y], [from.l - 11, to.y], [to.l, to.y]) })); } if (lit.kept) out.push(s("path", { d: road([inode.r, inode.y], [bytes.l, inode.y]) })); svg.replaceChildren(...out);
  };
  const bench = () => {
    const has = (name) => lit.names.some((one) => one.name === name); const slotFor = (name, there, label, note) => h("li", { "data-node": name, class: there ? "" : "is-empty" }, there || note ? h("b", {}, label) : "", note ? h("span", {}, note) : "");
    p("names").replaceChildren(slotFor("report.txt", has("report.txt"), "report.txt", has("report.txt") ? "a name" : lit.shortcut ? "no such name" : ""), slotFor("copy.txt", has("copy.txt"), "copy.txt", has("copy.txt") ? "a name" : ""), slotFor("shortcut", Boolean(lit.shortcut), "latest", lit.shortcut ? "a shortcut" : ""), slotFor("program", lit.open, "less", lit.open ? "a program" : ""));
    p("inode").className = `lx-inode ${lit.kept ? "" : "is-empty"}`; p("inode").replaceChildren(h("b", {}, "Inode 262401"), h("span", {}, "alex, rw-r-----"), h("span", {}, "5,182 bytes"), h("strong", {}, `Names: ${lit.links}`)); p("bytes").className = `lx-bytes ${lit.kept ? "" : "is-free"}`; p("said").textContent = tellLab(lit, last); for (const b of p("steps").querySelectorAll("button")) b.disabled = !labCan(lit, b.value); wires();
  };
  p("steps").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; last = b.value; lit = lab(lit, b.value); bench(); if (b.disabled) p("steps").querySelector("button:not(:disabled)")?.focus(); }; new ResizeObserver(wires).observe(p("lab")); narrow.addEventListener("change", () => { if (made) tellIt(); });
  return { hash: () => `files${now.path === "/etc/shadow" && !now.asked ? "" : now.path}`, open: (path) => { const full = `/${path}`; if (fileAt(full)?.what) { now.path = full; now.asked = true; } made = true; tellIt(); bench(); }, show: () => { if (!made) { made = true; tellIt(); } bench(); } };
})();

/* ---------- what is written down ---------- */
// Beside the program that writes to them, so that the lines cross as little as they can.
const CARRIERS = ["journald", "rsyslogd", "auditd"], PLACE_ORDER = ["journal", "auth", "syslog", "kern", "remote", "wtmp", "btmp", "web", "history", "audit"];
const logs = (() => {
  const p = part("logs"); const now = { id: "signin", place: "journal", options: { audit: false, remote: false }, wiped: new Set() }; let made = false, moving = 0;
  const standing = () => [["journald", "journal"], ["journald", "rsyslogd"], ...RULES.map((one) => ["rsyslogd", one.place]), ...(now.options.remote ? [["rsyslogd", "remote"]] : []), ...(now.options.audit ? [["auditd", "audit"]] : [])];
  const wires = () => {
    const root = p("flow"), svg = p("wires"); if (!root.offsetWidth) return []; canvas(root, svg); const at = (name) => boxOf(root, root.querySelector(`[data-node="${name}"]`)); const wide = getComputedStyle(root).getPropertyValue("--wide").trim() === "1"; const speak = boxOf(root, p("speak")), first = at("journald");
    const path = (from, to) => {
      const b = at(to), carried = CARRIERS.includes(from); if (!wide) { if (!carried) return to === "journald" ? road([b.l + 22, speak.b], [b.l + 22, b.t]) : road([speak.l + 6, speak.b], [speak.l + 6, b.y], [b.l, b.y]); const a = at(from), rail = a.l + 6; return road([rail, a.b], [rail, b.y], [b.l, b.y]); }
      const a = at(from); if (from === "journald" && to === "rsyslogd") return road([a.x, a.b], [a.x, b.y], [b.l, b.y]); if (carried) { const lane = (a.r + b.l) / 2, y = Math.abs(b.y - a.y) < 10 ? b.y : a.y; return road([a.r, y], [lane, y], [lane, b.y], [b.l, b.y]); }
      const gap = first.l - a.r, lane = a.r + gap * (to === "journald" ? 0.5 : CARRIERS.includes(to) ? 0.76 : 0.24), y = to === "rsyslogd" ? b.y + 11 : b.y; return road([a.r, a.y], [lane, a.y], [lane, y], [b.l, y]);
    };
    const used = ways(now.id, now.options), key = (way) => way.join(">"), lit = new Set(used.map(key)); const late = new Set(written(now.id, now.options).filter((one) => one.late).map((one) => one.place)); const roads = used.map((way) => ({ way, node: s("path", { class: `is-lit ${late.has(way[1]) ? "is-late" : ""}`, d: path(...way) }) }));
    svg.replaceChildren(...standing().filter((way) => !lit.has(key(way))).map((way) => s("path", { d: path(...way) })), ...roads.map((one) => one.node)); return roads;
  };
  // A dot runs along each part of the way, one stretch after another.
  const travel = (roads) => {
    cancelAnimationFrame(moving); if (calm.matches || !roads.length) return; const svg = p("wires"); const stage = ([from]) => (from === "rsyslogd" ? 2 : CARRIERS.includes(from) ? 1 : 0); const dots = roads.map((one) => ({ ...one, stage: stage(one.way), long: one.node.getTotalLength(), dot: s("rect", { width: 8, height: 8, x: -4, y: -4 }) })); const STRETCH = 460; let begun = 0; svg.append(...dots.map((one) => one.dot));
    const step = (t) => { begun ||= t; const gone = (t - begun) / STRETCH; for (const one of dots) { const k = gone - one.stage; one.dot.style.visibility = k < 0 || k > 1 ? "hidden" : "visible"; if (k >= 0 && k <= 1) { const at = one.node.getPointAtLength(one.long * k); one.dot.setAttribute("transform", `translate(${at.x} ${at.y})`); } } if (gone < 3) moving = requestAnimationFrame(step); else for (const one of dots) one.dot.remove(); }; moving = requestAnimationFrame(step);
  };
  const lines = () => {
    const place = PLACES[now.place], here = written(now.id, now.options).filter((one) => one.place === now.place), gone = now.wiped.has(now.place); const rules = [...new Set(here.map((one) => one.rule).filter(Boolean))];
    p("place").replaceChildren(...[h("h3", {}, place.name), h("p", {}, place.what), facts([["Where", place.path.startsWith("/") ? toFile(place.path) : h("code", {}, place.path)], ["Read it with", place.read ? h("code", {}, place.read) : null], ["Why here", rules.length ? [h("code", {}, rules[0]), " in rsyslog's settings"] : null]]), here.length ? h("ol", { class: `lx-lines ${gone ? "is-gone" : ""}` }, here.map((one) => h("li", {}, one.late ? h("small", {}, one.late) : null, h("code", {}, one.line)))) : h("p", { class: "lx-nothing" }, "Nothing about this is written here."), here.length && place.read ? h("p", {}, h("button", { type: "button", class: "lx-button", "aria-pressed": String(gone), onclick: () => { if (gone) now.wiped.delete(now.place); else now.wiped.add(now.place); tellIt(); p("place").querySelector(".lx-button").focus({ preventScroll: true }); } }, gone ? "Put it back" : "What if somebody empties it?")) : null].filter(Boolean)); p("left").textContent = tellLeft(now.id, now.options, now.wiped);
  };
  const tellIt = (moved = false) => {
    const event = EVENTS[now.id], all = written(now.id, now.options), used = ways(now.id, now.options); pick(p("tries"), now.id); for (const b of p("options").querySelectorAll("button")) b.setAttribute("aria-pressed", String(now.options[b.value])); p("words").textContent = event.words; p("odd").replaceChildren(h("strong", {}, "What would be odd: "), event.odd, " ", observer(event.observer));
    const says = [...new Set([...speakers(now.id), ...used.map(([from]) => from).filter((from) => !CARRIERS.includes(from))])]; p("speak").replaceChildren(...says.map((name) => h("li", { "data-node": name }, name === "kernel" ? "The kernel" : name)));
    for (const name of CARRIERS) { const node = p("flow").querySelector(`[data-node="${name}"]`); node.classList.toggle("is-on", used.some((way) => way.includes(name))); if (name === "auditd") node.hidden = !now.options.audit; }
    const rows = PLACE_ORDER.filter((id) => !PLACES[id].needs || now.options[PLACES[id].needs]), flow = p("flow").style; flow.setProperty("--n", rows.length); flow.setProperty("--sorted", 5 + (now.options.remote ? 1 : 0));
    p("places").replaceChildren(...rows.map((id, i) => { const one = PLACES[id]; const n = all.filter((entry) => entry.place === id).length, gone = now.wiped.has(id) && n; return h("li", { style: { "--row": i + 1 } }, h("button", { type: "button", value: id, "data-node": id, class: `${n ? "is-on" : ""} ${gone ? "is-gone" : ""}`, "aria-pressed": String(id === now.place) }, h("span", {}, one.name), h("small", {}, gone ? "emptied" : n ? `${n} line${n === 1 ? "" : "s"}` : "nothing"))); })); lines(); const roads = wires(); if (moved) travel(roads); else cancelAnimationFrame(moving);
  };
  const load = (id, place) => { now.id = id; now.wiped = new Set(); const used = written(id, now.options).map((one) => one.place); now.place = PLACES[place] && !PLACES[place].needs ? place : used[0]; tellIt(true); };
  p("tries").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("options").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; now.options[b.value] = !now.options[b.value]; const used = written(now.id, now.options).map((one) => one.place); if (now.options[b.value] && used.includes(b.value)) now.place = b.value; else if (PLACES[now.place].needs && !now.options[PLACES[now.place].needs]) [now.place] = used; tellIt(true); };
  p("places").onclick = (event) => { const b = event.target.closest("button"); if (!b) return; now.place = b.value; tellIt(); [...p("places").querySelectorAll("button")].find((one) => one.value === now.place).focus({ preventScroll: true }); remember(); }; new ResizeObserver(() => { if (made) wires(); }).observe(p("flow"));
  return { hash: () => { const usual = written(now.id, now.options)[0].place; return `logs${now.id === "signin" && now.place === usual ? "" : `-${now.id}${now.place === usual || PLACES[now.place].needs ? "" : `-${now.place}`}`}`; }, open: (words) => { const [id, place] = words.split("-"); made = true; load(EVENTS[id] ? id : "signin", place); }, show: () => { if (!made) { made = true; load("signin"); } else wires(); } };
})();

/* ---------- which tool ---------- */
const tools = (() => {
  const p = part("tools"); const now = { id: "ps", wrong: false }; let made = false; const MADE_UP = ["/proc", "/run/utmp", "The kernel"];
  const tellIt = () => {
    const one = TOOLS[now.id], lines = output(now.id, now.wrong); pick(p("asks"), now.id); p("choose").value = now.id; pick(p("state"), now.wrong ? "wrong" : "good"); p("ask").textContent = one.ask; p("command").textContent = commandOf(now.id, now.wrong); p("copied").textContent = "";
    p("screen").replaceChildren(...lines.map((entry) => h("span", { class: `${entry.odd ? "is-odd" : ""} ${entry.note ? "is-note" : ""}` }, entry.text || " "))); p("screen").scrollLeft = 0;
    p("from").replaceChildren(...one.from.map((from) => h("li", { class: MADE_UP.includes(from) ? "is-memory" : "" }, from.startsWith("/") ? toFile(from) : from))); p("tells").textContent = one.tells; p("odd").hidden = !now.wrong; p("odd").replaceChildren(h("h3", {}, "What is odd"), h("p", {}, one.odd)); p("misses").textContent = one.misses; p("more").replaceChildren(observer(one.observer));
  };
  const load = (id) => { now.id = TOOLS[id] ? id : "ps"; tellIt(); }; p("asks").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("choose").onchange = () => { load(p("choose").value); remember(); }; p("state").onclick = (event) => { const b = event.target.closest("button"); if (b) { now.wrong = b.value === "wrong"; tellIt(); } };
  p("copy").onclick = async () => { try { await navigator.clipboard.writeText(p("command").textContent); p("copied").textContent = "Copied"; } catch { p("copied").textContent = "Select it and copy it by hand"; } };
  return { hash: () => `tools${now.id === "ps" ? "" : `-${now.id}`}`, open: (id) => { made = true; load(id); }, show: () => { if (!made) { made = true; tellIt(); } } };
})();

/* ---------- moving between them ---------- */
const views = { running, files, logs, tools }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, words) => { if (current && current !== id) views[current].hide?.(); current = id; for (const view of document.querySelectorAll(".lx-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".lx-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words) views[id].open(words); else views[id].show(); };
const route = () => { const m = /^#(running|files|logs|tools)(?:[-/](.*))?$/.exec(decodeURI(location.hash)); if (m) show(m[1], m[2]); else if (!current) show("running"); };
const settle = () => { const top = $("linux").getBoundingClientRect().top; if (top < 0) $("linux").scrollIntoView({ block: "start", behavior: "instant" }); };
for (const link of document.querySelectorAll(".lx-tabs a")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; clearTimeout(saving); show(link.dataset.go); history.pushState(null, "", address()); });
window.addEventListener("hashchange", () => { clearTimeout(saving); route(); settle(); }); route(); document.body.classList.add("lx-ready");
initTheme(); initSiteHeader(); initCommandPalette();
