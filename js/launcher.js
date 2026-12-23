// The homepage launcher: one panel at a time, with progress read from what
// Breakpoint, Operation Heatmap and Outbreaks already save in this browser. The markup
// comes from scripts/lib/launcher.mjs and works as plain links without this.
const DATA = "/breakpoint/launcher.json?v=bp9";

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

const trackProgress = (levels, solved) => {
  // Carry on from the furthest level solved: levels added earlier in a track do not send anyone back.
  const reached = levels.findLastIndex(([id]) => solved[id]);
  const next = levels.slice(reached + 1).find(([id]) => !solved[id]) ?? levels.find(([id]) => !solved[id]);
  return {
    done: levels.filter(([id]) => solved[id]).length,
    total: levels.length,
    next: next && { title: next[1], href: `/breakpoint/#${next[0]}` }
  };
};

// A Heatmap answer counts once the saved text is the text that was confirmed,
// the same test activity/quiz.js uses. The stash bonus is outside the total.
const heatmapProgress = (parts) => {
  const counts = parts.map(({ key }) => {
    const saved = read(key, {});
    if (Array.isArray(saved)) return saved.length ? 1 : 0;
    const { state = {}, done = {} } = saved;
    return Object.keys(done).filter((id) => id !== "bonus" && done[id] === state[id]).length;
  });
  const open = parts.findIndex((part, i) => counts[i] < part.total);
  return {
    done: counts.reduce((a, b) => a + b, 0),
    total: parts.reduce((a, part) => a + part.total, 0),
    next: open < 0 ? undefined : { title: `Part ${open + 1}, ${parts[open].title}`, href: `/activity/#part-${open + 1}` }
  };
};

// A level of ports bingo is done once its card has been filled.
const BINGO = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"], ["expert", "Expert"]];
const bingoProgress = (won) => {
  const next = BINGO.find(([id]) => !won[id]);
  return { done: BINGO.filter(([id]) => won[id]).length, total: BINGO.length, next: next && { title: next[1], href: `/breakpoint/bingo/#${next[0]}` } };
};

// The next outbreak is the first, by year, that has not been stopped.
const outbreakProgress = (exhibits, stopped) => {
  const next = exhibits.find(([id]) => !stopped.includes(id));
  return { done: exhibits.filter(([id]) => stopped.includes(id)).length, total: exhibits.length, next: next && { title: next[1], href: `/outbreaks/#${next[0]}` } };
};

export function initLauncher() {
  const root = document.getElementById("launcher");
  if (!root) return;
  const list = root.querySelector(".launch-list");
  const tabs = [...list.querySelectorAll("a")]; // both groups: the arrow keys run from one into the other
  const panelOf = (tab) => document.getElementById(tab.hash.slice(1));

  const select = (tab, focus = false) => {
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute("aria-selected", String(on));
      other.tabIndex = on ? 0 : -1;
      panelOf(other).classList.toggle("is-active", on);
    }
    if (focus) tab.focus();
  };

  for (const group of list.querySelectorAll(".launch-group")) {
    group.setAttribute("role", "tablist");
    group.setAttribute("aria-orientation", "vertical");
  }
  for (const tab of tabs) {
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", tab.hash.slice(1));
    panelOf(tab).setAttribute("role", "tabpanel");
    tab.addEventListener("click", (event) => { event.preventDefault(); select(tab); });
  }
  list.addEventListener("keydown", (event) => {
    const at = tabs.indexOf(document.activeElement);
    if (at < 0) return;
    const to = {
      ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1,
      Home: 0, End: tabs.length - 1, " ": at
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    select(tabs[(to + tabs.length) % tabs.length], true);
  });

  const paint = (id, { done, total, next }) => {
    const tab = tabs.find((t) => t.dataset.launch === id);
    if (!tab) return;
    const panel = panelOf(tab);
    const { unit } = tab.dataset;
    const go = panel.querySelector("[data-go]");
    go.dataset.start ??= go.getAttribute("href");
    tab.querySelector(".launch-count").textContent = done ? `${done}/${total}` : `${total} ${unit}`;
    panel.querySelector(".launch-bar").style.setProperty("--done", done / total);
    panel.querySelector(".launch-status").textContent = !done ? `${total} ${unit}` : next ? `${done} of ${total} ${unit} done. Next: ${next.title}` : `All ${total} ${unit} done.`;
    go.textContent = !done ? "Start" : next ? "Continue" : "Open";
    go.href = done && next ? next.href : go.dataset.start;
  };

  let data;
  const refresh = async () => {
    paint("bingo", bingoProgress(read("breakpoint:bingo:v1", {}).won ?? {}));
    const saved = read("breakpoint:v1", {});
    const solved = saved.solved ?? {};
    const started = Object.keys(solved).length > 0;
    const heatmap = ["pt_heatmap_q", "pt_heatmap_q2", "pt_heatmap_q3", "pt_heatmap_matrix"].some((key) => read(key, null));
    const saw = read("outbreaks:v1", {}).stopped;
    const stopped = Array.isArray(saw) ? saw : [];
    if (!data && !started && !heatmap && !stopped.length) return null;
    try { data ??= await (await fetch(DATA)).json(); } catch { return null; }
    for (const [id, levels] of Object.entries(data.tracks)) paint(id, trackProgress(levels, solved));
    const exercise = heatmapProgress(data.heatmap);
    paint("heatmap", exercise);
    paint("outbreaks", outbreakProgress(data.outbreaks, stopped));
    return started ? saved.track : exercise.done ? "heatmap" : stopped.length ? "outbreaks" : null;
  };

  select(tabs[0]);
  root.dataset.ready = "";
  // Open on whatever was played last, unless the visitor has already chosen.
  void refresh().then((last) => {
    const tab = tabs.find((t) => t.dataset.launch === last);
    if (tab && tabs[0].getAttribute("aria-selected") === "true" && !root.contains(document.activeElement)) select(tab);
  });
  window.addEventListener("storage", () => void refresh());
  window.addEventListener("pageshow", (event) => { if (event.persisted) void refresh(); });
}
