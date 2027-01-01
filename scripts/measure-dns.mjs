import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canForge, canLose, serversOf } from "../dns/reason.js";
import { walk } from "../dns/walk.js";
import { registered, runs } from "../dns/who-runs.js";

/*
 * Measures the names on /dns/: which servers each one rests on, asked of Google's public
 * resolver. Run by hand, about 650 questions in all: `node scripts/measure-dns.mjs` writes
 * dns/measured.json, and with names after it only prints what it finds. Afterwards run
 * build-dns.mjs, which stops when the text no longer agrees, and tests/dns/run.mjs. An
 * operator shown as a bare domain is new: find out who owns its servers' network before
 * adding it to dns/who-runs.js.
 */

const NAMES = `www.who.int www.gov.uk www.nhs.uk www.bbc.co.uk www.parliament.uk www.bankofengland.co.uk www.whitehouse.gov www.nasa.gov
  www.google.com www.microsoft.com login.microsoftonline.com www.amazon.com www.apple.com www.cloudflare.com github.com www.wikipedia.org
  www.interpol.int www.un.org european-union.europa.eu www.icann.org www.ietf.org www.eff.org signal.org www.visa.com
  www.cam.ac.uk www.harvard.edu www.cornell.edu www.hackthebox.com tryhackme.com paracausaltelemetry.com`.split(/\s+/);

const AT_ONCE = 12;
const kept = new Map();
const waiting = [];
let busy = 0;
const pause = (time) => new Promise((done) => setTimeout(done, time));
async function fetchOne(name, type) {
  while (busy >= AT_ONCE) await new Promise((done) => waiting.push(done));
  busy++;
  try {
    for (let go = 1; ; go++) {
      try {
        const reply = await (await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, { signal: AbortSignal.timeout(9000) })).json();
        if (reply.Status === 2 && go < 3) { await pause(400); continue; } // the resolver gave up: ask once more
        return { status: reply.Status, records: (reply.Answer ?? []).map(({ name: owner, type: kind, data }) => ({ name: owner, type: kind, data })) };
      } catch (error) { if (go === 4) throw error; await pause(500); }
    }
  } finally { busy--; waiting.shift()?.(); }
}
const ask = (name, type) => { const key = `${name}/${type}`; if (!kept.has(key)) kept.set(key, fetchOne(name, type)); return kept.get(key); };

const wanted = process.argv.slice(2);
const graphs = await Promise.all((wanted.length ? wanted : NAMES).map((name) => walk(name, ask, { most: 900 })));
for (const graph of graphs) {
  const forge = canForge(graph, runs);
  console.log(`${graph.start}: ${serversOf(graph).length} servers; could forge it: ${forge.join(", ")}; for a checking resolver: ${canForge(graph, runs, { checked: true }).join(", ") || "nobody"}; could take it down: ${canLose(graph, runs).join(", ") || "nobody"}`);
  for (const who of forge) if (serversOf(graph).some((host) => registered(host) === who)) console.log(`  not labelled: ${who}`);
}
console.log(`${kept.size} questions`);
if (!wanted.length) {
  const names = graphs.map(({ start, path, homes, zones, homeOf }) => ({ start, path, homes, zones, homeOf: Object.fromEntries(zones.flatMap((zone) => zone.servers).filter((host) => homeOf[host]).map((host) => [host, homeOf[host]])) }));
  writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../dns/measured.json"), `${JSON.stringify({ measured: new Date().toISOString().slice(0, 10), names })}\n`);
}
