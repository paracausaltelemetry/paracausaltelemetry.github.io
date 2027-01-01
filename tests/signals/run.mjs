import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { APART, PLACES, START, THINGS, both, heard } from "../../signals/carry.js?v=sg11";
import { FOUND, JAMS, OVER, SKY, STEPS, along, code, listen, second, tells, where } from "../../signals/gps.js?v=sg11";
import { EXAMPLES, check24, flight, goodbye, headphones, network, place, ship, slices, speed, sum, tag } from "../../signals/make.js?v=sg11";
import { Misread, read } from "../../signals/read.js?v=sg11";
import { ANSWERS, ASKS, MARKS, STATIONS, glow, hzAt, hzWords, onScale, waveWords } from "../../signals/stations.js?v=sg11";
import { TOWN } from "../../js/launcher-town.js?v=1";

/*
 * Invisible signals (/signals/): the rules and the words, with no page. Run
 * `node tests/signals/run.mjs`.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const file = (path) => readFileSync(resolve(ROOT, path), "utf8");
let done = 0; const wrong = [];
const ok = (what, fine) => { done += 1; if (!fine) wrong.push(what); };
const same = (what, got, want) => ok(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`, JSON.stringify(got) === JSON.stringify(want));
const near = (what, got, want, by = 0.001) => ok(`${what}: got ${got}, wanted ${want}`, Math.abs(got - want) <= by);
const plain = (what, text, most = 200) => { ok(`${what}: "${text}" is too long (${text.length})`, text.length <= most); ok(`${what}: "${text}" has a long dash`, !/[\u2013\u2014]/.test(text)); ok(`${what}: "${text}" has a stray word`, !/\b(undefined|null|NaN)\b/.test(text)); };
const refuses = (what, text, words) => { try { read(text); ok(`${what} was read`, false); } catch (error) { ok(`${what}: ${error.constructor.name} ${error.message}`, error instanceof Misread && words.test(error.message)); } };
const said = (one, name) => one.parts.find((each) => each.name === name)?.value;

/* ---------- the dial ---------- */
ok("The dial goes up", STATIONS.every(({ hz }, k) => !k || hz > STATIONS[k - 1].hz)); same("No stop is there twice", new Set(STATIONS.map(({ id }) => id)).size, STATIONS.length);
for (const [k, one] of STATIONS.entries()) {
  near(`${one.id} is where the dial says`, hzAt(k) / one.hz, 1, 1e-9); plain(`${one.id}: what`, one.what, 150); plain(`${one.id}: reach`, one.reach, 40); plain(`${one.id}: drowned`, one.block, 90); plain(`${one.id}: stops`, one.stops, 150);
  for (const ask of Object.keys(ASKS)) { ok(`${one.id}: ${ask}`, one[ask].length === 2 && ANSWERS[one[ask][0]]); plain(`${one.id}: ${ask}`, one[ask][1], 215); }
  ok(`${one.id}: what is in the air`, one.says.length >= 2 && one.says.every(([name, value, kept]) => name && value && ["open", "same", "sealed"].includes(kept))); if (one.follow[0] === "yes") ok(`${one.id} can be followed, so something never changes`, one.says.some(([, , kept]) => kept === "same")); if (one.read[0] === "no") ok(`${one.id} cannot be read, so something is sealed`, one.says.some(([, , kept]) => kept === "sealed"));
}
same("Frequencies in words", [125e3, 13.56e6, 162e6, 1090e6, 5.5e9].map(hzWords), ["125 kHz", "13.56 MHz", "162.0 MHz", "1.09 GHz", "5.50 GHz"]); same("Waves in words", [125e3, 162e6, 1575.42e6].map(waveWords), ["2.4 km", "1.9 metres", "19 cm"]);
ok("The scale runs from end to end", STATIONS.every(({ hz }) => onScale(hz) >= 0 && onScale(hz) <= 1) && MARKS.every(([, hz]) => onScale(hz) > 0 && onScale(hz) < 1)); same("The drawing is the same each time", glow(3.1, 40, 7), glow(3.1, 40, 7));
{ // Every stop shows something, except GPS, which must not stand out at all.
  const loud = (k) => { let most = 0; for (let row = 0; row < 600; row += 1) for (let x = -30; x <= 30; x += 1) most = Math.max(most, glow(k + x / 100, row, x)); return most; }, gps = STATIONS.findIndex(({ id }) => id === "gps"), quiet = loud(gps);
  STATIONS.forEach((one, k) => { if (k !== gps) ok(`${one.id} shows on the dial (${loud(k).toFixed(2)} against ${quiet.toFixed(2)})`, loud(k) > quiet + 0.1); });
}

/* ---------- what you give away ---------- */
const all = Object.keys(THINGS); ok("Two places, further apart than a phone keeps its address", PLACES.length === 2 && APART > 15); ok("The walk starts with things on it", START.every((id) => THINGS[id]));
const matched = (carried, fixed = [], listener = {}) => both(carried, fixed, listener).matched.map((one) => one.id ?? one);
{ // Nothing that is fixed may be easier to follow than it was, and a closer listener never hears less.
  const listeners = [{}, { near: true }, { mast: true }, { near: true, mast: true }];
  for (const listener of listeners) { const before = matched(all, [], listener), after = matched(all, all, listener); ok("Fixing things never makes it worse", after.every((id) => before.includes(id))); ok("What has no fix stays", before.filter((id) => !THINGS[id].fix).every((id) => after.includes(id))); ok("A better listener hears no less", matched(all, [], {}).every((id) => before.includes(id))); plain("The sum of it", both(all, [], listener).words, 90); }
  same("A phone looking for Wi-Fi is never followed by it", listeners.some((one) => matched(["wifi"], [], one).length), false); same("A badge only from close by", [matched(["badge"]).length, matched(["badge"], [], { near: true }).length], [0, 1]); same("A phone number only with a fake mast", [matched(["network"]).length, matched(["network"], [], { mast: true }).length], [0, 1]);
  for (const listener of listeners) for (const { id, names, why, same: one } of both(all, [], listener).rows) { plain(`${id}: why`, why, 120); ok(`${id}: the two names agree with the answer`, !names || (names[0] === names[1]) === Boolean(one)); }
}
for (const id of all) { const one = heard(id, { fixed: false, near: true, mast: true }); if (one.names && /^..:/.test(one.names[0])) { const made = "26AE".includes(one.names[0][1]); ok(`${id}: an address that never changes is one set aside for examples`, made || one.names[0].startsWith("00:00:5E:00:53:")); } }

/* ---------- GPS ---------- */
// The first ten steps of each code, as the GPS specification prints them, in base eight.
for (const [number, octal] of [[1, "1440"], [3, "1710"], [7, "1131"], [11, "1642"], [19, "1633"], [22, "1763"], [28, "1774"]]) { const steps = code(number); same(`Satellite ${number}'s code`, Number.parseInt([...steps.slice(0, 10)].map((one) => one > 0 ? 1 : 0).join(""), 2).toString(8), octal); same(`Satellite ${number}: as many ones as it should have`, steps.reduce((a, b) => a + b, 0) ** 2, 1); }
const run = (options) => { const got = listen(options), fix = where(got), off = fix ? Math.hypot(fix.east, fix.north) : null; return { got, fix, off, signs: tells(got, off), left: got.filter(({ found }) => found).length }; };
for (const seed of [undefined, 3, 11, 19]) { const { off, signs, left } = run({ seed }); same(`Fine (${seed}): all found`, left, SKY.length); ok(`Fine (${seed}): ${off} metres out`, off < 15); same(`Fine (${seed}): nothing to notice`, Object.values(signs).some(Boolean), false); }
{ let last = 0; for (const jammer of JAMS) { const { got, left, signs } = run({ jammer }); ok(`A jammer at ${jammer} m is louder than one further off`, got[0].floor > last); last = got[0].floor; if (jammer >= 4000) ok(`At ${jammer} m it still works`, left >= 4 && !signs.lost); if (jammer <= 2000) same(`At ${jammer} m every satellite is lost`, [left, signs.lost], [0, true]); } }
for (let step = 0; step <= STEPS; step += 1) { const to = along(step / STEPS), { fix, signs, left } = run({ fake: { place: to, over: OVER } }); same(`Faked ${step}: all found`, left, SKY.length); ok(`Faked ${step}: it says where the faker wants`, Math.hypot(fix.east - to[0], fix.north - to[1]) < 25); same(`Faked ${step}: what shows`, [signs.noise, signs.loud, signs.alike, signs.two, signs.moved], [false, true, true, step >= 5, step >= 1 && Math.hypot(...to) > 90]); }
same("Nothing has two peaks unless a real one is underneath", run({}).got.some(second), false); ok("A match has to stand well clear of the noise", FOUND > 2); same("The drive starts at the car", along(0), [0, 0]); ok("and ends in the river, on the map of the town", TOWN.river && TOWN.main && Math.hypot(...along(1)) > 800);

/* ---------- messages, checked against ones that were printed by somebody else ---------- */
// mode-s.org's own examples, and gpsd's.
same("The check on an aircraft's message", check24("8D406B902015A678D4D220000000"), "AA4BDA"); same("Made and printed agree", flight("4840D6", "KLM1023", 0), "8D4840D6202CC371C32CE0576098");
{ const one = read("8D4840D6202CC371C32CE0576098"); same("Who", [said(one, "Flight"), one.facts.number, one.whole], ["KLM1023", "4840D6", true]); }
{ const one = read("8D40621D58C386435CC412692AD6\n8D40621D58C382D690C8AC2863A7"); near("Where, north", one.where.lat, 52.2572, 0.0001); near("Where, east", one.where.lon, 3.91937, 0.0001); same("How high", said(one, "Height"), "38,000 feet"); }
{ const one = read("8D485020994409940838175B284F"); near("How fast", one.facts.knots, 159.2, 0.01); near("Which way", one.facts.track, 182.88, 0.01); same("Down", one.facts.climb, -832); }
{ const one = read("!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5C"); same("A ship", [one.facts.number, said(one, "Doing"), one.whole], ["477553000", "moored", true]); near("Its place, north", one.facts.lat, 47.5828, 0.0001); near("and west", one.facts.lon, -122.3458, 0.0001); }
{ const one = read("!AIVDM,2,1,3,B,55P5TL01VIaAL@7WKO@mBplU@<PDhh000000001S;AJ::4A80?4i@E53,0*3E\n!AIVDM,2,2,3,B,1@0000000000000,2*55"); same("A ship's name", [one.facts.number, one.facts.name], ["369190000", "MT.MITCHELL"]); }
same("Slices of longitude", [slices(0), slices(10.4), slices(10.5), slices(52.25), slices(86.9), slices(89)], [59, 59, 58, 36, 2, 1]);
// What is made here has to come back the same, all over the world.
for (const lat of [-84, -61.3, -33.9, -0.01, 0.01, 12.4, 45, 59.9, 78.2]) for (const lon of [-179.9, -122.4, -0.01, 0.01, 4.1, 101.7, 179.9]) { const pair = read(`${place("D1B2C3", { lat, lon, feet: 31000, odd: false })}\n${place("D1B2C3", { lat, lon, feet: 31000, odd: true })}`); if (pair.where) { near(`North at ${lat}, ${lon}`, pair.where.lat, lat, 0.0001); near(`East at ${lat}, ${lon}`, pair.where.lon, lon, 0.001); } same(`${lat}, ${lon}: both arrived`, pair.whole, true); const there = read(ship({ number: 123456789, knots: 9.5, lat, lon, course: 271.5, heading: 270, second: 4 })); near(`A ship at ${lat}`, there.facts.lat, lat, 0.00001); near(`A ship at ${lon}`, there.facts.lon, lon, 0.00001); same("How it goes", [there.facts.knots, there.facts.course, there.facts.heading, there.whole], [9.5, 271.5, 270, true]); }
for (const track of [0, 61, 90, 183, 270, 359]) for (const climb of [-2048, 0, 1280]) { const one = read(speed("D1B2C3", { knots: 452, track, climb })); near(`Speed at ${track}`, one.facts.knots, 452, 1); ok(`Track ${track}: ${one.facts.track}`, Math.abs(((one.facts.track - track + 540) % 360) - 180) < 0.2); same(`Climb at ${climb}`, one.facts.climb, climb); }
{ const bent = "8D4840D6202CC371C32CE0576099", one = read(bent); same("One digit wrong is noticed", one.whole, false); ok("and said", /does not work out/.test(one.parts.at(-1).says)); same("A ship's too", read("!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5D").whole, false); }

for (const [id, [name, make]] of Object.entries(EXAMPLES)) {
  const one = read(make()); plain(`${id}: name`, name, 45); same(`${id} is whole`, one.whole, true); ok(`${id} has parts`, one.parts.length >= 3 && one.notes.length); for (const each of one.parts) { ok(`${id}: ${each.name} is in the message (${each.from} to ${each.to})`, each.from >= 0 && each.to > each.from && each.to <= one.text.length); plain(`${id}: ${each.name}`, `${each.value} ${each.says}`, 190); } for (const [, words] of one.notes) plain(`${id}: note`, words, 140);
}
{ const lost = read(EXAMPLES.tag[1]()), near = read(tag("5E:12:A7:40:9C:03", [1]).replace(/B2FC0100/, "B2FC0101")); same("A tag, away and near", [lost.facts.away, near.facts.away], [true, false]); same("Headphones", [read(headphones("00:00:5E:00:53:2A", "Kitchen speaker")).facts.name, read(headphones("00:00:5E:00:53:2A", "Kitchen speaker")).notes.some(([red, words]) => red && /whose/.test(words))], ["Kitchen speaker", false]); }
{ const wpa3 = read(network("00:00:5E:00:53:01", { name: "x", channel: 36, keys: 8, guard: 2 })), none = read(network("00:00:5E:00:53:01", { name: "", channel: 1, keys: 2, guard: 0 })); ok("WPA3 signs its goodbyes", /WPA3/.test(said(wpa3, "How you join")) && wpa3.facts.guard === 2); same("A hidden network", said(none, "Name"), "hidden"); ok("Nothing guards that one", none.notes.some(([red, words]) => red && /throws everybody off/.test(words))); same("Why it said goodbye", read(goodbye("00:00:5E:00:53:01", 3)).facts.why, 3); }
{ const nasty = read(headphones("00:00:5E:00:53:2A", "<img src=x>\u0007")); same("A name is left as it is, without anything hidden", nasty.facts.name, "<img src=x>·"); }
same("Spaces, colons and stars", [read("*8D4840D6202CC371C32CE0576098;").facts.number, read("80 00 00 00 ff ff ff ff ff ff 00 00 5e 00 53 01 00 00 5e 00 53 01 10 00 00 00 00 00 00 00 00 00 64 00 01 00 00 01 41").facts.name], ["4840D6", "A"]);
refuses("Nothing", "  ", /Paste a message/); refuses("A word", "hello", /any of the four/); refuses("Half a byte", "ABC", /odd number/); refuses("A short answer to radar", "02E197B00179C3", /too short/); refuses("GPS over a wire", "$GPGGA,1", /over a wire/); refuses("Half a ship", "!AIVDM,2,1,3,B,55P5TL01VIaAL@7WKO@mBplU@<PDhh000000001S;AJ::4A80?4i@E53,0*3E", /more than one part/); refuses("Not a ship", "!AIVDM,hello", /does not fit/); refuses("Far too long", "AB".repeat(900), /too long/); refuses("Cut short", "80000000FFFFFFFFFFFF00005E00530100005E00530110000000000000000000640001000020", /cut short|nothing|missing/);
{ let n = 9; const roll = () => { n = (n * 48271) % 2147483647; return n; }; for (let k = 0; k < 4000; k += 1) { const long = 1 + roll() % 60, text = Array.from({ length: long }, () => (roll() % 256).toString(16).padStart(2, "0")).join(""), typed = ["", "8D", "8000", "C000", "0201"][k % 5] + text; try { const one = read(typed); done += 1; for (const each of one.parts) if (/undefined|NaN/.test(each.value + each.says)) wrong.push(`${typed}: ${each.name} ${each.value}`); } catch (error) { ok(`${typed}: ${error}`, error instanceof Misread); } } }
for (const text of ["!AIVDM,1,1,,A,1,0*" + sum("AIVDM,1,1,,A,1,0"), "!AIVDM,1,1,,A,,0*26", "8D\n8D", "\n\n", "🙂", "!", "8D4840D6202CC371C32CE0576098\n!AIVDM"]) { try { read(text); done += 1; } catch (error) { ok(`${text}: ${error}`, error instanceof Misread); } }

/* ---------- the page and its entries ---------- */
const page = file("signals/index.html"), entries = JSON.parse(file("signals/index.json")).entries, builder = file("scripts/build-signals.mjs"), V = /const V = "(\w+)"/.exec(builder)[1];
for (const path of ["carry.js", "read.js", "signals-page.js"]) for (const [, name, v] of file(`signals/${path}`).matchAll(/from "\.\/([\w-]+\.js)\?v=(\w+)"/g)) same(`${path} asks for ${name}`, v, V);
const observer = new Set(JSON.parse(file("observer/data/catalog.json")).entries?.map(({ id }) => id) ?? []), catalogue = file("observer/data/catalog.json"); for (const [, id] of page.matchAll(/\/observer\/\?id=([\w-]+)/g)) ok(`${id} is in Observer`, observer.has(id) || catalogue.includes(`"${id}"`));
for (const [, id] of page.matchAll(/\/space-desk\/#([\w-]+)/g)) ok(`${id} is on the space desk`, file("space-desk/content/stories.json").includes(`"${id}"`));
const links = [...page.matchAll(/<li><a href="(https:[^"]+)" target="_blank"/g)].map(([, href]) => href); ok(`${links.length} sources, each once`, links.length > 40 && new Set(links).size === links.length); ok("No long dashes on the page", !/[\u2013\u2014]/.test(page)); same("One heading", (page.match(/<h1/g) ?? []).length, 1);
const good = (hash) => { if (!hash) return true; const [view, ...rest] = hash.split("-"), id = rest.join("-"); return view === "dial" ? !id || STATIONS.some((one) => one.id === id) : view === "carry" ? !id : view === "gps" ? ["", "jammed", "faked"].includes(id) : view === "read" && (!id || Boolean(EXAMPLES[id])); };
for (const entry of entries) { ok(`${entry.href} leads somewhere`, entry.href.startsWith("/signals/") && good(entry.href.split("#")[1] ?? "")); ok(`${entry.label}: ${entry.detail.length}`, entry.detail.length <= 90 && entry.terms?.length); } same("Every stop can be searched for", STATIONS.filter(({ id }) => !entries.some(({ href }) => href.endsWith(`#dial-${id}`))).map(({ id }) => id), []);
for (const [, href] of page.matchAll(/href="\/signals\/#([\w-]+)"/g)) ok(`#${href} leads somewhere`, good(href));

if (wrong.length) { console.error(`${wrong.length} of ${done} checks failed:\n${wrong.slice(0, 40).map((one) => `  ${one}`).join("\n")}`); process.exit(1); }
console.log(`Invisible signals: ${done} checks passed`);
