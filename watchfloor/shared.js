// What Watchfloor's page and its wall screen both need: getting the lists, the
// reader's stack, and small helpers for putting text on a page.
import { KEV_URL, fromKev, mergeKev, productOf } from "./model.js?v=wf3";

const SAVED = "/watchfloor/data/";
export const BRANCH = "https://raw.githubusercontent.com/paracausaltelemetry/paracausaltelemetry.github.io/watchfloor-data/";
export const IS_LIVE = /(^|\.)paracausaltelemetry\.com$/.test(location.hostname); // a local copy or a test uses the saved data only
export const HOUR = 60 * 60 * 1000;

export const make = (tag, props = {}, ...children) => {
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
export const out = (href, text, props = {}) => make("a", { href, target: "_blank", rel: "noopener noreferrer", text, ...props });

/* ---------- getting the data ---------- */
export const getJson = async (url, wait = 8000) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(wait) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
const load = async (name) => {
  if (IS_LIVE) try { return await getJson(BRANCH + name); } catch { /* blocked or down: the copy on this site will do */ }
  return getJson(SAVED + name);
};
export const loadLists = async () => { const [kev, latest] = await Promise.all([load("kev.json"), load("latest.json")]); return { kev, latest }; };
// If the scheduled refresh has stopped, CISA's own list is still there for the browser. Null if it is not needed or not reachable.
export const catchUp = async (kev) => {
  if (!IS_LIVE || Date.now() - Date.parse(kev.checked) <= 12 * HOUR) return null;
  try { return { ...mergeKev(kev, fromKev(await getJson(KEV_URL, 20_000))), checked: new Date().toISOString() }; } catch { return null; }
};
// Every CVE in the lists by its number. A report that names a CVE is about what it affects.
export const indexLists = ({ kev, latest }) => {
  const byId = new Map([...latest.criticals, ...kev.entries].map((e) => [e.id, e]));
  for (const r of latest.reports) r.about = [...new Set(r.cves.flatMap((id) => (byId.has(id) ? [productOf(byId.get(id))] : [])))].join(", ");
  return byId;
};

/* ---------- what the reader told us ---------- */
export const STORE = "watchfloor:v1";
export const readMemory = () => {
  const memory = { stack: [], only: false, visit: 0, newest: "", before: "" };
  try { Object.assign(memory, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch { /* private mode, or not ours */ }
  memory.stack = Array.isArray(memory.stack) ? memory.stack.filter((name) => typeof name === "string" && name.trim()) : [];
  return memory;
};
