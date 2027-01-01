// Tests for Quantum (/quantum/). The chances in the figure are worked out a second way, by running the
// whole machine gate by gate on every one of its 4,096 numbers, and the fractions by trying every one.
// Then the words on the page are held to the sums. Run `node tests/quantum/run.mjs`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KEYS, Q, SLIPS, chances, clean, dice, finish, fraction, gcd, keyOf, knock, left, normal, reach, remainders, rhythm, steps, throwOf, turns, wins } from "../../quantum/arrows.js";

let count = 0;
const ok = (value, words) => { count += 1; assert.ok(value, words); }, same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); };
const near = (a, b, by, words) => ok(Math.abs(a - b) <= by, `${words}: ${a} and ${b}`);
const DASH = /[\u2013\u2014]/, LOCKS = ["15", "21", "none"], from = (name) => readFileSync(new URL(`../../quantum/${name}`, import.meta.url), "utf8");

/* ---------- the remainders ---------- */
for (const n of [15, 21]) { const list = remainders(String(n)), r = rhythm(n); list.forEach((one, step) => same(BigInt(one), 2n ** BigInt(step) % BigInt(n), `2 to the ${step}, over ${n}`)); ok(list.every((one, step) => step < r || one === list[step - r]) && new Set(list.slice(0, r)).size === r, `${n} goes round in ${r}`); }
const mixed = remainders("none"); same(mixed.toSorted(), remainders("21").toSorted(), "the same remainders"); ok(mixed.some((one, step) => one !== remainders("21")[step])); for (let r = 1; r <= Q / 2; r++) ok(mixed.some((one, step) => step >= r && one !== mixed[step - r]), `no order, yet it goes round in ${r}`);
same([keyOf("none").n, keyOf("15").n, keyOf("21").n], [21, 15, 21]); for (const { n, primes: [a, b] } of Object.values(KEYS)) same([a * b, gcd(a, b), gcd(n, a)], [n, 1, a]);

/* ---------- the machine, gate by gate ---------- */
// Seven qubits for the step and five for the remainder. Each gate touches the whole list, as it would in the
// real thing, and nothing here uses an arrow.
const ROOM = 32, SIZE = Q * ROOM;
const mix = (re, im, bit) => { const at = 1 << bit, k = Math.SQRT1_2; for (let i = 0; i < SIZE; i++) { if (i & at) continue; const j = i | at, [a, b, c, d] = [re[i], im[i], re[j], im[j]]; re[i] = (a + c) * k; im[i] = (b + d) * k; re[j] = (a - c) * k; im[j] = (b - d) * k; } };
const twist = (re, im, one, two, turn) => { const both = (1 << one) | (1 << two), c = Math.cos(turn), s = Math.sin(turn); for (let i = 0; i < SIZE; i++) if ((i & both) === both) { const [a, b] = [re[i], im[i]]; re[i] = a * c - b * s; im[i] = a * s + b * c; } };
function machine(lock, stop) {
  const list = remainders(lock); let re = new Float64Array(SIZE), im = new Float64Array(SIZE); re[0] = 1; for (let q = 5; q < 12; q++) mix(re, im, q);
  const next = new Float64Array(SIZE); for (let i = 0; i < SIZE; i++) next[(i & ~(ROOM - 1)) | ((i & (ROOM - 1)) ^ list[i >> 5])] = re[i]; re = next; if (stop) return [re, im];
  for (let q = 6; q >= 0; q--) { mix(re, im, q + 5); for (let k = q - 1; k >= 0; k--) twist(re, im, q + 5, k + 5, Math.PI / 2 ** (q - k)); } return [re, im];
}
const flip = (y) => Number(`0b${y.toString(2).padStart(7, "0").split("").reverse().join("")}`); // the last gates leave the answer back to front
const seen = ([re, im], rest, back) => { const out = new Float64Array(Q); for (let y = 0; y < Q; y++) { const i = (back ? flip(y) : y) * ROOM + rest; out[y] = re[i] ** 2 + im[i] ** 2; } const all = out.reduce((a, b) => a + b, 0); return [out.map((one) => one / all), all]; };
for (const lock of LOCKS) {
  const end = machine(lock), now = machine(lock, true); let whole = 0;
  for (const rest of new Set(remainders(lock))) { const [real, all] = seen(end, rest, true), ours = chances(steps(lock, rest)); whole += all; near(all, steps(lock, rest).length / Q, 1e-9, `${lock}: how often ${rest} is read`); let worst = 0; for (let y = 0; y < Q; y++) worst = Math.max(worst, Math.abs(real[y] - ours[y])); near(worst, 0, 1e-9, `${lock} and ${rest}: the arrows and the machine`); }
  near(whole, 1, 1e-9, lock); for (let x = 0; x < Q; x++) { const one = now[0].slice(x * ROOM, (x + 1) * ROOM).reduce((sum, a) => sum + a * a, 0); near(one, 1 / Q, 1e-9, `${lock}: looking straight away`); }
}

/* ---------- arrows, chances and slips ---------- */
for (const lock of LOCKS) for (const [slip] of SLIPS) { const marked = steps(lock, 1), parts = chances(marked, clean(slip, keyOf(lock).gates)); near(parts.reduce((a, b) => a + b, 0), 1, 1e-9, `${lock} at ${slip}`); ok(parts.every((one) => one >= -1e-12)); }
for (const lock of LOCKS) { const marked = steps(lock, 1); same(reach(turns(marked, 0)), marked.length, "at 0 every arrow points the same way"); for (let y = 1; y < Q; y++) near(reach(turns(marked, y)), reach(turns(marked, Q - y)), 1e-9, `${lock}: ${y} and its opposite`); }
same(SLIPS.map(([slip]) => slip), [0, 1e-4, 1e-3, 1e-2]); ok(SLIPS.every(([slip, words]) => (slip ? words.replaceAll(",", "").endsWith(` ${1 / slip}`) : words === "never slips"))); same([clean(0, 2405), Math.abs(knock(1))], [1, 0]);
// Arrows knocked off their turns have to give, on average, the chances that the sentence quotes.
for (const [lock, slip] of [["21", 1e-4], ["21", 1e-3], ["15", 1e-2]]) {
  const kept = clean(slip, keyOf(lock).gates), wide = knock(kept), marked = steps(lock, 1), want = chances(marked, kept), got = new Float64Array(Q), random = dice(99), TIMES = 3000;
  for (let run = 0; run < TIMES; run++) { const off = marked.map(() => wide * normal(random)); let all = 0; for (let y = 0; y < Q; y++) { const one = reach(turns(marked, y).map((turn, i) => turn + off[i])) ** 2 / (Q * marked.length); got[y] += one / TIMES; all += one; } if (run < 50) near(all, 1, 1e-9, "one knocked run is still whole"); }
  for (let y = 0; y < Q; y++) near(got[y], want[y], 0.004 + want[y] * 0.04, `${lock} at ${slip}: answer ${y}`);
}
// The dice are fair, and do not fall off the end.
const random = dice(7), parts = chances(steps("21", 1)), tally = new Uint32Array(Q); for (let i = 0; i < 200000; i++) tally[throwOf(parts, random)] += 1; parts.forEach((one, y) => near(tally[y] / 200000, one, 0.004, `throws of ${y}`)); same([throwOf(parts, () => 0), throwOf(parts, () => 0.9999999999999999)].map((y) => y >= 0 && y < Q), [true, true]); ok(dice(5)() === dice(5)() && dice(5)() !== dice(6)());

/* ---------- from an answer to the key ---------- */
for (const n of [15, 21]) {
  for (let y = 0; y < Q; y++) {
    const [top, bottom] = fraction(y, n), miss = (k) => Math.min((k * y) % Q, Q - ((k * y) % Q)); let best = 1; for (let k = 2; k < n; k++) if (miss(k) < miss(best)) best = k; same([top, bottom], [Math.round((best * y) / Q), best], `${y} in 128, for ${n}`); ok(gcd(top, bottom) === 1);
    const out = finish(y, n), turnsBack = left(n, bottom) === 1, half = bottom % 2 ? 0 : left(n, bottom / 2);
    same(Boolean(out.won), top > 0 && turnsBack && half !== 1 && half !== n - 1, `${y} for ${n}`); ok(out.won ? !out.why : ["nothing", "wrong", "part", "round"].includes(out.why), `${y} for ${n} says neither`);
    if (out.won) { same(out.primes, KEYS[n].primes); same([gcd(out.half - 1, n), gcd(out.half + 1, n)].toSorted((a, b) => a - b), KEYS[n].primes); ok(bottom % rhythm(n) === 0); } if (out.why === "part") ok(rhythm(n) % bottom === 0 && bottom < rhythm(n)); if (out.why === "round") ok((bottom / rhythm(n)) % 2 === 0); if (out.why === "nothing") same(top, 0);
  }
  same(wins(n), Array.from({ length: Q }, (_, y) => y).filter((y) => finish(y, n).won)); ok(wins(n).every((y) => wins(n).includes(Q - y)), `${n}: what works on one side works on the other`);
}

/* ---------- what was asked of the sites ---------- */
const file = JSON.parse(from("measured.json")), { sites } = file; same(new Set(sites.map(([name]) => name)).size, 113); ok(/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(file.measured) && Date.parse(file.measured) <= Date.now() && file.with.length === 2);
for (const [name, group, proof, ...more] of sites) { ok(/^[a-z0-9.-]+\.[a-z]+$/.test(name) && !name.startsWith("www."), name); ok(["X25519MLKEM768", "X25519", "prime256v1"].includes(group) && /^(RSA-(2048|4096)|P-(256|384))$/.test(proof) && !more.length, `${name}: ${group} ${proof}`); }
const old = sites.filter(([, group]) => !group.includes("MLKEM")).map(([name]) => name);

/* ---------- the page says what was worked out ---------- */
const page = from("index.html"), says = page.replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1"); ok(!/undefined|NaN|\[object/.test(page)); ok(!DASH.test(page) && !DASH.test(from("quantum-page.js")) && !DASH.test(from("index.json")));
const won = (n, slip) => { const all = chances(steps(String(n), 1), clean(slip, KEYS[n].gates)); return Math.round(wins(n).reduce((sum, y) => sum + all[y], 0) * 100); };
for (const said of [`gives the key away ${won(21, 0)} times in 100`, `${steps("21", 1).length === 22 ? "twenty-two" : "?"} ways for a thing to happen`, `because the rhythm is ${rhythm(21)}`, `The number 21 needs ${KEYS[21].gates.toLocaleString("en-GB")}.`, `and ${KEYS[15].gates} operations are enough`, `15 gets through untouched ${Math.round(clean(7.9e-4, KEYS[15].gates) * 100)} times in 100 and 21 only ${Math.round(clean(7.9e-4, KEYS[21].gates) * 100)} times`, `slips about once in ${Math.round(1 / 7.9e-4 / 100) / 10 === 1.3 ? "1,300" : "?"}`, `we asked ${sites.length} well-known sites`, `${sites.length - old.length} have already moved`, `What those ${sites.length - old.length} sites use is ML-KEM`, `${sites.filter(([, , proof]) => proof.startsWith("RSA")).length} use RSA, and ${sites.filter(([, , proof]) => proof.startsWith("P-")).length} an elliptic curve`, `${old.toSorted().slice(0, -1).join(", ")} and ${old.toSorted().at(-1)} were the eleven`, file.with[0], file.with[1]]) ok(says.includes(said), said);
same(old.length, 11); for (const [name, words] of [["amazon.com", "Amazon"], ["netflix.com", "Netflix"], ["github.com", "GitHub"], ["reuters.com", "Reuters"]]) ok(old.includes(name) && says.includes(words), name);
ok((2 ** 64) / 1e18 > 1 && says.includes("more than a billion times a billion of them"), "the square root of 128 bits"); ok(1e9 / 22593 > 40000 && says.includes("more than forty thousand times since 2012"), "a billion down to 22,593");
same([...page.matchAll(/<svg viewBox="0 0 113 10"[\s\S]*?<\/svg>/g)].map(([row]) => [row.split("<rect").length - 1, row.split('class="is-old"').length - 1]), [[113, 11], [113, 113]], "a stroke for each site, twice: eleven old ones, and then all of them"); same((/<svg viewBox="0 0 736 364"[\s\S]*?<\/svg>/.exec(page)[0].match(/<circle /g) ?? []).length, 6, "six estimates");
ok(!/<(img|iframe|script|link)[^>]+(src|href)="https?:(?!\/\/paracausaltelemetry\.com)/.test(page), "nothing is loaded from anywhere else"); ok(!/<img|<table|role="tab/.test(page), "no tabs and no stock tables"); ok([...page.matchAll(/href="(http[^"]+)"/g)].every(([, to]) => to.startsWith("https://")), "every link is sealed"); ok(page.includes('content="index,follow"'));
const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id); same(new Set(ids).size, ids.length, "no id is there twice");
for (const { href, label, type, terms } of JSON.parse(from("index.json")).entries) { ok(href.startsWith("/quantum/") && (!href.split("#")[1] || ids.includes(href.split("#")[1])), `${label} goes nowhere`); ok(type === "Quantum" && terms.length); }
// The words in the text that change the figure only ask for what it has, and the older addresses lead to a part of the page.
for (const [tag] of page.matchAll(/<a class="turn-see"[^>]+>/g)) { const of = (name) => new RegExp(`data-${name}="([^"]*)"`).exec(tag)?.[1]; ok(tag.includes('href="#figure"') && LOCKS.includes(of("lock")) && ["now", undefined].includes(of("when")) && SLIPS[of("slip") ?? 0] && Number(of("pick") ?? 0) < Q, tag); }
const moved = /const to = \{ (one: [^}]+)\}/.exec(from("quantum-page.js"))[1].split(",").map((one) => one.trim().split(": ")); same(moved.map(([name]) => name), ["one", "two", "share", "break", "change"]); for (const [name, to] of moved) ok(!ids.includes(name) && ids.includes(JSON.parse(to)), `#${name}`);
// Cloudflare's answer holds the reader's address, and only the one line may be read from it.
const script = from("quantum-page.js"); same((script.match(/fetch\(/g) ?? []).length, 1); ok(script.includes('/^kex=(\\w+)$/m.exec(text)') && !/localStorage|sessionStorage|innerHTML|cookie/.test(script), "nothing else is kept, and nothing is put in as HTML");

console.log(`Quantum tests passed: ${count} checks.`);
