// DNS (/dns/): following a name. Four small zones, a computer and a resolver that each remember
// what they were told, and the rules for who has to be asked. The questions are worked out, never
// written in. No page in here, so tests/dns/run.mjs can check it.
import { message, parts } from "./wire.js?v=dn3";

const MINUTE = 60, HOUR = 3600, DAY = 86400;
/** Who answers for what. The two days are the root's own, and the rest is what this shop chose. */
export const ZONES = [
  { id: "root", apex: "", name: "The root", what: "Knows every ending", more: "The root is 13 addresses, run by 12 organisations from about 2,000 places. A resolver has them from the start.", records: [{ name: "example", type: "NS", ttl: 2 * DAY, said: "ns1.nic.example" }] },
  { id: "tld", apex: "example", name: ".example", what: "Knows every name under it", more: "Every ending has its own servers: .com, .uk and the rest. This is where the shop bought its name, and where that is written down.", records: [{ name: "shop.example", type: "NS", ttl: 2 * DAY, said: "ns1.shop.example" }, { name: "host.example", type: "NS", ttl: 2 * DAY, said: "ns1.host.example" }] },
  { id: "shop", apex: "shop.example", name: "shop.example", what: "The shop's own server", more: "Only this one gives the real answer. Everybody else repeats what it said, and it decides for how long they may.", records: [{ name: "www.shop.example", type: "A", ttl: 5 * MINUTE, said: "203.0.113.80" }, { name: "pay.shop.example", type: "CNAME", ttl: HOUR, said: "shop.host.example" }] },
  { id: "host", apex: "host.example", name: "host.example", what: "The company that takes payments", more: "It can move to a new address whenever it likes, and the shop has nothing to change.", records: [{ name: "shop.host.example", type: "A", ttl: MINUTE, said: "198.51.100.7" }] }
];
export const ZONE = Object.fromEntries(ZONES.map((one) => [one.id, one]));
/** How long "there is no such name" is remembered. The zone's owner sets it (RFC 2308). */
export const NOTHING = 15 * MINUTE;

export const NAMES = [
  { id: "site", name: "www.shop.example", what: "the shop's website" },
  { id: "alias", name: "pay.shop.example", what: "a name for another name" },
  { id: "typo", name: "wwww.shop.example", what: "a typing mistake" }
];
export const NAME = Object.fromEntries(NAMES.map((one) => [one.id, one]));
export const BEFORE = [["nobody", "Nobody"], ["other", "Somebody else"], ["you", "You"]];
export const AGO = [[30, "30 seconds"], [10 * MINUTE, "10 minutes"], [3 * DAY, "3 days"]];

const under = (name, apex) => apex === "" || name === apex || name.endsWith(`.${apex}`);
export const lasts = (seconds) => { const [many, word] = seconds >= 2 * DAY || seconds === DAY ? [seconds / DAY, "day"] : seconds >= HOUR ? [seconds / HOUR, "hour"] : seconds >= MINUTE ? [seconds / MINUTE, "minute"] : [seconds, "second"]; const n = Math.floor(many); return `${n} ${word}${n === 1 ? "" : "s"}`; };

/** What one server says to one question. */
export const reply = (zone, name, type) => {
  const own = zone.records.filter((one) => one.name === name);
  const exact = own.find((one) => one.type === type) ?? own.find((one) => one.type === "CNAME"); if (exact && exact.type !== "NS") return { kind: "answer", record: exact };
  const child = zone.records.find((one) => one.type === "NS" && under(name, one.name)); if (child) return { kind: "refer", record: child };
  return { kind: "nothing", ttl: NOTHING };
};

/** A memory: everything it was told, and when each thing has to be forgotten. */
export const memory = () => new Map();
const keep = (kept, key, one, now, ttl) => kept.set(key, { ...one, key, since: now, until: now + ttl, ttl });
const fresh = (kept, key, now) => { const one = kept.get(key); return one && one.until > now ? one : null; };

/** A resolver looks a name up. It starts from the nearest server that it still knows about. */
const resolve = (kept, asked, now, steps) => {
  let name = asked, least = Infinity; const chain = [];
  for (let guard = 0; guard < 12; guard++) {
    const nothing = fresh(kept, `${name}/nothing`, now); if (nothing) return { found: false, chain, left: Math.min(least, nothing.until - now) };
    const alias = fresh(kept, `${name}/CNAME`, now), hit = fresh(kept, `${name}/A`, now);
    if (hit) { chain.push(hit); return { found: true, address: hit.said, chain, left: Math.min(least, hit.until - now) }; }
    if (alias) { chain.push(alias); least = Math.min(least, alias.until - now); name = alias.said; continue; }
    // The nearest zone whose server is known. The root is always known: it comes with the program.
    const zone = ZONES.filter((one) => under(name, one.apex) && (one.apex === "" || fresh(kept, `${one.apex}/NS`, now))).sort((a, b) => b.apex.length - a.apex.length)[0];
    // It asks for one part more than that server is known to look after, and no more (RFC 9156).
    const known = parts(zone.apex).length, question = parts(name).slice(-(known + 1)).join("."), got = reply(zone, question, "A"), record = got.record;
    const sent = message({ name: question, type: "A" }), back = message({ reply: true, sure: got.kind !== "refer", found: got.kind !== "nothing", name: question, type: "A", answers: got.kind === "answer" ? [record] : [], owners: got.kind === "refer" ? [record] : [] });
    steps.push({ from: "resolver", to: zone.id, question, kind: got.kind, record, sent: sent.length, back: back.length });
    if (got.kind === "nothing") keep(kept, `${name}/nothing`, { name, type: "nothing", said: "no such name" }, now, got.ttl); else keep(kept, `${record.name}/${record.type}`, record, now, record.ttl);
    steps.at(-1).learns = got.kind === "nothing" ? { name, type: "nothing", said: "no such name", ttl: got.ttl } : record;
  }
  throw new Error("This name goes round in circles.");
};

/** A computer looks a name up: in its own memory first, then by asking its resolver. */
export const look = (own, shared, name, now) => {
  const steps = [], kept = fresh(own, name, now); if (kept) return { steps, from: "you", found: kept.found, address: kept.address, left: kept.until - now };
  steps.push({ from: "you", to: "resolver", question: name, kind: "ask" }); const asked = steps.length, got = resolve(shared, name, now, steps);
  // It is told how long is left, not how long there was at the start.
  keep(own, name, { name, found: got.found, address: got.address, said: got.address ?? "no such name" }, now, got.left);
  steps.push({ from: "resolver", to: "you", question: name, kind: got.found ? "told" : "none", address: got.address, left: got.left, chain: got.chain });
  return { steps, from: steps.length === asked + 1 ? "resolver" : "servers", found: got.found, address: got.address, left: got.left };
};

/** The whole story: who asked before and how long ago, then you ask. */
export const follow = (id, before = "nobody", ago = 30) => {
  const yours = memory(), theirs = memory(), shared = memory(), { name } = NAME[id]; if (before !== "nobody") look(before === "you" ? yours : theirs, shared, name, -ago);
  const shelf = (kept) => [...kept.values()].map((one) => ({ name: one.name, type: one.type ?? "A", said: one.said, ttl: one.ttl, left: Math.max(0, one.until) }));
  return { yours: shelf(yours), shared: shelf(shared), ...look(yours, shared, name, 0) };
};

/** One step, said out loud. */
export const say = (step) => {
  if (step.kind === "ask") return { asks: `Where is ${step.question}?`, says: null };
  if (step.kind === "told") return { asks: null, says: `${step.address}. Good for ${lasts(step.left)}.` };
  if (step.kind === "none") return { asks: null, says: `There is no such name. Good for ${lasts(step.left)}.` };
  const asks = step.kind === "refer" ? `Who looks after ${step.question}?` : `Where is ${step.question}?`;
  if (step.kind === "refer") return { asks, says: `Ask ${step.record.said}. Good for ${lasts(step.record.ttl)}.` };
  if (step.kind === "nothing") return { asks, says: `There is no such name. Good for ${lasts(NOTHING)}.` };
  return { asks, says: step.record.type === "CNAME" ? `That is another name for ${step.record.said}. Good for ${lasts(step.record.ttl)}.` : `${step.record.said}. Good for ${lasts(step.record.ttl)}.` };
};
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
export const words = (id, before, ago) => {
  const got = follow(id, before, ago), many = got.steps.filter((one) => one.from === "resolver" && one.to !== "you").length, last = got.steps.at(-1);
  if (got.from === "you") return { title: "Your computer remembers", say: `You asked ${lasts(ago)} ago, and the answer has ${lasts(got.left)} left. Nothing leaves your computer, so nobody sees this one.` };
  if (got.from === "resolver") return { title: "The resolver remembers", say: `${before === "you" ? "You" : "Somebody else"} asked it ${lasts(ago)} ago. It passes on what it was told, with ${lasts(got.left)} left to run. No other server hears of you.` };
  const title = `${COUNT[many]} ${many === 1 ? "server is" : "servers are"} asked`;
  if (before === "nobody") return { title, say: id === "alias" ? "The shop's server gives another name, so the resolver starts again with that one. It still knows who looks after .example, so it does not go back to the root." : id === "typo" ? "The shop's own server has to say it: nobody else can know that a name is missing. That answer is remembered too." : "Each one knows only who to ask next, until the shop's own server gives the answer. Everything on the way is remembered." };
  if (many === 1) return { title, say: `The answer from ${lasts(ago)} ago has run out, but the resolver still knows whom to ask. So it goes straight to ${ZONE[got.steps[1].to].name}. ${last.kind === "told" ? "If the address had changed, this is when you would find out." : ""}`.trim() };
  return { title, say: `Everything from ${lasts(ago)} ago has run out, even who looks after each part. So the resolver starts again from the root.` };
};
