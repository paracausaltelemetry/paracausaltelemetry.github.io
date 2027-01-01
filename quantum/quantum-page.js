// Quantum (/quantum/): draws five views of what is in qubits.js, share.js, shor.js and
// change.js, which hold every sum and every word. Nothing here is sent anywhere.
import { initCommandPalette } from "../js/command-palette.js?v=search24";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { DATES, ESTIMATES, LARGEST, SIZES, exposed, tellExposed } from "./change.js?v=qt11";
import { ONE, STEPS, TWO, act, angleOf, chances, odds, own, percent, repeat, start, tellOne, tellTwo } from "./qubits.js?v=qt11";
import { caught, send, tally, tellPhoton } from "./share.js?v=qt11";
import { KEYS, bases, finish, first, period, power, powers, read, spectrum, tell, undo, width } from "./shor.js?v=qt11";

const $ = (id) => document.getElementById(id); const SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)"); const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); const plural = (n, word) => `${commas(n)} ${word}${n === 1 ? "" : "s"}`;
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const pick = (box, value) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === String(value))); };
const RAD = Math.PI / 180, TIMES = 1000;

/* ---------- one qubit, and two: the same bench with a different drawing ---------- */
const bench = (id, count, recipes, { draw, tell: say, turned = () => 0 }) => {
  const p = part(id); const now = { from: 0, steps: [], at: 0, recipe: Object.keys(recipes)[0] }; let trail = [], ready = false; const label = ({ step, saw }) => { const which = step.at(-1) === "1" ? "First" : "Second"; return step === "cx" ? "Link" : saw !== undefined ? (count > 1 ? `${which} is ${saw}` : `Saw ${saw}`) : count > 1 ? `${STEPS[step[0]].letter} ${which.toLowerCase()}` : STEPS[step[0]].letter; };
  const base = () => start(count, now.from);
  const tellIt = () => {
    const shown = trail.slice(0, now.at + 1), steps = shown.slice(1).map((one) => one.step); const known = Object.keys(recipes).find((key) => !now.from && recipes[key].steps.join() === steps.join()); pick(p("tries"), known); p("words").textContent = say(now.from, shown); draw(p, shown, now, change); if (known) now.recipe = known;
    p("trail").replaceChildren(...trail.map((one, i) => h("li", {}, h("button", { type: "button", class: i > now.at ? "is-later" : "", "aria-current": i === now.at ? "step" : null, "aria-label": i ? `Step ${i}: ${name(one.step)}${one.saw === undefined ? "" : `, and it was ${one.saw}`}` : "The start", onclick: () => { now.at = i; tellIt(); p("trail").querySelectorAll("button")[i].focus(); } }, i ? label(one) : "Start")))); p("undo").disabled = p("clear").disabled = !now.steps.length && !now.from; again();
  };
  const name = (step) => (step === "cx" ? "link them" : step.startsWith("look") ? `look at ${count > 1 ? (step.at(-1) === "1" ? "the first" : "the second") : "it"}` : `${STEPS[step[0]].name}${count > 1 ? `, on the ${step.at(-1) === "1" ? "first" : "second"}` : ""}`);
  const again = () => {
    const steps = now.steps.slice(0, now.at), all = repeat(base(), steps, TIMES), should = odds(base(), steps); p("counts").replaceChildren(...all.map((n, i) => { const what = i.toString(2).padStart(count, "0"); return h("li", {}, h("b", {}, what), h("span", { class: "qt-track" }, h("i", { class: count === 1 && i ? "is-one" : "", style: { width: `${n / TIMES * 100}%` } }), h("u", { style: { left: `${should[i] * 100}%` } })), h("span", {}, commas(n))); }));
  };
  const replay = (steps) => { trail = [{ state: base() }]; for (const step of steps) trail.push({ step, ...act(trail.at(-1).state, step) }); now.steps = steps; };
  const add = (step) => { if (now.at >= 8) return; trail = trail.slice(0, now.at + 1); trail.push({ step, ...act(trail.at(-1).state, step) }); now.steps = trail.slice(1).map((one) => one.step); now.at = now.steps.length; tellIt(); full(); };
  const full = () => { for (const b of p("gates").querySelectorAll("button")) b.disabled = now.at >= 8; };
  const change = (degrees) => { now.from = degrees; replay([]); now.at = 0; tellIt(); full(); };
  const load = (key) => { now.from = 0; now.recipe = key; replay([...recipes[key].steps]); now.at = now.steps.length; tellIt(); full(); };
  p("tries").onclick = (event) => { const b = event.target.closest("button"); if (b) { load(b.value); remember(); } }; p("gates").onclick = (event) => { const b = event.target.closest("button"); if (b) add(b.value); };
  p("undo").onclick = () => { if (!now.steps.length) { change(0); return; } trail = trail.slice(0, Math.max(1, now.at)); now.steps = trail.slice(1).map((one) => one.step); now.at = now.steps.length; tellIt(); full(); }; p("clear").onclick = () => change(0); p("again").onclick = again; turned(p, change);
  return { hash: () => `${id}${now.recipe === Object.keys(recipes)[0] ? "" : `-${now.recipe}`}`, open: (key) => { ready = true; load(recipes[key] ? key : Object.keys(recipes)[0]); }, show: () => { if (!ready) { ready = true; load(id === "one" ? "half" : "linked"); } } };
};

// The arrow, and a square on each of its two sides. The areas always add up to the same.
const dial = (() => {
  let shown = null, moving = 0;
  const paint = (box, degrees) => {
    const x = Math.cos(degrees * RAD), y = Math.sin(degrees * RAD); const near = Math.abs(x), far = Math.abs(y); const zero = { x: x < 0 ? -near : 0, y: y < 0 ? -near : 0 }, one = { x: x < 0 ? 0 : -far, y: y < 0 ? 0 : -far };
    const put = (name, at, size, minus) => { const node = box.querySelector(name); node.setAttribute("x", at.x); node.setAttribute("y", at.y); node.setAttribute("width", size); node.setAttribute("height", size); node.classList.toggle("is-minus", minus); }; put(".qt-zero", zero, near, x < 0); put(".qt-one", one, far, y < 0);
    box.querySelector(".qt-arrow").setAttribute("transform", `rotate(${-degrees})`); box.querySelector(".qt-drop").setAttribute("d", `M${x} 0V${-y}H0`);
    for (const [name, at, size, chance] of [[".qt-tag-zero", zero, near, x * x], [".qt-tag-one", one, far, y * y]]) { const node = box.querySelector(name); node.style.left = `${(at.x + size / 2 + 1.25) / 2.5 * 100}%`; node.style.top = `${(at.y + size / 2 + 1.25) / 2.5 * 100}%`; node.hidden = size < 0.42; node.lastChild.textContent = percent(chance); }
  };
  return (p, trail) => {
    const box = p("dial"); if (!box.children.length) box.append(s("svg", { viewBox: "-1.25 -1.25 2.5 2.5", "aria-hidden": "true" }, s("path", { class: "qt-axes", d: "M-1.12 0H1.12M0 -1.12V1.12" }), s("rect", { class: "qt-zero" }), s("rect", { class: "qt-one" }), s("circle", { class: "qt-ring", r: 1 }), s("path", { class: "qt-mirror" }), s("path", { class: "qt-drop" }), s("g", { class: "qt-arrow" }, s("path", { d: "M0 0H0.9" }), s("path", { class: "qt-head", d: "M1 0L0.84 0.075V-0.075z" }))), h("b", { class: "qt-end qt-end-zero" }, "0"), h("b", { class: "qt-end qt-end-one" }, "1"), h("span", { class: "qt-tag qt-tag-zero" }, h("b", {}, "0"), h("span", {})), h("span", { class: "qt-tag qt-tag-one" }, h("b", {}, "1"), h("span", {})));
    const last = trail.at(-1), to = angleOf(last.state); const mirror = STEPS[last.step?.[0]] && !last.step.startsWith("look") ? STEPS[last.step[0]].mirror : null; const line = box.querySelector(".qt-mirror"); line.toggleAttribute("hidden", mirror === null); if (mirror !== null) line.setAttribute("d", `M${-1.2 * Math.cos(mirror * RAD)} ${1.2 * Math.sin(mirror * RAD)}L${1.2 * Math.cos(mirror * RAD)} ${-1.2 * Math.sin(mirror * RAD)}`); p("mirror").hidden = mirror === null;
    const range = p("turn"); range.value = Math.round((to + 360) % 360); range.setAttribute("aria-valuetext", `${Math.round((to + 360) % 360)} degrees. ${percent(chances(last.state)[0])} chance of 0`);
    cancelAnimationFrame(moving); const from = shown ?? to, way = ((to - from) % 360 + 540) % 360 - 180; if (calm.matches || Math.abs(way) < 4 || !box.offsetWidth) { shown = to; paint(box, to); return; }
    let first = 0; const step = (t) => { first ||= t; const k = Math.min(1, (t - first) / 380), ease = 1 - (1 - k) ** 3; shown = from + way * ease; paint(box, shown); if (k < 1) moving = requestAnimationFrame(step); else shown = to; }; moving = requestAnimationFrame(step);
  };
})();
const turning = (p, change) => {
  const box = p("dial"); const at = (event) => { const r = box.getBoundingClientRect(); const degrees = Math.atan2(r.top + r.height / 2 - event.clientY, event.clientX - r.left - r.width / 2) / RAD; const nearest = Math.round(degrees / 45) * 45; change(Math.abs(degrees - nearest) < 4 ? nearest : Math.round(degrees)); };
  let held = false; box.onpointerdown = (event) => { if (event.button) return; held = true; box.setPointerCapture(event.pointerId); at(event); event.preventDefault(); }; box.onpointermove = (event) => { if (held) at(event); }; box.onpointerup = box.onpointercancel = () => { held = false; }; p("turn").oninput = () => change(Number(p("turn").value));
};
const single = bench("one", 1, ONE, { draw: dial, tell: tellOne, turned: turning });

// Two together: a square for each of the four answers, and what each has left of an arrow.
const small = (title, { length, angle }) => { const x = Math.cos(angle * RAD) * length, y = -Math.sin(angle * RAD) * length; const none = length < 0.01; return h("div", { class: "qt-small" }, s("svg", { viewBox: "-1.1 -1.1 2.2 2.2", "aria-hidden": "true" }, s("path", { class: "qt-axes", d: "M-1 0H1M0 -1V1" }), s("circle", { class: "qt-ring", r: 1 }), none ? s("rect", { class: "qt-none", x: -0.1, y: -0.1, width: 0.2, height: 0.2 }) : s("path", { class: "qt-stem", d: `M0 0L${x} ${y}` })), h("p", {}, h("strong", {}, title), h("span", {}, none ? "No arrow of its own" : length > 0.999 ? `${percent(Math.sin(angle * RAD) ** 2)} chance of 1` : "Partly linked"))); };
const pair = bench("two", 2, TWO, { tell: (_, trail) => tellTwo(trail), draw: (p, trail) => {
  const { state } = trail.at(-1); p("arrows").replaceChildren(small("The first", own(state, 1)), small("The second", own(state, 2)));
  p("four").replaceChildren(...[h("span", {}), h("span", { class: "qt-top" }, "Second is 0"), h("span", { class: "qt-top" }, "Second is 1"), [0, 1].map((a) => [h("span", { class: "qt-side" }, `First is ${a}`), [0, 1].map((b) => { const n = state[a * 2 + b]; return h("div", { class: `qt-cell${n ? "" : " is-empty"}` }, h("i", { class: n < 0 ? "is-minus" : "", style: { "--size": Math.abs(n) } }), h("b", {}, `${a}${b}`), h("span", {}, percent(n * n))); })])].flat(3));
} });

/* ---------- share a key ---------- */
const share = (() => {
  const p = part("share"); const now = { listening: false }; let batch = [], all = [], held = 0; const many = () => (p("table").clientWidth >= 620 ? 16 : 8);
  // A filter is a cross, upright or slanted, and a photon is a bar at its own angle.
  const glyph = (filter, degrees) => s("svg", { viewBox: "-1.2 -1.2 2.4 2.4", "aria-hidden": "true" }, s("path", { class: "qt-filter", d: "M-1 0H1M0 -1V1", transform: `rotate(${filter ? -45 : 0})` }), s("path", { class: "qt-photon", d: "M-1 0H1", transform: `rotate(${-degrees})` }));
  const choose = (at, focus) => { held = at; const cells = p("table").querySelectorAll("button"); cells.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === at)); b.tabIndex = i === at ? 0 : -1; }); p("words").textContent = tellPhoton(batch[at]); if (focus) cells[at].focus(); };
  const draw = (keep) => {
    const filterAngle = (one, filter, bit) => (filter ? 45 : 0) + bit * 90; p("table").classList.toggle("is-heard", now.listening);
    p("table").replaceChildren(h("div", { class: "qt-rows", "aria-hidden": "true" }, h("span", {}, "You send"), now.listening ? h("span", {}, "The listener sees") : null, h("span", {}, "The other end sees"), h("span", {}, "Kept?")), h("div", { class: "qt-photons", style: { "--many": batch.length }, role: "group", "aria-label": "The last photons sent. Pick one to follow it" }, batch.map((one, i) => h("button", { type: "button", class: `${one.kept ? "is-kept" : "is-dropped"}${one.wrong ? " is-off" : ""}`, "aria-label": `Photon ${i + 1}: ${one.kept ? (one.wrong ? "kept, and wrong" : "kept") : "thrown away"}`, onclick: () => choose(i) }, h("span", {}, glyph(one.filter, one.sent), h("b", {}, String(one.bit))), one.spy ? h("span", { class: "qt-spy" }, glyph(one.spy.filter, filterAngle(one, one.spy.filter, one.spy.saw)), h("b", {}, String(one.spy.saw))) : null, h("span", {}, glyph(one.theirs, filterAngle(one, one.theirs, one.saw)), h("b", {}, String(one.saw))), h("i", {})))));
    const sum = tally(all), rate = sum.kept ? sum.wrong / sum.kept : 0; p("title").textContent = !sum.kept ? "Nothing kept yet" : sum.wrong ? `${commas(sum.wrong)} of ${commas(sum.kept)} are wrong` : `All ${commas(sum.kept)} agree`; p("verdict").className = `qt-verdict ${sum.wrong ? "is-bad" : "is-good"}`;
    p("says").textContent = sum.wrong ? `That is ${percent(rate)}. With nobody listening it would be close to none. So you throw the key away, and nothing has been lost, as no message was sent yet.` : now.listening ? "Somebody is listening, and has been lucky so far. Send some more." : "You both keep the ones where your filters happened to match. That is your key, and nobody else has seen it.";
    p("meter").style.setProperty("--at", `${Math.min(1, rate / 0.5) * 100}%`); const shown = 48; p("mine").replaceChildren(...[...sum.key.slice(-shown)].map((bit, i) => h("i", { class: bit === sum.theirs.slice(-shown)[i] ? "" : "is-off" }, bit))); p("yours").replaceChildren(...[...sum.theirs.slice(-shown)].map((bit, i) => h("i", { class: bit === sum.key.slice(-shown)[i] ? "" : "is-off" }, bit))); p("count").textContent = `${plural(sum.sent, "photon")} sent, ${commas(sum.kept)} kept`; choose(keep ? held : Math.max(0, batch.findIndex((one) => (now.listening ? one.wrong : one.kept))));
  };
  const more = (count) => { const next = send(count, now.listening); all = all.concat(next); batch = next.slice(-many()); draw(); }; const fresh = () => { all = []; more(many()); };
  p("listen").onclick = () => { now.listening = !now.listening; p("listen").setAttribute("aria-pressed", String(now.listening)); fresh(); remember(); }; p("some").onclick = () => more(many()); p("lots").onclick = () => more(1000); p("caught").textContent = percent(caught(20));
  p("table").onkeydown = (event) => { const next = { ArrowRight: held + 1, ArrowLeft: held - 1, Home: 0, End: batch.length - 1 }[event.key]; if (next === undefined) return; event.preventDefault(); if (batch[next]) choose(next, true); };
  let wide = 0; new ResizeObserver(() => { const n = many(); if (!batch.length || !p("table").clientWidth || n === wide) return; wide = n; batch = all.slice(-n); draw(true); held = Math.min(held, batch.length - 1); choose(held); }).observe(p("table"));
  return { hash: () => `share${now.listening ? "-listened" : ""}`, open: (words) => { now.listening = words === "listened"; p("listen").setAttribute("aria-pressed", String(now.listening)); fresh(); }, show: () => { if (!all.length) fresh(); } };
})();

/* ---------- break a key ---------- */
const breaker = (() => {
  const p = part("break"); const now = { n: 21, a: 2 }; let parts = null, got = null; const TALL = 100;
  const pattern = () => { const r = period(now.a, now.n), count = 24; const all = powers(now.a, now.n, count); p("powers").replaceChildren(...all.map((v, x) => h("li", { class: Math.floor(x / r) % 2 ? "is-even" : "" }, h("i", { style: { height: `${v / now.n * 100}%` } }), h("b", {}, String(v))))); p("rule").textContent = `Start at 1, multiply by ${now.a} each time, and keep what is left after dividing by ${now.n}.`; p("repeats").textContent = `It repeats every ${r}.`; };
  const peaks = () => {
    const q = parts.length, top = Math.max(...parts); const bars = []; for (let m = 0; m < q; m++) if (parts[m] > top * 0.004) bars.push(`M${m} ${TALL}V${(TALL - parts[m] / top * (TALL - 4)).toFixed(1)}`); const svg = s("svg", { viewBox: `${-q * 0.01} 0 ${q * 1.02} ${TALL}`, preserveAspectRatio: "none", "aria-hidden": "true" }, s("path", { class: "qt-peaks", d: bars.join("") }));
    if (got) svg.append(s("path", { class: "qt-got", d: `M${got.m} ${TALL}V0` })); p("spectrum").replaceChildren(svg, h("p", { "aria-hidden": "true" }, h("span", {}, "0"), h("span", {}, commas(q))));
  };
  const key = () => {
    const { primes, e } = KEYS[now.n]; const secret = 2, locked = power(secret, e, now.n), won = got?.won; const { d } = undo(KEYS[now.n]); p("key").className = `qt-key ${won ? "is-open" : ""}`; p("lock").textContent = `The public key is ${now.n} and ${e}. Anyone can use it to lock a number: ${secret} becomes ${locked}.`;
    p("unlock").textContent = won ? `From ${primes[0]} and ${primes[1]} the private key follows at once: it is ${d}. It turns ${locked} back into ${power(locked, d, now.n)}.` : `To turn ${locked} back you need the private key, and to work that out you need the two primes in ${now.n}.`;
  };
  const show = () => { const lines = got ? tell(got) : [`The machine tries ${commas(width(now.n))} different numbers of steps at once, and then you look. Most of the answers have cancelled out. What is left stands in ${period(now.a, now.n)} peaks, evenly spaced.`]; p("lines").replaceChildren(...lines.map((line, i) => h("li", { class: got && i === lines.length - 1 ? (got.won ? "is-won" : "is-lost") : "" }, line))); p("title").textContent = !got ? "What you could read" : got.won ? `${now.n} is ${got.primes[0]} times ${got.primes[1]}` : "Not this time"; p("look").textContent = got ? "Run it again" : "Run it"; peaks(); key(); };
  const load = () => { p("n").value = now.n; p("a").replaceChildren(...bases(now.n).map((a) => h("option", { value: a }, String(a)))); p("a").value = now.a; parts = spectrum(now.a, now.n); got = null; pattern(); show(); };
  p("n").onchange = () => { now.n = Number(p("n").value); now.a = first(now.n); load(); remember(); }; p("a").onchange = () => { now.a = Number(p("a").value); load(); remember(); }; p("look").onclick = () => { got = finish(now.a, now.n, read(parts)); show(); };
  return { hash: () => `break${now.n === 21 && now.a === 2 ? "" : `-${now.n}-${now.a}`}`, open: (words) => { const [n, a] = words.split("-").map(Number); if (KEYS[n]) { now.n = n; now.a = bases(n).includes(a) ? a : first(n); } load(); }, show: () => { if (!parts) load(); } };
})();

/* ---------- what changes ---------- */
const changes = (() => {
  const p = part("change"); const now = { year: new Date().getFullYear(), secret: 10, change: 5 }; let ready = false; const LAST = 45;
  const plan = () => { const { safe, until } = exposed(now); const across = (year) => `${Math.max(0, Math.min(1, (year - now.year) / LAST)) * 100}%`; p("line").style.setProperty("--safe", across(safe)); p("line").style.setProperty("--until", across(until)); p("until").textContent = String(until); p("safe").textContent = String(safe); p("said").textContent = tellExposed(now); p("secret-now").textContent = plural(now.secret, "year"); p("change-now").textContent = plural(now.change, "year"); p("dates").replaceChildren(...DATES.filter(([year]) => year >= now.year).map(([year]) => h("li", { style: { left: across(year) } }, String(year)))); };
  const sizes = () => { const most = Math.max(...SIZES.map((one) => one.parts[0] + one.parts[1])); p("sizes").replaceChildren(...[...new Set(SIZES.map((one) => one.job))].map((job) => h("div", {}, h("h4", {}, job), h("ul", {}, SIZES.filter((one) => one.job === job).map((one) => h("li", { class: `is-${one.state}` }, h("b", {}, one.name), h("span", { class: "qt-track" }, one.parts.map((n) => h("i", { style: { width: `${n / most * 100}%` } }))), h("span", {}, commas(one.parts[0] + one.parts[1])))))))); };
  // Each step to the left is ten times fewer.
  const estimates = () => { const scale = (n) => `${(Math.log10(n) - 3) / (Math.log10(3e7) - 3) * 100}%`; const words = (n) => (n >= 1e6 ? `${n / 1e6} million` : commas(n)); p("estimates").replaceChildren(...ESTIMATES.map((one) => h("li", {}, h("a", { href: one.href, target: "_blank", rel: "noopener noreferrer" }, `${one.when}, ${one.who}`), h("span", { class: "qt-track" }, h("i", { style: { width: scale(one.need) } })), h("span", {}, `${one.when === "2019" ? "" : "Under "}${words(one.need)}, ${one.time}`))), h("li", { class: "is-real" }, h("a", { href: LARGEST.href, target: "_blank", rel: "noopener noreferrer" }, `Held at once so far, ${LARGEST.when}`), h("span", { class: "qt-track" }, h("i", { style: { width: scale(LARGEST.have) } })), h("span", {}, `${words(LARGEST.have)}, not yet calculating`))); };
  for (const name of ["secret", "change"]) p(name).oninput = () => { now[name] = Number(p(name).value); plan(); };
  return { hash: () => "change", show: () => { if (!ready) { ready = true; for (const name of ["secret", "change"]) p(name).value = now[name]; sizes(); estimates(); plan(); } } };
})();

/* ---------- moving between them ---------- */
const views = { one: single, two: pair, share, break: breaker, change: changes }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
function remember() { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); }
const show = (id, words) => { current = id; for (const view of document.querySelectorAll(".qt-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".qt-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words && views[id].open) views[id].open(words); else views[id].show(); };
const route = () => { const m = /^#(one|two|share|break|change)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("one"); };
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); history.pushState(null, "", address()); if (!link.closest(".qt-tabs")) $("quantum").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); });
window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("qt-ready");
initTheme(); initSiteHeader(); initCommandPalette();
