// Tests for Quantum (/quantum/): the arrows, the two together, the shared key, Shor's
// way of finding primes, and the sizes and dates.
import assert from "node:assert/strict";
import { LARGEST, DATES, ESTIMATES, JOBS, SIZES, STATES, exposed, tellExposed } from "../../quantum/change.js";
import { ONE, STEPS, TWO, act, angleOf, chanceOf, chances, odds, own, percent, repeat, run, start, tellOne, tellTwo } from "../../quantum/qubits.js";
import { FILTERS, SPOILT, angle, caught, chance, send, tally, tellPhoton } from "../../quantum/share.js";
import { KEYS, bases, finish, first, fraction, gcd, period, power, powers, read, spectrum, tell, undo, width } from "../../quantum/shor.js";

let count = 0; const ok = (value, words) => { count += 1; assert.ok(value, words); }, same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); }, near = (a, b, words, by = 1e-9) => { count += 1; assert.ok(Math.abs(a - b) < by, `${words ?? ""}: ${a} is not ${b}`); };
const DASH = /[\u2013\u2014]/; const plain = (text) => { ok(!DASH.test(text) && !/undefined|NaN|Infinity|null/.test(text), text); ok(/^[A-Z].*\.$/s.test(text), text); };
// The same numbers every time, so a failure can be found again.
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- one qubit ---------- */
for (const [id, step] of Object.entries(STEPS)) {
  const [a, b, c, d] = step.grid; near(a * a + b * b, 1, id); near(c * c + d * d, 1, id); near(a * c + b * d, 0, `${id} keeps the total`);
  for (let deg = 0; deg < 360; deg += 7) { const from = start(1, deg); const once = act(from, `${id}1`).state, twice = act(once, `${id}1`).state; near(chances(once).reduce((x, y) => x + y), 1, id); twice.forEach((n, i) => near(n, from[i], `${id} twice does nothing`)); const turned = ((2 * step.mirror - deg - angleOf(once)) % 360 + 540) % 360 - 180; near(turned, 0, `${id} is a mirror at ${step.mirror}`, 1e-7); }
}
const final = (steps, count_ = 1) => odds(start(count_), steps).map((n) => Math.round(n * 1e9) / 1e9);
same(final(ONE.sure.steps), [1, 0]); same(final(ONE.half.steps), [0.5, 0.5]); same(final(ONE.twice.steps), [1, 0]); same(final(ONE.peek.steps), [0.5, 0.5]); same(final(ONE.sign.steps), [0, 1]);
for (let deg = -180; deg <= 180; deg += 5) { const state = start(1, deg); near(chances(state)[0], Math.cos(deg * Math.PI / 180) ** 2, deg); for (const roll of [0, 0.3, 0.7, 0.9999]) { const looked = act(state, "look1", () => roll); same(chances(looked.state).map(Math.round), looked.saw ? [0, 1] : [1, 0]); same(act(looked.state, "look1", () => roll).saw, looked.saw, "it says the same again"); } }

/* ---------- two ---------- */
same(final(TWO.coins.steps, 2), [0.25, 0.25, 0.25, 0.25]); same(final(TWO.linked.steps, 2), [0.5, 0, 0, 0.5]); same(final(TWO.look.steps, 2), [0.5, 0, 0, 0.5]); same(final(TWO.apart.steps, 2), [0, 0.5, 0.5, 0]); same(final(TWO.undone.steps, 2), [1, 0, 0, 0]);
const linked = run(start(2), TWO.linked.steps).at(-1).state; for (const which of [1, 2]) { near(own(linked, which).length, 0, "no arrow of its own"); near(chanceOf(linked, which), 0.5); } for (const roll of [0.1, 0.9]) { const { state, saw } = act(linked, "look1", () => roll); near(chanceOf(state, 2), saw, "the second is settled too"); near(own(state, 2).length, 1); }
// Whatever is done to the first, whoever has the second sees the same chances: it carries no message.
for (const steps of [["h1"], ["x1"], ["z1"], ["look1"], ["h1", "look1"], ["x1", "h1", "look1"]]) { const [a, b, c, d] = odds(start(2), [...TWO.linked.steps, ...steps]); near(b + d, 0.5, steps.join()); near(a + c, 0.5); }
const names = ["h1", "h2", "x1", "x2", "z1", "z2", "cx"]; const roll = dice(7); for (let i = 0; i < 300; i++) { const steps = Array.from({ length: 1 + Math.floor(roll() * 7) }, () => names[Math.floor(roll() * names.length)]); const trail = run(start(2), steps, roll); near(chances(trail.at(-1).state).reduce((x, y) => x + y), 1, steps.join()); const back = run(trail.at(-1).state, [...steps].reverse()).at(-1).state; near(Math.abs(back[0]), 1, "backwards undoes it"); const [one, two] = [1, 2].map((which) => own(trail.at(-1).state, which).length); near(one, two, "both are as linked as each other", 1e-7); plain(tellTwo(trail)); }
for (const [set, many] of [[ONE, 1], [TWO, 2]]) for (const [id, one] of Object.entries(set)) { plain(one.words); const counts = repeat(start(many), one.steps, 4000, dice(id.length)); same(counts.reduce((x, y) => x + y), 4000); odds(start(many), one.steps).forEach((n, i) => near(counts[i] / 4000, n, id, 0.035)); const trail = run(start(many), one.steps, dice(3)); same(many === 1 ? tellOne(0, trail) : tellTwo(trail), one.words, id); }
for (const deg of [0, 30, 45, 90, 135, 200]) for (const steps of [[], ["look1"], ["x1"], ["h1", "h1", "z1"]]) plain(tellOne(deg, run(start(1, deg), steps))); same([0, 0.001, 0.25, 0.999, 1].map(percent), ["0%", "less than 1%", "25%", "more than 99%", "100%"]);

/* ---------- a shared key ---------- */
same([0, 1].flatMap((f) => [0, 1].map((b) => angle(f, b))), [0, 90, 45, 135]); for (const f of [0, 1]) for (const b of [0, 1]) { same(chance(angle(f, b), f), b ? 0 : 1, "its own filter is certain"); near(chance(angle(f, b), 1 - f), 0.5, "the other is a coin"); } same(FILTERS.length, 2);
{ const quiet = tally(send(20000, false, dice(1))), loud = tally(send(20000, true, dice(2))); same(quiet.wrong, 0, "nobody listening, nothing wrong"); near(quiet.kept / 20000, 0.5, "half are kept", 0.02); near(loud.wrong / loud.kept, SPOILT, "one in four", 0.02); same(quiet.key, quiet.theirs); same(quiet.key.length, quiet.kept); }
near(caught(20), 0.99683, "", 1e-4); same(caught(0), 0); for (const one of [...send(80, true, dice(5)), ...send(40, false, dice(6))]) plain(tellPhoton(one));

/* ---------- Shor ---------- */
for (const [text, key] of Object.entries(KEYS)) {
  const n = Number(text), [p, q] = key.primes; same(p * q, n); same(gcd(key.e, (p - 1) * (q - 1)), 1); const { d } = undo(key); ok(d !== key.e, "the private key is not the public one"); for (let m = 0; m < n; m++) same(power(power(m, key.e, n), d, n), m, `the key for ${n} opens ${m}`); const wide = width(n); ok(wide >= n * n && wide < 2 * n * n && Number.isInteger(Math.log2(wide)));
  same(finish(first(n), n, Math.round(wide / period(first(n), n))).primes, [p, q], `${n}: the one it starts with works`);
  let won = 0, all = 0; for (const a of bases(n)) {
    const r = period(a, n); same(power(a, r, n), 1); ok(powers(a, n, r).slice(1).every((v) => v !== 1)); same(powers(a, n, 3 * r).slice(r, 2 * r), powers(a, n, r), "the pattern repeats"); const parts = spectrum(a, n); near(parts.reduce((x, y) => x + y), 1, `${n}, ${a}`, 1e-9);
    // Checked against the long way round: every turn added up, one at a time.
    if (n <= 21) for (const m of [0, 1, Math.round(wide / r), 7, wide - 3]) { let re = 0, im = 0, many = 0; for (let x = 0; x < wide; x += r) { const turn = 2 * Math.PI * ((x * m) % wide) / wide; re += Math.cos(turn); im += Math.sin(turn); many += 1; } near(parts[m], (re * re + im * im) / (many * wide), `${n}, ${a}, ${m}`, 1e-9); }
    let peaks = 0; for (let k = 0; k < r; k++) { const at = Math.round(k * wide / r); peaks += [at - 1, at, at + 1].reduce((sum, m) => sum + (parts[(m + wide) % wide] ?? 0), 0); } ok(peaks > 0.8, `${n}, ${a}: most of it is in the peaks (${peaks})`);
    const random = dice(a); for (let i = 0; i < 12; i++) { const m = read(parts, random); ok(m >= 0 && m < wide); const one = finish(a, n, m); all += 1; if (one.won) { won += 1; same(one.primes, [p, q]); same(one.r % r, 0); } else ok(one.why, JSON.stringify(one)); for (const line of tell(one)) plain(line); }
  } ok(won / all > 0.25, `${n}: it works often enough (${won} of ${all})`);
}
same(fraction(85, 512, 21), [1, 6]); same(fraction(192, 256, 15), [3, 4]); same(fraction(0, 256, 15), [0, 1]); same(powers(2, 21, 7), [1, 2, 4, 8, 16, 11, 1]); same(finish(2, 21, 85).primes, [3, 7]); same(finish(14, 15, 128).why, "mirror"); same(finish(4, 21, 171).why, "odd");

/* ---------- what changes ---------- */
for (const one of JOBS) { ok(STATES[one.state]); plain(one.what); plain(one.haste); } for (const one of SIZES) { ok(STATES[one.state]); ok(one.parts.every((n) => Number.isInteger(n) && n > 0)); } for (let i = 1; i < ESTIMATES.length; i++) ok(ESTIMATES[i].need < ESTIMATES[i - 1].need); ok(LARGEST.have < ESTIMATES.at(-1).need); same(DATES.map(([year]) => year), [2028, 2031, 2035]);
same(exposed({ year: 2026, change: 5, secret: 10 }), { from: 2026, safe: 2031, until: 2041 }); plain(tellExposed({ year: 2026, change: 5, secret: 10 })); ok(/for 1 year after/.test(tellExposed({ year: 2026, change: 5, secret: 1 }))); for (const set of [JOBS, SIZES, ESTIMATES, DATES, STEPS]) ok(!DASH.test(JSON.stringify(set)));
console.log(`Quantum tests passed: ${count} checks.`);
