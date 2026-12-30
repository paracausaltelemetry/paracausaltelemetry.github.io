// A small GPS receiver, for the view "Jammed or faked". No page in here, so the tests can
// check it. The codes are the ones GPS satellites really send, and the strengths are the
// real ones: each signal is buried far below the noise, and is only found by adding it up
// against a copy of its code. A jammer and a faker are added to the same mix, so what the
// receiver makes of them is worked out, never written in. It leaves out the movement of the
// satellites and the message they carry, and it is simpler than the one in a phone.

export const CHIPS = 1023, RATE = 1.023e6, LIGHT = 299792458, MHZ = 1575.42;
// Which two places in the second register are added to make each satellite's own code.
const TAPS = { 1: [2, 6], 3: [4, 8], 7: [1, 8], 11: [3, 4], 14: [7, 8], 19: [3, 6], 22: [6, 9], 28: [8, 10], 31: [3, 8] };

/** One satellite's code: 1,023 steps of 1 or -1, over in a thousandth of a second. */
export function code(number) {
  const one = Array(10).fill(1), two = Array(10).fill(1), [a, b] = TAPS[number];
  return Int8Array.from({ length: CHIPS }, () => {
    const out = one[9] ^ two[a - 1] ^ two[b - 1];
    one.unshift(one[2] ^ one[9]); one.pop();
    two.unshift(two[1] ^ two[2] ^ two[5] ^ two[7] ^ two[8] ^ two[9]); two.pop();
    return out ? 1 : -1;
  });
}

// Six satellites that never move: where each one is in the sky, how far away, and how much
// weaker it is than the strongest. Low ones come through more air, and past more roofs.
export const SKY = [
  { id: 3, turn: 40, up: 68, far: 20600e3, less: 0 },
  { id: 7, turn: 118, up: 34, far: 22500e3, less: 1.9 },
  { id: 11, turn: 176, up: 52, far: 21300e3, less: 0.8 },
  { id: 19, turn: 236, up: 27, far: 23100e3, less: 2.8 },
  { id: 22, turn: 297, up: 58, far: 21000e3, less: 0.4 },
  { id: 28, turn: 348, up: 22, far: 23600e3, less: 3.4 }
];
const rad = (deg) => deg * Math.PI / 180;
const PLACE = new Map(SKY.map(({ id, turn, up, far }) => [id, [Math.sin(rad(turn)) * Math.cos(rad(up)) * far, Math.cos(rad(turn)) * Math.cos(rad(up)) * far, Math.sin(rad(up)) * far]]));
const CODES = new Map(SKY.map(({ id }) => [id, code(id)]));
const range = (id, [x, y, z = 0]) => { const [a, b, c] = PLACE.get(id); return Math.hypot(a - x, b - y, c - z); };

/* ---------- how strong ---------- */
// It listens 2,100 times in a thousandth of a second. That is not a whole number for each step
// of the code, on purpose: each listen then falls at a different point of a step, which is
// how a receiver can tell the time far more finely than it listens.
const PER = 2100, GAP = CHIPS / PER;
export const NOISE = -204 + 10 * Math.log10(PER * 1000) + 2; // dBW: warmth, in the width that it listens to, and its own hiss
export const FROM_SPACE = -158.5; // dBW: the least that GPS promises on the ground
export const JAMMER = -20; // dBW: a hundredth of a watt
/** What is left of a transmitter's power after so many metres of open air. */
export const after = (dbw, metres) => dbw - (32.45 + 20 * Math.log10(metres / 1000) + 20 * Math.log10(MHZ));
const power = (dbw) => 10 ** (dbw / 10);
const WEAKEST = Math.max(...SKY.map(({ less }) => less)); // the lowest satellite is only as strong as GPS promises, and the others are stronger

/* ---------- the same dice every time ---------- */
export function dice(seed) {
  let state = seed >>> 0;
  const next = () => { state = state + 0x6d2b79f5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { next, bell: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) };
}

const TIMES = 40, REACH = 16; // thousandths of a second to add up, and half-steps of the code to look either side
const at = (steps, place) => steps[((Math.floor(place) % CHIPS) + CHIPS) % CHIPS];
const copyOf = (id, lag) => { const steps = CODES.get(id); return Float64Array.from({ length: PER }, (_, i) => at(steps, i * GAP - lag)); };
// It knows roughly where it is, so it knows roughly how late each code should be. These are
// its own copies of each code, one for every half-step either side of that.
const GUESS = new Map(SKY.map(({ id }) => [id, Math.round(range(id, [0, 0]) / LIGHT * RATE * 2) / 2]));
let copies = null;
const ready = () => { copies ??= new Map(SKY.map(({ id }) => [id, Array.from({ length: 2 * REACH + 1 }, (_, k) => copyOf(id, GUESS.get(id) + (k - REACH) / 2))])); return copies; };

/**
 * Listens for a twenty-fifth of a second. `me` is where the receiver is, in metres east and
 * north. `jammer` is how many metres away one is. `fake` is { place, over }: where a faker
 * says you are, and how many decibels stronger than the real thing it is.
 */
export function listen({ me = [0, 0], jammer = null, fake = null, seed = 7 } = {}) {
  const roll = dice(seed), spread = Math.sqrt((power(NOISE) + (jammer === null ? 0 : power(after(JAMMER, jammer)))) / 2), unit = Math.sqrt(power(NOISE) / 2);
  const senders = SKY.flatMap(({ id, less }) => {
    const one = (place, dbw) => ({ copy: copyOf(id, range(id, place) / LIGHT * RATE), loud: Math.sqrt(power(dbw)) });
    return [one(me, FROM_SPACE + WEAKEST - less), ...(fake ? [one(fake.place, FROM_SPACE + WEAKEST + fake.over)] : [])];
  });
  const mine = ready(), sums = new Map(SKY.map(({ id }) => [id, new Float64Array(2 * REACH + 1)]));
  const re = new Float64Array(PER), im = new Float64Array(PER);
  for (let time = 0; time < TIMES; time += 1) {
    for (let i = 0; i < PER; i += 1) { re[i] = roll.bell() * spread; im[i] = roll.bell() * spread; }
    for (const { copy, loud } of senders) {
      const turn = roll.next() * 2 * Math.PI, c = Math.cos(turn) * loud, s = Math.sin(turn) * loud;
      for (let i = 0; i < PER; i += 1) { re[i] += c * copy[i]; im[i] += s * copy[i]; }
    }
    for (const { id } of SKY) {
      const sum = sums.get(id);
      mine.get(id).forEach((copy, k) => { let a = 0, b = 0; for (let i = 0; i < PER; i += 1) { a += re[i] * copy[i]; b += im[i] * copy[i]; } sum[k] += a * a + b * b; });
    }
  }
  // What noise alone would add up to. The receiver measures it, so a jammer moves its floor.
  const floor = TIMES * PER * 2 * spread * spread, quiet = TIMES * PER * power(NOISE);
  return SKY.map(({ id }) => {
    const heights = [...sums.get(id)].map((sum) => sum / floor), top = heights.indexOf(Math.max(...heights)), found = heights[top] > FOUND;
    // The match is shaped like a tent, so the slopes on either side of it say where its top is.
    const root = heights.map((one) => Math.sqrt(Math.max(0, one - 1))), l = root[top - 1] ?? 0, m = root[top], r = root[top + 1] ?? 0;
    const lean = m > Math.min(l, r) ? (r - l) / (2 * (m - Math.min(l, r))) : 0;
    return { id, heights, top, found, lag: GUESS.get(id) + (top - REACH + lean) / 2, floor: floor / quiet, strength: found ? 10 * Math.log10((heights[top] - 1) * 1000) : null };
  });
}
/** How far above the noise a match has to stand before it is believed. */
export const FOUND = 2.2;

/** Where that puts the receiver: the place, and the clock, that fit the distances best. */
export function where(heard) {
  const seen = heard.filter(({ found }) => found);
  if (seen.length < 4) return null;
  let guess = [0, 0, 0, 0];
  for (let turn = 0; turn < 6; turn += 1) {
    const rows = seen.map(({ id, lag }) => {
      const place = PLACE.get(id), far = range(id, guess), miss = lag / RATE * LIGHT - (far + guess[3]);
      return [(guess[0] - place[0]) / far, (guess[1] - place[1]) / far, (guess[2] - place[2]) / far, 1, miss];
    });
    const sum = Array.from({ length: 4 }, (_, i) => Array.from({ length: 5 }, (_, j) => rows.reduce((total, row) => total + row[i] * row[j], 0)));
    for (let i = 0; i < 4; i += 1) {
      let best = i; for (let j = i + 1; j < 4; j += 1) if (Math.abs(sum[j][i]) > Math.abs(sum[best][i])) best = j;
      [sum[i], sum[best]] = [sum[best], sum[i]];
      for (let j = 0; j < 4; j += 1) if (j !== i) { const by = sum[j][i] / sum[i][i]; for (let k = i; k < 5; k += 1) sum[j][k] -= by * sum[i][k]; }
    }
    guess = guess.map((one, i) => one + sum[i][4] / sum[i][i]);
  }
  return { east: guess[0], north: guess[1], up: guess[2], clock: guess[3] / LIGHT, seen: seen.length };
}

/* ---------- what gives it away ---------- */
/** Whether a second match stands beside the one that was believed: the real satellite, still there under the fake. */
export const second = ({ heights, top, found }) => found && heights.some((one, k) => Math.abs(k - top) > 2 && one > Math.max(FOUND, heights[top] / 22) && one >= (heights[k - 1] ?? 0) && one >= (heights[k + 1] ?? 0));
const USUAL = 50; // GPS in the open is not heard more clearly than this
const ALIKE = 3.2; // and the low satellites are fainter than the high ones by at least this many decibels
/** The checks that a careful receiver, or a careful person, can make. `moved` is in metres, while the wheels stood still. */
export function tells(heard, moved) {
  const seen = heard.filter(({ found }) => found), loud = seen.map(({ strength }) => strength), most = Math.max(...loud), least = Math.min(...loud);
  return {
    noise: heard[0].floor > 2, lost: seen.length < 4,
    loud: seen.length > 0 && most > USUAL,
    alike: seen.length > 3 && heard[0].floor < 2 && most - least < ALIKE,
    two: seen.some(second),
    moved: moved !== null && moved > 100
  };
}

/* ---------- the drive that never happened ---------- */
// Where the faker says the car goes, in metres east and north of where it is parked: along the
// main road of a made-up town (js/launcher-town.js, five metres to a step), and off the bridge.
const ROAD = [[0, 0], [180, 11], [490, -30], [755, 47], [840, -20]];
export function along(part) {
  const legs = ROAD.slice(1).map((to, k) => Math.hypot(to[0] - ROAD[k][0], to[1] - ROAD[k][1])); let left = part * legs.reduce((a, b) => a + b, 0);
  for (const [k, long] of legs.entries()) { if (left <= long || k === legs.length - 1) { const by = Math.min(1, left / long); return ROAD[k].map((one, n) => one + (ROAD[k + 1][n] - one) * by); } left -= long; }
  return ROAD[0];
}
export const JAMS = [20000, 10000, 5000, 4000, 3000, 2000, 1000, 500], STEPS = 8, OVER = 10;
