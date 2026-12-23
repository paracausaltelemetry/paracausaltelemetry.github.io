// What the wall screen shows and when, with no page, so that the tests can
// check it: which flaws are new, what hits the reader's stack, what each view
// says, and where every square goes.
import { byMonth, daysAgo, inStack, longDate, productOf, several } from "../model.js?v=wf3";

const WEEK = 7;

/* ---------- words ---------- */
export const ago = (date, now) => {
  const days = daysAgo(date, now.slice(0, 10));
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < WEEK ? `${days} days ago` : `on ${longDate(date, { day: "numeric", month: "long" })}`;
};
// Product names run to 190 characters. A wall needs one that fits.
export const shorten = (text, most) => {
  if (text.length <= most) return text;
  const cut = text.slice(0, most + 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), most * 0.6)).replace(/[\s,;:(&-]+$|\s(and|or|of|the|in|with)$/gi, "")}…`;
};
// "Mitel MiCollab OS Command Injection Vulnerability" is an "OS command injection" in Mitel MiCollab.
export const flawOf = (entry) => {
  let name = (entry.name ?? "").replace(/\s*Vulnerabilit(y|ies)$/i, "");
  // The product is named in full, without its initials, or only by its maker.
  const bare = entry.product?.replace(/\s*\([^)]*\)/g, "").trim();
  const at = [entry.product, bare].filter(Boolean).map((lead) => [name.toLowerCase().indexOf(`${lead.toLowerCase()} `), lead.length]).find(([i]) => i >= 0);
  if (at) name = name.slice(at[0] + at[1]); else if (entry.vendor && name.toLowerCase().startsWith(`${entry.vendor.toLowerCase()} `)) name = name.slice(entry.vendor.length);
  name = name.trim().replace(/^\([A-Z0-9-]+\)\s*/, "");
  if (!name) return "";
  const plain = name.replace(/\b[A-Z][a-z]+\b/g, (word) => word.toLowerCase());
  return plain[0].toUpperCase() + plain.slice(1);
};
const listed = (items, most = 3) => {
  const rest = items.length - most;
  const shown = rest > 0 ? items.slice(0, most) : items;
  return rest > 0 ? `${shown.join(", ")} and ${rest} more` : [shown.slice(0, -1).join(", "), shown.at(-1)].filter(Boolean).join(" and ");
};

/* ---------- new on the list ---------- */
// CISA often adds several flaws in one product on one day: that is one story.
export const group = (entries, stack) => {
  const groups = new Map();
  for (const e of entries) {
    const key = `${e.added} ${productOf(e)}`;
    if (!groups.has(key)) groups.set(key, { key, name: shorten(productOf(e), 60), added: e.added, due: e.due, entries: [], ransom: false, yours: inStack(e, stack) });
    const g = groups.get(key);
    g.entries.push(e); g.ransom ||= Boolean(e.ransom);
  }
  return [...groups.values()];
};
export const latest = (entries, stack, now, least = 6) => {
  const week = entries.filter((e) => daysAgo(e.added, now) < WEEK);
  const groups = group(week.length ? week : entries.slice(0, 40), stack);
  return week.length >= least || groups.length >= least ? groups : group(entries.slice(0, 40), stack).slice(0, least);
};
export const say = (g) => {
  const kinds = [...new Set(g.entries.map(flawOf).filter(Boolean))];
  if (g.entries.length === 1) return kinds[0] ?? g.entries[0].id;
  const words = kinds.map((kind, i) => (i && /^[A-Z][a-z]/.test(kind) ? kind[0].toLowerCase() + kind.slice(1) : kind));
  return `${g.entries.length} flaws: ${listed(words.map((w, i) => (i ? w : /^[A-Z][a-z]/.test(w) ? w[0].toLowerCase() + w.slice(1) : w)))}`;
};

/* ---------- what hits the stack ---------- */
// Exploited flaws come first, then new criticals, then reports. "Hit" is the
// one worth turning the bar red for: new in the last week and not marked as seen.
export const stackNews = ({ kev, latest: lists }, stack, now, seen = []) => {
  if (!stack.length) return null;
  const inDays = (date, days) => daysAgo(date, now) < days;
  const listedIds = new Set(kev.entries.map((e) => e.id));
  const attacked = kev.entries.filter((e) => inDays(e.added, 30) && inStack(e, stack)).map((e) => ({ kind: "attack", id: e.id, date: e.added, name: productOf(e), what: flawOf(e), due: e.due }));
  const critical = lists.criticals.filter((e) => !listedIds.has(e.id) && inDays(e.published, 14) && inStack(e, stack)).map((e) => ({ kind: "critical", id: e.id, date: e.published, name: productOf(e) || e.id, what: `Scored ${e.score.toFixed(1)} out of 10` }));
  const reports = lists.reports.filter((r) => inDays(r.date, WEEK) && inStack(r, stack)).map((r) => ({ kind: "report", id: r.url, date: r.date, name: r.title, what: lists.sources[r.source] ?? r.source, url: r.url }));
  const items = [...attacked, ...critical, ...reports];
  const hits = [...attacked, ...critical].filter((item) => inDays(item.date, WEEK) && !seen.includes(item.id));
  return { items, hits, all: kev.entries.filter((e) => inStack(e, stack)).map((e) => e.id) };
};
export const stackLine = (news, now) => {
  if (!news.hits.length) return { hit: false, title: "Your stack", text: "Nothing new this week" };
  const [first, ...rest] = news.hits;
  const others = new Set(rest.map((item) => item.name).filter((name) => name !== first.name));
  const same = rest.filter((item) => item.name === first.name).length;
  const which = first.kind === "attack" ? `${same ? `${same + 1} flaws ` : ""}under attack, added ${ago(first.date, now)}` : `new critical ${ago(first.date, now)}`;
  return { hit: true, title: "In your stack", text: `${shorten(first.name, 48)}: ${which}${others.size ? `, and ${several(others.size, "other product")}` : ""}` };
};

/* ---------- the monthly chart and the makers ---------- */
export const monthsSay = (months) => {
  const now = months.at(-1); const before = months.slice(0, -1); const last = before.at(-1);
  const name = (m) => longDate(`${m.month}-01`, { month: "long" });
  const most = Math.max(...before.map((m) => m.count));
  const title = `${now.count.toLocaleString("en-GB")} added so far in ${name(now)}`;
  if (now.count > most) return { title, note: `Already the busiest month in a year. ${name(last)} had ${last.count}.` };
  const top = before.findLast((m) => m.count === most);
  return { title, note: top === last ? `${name(last)} had ${last.count}, the most in a year.` : `${name(last)} had ${last.count}. The busiest month was ${name(top)}, with ${top.count}.` };
};
export const makers = (entries, now, most = 8) => {
  const first = `${byMonth([], now)[0].month}-01`; const recent = entries.filter((e) => e.added >= first);
  const found = new Map(); for (const e of recent) { if (!found.has(e.vendor)) found.set(e.vendor, []); found.get(e.vendor).push(e.id); }
  const rows = [...found].map(([name, ids]) => ({ name, ids })).sort((a, b) => b.ids.length - a.ids.length || a.name.localeCompare(b.name)).slice(0, most);
  return { rows, total: recent.length };
};

/* ---------- the order of views ---------- */
export const PER_PAGE = 5; // headlines, or fewer if that is all that fits
// Headlines carry on from the last one shown, and start again after fifteen.
export const nextHeadline = (from, shown, total) => { const next = from + shown; return next >= Math.min(15, total) ? 0 : next; };
// Four new flaws a round: the newest every time, the reader's own next, and the
// rest of the week taken in turn, so that nothing waits long.
export const views = ({ groups, reports, stacked, round = 0 }) => {
  const [first, ...rest] = groups;
  const yours = rest.filter((g) => g.yours); const others = rest.filter((g) => !g.yours);
  const turn = (list, count) => Array.from({ length: Math.min(count, list.length) }, (_, i) => list[(round * count + i) % list.length]);
  const own = turn(yours, 2); const picked = [first, ...own, ...turn(others, 3 - own.length)].filter(Boolean);
  return [
    ...picked.map((g) => ({ kind: "flaw", group: g, seconds: 11 })),
    ...(stacked ? [{ kind: "stack", seconds: 14 }] : []),
    ...(reports ? [{ kind: "reports", seconds: 20 }] : []),
    { kind: "months", seconds: 14 },
    { kind: "makers", seconds: 14 }
  ];
};
// What was not there at the last check, by CVE number.
export const added = (before, after) => { const known = new Set(before.map((e) => e.id)); return after.filter((e) => !known.has(e.id)); };

/* ---------- how old the data is ---------- */
export const freshness = (checked, now) => {
  const hours = (Date.parse(now) - Date.parse(checked)) / 3_600_000;
  return hours < 8 ? { late: false, hours: Math.max(0, Math.floor(hours)) } : { late: true, hours: Math.floor(hours) };
};

/* ---------- a stack in the address ---------- */
// After the #, which a browser never sends, so another screen can have the same
// stack without it leaving either machine.
export const stackFrom = (hash) => {
  const value = new URLSearchParams(String(hash).replace(/^#/, "")).get("stack");
  return value === null ? null : [...new Set(value.split(",").map((name) => name.trim().slice(0, 60)).filter(Boolean))].slice(0, 40);
};
export const stackTo = (stack) => (stack.length ? `#stack=${stack.map((name) => encodeURIComponent(name.replace(/[\s,]+/g, " ").trim())).join(",")}` : "");

/* ---------- where the squares go ---------- */
// Every place is { x, y, size } from the top left of the plot, in pixels.
const FILL = 0.76; // of a cell; the rest is the gap
// A pile in date order, read left to right, each column filled from the bottom.
// The newest square is at the top of the last column.
export const pile = (count, width, height) => {
  if (!count || width <= 0 || height <= 0) return { places: [], cell: 0, columns: 0, rows: 0 };
  let cell = Math.min(height, Math.sqrt((width * height) / count) * 1.5);
  while (Math.ceil(count / Math.max(1, Math.floor(height / cell))) * cell > width) cell *= 0.985;
  const rows = Math.max(1, Math.floor(height / cell)); const columns = Math.ceil(count / rows);
  const step = columns > 1 ? (width - cell) / (columns - 1) : 0; // spread to both edges
  const places = Array.from({ length: count }, (_, i) => ({ x: Math.floor(i / rows) * step, y: height - (i % rows + 1) * cell, size: cell * FILL }));
  return { places, cell, columns, rows };
};
// One bar for each group, made of its squares. Upright bars sit side by side;
// flat ones are stacked. Bars are as wide as gives the biggest squares.
export const bars = (counts, width, height, upright) => {
  const most = Math.max(...counts, 1);
  const lane = (upright ? width : height) / counts.length; const long = upright ? height : width;
  let across = 1; let cell = 0;
  for (let k = 1; k <= 40; k++) { const size = Math.min((lane * 0.8) / k, long / Math.ceil(most / k)); if (size > cell) { cell = size; across = k; } }
  return counts.map((count, g) => {
    const start = g * lane + (lane - across * cell) / 2;
    const places = Array.from({ length: count }, (_, i) => {
      const a = start + (i % across) * cell; const b = Math.floor(i / across) * cell;
      return upright ? { x: a, y: height - b - cell, size: cell * FILL } : { x: b, y: a, size: cell * FILL };
    });
    return { places, middle: g * lane + lane / 2, end: Math.ceil(count / across) * cell };
  });
};
