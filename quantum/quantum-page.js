// Quantum (/quantum/): the live figure. Every one of the 128 answers is drawn as the chain of arrows that
// it is, so the few that stand up do so because their arrows agree. The sums are all in arrows.js.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { Q, SLIPS, chances, clean, dice, finish, keyOf, knock, left, normal, reach, remainders, rhythm, steps, throwOf, turns, wins } from "./arrows.js?v=qt16";

initTheme(); initSiteHeader(); initCommandPalette();

const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)");
const say = (many) => many.toLocaleString("en-GB"), inHundred = (p) => (p < 1e-9 ? "never" : p < 0.005 ? "less than once in 100" : Math.round(p * 100) === 1 ? "once in 100" : `${Math.round(p * 100)} times in 100`);
let lock = "21", when = "after", slip = 0, pick = 21, came = false, seed = 1, grown = 1, marked, off, parts, good, tally, looks;

/* ---------- one run of the machine ---------- */
const keys = () => (when === "after" && lock !== "none" ? wins(keyOf(lock).n) : []);
const kept = () => clean(SLIPS[slip][0], keyOf(lock).gates);
// Every run knocks the arrows off their turns in its own way, by as much as the slips come to. The chances
// of that run are what its own arrows reach, and the dice are thrown with those.
function run() { const random = dice(seed), wide = knock(kept()); off = marked.map(() => (wide ? wide * normal(random) : 0)); parts = when === "now" ? new Float64Array(Q).fill(1 / Q) : Float64Array.from({ length: Q }, (_, y) => reach(turns(marked, y).map((turn, i) => turn + off[i])) ** 2 / (Q * marked.length)); }
function begin() { marked = steps(lock, 1); good = new Set(keys()); tally = new Uint32Array(Q); looks = 0; came = false; run(); }

/* ---------- the drawing ---------- */
const field = $("field"), strip = $("strip"), UNDER = 54, TALLY = 46;
let size = { w: 0, h: 0 }, ink = {};
function measure() { const style = getComputedStyle(document.body), of = (name) => style.getPropertyValue(name).trim(); ink = { text: of("--text"), signal: of("--signal"), line: of("--line-strong") }; for (const one of [field, strip]) { const box = one.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); one.width = Math.round(box.width * d); one.height = Math.round(box.height * d); one.getContext("2d").setTransform(d, 0, 0, d, 0, 0); } size = { w: field.clientWidth, h: field.clientHeight }; }
const pad = () => Math.max(10, size.w * 0.03), at = (y) => pad() + (y * (size.w - 2 * pad())) / (Q - 1);
// Where one chain goes, turned so that what it reaches points straight up.
function chain(y, long) {
  const angles = turns(marked, y).map((turn, i) => ((turn > Math.PI ? turn - 2 * Math.PI : turn) + off[i]) * grown), sum = (list) => list.reduce(([a, b], turn) => [a + Math.cos(turn), b + Math.sin(turn)], [0, 0]);
  let [a, b] = sum(angles); if (Math.hypot(a, b) < 0.3) [a, b] = sum(angles.map((turn) => turn * 0.97)); const up = Math.atan2(b, a), points = [[0, 0]]; let x = 0, h = 0;
  for (const turn of angles) { x += Math.sin(turn - up) * long; h += Math.cos(turn - up) * long; points.push([x, h]); } return points;
}
function arrow(g, [x0, y0], [x1, y1], wide) { const turn = Math.atan2(y1 - y0, x1 - x0); g.moveTo(x1 - wide * Math.cos(turn - 0.5), y1 - wide * Math.sin(turn - 0.5)); g.lineTo(x1, y1); g.lineTo(x1 - wide * Math.cos(turn + 0.5), y1 - wide * Math.sin(turn + 0.5)); }
function draw() {
  const g = field.getContext("2d"), { w, h } = size, ground = h - UNDER - TALLY, full = (ground - 8) * 2; g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = "round";
  g.strokeStyle = ink.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, ground + 0.5); g.lineTo(w, ground + 0.5); g.stroke();
  const one = (y) => {
    const on = y === pick, x = at(y), stands = good.has(y) && ideal[y] > 0.01; g.strokeStyle = stands ? ink.signal : ink.text; g.globalAlpha = on ? 1 : stands ? 0.75 : 0.42; g.lineWidth = on ? 2.25 : 1; g.beginPath();
    const points = when === "now" ? [[0, 0], [0, full / Math.sqrt(Q)]] : chain(y, full / Math.sqrt(Q * marked.length)), put = points.map(([a, b]) => [x + a, ground - b]); put.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.stroke();
    if (on || when === "now") { g.beginPath(); for (let i = 1; i < put.length; i++) arrow(g, put[i - 1], put[i], on ? 4.5 : 3); g.stroke(); }
  };
  for (let y = 0; y < Q; y++) if (y !== pick) one(y); one(pick); g.globalAlpha = 1;
  g.fillStyle = ink.text; g.beginPath(); g.moveTo(at(pick), h - TALLY - 9); g.lineTo(at(pick) - 5, h - TALLY - 1); g.lineTo(at(pick) + 5, h - TALLY - 1); g.fill();
  const most = Math.max(12, ...tally), wide = Math.max(2, Math.min(7, (w / Q) * 0.62)); tally.forEach((many, y) => { if (!many) return; g.fillStyle = good.has(y) ? ink.signal : ink.text; g.fillRect(at(y) - wide / 2, h - TALLY + 3, wide, Math.max(2, (many / most) * (TALLY - 5))); });
}
function drawStrip() { const g = strip.getContext("2d"), h = strip.clientHeight, wide = Math.max(1.5, ((size.w - 2 * pad()) / Q) * 0.58), set = new Set(marked); g.clearRect(0, 0, size.w, h); g.fillStyle = ink.text; for (let x = 0; x < Q; x++) { g.globalAlpha = set.has(x) ? 1 : 0.16; g.fillRect(at(x) - wide / 2, 0, wide, h); } g.globalAlpha = 1; }
let ideal, frame = 0;
// The arrows start out all pointing the same way, and then each takes its own turn.
function grow() { cancelAnimationFrame(frame); if (calm.matches || when === "now") { grown = 1; draw(); return; } const from = performance.now(); const tick = (now) => { const t = Math.max(0, Math.min(1, (now - from) / 1100)); grown = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; draw(); if (t < 1) frame = requestAnimationFrame(tick); }; grown = 0; frame = requestAnimationFrame(tick); }

/* ---------- the words ---------- */
const round = (n) => Array.from({ length: rhythm(n) }, (_, i) => left(n, i)).join(", ");
function told() {
  const { n, primes } = keyOf(lock), chance = parts[pick], out = finish(pick, n), { top, bottom, half } = out, name = when === "now" ? `step ${pick}` : `answer ${pick}`, head = came ? `It came out as ${name}.` : `${name[0].toUpperCase()}${name.slice(1)}`; let words;
  if (when === "now") { const rest = remainders(lock)[pick]; words = lock === "none" ? `It holds ${rest}, and that is all you learn.` : `Doubling 1 that many times and dividing by ${n} leaves ${rest}. ${pick && rest === 1 ? "That is luck, and it would do, because the rhythm has to go into that step a whole number of times. In a real key such steps are so rare that nobody will ever see one." : "You could have worked that out with a pencil, and it is all you get."}`; }
  else if (lock === "none") words = `${came ? "It means nothing" : `It would come out ${inHundred(chance)}, and mean nothing`}. Its arrows neither agree nor cancel. They wander, as they do for every other answer.`;
  else {
    const often = came ? "" : `It comes out ${inHundred(chance)}. `, near = `${pick} in ${Q} is ${pick / Q === top / bottom ? "" : "close to "}${top}/${bottom}`;
    words = out.won && bottom !== rhythm(n) ? `${often}${near}. The rhythm is ${rhythm(n)}, but ${bottom} steps come back to 1 as well. Halfway leaves ${half}, and the numbers either side share ${primes[0]} and ${primes[1]} with ${n}. The key is open.`
      : out.won ? `${often}${near}, so the rhythm is ${bottom}. Half of that is ${bottom / 2} steps, which leave ${half}. Take the numbers either side, ${half - 1} and ${half + 1}. They share ${primes[0]} and ${primes[1]} with ${n}, and ${primes[0]} times ${primes[1]} is ${n}. The key is open.`
      : out.why === "nothing" ? `${often}It is no use. Every arrow points the same way here whatever the rhythm is, so 0 says nothing about it. Look again.`
      : out.why === "round" ? `${often}${near}, and ${bottom} steps do come back to 1. But that is ${bottom / rhythm(n)} times round, so halfway leaves 1 as well, and that gives nothing away.`
      : out.why === "part" ? `${often}${near}. That is true but not enough, because ${(top * rhythm(n)) / bottom}/${rhythm(n)} looks just the same. Look again.`
      : `${often}${near}, but there is no rhythm of ${bottom}. ${chance < 1 / Q ? "Its arrows curl up into almost nothing, which is what should happen to a wrong answer." : SLIPS[slip][0] ? "It is a wrong answer that slips have let through." : "It is a near miss. Look again."}`;
  }
  $("told").replaceChildren(Object.assign(document.createElement("b"), { textContent: head }), Object.assign(document.createElement("span"), { textContent: words }));
  field.setAttribute("aria-valuenow", pick); field.setAttribute("aria-valuetext", `${name}, ${inHundred(chance)}`);
}
function sentence() {
  const { n, gates } = keyOf(lock), won = good.size ? [...good].reduce((sum, y) => sum + average[y], 0) : 0, lost = kept() < 0.02;
  $("crux").textContent = when === "now" ? "gives you one step, picked by chance" : lock === "none" ? "tells you nothing" : `gives the key away ${inHundred(won)}${lost ? ", as a guess would" : ""}`; $("crux").classList.toggle("is-calm", !good.size || lost);
  $("how").textContent = lock === "none" ? "These are the same 128 remainders as for 21, in an order drawn by lot. That is how a good cipher looks from outside." : `Double 1 again and again, keep what is left after dividing by ${n}, and you get ${round(n)}, then 1 again. That is a rhythm of ${rhythm(n)}, and it gives away the two primes inside an RSA key.`;
  $("run").textContent = when === "now" ? "" : lock === "none" ? "Slips make no difference here, as there is nothing to spoil." : `It takes ${say(gates)} operations. A run gets through them all without a slip ${SLIPS[slip][0] ? (kept() > 0.005 ? inHundred(kept()) : "hardly ever") : "every time"}.`;
  $("steps-say").textContent = lock === "none" ? "The 128 steps that it tries. The solid ones hold 1." : "The 128 steps that it tries. The solid ones leave 1."; $("field-say").textContent = when === "now" ? "The 128 steps, each as likely to be seen as the next" : "The 128 answers that it could give. Each has one arrow for every solid step, laid end to end. Pick one to read it.";
  $("marks").replaceChildren(...(when === "now" || lock === "none" ? [] : Array.from({ length: rhythm(n) }, (_, i) => { const mark = document.createElement("span"); mark.textContent = i ? `${i}/${rhythm(n)}` : "0"; mark.style.left = `${at((i * Q) / rhythm(n))}px`; return mark; })));
}
const count = () => { const won = [...good].reduce((sum, y) => sum + tally[y], 0); $("count").textContent = !looks ? "" : when === "now" || lock === "none" ? `${say(looks)} ${looks === 1 ? "look" : "looks"}, and nothing learned.` : `${won === 1 && looks === 1 ? "That one" : `Of ${say(looks)} ${looks === 1 ? "look" : "looks"}, ${say(won)}`} gave the key away.`; };
let average;
function all(moving) { begin(); ideal = chances(marked); average = chances(marked, kept()); sentence(); told(); count(); drawStrip(); if (moving) grow(); else { cancelAnimationFrame(frame); grown = 1; draw(); } }

/* ---------- moving about ---------- */
$("lock").addEventListener("change", (event) => { lock = event.target.value; pick = { 15: 32, 21: 21, none: 46 }[lock]; all(true); });
$("when").addEventListener("change", (event) => { when = event.target.value; all(true); });
$("slip").addEventListener("change", (event) => { slip = Number(event.target.value); all(false); });
const choose = (y) => { came = false; pick = Math.min(Q - 1, Math.max(0, y)); told(); draw(); };
const under = (event) => Math.round(((event.clientX - field.getBoundingClientRect().left - pad()) / (size.w - 2 * pad())) * (Q - 1));
field.addEventListener("pointermove", (event) => { if (!(event.movementX || event.movementY) || (event.pointerType !== "mouse" && !event.buttons)) return; const y = Math.min(Q - 1, Math.max(0, under(event))); if (y !== pick) choose(y); });
field.addEventListener("pointerdown", (event) => choose(under(event)));
field.addEventListener("keydown", (event) => { const to = { ArrowRight: pick + 1, ArrowUp: pick + 1, ArrowLeft: pick - 1, ArrowDown: pick - 1, Home: 0, End: Q - 1, PageUp: pick + 10, PageDown: pick - 10 }[event.key]; if (to === undefined) return; event.preventDefault(); choose(to); });
function look(times) { for (let i = 0; i < times; i++) { seed += 1; run(); pick = throwOf(parts); tally[pick] += 1; looks += 1; } came = true; told(); count(); cancelAnimationFrame(frame); grown = 1; draw(); }
$("look").addEventListener("click", () => look(1)); $("look-more").addEventListener("click", () => look(100));
document.addEventListener("click", (event) => {
  const ask = event.target.closest("[data-lock], [data-when], [data-slip], [data-pick]"); if (!ask) return; event.preventDefault(); const { dataset } = ask;
  lock = dataset.lock || "21"; when = dataset.when || "after"; slip = Number(dataset.slip || 0); pick = Number(dataset.pick || { 15: 32, 21: 21, none: 46 }[lock]); $("lock").value = lock; $("when").value = when; $("slip").value = slip;
  all(true); $("figure").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
});
const again = () => { measure(); drawStrip(); sentence(); draw(); };
new ResizeObserver(() => { if (field.clientWidth !== size.w || field.clientHeight !== size.h) again(); }).observe(field);
new MutationObserver(again).observe(document.body, { attributes: true, attributeFilter: ["class"] });
// A browser can put back what was chosen before the page was loaded again.
lock = $("lock").value = "21"; when = $("when").value = "after"; $("slip").value = slip;
measure(); all(false); document.body.classList.add("qt-ready");
// The page before this one had a view for each of these.
const moved = () => { const to = { one: "all", two: "all", share: "left-out", break: "figure", change: "do" }[location.hash.slice(1).split("-")[0]]; if (to && !$(location.hash.slice(1))) $(to).scrollIntoView(); };
window.addEventListener("hashchange", moved); moved();
new IntersectionObserver((seen, watch) => { if (seen.some((one) => one.isIntersecting)) { watch.disconnect(); grow(); } }, { threshold: 0.4 }).observe(field);

/* ---------- how this very page was sent ---------- */
// Cloudflare stands in front of this site and will say how the connection was made. It is asked for that and
// nothing else is kept. Anywhere else there is no such address, and the line stays out.
if (!/^(localhost|127\.)/.test(location.hostname)) fetch("/cdn-cgi/trace", { cache: "no-store" }).then((got) => (got.ok ? got.text() : "")).then((text) => {
  const kind = /^kex=(\w+)$/m.exec(text)?.[1]; if (!kind || kind === "none") return; const fresh = /MLKEM/i.test(kind);
  $("visit").textContent = fresh ? `Your visit to this page was one: your browser and ours agreed on ${kind} when you opened it.` : `This page came to you the old way, by ${kind}. Your browser may need an update, or something between us is opening the connection on the way.`; $("visit").hidden = false;
}).catch(() => {});
