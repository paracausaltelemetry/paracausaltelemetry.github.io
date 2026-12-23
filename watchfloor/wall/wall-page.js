// The wall screen (/watchfloor/wall/): Watchfloor's lists, one view at a time,
// for a monitor nobody is typing at. What to show is worked out in
// wall-model.js and the squares are drawn by squares.js. Text from outside is
// only ever set as text, never as HTML.
import { initTheme } from "../../js/theme.js?v=276fa973";
import { byMonth, inStack, longDate, productOf } from "../model.js?v=wf3";
import { STORE, catchUp, indexLists, loadLists, make, out, readMemory } from "../shared.js?v=wf3";
import { PER_PAGE, added, ago, bars, flawOf, freshness, group, latest, makers, monthsSay, nextHeadline, pile, say, shorten, stackFrom, stackLine, stackNews, stackTo, views } from "./wall-model.js?v=wall1";
import { Squares } from "./squares.js?v=wall1";

const SEEN = "watchfloor-wall:v1";
const REFRESH = 10 * 60 * 1000; // the lists change every three hours, and an unchanged one costs nothing to ask for
const DAY = 24 * 60 * 60 * 1000;
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wall = $("wall"); const stage = $("wall-view"); const strip = $("wall-strip");
const now = () => new Date().toISOString();

let data = null; let news = null; let groups = [];
let queue = []; let place = -1; let round = 0; let headline = 0; let alerts = [];
let current = null; let elapsed = 0; let paused = false; let trouble = false;
let loadedAt = 0;

/* ---------- the reader's stack, and what they have already seen ---------- */
const linked = () => stackFrom(location.hash);
const stack = () => linked() ?? readMemory().stack;
const readSeen = () => { try { const { seen } = JSON.parse(localStorage.getItem(SEEN)); return Array.isArray(seen) ? seen : []; } catch { return []; } };
let seen = readSeen();

/* ---------- squares ---------- */
const squares = new Squares($("wall-squares"), calm);
const recolour = () => squares.recolour(getComputedStyle(wall));
// The plot is an empty box in the view, so the stylesheet decides where the squares go.
const boxOf = (plot) => { const a = plot.getBoundingClientRect(); const b = $("wall-squares").getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, width: a.width, height: a.height }; };
const oldestFirst = () => [...data.kev.entries].reverse();

const drawPile = (plot, toneOf, labels = true) => {
  const box = boxOf(plot); const entries = oldestFirst(); const { places } = pile(entries.length, box.width, box.height);
  const put = new Map(entries.map((e, i) => { const tone = toneOf(e); const grow = tone === "now" || tone === "yours" ? places[i].size * 0.16 : 0; return [e.id, { x: box.x + places[i].x - grow, y: box.y + places[i].y - grow, size: places[i].size + grow * 2, tone }]; }));
  if (labels) {
    let last = -Infinity;
    plot.replaceChildren(...entries.flatMap((e, i) => {
      const year = e.added.slice(0, 4); if (i && entries[i - 1].added.slice(0, 4) === year) return [];
      if (places[i].x - last < Math.max(box.width * 0.045, 36)) return []; // no room for a label
      last = places[i].x; return [make("span", { class: "wall-year", style: `left:${places[i].x}px`, text: year })];
    }));
  }
  return put;
};
const drawBars = (plot, lists, upright, toneOf, label) => {
  const box = boxOf(plot); const drawn = bars(lists.map((ids) => ids.length), box.width, box.height, upright); const put = new Map();
  drawn.forEach((bar, g) => bar.places.forEach((p, i) => put.set(lists[g][i], { x: box.x + p.x, y: box.y + p.y, size: p.size, tone: toneOf(g) })));
  plot.replaceChildren(...drawn.flatMap((bar, g) => label(bar, g)));
  return put;
};

/* ---------- the views ---------- */
const tag = (text = "In your stack") => make("span", { class: "wall-tag", text });
const sizeOf = (name) => (name.length <= 12 ? 9 : name.length <= 20 ? 7.6 : name.length <= 34 ? 6 : 4.6);
const plotBox = () => make("div", { class: "wall-plot", "aria-hidden": "true" });
const title = (text, props = {}) => make("h2", { class: "wall-title", ...props, text });

const flawText = (g, when) => {
  const [first] = g.entries; const single = g.entries.length === 1;
  const ids = g.entries.slice(0, 3).map((e) => e.id); const more = g.entries.length - ids.length;
  return make("div", { class: "wall-text" },
    make("p", { class: "wall-when" }, when, g.yours ? tag() : null),
    make("h2", { class: "wall-name", style: `--size:${sizeOf(g.name)}` }, make("a", { href: single ? `/watchfloor/?cve=${first.id}` : `/watchfloor/?q=${encodeURIComponent(first.product)}`, target: "_blank", text: g.name })),
    make("p", { class: "wall-flaw", text: say(g) }),
    single && first.text ? make("p", { class: "wall-more", text: shorten(first.text, 230) }) : null,
    make("ul", { class: "wall-facts" }, make("li", { class: "wall-id", text: `${ids.join(", ")}${more > 0 ? ` and ${more} more` : ""}` }), g.due ? make("li", { text: `US agencies must fix it by ${longDate(g.due, { day: "numeric", month: "long" })}` }) : null, g.ransom ? make("li", { text: "Used by ransomware groups" }) : null));
};

// Take lines off the end until the list clears the squares, and leaves them some room.
const fit = (list, plot) => { while (list.children.length > 1 && (list.lastElementChild.getBoundingClientRect().bottom > plot.getBoundingClientRect().top - 8 || plot.clientHeight < innerHeight * 0.05)) list.lastElementChild.remove(); };

const DRAW = {
  flaw: ({ group: g }) => {
    const plot = plotBox(); const ids = new Set(g.entries.map((e) => e.id));
    stage.replaceChildren(flawText(g, `Added ${ago(g.added, now())}`), plot);
    return () => drawPile(plot, (e) => (ids.has(e.id) ? (g.yours ? "yours" : "now") : "plain"));
  },
  alert: ({ group: g, item, test }) => {
    const plot = plotBox(); const ids = new Set(g ? g.entries.map((e) => e.id) : []);
    const when = test ? "This is a test" : g ? "Just added to CISA's list" : "New critical";
    stage.replaceChildren(g ? flawText(g, when) : make("div", { class: "wall-text" }, make("p", { class: "wall-when" }, when, tag()), make("h2", { class: "wall-name", style: `--size:${sizeOf(shorten(item.name, 60))}` }, make("a", { href: `/watchfloor/?cve=${item.id}`, target: "_blank", text: shorten(item.name, 60) })), make("p", { class: "wall-flaw", text: item.what }), make("ul", { class: "wall-facts" }, make("li", { class: "wall-id", text: item.id }))), plot);
    return () => drawPile(plot, (e) => (ids.has(e.id) ? "now" : "plain"));
  },
  reports: () => {
    const plot = plotBox(); const mine = stack(); const shown = data.latest.reports.slice(headline, headline + PER_PAGE);
    const list = make("ul", { class: "wall-reports" }, shown.map((r) => make("li", {}, make("p", { class: "wall-from" }, make("strong", { text: data.latest.sources[r.source] ?? r.source }), ` ${ago(r.date, now())}`), make("p", { class: "wall-head" }, out(r.url, shorten(r.title, 130)), inStack(r, mine) ? tag() : null))));
    stage.replaceChildren(title("Latest research"), list, plot); fit(list, plot);
    headline = nextHeadline(headline, list.children.length, data.latest.reports.length);
    return () => drawPile(plot, () => "dim", false);
  },
  months: () => {
    const plot = plotBox(); const months = byMonth(data.kev.entries, now()); const { title: heading, note } = monthsSay(months);
    const lists = months.map((m) => oldestFirst().filter((e) => e.added.startsWith(m.month)).map((e) => e.id));
    stage.replaceChildren(title(heading), make("p", { class: "wall-note", text: note }), plot);
    return () => drawBars(plot, lists, true, (g) => (g === 11 ? "now" : "plain"), (bar, g) => [
      make("span", { class: "wall-count is-top", style: `left:${bar.middle}px;bottom:${bar.end}px`, text: String(lists[g].length) }),
      make("span", { class: "wall-label is-under", style: `left:${bar.middle}px`, text: longDate(`${months[g].month}-01`, { month: "short" }) })]);
  },
  makers: () => {
    const plot = plotBox(); const { rows, total } = makers(data.kev.entries, now()); const mine = stack();
    const yours = rows.map((r) => inStack({ vendor: r.name, product: "" }, mine));
    stage.replaceChildren(title(`${rows[0].name} leads the list`), make("p", { class: "wall-note", text: `${rows[0].ids.length} of the ${total} flaws added in the last 12 months are in its products.` }), plot);
    return () => drawBars(plot, rows.map((r) => r.ids), false, (g) => (yours[g] ? "yours" : g ? "plain" : "now"), (bar, g) => [
      make("span", { class: "wall-label is-side", style: `top:${bar.middle}px`, text: shorten(rows[g].name, 22) }),
      make("span", { class: "wall-count is-end", style: `top:${bar.middle}px;left:${bar.end}px`, text: String(rows[g].ids.length) })]);
  },
  stack: () => {
    const plot = plotBox(); let list = null; const all = new Set(news.all); const fresh = news.items.filter((item) => item.kind !== "report" && Date.parse(now()) - Date.parse(item.date) < 7 * DAY);
    // One line for each product and day, the most serious first.
    const lines = []; for (const item of news.items) { const same = lines.find((l) => l.name === item.name && l.date === item.date && l.kind === item.kind); if (same) same.count += 1; else lines.push({ ...item, count: 1 }); }
    const what = { attack: "Under attack", critical: "New critical", report: "Report" };
    stage.replaceChildren(title(fresh.length ? `${fresh.length} new this week in your stack` : "Nothing new this week in your stack"),
      lines.length ? list = make("ul", { class: "wall-reports is-stack" }, lines.slice(0, 4).map((l) => make("li", {}, make("p", { class: "wall-from" }, make("strong", { text: what[l.kind] }), ` ${ago(l.date, now())}`), make("p", { class: "wall-head" }, l.url ? out(l.url, shorten(l.name, 110)) : make("a", { href: l.count > 1 ? `/watchfloor/?q=${encodeURIComponent(l.name)}` : `/watchfloor/?cve=${l.id}`, target: "_blank", text: shorten(l.name, 70) }), make("span", { class: "wall-what", text: l.count > 1 ? `${l.count} flaws` : l.what }))))) : make("p", { class: "wall-note", text: "Nothing in the last 30 days either." }),
      make("p", { class: "wall-key", text: all.size ? `The red squares are yours: ${all.size.toLocaleString("en-GB")} of ${data.kev.entries.length.toLocaleString("en-GB")}.` : "None of these squares are yours." }), plot);
    if (list) fit(list, plot);
    return () => drawPile(plot, (e) => (all.has(e.id) ? "yours" : "dim"));
  }
};

const NUDGE = [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // moves the page a hair each round, to spare the screen
let arrangeAgain = null;
const show = (view, { cut = false } = {}) => {
  current = view; elapsed = 0;
  wall.dataset.view = view.kind; wall.toggleAttribute("data-alarm", view.kind === "alert" && Boolean(view.group?.yours || view.item || view.test));
  const [x, y] = NUDGE[round % NUDGE.length]; wall.style.setProperty("--nudge-x", x); wall.style.setProperty("--nudge-y", y);
  recolour();
  arrangeAgain = DRAW[view.kind](view);
  squares.sweep = calm.matches ? null : 0; squares.ping = view.kind === "flaw" || view.kind === "alert";
  squares.arrange(arrangeAgain(), { cut });
};
const refill = () => { queue = views({ groups, reports: data.latest.reports.length, stacked: Boolean(news), round }); };
const step = (by) => {
  if (!data) return;
  if (by > 0 && alerts.length) { show(alerts.shift()); return; }
  place += by;
  if (place >= queue.length) { place = 0; round += 1; refill(); }
  if (place < 0) { round = Math.max(0, round - 1); refill(); place = queue.length - 1; }
  show(queue[place]);
};

/* ---------- the edges: clock, state and the stack bar ---------- */
const clock = (date) => date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const drawEdges = () => {
  const at = new Date();
  $("wall-time").textContent = clock(at); $("wall-time").dateTime = at.toISOString();
  $("wall-date").textContent = at.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  $("wall-utc").textContent = at.getTimezoneOffset() ? `${at.toISOString().slice(11, 16)} UTC` : "";
  if (!data) return;
  const { late, hours } = freshness(data.kev.checked, now());
  $("wall-total").textContent = `${data.kev.entries.length.toLocaleString("en-GB")} exploited flaws, one square each`;
  $("wall-checked").textContent = paused ? "Paused" : late ? `Not checked for ${hours} hours` : trouble ? `Offline since ${clock(new Date(loadedAt))}` : `Checked at ${clock(new Date(data.kev.checked))}`;
  $("wall-checked").classList.toggle("is-late", !paused && (late || trouble));
};
const drawStrip = () => {
  strip.hidden = !news;
  $("wall-seen").hidden = !news?.hits.length; $("wall-set").hidden = Boolean(linked() ?? readMemory().stack.length);
  if (!news) { strip.replaceChildren(); return; }
  const line = stackLine(news, now());
  strip.toggleAttribute("data-hit", line.hit);
  const text = `${line.title} ${line.text}`; if (strip.textContent !== text) strip.replaceChildren(make("strong", { text: line.title }), " ", make("span", { text: line.text }));
};

/* ---------- getting and refreshing the lists ---------- */
const workOut = () => {
  indexLists(data);
  const mine = stack(); groups = latest(data.kev.entries, mine, now());
  news = stackNews(data, mine, now(), seen); refill(); drawStrip(); drawEdges();
};
const refresh = async () => {
  try {
    const lists = await loadLists(); lists.kev = (await catchUp(lists.kev)) ?? lists.kev;
    trouble = false; loadedAt = Date.now();
    // A copy can lag behind what is already on the screen: never go back in time.
    if (data && Date.parse(lists.kev.checked) <= Date.parse(data.kev.checked)) { workOut(); return; }
    const before = data; data = lists; workOut();
    if (!before) return;
    const mine = stack(); const arrived = group(added(before.kev.entries, data.kev.entries), mine).sort((a, b) => b.yours - a.yours);
    const newIds = new Set(added(before.latest.criticals, data.latest.criticals).map((e) => e.id));
    alerts = [...arrived.map((g) => ({ kind: "alert", group: g, seconds: g.yours ? 25 : 15 })), ...(news?.items ?? []).filter((item) => item.kind === "critical" && newIds.has(item.id)).map((item) => ({ kind: "alert", item, seconds: 25 }))].slice(0, 4);
    if (alerts.length) { chime(alerts.some((a) => a.item || a.group.yours)); place = -1; if (!paused) step(1); }
  } catch { trouble = Boolean(data); if (!data) $("wall-loading").textContent = "The lists could not be loaded. Trying again in a minute."; drawEdges(); }
};

/* ---------- sound, off until asked for ---------- */
let audio = null; let sounding = false;
const chime = (urgent = false) => {
  if (!sounding || !audio) return;
  const notes = urgent ? [659, 880, 659, 880, 1047] : [659, 880];
  notes.forEach((pitch, i) => {
    const tone = audio.createOscillator(); const volume = audio.createGain(); const at = audio.currentTime + i * 0.2;
    tone.frequency.value = pitch; volume.gain.setValueAtTime(0, at); volume.gain.linearRampToValueAtTime(0.12, at + 0.02); volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    tone.connect(volume).connect(audio.destination); tone.start(at); tone.stop(at + 0.6);
  });
};

/* ---------- controls: there when somebody moves, gone when they stop ---------- */
let sleepAt = 0;
const wake = (time = 4000) => { document.body.classList.add("is-awake"); clearTimeout(sleepAt); sleepAt = setTimeout(() => { if (!$("wall-controls").matches(":focus-within") || !document.activeElement?.matches(":focus-visible")) document.body.classList.remove("is-awake"); else wake(); }, time); };
const pause = (on) => { paused = on; $("wall-pause").textContent = on ? "Play" : "Pause"; wall.toggleAttribute("data-paused", on); drawEdges(); };
const markSeen = () => {
  if (!news?.hits.length) return;
  seen = [...new Set([...news.hits.map((item) => item.id), ...readSeen()])].slice(0, 500);
  try { localStorage.setItem(SEEN, JSON.stringify({ seen })); } catch { /* private window: until it closes */ }
  news = stackNews(data, stack(), now(), seen); drawStrip();
};
const ACTIONS = {
  back: () => step(-1), next: () => step(1), pause: () => pause(!paused), seen: markSeen,
  full: () => { if (!document.fullscreenEnabled) return; if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); },
  sound: () => { sounding = !sounding; if (sounding) { audio ??= new AudioContext(); void audio.resume(); chime(); } $("wall-sound").setAttribute("aria-pressed", String(sounding)); },
  test: () => { if (!data) return; const [g] = groups; alerts.unshift({ kind: "alert", group: { ...g, yours: true }, test: true, seconds: 12 }); chime(true); step(1); },
  copy: async () => { const button = $("wall-copy"); try { await navigator.clipboard.writeText(`${location.origin}/watchfloor/wall/${stackTo(stack())}`); button.textContent = "Copied"; } catch { button.textContent = "Could not copy"; } setTimeout(() => { button.textContent = "Copy link"; }, 1800); }
};
const KEYS = { ArrowLeft: "back", ArrowRight: "next", " ": "pause", f: "full", s: "sound", m: "seen" };
$("wall-controls").addEventListener("click", (event) => { const name = event.target.closest("[data-act]")?.dataset.act; if (name) ACTIONS[name](); wake(); });
document.addEventListener("keydown", (event) => {
  wake();
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const name = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!name || (event.key === " " && event.target.closest?.("a, button"))) return;
  event.preventDefault(); ACTIONS[name]();
});
for (const kind of ["pointermove", "pointerdown", "focusin"]) document.addEventListener(kind, () => wake());
document.addEventListener("fullscreenchange", () => { $("wall-full").textContent = document.fullscreenElement ? "Leave full screen" : "Full screen"; });
$("wall-full").hidden = !document.fullscreenEnabled;

/* ---------- keep going all day ---------- */
let lock = null;
const stayOn = async () => { if (document.hidden || (lock && !lock.released)) return; try { lock = await navigator.wakeLock.request("screen"); } catch { /* not supported, or the battery is low */ } };
let ticked = performance.now(); let minute = "";
setInterval(() => {
  const at = performance.now(); const passed = Math.min(1, (at - ticked) / 1000); ticked = at;
  const time = clock(new Date()); if (time !== minute) { minute = time; drawEdges(); }
  if (!current || paused || document.hidden) return;
  elapsed += passed;
  if (squares.sweep !== null) squares.sweep = Math.min(1, elapsed / current.seconds);
  if (elapsed >= current.seconds) step(1);
}, 100);
const opened = Date.now();
const check = async () => {
  await refresh(); if (data && !current) begin();
  // After a day, pick up any new version of the page, unless that would close full screen or lose the sound.
  if (Date.now() - opened > DAY && !document.fullscreenElement && !sounding && !trouble) try { if ((await fetch(location.pathname, { cache: "reload" })).ok) location.reload(); } catch { /* offline: tomorrow will do */ }
};
const begin = () => { $("wall-loading")?.remove(); place = -1; step(1); };
// Every ten minutes, or every minute until the lists first arrive.
const keepChecking = () => setTimeout(async () => { await check(); keepChecking(); }, data ? REFRESH : 60_000);
document.addEventListener("visibilitychange", () => { void stayOn(); if (!document.hidden && data && Date.now() - loadedAt > REFRESH) void check(); });
const restack = () => { if (!data) return; seen = readSeen(); workOut(); if (current && current.kind !== "alert") { place = -1; step(1); } };
addEventListener("storage", (event) => { if (event.key === STORE || event.key === SEEN || event.key === null) restack(); });
addEventListener("hashchange", restack);
let sizing = 0;
addEventListener("resize", () => { clearTimeout(sizing); sizing = setTimeout(() => { squares.resize(); if (current) squares.arrange(arrangeAgain(), { cut: true }); }, 120); });
new MutationObserver(() => { recolour(); squares.wake(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

initTheme(); drawEdges(); wake(9000); void stayOn();
await document.fonts.ready;
await check();
keepChecking();
