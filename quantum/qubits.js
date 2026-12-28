// Quantum (/quantum/): one qubit and two, worked out exactly. A qubit is an arrow: how
// far it goes along 0 and how far along 1. The chance of each is that length squared.
// Every step here keeps the numbers real, so an arrow on paper is the whole of it. No
// page and no network, so the tests share it.

const HALF = Math.SQRT1_2;
// Each step is a mirror, so doing one twice undoes it. The angle is where the mirror stands.
export const STEPS = {
  h: { name: "Half and half", letter: "H", mirror: 22.5, grid: [HALF, HALF, HALF, -HALF], about: "Turns a certain 0 into an even chance of either. It is called a Hadamard gate." },
  x: { name: "Swap 0 and 1", letter: "X", mirror: 45, grid: [0, 1, 1, 0], about: "What NOT does to an ordinary bit." },
  z: { name: "Flip the sign of 1", letter: "Z", mirror: 0, grid: [1, 0, 0, -1], about: "The chances stay the same. What happens next does not." }
};
const small = (n) => (Math.abs(n) < 1e-12 ? 0 : n);
export const start = (count, degrees = 0) => { const out = new Array(2 ** count).fill(0); if (count === 1) return [small(Math.cos(degrees * Math.PI / 180)), small(Math.sin(degrees * Math.PI / 180))]; out[0] = 1; return out; };
// Which bit of the outcome's number belongs to a qubit: the first one is written on the left.
const place = (state, which) => state.length >> which;
const gate = (state, [a, b, c, d], which) => { const step = place(state, which); const out = [...state]; for (let i = 0; i < state.length; i++) if (!(i & step)) { out[i] = small(a * state[i] + b * state[i | step]); out[i | step] = small(c * state[i] + d * state[i | step]); } return out; };
export const chances = (state) => state.map((n) => n * n);
export const chanceOf = (state, which) => state.reduce((sum, n, i) => sum + (i & place(state, which) ? n * n : 0), 0); // that this one is 1
// Looking leaves only what agrees with what was seen, made whole again.
export const settle = (state, which, saw) => { const step = place(state, which); const kept = state.map((n, i) => (Boolean(i & step) === Boolean(saw) ? n : 0)); const size = Math.hypot(...kept); return kept.map((n) => small(n / size)); };
// "h1" is a half and half on the first, "cx" links the two, "look2" looks at the second.
export const act = (state, step, random = Math.random) => {
  if (step === "cx") return { state: [state[0], state[1], state[3], state[2]] }; const look = /^look(\d)$/.exec(step);
  if (look) { const which = Number(look[1]); const saw = random() < chanceOf(state, which) ? 1 : 0; return { state: settle(state, which, saw), saw, which }; } return { state: gate(state, STEPS[step[0]].grid, Number(step[1])) };
};
export const run = (from, steps, random = Math.random) => { const trail = [{ state: from }]; for (const step of steps) trail.push({ step, ...act(trail.at(-1).state, step, random) }); return trail; };
// What comes out in the end, exactly: every way that each look could have gone, added up.
export const odds = (from, steps) => {
  let ways = [[from, 1]]; for (const step of steps) { const look = /^look(\d)$/.exec(step); ways = ways.flatMap(([state, share]) => { if (!look) return [[act(state, step).state, share]]; const which = Number(look[1]), one = chanceOf(state, which); return [[0, 1 - one], [1, one]].filter(([, part]) => part > 1e-12).map(([saw, part]) => [settle(state, which, saw), share * part]); }); }
  return from.map((_, i) => ways.reduce((sum, [state, share]) => sum + share * state[i] * state[i], 0));
};
// Does the whole thing again and again, and counts.
export const repeat = (from, steps, times, random = Math.random) => { const counts = from.map(() => 0); for (let i = 0; i < times; i++) { const { state } = run(from, steps, random).at(-1); let left = random(), at = 0; const parts = chances(state); while (at < parts.length - 1 && left >= parts[at]) { left -= parts[at]; at += 1; } while (!parts[at]) at -= 1; counts[at] += 1; } return counts; };
export const angleOf = (state) => Math.atan2(state[1], state[0]) * 180 / Math.PI;
// The arrow that one of two has by itself. The more they are linked, the shorter it is.
export const own = (state, which) => { const step = place(state, which); let z = 0, x = 0; state.forEach((n, i) => { z += (i & step ? -1 : 1) * n * n; if (!(i & step)) x += 2 * n * state[i | step]; }); return { length: Math.min(1, Math.hypot(x, z)), angle: Math.hypot(x, z) < 1e-9 ? 0 : Math.atan2(x, z) * 90 / Math.PI }; };

/* ---------- things to try, and what to say about them ---------- */
export const percent = (n) => { const whole = Math.round(n * 100); return n > 0 && n < 0.005 ? "less than 1%" : n < 1 && n > 0.995 ? "more than 99%" : `${whole}%`; };
export const ONE = {
  sure: { name: "Certain", steps: [], words: "The arrow points straight at 0, so you will see 0 every time. So far this is an ordinary bit." },
  half: { name: "Half and half", steps: ["h1"], words: "Now it points between the two. Each square is as big as the chance of seeing that answer. It is not secretly a 0 or a 1: the next one to try shows why." },
  twice: { name: "Half and half, twice", steps: ["h1", "h1"], words: "Two coin tosses would still be fifty-fifty. This is always 0. The two ways of getting to 1 have opposite signs and cancel out, and the two ways of getting to 0 add up. That is interference, and it is what a quantum computer runs on." },
  peek: { name: "Look in between", steps: ["h1", "look1", "h1"], words: "The same two steps, with one look in the middle, and it is fifty-fifty again. Looking picked an answer, so there was nothing left to cancel. You cannot look at a qubit without changing it." },
  sign: { name: "A hidden sign", steps: ["h1", "z1", "h1"], words: "Flipping a sign in the middle changes no chance that you could have seen there. But now the ways of getting to 0 cancel out, and it is always 1. A qubit holds more than its chances." }
};
export const TWO = {
  coins: { name: "Two separate ones", steps: ["h1", "h2"], words: "Each is half and half, and they know nothing of each other. All four answers are equally likely." },
  linked: { name: "Linked", steps: ["h1", "cx"], words: "Now only 00 and 11 are left. Neither of them has an arrow of its own any more: what each will show is not settled, only that they will agree. This is entanglement." },
  look: { name: "Look at one of them", steps: ["h1", "cx", "look1"], words: "You looked at the first, and that settled the second as well, however far away it is. But whoever has the second one sees only a 0 or a 1, as if by chance, until you tell them what you saw. So it cannot carry a message." },
  apart: { name: "Linked, and opposite", steps: ["h1", "cx", "x2"], words: "Swap one of them, and they always disagree instead." },
  undone: { name: "Linked, and undone", steps: ["h1", "cx", "cx", "h1"], words: "Take the same steps backwards and it is certain again. Nothing had been picked, as long as nobody looked." }
};
const same = (a, b) => a.length === b.length && a.every((one, i) => one === b[i]);
export const tellOne = (degrees, trail) => {
  const steps = trail.slice(1).map((one) => one.step), last = trail.at(-1), ones = chances(last.state)[1]; const known = degrees === 0 && Object.values(ONE).find((one) => same(one.steps, steps)); if (known) return known.words;
  if (last.saw !== undefined) return `You looked and saw ${last.saw}. Now it points straight at ${last.saw}, and it will say the same however often you look. Where it pointed before is gone.`;
  if (ones < 1e-9 || ones > 1 - 1e-9) return `It points straight at ${Math.round(ones)}, so you will see ${Math.round(ones)} every time.`; return `Look now, and the chance of seeing 0 is ${percent(1 - ones)}, and of seeing 1 is ${percent(ones)}.${steps.length ? "" : " An arrow that points the opposite way is the same qubit: only the squares and whether the signs match can be told apart."}`;
};
export const tellTwo = (trail) => {
  const steps = trail.slice(1).map((one) => one.step), last = trail.at(-1); const known = Object.values(TWO).find((one) => same(one.steps, steps)); if (known) return known.words; const lengths = [1, 2].map((which) => own(last.state, which).length); const left = chances(last.state).filter((n) => n > 1e-9).length;
  if (lengths[0] < 0.999) return lengths[0] < 0.001 ? "They are fully linked: neither has an arrow of its own." : "They are partly linked, so their own arrows are shorter."; if (left === 1) return "Both are certain, so you will see the same answer every time."; return "They are not linked. Each has an arrow of its own, and the chances are the two multiplied together.";
};
