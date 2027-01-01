// Outbreaks (/outbreaks/): one screen, one exhibit at a time. The stories are
// in the page already; this shows one of them, runs its exhibit on the screen
// and remembers which outbreaks the visitor has stopped.
import { initCommandPalette } from "../js/command-palette.js?v=search29";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { initHeroDither } from "../js/hero-dither.js?v=276fa973-idle";
import { Screen } from "./pixels.js?v=ob23";
import { readStopped } from "./model.js?v=ob23";
import { EXHIBITS } from "./exhibits.js?v=ob23";

const STORE = "outbreaks:v1";
const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, text = "") => Object.assign(document.createElement(tag), props, text ? { textContent: text } : {});
const ids = Object.keys(EXHIBITS);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const canvas = $("ob-screen");
const buttons = $("ob-buttons");
const said = $("ob-said");

/* ---------- what has been stopped ---------- */
const read = () => { try { return readStopped(JSON.parse(localStorage.getItem(STORE)), ids); } catch { return []; } };
let stopped = read();
const drawStopped = () => {
  for (const link of document.querySelectorAll("[data-exhibit-link]")) {
    const done = stopped.includes(link.dataset.exhibitLink);
    link.classList.toggle("is-stopped", done);
    link.querySelector(".ob-mark").textContent = done ? "Stopped" : "";
  }
  $("ob-count").textContent = stopped.length === ids.length ? "All 12 stopped" : `${stopped.length} of ${ids.length} stopped`;
};
const markStopped = (id) => {
  stopped = readStopped({ stopped: [...read(), ...stopped, id] }, ids); // another tab may have added some
  try { localStorage.setItem(STORE, JSON.stringify({ stopped })); } catch { /* private window: this visit only */ }
  drawStopped();
};

/* ---------- the siren, off until asked for ---------- */
const sound = {
  on: false, context: null, tone: null,
  set(on) { this.on = on; if (!on) this.stop(); },
  siren() {
    this.stop();
    if (!this.on) return;
    this.context ??= new AudioContext();
    void this.context.resume();
    const tone = this.tone = this.context.createOscillator();
    const volume = this.context.createGain();
    volume.gain.value = 0.03;
    tone.type = "square";
    const now = this.context.currentTime;
    for (let i = 0; i < 12; i++) tone.frequency.setValueAtTime(i % 2 ? 660 : 880, now + i * 0.4);
    tone.connect(volume).connect(this.context.destination);
    tone.start(); tone.stop(now + 4.6);
  },
  stop() { try { this.tone?.stop(); } catch { /* already finished */ } this.tone = null; }
};

/* ---------- the stage an exhibit plays on ---------- */
// Worked out from where the page is now: scrollIntoView overshoots when the
// page is still gliding to an exhibit named in the address.
const toExhibits = () => {
  const section = $("outbreaks");
  const top = scrollY + section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop);
  scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
};
// Bring the whole screen into the window when something starts on it.
const toScreen = () => {
  const { top, bottom } = canvas.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) toExhibits();
};

let current = null; // { id, end }
let putBack = null; // set while the page's own letters are on the floor

const stageFor = (id) => {
  let step = null; let begun = false; let frame = 0; let timer = 0; let last = 0; let over = false; let screen = null;
  const pause = () => { cancelAnimationFrame(frame); clearTimeout(timer); frame = timer = 0; };
  const next = () => {
    if (over || !step || document.hidden) return;
    // With reduced motion the exhibit moves in steps, twice a second.
    if (calm.matches) timer = setTimeout(() => tick(performance.now()), 500);
    else frame = requestAnimationFrame(tick);
  };
  const tick = (now) => {
    const running = step;
    const most = calm.matches ? 0.5 : 0.05;
    const dt = Math.min(most, Math.max(0, (now - last) / 1000));
    last = now;
    const more = running?.(dt);
    if (step !== running) return; // the exhibit started something else
    if (!more) step = null;
    next();
  };
  const wake = () => { pause(); last = performance.now(); next(); };
  document.addEventListener("visibilitychange", wake);

  const stage = {
    wide: canvas.clientWidth >= 560,
    random: Math.random,
    sound,
    screen: (columns) => screen = new Screen(columns),
    show: () => screen.show(canvas),
    run: (fn) => { step = fn; wake(); },
    halt: () => { step = null; pause(); },
    say: (text) => { said.textContent = text; },
    actions: (list) => {
      const had = buttons.contains(document.activeElement);
      const drawn = list.map(({ label, run, stops, toggle }) => {
        const button = make("button", { type: "button", className: `action ${stops ? "secondary ob-stop" : toggle === undefined ? "primary" : "secondary"}` }, label);
        if (toggle !== undefined) button.setAttribute("aria-pressed", String(toggle));
        button.addEventListener("click", () => {
          if (toggle === undefined) { begun = true; run(); toScreen(); return; }
          const on = button.getAttribute("aria-pressed") !== "true";
          button.setAttribute("aria-pressed", String(on));
          run(on);
        });
        return button;
      });
      const extra = [];
      if (id === "cascade" && !calm.matches && document.body.checkVisibility) {
        const loose = make("button", { type: "button", className: "action secondary" }, "Let it loose on this page");
        loose.addEventListener("click", onThisPage);
        extra.push(loose);
      }
      const again = make("button", { type: "button", className: "action secondary ob-again" }, "Start again");
      again.addEventListener("click", () => open(id, { focus: true }));
      buttons.replaceChildren(...drawn, ...extra, ...(begun ? [again] : []));
      if (had) buttons.querySelector("button")?.focus({ preventScroll: true });
    },
    stopped: () => markStopped(id)
  };
  return { stage, end: () => { over = true; pause(); sound.stop(); document.removeEventListener("visibilitychange", wake); } };
};

const open = (id, { focus = false } = {}) => {
  current?.end();
  const { stage, end } = stageFor(id);
  current = { id, end };
  for (const article of document.querySelectorAll(".ob-exhibit")) article.hidden = article.id !== id;
  for (const link of document.querySelectorAll("[data-exhibit-link]")) {
    if (link.dataset.exhibitLink === id) {
      link.setAttribute("aria-current", "true");
      const list = link.closest("ol");
      list.scrollTo({ left: link.parentElement.offsetLeft - (list.clientWidth - link.offsetWidth) / 2 });
    } else link.removeAttribute("aria-current");
  }
  const article = $(id);
  canvas.setAttribute("aria-label", article.dataset.screen);
  document.title = `${article.querySelector("h2").textContent}: Outbreaks | Paracausal Telemetry`;
  EXHIBITS[id](stage);
  if (focus) buttons.querySelector("button")?.focus({ preventScroll: true });
};

/* ---------- Cascade on the page itself ---------- */
async function onThisPage() {
  if (putBack) return;
  const { letLoose } = await import("./page-fall.js?v=ob23");
  const button = make("button", { type: "button", className: "action primary ob-putback" }, "Put the letters back");
  const from = document.activeElement;
  const restore = (how) => { if (putBack) { putBack(how); putBack = null; } };
  const onScroll = () => restore("now");
  const onKey = (event) => { if (event.key === "Escape") restore(); };
  putBack = letLoose({ done: () => {
    button.remove();
    removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); removeEventListener("keydown", onKey); removeEventListener("pagehide", onScroll);
    putBack = null;
    from?.focus?.({ preventScroll: true });
  } });
  button.addEventListener("click", () => restore());
  document.body.append(button);
  button.focus({ preventScroll: true });
  addEventListener("scroll", onScroll); addEventListener("resize", onScroll); addEventListener("keydown", onKey); addEventListener("pagehide", onScroll);
}

/* ---------- moving between exhibits ---------- */
const wanted = () => { const id = decodeURIComponent(location.hash.slice(1)); return ids.includes(id) ? id : null; };
const go = (id, { scroll = true } = {}) => {
  if (id !== wanted()) history.pushState(null, "", `#${id}`);
  open(id);
  const top = $("outbreaks").getBoundingClientRect().top;
  if (scroll && (top < 0 || top > innerHeight * 0.45)) toExhibits();
};

initTheme();
initSiteHeader();
initCommandPalette();
initHeroDither();
document.body.classList.add("ob-ready");

document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[data-go]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault();
  go(link.dataset.go);
});
addEventListener("popstate", () => { const id = wanted(); if (id && id !== current?.id) open(id); });
addEventListener("hashchange", () => { const id = wanted(); if (id && id !== current?.id) open(id); });
addEventListener("storage", () => { stopped = read(); drawStopped(); });

drawStopped();
open(wanted() ?? ids[0]);
