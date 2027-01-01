// DNS (/dns/): draws five views of what is in lookup.js, seen.js, faked.js, mail.js and
// hidden.js, which hold every rule and every word. Blue (red in light mode) is the step being
// looked at, hatching is sealed, solid can be read, and red is a lie or a thief and nothing else.
import { initCommandPalette } from "../js/command-palette.js?v=search23";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { LIE, PORTS, chain, chainWords, evenChance, makeChain, play, verdict } from "./faked.js?v=dn3";
import { LOAD, SIGNS, hourOf, measure, readable, words as hiddenWords } from "./hidden.js?v=dn3";
import { NAME, ZONE, follow, lasts, say, words } from "./lookup.js?v=dn3";
import { ENDS, LETTER, LETTERS, SHOP, advice, explain, judge, records } from "./mail.js?v=dn3";
import { PLACE, WAY, because, glimpse, learns, messages, told } from "./seen.js?v=dn3";

const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button[data-id]")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
const clicks = (group, act) => { for (const one of group.querySelectorAll("button[data-id]")) one.onclick = () => { act(one.dataset.id); remember(); }; };
const isOn = (node, on) => node.setAttribute("aria-pressed", String(on));
/** Where a box is inside a drawing, whatever is still moving. */
const place = (node, box) => { let left = 0, top = 0; for (let one = node; one && one !== box; one = one.offsetParent) { left += one.offsetLeft; top += one.offsetTop; } const right = left + node.offsetWidth, bottom = top + node.offsetHeight; return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 }; };
const line = (points) => points.map(([x, y], k) => `${k ? "L" : "M"}${Math.round(x) + 0.5} ${Math.round(y) + 0.5}`).join("");
const run = (path, long) => { const all = path.getTotalLength(); if (!calm.matches && all) path.animate([{ strokeDasharray: `0 ${all + 9}` }, { strokeDasharray: `${all} ${all + 9}` }], { duration: long, fill: "backwards" }); };
const watch = (node, draw) => new ResizeObserver(() => draw()).observe(node);
const figure = (many) => many.toLocaleString("en-GB");
/** A long name may break after a dot, and nowhere else. */
const dotted = (name) => name.split(".").flatMap((one, k) => (k ? [".", document.createElement("wbr"), one] : [one]));

/* ---------- follow a name ---------- */
const lookup = (() => {
  const p = part("lookup"), map = p("map"), box = Object.fromEntries([...map.querySelectorAll("[data-box]")].map((node) => [node.dataset.box, node])); let id = "site", before = "nobody", ago = 30, got = null, at = 0, timer = 0;
  const heading = (step) => (step.kind === "ask" ? "You ask the resolver" : step.to === "you" ? "The resolver tells you" : `It asks ${step.to === "root" ? "the root" : ZONE[step.to].name}`);
  const more = (step) => (step.kind === "ask" ? "Every computer is told which resolver to ask, most often by the router. Your internet provider or your company runs it, unless you pick another." : step.to === "you" ? `${got.found ? "Your browser can now go to that address." : "Your browser shows an error."} The resolver keeps what it learned, for whoever asks next.` : `${ZONE[step.to].more} The question is ${step.sent} bytes long, and the answer ${step.back}.`);
  const tells = (one) => (one.type === "NS" ? ["ask ", ...dotted(one.said)] : one.type === "CNAME" ? ["is ", ...dotted(one.said)] : [one.said]);
  const row = (one) => h("li", { class: `${one.left ? "" : "is-out"}${one.fresh ? " is-fresh" : ""}` }, h("b", {}, dotted(one.name)), h("span", {}, tells(one)), h("i", { style: { "--left": one.left / one.ttl } }), h("small", {}, one.left ? `${lasts(one.left)} left` : "run out"));
  /** What is remembered at the step that is being looked at: what was there, and what has come in since. */
  const shelf = (start, learned) => { const all = new Map(start.map((one) => [`${one.name}/${one.type}`, one])); for (const one of learned) all.set(`${one.name}/${one.type}`, { ...one, left: one.ttl }); return all.size ? [...all.values()].map(row) : [h("li", { class: "is-none" }, "Nothing yet")]; };
  const lines = (fresh) => {
    const svg = p("lines"); if (!map.offsetWidth) return; const you = place(box.you, map), it = place(box.resolver, map), wide = it.left > you.right, marks = [], visits = {};
    got.steps.forEach((step, k) => { if (step.from === "resolver" && step.to !== "you") (visits[step.to] ??= []).push(k); });
    got.steps.forEach((step, k) => {
      const state = k === at ? "is-here" : k < at ? "is-done" : "is-later"; let points, badge;
      if (step.kind === "ask" || step.to === "you") { const back = step.to === "you"; if (wide) { const y = you.top + (back ? 74 : 32); points = [[you.right, y], [it.left, y]]; badge = [(you.right + it.left) / 2, y]; } else { const x = you.left + (back ? 74 : 32); points = [[x, you.bottom], [x, it.top]]; badge = [x, (you.bottom + it.top) / 2]; } if (back) points.reverse(); }
      else { const to = place(box[step.to], map), all = visits[step.to], y = to.y + (all.indexOf(k) - (all.length - 1) / 2) * 28; if (wide) { points = [[it.right, y], [to.left, y]]; badge = [(it.right + to.left) / 2, y]; } else { const x = it.left + 13; points = [[x, it.bottom], [x, y], [to.left, y]]; badge = [(x + to.left) / 2 + 2, y]; } }
      const path = s("path", { d: line(points), class: state }), mark = s("g", { class: state }, s("rect", { x: badge[0] - 11, y: badge[1] - 11, width: 22, height: 22 }), s("text", { x: badge[0], y: badge[1] + 5 }, String(k + 1))); marks.push([k === at ? 2 : k < at ? 1 : 0, path, mark]); if (fresh && k === at) queueMicrotask(() => run(path, 280));
    });
    marks.sort((a, b) => a[0] - b[0]); svg.replaceChildren(...marks.map((one) => one[1]), ...marks.map((one) => one[2]));
  };
  const draw = (fresh = false) => {
    const { steps } = got, here = steps[at], line2 = words(id, before, ago); press(p("names"), id); press(p("before"), before); press(p("ago"), String(ago)); p("ago").closest(".dns-pick").classList.toggle("is-idle", before === "nobody"); for (const one of p("ago").querySelectorAll("button")) one.disabled = before === "nobody";
    p("title").textContent = line2.title; p("say").textContent = line2.say; const learned = steps.slice(0, at + 1).map((one, k) => one.learns && { ...one.learns, fresh: k === at }).filter(Boolean), end = here?.to === "you" ? [{ name: NAME[id].name, type: "A", said: got.address ?? "no such name", ttl: got.left, fresh: true }] : [];
    p("yours").replaceChildren(...shelf(got.yours, end)); p("shared").replaceChildren(...shelf(got.shared, learned));
    for (const [name, node] of Object.entries(box)) { node.classList.toggle("is-here", Boolean(here) && (here.to === name || here.from === name)); node.classList.toggle("is-quiet", node.classList.contains("is-server") && !steps.some((one) => one.to === name)); }
    [...p("steps").children].forEach((li, k) => li.firstChild.setAttribute("aria-pressed", String(k === at))); p("more").hidden = !here; if (here) p("more").textContent = more(here); lines(fresh);
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  const start = (fresh = true) => {
    stop(); got = follow(id, before, ago); const { steps } = got, last = steps.length - 1;
    p("steps").replaceChildren(...steps.map((step, k) => { const { asks, says } = say(step); return h("li", {}, h("button", { type: "button", "aria-pressed": "false", onclick: () => { stop(); at = k; draw(true); } }, h("b", {}, heading(step)), asks && h("span", { class: "is-ask" }, asks), says && h("span", {}, says))); }));
    at = fresh && !calm.matches && last > 0 ? 0 : last; draw(fresh); if (at < last) timer = setInterval(() => { at += 1; draw(true); if (at >= last) stop(); }, 700);
  };
  clicks(p("names"), (next) => { id = next; start(); }); clicks(p("before"), (next) => { before = next; start(); }); clicks(p("ago"), (next) => { ago = Number(next); start(); }); watch(map, () => got && lines());
  return { hash: () => `lookup-${id}`, open: (next) => { if (NAME[next]) { id = next; got = null; } }, show: () => { if (got) draw(); else start(false); }, hide: () => { if (timer) { stop(); at = got.steps.length - 1; } } };
})();

/* ---------- who can read it ---------- */
const seen = (() => {
  const p = part("seen"), SHORT = { ask: "Question", round: "Asked on", visit: "Visit" }; let way = "open"; const how = { hello: false, shared: false };
  const cell = (message, k, name, column) => {
    const at = [message.from, ...message.stops].indexOf(name), from = WAY[way].places.indexOf(message.from), to = WAY[way].places.indexOf(message.stops.at(-1)); if (column < from || column > to) return null;
    const look = at > 0 ? glimpse(message, name, how) : null, kind = at === 0 || look?.reads ? "open" : look ? "sealed" : "past", words2 = at === 0 || look?.reads ? message.text : look?.address ?? (look ? "Sealed" : "");
    return h("div", { class: `dns-cell is-${kind}${column === from ? " is-first" : ""}${column === to ? " is-last" : ""}`, "data-message": message.id, "data-at": name, style: { "--m": k, "--p": column } }, words2 && h("span", {}, words2.includes(".") ? dotted(words2) : words2));
  };
  const draw = () => {
    const { places } = WAY[way], all = learns(way, how), line2 = told(way, how), sent = messages(way, how); press(p("ways"), way); isOn(p("hello"), how.hello); isOn(p("shared"), how.shared); p("title").textContent = line2.title; p("say").textContent = line2.say;
    const fact = (name, on) => h("li", { class: on ? "is-known" : "" }, name, h("span", { class: "visually-hidden" }, on ? ": known" : ": not known"));
    p("pass").style.setProperty("--n", places.length); p("pass").className = `dns-pass is-${places.length}`; p("pass").replaceChildren(
      ...sent.map((one, k) => h("p", { class: "dns-said", style: { "--m": k, "--p": places.indexOf(one.from) } }, h("span", {}, one.name.replace("The resolver", way === "vpn" ? "The VPN company" : "The resolver")), h("em", { "aria-hidden": "true" }, SHORT[one.id]))),
      ...places.map((name, k) => h("div", { class: `dns-place`, "data-place": name, style: { "--p": k } }, h("h4", {}, PLACE[name].name), h("p", {}, dotted(PLACE[name].what)))),
      ...sent.flatMap((one, k) => places.map((name, column) => cell(one, k, name, column))).filter(Boolean),
      ...places.map((name, k) => h("div", { class: "dns-facts", "data-knows": name, style: { "--p": k } }, h("ul", {}, fact("You", all[name].who), fact("The name", all[name].name)), h("p", {}, because(way, name, how)))));
  };
  clicks(p("ways"), (next) => { way = next; draw(); }); for (const name of ["hello", "shared"]) p(name).onclick = () => { how[name] = !how[name]; draw(); };
  return { hash: () => `seen-${way}`, open: (next) => { if (WAY[next]) way = next; }, show: draw };
})();

/* ---------- how it is faked ---------- */
const faked = (() => {
  const p = part("faked"), on = new Set(); let lie = "network", change = "nothing", keys = null, turn = 0; const spots = [...p("line").querySelectorAll("[data-spot]")], guards = [...p("line").querySelectorAll("[data-guard]")];
  p("odds").replaceChildren(...[["If only the number has to fit", evenChance({ ports: 1 })], ["If the port has to fit as well", evenChance({ ports: PORTS })]].map(([name, seconds]) => h("li", {}, name, h("b", {}, seconds < 60 ? `${Math.ceil(seconds)} seconds` : `${Math.ceil(seconds / 86400)} days`))));
  const draw = () => {
    const got = play(lie, on), one = LIE[lie], end = verdict(lie, on);
    for (const node of spots) { const name = node.dataset.spot; node.classList.toggle("is-told", got.told.includes(name)); node.classList.toggle("is-stop", got.stop?.at === name); node.classList.toggle("is-lie", name === lie); if (node.matches("button")) isOn(node, name === lie); }
    for (const node of guards) { isOn(node, on.has(node.dataset.guard)); node.classList.toggle("is-it", got.stop?.id === node.dataset.guard); }
    p("title").textContent = one.title; p("who").textContent = one.who; p("say").textContent = one.say; p("real").textContent = one.real; p("ends").textContent = end.title; p("why").textContent = end.say ?? ""; p("why").hidden = !end.say; p("end").classList.toggle("is-in", got.works); p("guess").hidden = lie !== "memory";
  };
  const mark = (good, yes, no) => h("span", { class: `dns-mark${good ? "" : " is-bad"}` }, good ? yes : no);
  const sign = async () => {
    const mine = ++turn; press(p("changes"), change); try { keys ??= await makeChain(); const got = await chain(keys, change); if (mine !== turn) return;
      const names = ["The root", ".example", "shop.example"], levelFake = [false, got.pointerFake, got.sayFake];
      p("chain").replaceChildren(...got.links.map((one, k) => h("li", {}, h("h4", {}, names[k]), h("p", { class: `dns-key-line${k === 2 && got.keyFake ? " is-fake" : ""}` }, h("span", {}, "Its key"), h("b", {}, String(one.key)), k ? mark(one.keyGood, "the one named above", "not the one named above") : mark(true, "comes with the resolver")), h("p", { class: `dns-says-line${levelFake[k] ? " is-fake" : ""}` }, h("span", {}, "It says"), h("b", {}, one.says), mark(one.signGood, "signed with that key", "the signature does not fit")))));
      const [caught, how] = chainWords(change); p("caught").textContent = caught; p("how").textContent = how; p("chain").classList.toggle("is-lie", got.good && got.tampered);
    } catch { p("caught").textContent = "Your browser cannot make these keys"; p("how").textContent = "It needs a newer browser, or a page that was opened over HTTPS."; }
  };
  for (const node of spots) if (node.matches("button")) node.onclick = () => { lie = node.dataset.spot; draw(); remember(); }; for (const node of guards) node.onclick = () => { const { guard } = node.dataset; if (on.has(guard)) on.delete(guard); else on.add(guard); draw(); };
  clicks(p("changes"), (next) => { change = next; sign(); });
  return { hash: () => `faked-${lie}`, open: (next) => { if (LIE[next]) lie = next; }, show: () => { draw(); sign(); } };
})();

/* ---------- mail ---------- */
const mail = (() => {
  const p = part("mail"), on = { spf: true, dkim: true, news: false, policy: "none" }; let id = "fake";
  const draw = () => {
    for (const name of ["spf", "dkim", "news"]) isOn(p(name), on[name]); press(p("policy"), on.policy); press(p("letters"), id); p("advice").textContent = advice(on);
    for (const one of LETTERS) { const got = judge(one.id, on), node = p("letters").querySelector(`[data-id="${one.id}"]`), end = node.querySelector("[data-end]"); end.textContent = ENDS[got.ends]; node.className = `is-${got.ends} ${one.real ? "is-real" : "is-false"}`; }
    const letter = LETTER[id], got = judge(id, on), line2 = explain(id, on); p("title").textContent = letter.name; p("envelope").className = `dns-envelope${!letter.real ? " is-false" : ""}`; p("envelope").replaceChildren(h("p", {}, h("span", {}, "From"), h("b", {}, dotted(`orders@${letter.shown}`))), h("p", {}, h("span", {}, "Sent by"), h("b", {}, letter.from)));
    p("checks").replaceChildren(...line2.checks.map(([name, good, text]) => h("li", { class: good ? "is-good" : "" }, h("h4", {}, name, h("span", {}, good ? "Fits" : "Does not fit")), h("p", {}, text)))); p("why").replaceChildren(h("b", {}, `${ENDS[got.ends]}. `), line2.why);
    const all = records(on), list = []; if (on.spf) list.push([SHOP, all[SHOP]]); if (on.dkim) list.push([`s1._domainkey.${SHOP}`, "v=DKIM1; p=(the shop's public key)"]); if (on.news) list.push([`news._domainkey.${SHOP}`, "v=DKIM1; p=(the newsletter company's public key)"]); if (all[`_dmarc.${SHOP}`]) list.push([`_dmarc.${SHOP}`, all[`_dmarc.${SHOP}`]]);
    p("records").replaceChildren(...(list.length ? list.map(([name, text]) => h("li", {}, h("code", {}, dotted(name)), h("code", {}, text))) : [h("li", { class: "is-none" }, "Nothing about mail.")]));
  };
  for (const name of ["spf", "dkim", "news"]) p(name).onclick = () => { on[name] = !on[name]; if (name === "news" && on.news) on.dkim = true; if (name === "dkim" && !on.dkim) on.news = false; draw(); };
  clicks(p("policy"), (next) => { on.policy = next; draw(); }); clicks(p("letters"), (next) => { id = next; draw(); });
  return { hash: () => `mail-${id}`, open: (next) => { if (LETTER[next]) id = next; }, show: draw };
})();

/* ---------- hidden messages ---------- */
const hidden = (() => {
  const p = part("hidden"); let load = "staff", pace = "steady", row = "thief";
  const draw = () => {
    const rows = hourOf(load, pace), all = rows.map((one) => ({ ...one, ...measure(one) })), most = Math.max(...all.map((one) => one.asks)), line2 = hiddenWords(load, pace), here = all.find((one) => one.id === row); press(p("loads"), load); press(p("paces"), pace); p("title").textContent = line2.title; p("say").textContent = line2.say;
    p("hour").replaceChildren(...all.map((one) => h("li", {}, h("button", { type: "button", "data-id": one.id, "aria-pressed": String(one.id === row), class: one.thief ? "is-thief" : "", onclick: () => { row = one.id; draw(); p("hour").querySelector(`[data-id="${row}"]`).focus({ preventScroll: true }); } },
      h("span", { class: "dns-who-row" }, h("b", {}, dotted(one.at)), h("small", {}, one.what)), ...SIGNS.map((sign) => h("i", { class: one.signs[sign.id] ? "is-on" : "" }, h("span", {}, one.signs[sign.id] ? sign.name : `Not: ${sign.name}`))),
      h("span", { class: "dns-bar", style: { "--all": one.asks / most, "--new": one.different / one.asks } }, h("em", {})), h("small", { class: "dns-many" }, `${figure(one.asks)} ${one.asks === 1 ? "question" : "questions"}, ${figure(one.different)} ${one.different === 1 ? "name" : "names"}`)))));
    p("row").textContent = here.at; p("about").textContent = here.thief ? `Only one computer here asks for it. This is ${here.asks === 1 ? "the name" : "the first name"}, and what is packed inside:` : { corp: "Its own servers, again and again. All 400 computers ask for them.", news: "A few names, asked for as somebody reads.", cdn: "Many odd names, but the same ones come back, and nearly every computer asks.", virus: "It asks about each file by a number worked out from it, so no name comes twice. It breaks three of the four rules, and all 400 computers do it." }[row];
    if (here.thief) { const open = readable(here.list[0]); p("names").replaceChildren(h("p", { class: "dns-packed" }, open.cut.map((one) => h("code", {}, one)), h("code", { class: "is-plain" }, `${open.number}.${here.at}`)), h("p", { class: "dns-opened" }, open.text)); }
    else { const names = [...new Set(here.list)].slice(0, 5); p("names").replaceChildren(h("ul", {}, names.map((one) => h("li", {}, h("code", {}, dotted(one)))))); }
  };
  clicks(p("loads"), (next) => { load = next; row = "thief"; draw(); }); clicks(p("paces"), (next) => { pace = next; row = "thief"; draw(); });
  return { hash: () => `hidden-${load}`, open: (next) => { if (LOAD[next]) load = next; }, show: draw };
})();

/* ---------- moving between them ---------- */
const views = { lookup, seen, faked, mail, hidden }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, words2) => { if (current && current !== id) views[current].hide?.(); current = id; for (const view of document.querySelectorAll(".dns-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".dns-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words2) views[id].open(words2); views[id].show(); };
const route = () => { const m = /^#(lookup|seen|faked|mail|hidden)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("lookup"); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
document.fonts?.ready.then(() => { if (current) views[current].show(); }); window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("dns-ready");
