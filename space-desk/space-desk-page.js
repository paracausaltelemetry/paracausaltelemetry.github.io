// Space desk (/space-desk/): the page around the globe. The maths is in
// orbit.js, the words in desk-model.js and the drawing in globe.js. Names come
// from outside, so they only ever go on the page as text.
import { initCommandPalette } from "../js/command-palette.js?v=search24";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { DAY, RAD, above, locate, locateAll, over, spot, sun, unpack } from "./orbit.js?v=sd17";
import { FAMILIES, age, clock, day, describe, find, fromHere, guess, inRing, members, nice, now as nowLine, number, ring, scaleFor, sortFamilies } from "./desk-model.js?v=sd17";
import { Globe } from "./globe.js?v=sd17";
import { FLAG_SIZE, flagUrl, ownerOf } from "./owners.js?v=sd17";

const $ = (id) => document.getElementById(id);
const FILE = "satellites.json", SAVED = `/space-desk/data/${FILE}`, BRANCH = `https://raw.githubusercontent.com/paracausaltelemetry/paracausaltelemetry.github.io/space-desk-data/${FILE}`;
const IS_LIVE = /(^|\.)paracausaltelemetry\.com$/.test(location.hostname); // a local copy or a test uses the saved list only
const STORE = "space-desk:v1"; const calm = matchMedia("(prefers-reduced-motion: reduce)"); const TILT = 24;

initTheme(); initSiteHeader(); initCommandPalette();
document.body.classList.add("sd-ready");

const globe = new Globe($("sd-canvas")); const canvas = globe.canvas; const stage = canvas.parentElement;
const stories = new Map([...document.querySelectorAll(".sd-story[data-view]")].map((el) => [el.id, { id: el.id, el, name: el.querySelector(".sd-which").textContent.replace(/, \d{4}$/, ""), sat: Number(el.dataset.sat) || 0, set: el.dataset.set, view: el.dataset.view }]));
let sky = null; let families = null; let checked = ""; let view = "low"; let family = ""; let story = null; let picked = -1; let following = -1;

/* ---------- the reader's city ---------- */
const select = $("sd-place"); const places = [...select.options].map((option) => { const [lat, lon] = option.value.split(",").map(Number); return { option, name: option.text, lat, lon, zones: (option.dataset.zones ?? "").split(" ").filter(Boolean) }; });
const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE) || "{}").place; } catch { return null; } })();
let place;
const setPlace = (one, guessed) => { place = { ...spot(one.lat, one.lon), name: one.name }; one.option.selected = true; globe.setPlace(place); $("sd-guess").textContent = guessed ? "Guessed from your clock." : ""; };
{ const kept = places.find((one) => one.name === saved); let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* the offset will do */ } setPlace(kept ?? guess(places, zone, new Date().getTimezoneOffset()), !kept); }
select.addEventListener("change", () => {
  setPlace(places[select.selectedIndex], false); try { localStorage.setItem(STORE, JSON.stringify({ place: place.name })); } catch { /* private mode */ }
  if (view !== "sky" && !story && picked < 0) look(view); tell(); wake();
});

/* ---------- time ---------- */
// `rate` seconds pass for each real one. `glide` runs quickly from one moment to the present.
let rate = 1; let from = Date.now(), since = performance.now(); let glide = null;
const time = () => {
  if (glide) { const t = (performance.now() - glide.start) / glide.length; if (t < 1) return Date.now() - glide.gap * (1 - t) ** 3; glide = null; }
  return rate === 1 ? Date.now() : from + (performance.now() - since) * rate;
};
const setRate = (next) => {
  const was = time(); const gap = Date.now() - was; from = was; since = performance.now(); rate = next;
  glide = next === 1 && !calm.matches && Math.abs(gap) > 2000 && Math.abs(gap) < 20 * DAY ? { start: performance.now(), gap, length: 900 } : null;
  for (const button of document.querySelectorAll("[data-rate]")) button.setAttribute("aria-pressed", String(Number(button.dataset.rate) === next)); tell(); wake();
};

/* ---------- where the camera looks ---------- */
let slid = 0; // how far the close-up has been dragged along the ring, in degrees
const AHEAD = 24; // a low satellite is watched from one side, so that its path curves
const subpoint = (k, at = time()) => over(locate(sky, k, at, [0, 0, 0])); const beside = (lat) => Math.max(-55, Math.min(55, lat * 0.8 - 12));
function look(next, k = -1) {
  view = next; following = -1; globe.close = view === "near"; document.body.classList.toggle("sd-sky", view === "sky");
  for (const button of document.querySelectorAll("[data-view][aria-pressed]")) button.setAttribute("aria-pressed", String(button.dataset.view === view));
  const { w, h } = globe; const seconds = calm.matches || !sky ? 0 : 1.3; const whole = { focus: [0, 0, 0], dome: 0 };
  if (view === "sky") globe.go({ dome: 1 }, seconds);
  else if (view === "near" && k >= 0) {
    slid = 0; nameRing(); const { lon } = subpoint(k);
    const focus = (at) => { const [x, y, z] = locate(sky, k, at, [0, 0, 0]); const c = Math.cos(slid * RAD), s = Math.sin(slid * RAD); return [x * c - y * s, x * s + y * c, z]; };
    globe.go({ lon: lon + 1, lat: 3.5, scale: scaleFor("near", w, h), focus, dome: 0 }, seconds);
  }
  else {
    const at = k >= 0 ? subpoint(k) : null;
    globe.go({ ...whole, lon: at ? at.lon - (view === "low" ? AHEAD : 0) : place.lon, lat: view === "ring" ? 27 : at ? beside(at.lat) : TILT * Math.sign(place.lat || 1), scale: scaleFor(view, w, h) }, seconds);
    if (at && view === "low") following = k;
  }
  tell(); wake();
}

/* ---------- which ones stand out ---------- */
function light() {
  if (!sky) return;
  const list = story?.set ? members(sky, story.set) : null; let lit = null;
  if (list || story || picked >= 0) { lit = new Uint8Array(sky.count); for (const k of [...(list ?? []), ...globe.names.map(([k]) => k)]) lit[k] = 1; }
  else if (family) { const n = FAMILIES.findIndex(([key]) => key === family); lit = families.of.map((f) => f === n ? 1 : 0); }
  globe.setLit(lit);
  for (const button of document.querySelectorAll("[data-family]")) button.setAttribute("aria-pressed", String(!list && button.dataset.family === family));
}
// In the close-up, name whatever the view is passing.
function nameRing() {
  const middle = subpoint(picked).lon + slid; const off = (k) => Math.abs(((subpoint(k).lon - middle + 540) % 360) - 180);
  const near = ring(sky).filter((k) => k !== picked).map((k) => [off(k), k]).filter(([far]) => far < 5).sort((a, b) => a[0] - b[0]).slice(0, 7);
  globe.names = [picked, ...near.map(([, k]) => k)].map((k) => [k, [...stories.values()].find((one) => one.sat === sky.ids[k])?.name ?? nice(sky.names[k])]); light();
}

/* ---------- the address: #a-story, #sat-25544 or #sky ---------- */
const read = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } };
function route({ focus = false } = {}) {
  const want = read(); const next = stories.get(want) ?? null; const id = Number(/^sat-(\d{1,9})$/.exec(want)?.[1]); const k = sky && id ? sky.index.get(id) ?? -1 : -1;
  const before = story || picked >= 0; story = next; picked = next?.sat && sky ? sky.index.get(next.sat) ?? -1 : k; if (story || picked >= 0) family = "";
  const one = !next && k >= 0; $("sd-list").hidden = Boolean(next || one); $("sd-back").hidden = !(next || one); $("sd-one").hidden = !one; for (const s of stories.values()) s.el.hidden = s !== next;
  if (sky) {
    globe.pick = picked; globe.names = [];
    if (next?.sat && picked >= 0) globe.names = [[picked, next.name]];
    light();
    if (next) look(picked >= 0 || next.set ? next.view : "low", picked);
    else if (one) { drawOne(k); if (view !== "sky") look(inRing(sky, k) ? "near" : sky.a[k] > 14_000 ? sky.a[k] * (1 + sky.e[k]) > 30_000 ? "ring" : "middle" : "low", k); }
    else if (want === "sky") look("sky");
    else if (before) look(view === "ring" || view === "sky" ? view : "low");
  }
  $("sd-back").closest(".sd-side").scrollTop = 0;
  if (focus) {
    const target = next ? next.el.querySelector("h2") : one ? $("sd-one-name") : null; target?.focus({ preventScroll: true });
    if (matchMedia("(max-width: 71.99rem)").matches) (next || one ? $("sd-back") : $("sd-list")).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
  }
  tell(); wake();
}
const go = (hash) => { if (`#${read()}` !== hash) history.pushState(null, "", hash === "#desk" ? location.pathname : hash); route({ focus: true }); };
addEventListener("popstate", () => route()); addEventListener("hashchange", () => route());
document.querySelector(".sd-side").addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='#']"); if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault(); go(link.getAttribute("href"));
});

/* ---------- one satellite, picked by the reader ---------- */
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
function drawOwner(k) {
  const el = $("sd-one-owner"); el.hidden = !sky.owner; if (!sky.owner) return;
  const { name, flags } = ownerOf(sky.names[k], sky.owner[k]); const row = make("span", "", { className: "sd-flags" });
  row.append(...flags.map((flag) => make("img", "", { src: flagUrl(flag), alt: "", width: FLAG_SIZE[0], height: FLAG_SIZE[1] })));
  el.replaceChildren(make("span", "Owner", { className: "sd-label" }), " ", row, name);
}
function drawOne(k) {
  $("sd-one-name").textContent = nice(sky.names[k]); $("sd-one-kind").textContent = `${FAMILIES[families.of[k]][0] === "rest" ? "" : `${FAMILIES[families.of[k]][1]}. `}Catalogue number ${sky.ids[k]}.`;
  $("sd-one-facts").replaceChildren(...["Height", "Speed", "Over", "One lap takes", `From ${place.name}`].flatMap((name) => [make("dt", name), make("dd", "")]));
  const told = [...stories.values()].find((s) => s.sat === sky.ids[k] || (s.set && s.set !== "ring" && members(sky, s.set).includes(k)));
  drawOwner(k);
  $("sd-one-story").replaceChildren(...(told ? [make("a", `Read the story of ${told.name}`, { href: `#${told.id}` })] : []));
}

/* ---------- the words that change ---------- */
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const share = (n) => Math.round(n / sky.count * 100);
function tell() {
  const at = time(); put($("sd-clock"), `${day(at)}, ${rate === 1 && !glide ? new Date(at).toLocaleTimeString("en-GB") : clock(at)}`);
  if (!sky) return;
  const inSky = view === "sky"; const up = Object.fromEntries(FAMILIES.map(([key]) => [key, 0])); let all = 0; let low = 0;
  if (inSky) { for (let k = 0; k < sky.count; k += 1) if (above(place, sky.place, k * 3)) { all += 1; up[FAMILIES[families.of[k]][0]] += 1; } } else for (let k = 0; k < sky.count; k += 1) if (sky.a[k] < 8378) low += 1;
  for (const button of document.querySelectorAll("[data-family]")) put(button.lastElementChild, number((inSky ? up : families.counts)[button.dataset.family]));
  put($("sd-caption"), inSky ? `${number(all)} satellites are above ${place.name} now, seen lying on your back with north at the top.`
    : view === "ring" ? `At 35,786 km a lap takes a day, so ${number(families.counts.ring)} satellites hang over one spot. This is to scale.`
      : view === "middle" ? "Satnav flies at about 20,000 km. Each satellite laps the Earth twice a day."
        : view === "near" ? "A close look at the high ring. Drag to slide along it."
          : `${number(sky.count)} working satellites. ${share(low)}% of them fly below 2,000 km, and lap the Earth in about 90 minutes.`);
  if (story) { const line = story.el.querySelector(".sd-now"); line.hidden = false; put(line, nowLine(story, sky, place, at)); }
  else if (picked >= 0) { const told = describe(sky, picked, at); const [height, speed, where, lap, here] = $("sd-one-facts").querySelectorAll("dd"); put(height, told.height); put(speed, told.speed); put(where, told.over); put(lap, told.lap); put(here, fromHere(sky, picked, place, at)); put($("sd-one-facts").querySelectorAll("dt")[4], `From ${place.name}`); }
}

/* ---------- drawing, as seldom as will do ---------- */
let queued = 0, waiting = 0, inView = true, held = null, told = 0;
function frame() {
  queued = 0; if (!inView || document.hidden) return;
  const at = time();
  if (sky) {
    locateAll(sky, at);
    if (following >= 0) { const { lat, lon } = subpoint(following, at); const target = globe.move?.to ?? globe.cam; target.lon = lon - AHEAD; target.lat = beside(lat); }
  }
  globe.draw(at, sun(at));
  if (performance.now() - told > 1000) { told = performance.now(); tell(); }
  clearTimeout(waiting);
  if (globe.moving || glide || held || rate > 1) queued = requestAnimationFrame(frame); else waiting = setTimeout(wake, view === "sky" ? 120 : 300);
}
function wake() { if (!queued) queued = requestAnimationFrame(frame); }
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; wake(); }).observe(canvas);
document.addEventListener("visibilitychange", wake);
new ResizeObserver(() => { const before = [globe.w, globe.h]; globe.resize(); if (view !== "sky" && !globe.moving) globe.cam.scale *= Math.min(globe.w, globe.h) / Math.min(...before); wake(); }).observe(stage);
new MutationObserver(() => { globe.recolour(); wake(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

/* ---------- turning and touching the globe ---------- */
const turnBy = (lon, lat) => { if (view === "sky" || globe.moving) return; following = -1; const { cam } = globe; cam.lon = (cam.lon + lon) % 360; if (view === "near") { slid = (slid + lon) % 360; nameRing(); } else cam.lat = Math.max(-85, Math.min(85, cam.lat + lat)); wake(); };
const point = (event) => { const box = canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
canvas.addEventListener("pointerdown", (event) => { if (event.button) return; const [x, y] = point(event); held = { x, y, moved: 0 }; if (event.pointerType === "mouse") canvas.setPointerCapture(event.pointerId); canvas.classList.toggle("is-held", view !== "sky"); });
canvas.addEventListener("pointermove", (event) => {
  const [x, y] = point(event);
  if (held) { const dx = x - held.x, dy = y - held.y; held.x = x; held.y = y; held.moved += Math.hypot(dx, dy); const a = 57.3 / Math.max(140, globe.cam.scale * (view === "near" ? 42_164 : 6378)); turnBy(-dx * a, dy * a); return; }
  if (event.pointerType !== "mouse" || !sky) return;
  const k = globe.hit(x, y, 9); canvas.classList.toggle("is-over", k >= 0); canvas.title = k >= 0 ? nice(sky.names[k]) : "";
});
const letGo = () => { held = null; canvas.classList.remove("is-held"); };
canvas.addEventListener("pointerup", (event) => { const click = held && held.moved < 6; letGo(); if (!click || !sky) return; const k = globe.hit(...point(event), event.pointerType === "mouse" ? 10 : 20); if (k >= 0) go(`#sat-${sky.ids[k]}`); });
canvas.addEventListener("pointercancel", letGo);
canvas.addEventListener("keydown", (event) => { const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[event.key]; if (by && view !== "sky") { event.preventDefault(); turnBy(...(view === "near" ? [by[0] / 5, 0] : by)); } });

/* ---------- the buttons ---------- */
for (const button of document.querySelectorAll(".sd-tabs button")) button.addEventListener("click", () => look(button.dataset.view));
for (const button of document.querySelectorAll("[data-rate]")) button.addEventListener("click", () => setRate(Number(button.dataset.rate)));
for (const button of document.querySelectorAll("[data-family]")) button.addEventListener("click", () => {
  const next = family === button.dataset.family ? "" : button.dataset.family; if (read()) go("#desk"); family = next; light();
  if (family && view !== "sky") look(family === "ring" ? "ring" : family === "nav" ? "middle" : "low"); else wake();
});

/* ---------- finding one by name ---------- */
const box = $("sd-q"), found = $("sd-found");
const suggest = () => {
  const list = sky && box.value.trim() ? find(sky, box.value) : [];
  found.replaceChildren(...list.map((k) => { const item = document.createElement("li"); const button = make("button", nice(sky.names[k]), { type: "button" }); button.addEventListener("click", () => choose(k)); item.append(button); return item; }));
  if (sky && box.value.trim() && !list.length) { const item = document.createElement("li"); item.append(make("p", "Nothing by that name.")); found.append(item); }
};
const choose = (k) => { box.value = ""; found.replaceChildren(); go(`#sat-${sky.ids[k]}`); };
box.addEventListener("input", suggest); box.addEventListener("focus", suggest);
$("sd-find").addEventListener("submit", (event) => { event.preventDefault(); const [k] = sky ? find(sky, box.value) : []; if (k !== undefined) choose(k); });
$("sd-find").addEventListener("focusout", (event) => { if (!event.currentTarget.contains(event.relatedTarget)) found.replaceChildren(); });
$("sd-find").addEventListener("keydown", (event) => {
  const buttons = [...found.querySelectorAll("button")]; const at = buttons.indexOf(document.activeElement);
  if (event.key === "Escape") { found.replaceChildren(); box.focus(); } else if (event.key === "ArrowDown" && buttons.length) { event.preventDefault(); buttons[Math.min(at + 1, buttons.length - 1)].focus(); } else if (event.key === "ArrowUp" && at >= 0) { event.preventDefault(); (buttons[at - 1] ?? box).focus(); }
});

/* ---------- start ---------- */
const getJson = async (url, wait) => { const answer = await fetch(url, { signal: AbortSignal.timeout(wait) }); if (!answer.ok) throw new Error(`HTTP ${answer.status}`); return answer.json(); };
const getList = async () => { if (IS_LIVE) try { return await getJson(BRANCH, 9000); } catch { /* blocked or down: the copy on this site will do */ } return getJson(SAVED, 30_000); };
globe.nice = (k) => nice(sky.names[k]); globe.recolour(); route(); globe.go({ lon: place.lon, lat: TILT * Math.sign(place.lat || 1), scale: scaleFor("low", globe.w, globe.h) }); tell(); wake();
getJson("/space-desk/land.json?v=sd17", 30_000).then((land) => { globe.setLand(land); wake(); }).catch(() => { /* a globe without land still turns */ });
document.fonts?.ready.then(wake);
getList().then((list) => {
  sky = unpack(list); checked = list.checked; families = sortFamilies(sky); globe.setSky(sky); $("sd-wait").hidden = true; put($("sd-age"), `${age(checked, Date.now()).text}.`);
  // The first thing to see: the last hour and a half, in three seconds.
  if (!calm.matches) glide = { start: performance.now(), gap: 95 * 60_000, length: 3000 };
  route(); tell(); wake();
}).catch(() => { $("sd-wait").textContent = "The satellites could not be loaded. The stories still work."; });
