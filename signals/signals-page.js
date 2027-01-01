// Invisible signals (/signals/): draws four views of what is in stations.js, carry.js, gps.js
// and read.js, which hold every rule and every word. The GPS receiver runs here, on the real
// codes, each time something changes. A pasted message stays in this browser, and is never
// put in the address. Red means that a stranger can, or that a stranger is doing it.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { TOWN } from "../js/launcher-town.js?v=1";
import { initTheme } from "../js/theme.js?v=276fa973";
import { PLACES, START, THINGS, both } from "./carry.js?v=sg12";
import { FOUND, JAMS, OVER, SKY, STEPS, along, listen, second, tells, where } from "./gps.js?v=sg12";
import { EXAMPLES } from "./make.js?v=sg12";
import { Misread, read } from "./read.js?v=sg12";
import { ANSWERS, ASKS, STATIONS, glow, hzAt, hzWords, onScale, waveWords } from "./stations.js?v=sg12";

const $ = (id) => document.getElementById(id), SVG = "http://www.w3.org/2000/svg";
const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false || value === null) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false && one !== "")); return node;
};
const s = (tag, props = {}, ...inside) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...inside); return node; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const part = (id) => { const root = document.querySelector(`[data-view="${id}"]`), kept = {}; return (name) => (name ? kept[name] ??= root.querySelector(`[data-part="${name}"]`) : root); };
const press = (group, id) => { for (const one of group.querySelectorAll("button")) one.setAttribute("aria-pressed", String(one.dataset.id === id)); };
/** The page's own colours, as numbers, for the two drawings on a canvas. */
const colour = (name) => { const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); pen.fillStyle = getComputedStyle(document.body).getPropertyValue(name).trim() || "#888"; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
const repaint = []; new MutationObserver(() => { for (const one of repaint) one(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });

/* ---------- the dial ---------- */
const dial = (() => {
  const p = part("dial"), last = STATIONS.length - 1, screen = p("screen"), canvas = p("canvas"), pen = canvas.getContext("2d");
  const CELL = 4, GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // the order in which a four by four patch fills in
  let place = 0, shown = -1, wide = 0, tall = 0, step = 400, row = 400, drawn = null, ink = null, held = calm.matches, timer = 0, gliding = 0, seen = false;
  const names = STATIONS.map((one, k) => h("button", { type: "button", tabIndex: -1, onclick: () => glide(k) }, one.name));
  const lit = (across, down) => glow(place + (across + 0.5 - wide / 2) * CELL / step, down, Math.round(place * step / CELL) + across) > (GRID[(down & 3) * 4 + (across & 3)] + 0.5) / 16;
  const put = (from, many) => { for (let y = from; y < from + many; y += 1) for (let x = 0; x < wide; x += 1) drawn.data[(y * wide + x) * 4 + 3] = lit(x, row - y) ? 255 : 0; };
  const paint = (fresh = true) => {
    if (!wide || !seen) return; if (fresh || !drawn) { ink ??= colour("--text"); drawn = pen.createImageData(wide, tall); for (let i = 0; i < drawn.data.length; i += 4) drawn.data.set(ink.slice(0, 3), i); put(0, tall); }
    pen.putImageData(drawn, 0, 0);
  };
  const fall = () => { if (document.hidden || !seen || !drawn) return; row += 1; drawn.data.copyWithin(wide * 4, 0, wide * (tall - 1) * 4); put(0, 1); paint(false); };
  const run = () => { clearInterval(timer); timer = 0; if (!held && !p().hidden) timer = setInterval(fall, 110); p("hold").textContent = held ? "Let it run" : "Hold still"; };
  const tell = (k) => {
    shown = k; const one = STATIONS[k]; p("name").textContent = one.name; p("what").textContent = one.what; p("reach").textContent = one.reach; p("wide").textContent = one.wide; p("count").textContent = `${k + 1} of ${STATIONS.length}`; p("back").disabled = !k; p("next").disabled = k === last;
    p("says").replaceChildren(...one.says.map(([name, value, kind]) => h("li", { class: `is-${kind}` }, h("span", {}, name), h("b", {}, value), kind === "same" ? h("em", {}, "Never changes") : null)));
    p("asks").replaceChildren(...Object.entries(ASKS).map(([id, name]) => h("div", {}, h("dt", {}, name), h("dd", {}, h("strong", { class: `is-${one[id][0]}` }, ANSWERS[one[id][0]]), h("span", {}, one[id][1])))), h("div", { class: "is-plain" }, h("dt", {}, "Drown it out?"), h("dd", {}, h("span", {}, one.block), one.id === "gps" ? h("button", { type: "button", class: "sg-link", onclick: () => { receiver.set("jammed"); go("gps"); } }, "Try it") : null)), h("div", { class: "is-plain" }, h("dt", {}, "What helps"), h("dd", {}, h("span", {}, one.stops))));
    screen.setAttribute("aria-valuenow", String(k + 1)); screen.setAttribute("aria-valuetext", `${one.name}, ${one.wide}`); p("hidden").hidden = one.id !== "gps";
  };
  const move = (next) => {
    place = Math.max(-0.4, Math.min(last + 0.4, next)); const near = Math.max(0, Math.min(last, Math.round(place))), hz = hzAt(place); p("hz").textContent = hzWords(hz); p("wave").textContent = waveWords(hz); p("mark").style.left = `${onScale(hz) * 100}%`;
    names.forEach((name, k) => { const at = (k - place) * step; name.style.transform = `translateX(calc(${at}px - 50%))`; name.classList.toggle("is-here", k === near); name.style.visibility = Math.abs(at) < wide * CELL / 2 + 80 ? "" : "hidden"; }); if (near !== shown) tell(near); paint();
  };
  const glide = (to) => {
    cancelAnimationFrame(gliding); const end = Math.max(0, Math.min(last, to)), from = place, far = Math.abs(end - from); if (calm.matches || far < 0.002) { move(end); remember(); return; }
    const long = Math.min(900, 240 + far * 180), began = performance.now(); const go = (now) => { const t = Math.min(1, (now - began) / long), ease = 1 - (1 - t) ** 3; move(from + (end - from) * ease); if (t < 1) gliding = requestAnimationFrame(go); else remember(); }; gliding = requestAnimationFrame(go);
  };
  const size = () => { const box = screen.getBoundingClientRect(); if (!box.width) return; wide = Math.ceil(box.width / CELL); tall = Math.ceil(box.height / CELL); step = Math.max(300, Math.min(440, box.width * 0.82)); canvas.width = wide; canvas.height = tall; canvas.style.width = `${wide * CELL}px`; canvas.style.height = `${tall * CELL}px`; drawn = null; move(place); };
  let grab = null;
  screen.onpointerdown = (event) => { if (event.button) return; cancelAnimationFrame(gliding); grab = { x: event.clientX, from: place, moved: 0 }; screen.setPointerCapture(event.pointerId); };
  screen.onpointermove = (event) => { if (!grab) return; const by = event.clientX - grab.x; grab.moved = Math.max(grab.moved, Math.abs(by)); move(grab.from - by / step); };
  const drop = (event) => { if (!grab) return; const { from, moved } = grab; grab = null; if (moved < 5) { glide(Math.round(place + (event.clientX - screen.getBoundingClientRect().left - screen.clientWidth / 2) / step)); return; } const by = place - from; glide(Math.abs(by) > 0.12 && Math.abs(by) < 0.5 ? Math.round(from + Math.sign(by)) : Math.round(place)); };
  screen.onpointerup = drop; screen.onpointercancel = drop;
  screen.onkeydown = (event) => { const next = { ArrowRight: shown + 1, ArrowUp: shown + 1, ArrowLeft: shown - 1, ArrowDown: shown - 1, Home: 0, End: last, PageUp: shown + 3, PageDown: shown - 3 }[event.key]; if (next === undefined) return; event.preventDefault(); glide(next); };
  p("names").append(...names); p("back").onclick = () => { glide(shown - 1); if (shown <= 1) p("next").focus(); }; p("next").onclick = () => { glide(shown + 1); if (shown >= last - 1) p("back").focus(); }; p("hold").onclick = () => { held = !held; run(); };
  p("scale").append(...STATIONS.map(({ hz }) => h("i", { style: { left: `${onScale(hz) * 100}%` } })));
  repaint.push(() => { ink = null; drawn = null; paint(); }); new ResizeObserver(size).observe(screen);
  new IntersectionObserver(([one]) => { seen = one.isIntersecting; if (seen) paint(); }).observe(screen);
  return { hash: () => `dial-${STATIONS[shown].id}`, open: (id) => { const k = STATIONS.findIndex((one) => one.id === id); if (k >= 0) { cancelAnimationFrame(gliding); move(k); } }, show: () => { if (shown < 0) move(0); size(); run(); }, leave: () => { clearInterval(timer); timer = 0; } };
})();

/* ---------- what you give away ---------- */
const carried = (() => {
  const p = part("carry"), has = new Set(START), fixed = new Set(), ears = { near: false, mast: false }; let built = false;
  const LINES = { same: "Both the same", differ: "Different", none: "Not heard", shut: "Nothing to match" };
  const draw = () => {
    for (const one of p("things").querySelectorAll("button")) one.setAttribute("aria-pressed", String(has.has(one.dataset.id))); for (const one of p("ears").querySelectorAll("button")) one.setAttribute("aria-pressed", String(ears[one.dataset.id]));
    const { rows, matched, words } = both(Object.keys(THINGS).filter((id) => has.has(id)), [...fixed], ears); p("sum").textContent = words; p("sum").className = `sg-end${matched.length ? " is-red" : ""}`;
    p("rows").replaceChildren(...rows.map(({ id, names, extra, same, why }) => {
      const thing = THINGS[id], kind = !names ? "none" : same ? "same" : names[0] === names[1] ? "shut" : "differ", name = (n) => h("span", { class: "sg-heard" }, h("span", { class: "visually-hidden" }, `${PLACES[n].name}: `), names ? h("code", {}, names[n]) : "nothing", names && extra ? h("small", {}, extra) : null);
      return h("li", { class: `is-${kind}` }, h("h4", {}, thing.name), h("div", { class: "sg-pair" }, name(0), h("i", { title: LINES[kind] }, h("span", { class: "visually-hidden" }, LINES[kind])), name(1)), h("p", {}, why), thing.fix ? h("button", { type: "button", class: "sg-switch", "data-fix": id, "aria-pressed": String(fixed.has(id)), onclick: () => { if (!fixed.delete(id)) fixed.add(id); draw(); p("rows").querySelector(`[data-fix="${id}"]`)?.focus({ preventScroll: true }); } }, thing.fix) : null);
    }));
  };
  const build = () => { built = true; const toggle = (id, name, act) => h("button", { type: "button", class: "sg-switch", "data-id": id, "aria-pressed": "false", onclick: act }, name); p("things").append(...Object.entries(THINGS).map(([id, { name }]) => toggle(id, name, () => { if (!has.delete(id)) has.add(id); draw(); }))); p("ears").append(toggle("near", "Right beside you", () => { ears.near = !ears.near; draw(); }), toggle("mast", "With a fake phone mast", () => { ears.mast = !ears.mast; draw(); })); draw(); };
  return { hash: () => "carry", show: () => { if (!built) build(); } };
})();

/* ---------- jammed or faked ---------- */
const receiver = (() => {
  const p = part("gps"), canvas = p("map"), pen = canvas.getContext("2d"), CAR = [152, 106], METRES = 5, STATES = { fine: "Nothing wrong", jammed: "Jammed", faked: "Faked" };
  const land = Object.fromEntries(["river", "park", "main", "side", "path"].map((id) => [id, new Path2D(TOWN[id])]));
  let state = "fine", jam = 1, fake = 0, now = null, asked = 0, paints = null;
  const num = (n, places = 0) => n.toLocaleString("en-GB", { maximumFractionDigits: places }), far = (metres) => metres >= 1000 ? `${num(metres / 1000, 1)} km` : `${num(metres)} metres`;
  const NEAREST = { fine: () => ({}), jammed: () => ({ jammer: JAMS[jam] }), faked: () => ({ fake: { place: along(fake / STEPS), over: OVER } }) };
  // Each satellite as a hill standing out of the noise. Both are on one scale, and each line up is ten times stronger.
  const [W, H] = [160, 104], up = (value) => H - 6 - Math.max(0, Math.log10(Math.max(value, 0.55) / 0.55)) * (H - 14) / Math.log10(2400 / 0.55);
  const hill = ({ id, heights, top, found, floor }, k) => {
    const x = (n) => n / (heights.length - 1) * W, line = heights.map((one, n) => `${n ? "L" : "M"}${x(n).toFixed(1)} ${up(one * floor).toFixed(1)}`).join(""), taken = state === "faked" && found, words = !found ? "Lost" : second({ heights, top, found }) ? "Two peaks" : "Found";
    return h("li", { class: found ? "" : "is-lost" }, h("p", {}, h("b", {}, `Satellite ${id}`)), s("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" }, s("rect", { x: 0, y: up(floor * 1.05), width: W, height: H - up(floor * 1.05), class: `sg-floor${state === "jammed" && floor > 1.5 ? " is-red" : ""}` }), s("path", { d: `${line}L${W} ${H}L0 ${H}Z`, class: `sg-hill${taken ? " is-red" : ""}` }), s("path", { d: line, class: `sg-line${taken ? " is-red" : ""}` })), h("p", { class: "sg-sky" }, h("span", {}, words), h("span", {}, `${SKY[k].up}° up`)));
  };
  const map = () => {
    const box = canvas.getBoundingClientRect(); if (!box.width || !now) return; const ratio = Math.min(2, devicePixelRatio || 1), w = box.width, t = box.height; canvas.width = Math.round(w * ratio); canvas.height = Math.round(t * ratio); paints ??= Object.fromEntries([["text", "--text"], ["muted", "--muted"], ["red", "--danger"], ["water", "--accent-cyan"], ["back", "--bg-deep"]].map(([id, name]) => [id, `rgb(${colour(name).slice(0, 3).join(" ")})`]));
    const scale = Math.max(w / (w < 480 ? 215 : 262), t / 200), spot = ([east, north]) => [CAR[0] + east / METRES, CAR[1] - north / METRES], stroke = (path, tint, alpha, wide) => { pen.strokeStyle = tint; pen.globalAlpha = alpha; pen.lineWidth = wide; pen.stroke(path); };
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.fillStyle = paints.back; pen.fillRect(0, 0, w, t); pen.save(); pen.translate(w / 2, t / 2); pen.scale(scale, scale); pen.translate(w < 480 ? -235 : -242, -104); pen.lineJoin = pen.lineCap = "round";
    pen.fillStyle = paints.muted; pen.globalAlpha = 0.12; pen.fill(land.park); stroke(land.river, paints.muted, 0.26, 12); stroke(land.side, paints.muted, 0.42, 0.9); stroke(land.main, paints.muted, 0.72, 2.1); pen.setLineDash([1.5, 2.5]); stroke(land.path, paints.muted, 0.6, 0.7); pen.setLineDash([]); pen.globalAlpha = 1;
    const dot = (at, size, tint, hollow) => { pen.beginPath(); pen.arc(...at, size / scale, 0, Math.PI * 2); if (hollow) { pen.lineWidth = 3 / scale; pen.strokeStyle = tint; pen.stroke(); } else { pen.fillStyle = tint; pen.fill(); } }, label = (at, words, tint, side) => { const size = 15 / scale; pen.font = `600 ${size}px "Space Grotesk", sans-serif`; pen.textAlign = "center"; pen.lineWidth = 5 / scale; pen.strokeStyle = paints.back; pen.lineJoin = "round"; pen.strokeText(words, at[0], at[1] + side * 24 / scale + size / 3); pen.fillStyle = tint; pen.fillText(words, at[0], at[1] + side * 24 / scale + size / 3); };
    const car = spot([0, 0]), says = now.fix ? spot([now.fix.east, now.fix.north]) : null, off = now.fix ? Math.hypot(now.fix.east, now.fix.north) : 0;
    if (state === "faked" && says) { const path = new Path2D(); for (let k = 0; k <= 40; k += 1) path[k ? "lineTo" : "moveTo"](...spot(along(fake / STEPS * k / 40))); stroke(path, paints.red, 0.85, 1.6); pen.globalAlpha = 1; }
    dot(car, 6, paints.text); label(car, "Your car", paints.text, 1.5); if (says) { dot(says, 11, off > 60 ? paints.red : paints.text, true); if (off > 60) label(says, "GPS says", paints.red, -1); } pen.restore();
    const long = 200 / METRES * scale; pen.fillStyle = paints.text; pen.font = '400 14px "Geist", sans-serif'; pen.textAlign = "left"; pen.fillRect(14, t - 16, long, 2); pen.fillText("200 metres", 14, t - 23);
  };
  const work = () => {
    const heard = listen(NEAREST[state]()), fix = where(heard), off = fix ? Math.hypot(fix.east, fix.north) : null, signs = tells(heard, off), left = heard.filter(({ found }) => found).length, noise = heard[0].floor; now = { heard, fix };
    p("hills").replaceChildren(...heard.map(hill));
    const [title, words] = state === "fine" ? ["You are here", `Six satellites are found, and together they put you within ${num(Math.max(1, Math.ceil(off)))} metres.`]
      : state === "jammed" ? signs.lost ? ["No place at all", `The noise is ${num(noise)} times what it should be, and ${left ? `${left === 1 ? "one satellite is" : `${left} satellites are`} left. It takes four.` : "every satellite is under it."} A good receiver says so. A poor one goes on showing the last place that it knew.`] : [`Still working, with ${left} of 6`, noise > 1.5 ? `The noise is ${num(noise, noise < 10 ? 1 : 0)} times what it should be. Your place is ${num(Math.ceil(off))} metres out.` : "The noise has hardly risen. You would not notice."]
        : fake === 0 ? ["Nothing looks wrong", "The faker starts on top of the truth: the same codes at the same moment, only louder. The receiver has already changed over to the fake, and the map has not moved."] : [`${num(Math.round(off / 10) * 10)} metres out`, fake === STEPS ? "GPS says that your car is in the river. All six satellites agree, and the receiver is sure of it." : "Each fake satellite is moved by just the right amount, so all six still agree. The car has not left its space."];
    p("title").textContent = title; p("words").textContent = words; p("verdict").classList.toggle("is-red", state !== "fine" && (signs.lost || (off ?? 0) > 60));
    const SIGNS = [["noise", "Is there more noise?", noise > 2 ? `Yes, ${num(noise)} times as much` : "No, as usual"], ["loud", "Is it too loud?", signs.loud ? "Yes. GPS is never this loud" : "No, it is as faint as it should be"], ["alike", "Are they all as loud as each other?", signs.lost ? "Too few left to tell" : signs.alike ? "Yes, as if from one place" : "No, the low ones are fainter"], ["two", "Is there a second peak?", signs.two ? "Yes, the real one, lower down" : "No, one each"], ["moved", "Does anything else disagree?", signs.moved ? "Yes. The wheels have not turned" : signs.lost ? "There is nothing to compare" : "No, the wheels agree"]];
    p("signs").replaceChildren(...SIGNS.map(([id, ask, answer]) => h("div", { class: signs[id] ? "is-red" : "" }, h("dt", {}, ask), h("dd", {}, answer)))); map();
  };
  const draw = () => {
    press(p("states"), state); const slide = p("slide"); p("slider").hidden = state === "fine"; if (state !== "fine") { const jamming = state === "jammed"; slide.max = jamming ? JAMS.length - 1 : STEPS; slide.value = jamming ? jam : fake; p("asks").textContent = jamming ? "How far away is the jammer?" : "Let the faker lead you away"; const words = jamming ? far(JAMS[jam]) : fake ? `${far(Math.round(Math.hypot(...along(fake / STEPS)) / 10) * 10)} from the truth` : "On top of the truth"; p("told").textContent = words; slide.setAttribute("aria-valuetext", words); }
    p("about").textContent = { fine: "Each satellite has its own code. The receiver slides a copy of it past what it hears, and where the two match, a peak stands out of the noise. How late it comes is how far away the satellite is.", jammed: "A jammer only has to make noise. This one sends a hundredth of a watt, like a small one that plugs into a car, over open ground with nothing in between. Some send a thousand times as much.", faked: "A faker sends the same codes, ten times stronger, from close by. The receiver has no way to ask who is sending." }[state];
    cancelAnimationFrame(asked); asked = requestAnimationFrame(work);
  };
  p("states").append(...Object.entries(STATES).map(([id, name]) => h("button", { type: "button", "data-id": id, "aria-pressed": "false", onclick: () => { state = id; draw(); remember(); } }, name)));
  p("slide").oninput = () => { const value = Number(p("slide").value); if (state === "jammed") jam = value; else fake = value; draw(); };
  repaint.push(() => { paints = null; map(); }); new ResizeObserver(map).observe(canvas); document.fonts?.ready.then(map);
  const set = (id) => { if (!STATES[id]) return; state = id; if (id === "jammed") jam = 4; if (id === "faked") fake = 5; };
  return { set, hash: () => (state === "fine" ? "gps" : `gps-${state}`), open: (id) => { set(id); draw(); }, show: () => draw() };
})();

/* ---------- read one ---------- */
const reader = (() => {
  const p = part("read"); let which = null, mine = "", one = null;
  const light = (at) => { const bits = p("text").querySelectorAll("[data-from]"), on = at === null ? null : one.parts[at]; for (const bit of bits) { const n = Number(bit.dataset.from); bit.classList.toggle("is-on", Boolean(on) && ((n >= on.from && n < on.to) || (on.also && n >= on.also[0] && n < on.also[1]))); } p("parts").querySelectorAll("li").forEach((row, k) => row.classList.toggle("is-on", k === at)); };
  const draw = (typed) => {
    try { one = read(typed); } catch (error) { if (!(error instanceof Misread)) throw error; p("note").textContent = error.message; p("note").classList.toggle("is-wrong", Boolean(typed.trim())); p("note").hidden = false; p("reading").hidden = true; return; } p("note").hidden = true; p("reading").hidden = false;
    // The message is cut wherever a part starts or ends, so that pointing at either one lights both.
    const cuts = [...new Set([0, one.text.length, ...one.text.split("").flatMap((c, k) => c === "\n" ? [k, k + 1] : []), ...one.parts.flatMap(({ from, to, also = [] }) => [from, to, ...also])])].filter((n) => n <= one.text.length).sort((a, b) => a - b);
    p("what").textContent = one.title; p("text").replaceChildren(...cuts.slice(0, -1).map((from, k) => { const words = one.text.slice(from, cuts[k + 1]); if (words === "\n") return h("br"); const at = one.parts.findIndex((each) => (from >= each.from && from < each.to) || (each.also && from >= each.also[0] && from < each.also[1])); return at < 0 ? words : h("span", { "data-from": from, onpointerenter: () => light(at), onpointerleave: () => light(null) }, words); }));
    p("parts").replaceChildren(...one.parts.map(({ name, value, says }, k) => h("li", { onpointerenter: () => light(k), onpointerleave: () => light(null) }, h("span", {}, name), h("b", {}, value), says ? h("small", {}, says) : null)));
    p("notes").replaceChildren(...one.notes.map(([red, words]) => h("li", { class: red ? "is-red" : "" }, words)));
  };
  const example = (id) => { which = EXAMPLES[id] ? id : "place"; p("which").value = which; p("own").hidden = true; draw(EXAMPLES[which][1]()); };
  const own = () => { which = "own"; p("which").value = "own"; p("own").hidden = false; draw(mine); };
  p("which").onchange = () => { if (p("which").value === "own") own(); else example(p("which").value); remember(); }; p("paste").onclick = () => { own(); remember(); p("typed").focus(); }; p("typed").oninput = () => { mine = p("typed").value; draw(mine); };
  return { hash: () => `read-${which ?? "place"}`, open: (id) => (id === "own" ? own() : example(id)), show: () => { if (!which) example("place"); } };
})();

/* ---------- moving between them ---------- */
const views = { dial, carry: carried, gps: receiver, read: reader }; let current = null, saving = 0;
const address = () => `#${views[current].hash()}`;
const remember = () => { clearTimeout(saving); saving = setTimeout(() => history.replaceState(null, "", address()), 250); };
const show = (id, words) => { if (current && current !== id) views[current].leave?.(); current = id; for (const view of document.querySelectorAll(".sg-view")) view.hidden = view.dataset.view !== id; for (const link of document.querySelectorAll(".sg-tabs a")) if (link.dataset.go === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); if (words && views[id].open) views[id].open(words); views[id].show(); };
const go = (id) => { show(id); clearTimeout(saving); history.pushState(null, "", address()); $("signals").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); };
const route = () => { const m = /^#(dial|carry|gps|read)(?:-(.*))?$/.exec(location.hash); if (m) show(m[1], m[2]); else if (!current) show("dial"); };

initTheme(); initSiteHeader(); initCommandPalette();
for (const link of document.querySelectorAll("[data-go]")) link.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); if (link.dataset.go === current) return; show(link.dataset.go); clearTimeout(saving); history.pushState(null, "", address()); });
window.addEventListener("hashchange", route); window.addEventListener("popstate", route); route(); document.body.classList.add("sg-ready");
