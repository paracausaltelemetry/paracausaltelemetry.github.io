// How a web page works (/web-pages/): draws five views of what is in load.js, checks.js, sites.js,
// stranger.js and headers.js. They hold every rule and every word. Blue (red in light mode) is what
// is being looked at or was changed, and red is a stranger or a thief who gets something, and
// nothing else. What is typed here is read by the browser without running it, and is only ever
// written out again as text.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { CHECKS, KINDS as REQUESTS, TRY, changed, missing, request, serve } from "./checks.js?v=wb7";
import { EXAMPLES as SAID, ask as would, explain, words as saidWords } from "./headers.js?v=wb7";
import { FILE, START as FIRST, about, fetchAll, seconds, screen, words as loadWords } from "./load.js?v=wb7";
import { ASK, FROM, START as SET, compare, words as siteWords } from "./sites.js?v=wb7";
import { EXAMPLES, LET, PLACES, ZONES, allowed, letIn, line as written, programs, words as typedWords } from "./stranger.js?v=wb7";

const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button[data-id]")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
const clicks = (group, act) => { for (const one of group.querySelectorAll("button[data-id]")) one.onclick = () => { act(one.dataset.id); remember(); }; };
const switches = (group, on, draw) => { for (const one of group.querySelectorAll("button[data-flip]")) one.onclick = () => { const { flip } = one.dataset; if (on.has(flip)) on.delete(flip); else on.add(flip); draw(); }; };
const light = (group, on) => { for (const one of group.querySelectorAll("button[data-flip]")) one.setAttribute("aria-pressed", String(on.has(one.dataset.flip))); };
const hidden = (text) => h("span", { class: "visually-hidden" }, text);

/* ---------- opening a page ---------- */
const load = (() => {
  const p = part("load"), on = new Set(FIRST), rows = Object.fromEntries([...p("files").querySelectorAll("button")].map((one) => [one.dataset.id, one])), LONG = 5200; let id = "script", all = fetchAll(on), wide = 1500, t = 0, moving = 0, played = false;
  const SEEN = [["words", "Now there is something to read."], ["letters", "The words are in the shop's own letters."], ["photo", "The picture is there."], ["buttons", "Now the buttons work."], ["pay", "Now you can pay."], ["basket", "It knows what is in your basket."]];
  const at = (when) => {
    t = Math.max(0, Math.min(when, all.end)); const now = screen(all, t), last = SEEN.filter(([key]) => now[key]).sort(([a], [b]) => all.marks[a] - all.marks[b]).pop(), came = all.files.find((one) => one.id === "page").first <= t;
    p("fall").style.setProperty("--t", t / wide); p("window").className = `web-window${Object.entries(now).filter(([, yes]) => yes).map(([key]) => ` has-${key}`).join("")}${t >= all.end ? " is-done" : ""}`; p("window").style.setProperty("--t", t / all.end);
    const says = t >= all.end ? "That is all of it." : last ? last[1] : came ? "Files are coming in, and you see nothing yet." : "Nothing has come yet."; p("now").replaceChildren(h("b", {}, seconds(t)), ` ${says}`); p("time").value = String(Math.round(t)); p("time").setAttribute("aria-valuetext", `${seconds(t)}. ${says}`);
    for (const one of all.files) rows[one.id].classList.toggle("is-later", one.asked > t);
  };
  const stop = () => { cancelAnimationFrame(moving); moving = 0; p("play").textContent = t >= all.end ? "Play again" : "Play"; };
  const play = (from = 0) => { stop(); if (calm.matches) { at(all.end); stop(); return; } const began = performance.now() - (from / all.end) * LONG; p("play").textContent = "Pause"; const step = (now) => { at(((now - began) / LONG) * all.end); if (t < all.end) moving = requestAnimationFrame(step); else stop(); }; moving = requestAnimationFrame(step); };
  const file = () => { press(p("files"), id); const one = about(id, all); p("name").textContent = one.title; p("from").textContent = one.from; p("does").textContent = `${one.by} ${one.does}`; for (const key of ["may", "took"]) { p(key).textContent = one[key]; p(key).hidden = !one[key]; } };
  const draw = () => {
    light(p("how"), on); p("how").querySelector("[data-flip=slow]").disabled = !on.has("others"); all = fetchAll(on); wide = [400, 600, 1000, 1500, 2500, 4000].find((one) => one >= all.end) ?? Math.ceil(all.end / 1000) * 1000; p("time").max = String(wide); const line = loadWords(on); for (const key of ["title", "say", "told"]) p(key).textContent = line[key];
    const bit = (kind, from, to, more) => h("i", { class: `is-${kind}`, style: { "--from": from / wide, "--long": (to - from) / wide } }, more);
    for (const [key, row] of Object.entries(rows)) { const one = all.files.find((each) => each.id === key); row.parentNode.hidden = !one; if (!one) continue; const lane = row.querySelector(".web-lane"), run = FILE[key].run; row.classList.toggle("is-kept", Boolean(one.stored));
      lane.replaceChildren(...(one.stored ? [h("em", { style: { "--from": one.asked / wide } }, "kept")] : [one.opens && bit("open", one.opens.lookup[0], one.opens.secure[1]), bit("wait", one.opens ? one.opens.secure[1] : one.asked, one.first), bit("come", one.first, one.done)]).filter(Boolean), ...(one.ran ? [bit("run", one.ran - run, one.ran)] : [])); }
    const steps = wide / (wide === 600 || wide === 1500 ? 3 : wide === 2500 ? 5 : 4); p("ticks").replaceChildren(...Array.from({ length: Math.round(wide / steps) + 1 }, (_, k) => h("span", { style: { "--at": (k * steps) / wide } }, `${(k * steps) / 1000}${k ? "" : " s"}`)));
    if (!all.files.some((one) => one.id === id)) id = "script"; file();
  };
  clicks(p("files"), (next) => { id = next; file(); }); switches(p("how"), on, () => { draw(); play(); }); p("time").oninput = () => { stop(); at(Number(p("time").value)); stop(); }; p("play").onclick = () => { if (moving) stop(); else play(t >= all.end ? 0 : t); };
  return { hash: () => `load-${id}`, open: (next) => { if (FILE[next]) id = next; }, show: () => { draw(); if (played) at(t); else { played = true; play(); } }, leave: stop };
})();

/* ---------- who checks ---------- */
const checks = (() => {
  const p = part("checks"), on = new Set(), rows = {}; let id = "price", more = {};
  const answer = () => {
    light(p("checks"), on); const sent = request(id, more), got = serve(sent, on), other = new Set(changed(sent)), need = missing(sent, on); for (const [name, row] of Object.entries(rows)) { row.classList.toggle("is-changed", other.has(name)); const was = row.querySelector("small"); if (was) was.hidden = !other.has(name); }
    p("receipt").className = `web-receipt${got.wrong ? " is-bad" : ""}${got.answer === "Refused" ? " is-no" : ""}`; p("answer").textContent = got.answer; p("lines").replaceChildren(...got.lines.map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, String(value))))); p("title").textContent = got.title; p("say").textContent = got.say;
    p("missing").hidden = !need; p("missing").replaceChildren(...(need ? ["What would have stopped it: a shop that ", h("b", {}, need.name.replace(/^./, (a) => a.toLowerCase())), "."] : [])); for (const one of p("checks").querySelectorAll("button")) one.classList.toggle("is-missing", one.dataset.flip === need?.id);
  };
  const draw = () => {
    press(p("tries"), id); p("page").textContent = TRY[id].page; const { kind, fields } = request(id, more), all = REQUESTS[kind]; for (const key of Object.keys(rows)) delete rows[key];
    const box = (name, label) => h("input", { type: "text", value: fields[name], "aria-label": label, maxlength: 12, autocomplete: "off", spellcheck: "false", size: kind === "order" ? 5 : undefined, oninput: (event) => { more = { ...more, [name]: event.target.value }; answer(); } });
    const top = h("p", {}, kind === "order" ? [h("code", {}, "GET /orders/"), box("order", "The number in the address")] : h("code", {}, all.line(fields))); if (kind === "remove") rows.line = top; if (kind === "order") { rows.order = top; top.append(h("small", {}, `was ${all.fields[0][1]}`)); }
    p("sent").replaceChildren(top, h("p", {}, h("code", {}, "Cookie: session="), h("span", {}, "you")), ...(kind === "buy" ? all.fields.map(([name, was, fixed]) => (rows[name] = h("p", {}, h("code", {}, `${name}=`), fixed ? h("span", {}, was) : box(name, `What is sent as ${name}`), h("small", {}, `was ${was}`)))) : [])); answer();
  };
  clicks(p("tries"), (next) => { id = next; more = {}; draw(); }); switches(p("checks"), on, answer);
  return { hash: () => `checks-${id}`, open: (next) => { if (TRY[next]) { id = next; more = {}; } }, show: draw };
})();

/* ---------- from another site ---------- */
const sites = (() => {
  const p = part("sites"), set = { ...SET }, guards = new Set(), tracks = Object.fromEntries([...p("trip").querySelectorAll("[data-track]")].map((one) => [one.dataset.track, one])); let from = "stranger", what = "form";
  const draw = () => {
    press(p("froms"), from); press(p("asks"), what); press(p("browsers"), set.browser); press(p("cookies"), set.cookie); press(p("readers"), set.readers); light(p("guards"), guards);
    const line = siteWords(from, what, set, guards), { got } = line, ask = ASK[what], mark = (id, state, says) => { tracks[id].className = `web-track is-${id} is-${state}${id === "read" && !got.read ? " is-plain" : ""}`; tracks[id].querySelector("[data-says]").textContent = says; };
    p("trip").classList.toggle("is-bad", line.bad); p("from").textContent = FROM[from].name; p("address").replaceChildren(...compare(from).map((one) => h("span", { class: one.same ? "" : "is-other" }, one.text))); p("line").textContent = ask.line;
    mark("sent", got.sent ? "past" : "stop", got.sent ? "sent" : "not sent"); mark("cookie", !got.sent ? "none" : got.cookie ? "past" : "stop", !got.sent ? "stays" : got.cookie ? "goes along" : "left behind"); mark("read", !got.sent ? "none" : got.read ? "past" : "stop", !got.sent ? "none" : got.read ? "handed over" : got.seen ? "shown to you only" : "kept back");
    p("done").textContent = !got.sent ? "It never hears of it." : got.refused ? "It refuses." : !got.cookie ? "It does not know you." : ask.change ? "It knows you, and does it." : "It knows you, and gives what is yours.";
    p("gets").textContent = ask.script ? (got.read ? (ask.change ? "It gets the answer." : got.cookie ? "It gets your orders." : "It gets what anybody may see.") : "It gets an error.") : ask.top ? "You have left it." : what === "frame" ? (got.seen ? "It shows the shop in a frame." : "It shows an empty frame.") : got.cookie ? "It shows your photo." : "It shows no photo.";
    p("title").textContent = line.title; p("say").textContent = line.say; p("steps").replaceChildren(...[["sent", "Is it sent?", got.sent], ["cookie", "Does your cookie go along?", got.cookie], ["done", ask.change ? "Does the shop do it?" : "Does the shop know you?", got.done], ["read", "May the page read the answer?", got.read]].filter(([key]) => got.why[key]).map(([key, name, yes]) => h("div", {}, h("dt", {}, name, h("b", {}, yes ? "Yes" : "No")), h("dd", {}, got.why[key]))));
  };
  clicks(p("froms"), (next) => { from = next; draw(); }); clicks(p("asks"), (next) => { what = next; draw(); }); for (const [group, key] of [["browsers", "browser"], ["cookies", "cookie"], ["readers", "readers"]]) clicks(p(group), (next) => { set[key] = next; draw(); }); switches(p("guards"), guards, draw);
  return { hash: () => `sites-${from}-${what}`, open: (next) => { const [a, b] = next.split("-"); if (FROM[a]) from = a; if (ASK[b]) what = b; }, show: draw };
})();

/* ---------- a stranger's script ---------- */
/** The browser's own reader: a page made this way fetches nothing and runs nothing. */
const tree = (node, deep = 0) => [...node.childNodes].filter((one) => one.nodeType === 1 || (one.nodeType === 3 && one.data)).slice(0, 60).map((one) => (one.nodeType === 3 ? { text: one.data } : { tag: one.localName, attrs: Object.fromEntries([...one.attributes].map((each) => [each.name, each.value])), kids: deep < 20 ? tree(one.localName === "template" ? one.content : one, deep + 1) : [] }));
const parse = (text) => tree(new DOMParser().parseFromString(`<!doctype html><body>${text}`, "text/html").body);
const stranger = (() => {
  const p = part("stranger"), on = new Set(); let place = "text", way = "raw", text = EXAMPLES.text[2][2], mine = "script", how = "page";
  const branch = (one, deep = 0) => {
    if (one.text !== undefined) return h("li", { class: "is-text" }, one.text.trim() ? `“${one.text.trim()}”` : hidden("a space")); const own = programs([{ ...one, kids: [] }]), runs = own.some((each) => allowed(each, on.has("policy")));
    return h("li", { class: own.length ? (runs ? "is-run" : "is-held") : "" }, h("p", {}, h("b", {}, one.tag), Object.entries(one.attrs).filter(([name]) => name !== "class").map(([name, value]) => h("span", {}, value ? `${name}: ${value}` : name)), own.length > 0 && h("em", {}, runs ? (own.some((each) => each.when === "at once") ? "runs" : `runs ${own[0].when}`) : "held back")), one.kids.length > 0 && (deep < 5 ? h("ul", {}, one.tag === "script" ? one.kids.map((each) => h("li", { class: "is-code" }, h("code", {}, each.text))) : one.kids.map((each) => branch(each, deep + 1))) : h("ul", {}, h("li", { class: "is-text" }, "and more inside"))));
  };
  // Only these are drawn, and as plain boxes: nothing that was typed becomes a part of this page.
  const SHOWN = { b: "strong", strong: "strong", i: "em", em: "em", code: "code", ul: "ul", ol: "ol", li: "li", p: "p", br: "br" }, GONE = new Set(["script", "style", "template", "noscript", "title", "head"]);
  const seen = (kids) => kids.flatMap((one) => { if (one.text !== undefined) return [one.text]; if (GONE.has(one.tag)) return []; const inside = () => seen(one.kids); if (SHOWN[one.tag]) return [h(one.tag === "li" ? "span" : ["ul", "ol"].includes(one.tag) ? "div" : SHOWN[one.tag], {}, one.tag === "br" ? [] : inside())]; if (one.tag === "a") return [h("span", { class: "is-link" }, inside())]; if (one.tag === "img") return [h("span", { class: "is-broken" }, one.attrs.alt || "no picture")]; if (one.tag === "input") return [h("span", { class: "is-box" }, one.attrs.type === "password" ? "" : one.attrs.value || "")]; if (one.tag === "button") return [h("span", { class: "is-button" }, inside())]; return inside(); });
  const draw = () => {
    press(p("places"), place); press(p("ways"), way); light(p("locks"), on); p("typed-examples").replaceChildren(...EXAMPLES[place].map(([id, name, example]) => h("button", { type: "button", "data-id": id, "aria-pressed": String(example === text), onclick: () => { text = example; mine = id; p("typed").value = text; draw(); p("typed-examples").querySelector(`[data-id="${id}"]`).focus(); remember(); } }, name))); if (p("typed").value !== text) p("typed").value = text;
    const [before, middle, after] = written(text, place, way, parse), kids = parse(before + middle + after), line = typedWords(text, place, way, kids, on), { got } = line; p("line").replaceChildren(h("code", {}, before, h("mark", {}, middle), after)); p("tree").replaceChildren(...kids.map((one) => branch(one)));
    const now = got.runs.some((one) => one.when === "at once"); p("seen").className = `web-seen${line.bad ? " is-bad" : ""}`; p("seen").replaceChildren(h("div", {}, h("small", {}, place === "text" ? "A visitor says:" : "You looked for:"), h("div", { class: "web-words" }, seen(kids))), ...(now ? [h("p", { class: "web-ran" }, "hello() has run")] : []));
    p("title").textContent = line.title; p("say").textContent = line.say; for (const row of p("reach").querySelectorAll("li")) { const yes = got.reach[row.dataset.reach]; row.className = yes ? "is-bad" : ""; row.querySelector("span + small, small")?.remove(); row.append(h("small", {}, yes ? "Yes" : line.bad && row.dataset.reach === "cookie" ? "No: HttpOnly" : "No")); }
  };
  const other = () => { press(p("lets"), how); const got = letIn(how); p("let-title").textContent = got.title; p("let-say").textContent = got.say; p("paying").className = `web-paying is-${how}`; for (const zone of p("paying").querySelectorAll("[data-zone]")) { const yes = got.reach.includes(zone.dataset.zone); zone.className = yes ? "is-bad" : ""; zone.replaceChildren(ZONES.find(([id]) => id === zone.dataset.zone)[1], ...(yes ? [hidden(": the thief has it")] : [])); } p("guest").hidden = how === "gone"; p("guest-says").textContent = { page: "the thief's, and part of this page", hash: "another file than the page names, so it does not run", frame: "the thief's, in a page of its own", gone: "" }[how]; };
  clicks(p("places"), (next) => { place = next; [mine, , text] = EXAMPLES[next][next === "text" ? 2 : 1]; draw(); }); clicks(p("ways"), (next) => { way = next; draw(); }); switches(p("locks"), on, draw); clicks(p("lets"), (next) => { how = next; other(); }); p("typed").oninput = () => { text = p("typed").value; draw(); };
  return { hash: () => `stranger-${place}-${mine}`, open: (next) => { const [a, b] = next.split("-"), got = EXAMPLES[a]?.find(([id]) => id === b) ?? EXAMPLES[a]?.[0]; if (!got) return; place = a; [mine, , text] = got; }, show: () => { draw(); other(); } };
})();

/* ---------- what the site says ---------- */
const says = (() => {
  const p = part("says"); let id = "careful", got = null, self;
  const test = () => { const back = would(got, p("kind").value, p("to").value); p("yes").textContent = back.wrong ? "" : back.yes ? "Yes." : "No."; p("because").textContent = back.wrong ?? back.say; };
  const read = () => {
    got = explain(p("pasted").value, self); p("would").hidden = !got.policies; for (const one of p("examples").querySelectorAll("button")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); if (got.empty || got.wrong) { p("title").textContent = got.empty ? "Nothing to read yet" : "This cannot be read"; p("say").textContent = got.empty ? "Paste the lines that a site sends. Your browser's own tools show them, and the table below says where." : got.wrong; p("rows").replaceChildren(); return; }
    const line = saidWords(got); p("title").textContent = line.title; p("say").textContent = line.say; p("rows").replaceChildren(...got.rows.map((row) => h("li", { class: `is-${row.tone}` }, h("i", {}), h("h4", {}, row.ask, h("b", {}, row.short)), h("p", {}, row.say), row.from && h("small", {}, row.from)))); test();
  };
  const take = async (next) => {
    id = next; if (next !== "this") { self = undefined; p("pasted").value = SAID.find((one) => one.id === next).text; read(); return; }
    self = `${location.origin}/`; try { const back = await fetch(location.pathname, { method: "HEAD", cache: "no-store" }); if (id !== "this") return; p("pasted").value = [...back.headers].map(([name, value]) => `${name}: ${value}`).join("\n"); } catch { p("pasted").value = ""; } read();
  };
  clicks(p("examples"), take); p("pasted").oninput = () => { id = ""; self = undefined; read(); }; p("kind").onchange = test; p("to").oninput = test;
  return { hash: () => (SAID.some((one) => one.id === id) ? `says-${id}` : "says"), open: (next) => { if (SAID.some((one) => one.id === next)) { id = next; got = null; } }, show: () => { if (!got) take(id); } };
})();

/* ---------- moving between them ---------- */
const views = { load, checks, sites, stranger, says }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, more) => { if (current && current !== id) views[current].leave?.(); current = id; for (const view of document.querySelectorAll(".web-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".web-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (more) views[id].open(more); views[id].show(); };
const route = () => { const m = /^#(load|checks|sites|stranger|let|says)(?:-(.*))?$/.exec(location.hash); if (!m) { if (!current) show("load"); return; } const inside = m[1] === "let"; show(inside ? "stranger" : m[1], inside ? "" : m[2]); if (inside) document.getElementById("let").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("web-ready");
