// The homepage launcher: adds progress to the board, read from what Breakpoint,
// Ports bingo, Operation Heatmap and Outbreaks already save in this browser, and
// loads the drawings as the board comes near. The markup comes from
// scripts/lib/launcher.mjs and works as plain links without this.
const DATA = "/breakpoint/launcher.json?v=bp10";
const VIEWS = "./launcher-views.js?v=15";

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

let asked;
const getData = () => asked ??= fetch(DATA).then((answer) => answer.json()).catch(() => { asked = undefined; return null; });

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
  const resume = document.getElementById("launch-resume");

  // One link, and the tile or track it stands for.
  const paint = (id, { done, total, next }) => {
    const link = root.querySelector(`[data-launch="${id}"]`);
    if (!link) return;
    const box = link.closest(".launch-tracks li, .launch-tile");
    link.dataset.start ??= link.getAttribute("href");
    link.setAttribute("href", done && next ? next.href : link.dataset.start);
    box.classList.toggle("is-started", done > 0);
    box.querySelector(".launch-count").textContent = !done ? `${total} ${link.dataset.unit}` : next ? `${done} of ${total}` : `All ${total} done`;
    box.querySelector(".launch-meter").style.setProperty("--done", done / total);
    const verb = box.matches(".launch-tile") && box.querySelector(".launch-verb");
    if (verb) verb.textContent = !done ? "Play" : next ? "Continue" : "Play again";
  };

  // The first thing on the board, once there is something to go back to.
  const carryOn = (found) => {
    resume.hidden = !found;
    if (!found) return;
    const [id, { next }] = found;
    const link = root.querySelector(`[data-launch="${id}"]`);
    resume.href = next.href;
    resume.querySelector("strong").textContent = `${(link.querySelector(".launch-track") ?? link).textContent}: ${next.title}`;
  };

  const refresh = async () => {
    const saved = read("breakpoint:v1", {});
    const solved = saved.solved ?? {};
    const won = read("breakpoint:bingo:v1", {}).won ?? {};
    const saw = read("outbreaks:v1", {}).stopped;
    const stopped = Array.isArray(saw) ? saw : [];
    const heatmap = ["pt_heatmap_q", "pt_heatmap_q2", "pt_heatmap_q3", "pt_heatmap_matrix"].some((key) => read(key, null));
    const started = Object.keys(solved).length || Object.keys(won).length || stopped.length || heatmap;
    if (!started && !root.querySelector(".is-started")) return;
    const data = await getData();
    if (!data) return;
    const all = new Map([
      ...Object.entries(data.tracks).map(([id, levels]) => [id, trackProgress(levels, solved)]),
      ["heatmap", heatmapProgress(data.heatmap)], ["outbreaks", outbreakProgress(data.outbreaks, stopped)], ["bingo", bingoProgress(won)]
    ]);
    for (const [id, progress] of all) paint(id, progress);
    // The track played last, then anything else that was left half done.
    const order = [saved.track, ...all.keys()].filter((id) => all.has(id));
    carryOn(order.map((id) => [id, all.get(id)]).find(([, { done, next }]) => done && next));
  };

  void refresh();
  window.addEventListener("storage", () => void refresh());
  window.addEventListener("pageshow", (event) => { if (event.persisted) void refresh(); });

  const near = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    near.disconnect();
    import(VIEWS).then(({ initViews }) => initViews(root, getData)).catch(() => {}); // the board works without its drawings
  }, { rootMargin: "500px" });
  near.observe(root);
}
