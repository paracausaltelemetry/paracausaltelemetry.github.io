// Internet weather (/internet-weather/): the page around the map. The rules
// and the words are in model.js, the drawing in map.js. Names and descriptions
// come from outside, so they only ever go on the page as text.
import { initCommandPalette } from "../js/command-palette.js?v=search24";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { TYPES, VIEWS, age, because, big, count, countryOf, dayName, forecast, hereFrom, inText, join, nameOf, number, percent, reach, readMap, readScans, reportOn, sortOutages, span, versus } from "./model.js?v=iw15";
import { WeatherMap } from "./map.js?v=iw15";

const $ = (id) => document.getElementById(id); const make = (tag, text = "", props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const BRANCH = "https://raw.githubusercontent.com/paracausaltelemetry/paracausaltelemetry.github.io/internet-weather-data/", SAVED = "/internet-weather/data/";
const IS_LIVE = /(^|\.)paracausaltelemetry\.com$/.test(location.hostname); const STORE = "internet-weather:v1"; const calm = matchMedia("(prefers-reduced-motion: reduce)");

initTheme(); initSiteHeader(); initCommandPalette(); document.body.classList.add("iw-ready");

const sky = new WeatherMap($("iw-canvas")); const { canvas } = sky; const stage = canvas.parentElement; const select = $("iw-here"); const tip = $("iw-tip");
let map = null, weather = null, scans = null, read = null, ports = {}; let view = "today", staged = "today", side = "to", picked = "", here = "", guessed = false;
const now = () => Date.now(); const line = () => ({ weather, scans, map, ports, here, now: now() });

/* ---------- the reader's country ---------- */
const kept = (() => { try { return JSON.parse(localStorage.getItem(STORE) || "{}").here ?? null; } catch { return null; } })();
function findHere() {
  let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* the reader can choose */ }
  select.append(...map.countries.map((c) => make("option", c.name, { value: c.code }))); here = map.byCode.has(kept) ? kept : hereFrom(map, zone); guessed = Boolean(here) && here !== kept; select.value = here; $("iw-guess").textContent = guessed ? "Guessed from your clock." : "";
}
select.addEventListener("change", () => { here = select.value; guessed = false; $("iw-guess").textContent = ""; try { localStorage.setItem(STORE, JSON.stringify({ here })); } catch { /* private mode */ } tellToday(); setStage(staged); });

/* ---------- what the map shows ---------- */
const lands = (codes) => codes.map((code) => map.byCode.get(code)).filter((k) => k !== undefined);
const outNow = () => { const { on } = sortOutages(weather?.outages?.list ?? [], now()); const found = new Map(); for (const o of on) if (o.type !== "NETWORK") for (const k of lands(o.where)) found.set(k, Math.max(found.get(k) ?? 0, TYPES[o.type])); return { on, found }; };
const streams = (most) => (weather?.attacks?.paths ?? []).filter(([a, b]) => a !== b).slice(0, most).map(([a, b, share]) => ({ a: countryOf(map, a), b: countryOf(map, b), share })).filter((p) => p.a && p.b);
const mark = (code, text, tone) => { const country = countryOf(map, code); return country ? [{ country, text, tone }] : []; };
function setStage(next, seconds = calm.matches ? 0 : 0.9) {
  staged = next; canvas.classList.toggle("is-map", next !== "scans"); hideTip(); if (!map) return;
  const country = next === "country" ? countryOf(map, picked) : null; const { on, found } = outNow(); const home = countryOf(map, here); const few = sky.w < 620;
  const outs = (most, all) => [...new Map([...on].reverse().map((o) => [o.where[0], o])).values()].reverse().filter((o) => all || o.type !== "NETWORK").slice(0, most).flatMap((o) => o.type === "NETWORK" ? mark(o.where[0], `${nameOf(map, o.where[0])}${few ? "" : ", one network"}`, "text") : mark(o.where[0], nameOf(map, o.where[0]), "out"));
  if (next === "scans") { sky.setGauges((read?.ports ?? []).map((p) => ({ ...p, name: ports[p.port]?.[0] ?? "", up: read.rising.some((r) => r.port === p.port) }))); sky.wet = calm.matches ? 1 : 0; wetSince = performance.now(); sky.show({ kind: "gauges" }); }
  else if (next === "outages") sky.show({ out: found, labels: outs(few ? 5 : 14, true), here: home });
  else if (next === "attacks") {
    const top = weather?.attacks?.[side] ?? []; const most = top[0]?.[1] ?? 1; const levels = new Float32Array(map.countries.length + 1); for (const [code, share] of top) { const k = map.byCode.get(code); if (k !== undefined) levels[k] = Math.sqrt(share / most); }
    sky.show({ levels, paths: streams(few ? 24 : 50), labels: top.slice(0, few ? 3 : 6).flatMap(([code, share]) => mark(code, `${nameOf(map, code)} ${percent(share)}`, "text")) });
  } else if (next === "routes") {
    const events = (weather?.routes?.list ?? []).slice(0, 25); const pairs = new Map(events.map((e) => [`${e.of[0][2]}-${e.by[2]}`, e])); const ends = new Map();
    for (const e of events) for (const code of [e.of[0][2], e.by[2]]) if (code) ends.set(code, (ends.get(code) ?? 0) + 1);
    sky.show({ dashed: true, paths: [...pairs.values()].map((e) => ({ a: countryOf(map, e.of[0][2]), b: countryOf(map, e.by[2]), share: 1 })).filter((p) => p.a && p.b && p.a !== p.b), labels: [...ends].slice(0, few ? 6 : 14).flatMap(([code]) => mark(code, nameOf(map, code), "text")) });
  } else if (country) {
    const mine = (p) => p.a === country || p.b === country; sky.show({ out: found, paths: streams(60).filter(mine), labels: mark(country.code, country.name, found.has(map.byCode.get(country.code)) ? "out" : "text"), pick: found.has(map.byCode.get(country.code)) ? -1 : map.byCode.get(country.code) });
  } else sky.show({ out: found, paths: streams(few ? 16 : 30), strength: 0.7, labels: outs(few ? 4 : 8), here: home });
  if (country) sky.zoomTo(country, seconds); else sky.world(seconds);
  $("iw-world").hidden = !country; tellStage(); wake();
}

/* ---------- words under the map ---------- */
// A part that never came is not the same as a quiet day, so the page says which it is.
const got = (part) => Boolean(weather?.[part]); const NEEDS = { today: ["outages", "attacks"], outages: ["outages"], attacks: ["attacks"], routes: ["routes"], scans: [], country: ["outages", "attacks"] };
function tellStage() {
  const { on, found } = outNow(); const events = weather?.routes?.list ?? []; const about = {
    today: [`${found.size ? "Flickering countries have an internet outage. " : ""}The streams are web attacks, from where they came to who they were aimed at.`, "A map of the world. Countries with an outage flicker, and streams show web attacks between countries."],
    outages: [on.length ? `${found.size ? "Flickering countries have a wide outage now. " : ""}A square with no flicker is an outage on one network.` : "Nobody has an outage reported right now.", "A map of the world with the countries that have an outage flickering."],
    attacks: [`The fuller the dots, the more web attacks ${side === "from" ? "come from" : "land on"} a country. Each stream is one of the busiest paths of the last day.`, `A map of the world, darker where more web attacks ${side === "from" ? "come from" : "land"}.`],
    routes: [events.length ? "Each line runs from the network that lost its addresses to the one that announced them, marked with a full square." : "No suspected hijacks in the last day.", "A map of the world with a dashed line for each suspected route hijack."],
    scans: ["How many addresses knocked on each port. The bar across each gauge marks a normal day.", "A row of rain gauges, one for each port, filled by how many addresses tried it."],
    country: [streams(60).some((p) => [p.a.code, p.b.code].includes(picked)) ? "Streams arriving and leaving are among the busiest attack paths of the last day." : "None of the busiest attack paths of the last day start or end here.", `A map of ${nameOf(map ?? { countries: [], byCode: new Map() }, picked)}.`]
  }[staged];
  const lost = loaded ? NEEDS[staged].filter((part) => !got(part)) : []; $("iw-caption").textContent = !lost.length ? about[0] : ["outages", "attacks", "routes"].some(got) ? `The ${join(lost)} could not be loaded.` : "The map could not be loaded. The port scans still work."; canvas.setAttribute("aria-label", about[1]);
  const at = staged === "scans" ? null : (weather?.[{ today: "outages", country: "outages" }[staged] ?? staged]?.at ?? null); $("iw-age").textContent = staged === "scans" ? (read ? `For ${dayName(`${read.day}T12:00Z`, "UTC")}` : "") : at ? age(at, now()).text : "";
}

/* ---------- the panels ---------- */
const PAGE = "/internet-weather/"; // in full, as "#outages" alone would promise a part of this page
const jump = (code, ...inside) => { const a = make("a", "", { href: `${PAGE}#country-${code.toLowerCase()}` }); a.append(...inside); return a; }; const item = (...inside) => { const li = make("li"); li.append(...inside); return li; };
const none = (text) => item(make("p", text, { className: "iw-none" })); const net = ([asn, name, code]) => `${name || "a network"} (AS${asn}${code ? `, ${nameOf(map, code)}` : ""})`;
function tellToday() {
  const at = new Date(now()); $("iw-when").textContent = `${at.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`; if (!map) return;
  const lines = forecast(line()); $("iw-forecast").replaceChildren(...lines.map(({ view: where, head, text }) => { const div = make("div", "", { className: "iw-line" }); div.dataset.view = where; const dt = make("dt"); dt.append(make("a", head, { href: `${PAGE}#${where === "here" ? `country-${here.toLowerCase()}` : where}` })); div.append(dt, make("dd", text)); return div; })); offerVoice();
}
const outageRow = (o) => { const row = jump(o.where[0], make("b", o.where.map((code) => nameOf(map, code)).join(", ")), make("span", `${reach(o)}, ${because(o.cause)}`), make("span", span(o, now()), { className: "iw-dim" })); row.className = `iw-row${o.to ? "" : " is-out"}`; return item(row); };
function tellOutages() {
  const { on, over } = sortOutages(weather?.outages?.list ?? [], now()); $("iw-on").replaceChildren(...(on.length ? on.map(outageRow) : [none(got("outages") ? "None reported." : "The outages could not be loaded.")])); $("iw-over").replaceChildren(...(over.length ? over.slice(0, 30).map(outageRow) : [none(got("outages") ? "None in the last 30 days." : "Not loaded.")]));
}
function tellAttacks() {
  for (const button of document.querySelectorAll("[data-side]")) button.setAttribute("aria-pressed", String(button.dataset.side === side)); const top = weather?.attacks?.[side] ?? []; const most = top[0]?.[1] ?? 1;
  $("iw-top").replaceChildren(...(top.length ? top.slice(0, 15).map(([code, share]) => { const row = jump(code, make("b", nameOf(map, code)), make("span", percent(share))); row.className = "iw-bar"; row.style.setProperty("--share", `${share / most * 100}%`); return item(row); }) : [none("The attacks could not be loaded.")]));
}
const routeRow = (e) => { const p = make("p"); p.append(make("b", net(e.by)), " announced addresses that belong to ", make("b", net(e.of[0])), e.of.length > 1 ? ` and ${count(e.of.length - 1)} more.` : "."); return item(p, make("p", `${dayName(e.at)}. ${e.ranges === 1 ? e.first : `${number(e.ranges)} blocks of addresses`}`, { className: "iw-dim" })); };
function tellRoutes() { const events = weather?.routes?.list ?? []; $("iw-events").replaceChildren(...(events.length ? events.slice(0, 25).map(routeRow) : [none(got("routes") ? "None in the last day." : "The hijacks could not be loaded.")])); }
function tellScans() {
  $("iw-ports").replaceChildren(...(read ? read.ports.map((p) => {
    const [name, after, known] = ports[p.port] ?? []; const head = make("b", `${p.port}${name ? ` ${name}` : ""}`); const li = item(known ? Object.assign(make("a"), { href: `/observer/?q=port+${p.port}` }) : make("p")); li.firstChild.append(head);
    const up = read.rising.some((r) => r.port === p.port); li.append(make("p", after ?? "Nothing well known uses this port."), make("p", `${number(p.sources)} addresses${p.usual ? `, ${versus(p)}` : ""}`, { className: up ? "iw-up" : "iw-dim" })); return li;
  }) : [none("The scans could not be loaded.")]));
  $("iw-level").textContent = read?.level ? `The Internet Storm Center's alert level is ${read.level}.` : "";
}
function tellCountry() {
  const told = reportOn({ weather, map, code: picked, now: now() }); $("iw-name").textContent = told.name; const box = $("iw-country"); const parts = []; const head = (text) => parts.push(make("h3", text)); const para = (text, props) => parts.push(make("p", text, props));
  head("Outages"); if (!told.on.length && !told.over.length) para(got("outages") ? "None reported in the last 30 days." : "The outages could not be loaded.");
  for (const o of [...told.on, ...told.over].slice(0, 6)) { para(`${reach(o)}, ${because(o.cause)}. ${span(o, now())}.`, { className: o.to ? "" : "iw-up" }); if (o.text) para(o.text, { className: "iw-dim" }); if (o.link) { const p = make("p"); p.append(make("a", `Read more at ${new URL(o.link).hostname.replace(/^www\./, "")}`, { href: o.link, target: "_blank", rel: "noopener noreferrer" })); parts.push(p); } }
  head("Web attacks in the last day"); const place = (n) => n ? ` (number ${n} in the world)` : "";
  if (!got("attacks")) para("The attacks could not be loaded."); else { para(told.to ? `${big(percent(told.to))} land here${place(told.toRank)}.` : "Too few land here to be counted."); para(told.from ? `${big(percent(told.from))} come from here${place(told.fromRank)}.` : "Too few come from here to be counted."); }
  const flow = (list, words) => { if (!list.length) return; const p = make("p", `${words}: `); list.forEach(([code], k) => { const one = make("span", "", { className: "iw-one" }); one.append(jump(code, nameOf(map, code)), k === list.length - 1 ? "." : ","); p.append(one, " "); }); parts.push(p); }; flow(told.gets, "The busiest paths in from abroad"); flow(told.sends, "The busiest paths out");
  if (told.routes.length) { head("Suspected route hijacks in the last day"); const ul = make("ul"); ul.append(...told.routes.slice(0, 6).map(routeRow)); parts.push(ul); }
  box.replaceChildren(...parts);
}
for (const button of document.querySelectorAll("[data-side]")) button.addEventListener("click", () => { side = button.dataset.side; tellAttacks(); setStage("attacks"); });

/* ---------- the address: #outages or #country-gb ---------- */
const hash = () => { try { return decodeURIComponent(location.hash.slice(1)).toLowerCase(); } catch { return ""; } };
function route({ focus = false } = {}) {
  hush(); const want = hash(); const code = /^country-([a-z]{2})$/.exec(want)?.[1].toUpperCase() ?? ""; const before = view; const country = map ? map.byCode.has(code) : Boolean(code);
  picked = country ? code : ""; view = country ? "country" : VIEWS.includes(want) ? want : "today"; if (view !== "country") from = view; else if (before !== "country") from = before;
  for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== view; for (const tab of document.querySelectorAll(".iw-tabs a")) { if (tab.hash === `#${from}`) tab.setAttribute("aria-current", "true"); else tab.removeAttribute("aria-current"); }
  $("iw-back").hash = from; $("iw-back").textContent = `Back to ${document.querySelector(`.iw-tabs a[href$="#${from}"]`).textContent.toLowerCase()}`; if (map && country) tellCountry(); if (view === "today") tellToday();
  document.querySelector(".iw-side").scrollTop = 0; setStage(view); if (focus) { const h = document.querySelector(`[data-panel="${view}"] h2`); h.focus({ preventScroll: true }); if (matchMedia("(max-width: 63.99rem)").matches && view === "country") h.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" }); }
}
let from = "today"; addEventListener("hashchange", () => route());
document.querySelector(".iw-desk").addEventListener("click", (event) => { const link = event.target.closest(`a[href^="${PAGE}#"]`); if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return; event.preventDefault(); go(link.hash, !link.closest(".iw-tabs")); });
function go(to, focus = true) { if (location.hash !== to) history.pushState(null, "", to === "#today" ? location.pathname : to); route({ focus }); }
addEventListener("popstate", () => route()); $("iw-world").addEventListener("click", () => go(`#${from}`));

/* ---------- reading it out ---------- */
// With a voice on the reader's own device only: some browsers offer voices that send the words away.
const talk = window.speechSynthesis; const button = $("iw-read"); let reading = 0;
const voice = () => { const own = (talk?.getVoices() ?? []).filter((v) => v.localService && /^en/i.test(v.lang)); return own.find((v) => /^en[-_]GB/i.test(v.lang)) ?? own[0] ?? null; };
function offerVoice() { button.hidden = !voice() || !weather; }
talk?.addEventListener?.("voiceschanged", offerVoice);
function light(which) { for (const div of $("iw-forecast").children) div.classList.toggle("is-read", div.dataset.view === which); }
function hush() { if (!reading) return; reading += 1; talk.cancel(); reading = 0; light(""); button.textContent = "Read it out"; if (view === "today" && staged !== "today") setStage("today"); }
button.addEventListener("click", () => {
  if (reading) { hush(); return; } const mine = reading = Math.floor(performance.now()) + 1; button.textContent = "Stop"; const say = (text, start) => { const u = Object.assign(new SpeechSynthesisUtterance(text), { voice: voice(), lang: "en-GB", rate: 0.92 }); u.onstart = () => { if (reading === mine) start?.(); }; talk.speak(u); return u; };
  talk.cancel(); say(`Internet weather for ${$("iw-when").textContent}.`); let last;
  for (const { view: where, head, text } of forecast(line())) last = say(`${head}. ${text}`, () => { light(where); setStage(where === "here" ? "today" : where); }); last.onend = () => { if (reading === mine) hush(); };
});
addEventListener("pagehide", () => { if (reading) talk.cancel(); });

/* ---------- pointing at the map ---------- */
const hideTip = () => { tip.hidden = true; canvas.classList.remove("is-over"); }; const point = (event) => { const box = canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
const tipFor = (code) => { const { on } = sortOutages((weather?.outages?.list ?? []).filter((o) => o.where.includes(code)), now()); const share = weather?.attacks?.[staged === "attacks" ? side : "to"].find(([c]) => c === code)?.[1]; return on[0] ? `${reach(on[0])}: ${because(on[0].cause)}` : staged === "routes" ? "" : share ? `${percent(share)} of attacks ${staged === "attacks" && side === "from" ? "come from" : "land"} here` : "No outage reported"; };
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !map) return; const [x, y] = point(event); const k = sky.hit(x, y); if (k < 0) { hideTip(); return; }
  const { code, name } = map.countries[k]; const more = tipFor(code); tip.replaceChildren(make("b", name), ...(more ? [make("span", more)] : [])); tip.hidden = false; canvas.classList.add("is-over"); const wide = tip.offsetWidth, tall = tip.offsetHeight; tip.style.left = `${Math.max(4, Math.min(sky.w - wide - 4, x + 14))}px`; tip.style.top = `${y + 18 + tall > sky.h ? y - tall - 10 : y + 18}px`;
});
canvas.addEventListener("pointerleave", hideTip); canvas.addEventListener("click", (event) => { if (!map) return; const k = sky.hit(...point(event), event.pointerType === "touch" ? 22 : 12); if (k >= 0) go(`#country-${map.countries[k].code.toLowerCase()}`); });

/* ---------- drawing, as seldom as will do ---------- */
let queued = 0, waiting = 0, inView = true, wetSince = 0;
function frame(time) {
  queued = 0; if (!inView || document.hidden) return; if (staged === "scans" && !calm.matches) sky.wet = 1 - (1 - Math.min(1, (performance.now() - wetSince) / 900)) ** 3; sky.still = calm.matches; sky.draw(time);
  clearTimeout(waiting); if (sky.move) queued = requestAnimationFrame(frame); else if (!calm.matches && (staged === "scans" || sky.scene.paths.length || sky.scene.out.size)) waiting = setTimeout(wake, 40);
}
function wake() { if (!queued) queued = requestAnimationFrame(frame); }
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; wake(); }).observe(canvas); document.addEventListener("visibilitychange", wake); calm.addEventListener("change", wake);
new ResizeObserver(() => { sky.resize(); if (map) setStage(staged, 0); wake(); }).observe(stage); new MutationObserver(() => { sky.recolour(); wake(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
setInterval(() => { if (!document.hidden && map && !reading) { if (view === "today") tellToday(); tellStage(); } }, 60_000);

/* ---------- start ---------- */
let loaded = false; const getJson = async (url, wait) => { const answer = await fetch(url, { signal: AbortSignal.timeout(wait) }); if (!answer.ok) throw new Error(`HTTP ${answer.status}`); return answer.json(); };
const getList = async (name) => { if (IS_LIVE) try { return await getJson(BRANCH + name, 9000); } catch { /* blocked or down: the copy on this site will do */ } try { return await getJson(SAVED + name, 30_000); } catch { return null; } };
async function load() {
  const [w, s] = await Promise.all([getList("weather.json"), getList("scans.json")]); weather = w ?? weather; scans = s ?? scans; read = readScans(scans); loaded = true; if (!map) return;
  tellToday(); tellOutages(); tellAttacks(); tellRoutes(); tellScans(); if (view === "country") tellCountry(); if (!reading) setStage(staged, 0);
}
sky.recolour(); route(); document.fonts?.ready.then(wake);
Promise.all([getJson("/internet-weather/map.json?v=iw15", 30_000), getJson("/internet-weather/ports.json?v=iw15", 30_000)]).then(async ([land, names]) => { map = readMap(land); ports = names; sky.setMap(map); findHere(); await load(); $("iw-wait").hidden = true; route(); })
  .catch(() => { $("iw-wait").textContent = "The map could not be loaded. Try again in a minute."; });
setInterval(() => { if (!document.hidden) load(); }, 30 * 60_000); // left open, it keeps up
