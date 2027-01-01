// DNS (/dns/): messages hidden in names. Nearly every network lets questions out, and a question
// may hold any words, so it can carry something out. What that looks like from the outside is
// worked out here: how many names it takes, how long, and what makes them stand out. No page in
// here, so tests/dns/run.mjs can check it.
import { LONGEST_NAME, LONGEST_PART, fits, parts } from "./wire.js?v=dn3";

export const THIEF = "status-sync.example";
const LETTERS = "abcdefghijklmnopqrstuvwxyz234567";
/** Five bits to a letter, as a name takes no notice of capitals (RFC 4648, base32). */
export const pack = (bytes) => { let out = "", held = 0, bits = 0; for (const one of bytes) { held = held << 8 | one; bits += 8; while (bits >= 5) { bits -= 5; out += LETTERS[held >> bits & 31]; held &= (1 << bits) - 1; } } if (bits) out += LETTERS[held << 5 - bits & 31]; return out; };
export const unpack = (words) => { const out = []; let held = 0, bits = 0; for (const one of words) { held = held << 5 | LETTERS.indexOf(one); bits += 5; if (bits >= 8) { bits -= 8; out.push(held >> bits & 255); held &= (1 << bits) - 1; } } return Uint8Array.from(out); };
/** How much of one name is left for a message, once the dots, a number and the thief's own name are in. */
const TAG = 7; // a number of up to six figures, and its dot
export const room = () => { let left = LONGEST_NAME - THIEF.length - 1 - TAG, letters = 0; while (left > 1) { const one = Math.min(LONGEST_PART, left - 1); letters += one; left -= one + 1; } return { letters, bytes: Math.floor(letters * 5 / 8) }; };
export const nameFor = (bytes, number) => { const packed = pack(bytes), cut = packed.match(new RegExp(`.{1,${LONGEST_PART}}`, "g")) ?? []; return [...cut, String(number), THIEF].join("."); };

export const LOADS = [["password", "A password", 24], ["staff", "A list of 200 staff", 12e3], ["customers", "A list of customers", 5e6], ["mailbox", "Somebody's mailbox", 2e9]];
export const PACES = [["rush", "20 a second", 20], ["steady", "1 a second", 1], ["slow", "1 a minute", 1 / 60], ["drip", "1 an hour", 1 / 3600]];
export const LOAD = Object.fromEntries(LOADS.map(([id, name, size]) => [id, { id, name, size }])), PACE = Object.fromEntries(PACES.map(([id, name, rate]) => [id, { id, name, rate }]));
/** The sum: how many names, for how long, and how many of them in an hour. */
export const carry = (load, pace) => { const names = Math.ceil(LOAD[load].size / room().bytes), seconds = names / PACE[pace].rate; return { names, seconds, hour: Math.min(names, Math.max(1, Math.round(PACE[pace].rate * 3600))) }; };
export const long = (seconds) => { const units = [[31557600, "year"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]]; const [size, word] = units.find(([one]) => seconds >= one) ?? units.at(-1), many = Math.max(1, Math.round(seconds / size)); return `${many.toLocaleString("en-GB")} ${word}${many === 1 ? "" : "s"}`; };

/* ---------- one computer, for an hour ---------- */
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HEX = "0123456789abcdef", some = (roll, letters, many) => Array.from({ length: many }, () => letters[Math.floor(roll() * letters.length)]).join("");
/** What is packed into them here: made up, and with nobody in it. */
export const SAYS = {
  password: "a password of 24 letters",
  staff: "sales-014, room 2.11, ext 4471; sales-015, room 2.11, ext 4472; sales-016, room 2.12, ext 4480; stores-001, ground floor, ext 4102; stores-002, ground floor, ext 4103; ",
  customers: "order 20931, paid 412.50; order 20932, paid 18.00; order 20933, not paid; order 20934, paid 77.20; order 20935, paid 9.99; order 20936, sent back; ",
  mailbox: "Subject: Friday's delivery. The van comes at nine, so please have the back door open. Subject: Re: the new price list. Thanks, that looks right to me. "
};
/** What the names under each domain look like. `known` is how many of the company's 400 computers ask it too. */
export const OTHERS = [
  { id: "corp", at: "corp.example", what: "The company itself", known: 400, asks: 214, names: ["mail", "files", "intranet", "dc1", "dc2", "print", "wiki", "time", "chat", "proxy", "hr", "build"] },
  { id: "news", at: "daily-news.example", what: "A news site", known: 163, asks: 38, names: ["www", "img", "static", "login", "video"] },
  { id: "cdn", at: "fast-files.example", what: "Files for many sites", known: 391, asks: 117, make: (roll) => `d${some(roll, HEX, 13)}`, different: 41 },
  { id: "virus", at: "file-check.example", what: "The virus scanner", known: 400, asks: 86, make: (roll) => `${some(roll, HEX, 32)}.${some(roll, HEX, 32)}`, different: 86 }
];
const list = (one, roll) => { const names = one.names ?? Array.from({ length: one.different }, () => one.make(roll)); return Array.from({ length: one.asks }, (_, k) => `${names[k < names.length ? k : Math.floor(roll() ** 1.6 * names.length)]}.${one.at}`); };
/** The thief's own names: real ones, with the message in them. */
export const thiefNames = (load, pace, most = 400) => { const { names, hour } = carry(load, pace), size = room().bytes, said = SAYS[load], text = new TextEncoder().encode(said.repeat(3)), many = Math.min(names, hour, most); return Array.from({ length: many }, (_, k) => { const from = (k * size) % said.length; return nameFor(load === "password" ? text.subarray(0, said.length) : text.subarray(from, from + size), k + 1); }); };
export const hourOf = (load, pace) => { const roll = random(20261230), quiet = OTHERS.map((one) => ({ ...one, list: list(one, roll) })), { hour } = carry(load, pace); return [...quiet, { id: "thief", at: THIEF, what: "Nobody knows", known: 1, asks: hour, list: thiefNames(load, pace), thief: true }]; };

/** Four things to ask of any domain. The first three are Elastic's: 50 letters, 25 questions, and names that are asked for once. */
export const SIGNS = [
  { id: "many", name: "Asked for a lot", what: "25 times an hour, or more" }, { id: "once", name: "Hardly a name twice", what: "8 in 10 are asked for once" }, { id: "long", name: "Long names", what: "50 letters or more before the domain" }, { id: "alone", name: "Nobody else asks", what: "fewer than 5 of the 400 computers" }
];
export const measure = (row) => { const many = new Map(); for (const one of row.list) many.set(one, (many.get(one) ?? 0) + 1); const different = row.thief ? row.asks : many.size, once = row.thief ? row.asks : [...many.values()].filter((n) => n === 1).length, longest = Math.max(...row.list.map((one) => one.length - row.at.length - 1)); return { asks: row.asks, different, once, longest, signs: { many: row.asks >= 25, once: once / different >= 0.8, long: longest >= 50, alone: row.known < 5 } }; };
export const words = (load, pace) => {
  const { names, seconds, hour } = carry(load, pace), row = hourOf(load, pace).at(-1), { signs } = measure(row), shows = SIGNS.filter((one) => signs[one.id]).length, times = names === 1 ? "One name is enough" : `It takes ${names.toLocaleString("en-GB")} names`;
  const time = names === 1 ? "and it is gone in a moment" : `and ${long(seconds)}`; return { title: `${times}, ${time}`, shows, say: names === 1 ? "Nothing that counts names will see this. What gives it away is a domain that nobody else asks for, so keep the names and look back." : hour >= 1000 ? "In an hour this one domain gets more questions than all the others together. Anybody who counts will see it." : signs.many ? "It does not hide among the others. Every name is a new one, and very long." : `In an hour it asks ${hour === 1 ? "once" : `${hour} times`}, so counting by the hour does not find it. ${seconds > 86400 * 30 ? "But it has to go on for so long that there is time to notice a domain that only one computer asks for." : "Look at a whole day, and at domains that only one computer asks for."}` };
};
export const readable = (name) => { const cut = parts(name.slice(0, -THIEF.length - 1)); return { cut: cut.slice(0, -1), number: cut.at(-1), text: new TextDecoder().decode(unpack(cut.slice(0, -1).join(""))), fits: fits(name) }; };
