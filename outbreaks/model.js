// What each exhibit does, worked out without a page, so that the tests can
// check it against the published reports. Figures come from the sources listed
// with each exhibit in content/exhibits.json.

/* ---------- Cascade: letters drop until nothing is left to fall ---------- */
// The screen as columns of cells, top first. A cell is null or { ch, colour, home }.
export const toColumns = (rows, width, height = 25) => Array.from({ length: width }, (_, x) =>
  Array.from({ length: height }, (_, y) => {
    const { text = "", colour } = rows[y] ?? {};
    const ch = text[x];
    return ch && ch !== " " ? { ch, colour, home: y } : null;
  }));
// Letters with an empty space under them.
export const loose = (columns) => columns.flatMap((cells, x) => cells.flatMap((cell, y) => cell && y + 1 < cells.length && !cells[y + 1] ? [[x, y]] : []));
// The row a letter falling from (x, y) comes to rest on.
export const landing = (cells, y) => {
  let row = y;
  while (row + 1 < cells.length && !cells[row + 1]) row++;
  return row;
};

/* ---------- AIDS disk: names swapped letter for letter ---------- */
// The real program kept its table in the program itself, which is why a free
// tool could put every name back. This table is made up.
export const RESTARTS = 90;
const PLAIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const SWAPPED = "Q7ZMX2LAVK9RJB4WNETC6YG8UPH1DS0F3O5I";
const swap = (from, to) => (name) => [...name].map((ch) => from.includes(ch) ? to[from.indexOf(ch)] : ch).join("");
export const scramble = swap(PLAIN, SWAPPED);
export const unscramble = swap(SWAPPED, PLAIN);

/* ---------- Casino: three reels, five credits ---------- */
export const CREDITS = 5;
export const SYMBOLS = ["£", "?", "¢"];
export const spin = (random) => [0, 1, 2].map(() => SYMBOLS[Math.floor(random() * SYMBOLS.length)]);
// Three pounds gives the disk back. Three question marks, or no credits left, loses it.
export const casino = (reels, creditsLeft) => {
  const same = reels.every((r) => r === reels[0]);
  if (same && reels[0] === "£") return "won";
  return (same && reels[0] === "?") || creditsLeft <= 0 ? "lost" : "again";
};

/* ---------- SQL Slammer: how many servers, seconds after release ---------- */
// It doubled every 8.5 seconds in the first minute, then slowed as it filled
// the networks it was using. Over 90 in every 100 were infected in 10 minutes.
export const SERVERS = 75000;
const DOUBLING = 8.5;
export const slammer = (seconds) => {
  const free = Math.min(seconds, 60);
  const crowded = Math.max(0, seconds - 60);
  const doublings = (free + 90 * Math.log1p(crowded / 90)) / DOUBLING;
  return Math.min(SERVERS, Math.round(SERVERS / (1 + (SERVERS - 1) * 2 ** -doublings)));
};
// A fixed, shuffled order for the servers to fall in.
export const shuffled = (count, random) => {
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

/* ---------- Stuxnet: what the rotors did ---------- */
export const NORMAL_HZ = 1064;
// `show` is how long the exhibit spends on it, in seconds.
export const ROTORS = [
  { when: "Weeks go by", hz: 1064, show: 4 },
  { when: "15 minutes", hz: 1410, show: 4 },
  { when: "27 days later", hz: 1064, show: 4 },
  { when: "50 minutes", hz: 2, show: 4 },
  { when: "Back to normal", hz: 1064, show: 4 }
];
export const rotorsAt = (seconds) => {
  const round = ROTORS.reduce((sum, step) => sum + step.show, 0);
  let left = seconds % round;
  for (const [i, step] of ROTORS.entries()) {
    if (left < step.show) return { ...step, step: i, round: Math.floor(seconds / round) };
    left -= step.show;
  }
  return { ...ROTORS[0], step: 0, round: 0 };
};

/* ---------- WannaCry: the two clocks on the ransom window ---------- */
export const ransom = (hours) => ({
  price: hours < 72 ? 300 : 600,
  toDouble: Math.max(0, 72 - hours),
  toLoss: Math.max(0, 168 - hours),
  gone: hours >= 168
});
export const clock = (hours) => {
  const seconds = Math.max(0, Math.round(hours * 3600));
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
};

/* ---------- shared ---------- */
// The same numbers every time for the same seed.
export const seeded = (seed) => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
// Outbreaks stopped so far, from whatever was saved. Anything unknown is dropped.
export const readStopped = (saved, known) => Array.isArray(saved?.stopped) ? known.filter((id) => saved.stopped.includes(id)) : [];
