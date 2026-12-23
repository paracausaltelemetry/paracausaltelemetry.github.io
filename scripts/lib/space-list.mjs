// Turns CelesTrak's list of active satellites (CSV) into the small file the
// Space desk page reads. Every orbit is moved to one shared moment, so the file
// needs one date, not thousands. No network here: the fetcher and tests share it.
import { carry } from "../../space-desk/orbit.js";

const RAD = Math.PI / 180, DAY = 86_400_000;
const COLUMNS = ["OBJECT_NAME", "EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "NORAD_CAT_ID", "MEAN_MOTION_DOT"];
export const OLDEST = 30; // days: a satellite not measured for longer is left out

const cells = (line) => line.includes('"') ? [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replaceAll('""', '"')) : line.split(",");

export function readList(csv) {
  const [head, ...lines] = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/); const at = cells(head); const where = COLUMNS.map((name) => at.indexOf(name));
  if (where.includes(-1)) throw new Error(`the list has no ${COLUMNS[where.indexOf(-1)]} column`);
  const found = new Map();
  for (const line of lines) {
    const row = cells(line); const [name, epoch, ...rest] = where.map((k) => row[k]); const [n, e, i, node, peri, mean, id, slow] = rest.map(Number);
    const time = Date.parse(/Z$/.test(epoch) ? epoch : `${epoch}Z`);
    if (!Number.isInteger(id) || id < 1 || !(n > 0.05 && n < 18) || !(e >= 0 && e < 1) || ![i, node, peri, mean, slow, time].every(Number.isFinite)) continue;
    const known = found.get(id); if (known && known.time >= time) continue;
    found.set(id, { id, name: name.replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim().slice(0, 48) || `Object ${id}`, time, n, slow, e, i: i * RAD, node: node * RAD, peri: peri * RAD, mean: mean * RAD });
  }
  return [...found.values()].sort((a, b) => a.id - b.id);
}

export function pack(list, when) {
  const at = Math.floor(when / 60_000) * 60_000; const out = { checked: new Date(at).toISOString(), at: new Date(at).toISOString(), source: "CelesTrak", names: [], id: [], n: [], slow: [], e: [], i: [], node: [], peri: [], along: [] };
  let last = 0;
  for (const one of list) {
    const days = (at - one.time) / DAY; if (days > OLDEST || days < -OLDEST) continue;
    const now = carry(one, days); const degrees = (angle, scale) => Math.round(angle / RAD * scale); const peri = degrees(now.peri, 10); // the page adds this back, rounding and all
    out.names.push(one.name); out.id.push(one.id - last); last = one.id;
    out.n.push(Math.round(now.n * 1e6)); out.slow.push(Math.round(one.slow * 1e7)); out.e.push(Math.round(one.e * 1e5)); out.i.push(degrees(one.i, 1e3)); out.node.push(degrees(now.node, 1e3)); out.peri.push(peri);
    out.along.push(degrees((now.peri + now.mean) % (Math.PI * 2), 1e3));
  }
  out.names = out.names.join("\n");
  return out;
}

/* ---------- who owns each one ---------- */
// CelesTrak's catalogue: number -> owner's code.
export function readOwners(csv) {
  const [head, ...lines] = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/); const at = cells(head); const id = at.indexOf("NORAD_CAT_ID"), owner = at.indexOf("OWNER");
  if (id < 0 || owner < 0) throw new Error("the catalogue has no owners in it");
  const found = new Map();
  for (const line of lines) { const row = cells(line); if (/^\d{1,9}$/.test(row[id]) && /^[A-Z0-9]{1,6}$/.test(row[owner])) found.set(Number(row[id]), row[owner]); }
  return found;
}
// Adds them to a packed list: the codes once, and one small number per satellite.
export function addOwners(list, owners, asked) {
  const codes = ["UNK"]; let id = 0;
  list.owner = list.id.map((step) => { id += step; const code = owners.get(id) ?? "UNK"; if (!codes.includes(code)) codes.push(code); return codes.indexOf(code); });
  list.owners = codes.join(" "); list.ownersAsked = asked; return list;
}
export function ownersIn(list) {
  const codes = list?.owners?.split(" ") ?? []; const found = new Map(); let id = 0;
  if (codes.length) list.id.forEach((step, k) => { id += step; const code = codes[list.owner[k]]; if (code && code !== "UNK") found.set(id, code); });
  return found;
}
