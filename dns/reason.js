// What a graph of servers means: who could answer falsely, and whose silence would matter.
// The two are the same sum with one word changed. No page in here.
import { ROOT, isGlued } from "./walk.js?v=dn8";

const byName = (graph) => new Map(graph.zones.map((zone) => [zone.name, zone]));
export const serversOf = (graph) => [...new Set(graph.zones.filter((zone) => zone.name !== ROOT).flatMap((zone) => zone.servers))].sort();

/** Zones signed all the way up. */
export function sealedZones(graph) {
  const zones = byName(graph);
  const whole = (zone) => zone.name === ROOT || (zone.signed && whole(zones.get(zone.parent)));
  return new Set(graph.zones.filter(whole).map((zone) => zone.name));
}

/** The zones that can still be found when every server for which `bad` holds has gone quiet. */
export function foundZones(graph, bad) {
  const up = new Set([ROOT]);
  // From nothing upwards, so two zones that only vouch for each other never come up.
  for (let changed = true; changed; ) {
    changed = false;
    for (const zone of graph.zones) {
      if (up.has(zone.name) || !up.has(zone.parent)) continue;
      if (zone.servers.some((host) => !bad(host) && (isGlued(zone, host) || up.has(graph.homeOf[host])))) { up.add(zone.name); changed = true; }
    }
  }
  return up;
}

/**
 * The zones that can be forged when those same servers lie instead, with the step at which each one falls.
 * With `checked`, for a resolver that checks signatures. A zone signed all the way up cannot be forged, but its
 * servers can still send a resolver astray: a zone does not sign the list of servers of the zones below it
 * (RFC 4035, 2.2). So an unsigned zone is as open under a signed parent as under an unsigned one.
 */
export function forgedZones(graph, bad, { checked = false } = {}) {
  const sealed = checked ? sealedZones(graph) : new Set();
  const astray = new Map();
  const forged = (name) => astray.has(name) && !sealed.has(name);
  for (let step = 1, changed = true; changed; step++) {
    const now = graph.zones.filter((zone) => zone.name !== ROOT && !astray.has(zone.name)
      && (astray.has(zone.parent) || zone.servers.some((host) => bad(host) || (!isGlued(zone, host) && forged(graph.homeOf[host])))));
    for (const zone of now) astray.set(zone.name, step);
    changed = now.length > 0;
  }
  return new Map([...astray].filter(([name]) => !sealed.has(name)));
}

export const isLost = (graph, bad) => { const up = foundZones(graph, bad); return graph.homes.some((home) => !up.has(home)); };
export const isForged = (graph, bad, how) => { const lied = forgedZones(graph, bad, how); return graph.homes.some((home) => lied.has(home)); };

/** How many of a hundred fresh lookups would meet the lie, if a resolver picks among a zone's servers evenly. */
export function shareForged(graph, bad) {
  const zones = byName(graph);
  let chance = new Map(graph.zones.map((zone) => [zone.name, 0]));
  for (let round = 0; round < 40; round++) {
    const next = new Map();
    for (const zone of graph.zones) {
      if (zone.name === ROOT) { next.set(zone.name, 0); continue; }
      const above = chance.get(zone.parent);
      const here = zone.servers.reduce((sum, host) => sum + (bad(host) ? 1 : isGlued(zone, host) ? 0 : chance.get(graph.homeOf[host]) ?? 0), 0) / zone.servers.length;
      next.set(zone.name, above + (1 - above) * here);
    }
    chance = next;
  }
  // The name and its aliases: one false step is enough. A zone they share is only asked once.
  const own = new Set();
  for (const home of graph.homes) for (let at = home; at !== null && at !== undefined; at = zones.get(at)?.parent) own.add(at);
  let safe = 1;
  for (const name of own) {
    const zone = zones.get(name);
    if (name === ROOT) continue;
    safe *= 1 - zone.servers.reduce((sum, host) => sum + (bad(host) ? 1 : isGlued(zone, host) ? 0 : chance.get(graph.homeOf[host]) ?? 0), 0) / zone.servers.length;
  }
  return 1 - safe;
}

const people = (graph, runs) => [...new Set(serversOf(graph).map(runs))].sort();
const only = (runs, who) => (host) => runs(host) === who;
export const canForge = (graph, runs, how) => people(graph, runs).filter((who) => isForged(graph, only(runs, who), how));
export const canLose = (graph, runs) => people(graph, runs).filter((who) => isLost(graph, only(runs, who)));

/** The shortest way from the name to a zone that `who` serves: each step is a zone above, or the home of a server's name. */
export function wayTo(graph, runs, who) {
  const zones = byName(graph);
  const from = new Map(graph.homes.map((home) => [home, null]));
  const line = [...new Set(graph.homes)].reverse();
  for (const name of line) {
    const zone = zones.get(name);
    if (!zone || name === ROOT) continue;
    if (zone.servers.some((host) => runs(host) === who)) {
      const way = [name];
      for (let at = from.get(name); at; at = from.get(at.zone)) way.unshift(at);
      return { zone: name, way: way.slice(0, -1) };
    }
    const next = [[zone.parent, { zone: name, by: "above" }], ...zone.servers.filter((host) => !isGlued(zone, host)).map((host) => [graph.homeOf[host], { zone: name, by: host }])];
    for (const [to, how] of next) if (to && !from.has(to)) { from.set(to, how); line.push(to); }
  }
  return null;
}

/** The first unsigned zone on the way down to the name, or to what it is an alias of. */
export function openZone(graph) {
  const zones = byName(graph);
  const sealed = sealedZones(graph);
  for (const home of graph.homes) {
    const line = [];
    for (let at = home; at && at !== ROOT; at = zones.get(at).parent) line.unshift(at);
    const open = line.find((name) => !sealed.has(name));
    if (open) return open;
  }
  return null;
}
