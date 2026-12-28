// Quantum (/quantum/): how a quantum computer would find the two primes in an RSA key
// (Shor, 1994), done exactly for numbers small enough to follow. No page and no network,
// so the tests share it.

export const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const power = (base, times, over) => { let out = 1, b = base % over; for (let left = times; left > 0; left = Math.floor(left / 2)) { if (left % 2) out = out * b % over; b = b * b % over; } return out; };
export const KEYS = { 15: { primes: [3, 5], e: 3 }, 21: { primes: [3, 7], e: 5 }, 33: { primes: [3, 11], e: 3 }, 35: { primes: [5, 7], e: 5 }, 55: { primes: [5, 11], e: 3 } };
// Numbers to multiply by: those that share nothing with the key.
export const bases = (n) => Array.from({ length: n - 3 }, (_, i) => i + 2).filter((a) => gcd(a, n) === 1);
// The first of them that can work. With 33, 2 never does: half way along it is one less than the key.
export const first = (n) => bases(n).find((a) => { const r = period(a, n); return r % 2 === 0 && power(a, r / 2, n) !== n - 1; });
export const powers = (a, n, count) => Array.from({ length: count }, (_, x) => power(a, x, n));
export const period = (a, n) => { let r = 1, at = a % n; while (at !== 1) { at = at * a % n; r += 1; } return r; };
// How many different numbers of steps the machine tries at once: a power of two, at least the key squared.
export const width = (n) => 2 ** Math.ceil(Math.log2(n * n));

// The chance of reading each number at the end. Everything that is not close to a whole number of
// turns cancels itself out, so what is left stands in evenly spaced peaks, one for each step of the pattern.
export const spectrum = (a, n, first = 0) => {
  const q = width(n), r = period(a, n), many = Math.ceil((q - first) / r); return Float64Array.from({ length: q }, (_, m) => { const part = (r * m) % q; if (!part) return many / q; const top = Math.sin(Math.PI * ((many * part) % q) / q), low = Math.sin(Math.PI * part / q); return top * top / (low * low * many * q); });
};
export const read = (parts, random = Math.random) => { let left = random(); for (let m = 0; m < parts.length; m++) { left -= parts[m]; if (left < 0) return m; } return parts.length - 1; };
// The simplest fraction that is as close as this reading can tell, with a small enough bottom (continued fractions).
export const fraction = (m, q, most) => { let [a, b, h0, h1, k0, k1] = [m, q, 0, 1, 1, 0]; const found = []; while (b) { const whole = Math.floor(a / b); [h0, h1] = [h1, whole * h1 + h0]; [k0, k1] = [k1, whole * k1 + k0]; if (k1 >= most) break; found.push([h1, k1]); [a, b] = [b, a - whole * b]; } return found.at(-1); };

// From one reading to the two primes, or to why not.
export const finish = (a, n, m) => {
  const q = width(n), [top, bottom] = fraction(m, q, n); const out = { a, n, m, q, top, bottom }; if (!m) return { ...out, why: "zero" };
  let r = 0; for (let times = 1; times <= 4 && bottom * times < n; times++) if (power(a, bottom * times, n) === 1) { r = bottom * times; break; }
  if (!r) return { ...out, why: "short" }; out.r = r; if (r % 2) return { ...out, why: "odd" }; const half = power(a, r / 2, n); if (half === n - 1) return { ...out, half, why: "mirror" };
  const primes = [gcd(half - 1, n), gcd(half + 1, n)].sort((x, y) => x - y); return { ...out, half, primes, won: primes[0] * primes[1] === n && primes[0] > 1 };
};
// The private key, once the two primes are known: what undoes the public one. With numbers
// this small the first that works can be the public one itself, so take the next one along.
export const undo = ({ primes: [p, q], e }) => { const turn = (p - 1) * (q - 1); let d = 1; while (d === e || d * e % turn !== 1) d += 1; return { turn, d }; };
export const tell = (one) => {
  const { a, n, m, q, top, bottom, r, half, primes, why } = one; if (why === "zero") return ["It read 0, which says nothing. Run it again."];
  const said = [`It read ${m}, out of ${q}. That is close to ${top}/${bottom}.`]; if (why === "short") return [...said, `So the pattern might repeat every ${bottom}, but it does not. This reading was not close enough to tell. Run it again.`]; said.push(r === bottom ? `So the pattern repeats every ${r}.` : `The bottom of that can be a part of the answer, so try its multiples. The pattern repeats every ${r}.`);
  if (why === "odd") return [...said, `That is an odd number, and the next step needs half of it. Try another number to multiply by.`]; const step = `Half of ${r} is ${r / 2}, and ${a} to the power of ${r / 2} leaves ${half}.`; if (why === "mirror") return [...said, `${step} That is one less than ${n}, which never helps. Try another number to multiply by.`];
  return [...said, step, `One less is ${half - 1}, and one more is ${half + 1}. Between them they hold the two primes: ${primes[0]} and ${primes[1]}.`];
};
