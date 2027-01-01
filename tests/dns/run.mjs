import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canForge, canLose, forgedZones, foundZones, isForged, isLost, openZone, sealedZones, serversOf, shareForged, wayTo } from "../../dns/reason.js";
import { allGone, anyTurned, fooled } from "../../dns/sums.js";
import { ROOT, isGlued, isUnder, walk } from "../../dns/walk.js";
import { registered, runs } from "../../dns/who-runs.js";

/*
 * DNS (/dns/): who could forge a name, and who could take it down. The sums are held against a
 * second way of doing them, which plays lookups out one at a time. Then finding the servers from
 * answers made up here, the two charts against plain counting, and the page itself.
 * Run `node tests/dns/run.mjs`. It asks nobody anything.
 */
let count = 0;
const ok = (value, note) => { assert.ok(value, note); count += 1; };
const same = (a, b, note) => { assert.deepEqual(a, b, note); count += 1; };
const file = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

const { measured, names } = JSON.parse(file("dns/measured.json"));
let seed = 7;
const dice = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

// One fresh lookup, by a resolver that picks evenly and tries the next server when one is quiet.
// "true", "false" when a lie was met, or null when nobody answered.
function play(graph, bad, mode, checked = false) {
  const zones = new Map(graph.zones.map((zone) => [zone.name, zone]));
  const sealed = checked ? sealedZones(graph) : new Set();
  const known = new Map([[ROOT, "true"]]);
  const reach = (name, busy) => {
    if (known.has(name)) return known.get(name);
    if (busy.has(name)) return null;
    const zone = zones.get(name);
    const above = reach(zone.parent, new Set([...busy, name]));
    if (above !== "true") { if (above) known.set(name, above); return above; }
    const order = zone.servers.map((host) => [dice(), host]).sort((a, b) => a[0] - b[0]).map((one) => one[1]);
    for (const host of order) {
      if (bad(host)) { if (mode === "quiet") continue; known.set(name, "false"); return "false"; }
      if (!isGlued(zone, host)) {
        const home = graph.homeOf[host];
        const way = reach(home, new Set([...busy, name]));
        if (way === null) continue;
        if (way === "false" && !sealed.has(home)) { known.set(name, "false"); return "false"; }
      }
      known.set(name, "true");
      return "true";
    }
    return null;
  };
  let out = "true";
  for (const home of graph.homes) {
    const got = reach(home, new Set());
    if (got === null) return null;
    if (got === "false" && !sealed.has(home)) out = "false";
  }
  return out;
}

for (const graph of names) {
  for (const who of new Set(serversOf(graph).map(runs))) {
    const bad = (host) => runs(host) === who;
    const quiet = Array.from({ length: 25 }, () => play(graph, bad, "quiet"));
    same([...new Set(quiet.map((one) => one === null))], [isLost(graph, bad)], `${graph.start} without ${who}`);
    const plays = 900;
    const lied = Array.from({ length: plays }, () => play(graph, bad, "lies")).filter((one) => one === "false").length / plays;
    const share = shareForged(graph, bad);
    same(lied > 0, isForged(graph, bad), `${graph.start} if ${who} lies`);
    ok(Math.abs(lied - share) < 0.13, `${graph.start}, ${who}: ${lied} played, ${share} worked out`);
    const strict = Array.from({ length: 250 }, () => play(graph, bad, "lies", true)).some((one) => one === "false");
    same(strict, isForged(graph, bad, { checked: true }), `${graph.start}, ${who}, with signatures checked`);
    ok(wayTo(graph, runs, who), `${graph.start}: a way to ${who} that the page can tell`);
  }
  ok(!isLost(graph, () => false) && !isForged(graph, () => false), `${graph.start} is fine when nobody does anything`);
  same(openZone(graph) === null, canForge(graph, runs, { checked: true }).length === 0, `${graph.start}: signed to the end, or still open`);
  // The page's whole argument: one more server never helps somebody take a name down, and never stops them forging it.
  for (const zone of graph.zones.filter((one) => one.name !== ROOT)) {
    const more = { ...graph, zones: graph.zones.map((one) => (one === zone ? { ...one, servers: [...one.servers, `extra.${one.parent === ROOT ? "test" : one.parent}`] } : one)) };
    const extra = (host) => (host.startsWith("extra.") ? "extra" : runs(host));
    const before = canLose(graph, runs), after = canLose(more, extra);
    ok(after.every((who) => before.includes(who)), `${graph.start}: one more server for ${zone.name}`);
    ok(canForge(graph, runs).every((who) => canForge(more, extra).includes(who)), `${graph.start}: one more server for ${zone.name}`);
  }
}

// Two zones whose servers are named only in each other can never be found.
const ring = { homes: ["a.x"], homeOf: { "n.b.y": "b.y", "n.a.x": "a.x" }, zones: [{ name: ROOT, parent: null, servers: [], signed: true }, { name: "x", parent: ROOT, servers: ["s.x"], signed: true }, { name: "y", parent: ROOT, servers: ["s.y"], signed: true }, { name: "a.x", parent: "x", servers: ["n.b.y"] }, { name: "b.y", parent: "y", servers: ["n.a.x"] }] };
ok(!foundZones(ring, () => false).has("a.x"), "a circle with no way in");
same(openZone(ring), "a.x");
// The servers of a signed zone cannot forge it. They can still forge an unsigned one below it (RFC 4035, 2.2).
ok(!forgedZones(ring, (host) => host === "s.x", { checked: true }).has("x"), "a signed zone holds");
ok(forgedZones(ring, (host) => host === "s.x", { checked: true }).has("a.x"), "an unsigned zone below it does not");

// Finding the servers, from answers made up here.
const SAYS = { "example/NS": ["ns.nic.example"], "shop.example/NS": ["a.shop.example", "b.host.test"], "test/NS": ["ns.nic.test"], "host.test/NS": ["a.host.test"], "example/DS": ["1"], "www.shop.example/A": ["192.0.2.1"] };
const KIND = { A: 1, NS: 2, CNAME: 5, DS: 43 };
const made = await walk("www.shop.example.", async (name, type) => ({ status: 0, records: (SAYS[`${name}/${type}`] ?? []).map((data) => ({ name, type: KIND[type], data })) }));
same(made.zones.map((zone) => zone.name).sort(), [".", "example", "host.test", "shop.example", "test"], "the side trip is found");
same(made.homeOf["b.host.test"], "host.test");
same(made.zones.filter((zone) => zone.signed).map((zone) => zone.name).sort(), [".", "example"]);
const alias = await walk("www.shop.example", async (name, type) => ({ status: 0, records: type === "A" ? [{ name, type: 5, data: "www.host.test." }, { name: "www.host.test.", type: 1, data: "192.0.2.1" }] : (SAYS[`${name}/${type}`] ?? []).map((data) => ({ name, type: KIND[type], data })) }));
same(alias.path, ["www.shop.example", "www.host.test"]);
same(alias.homes, ["shop.example", "host.test"], "an alias brings in the zone that it leads to");
await assert.rejects(walk("nowhere.example", async () => ({ status: 3, records: [] })), /no-such-name/);
await assert.rejects(walk("www.shop.example", async (name) => ({ status: 0, records: [{ name, type: 2, data: `ns.${name}.more.example` }] }), { most: 12 }), /too-many/);
ok(isUnder("a.b.c", "b.c") && !isUnder("ab.c", "b.c") && isUnder("b.c", "b.c"), "endings are whole labels");
for (const [host, own, who] of [["ns1.example.co.uk", "example.co.uk", "example.co.uk"], ["ns-1739.awsdns-25.co.uk", "awsdns-25.co.uk", "Amazon"], ["ns1.nhs.uk", "nhs.uk", "NHS England"], ["ext-dns-2.cern.ch", "cern.ch", "CERN"], ["a.gtld-servers.net", "gtld-servers.net", "Verisign"]]) { if (own !== "nhs.uk") same(registered(host), own); same(runs(host), who); }

// The charts, against plain counting.
ok(Math.abs(allGone(0.01, 3) - 1e-6) < 1e-15 && Math.abs(anyTurned(0.01, 2) - 0.0199) < 1e-12, "two operators and three");
for (const share of [0.2, 4 / 7]) {
  let all = 0;
  for (let bits = 0; bits < 64; bits++) { const on = [...Array(6).keys()].filter((k) => bits & (1 << k)); if (on.includes(0) && on.length >= 5) all += share ** on.length * (1 - share) ** (6 - on.length); }
  ok(Math.abs(all - fooled(share, 5, 1)) < 1e-12, `fooling a certificate company with ${share} of the servers`);
}

// The page: every link into it lands, every name has its row, and nothing unsafe or stale is left.
const page = file("dns/index.html"), script = file("dns/dns-page.js"), entries = JSON.parse(file("dns/index.json")).entries;
const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((one) => one[1]);
same(new Set(ids).size, ids.length, "every id is used once");
for (const { href } of entries) ok(!href.includes("#") || ids.includes(href.split("#")[1]), `${href} is on the page`);
same([...page.matchAll(/<tr><td><button type="button" data-name="([^"]+)"/g)].map((one) => one[1]).sort(), names.map((one) => one.start).sort(), "the table has every name");
for (const [, name] of page.matchAll(/data-name="([^"]+)"/g)) ok(names.some((one) => one.start === name), `${name} has been measured`);
for (const [, id] of script.matchAll(/\$\("([a-z-]+)"\)/g)) ok(ids.includes(id), `the script's #${id} is on the page`);
ok(/^\d{4}-\d\d-\d\d$/.test(measured), "the day it was measured");
const tokens = new Set([page, script, file("dns/reason.js")].flatMap((text) => [...text.matchAll(/(?:dns\.css|dns-page\.js|walk\.js|reason\.js|who-runs\.js)\?v=(\w+)/g)].map((one) => one[1])).concat(/const V = "(\w+)"/.exec(script)[1]));
same(tokens.size, 1, "one token for all its files");
ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(script), "names from outside are only ever set as text");
ok(script.includes('referrerPolicy: "no-referrer"'), "the resolver is not told where the question came from");
for (const text of [page, script, ...["walk", "reason", "sums", "who-runs"].map((one) => file(`dns/${one}.js`))]) ok(!/[\u2013\u2014]/.test(text), "no long dashes");
console.log(`DNS: ${count} checks on ${names.length} measured names pass.`);
