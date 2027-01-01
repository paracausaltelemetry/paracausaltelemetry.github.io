// Which servers a name depends on, found by asking. No page in here: the page, the
// measuring script and the tests all use it, each with its own way of asking.
//
// `ask(name, type)` resolves to { status, ad, records: [{ name, type, data }] }.

export const ROOT = ".";
const TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, DS: 43 };
const clean = (name) => name.toLowerCase().replace(/\.$/, "") || ROOT;
export const parentName = (name) => (name.includes(".") ? name.slice(name.indexOf(".") + 1) : ROOT);
export const isUnder = (name, zone) => zone === ROOT || name === zone || name.endsWith(`.${zone}`);

/** A graph of zones and the servers that answer for them, for one name. */
export async function walk(start, ask, { most = 400, onStep = () => {} } = {}) {
  const zones = new Map([[ROOT, { name: ROOT, parent: null, servers: [], signed: true }]]);
  const names = new Map(); // a name -> the zone that holds it
  const asked = new Map();
  let count = 0;
  const query = (name, type) => {
    const key = `${name}/${type}`;
    if (!asked.has(key)) {
      if (++count > most) throw new Error("too-many");
      asked.set(key, ask(name, type).then((reply) => { onStep(name, type, count); return reply; }));
    }
    return asked.get(key);
  };
  const data = (reply, name, type) => reply.records.filter((one) => one.type === TYPES[type] && clean(one.name) === name).map((one) => clean(one.data));

  // The zone that holds a name: the longest ending of it that has servers of its own.
  async function home(name) {
    if (names.has(name)) return names.get(name);
    const parts = name.split(".");
    const ends = parts.map((_, k) => parts.slice(parts.length - 1 - k).join("."));
    const replies = await Promise.all(ends.map((end) => (zones.has(end) ? null : query(end, "NS"))));
    let parent = ROOT;
    for (const [k, end] of ends.entries()) {
      if (!zones.has(end)) {
        const servers = data(replies[k], end, "NS").sort();
        if (!servers.length) continue;
        const ds = await query(end, "DS");
        // Another branch may have got here while this one was waiting.
        if (!zones.has(end)) zones.set(end, { name: end, parent, servers, signed: ds.records.some((one) => one.type === TYPES.DS && clean(one.name) === end) });
      }
      parent = end;
    }
    names.set(name, parent);
    return parent;
  }

  // The name itself, and whatever it is an alias of.
  const path = [clean(start)];
  const first = await query(path[0], "A");
  if (first.status === 3) throw new Error("no-such-name");
  for (let next = path[0]; (next = data(first, next, "CNAME")[0]) && !path.includes(next); ) path.push(next);
  const homes = [];
  for (const name of path) homes.push(await home(name));

  // Every zone above those, then every zone that has to be looked up to find one of their servers.
  const done = new Set();
  let todo = homes.slice();
  while (todo.length) {
    const next = new Set();
    for (const zone of todo) for (let at = zone; at !== null && !done.has(at); at = zones.get(at).parent) { done.add(at); if (at !== ROOT) next.add(at); }
    const found = await Promise.all([...next].flatMap((zone) => zones.get(zone).servers.filter((host) => !isGlued(zones.get(zone), host)).map(home)));
    todo = [...new Set(found)].filter((zone) => !done.has(zone));
  }
  return { start: path[0], path, homes, zones: [...zones.values()].filter((zone) => done.has(zone.name)), homeOf: Object.fromEntries(names), queries: count };
}

/** Can the zone above hand out this server's address itself? If so, nothing else is looked up. */
export const isGlued = (zone, host) => zone.parent === null || isUnder(host, zone.parent);
