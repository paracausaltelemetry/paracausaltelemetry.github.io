// Active Directory (/active-directory/): draws five views of what is in directory.js, rules.js,
// copies.js, neighbours.js and way.js, which hold every rule and every word. Red means that
// somebody has got in who should not have, and nothing else.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { ASKERS, CONTROLLERS, LINKS as OFFICES, SITES, STORIES, STORY, ask, at, clock, holds, play, secrets, signIn, stolen, words } from "./copies.js?v=di10";
import { DOES, FIND, KINDS, OBJECTS, TOP, VIEWERS, can, changes, given, holders, inside, reach, value } from "./directory.js?v=di10";
import { PLACES, RESULTS, START, after, lets, trustWords } from "./neighbours.js?v=di10";
import { LEVELS, POLICIES, POLICY, SETTINGS, TARGETS, about, explain, order, settle } from "./rules.js?v=di10";
import { BANDS, FIX, FIXES, NODE, NODES, STARTS, open, spread, verdict, way } from "./way.js?v=di10";

const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const ICONS = {
  domain: "M8 2 14.5 13.5H1.5Z", folder: "M1.5 3.5v9.5h13V5.5H7.5L6 3.5Z", user: "M8 8.2a2.9 2.9 0 1 0 0-5.8 2.9 2.9 0 0 0 0 5.8ZM2.5 14c0-3 2.4-4.6 5.5-4.6s5.5 1.6 5.5 4.6",
  service: "M4.5 4.5h7v7h-7ZM8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3", key: "M7 8a2.6 2.6 0 1 1-5.2 0A2.6 2.6 0 0 1 7 8ZM7 8h7.5v3M11.5 8v2.2", computer: "M1.5 3h13v8h-13ZM5 14h6M8 11v3", server: "M2 2.5h12V7H2ZM2 9h12v4.5H2ZM4.5 4.75h2M4.5 11.25h2",
  dc: "M2 2h12v12H2ZM8 5l3.3 6H4.7Z", group: "M6 7.6a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM1.5 13.5c0-2.6 2-4 4.5-4s4.5 1.4 4.5 4M10.6 3a2.4 2.4 0 0 1 0 4.5M12 9.7c1.6.5 2.5 1.8 2.5 3.8", form: "M3 1.5h10V11H3ZM5.5 4.5h5M5.5 7.2h3M9.5 11v3.5l1.5-1 1.5 1V11"
};
const icon = (kind) => s("svg", { viewBox: "0 0 16 16", class: "dir-icon", "aria-hidden": "true" }, s("path", { d: ICONS[kind] }));
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button[data-id]")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
const clicks = (group, act) => { for (const one of group.querySelectorAll("button[data-id]")) one.onclick = () => { act(one.dataset.id); remember(); }; };
/** Where a box is inside a drawing. Offsets take no notice of a row that is still sliding into place. */
const place = (node, box) => { let left = 0, top = 0; for (let one = node; one && one !== box; one = one.offsetParent) { left += one.offsetLeft; top += one.offsetTop; } const right = left + node.offsetWidth, bottom = top + node.offsetHeight; return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 }; };
const line = (points) => points.map(([x, y], k) => `${k ? "L" : "M"}${Math.round(x) + 0.5} ${Math.round(y) + 0.5}`).join("");
const run = (path, long, wait = 0) => { const all = path.getTotalLength(); if (!calm.matches && all) path.animate([{ strokeDasharray: `0 ${all + 9}` }, { strokeDasharray: `${all} ${all + 9}` }], { duration: long, delay: wait, fill: "backwards" }); };
const appear = (node, wait) => { if (!calm.matches) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: wait, fill: "backwards" }); };
const watch = (node, draw) => new ResizeObserver(() => draw(false)).observe(node);

/* ---------- the list ---------- */
const list = (() => {
  const p = part("list"); let who = VIEWERS[0][0], id = "server-team";
  const chip = (one) => h("button", { type: "button", "data-id": one.id, "aria-pressed": "false", class: "dir-chip" }, icon(one.kind), h("span", {}, one.name));
  const folder = (one) => h("div", { class: "dir-folder" }, h("button", { type: "button", "data-id": one.id, "aria-pressed": "false" }, icon("folder"), h("span", {}, one.name)), h("div", {}, inside(one.id).map((x) => (x.kind === "folder" ? folder(x) : chip(x)))));
  p("map").append(h("button", { type: "button", "data-id": TOP, "aria-pressed": "false", class: "dir-root" }, icon("domain"), h("span", {}, FIND[TOP].name)), h("div", { class: "dir-folders" }, inside(TOP).map(folder)));
  const row = (mark, name, said, why) => h("div", { class: `is-${mark}` }, h("dt", {}, h("code", {}, name)), h("dd", {}, said, h("p", {}, why)));
  const names = (many) => (many.length > 1 ? `${many.slice(0, -1).join(", ")} and ${many.at(-1)}` : many[0]);
  const draw = () => {
    const one = FIND[id], mine = reach(who), all = mine.length === OBJECTS.length - 1; press(p("who"), who); press(p("map"), id);
    for (const node of p("map").querySelectorAll("button")) node.classList.toggle("is-mine", all || mine.includes(node.dataset.id));
    p("count").replaceChildren(h("b", {}, who), all ? " can read all of this, and change all of it." : ` can read all of this. ${mine.length === 1 ? `One thing here that is not theirs, they can change: ${FIND[mine[0]].name}.` : `They can change ${mine.length} things that are not theirs.`}`); p("may").textContent = `${who} may change it`;
    p("name").replaceChildren(icon(one.kind), one.name); p("kind").textContent = one.shielded ? `${KINDS[one.kind]}, and a protected one` : KINDS[one.kind];
    if (one.kind === "folder") { const rights = given(id), linked = POLICIES.filter((x) => x.at === id); p("fields").replaceChildren(row(all ? "mine" : "read", "nTSecurityDescriptor", rights.length ? h("p", { class: "dir-value" }, rights.map((x) => `${FIND[x.who].name}: ${DOES[x.right].toLowerCase()}`).join(". ")) : "Nothing was given out here", rights.length ? `It goes for everything in the folder. ${rights.map((x) => x.why).join(" ")}` : "Only the rights from the top of the domain count, and they go to Domain Admins."), row(all ? "mine" : "read", "gPLink", linked.map((x) => x.name).join(", ") || "No policy", "The policies that everything in here reads. See The rules.")); }
    else p("fields").replaceChildren(...one.fields.map((field) => { const said = value(one, field); return row(changes(who, id, field) ? "mine" : said === null ? "hidden" : "read", field[0], said === null ? h("span", { class: "dir-sealed" }, "Hidden") : said || "(empty)", field[2]); }));
    const by = new Map(); for (const x of holders(id)) by.set(x.by, [...(by.get(x.by) ?? []), x.who]);
    p("holders").replaceChildren(...[...by].map(([right, many]) => h("li", { class: many.includes(who) ? "is-mine" : "" }, h("b", {}, names(many)), ` ${right.right === "all" ? "can change anything" : right.right === "members" ? "can change who is in it" : one.kind === "folder" ? "can set a new password for anybody in it" : "can set a new password"}. `, h("span", {}, right.why))), one.kind === "user" && !one.shielded && h("li", { class: who === id ? "is-mine" : "" }, h("b", {}, id), " can change their own number and password.") || "");
  };
  clicks(p("who"), (next) => { who = next; draw(); }); clicks(p("map"), (next) => { id = next; draw(); const box = p("record").getBoundingClientRect(); if (box.top > innerHeight - 160) p("record").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" }); });
  return { hash: () => `list-${id}`, open: (next) => { if (FIND[next]) id = next; }, show: draw };
})();

/* ---------- the rules ---------- */
const rules = (() => {
  const p = part("rules"), FIRST = { "ws-0412": "lock", kiosk1: "lock", fs01: "firewall", dc1: "password" }; let target = "fs01", setting = "firewall", policy = null; const how = { enforce: false, block: false };
  const lines = () => { const box = p("drawing"); if (!box.offsetWidth) return; p("lines").replaceChildren(...SETTINGS.map(([id]) => { const from = place(box.querySelector(`.is-won[data-setting="${id}"]`), box), to = place(p("ends").querySelector(`[data-id="${id}"]`), box); return s("path", { d: line([[from.x, from.bottom], [to.x, to.top]]), class: id === setting && !policy ? "is-here" : "" }); })); };
  const draw = (fresh = false) => {
    const got = settle(target, how), rows = order(target, how), was = new Map([...p("rows").children].map((node) => [node.dataset.row, node.getBoundingClientRect().top])), folder = FIND[FIND[target].in].name; press(p("targets"), target);
    p("enforce").setAttribute("aria-pressed", String(how.enforce)); p("block").setAttribute("aria-pressed", String(how.block)); p("block").querySelector("span").textContent = `Block, at the folder ${folder}`;
    p("rows").replaceChildren(...rows.map((one) => h("li", { "data-row": one.id, class: `${one.blocked ? "is-blocked" : ""}${one.enforced ? " is-enforced" : ""}${policy === one.id ? " is-picked" : ""}` },
      h("button", { type: "button", class: "dir-policy", "aria-pressed": String(policy === one.id), onclick: () => { policy = one.id; draw(); } }, h("b", {}, one.name), h("span", {}, one.enforced ? "Enforced, so read last" : one.blocked ? (got.password.from === one.id ? "Kept out, but for passwords" : "Kept out") : LEVELS[one.level])),
      SETTINGS.map(([id, name]) => { const said = one.sets[id], won = got[id].from === one.id; return h("span", { class: `dir-says${said === undefined ? " is-quiet" : won ? " is-won" : " is-lost"}`, "data-setting": id }, said !== undefined && [h("span", { class: "visually-hidden" }, `${name}: `), won ? said : h("s", {}, said)]); }))));
    p("target").textContent = FIND[target].name; for (const [id, name] of SETTINGS) { const node = p("ends").querySelector(`[data-id="${id}"]`); node.replaceChildren(h("span", { class: "visually-hidden" }, `${name}: `), got[id].value); node.setAttribute("aria-pressed", String(id === setting && !policy)); }
    p("title").textContent = policy ? POLICY[policy].name : `${SETTINGS.find(([id]) => id === setting)[1]} on ${FIND[target].name}: ${got[setting].value.toLowerCase()}`; p("say").textContent = policy ? about(policy) : explain(target, setting, how); lines();
    if (fresh && !calm.matches) for (const node of p("rows").children) { const before = was.get(node.dataset.row), now = node.getBoundingClientRect().top; if (before === undefined) node.animate([{ opacity: 0 }, { opacity: 1 }], 260); else if (Math.abs(before - now) > 1) node.animate([{ transform: `translateY(${before - now}px)` }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }); }
    if (fresh) for (const node of p("lines").children) run(node, 420, 120);
  };
  clicks(p("targets"), (id) => { target = id; setting = FIRST[id]; policy = null; draw(true); }); clicks(p("ends"), (id) => { setting = id; policy = null; draw(); });
  for (const id of ["enforce", "block"]) p(id).onclick = () => { how[id] = !how[id]; policy = null; draw(true); }; watch(p("drawing"), lines);
  return { hash: () => `rules-${target}-${setting}`, open: (words) => { const m = /^(ws-0412|kiosk1|fs01|dc1)(?:-(\w+))?$/.exec(words); if (m) { target = m[1]; setting = SETTINGS.some(([id]) => id === m[2]) ? m[2] : FIRST[target]; policy = null; } }, show: () => draw() };
})();

/* ---------- the copies ---------- */
const copies = (() => {
  const p = part("copies"), STOPS = [0, 15, 60, 300, 900, 1800, 3600, 10800, 12600], LANES = ["dc2", "dc1", "dc3"], LAST = STOPS.length - 1; let id = "leaver", link = "slow", twice = false, asker = "adm.wong", kept = false, time = STORY.leaver.stop, held = null, playing = 0;
  const spot = (t) => { const k = Math.min(LAST - 1, STOPS.findLastIndex((x) => x <= t)); return (k + Math.min(1, (t - STOPS[k]) / (STOPS[k + 1] - STOPS[k]))) / LAST; }, moment = (x) => { const k = Math.min(LAST - 1, Math.floor(x * LAST)); return STOPS[k] + (x * LAST - k) * (STOPS[k + 1] - STOPS[k]); };
  const lines = (fresh) => {
    const box = p("lanes"); if (!held || !box.offsetWidth) return; const bar = (name) => box.querySelector(`[data-bar="${name}"]`), marks = [];
    for (const { id: name } of CONTROLLERS) for (const one of held[name]) { if (!one.from) continue; const a = place(bar(one.from), box), b = place(bar(name), box), x = b.left + spot(one.since) * (b.right - b.left), down = b.y > a.y; marks.push(s("path", { d: line([[x, down ? a.bottom : a.top], [x, down ? b.top : b.bottom]]) }), s("rect", { x: x - 4, y: (down ? a.bottom : a.top) - 4, width: 9, height: 9 })); }
    p("lines").replaceChildren(...marks); if (fresh) for (const one of marks) if (one.tagName === "path") run(one, 260, 200);
    for (const word of box.querySelectorAll(".dir-bar span")) word.hidden = false; for (const word of box.querySelectorAll(".dir-bar span")) word.hidden = word.parentNode.scrollWidth > word.parentNode.clientWidth; // no room, no word
  };
  const tick = () => {
    const x = spot(time); p("lanes").style.setProperty("--at", x); p("time").value = Math.round(x * 800); p("time").setAttribute("aria-valuetext", `${clock(time)} later`); p("clock").textContent = time < 1 ? "At once" : `${clock(time)} later`;
    for (const { id: name } of CONTROLLERS) { const node = p("lanes").querySelector(`[data-state="${name}"]`), now = at(held, name, time), told = id === "both" ? { say: now.value === "old" ? "The old number" : `Number ends ${now.value}` } : signIn(held, name, time); node.textContent = told.say; node.classList.toggle("is-red", Boolean(told.wrong)); }
  };
  const play_ = () => { cancelAnimationFrame(playing); const goal = STORY[id].stop; if (calm.matches) { time = goal; tick(); return; } const from = performance.now(), end = spot(goal), step = (now) => { const part = Math.max(0, Math.min(1, (now - from) / 1500)); /* a frame's time can be a little before the click */ time = part === 1 ? goal : moment(end * part); tick(); if (part < 1) playing = requestAnimationFrame(step); }; playing = requestAnimationFrame(step); };
  const draw = (fresh = false) => {
    const story = STORY[id], timed = Boolean(story.writes); press(p("stories"), id); press(p("links"), link); press(p("askers"), asker); p("twice").setAttribute("aria-pressed", String(twice)); p("kept").setAttribute("aria-pressed", String(kept)); p().dataset.story = id;
    p("timed").hidden = !timed; p("vault").hidden = timed; p("offices").hidden = !timed || id === "password"; p("twice").hidden = id !== "both"; p("asks").hidden = id !== "copy"; p("kept").hidden = id !== "stolen"; cancelAnimationFrame(playing);
    if (timed) {
      held = play(story.writes(twice), link, story.urgent); const told = words(id, link, twice); p("title").textContent = told.title; p("say").textContent = told.say; p("helps").textContent = told.helps;
      for (const name of LANES) { const all = held[name], bar = p("lanes").querySelector(`[data-bar="${name}"]`); bar.replaceChildren(...all.map((one, k) => { const from = spot(one.since), to = k + 1 < all.length ? spot(all[k + 1].since) : 1, wrong = id === "leaver" && one.value === "old"; return to > from && h("i", { class: one.value === "old" ? (wrong && from < to ? "is-red" : "is-old") : one.value === "0199" ? "is-other" : one.value === "0150" ? "is-half" : "is-new", style: { left: `${from * 100}%`, width: `${(to - from) * 100}%` } }, h("span", {}, id === "both" ? (one.value === "old" ? "" : one.value) : one.value === "old" ? (id === "leaver" ? "Still on" : "Old") : id === "leaver" ? "Off" : "New")); }).filter(Boolean)); }
      lines(fresh); if (fresh) play_(); else tick();
    } else {
      const told = id === "copy" ? ask(asker) : stolen(kept), taken = id === "copy" ? (told.given ? secrets() : []) : holds(kept), red = id === "stolen" || told.thief;
      p("title").textContent = told.title; p("say").textContent = told.say; p("helps").textContent = told.helps; p("vault").classList.toggle("is-thief", red);
      p("pair").hidden = id !== "copy"; if (id === "copy") { const [, name, more] = ASKERS.find(([who]) => who === asker); p("asker").replaceChildren(h("b", {}, name), h("span", {}, more)); p("pair").classList.toggle("is-no", !told.given); }
      p("many").textContent = `${taken.length || "None"} of ${secrets().length} passwords ${id === "copy" ? "handed over" : "taken"}`; for (const node of p("safe").children) { const got = taken.includes(node.dataset.of); node.classList.toggle("is-given", got); if (fresh && got) appear(node, [...p("safe").children].indexOf(node) * 28); }
    }
  };
  p("safe").append(...secrets().map((name) => h("li", { "data-of": name }, icon(FIND[name].kind), h("span", {}, FIND[name].name)))); const again = () => { draw(true); remember(); };
  clicks(p("stories"), (next) => { id = next; if (STORY[id].stop) time = 0; draw(true); }); clicks(p("links"), (next) => { link = next; draw(true); }); clicks(p("askers"), (next) => { asker = next; draw(true); });
  p("twice").onclick = () => { twice = !twice; again(); }; p("kept").onclick = () => { kept = !kept; again(); }; p("time").oninput = () => { cancelAnimationFrame(playing); time = moment(p("time").value / 800); tick(); }; watch(p("lanes"), lines);
  return { hash: () => `copies-${id}`, open: (next) => { if (STORY[next]) { id = next; time = STORY[id].stop ?? 0; } }, show: () => draw() };
})();

/* ---------- the neighbours ---------- */
const others = (() => {
  const p = part("others"); let taken = "corp"; const how = { ...START };
  const box = (id) => p("drawing").querySelector(`[data-place="${id}"]`);
  const lines = (fresh) => {
    const all = p("drawing"); if (!all.offsetWidth) return; const got = after(taken, how), spots = Object.fromEntries([...all.querySelectorAll("[data-place], [data-forest]")].map((node) => [node.dataset.place ?? node.dataset.forest, place(node, all)])), marks = [];
    const arrow = (a, b, hot, dashed) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long, k = 8, path = s("path", { d: line([a, b]), class: `${hot ? "is-red" : ""}${dashed ? " is-dashed" : ""}` }), head = s("path", { d: line([[b[0] - ux * k - uy * k, b[1] - uy * k + ux * k], b, [b[0] - ux * k + uy * k, b[1] - uy * k - ux * k]]), class: hot ? "is-red" : "" }); marks.push(path, head); if (fresh && hot) run(path, 380); };
    const { ours, theirs, corp, factory, cloud } = spots, wide = theirs.left > ours.right, side = factory.left > corp.right || corp.left > factory.right;
    const hot = (from, to) => ["all", "some"].includes(got[to].result) && (taken === from || got[from].result === "all");
    if (side) { const left = Math.min(corp.right, factory.right), right = Math.max(corp.left, factory.left), y = corp.top + 38; arrow([left + 3, y], [right - 3, y], hot("factory", "corp")); arrow([right - 3, y + 14], [left + 3, y + 14], hot("corp", "factory")); } else { const x = corp.left + 34; arrow([x, corp.bottom + 3], [x, factory.top - 3], hot("corp", "factory")); arrow([x + 16, factory.top - 3], [x + 16, corp.bottom + 3], hot("factory", "corp")); }
    const x = Math.min(corp.right, cloud.right) - 64; arrow([x, corp.top - 3], [x, cloud.bottom + 3], hot("corp", "cloud")); if (how.back === "on") arrow([x + 16, cloud.bottom + 3], [x + 16, corp.top - 3], hot("cloud", "corp"));
    // People go in the opposite direction from the trust that lets them.
    const across = (from, to, off) => { const a = spots[from], b = spots[to]; return wide ? [[a.left < b.left ? a.right + 3 : a.left - 3, ours.top + 60 + off], [a.left < b.left ? b.left - 3 : b.right + 3, ours.top + 60 + off]] : [[ours.left + 34 + off, a.top < b.top ? a.bottom + 3 : a.top - 3], [ours.left + 34 + off, a.top < b.top ? b.top - 3 : b.bottom + 3]]; };
    if (lets("corp", "partner", how)) arrow(...across("theirs", "ours", 0), hot("partner", "corp")); if (lets("partner", "corp", how)) arrow(...across("ours", "theirs", 16), hot("corp", "partner") || (hot("factory", "partner") && taken === "factory")); p("lines").replaceChildren(...marks);
  };
  const draw = (fresh = false) => {
    const got = after(taken, how); for (const { id } of PLACES) { const { result, say } = got[id], node = box(id); node.className = `dir-place is-${result}`; node.querySelector("button").setAttribute("aria-pressed", String(id === taken)); node.querySelector("[data-result]").textContent = RESULTS[result]; node.querySelector("[data-say]").textContent = say; }
    for (const name of ["trust", "cloud", "back"]) press(p(name), how[name]); p("words").textContent = trustWords(how); lines(fresh);
  };
  for (const { id } of PLACES) box(id).querySelector("button").onclick = () => { taken = id; draw(true); remember(); }; for (const name of ["trust", "cloud", "back"]) clicks(p(name), (next) => { how[name] = next; draw(true); }); watch(p("drawing"), lines);
  return { hash: () => `others-${taken}`, open: (id) => { if (PLACES.some((one) => one.id === id)) taken = id; }, show: () => draw() };
})();

/* ---------- the way up ---------- */
const climb = (() => {
  const p = part("way"); let start = STARTS[0][0]; const fixed = new Set();
  p("bands").append(...BANDS.map(([band, name]) => h("div", { class: `dir-band is-${band}` }, h("h3", {}, name), h("ul", {}, NODES.filter((one) => one.band === band).map((one) => h("li", { "data-node": one.id }, icon(one.kind), h("span", {}, one.name)))))));
  const node = (id) => p("bands").querySelector(`[data-node="${id}"]`);
  /** Where a link leaves one box and enters the next. One that skips a level goes round by the side. */
  const route = (link) => {
    const all = p("drawing"), a = place(node(link.from), all), b = place(node(link.to), all), from = NODE[link.from].band, to = NODE[link.to].band;
    if (Math.abs(a.y - b.y) < 12) { const right = b.x > a.x, ends = [[right ? a.right : a.left, a.y], [right ? b.left : b.right, a.y]]; const near = Math.abs(ends[1][0] - ends[0][0]) < 60; return near ? ends : [[a.x, a.bottom], [a.x, a.bottom + 11], [b.x, b.bottom + 11], [b.x, b.bottom]]; }
    if (from === "office" && to === "top") { const x = 5, y = a.top - 12; return [[a.x, a.top], [a.x, y], [x, y], [x, b.bottom + 12], [b.x, b.bottom + 12], [b.x, b.bottom]]; }
    const rise = b.y < a.y, tilt = Math.max(-1, Math.min(1, (b.x - a.x) / 200)), out = a.x + tilt * (a.right - a.left) * 0.28, into = b.x - tilt * (b.right - b.left) * 0.28; return [[out, rise ? a.top : a.bottom], [into, rise ? b.bottom : b.top]];
  };
  /** The number of a step goes half way, or between the two levels, where no words are. */
  const half = (link, points, path) => {
    const all = p("drawing"), [a, b] = [link.from, link.to].map((id) => place(node(id).closest(".dir-band"), all)), middle = path.getPointAtLength(path.getTotalLength() / 2);
    if (points.length !== 2 || a.top === b.top) return middle; const y = a.top > b.top ? (a.top + b.bottom) / 2 : (a.bottom + b.top) / 2, [[x1, y1], [x2, y2]] = points; return { x: x1 + (x2 - x1) * (y - y1) / (y2 - y1), y };
  };
  const lines = (fresh) => {
    if (!p("drawing").offsetWidth) return; const path = way(start, fixed), came = spread(start, fixed), hot = path ?? [...came.values()].filter(Boolean), pale = open(fixed).filter((one) => !hot.includes(one) && (!one.any || one.from === start) && !hot.some((x) => x.from === one.to && x.to === one.from)), marks = [];
    for (const one of pale) marks.push(s("path", { d: line(route(one)) }));
    hot.forEach((one, k) => { const points = route(one), red = s("path", { d: line(points), class: "is-red" }); marks.push(red); if (fresh) run(red, 300, path ? k * 260 : 0); if (!path) return; const { x, y } = half(one, points, red), badge = s("g", { class: "is-step" }, s("rect", { x: x - 10, y: y - 10, width: 20, height: 20 }), s("text", { x, y: y + 5 }, String(k + 1))); marks.push(badge); if (fresh) appear(badge, k * 260 + 180); }); p("lines").replaceChildren(...marks);
  };
  const draw = (fresh = false) => {
    const path = way(start, fixed), came = spread(start, fixed), told = verdict(start, fixed), hot = path ? [start, ...path.map((one) => one.to)] : [...came.keys()]; press(p("starts"), start);
    for (const { id } of NODES) { const k = hot.indexOf(id), one = node(id); one.classList.toggle("is-red", k >= 0); if (fresh && k > 0 && path && !calm.matches) one.animate([{ backgroundColor: "var(--bg)", boxShadow: "inset 0 0 0 1px var(--line-strong)", color: "var(--text)" }, { backgroundColor: "var(--dir-fill)", color: "#fff" }], { duration: 120, delay: k * 260 - 40, fill: "backwards" }); }
    p("title").textContent = told.title; p("title").classList.toggle("is-shut", !path); p("say").hidden = !told.say; p("say").textContent = told.say ?? "";
    p("steps").replaceChildren(...(path ?? []).map((one) => h("li", {}, h("h4", {}, NODE[one.to].name), h("p", {}, one.say), one.by ? h("button", { type: "button", onclick: () => toggle(one.by) }, FIX[one.by].name) : null)));
    for (const one of p("fixes").querySelectorAll("button")) one.setAttribute("aria-pressed", String(fixed.has(one.dataset.id))); p("undo").hidden = !fixed.size; lines(fresh);
  };
  const toggle = (id) => { if (fixed.has(id)) fixed.delete(id); else fixed.add(id); draw(true); if (!p().contains(document.activeElement) || document.activeElement === document.body) p("title").focus({ preventScroll: true }); };
  clicks(p("starts"), (id) => { start = id; draw(true); }); for (const one of p("fixes").querySelectorAll("button")) one.onclick = () => toggle(one.dataset.id); p("undo").onclick = () => { fixed.clear(); draw(true); }; watch(p("drawing"), lines);
  return { hash: () => `way-${start}`, open: (id) => { if (STARTS.some(([one]) => one === id)) start = id; }, show: () => draw(), fixed: () => [...fixed] };
})();

/* ---------- moving between them ---------- */
const views = { list, rules, copies, others, way: climb }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, words) => { current = id; for (const view of document.querySelectorAll(".dir-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".dir-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words) views[id].open(words); views[id].show(); };
const route = () => { const m = /^#(list|rules|copies|others|way)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("list"); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
document.fonts?.ready.then(() => { if (current) views[current].show(); }); window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("dir-ready");
