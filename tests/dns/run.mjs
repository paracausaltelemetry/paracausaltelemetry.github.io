import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { FAKE, GUARD, GUARDS, LIE, LIES, LINE, REAL, TAMPER, chain, chainWords, covers, evenChance, makeChain, play, verdict } from "../../dns/faked.js";
import { LOADS, SAYS, OTHERS, PACES, SIGNS, THIEF, carry, hourOf, long, measure, nameFor, pack, readable, room, thiefNames, unpack, words as hiddenWords } from "../../dns/hidden.js";
import { AGO, BEFORE, NAMES, NOTHING, ZONE, ZONES, follow, lasts, reply, say, words } from "../../dns/lookup.js";
import { ENDS, LETTERS, POLICIES, SHOP, advice, explain, judge, owner, records, right, score, spf, within } from "../../dns/mail.js";
import { PLACE, WAYS, because, glimpse, know, learns, messages, told } from "../../dns/seen.js";
import { LONGEST_NAME, LONGEST_PART, check, data, fits, from64, hex, keyTag, message, nameBytes, pointer, read, zoneKey } from "../../dns/wire.js";

/*
 * DNS (/dns/): the rules behind the five views, with no page. Real messages and signatures, held
 * against the numbers printed in the standards. Then who is asked, who can read it, how far a lie
 * gets, which letters arrive, and how much a hidden message has to show of itself.
 * Run `node tests/dns/run.mjs`.
 */
let count = 0;
const ok = (value, note) => { assert.ok(value, note); count += 1; };
const same = (a, b, note) => { assert.deepEqual(a, b, note); count += 1; };
const sentence = (one) => ok(/^(?:[A-Z0-9.]|\S+\.\S).*[.]$/s.test(one) && !/undefined|null|NaN|\u2013|\u2014/.test(one), one);

/* ---------- messages (RFC 1035) and signatures (RFC 6605, section 6.1) ---------- */
same(hex(nameBytes("F.ISI.ARPA")), "01660369736904617270" + "6100", "a name, as in the standard's own example");
const asked = message({ id: 0xabcd, name: "www.example.com", type: "A" }); same(hex(asked), "abcd01000001000000000000" + "03777777076578616d706c6503636f6d00" + "00010001", "a question");
const long2 = message({ reply: true, sure: true, name: "a.b.example", type: "A", answers: [{ name: "a.b.example", type: "CNAME", ttl: 60, said: "c.b.example" }, { name: "c.b.example", type: "A", ttl: 5, said: "192.0.2.7" }] }), back = read(long2);
same([back.reply, back.sure, back.found, back.name, back.type, back.end], [true, true, true, "a.b.example", "A", long2.length], "an answer is read back whole"); same(back.answers, [{ name: "a.b.example", type: "CNAME", ttl: 60, said: "c.b.example" }, { name: "c.b.example", type: "A", ttl: 5, said: "192.0.2.7" }], "with both records, and names that point back");
ok(long2.length < 12 + 13 + 4 + 2 * (13 + 10) + 13 + 4, "a name that was written before is not written again"); same(read(message({ reply: true, found: false, name: "x.example", type: "A" })).found, false, "no such name");
const post = read(message({ reply: true, name: "example", type: "MX", answers: [{ name: "example", type: "MX", ttl: 60, said: "10 mail.example" }] })); same(post.answers[0].said, "10 mail.example", "where mail goes"); assert.throws(() => read(Uint8Array.from([...message({ name: "", type: "A" }).slice(0, 12), 0xc0, 12, 0, 1, 0, 1]))); count += 1;
ok(fits(`${"a".repeat(63)}.example`) && !fits(`${"a".repeat(64)}.example`) && !fits(Array(64).fill("abc").join(".")), "how long a name may be"); same([LONGEST_PART, LONGEST_NAME], [63, 253]);
const key = zoneKey(from64("GojIhhXUN/u4v54ZQqGSnyhWJwaubCvTmeexv7bR6edbkrSqQpF64cYbcB7wNcP+e+MAnLr+Wi9xMWyQLc8NAA==")); same(keyTag(key), 55648, "the number of the key in RFC 6605");
same(hex((await pointer("example.net", key)).digest), "b4c8c1fe2e7477127b27115656ad6256f424625bf5c1e2770ce6d6e37df61d17", "and what its parent says about it");
const at = (...parts) => Date.UTC(...parts) / 1000, printed = { name: "www.example.net", type: "A", ttl: 3600, says: ["192.0.2.1"], zone: "example.net", tag: 55648, from: at(2010, 7, 12, 10, 4, 39), until: at(2010, 8, 9, 10, 4, 39) }, signature = from64("qx6wLYqmh+l9oCKTN6qIc+bw6ya+KJ8oMz0YP107epXAyGmt+3SNruPFKG7tZoLBLlUzGGus7ZwmwWep666VCw==");
same(await check(key, printed, signature), true, "the signature that is printed there is good"); for (const other of [{ says: ["192.0.2.2"] }, { name: "wwx.example.net" }, { ttl: 60 }, { until: printed.until + 1 }]) same(await check(key, { ...printed, ...other }, signature), false, `and not for ${Object.keys(other)}`);
same(hex(data("MX", "10 a.example")), "000a01610765786" + "16d706c6500"); same(data("TXT", "x".repeat(300)).length, 302, "long words go in pieces of 255");

/* ---------- following a name ---------- */
const servers = (got) => got.steps.filter((one) => one.from === "resolver" && one.to !== "you").map((one) => one.to), ask = (...how) => follow(...how);
same(servers(ask("site")), ["root", "tld", "shop"], "from nothing, three are asked"); same(servers(ask("alias")), ["root", "tld", "shop", "tld", "host"], "another name means going on from there"); same(servers(ask("typo")), ["root", "tld", "shop"], "only the shop can say that a name is missing");
same(ask("site").steps.map((one) => one.question), ["www.shop.example", "example", "shop.example", "www.shop.example", "www.shop.example"], "each is asked for one part more, and no more (RFC 9156)");
same([ask("site").address, ask("alias").address, ask("typo").found], ["203.0.113.80", "198.51.100.7", false], "what comes out"); same(ask("alias").left, 60, "the shorter of two times counts"); same(ask("typo").left, NOTHING, "no is remembered as well (RFC 2308)");
same([ask("site", "other", 30).from, ask("site", "you", 30).from, servers(ask("site", "other", 600)), servers(ask("site", "you", 259200))], ["resolver", "you", ["shop"], ["root", "tld", "shop"]], "what is remembered, and for how long"); same(ask("site", "other", 30).left, 270, "it passes on what is left, and not the whole"); same(servers(ask("alias", "other", 600)), ["host"], "the first half is still known after ten minutes");
for (const { id, name } of NAMES) for (const [before] of BEFORE) for (const [ago] of AGO) {
  const got = follow(id, before, ago), told2 = words(id, before, ago); sentence(told2.say); ok(!/[.]$/.test(told2.title), told2.title); same(Boolean(got.found), id !== "typo", `${id} ends the same whoever asked before`);
  if (got.found) same(got.address, id === "site" ? "203.0.113.80" : "198.51.100.7", "with the same address"); ok(got.left > 0, "and time left");
  for (const step of got.steps) { const line = say(step); ok(line.asks || line.says, step.kind); if (line.says) sentence(line.says); if (line.asks) ok(/\?$/.test(line.asks), line.asks); if (!step.sent) continue; const { kind, record } = reply(ZONE[step.to], step.question, "A"); same(kind, step.kind, "the server says so itself"); const bytes = message({ name: step.question, type: "A" }); same(step.sent, bytes.length, "its size is the size of a real one"); same(read(bytes).name, step.question); ok(step.back >= step.sent, "an answer repeats the question"); if (record) same(step.learns, record); }
  for (const one of [...got.yours, ...got.shared]) { ok(one.left >= 0 && one.left <= one.ttl, `${one.name} has ${one.left} left`); same(one.left, Math.max(0, one.ttl - ago), `${one.name} was learned then`.replace("then", "when they asked")); }
  if (before === "you") ok(got.yours.length === 1, "your computer keeps the answer, and not the way"); if (before === "nobody") same([got.yours, got.shared], [[], []]);
}
for (const zone of ZONES) { ok(zone.records.length, zone.id); sentence(zone.more); for (const one of zone.records) ok(one.name.endsWith(zone.apex), `${one.name} is in ${zone.name}`); } same([lasts(30), lasts(60), lasts(270), lasts(172800), lasts(3600)], ["30 seconds", "1 minute", "4 minutes", "2 days", "1 hour"]);

/* ---------- who can read it ---------- */
const both = { hello: true, shared: true };
same([know("open"), know("open", both), know("sealed"), know("sealed", { hello: true }), know("sealed", both)], [["network", "provider", "resolver"], ["network", "provider", "resolver"], ["network", "provider", "resolver"], ["network", "provider", "resolver"], ["resolver"]], "sealing the question is not enough by itself");
same([know("relay"), know("relay", both), know("vpn"), know("vpn", both)], [["network", "provider"], [], ["vpn"], ["vpn"]], "a relay splits it, and a VPN moves it");
for (const { id, places } of WAYS) for (const hello of [false, true]) for (const shared of [false, true]) {
  const how = { hello, shared }, all = learns(id, how), line = told(id, how); sentence(line.say); same(Object.keys(all), places, "every place, in order"); ok(all.site.name, "the website knows its own name"); same(all.site.who, id !== "vpn", "and who visits, but for a VPN"); same([all.servers.who, all.servers.name], [false, true], "the servers are asked by the resolver, and not by you");
  same(know(id, how).length === 0, line.title.startsWith("Nobody"), line.title); if (hello) ok(know(id, how).length <= know(id, { hello: false, shared }).length, "sealing more never shows more");
  for (const place of places) { ok(because(id, place, how) && PLACE[place], place); for (const one of messages(id, how)) { const got = glimpse(one, place, how); same(got !== null, one.stops.includes(place), "only what goes past"); if (got?.reads) ok(got.name, "who reads it knows it"); } }
}

/* ---------- how it is faked ---------- */
const only = (...ids) => new Set(ids), stopped = (lie) => GUARDS.filter((one) => !play(lie, only(one.id)).works).map((one) => one.id);
same(Object.fromEntries(LIES.map((one) => [one.id, stopped(one.id)])), { account: ["lock"], record: ["tidy"], road: ["signed", "padlock"], memory: ["signed", "padlock"], network: ["sealed", "padlock"], computer: [] }, "what stops what");
for (const { id, ...lie } of LIES) { for (const one of [lie.say, lie.real]) sentence(one); ok(lie.title && lie.who, id); const bare = play(id, only()); same(bare.told, LINE.slice(LINE.findIndex((one) => one.id === id)).map((one) => one.id), "with nothing in the way, everything after it is told"); }
for (let bits = 0; bits < 2 ** GUARDS.length; bits += 1) { const on = new Set(GUARDS.filter((_, k) => (bits >> k) & 1).map((one) => one.id)); for (const { id } of LIES) { const got = play(id, on), line = verdict(id, on); same(got.works, ![...on].some((one) => covers(GUARD[one], id)), "it works if nothing covers it"); same(got.works, got.told.includes("browser"), "then it reaches the browser"); ok(line.title, id); if (line.say) sentence(line.say); if (got.stop) ok(!got.told.includes(got.stop.at), "whoever refuses it is not told it"); for (const more of GUARDS) ok(play(id, new Set([...on, more.id])).told.length <= got.told.length, "one more never makes it worse"); } }
// RFC 5452, section 8.1: with 7,000 a second, 7 seconds for one port, and about 116 hours for 64,000.
ok(evenChance({ ports: 1 }) > 6 && evenChance({ ports: 1 }) < 7, "seconds"); ok(Math.abs(evenChance({ ports: 64000 }) / 3600 - 116) < 1.5, "days"); ok(LIE.memory, "the lie that needs it");
const keys = await makeChain(), ends = {}; for (const [id] of TAMPER) { const got = await chain(keys, id); ends[id] = got.links.flatMap((one) => [one.keyGood, one.signGood]).indexOf(false); same(got.good, ends[id] < 0); same(got.address, id === "nothing" ? REAL : FAKE); for (const one of chainWords(id)) ok(one.length > 9, id); sentence(chainWords(id)[1]); }
same(ends, { nothing: -1, address: 5, resign: 5, key: 4, pointer: -1 }, "each lie is caught in its own place, and the last is not");

/* ---------- mail ---------- */
ok(within("198.51.100.40", "198.51.100.0/26") && !within("198.51.100.200", "198.51.100.0/26") && within("192.0.2.1", "192.0.2.1"), "ranges"); same([owner("a.b.shop.example"), owner(SHOP)], [SHOP, SHOP]);
const book = { a: "v=spf1 ip4:192.0.2.0/24 ~all", b: "v=spf1 include:a -all", c: "v=spf1 ip4:192.0.2.9", d: "words" }; same([spf(book, "a", "192.0.2.4"), spf(book, "a", "203.0.113.1"), spf(book, "b", "192.0.2.4"), spf(book, "b", "203.0.113.1"), spf(book, "c", "203.0.113.1"), spf(book, "d", "192.0.2.4"), spf(book, "z", "192.0.2.4")], ["pass", "softfail", "pass", "fail", "neutral", "none", "none"], "SPF, as RFC 7208 says");
const full = { spf: true, dkim: true, news: true, policy: "reject" }, end = (on) => Object.fromEntries(LETTERS.map((one) => [one.id, judge(one.id, on).ends])); same(end(full), { own: "in", news: "in", forward: "in", list: "refused", fake: "refused", part: "refused", alike: "in" }, "everything on");
same(score({ policy: "reject" }), { lost: 4, fakes: 1 }, "starting at the end loses the shop's own mail"); same(score({ policy: "none-yet" }), { lost: 0, fakes: 3 }); same(judge("forward", { spf: true, policy: "reject" }).ends, "refused", "a letter that is passed on needs the signature"); same(judge("news", { ...full, news: false }).ends, "refused", "a newsletter company has to sign as the shop");
for (const spf2 of [false, true]) for (const dkim of [false, true]) for (const news of [false, true]) for (const [policy] of POLICIES) {
  const on = { spf: spf2, dkim, news, policy }; sentence(advice(on)); for (const { id } of LETTERS) { const got = judge(id, on), line = explain(id, on); ok(ENDS[got.ends], got.ends); same(got.pass, line.checks.some((one) => one[1]), "one of the two is enough"); for (const one of line.checks) sentence(one[2]); sentence(line.why); same(right(got), got.letter.real === (got.ends === "in")); if (["none", "none-yet"].includes(policy)) same(got.ends, "in", "nothing is stopped until somebody says so"); }
  for (const id of ["fake", "part"]) ok(!judge(id, on).pass, "nobody passes in the shop's name"); ok(judge("alike", on).pass, "and a name of their own always does"); for (const one of Object.values(records(on))) ok(/^v=(spf1|DMARC1)/.test(one), one);
}

/* ---------- hidden messages ---------- */
// RFC 4648, section 10, in small letters and without the padding.
for (const [plain, packed] of [["f", "my"], ["fo", "mzxq"], ["foo", "mzxw6"], ["foob", "mzxw6yq"], ["fooba", "mzxw6ytb"], ["foobar", "mzxw6ytboi"]]) { same(pack(new TextEncoder().encode(plain)), packed); same(new TextDecoder().decode(unpack(packed)), plain); }
const { letters, bytes } = room(); same(bytes, Math.floor(letters * 5 / 8)); const most = nameFor(new Uint8Array(bytes).fill(255), 999999); ok(fits(most) && most.length > LONGEST_NAME - 4, `a full name is ${most.length} long`); ok(!fits(nameFor(new Uint8Array(bytes + 3), 999999)), "and not much more would go in");
for (const [load, , size] of LOADS) for (const [pace, , rate] of PACES) { const got = carry(load, pace), line = hiddenWords(load, pace); ok(got.names * bytes >= size && (got.names - 1) * bytes < size, "as many names as it takes"); ok(Math.abs(got.seconds * rate - got.names) < 1e-6, "for as long as it takes"); sentence(line.say); ok(!/undefined|NaN/.test(line.title), line.title); ok(line.shows >= 2, "there is always something to see"); const rows = hourOf(load, pace); for (const row of rows) for (const name of row.list) ok(fits(name) && name.endsWith(row.at), name); }
const hour = Object.fromEntries(hourOf("staff", "steady").map((one) => [one.id, measure(one)])); same(Object.fromEntries(Object.entries(hour).map(([id, one]) => [id, SIGNS.filter((x) => one.signs[x.id]).map((x) => x.id)])), { corp: ["many"], news: ["many"], cdn: ["many"], virus: ["many", "once", "long"], thief: ["many", "once", "long", "alone"] }, "a virus scanner looks almost the same");
same(hourOf("staff", "steady"), hourOf("staff", "steady"), "the same hour every time"); for (const one of OTHERS) same(measure(hourOf("staff", "steady").find((x) => x.id === one.id)).asks, one.asks);
const first = readable(thiefNames("customers", "steady")[0]); ok(first.text.startsWith("order 20931") && first.number === "1" && first.fits, "a name can be opened again"); same(readable(thiefNames("password", "slow")[0]).text, "a password of 24 letters"); same(new TextEncoder().encode("a password of 24 letters").length, 24); for (const one of Object.values(SAYS)) { ok(!/\d{13}|@/.test(one), "nothing in it looks like a person or a card"); ok(one.length > 23, one); } same([long(1), long(90), long(86400 * 400)], ["1 second", "2 minutes", "1 year"]); ok(THIEF.endsWith(".example"));

/* ---------- the page ---------- */
const file = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"), page = file("dns/index.html"), script = file("dns/dns-page.js"), text = [page, script, ...["wire", "lookup", "seen", "faked", "mail", "hidden"].map((name) => file(`dns/${name}.js`))].join("\n");
ok(!/[\u2013\u2014]/.test(text), "no long dashes"); ok(!/https?:\/\/(?!paracausaltelemetry\.com|www\.w3\.org\/2000\/svg)[^"'\s]*/.test(script), "the script talks to nobody"); const catalog = file("observer/data/catalog.json"); for (const [, id] of page.matchAll(/\/observer\/\?id=([\w-]+)/g)) ok(catalog.includes(`"${id}"`), `Observer has ${id}`);
const inside = { lookup: NAMES.map((one) => one.id), seen: WAYS.map((one) => one.id), faked: LIES.map((one) => one.id), mail: LETTERS.map((one) => one.id), hidden: LOADS.map(([id]) => id) }; for (const [, id] of `${page}${file("dns/index.json")}`.matchAll(/\/dns\/#([\w.-]+)"/g)) { const [view, name] = id.split("-"); ok(inside[view] && (!name || inside[view].includes(name)), id); }
for (const [, path] of page.matchAll(/href="\/((?:signing-in|packets|certificates|internet-weather|threat-actors|field-guides|active-directory)\/[^"#?]*)/g)) ok(existsSync(new URL(`../../${path}index.html`, import.meta.url)), path);
console.log(`DNS: ${count} checks passed`);
