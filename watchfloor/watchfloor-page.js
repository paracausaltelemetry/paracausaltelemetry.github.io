// Watchfloor (/watchfloor/): draws the lists, the CVE window and the reader's
// own stack. What the data means is worked out in model.js. Text from outside
// is only ever set as text, never as HTML.
import { initCommandPalette } from "../js/command-palette.js?v=search6";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header";
import { initTheme } from "../js/theme.js?v=276fa973";
import { initHeroDither } from "../js/hero-dither.js?v=276fa973-idle";
import { KEV_URL, byMonth, chance, cveId, daysAgo, explainVector, fromKev, inStack, mergeKev, pick, priority, readRecord, recordUrl, severity, ticket, toCsv } from "./model.js?v=wf1";

const SAVED = "/watchfloor/data/";
const BRANCH = "https://raw.githubusercontent.com/paracausaltelemetry/paracausaltelemetry.github.io/watchfloor-data/";
const IS_LIVE = /(^|\.)paracausaltelemetry\.com$/.test(location.hostname); // a local copy or a test uses the saved data only
const STORE = "watchfloor:v1";
const PAGE = 40;
const HOUR = 60 * 60 * 1000;

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "text") el.textContent = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
};
const out = (href, text, props = {}) => make("a", { href, target: "_blank", rel: "noopener noreferrer", text, ...props });
const longDate = (date, options = { day: "numeric", month: "long", year: "numeric" }) => new Date(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
const several = (n, one, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/* ---------- getting the data ---------- */
const getJson = async (url, wait = 8000) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(wait) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
const load = async (name) => {
  if (IS_LIVE) try { return await getJson(BRANCH + name); } catch { /* blocked or down: the copy on this site will do */ }
  return getJson(SAVED + name);
};

/* ---------- what the page is showing ---------- */
const fresh = { stack: [], only: false, visit: 0, newest: "", before: "" };
const memory = (() => { try { return { ...fresh, ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch { return { ...fresh }; } })();
if (!Array.isArray(memory.stack)) memory.stack = [];
memory.stack = memory.stack.filter((name) => typeof name === "string" && name.trim());
const remember = () => { try { localStorage.setItem(STORE, JSON.stringify(memory)); } catch { /* private mode */ } };

const view = { tab: "exploited", q: "", days: 0, ransom: false, here: false, sort: "new", source: "", withCve: false, shown: PAGE };
let data = null;
const now = () => new Date().toISOString();
const byId = new Map(); // what the lists already know about a CVE
const pagesHere = (id) => data.onSite[id] ?? [];

const listOf = (tab) => {
  const shared = { query: cveId(view.q) ?? view.q, stack: memory.only && memory.stack.length ? memory.stack : null, now: now() };
  if (tab === "exploited") return pick(data.kev.entries, { ...shared, days: view.days, ransom: view.ransom, sort: view.sort, only: view.here ? (e) => pagesHere(e.id).length : null });
  if (tab === "criticals") return pick(data.latest.criticals, { ...shared, sort: view.sort, dateOf: (e) => e.published });
  return pick(data.latest.reports, { ...shared, dateOf: (e) => e.date, only: (e) => (!view.source || e.source === view.source) && (!view.withCve || e.cves.length) });
};

/* ---------- rows ---------- */
const badge = (text, kind = "") => make("span", { class: `wf-badge${kind ? ` is-${kind}` : ""}`, text });
const openLink = (id, text, props = {}) => make("a", { href: `?cve=${id}`, "data-cve": id, text, ...props });
const score = (value, label) => make("span", { class: "wf-meter" }, make("span", { class: "wf-meter-text" }, make("strong", { text: chance(value) ?? "Not scored" }), ` ${label}`), make("span", { class: "wf-meter-bar", style: `--fill:${value ?? 0}%`, "aria-hidden": "true" }));
const productOf = (e) => (e.product.toLowerCase().startsWith(e.vendor.toLowerCase()) ? e.product : [e.vendor, e.product].filter(Boolean).join(" "));

const vulnerabilityRow = (e, fact) => make("li", { class: "wf-row" },
  make("div", { class: "wf-row-main" },
    make("p", { class: "wf-row-top" }, make("span", { class: "wf-id", text: e.id }), memory.before && e.added > memory.before ? badge("New", "new") : null, e.ransom ? badge("Ransomware", "danger") : null, e.kev ? badge("Under attack", "danger") : null, inStack(e, memory.stack) ? badge("In your stack", "stack") : null, pagesHere(e.id).length ? badge("On this site") : null),
    make("h4", {}, openLink(e.id, e.name ?? (productOf(e) || e.id))),
    make("p", { class: "wf-row-text", text: e.text })),
  make("div", { class: "wf-row-side" }, fact, score(e.epss, "chance of attack")));

const reportRow = (r) => make("li", { class: "wf-row is-report" },
  make("div", { class: "wf-row-main" },
    make("p", { class: "wf-row-top" }, make("span", { class: "wf-id", text: data.latest.sources[r.source] ?? r.source }), inStack(r, memory.stack) ? badge("In your stack", "stack") : null),
    make("h4", {}, out(r.url, r.title)),
    r.cves.length || r.actors.length ? make("p", { class: "wf-row-links" },
      r.actors.map((slug) => make("a", { class: "wf-link", href: `/threat-actors/${slug}/`, text: `Dossier: ${data.actors[slug] ?? slug}` })),
      r.cves.slice(0, 4).map((id) => openLink(id, id, { class: "wf-link" })), r.cves.length > 4 ? make("span", { class: "wf-muted", text: `and ${r.cves.length - 4} more` }) : null) : null));

const drawList = () => {
  const list = listOf(view.tab); const shown = list.slice(0, view.shown);
  const dateOf = { exploited: (e) => e.added, criticals: (e) => e.published, reports: (e) => e.date }[view.tab];
  const row = { exploited: (e) => vulnerabilityRow(e, null), criticals: (e) => vulnerabilityRow(e, make("span", { class: "wf-score" }, make("strong", { text: e.score.toFixed(1) }), " out of 10")), reports: reportRow }[view.tab];
  const groups = [];
  if (view.sort === "likely" && view.tab !== "reports") groups.push(["Most likely to be attacked first", shown]);
  else for (const e of shown) { const day = dateOf(e); if (groups.at(-1)?.[2] !== day) groups.push([longDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), [], day]); groups.at(-1)[1].push(e); }
  $("wf-list").replaceChildren(...groups.map(([title, entries]) => make("section", { class: "wf-group" }, make("h3", { text: title }), make("ul", {}, entries.map(row)))));
  $("wf-more").hidden = shown.length >= list.length;
  const total = { exploited: data.kev.entries, criticals: data.latest.criticals, reports: data.latest.reports }[view.tab].length;
  const what = { exploited: ["exploited vulnerability", "exploited vulnerabilities"], criticals: ["new critical CVE"], reports: ["report"] }[view.tab];
  const id = cveId(view.q);
  $("wf-status").replaceChildren(...(list.length ? [list.length === total ? `${several(total, ...what)}, newest first.` : `${several(list.length, ...what)} of ${total.toLocaleString("en-GB")}.`]
    : id ? [`${id} is not on this list. `, openLink(id, `Look up ${id}`)]
    : memory.only && memory.stack.length ? ["Nothing here for your stack."] : ["Nothing here matches."]));
  for (const tab of ["exploited", "criticals", "reports"]) document.querySelector(`[data-count="${tab}"]`).textContent = listOf(tab).length.toLocaleString("en-GB");
};

/* ---------- filters ---------- */
const chip = (text, on, act) => make("button", { type: "button", class: "wf-chip", "aria-pressed": String(on), text, onclick: act });
const setView = (changes) => { Object.assign(view, changes, { shown: PAGE }); drawFilters(); drawList(); };
const drawFilters = () => {
  const box = $("wf-filters"); const at = [...box.children].indexOf(document.activeElement);
  const sort = make("select", { id: "wf-sort", "aria-label": "Order", onchange: (event) => setView({ sort: event.target.value }) }, [["new", "Newest first"], ["likely", "Most likely first"]].map(([value, text]) => make("option", { value, text, selected: view.sort === value })));
  const save = make("button", { type: "button", class: "wf-chip is-quiet", text: "Save as CSV", onclick: saveCsv });
  const parts = {
    exploited: () => [...[[0, "Any time"], [7, "7 days"], [30, "30 days"], [365, "A year"]].map(([days, text]) => chip(text, view.days === days, () => setView({ days }))), chip("Ransomware", view.ransom, () => setView({ ransom: !view.ransom })), chip("On this site", view.here, () => setView({ here: !view.here })), sort, save],
    criticals: () => [sort, save],
    reports: () => [chip("Everyone", !view.source, () => setView({ source: "" })), ...Object.entries(data.latest.sources).filter(([id]) => data.latest.reports.some((r) => r.source === id)).map(([id, name]) => chip(name, view.source === id, () => setView({ source: view.source === id ? "" : id }))), chip("Names a CVE", view.withCve, () => setView({ withCve: !view.withCve }))]
  }[view.tab]();
  box.replaceChildren(...parts);
  if (at >= 0) parts[at]?.focus();
};
const saveFile = (name, text, type) => { const link = make("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name }); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10_000); };
const saveCsv = () => {
  const exploited = view.tab === "exploited";
  const columns = [["CVE", (e) => e.id], ["Vendor", (e) => e.vendor], ["Product", (e) => e.product], ...(exploited ? [["Name", (e) => e.name], ["Added", (e) => e.added], ["Ransomware", (e) => (e.ransom ? "Yes" : "No")]] : [["Published", (e) => e.published], ["Score", (e) => e.score]]), ["Chance of attack in 30 days (%)", (e) => e.epss], ["Description", (e) => e.text]];
  saveFile(`watchfloor-${view.tab}-${now().slice(0, 10)}.csv`, `\ufeff${toCsv(columns, listOf(view.tab))}`, "text/csv");
};

/* ---------- my stack ---------- */
const drawStack = (focus) => {
  const recent = data.kev.entries.filter((e) => daysAgo(e.added, now()) < 30 && inStack(e, memory.stack)).length;
  const change = (stack) => { memory.stack = stack; if (!stack.length) memory.only = false; remember(); drawStack("wf-stack-name"); drawFilters(); drawList(); };
  const add = (event) => { event.preventDefault(); const name = $("wf-stack-name").value.trim().slice(0, 60); if (name && !memory.stack.some((s) => s.toLowerCase() === name.toLowerCase())) change([...memory.stack, name]); else drawStack("wf-stack-name"); };
  $("wf-stack").replaceChildren(
    make("p", { class: "wf-stack-title" }, make("strong", { text: "My stack" }), make("span", { class: "wf-muted", text: memory.stack.length ? (recent ? `${several(recent, "entry", "entries")} added in the last 30 days` : "Nothing added in the last 30 days") : "Add what you run to see what affects you" })),
    make("div", { class: "wf-stack-row" },
      memory.stack.map((name) => make("button", { type: "button", class: "wf-chip is-stack", "aria-label": `Remove ${name} from my stack`, onclick: () => change(memory.stack.filter((s) => s !== name)) }, name, make("span", { "aria-hidden": "true", text: "×" }))),
      make("form", { class: "wf-stack-form", onsubmit: add }, make("label", { class: "visually-hidden", for: "wf-stack-name", text: "Add a vendor or product" }), make("input", { id: "wf-stack-name", list: "wf-vendors", placeholder: "Vendor or product", autocomplete: "off", maxlength: "60" }), make("button", { type: "submit", class: "wf-chip", text: "Add" })),
      memory.stack.length ? make("button", { type: "button", id: "wf-only", class: "wf-chip", "aria-pressed": String(memory.only), text: "Show only my stack", onclick: () => { memory.only = !memory.only; remember(); view.shown = PAGE; drawStack("wf-only"); drawFilters(); drawList(); } }) : null),
    make("datalist", { id: "wf-vendors" }, [...new Set(data.kev.entries.map((e) => e.vendor))].sort((a, b) => a.localeCompare(b)).map((value) => make("option", { value }))));
  if (focus) $(focus)?.focus();
};

/* ---------- the figures ---------- */
const drawFigures = () => {
  const { entries } = data.kev; const since = (days) => entries.filter((e) => daysAgo(e.added, now()) < days).length;
  const months = byMonth(entries, now()); const most = Math.max(...months.map((m) => m.count), 1); const top = months.findIndex((m) => m.count === most);
  const label = (m, i) => `${longDate(`${m.month}-01`, { month: "long", year: "numeric" })}: ${m.count} added${i === months.length - 1 ? " so far" : ""}`;
  const said = make("p", { class: "wf-chart-said", text: "Added to CISA's list each month" }); const rest = said.textContent;
  $("wf-figures").replaceChildren(
    make("dl", {}, [[since(7), "added in 7 days"], [since(30), "added in 30 days"], [`${Math.round((entries.filter((e) => e.ransom).length / entries.length) * 100)}%`, "used in ransomware"], [data.latest.criticals.length, "new criticals in 14 days"]].map(([value, text]) => make("div", {}, make("dt", { text }), make("dd", { text: String(value) })))),
    make("div", { class: "wf-chart" }, said,
      make("div", { class: "wf-bars", "aria-hidden": "true", onpointerleave: () => { said.textContent = rest; } }, months.map((m, i) => make("div", { class: `wf-bar${i === months.length - 1 ? " is-partial" : ""}`, onpointerenter: () => { said.textContent = label(m, i); } }, make("span", { class: "wf-bar-value", text: i === top || i === months.length - 1 ? String(m.count) : "" }), make("span", { class: "wf-bar-fill", style: `--h:${(m.count / most) * 100}%` }), make("span", { class: "wf-bar-month", text: longDate(`${m.month}-01`, { month: "narrow" }) })))),
      make("table", { class: "visually-hidden" }, make("caption", { text: "Added to CISA's list each month" }), make("tbody", {}, months.map((m, i) => make("tr", {}, make("th", { scope: "row", text: longDate(`${m.month}-01`, { month: "long", year: "numeric" }) }), make("td", { text: `${m.count}${i === months.length - 1 ? " so far" : ""}` })))))));
  $("wf-figures").hidden = false;
};
const drawFacts = () => {
  const at = new Date(data.kev.checked); const today = at.toDateString() === new Date().toDateString();
  $("wf-facts").textContent = `${several(data.kev.entries.length, "exploited CVE")} · checked ${today ? "today" : longDate(at)} at ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};

/* ---------- one CVE ---------- */
const scores = new Map();
const chanceOf = async (id, published) => {
  const known = byId.get(id)?.epss; if (known !== undefined) return { epss: known };
  if (!IS_LIVE) return {};
  const year = id.slice(4, 8);
  try {
    if (!scores.has("index")) scores.set("index", await getJson(`${BRANCH}epss/index.json`));
    const { date, years } = scores.get("index"); if (published && published >= date) return {};
    if (!scores.has(year)) scores.set(year, years.includes(year) ? await getJson(`${BRANCH}epss/${year}.json`) : {});
    const found = scores.get(year)[id.slice(9)]; return found === undefined ? { low: true } : { epss: found };
  } catch { return {}; }
};
const records = new Map();
const getRecord = (id) => {
  if (!records.has(id)) records.set(id, getJson(recordUrl(id), 15_000).then(async (json) => { const record = readRecord(json); return { ...record, ...(await chanceOf(id, record.published)) }; }).catch((error) => { records.delete(id); throw error; }));
  return records.get(id);
};

const dialog = $("wf-record");
let openId = null; let pushed = false;
const section = (title, ...children) => make("section", {}, make("h3", { text: title }), ...children);
const closeButton = () => make("button", { type: "button", class: "wf-chip", text: "Close", onclick: () => dialog.close() });
const head = (id, title) => make("div", { class: "wf-record-head" }, make("div", {}, make("p", { class: "wf-id", text: id }), make("h2", { id: "wf-record-title", tabindex: "-1", text: title })), closeButton());
const TAGS = { "vendor-advisory": "vendor advisory", patch: "patch", exploit: "exploit code", mitigation: "mitigation", "third-party-advisory": "advisory", "technical-description": "write-up" };

const hereSection = (id) => {
  const pages = pagesHere(id); const reports = data.latest.reports.filter((r) => r.cves.includes(id));
  return pages.length || reports.length ? section("Read more", make("ul", { class: "wf-links" }, pages.map(([label, href]) => make("li", {}, make("a", { href, text: label }))), reports.map((r) => make("li", {}, out(r.url, r.title), make("span", { class: "wf-muted", text: ` ${data.latest.sources[r.source]}` }))))) : null;
};
const drawRecord = (id, record) => {
  const kev = data.kev.entries.find((e) => e.id === id); const known = byId.get(id);
  const { epss } = record; const todo = priority({ ...record, kev });
  const title = record.title || kev?.name || record.products[0]?.name || id;
  const copy = async (button, text) => { const was = button.textContent; try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Could not copy"; } setTimeout(() => { button.textContent = was; }, 1800); };
  const link = `https://paracausaltelemetry.com/watchfloor/?cve=${id}`;
  const facts = [
    ["Score", record.score === null ? "Not scored" : `${record.score.toFixed(1)} ${severity(record.score)} (CVSS ${record.scoreVersion})`],
    ["Chance of attack", record.low ? "Under 5% in 30 days" : chance(epss) ? `${chance(epss).replace(/^\w/, (c) => c.toUpperCase())} in 30 days` : "Not known here"],
    ["Under attack", kev ? `Yes, listed ${longDate(kev.added)}` : record.exploitation === "active" ? "Yes, says CISA" : record.exploitation === "poc" ? "Exploit code is public" : "Not that CISA knows"],
    ...(kev ? [["Ransomware", kev.ransom ? "Yes, known use" : "None known"], ["US agencies fix by", longDate(kev.due)]] : []),
    ["Published", record.published ? longDate(record.published) : "Not known"]
  ];
  const vector = explainVector(record.vector);
  dialog.replaceChildren(head(id, title),
    make("p", { class: `wf-todo is-${todo.level}` }, make("strong", { text: `${todo.title}.` }), ` ${todo.why}`),
    make("p", { class: "wf-record-text", text: record.text || known?.text || "" }),
    make("p", { class: "wf-record-actions" }, make("button", { type: "button", class: "wf-chip", text: "Copy for a ticket", onclick: (event) => copy(event.currentTarget, ticket(record, { kev, epss, url: link })) }), make("button", { type: "button", class: "wf-chip", text: "Copy link", onclick: (event) => copy(event.currentTarget, link) }), out(`https://nvd.nist.gov/vuln/detail/${id}`, "NVD", { class: "wf-chip" }), out(`https://www.cve.org/CVERecord?id=${id}`, "CVE.org", { class: "wf-chip" })),
    make("dl", { class: "wf-record-facts" }, facts.map(([name, value]) => make("div", {}, make("dt", { text: name }), make("dd", { text: value })))),
    hereSection(id),
    vector.length ? section("How an attack works", make("dl", { class: "wf-vector" }, vector.map((v) => make("div", {}, make("dt", { text: v.label }), make("dd", { text: v.value })))), make("p", { class: "wf-muted wf-code", text: record.vector })) : null,
    record.products.length ? section("What is affected", make("ul", { class: "wf-products" }, record.products.slice(0, 12).map((p) => make("li", {}, make("strong", { text: p.name }), p.versions.length ? make("span", { class: "wf-muted", text: ` ${p.versions.slice(0, 8).join("; ")}${p.versions.length > 8 ? ` and ${p.versions.length - 8} more` : ""}` }) : null)), record.products.length > 12 ? make("li", { class: "wf-muted", text: `and ${several(record.products.length - 12, "more product", "more products")}` }) : null)) : null,
    record.weaknesses.length ? section("Kind of weakness", make("ul", { class: "wf-links" }, record.weaknesses.slice(0, 4).map((w) => make("li", {}, out(`https://cwe.mitre.org/data/definitions/${w.id.replace(/\D/g, "")}.html`, `${w.id}${w.name ? `: ${w.name}` : ""}`))))) : null,
    record.links.length ? section("References", make("ul", { class: "wf-links" }, record.links.slice(0, 8).map((l) => make("li", {}, out(l.url, new URL(l.url).hostname.replace(/^www\./, "")), l.tags.length ? make("span", { class: "wf-muted", text: ` ${l.tags.map((t) => TAGS[t]).join(", ")}` }) : null)))) : null,
    make("p", { class: "wf-muted", text: "The advice is a rule of thumb from public data. It does not know what you run or what is exposed." }));
};
const drawWaiting = (id, note, retry) => {
  const known = byId.get(id);
  dialog.replaceChildren(head(id, known?.name ?? (known ? productOf(known) : null) ?? id), ...(known?.text ? [make("p", { class: "wf-record-text", text: known.text })] : []), make("p", { class: "wf-status", role: "status", text: note }),
    ...(retry ? [make("p", { class: "wf-record-actions" }, make("button", { type: "button", class: "wf-chip", text: "Try again", onclick: () => showRecord(id) }), out(`https://nvd.nist.gov/vuln/detail/${id}`, "Open it at NVD", { class: "wf-chip" })), hereSection(id)].filter(Boolean) : []));
};
const showRecord = async (id) => {
  openId = id; drawWaiting(id, "Getting the CVE record");
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0; $("wf-record-title").focus({ preventScroll: true });
  try {
    const record = await getRecord(id); if (openId !== id) return;
    const focused = document.activeElement === $("wf-record-title"); drawRecord(id, record); if (focused) $("wf-record-title").focus({ preventScroll: true });
  } catch (error) {
    if (openId === id) drawWaiting(id, /HTTP 404/.test(error.message) ? "There is no public record for this CVE. It may be mistyped, or not published yet." : "The CVE record could not be loaded. GitHub may be blocked or down.", true);
  }
};
const address = (id) => { const url = new URL(location.href); url.hash = ""; if (id) url.searchParams.set("cve", id); else url.searchParams.delete("cve"); if (view.q) url.searchParams.set("q", view.q); else url.searchParams.delete("q"); return `${url.pathname}${url.search}`; };
const openRecord = (id) => { history[openId ? "replaceState" : "pushState"](null, "", address(id)); pushed ||= !openId; void showRecord(id); };
dialog.addEventListener("close", () => { if (!openId) return; openId = null; if (pushed) { pushed = false; history.back(); } else history.replaceState(null, "", address(null)); });
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
window.addEventListener("popstate", () => {
  const id = cveId(new URLSearchParams(location.search).get("cve"));
  if (id && id !== openId) { pushed = true; void showRecord(id); } else if (!id && openId) { openId = null; pushed = false; dialog.close(); }
});
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-cve]"); if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
  event.preventDefault(); openRecord(link.dataset.cve);
});

/* ---------- search and tabs ---------- */
const search = () => { view.q = $("wf-q").value.trim(); view.shown = PAGE; $("wf-go").textContent = cveId(view.q) || !view.q ? "Look up" : "Search"; history.replaceState(null, "", address(openId)); drawList(); };
$("wf-search").addEventListener("submit", (event) => { event.preventDefault(); if (!data) return; search(); const id = cveId(view.q); if (id) openRecord(id); else if (view.q) $("wf-tabs").scrollIntoView({ block: "nearest" }); });
$("wf-q").addEventListener("input", () => { if (data) search(); });
document.addEventListener("keydown", (event) => { if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || dialog.open || document.querySelector(".command-overlay:not([hidden])") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; event.preventDefault(); $("wf-q").focus(); });

const tabs = [...document.querySelectorAll("#wf-tabs [role=tab]")];
const selectTab = (name, focus = false) => {
  for (const tab of tabs) { const on = tab.dataset.tab === name; tab.setAttribute("aria-selected", String(on)); tab.tabIndex = on ? 0 : -1; if (on && focus) tab.focus(); }
  $("wf-panel").setAttribute("aria-labelledby", `wf-tab-${name}`); setView({ tab: name });
};
for (const tab of tabs) tab.addEventListener("click", () => { if (data) selectTab(tab.dataset.tab); });
$("wf-tabs").addEventListener("keydown", (event) => {
  const at = tabs.indexOf(document.activeElement); const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
  if (at < 0 || to === undefined || !data) return; event.preventDefault(); selectTab(tabs[(to + tabs.length) % tabs.length].dataset.tab, true);
});
$("wf-more").addEventListener("click", () => { const from = view.shown; view.shown += PAGE; drawList(); $("wf-list").querySelectorAll(".wf-row h4 a")[from]?.focus({ preventScroll: true }); });

/* ---------- start ---------- */
const index = () => { byId.clear(); for (const e of [...data.latest.criticals, ...data.kev.entries]) byId.set(e.id, e); for (const r of data.latest.reports) r.about = [...new Set(r.cves.flatMap((id) => (byId.has(id) ? [productOf(byId.get(id))] : [])))].join(", "); }; // a report that names a CVE is about what it affects
const drawAll = () => { index(); drawFacts(); drawFigures(); drawStack(); drawFilters(); drawList(); };
const start = async () => {
  initCommandPalette(); initSiteHeader(); initTheme(); initHeroDither();
  const asked = new URLSearchParams(location.search);
  $("wf-q").value = asked.get("q") ?? asked.get("cve") ?? "";
  try {
    const [kev, latest, onSite, actors] = await Promise.all([load("kev.json"), load("latest.json"), getJson("/watchfloor/on-site.json?v=wf1").catch(() => ({})), getJson("/threat-actors/index.json").catch(() => ({ actors: [] }))]);
    data = { kev, latest, onSite, actors: Object.fromEntries(actors.actors.map((a) => [a.slug, a.name])) };
  } catch {
    $("wf-facts").textContent = "The lists could not be loaded"; $("wf-status").textContent = "The lists could not be loaded. Check your connection, then reload the page."; return;
  }
  // "New" means added since the last visit, and stays for a few hours so that a reload does not clear it.
  const newest = data.kev.entries[0].added;
  if (Date.now() - memory.visit > 4 * HOUR) memory.before = memory.newest;
  Object.assign(memory, { visit: Date.now(), newest }); remember();
  view.q = asked.has("q") ? $("wf-q").value.trim() : "";
  if (!asked.has("q")) $("wf-q").value = "";
  drawAll();
  const id = cveId(asked.get("cve")) ?? cveId(view.q); if (id) { history.replaceState(null, "", address(id)); void showRecord(id); }
  // If the scheduled refresh has stopped, CISA's own list is still a click away for the browser.
  if (IS_LIVE && Date.now() - Date.parse(data.kev.checked) > 12 * HOUR) try { data.kev = { ...mergeKev(data.kev, fromKev(await getJson(KEV_URL, 20_000))), checked: now() }; drawAll(); } catch { /* the page already says when it was last checked */ }
};
void start();
