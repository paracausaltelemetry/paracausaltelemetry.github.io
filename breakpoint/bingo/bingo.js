// Ports bingo's rules, with no page, so tests/breakpoint can play whole games.
// A card is dealt from a seed: the same seed always deals the same card, which
// is how everyone gets the same card each day.

export const LEVELS = {
  easy: { name: "Easy", size: 3, tiers: [1], extra: 3, lives: 4, seconds: 0, points: 1, call: "port", says: "Nine squares, well-known ports and no clock. Hear the port, mark the service." },
  medium: { name: "Medium", size: 4, tiers: [1, 2], extra: 5, lives: 3, seconds: 12, points: 2, call: "port", says: "A bigger card, 29 ports and 12 seconds a call. Hear the port, mark the service." },
  hard: { name: "Hard", size: 5, tiers: [1, 2, 3], extra: 6, lives: 3, seconds: 15, points: 3, call: "clue", says: "The other way round: hear what a service does, mark its port. 15 seconds a call." },
  expert: { name: "Expert", size: 5, tiers: [1, 2, 3, 4], extra: 8, lives: 2, seconds: 10, points: 4, call: "clue", says: "Clues only, 10 seconds and two lives, with control systems, containers and clusters in the mix." }
};
export const FREE = 0; // the middle square of a five by five card
export const NOT_HERE = "none";
export const TOO_LATE = "late";

/* ---------- dealing ---------- */
const hash = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export const random = (seed) => { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffle = (list, next) => { const out = [...list]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };

export const deal = (ports, level, seed, weak = {}) => {
  const { size, tiers, extra, lives, call } = LEVELS[level]; const next = random(`${seed}:${level}`);
  const pool = shuffle(ports.filter((p) => tiers.includes(p.tier)).map((p) => p.port), next);
  const free = size === 5; const wanted = size * size - (free ? 1 : 0);
  // The newest ports of a level take at least a third of its card, or a hard card could be all easy ones.
  const newest = new Set(ports.filter((p) => p.tier === tiers.at(-1)).map((p) => p.port)); const third = Math.ceil(wanted / 3);
  // Ports got wrong before come back first, up to another third.
  const again = pool.filter((p) => weak[p] > 0).sort((a, b) => weak[b] - weak[a]).slice(0, third);
  const picked = [...new Set([...again, ...pool.filter((p) => newest.has(p)).slice(0, third), ...pool])].slice(0, wanted);
  const card = shuffle(picked, next); if (free) card.splice(12, 0, FREE);
  const calls = shuffle([...picked, ...pool.filter((p) => !picked.includes(p)).slice(0, extra)], next);
  return { level, seed, size, card, calls, call, at: 0, lives, marked: free ? [FREE] : [], lines: 0, score: 0, right: 0, missed: [], over: false, won: false };
};

/* ---------- playing ---------- */
export const lineCells = (size) => {
  const each = Array.from({ length: size }, (_, i) => i);
  return [...each.map((r) => each.map((c) => r * size + c)), ...each.map((c) => each.map((r) => r * size + c)), each.map((i) => i * size + i), each.map((i) => i * size + size - 1 - i)];
};
export const doneLines = (game) => lineCells(game.size).filter((line) => line.every((i) => game.marked.includes(game.card[i])));
export const current = (game) => (game.over ? null : game.calls[game.at]);

// What the player answered: a port on the card, NOT_HERE or TOO_LATE.
// left is how much of the clock remained, 0 to 1.
export const answer = (game, given, left = 0) => {
  const called = current(game); if (called === null) return null;
  const onCard = game.card.includes(called); const right = given === (onCard ? called : NOT_HERE);
  const { points } = LEVELS[game.level]; const before = game.score; let lines = 0;
  if (right) {
    game.right += 1; game.score += Math.round(100 + 50 * left) * points;
    if (onCard) {
      game.marked.push(called); lines = doneLines(game).length - game.lines;
      game.lines += lines; game.score += lines * 200 * points;
    }
  } else {
    game.lives -= 1; if (!game.missed.includes(called)) game.missed.push(called);
    if (onCard) game.calls.push(called); // it comes round again, so a full house is still possible
  }
  game.at += 1;
  game.won = game.marked.length === game.card.length;
  game.over = game.won || game.lives === 0;
  if (game.won) game.score += (500 + game.lives * 100) * points;
  return { called, given, right, onCard, lines, earned: game.score - before };
};

/* ---------- what is kept ---------- */
export const blank = () => ({ best: {}, won: {}, weak: {}, today: {}, level: "easy", relaxed: false });
export const tidy = (saved) => {
  const start = blank(); if (!saved || typeof saved !== "object") return start;
  for (const key of ["best", "won", "weak", "today"]) if (saved[key] && typeof saved[key] === "object" && !Array.isArray(saved[key])) start[key] = saved[key];
  if (saved.level in LEVELS) start.level = saved.level;
  start.relaxed = saved.relaxed === true; return start;
};
// Two tabs may both have played, so this adds to what is saved now. Getting a
// port right wears its weakness down; missing it builds it up.
export const keep = (saved, game, day = null) => {
  const next = tidy(structuredClone(saved));
  const newBest = game.score > (next.best[game.level] ?? 0); if (newBest) next.best[game.level] = game.score;
  if (game.won) next.won[game.level] = (next.won[game.level] ?? 0) + 1;
  const played = new Set(game.calls.slice(0, game.at));
  for (const port of played) { const now = (next.weak[port] ?? 0) + (game.missed.includes(port) ? 2 : -1); if (now > 0) next.weak[port] = Math.min(now, 6); else delete next.weak[port]; }
  // Only the first go at the day's card counts.
  if (day) { if (next.today.day !== day) next.today = { day }; next.today[game.level] ??= game.score; }
  return { saved: next, newBest };
};
export const shareText = (game, day = null) => {
  const squares = Array.from({ length: game.size }, (_, r) => game.card.slice(r * game.size, (r + 1) * game.size).map((p) => (game.marked.includes(p) ? "🟦" : "⬛")).join("")).join("\n");
  return `Ports bingo, ${LEVELS[game.level].name}${day ? `, ${day}` : ""}\n${game.won ? "Full house" : `${game.lines} ${game.lines === 1 ? "line" : "lines"}`}, ${game.score.toLocaleString("en-GB")} points\n${squares}\nhttps://paracausaltelemetry.com/breakpoint/bingo/`;
};
