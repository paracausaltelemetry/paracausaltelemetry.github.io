// Quantum (/quantum/): the sums behind the live figure. Shor's way of finding the rhythm in a key,
// worked out exactly for the two smallest, with every arrow kept. No page and no network, so the
// builder, the page and the tests share it.
export const Q = 128; // how many steps are tried at once, and how many answers there are: seven qubits
export const gcd = (a, b) => (b ? gcd(b, a % b) : a);
// The gates that join two qubits, counted by Craig Gidney (algassert.com/post/2500).
export const KEYS = { 15: { n: 15, primes: [3, 5], gates: 21 }, 21: { n: 21, primes: [3, 7], gates: 191 + 369 * 6 } };
export const SLIPS = [[0, "never slips"], [1e-4, "slips once in 10,000"], [1e-3, "slips once in 1,000"], [1e-2, "slips once in 100"]];
// Double 1 again and again, and keep what is left over after dividing by the key.
export const left = (n, step) => { let out = 1; for (let i = 0; i < step; i++) out = (out * 2) % n; return out; };
export const rhythm = (n) => { let r = 1; while (left(n, r) !== 1) r += 1; return r; };

// A small source of chance that gives the same numbers every time for the same seed.
export const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffle = (list, random) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; } return out; };
// What each of the 128 steps leaves. "none" is the same remainders as 21, in no order at all.
export const remainders = (lock) => { const list = Array.from({ length: Q }, (_, step) => left(lock === "none" ? 21 : Number(lock), step)); return lock === "none" ? shuffle(list, dice(21)) : list; };
export const keyOf = (lock) => KEYS[lock === "none" ? 21 : lock];
// The machine reads one remainder first, by chance, and is left with the steps that gave it.
export const steps = (lock, rest) => remainders(lock).flatMap((one, step) => (one === rest ? [step] : []));

/* One arrow for each of those steps, a turn of step x answer / 128. Laid end to end they reach somewhere:
   the square of how far is the chance of that answer. */
export const turns = (marked, answer) => marked.map((step) => (2 * Math.PI * ((step * answer) % Q)) / Q);
export const reach = (angles) => { let x = 0, y = 0; for (const turn of angles) { x += Math.cos(turn); y += Math.sin(turn); } return Math.hypot(x, y); };
// How much of the time the whole run goes through without a slip.
export const clean = (slip, gates) => (1 - slip) ** gates;
// The chance of each answer. A run with a slip in it gives any answer at all.
export const chances = (marked, kept = 1) => Float64Array.from({ length: Q }, (_, answer) => (kept * reach(turns(marked, answer)) ** 2) / (Q * marked.length) + (1 - kept) / Q);
// Knocking every arrow off its turn by a normal amount this wide gives those same chances, on average.
export const knock = (kept) => Math.sqrt(-Math.log(Math.max(kept, 1e-9)));
export const normal = (random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
export const throwOf = (parts, random = Math.random) => { let at = random(); for (let i = 0; i < parts.length; i++) { at -= parts[i]; if (at < 0) return i; } return parts.length - 1; };

// The simplest fraction that an answer is close to, with a bottom smaller than the key (continued fractions).
export const fraction = (answer, n) => { let [a, b, h0, h1, k0, k1] = [answer, Q, 0, 1, 1, 0], best = [0, 1]; while (b) { const whole = Math.floor(a / b); [h0, h1, k0, k1] = [h1, whole * h1 + h0, k1, whole * k1 + k0]; if (k1 >= n) break; best = [h1, k1]; [a, b] = [b, a - whole * b]; } return best; };
// From an answer to the two primes, or to why not. The bottom of the fraction is the rhythm, or some number of
// times round it, if the answer was a good one.
export function finish(answer, n) {
  const [top, bottom] = fraction(answer, n), out = { answer, n, top, bottom }; if (!top) return { ...out, why: "nothing" }; if (left(n, bottom) !== 1) return { ...out, why: rhythm(n) % bottom ? "wrong" : "part" };
  // A whole number of turns brings any bottom back to 1, and then half of an even number of turns is no use.
  const half = left(n, bottom / 2); if (half === 1) return { ...out, why: "round" }; const primes = [gcd(half - 1, n), gcd(half + 1, n)].sort((a, b) => a - b); return { ...out, half, primes, won: primes[0] > 1 && primes[0] * primes[1] === n };
}
export const wins = (n) => Array.from({ length: Q }, (_, answer) => finish(answer, n)).filter((one) => one.won).map((one) => one.answer);
