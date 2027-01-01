// Certificates (/certificates/): the live figure. 106 cancelled certificates, a line for each, and which
// of them a program still lets in. The sums are in cancelled.js, and the reader further down in reader.js.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { LIMITS, WHY, count, did, line, unpack } from "./cancelled.js?v=ct16";
import { $, h, reader } from "./reader.js?v=ct16";

initTheme(); initSiteHeader(); initCommandPalette();

const calm = matchMedia("(prefers-reduced-motion: reduce)");
// #read-own is on the launcher, and the old page had an address for each of its examples.
const arrive = () => { if (/^#read-/.test(location.hash)) $("read").scrollIntoView(); };
const own = () => { if (location.hash === "#read-own" && $("read-which").value !== "own") { $("read-which").value = "own"; $("read-which").dispatchEvent(new Event("change")); } arrive(); };
window.addEventListener("hashchange", own); reader(); arrive();

const answer = await fetch(new URL("measured.json?v=ct16", import.meta.url)).then((got) => (got.ok ? got.json() : null)).catch(() => null);
if (!answer) { $("told").textContent = "The measurements did not arrive, so the drawing cannot be changed. Load this page again to get them."; document.body.classList.add("ct-ready"); throw new Error("certificates: measured.json did not arrive"); }
const file = unpack(answer), n = (many) => many.toLocaleString("en-GB"), short = (name) => name.split(/ \d|,/)[0];
const day = (time) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
let program = "chrome", step = 0, held = -1;

/* ---------- the words ---------- */
const HOW = {
  chrome: "Chrome does not ask anybody. It looks in a list that Google sends it. Of the seven that it refused, two were on the list and five came with a note from the site to say so.",
  edge: "Edge works like Chrome, with a list of its own. Ours was ten weeks old, and had none of these on it. The five it refused came with a note from the site to say so.",
  firefox: "Firefox is sent everything that has been cancelled, squeezed small and topped up twice a day. All of the ones it let in were issued in the three weeks or so before.",
  curl: "The curl that comes with Windows asks the authority about every certificate, and stops if there is no answer. One got past it all the same.",
  python: "Python does not look, unless whoever wrote the program tells it to.",
  node: "Node.js does not look, unless whoever wrote the program tells it to."
};
function say() {
  const limit = LIMITS[step], now = count(file, program, limit[0]), all = now.open.length;
  $("crux").textContent = `${all} of the ${now.judged}`; $("crux").classList.toggle("is-calm", !now.running);
  $("rest").textContent = all === 1 ? (now.running ? `It has ${n(now.days)} days left to run.` : "It would have run out by now.") : !now.over ? `Between them they have ${n(now.days)} days left to run.` : `At ${limit[1]}, ${now.over} of those would have run out already, leaving ${n(now.days)} days between the rest.`;
  $("how").textContent = HOW[program]; $("much").textContent = `${limit[1][0].toUpperCase()}${limit[1].slice(1)}: ${limit[2]}.`; $("limit").setAttribute("aria-valuetext", limit[1]);
}

/* ---------- the drawing: the builder put a line there for each ---------- */
const rows = [...document.querySelectorAll("#lines g")], frame = $("lines");
function draw() {
  file.pages.forEach((page, i) => {
    const { from, past, ahead, now } = line(file, page, LIMITS[step][0]), mark = did(file, page, program), [was, will] = rows[i].children;
    rows[i].setAttribute("class", `is-${mark}`); was.setAttribute("x", from); was.setAttribute("width", past); will.setAttribute("x", now); will.setAttribute("width", ahead);
  });
  say(); if (held >= 0) tell(held);
}
function tell(i) {
  held = i; const page = file.pages[i]; rows.forEach((row, k) => row.classList.toggle("is-held", k === i));
  const by = (mark) => file.programs.filter(([id]) => did(file, page, id) === mark).map(([, name]) => short(name)), same = day(page.from) === day(page.off);
  const open = by("o"), refused = by("r"), other = by("x");
  $("told").replaceChildren(h("b", {}, page.by), h("span", {}, `${same ? `Issued and cancelled on ${day(page.off)}` : `Issued on ${day(page.from)}, cancelled on ${day(page.off)}`}. ${WHY[page.why]}. It runs until ${day(page.to)}.`), h("span", {}, [open.length ? `Let in by ${list(open)}.` : "", refused.length ? `Refused by ${list(refused)}.` : "", other.length ? `Not judged by ${list(other)}.` : ""].filter(Boolean).join(" ")), h("a", { href: page.url, target: "_blank", rel: "noopener noreferrer" }, "Try it in your own browser"));
  frame.setAttribute("aria-valuenow", i + 1); frame.setAttribute("aria-valuetext", `${page.by}, ${did(file, page, program) === "o" ? "let in" : "refused"}, runs until ${day(page.to)}`);
}
const under = (event) => { const box = frame.getBoundingClientRect(); return Math.min(rows.length - 1, Math.max(0, Math.floor(((event.clientY - box.top) / box.height) * rows.length))); };
let pinned = false;
frame.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse" || pinned || !(event.movementX || event.movementY)) return; const i = under(event); if (i !== held) tell(i); });
// A press keeps one, so that the mouse can get to its link. Pressing it again lets go.
frame.addEventListener("click", (event) => { const i = under(event); pinned = !(pinned && i === held); frame.classList.toggle("is-pinned", pinned); tell(i); });
frame.addEventListener("keydown", (event) => { const to = { ArrowDown: held + 1, ArrowRight: held + 1, ArrowUp: held - 1, ArrowLeft: held - 1, Home: 0, End: rows.length - 1, PageDown: held + 10, PageUp: held - 10 }[event.key]; if (to === undefined) return; event.preventDefault(); pinned = true; frame.classList.add("is-pinned"); tell(Math.min(rows.length - 1, Math.max(0, to))); });

/* ---------- moving about ---------- */
$("with").addEventListener("change", (event) => { program = event.target.value; draw(); });
$("limit").addEventListener("input", () => { step = Number($("limit").value); draw(); });
document.addEventListener("click", (event) => {
  const ask = event.target.closest("[data-with], [data-limit], [data-one]"); if (!ask) return; const { dataset } = ask;
  if (dataset.with) $("with").value = program = dataset.with; if (dataset.limit) $("limit").value = step = Number(dataset.limit);
  if ("one" in dataset) { held = file.pages.findIndex((page) => page.url === file.slip.url); pinned = true; frame.classList.add("is-pinned"); }
  draw(); $("figure").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
});
$("with").value = program; $("limit").value = step; draw(); document.body.classList.add("ct-ready");
