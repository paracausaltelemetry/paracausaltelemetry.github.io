// Certificates (/certificates/): the 106 cancelled certificates in measured.json, and what each program
// did with them. No page and no network, so the builder, the page and the tests share it.
export const DAY = 864e5;
export const START = Date.parse("2026-01-01T00:00Z"), END = Date.parse("2027-08-01T00:00Z");
export const LIMITS = [
  [398, "398 days", "allowed from 2020 until March 2026"], [200, "200 days", "allowed today"], [100, "100 days", "allowed from 15 March 2027"],
  [47, "47 days", "allowed from 15 March 2029"], [160 / 24, "six days", "the shortest from Let's Encrypt"]
];
// Why it was cancelled, in the authority's own code. The rules let an owner give no reason at all.
export const WHY = { "": "No reason was given", replaced: "The reason given is that another one replaced it", closed: "The reason given is that it was no longer in use", changed: "The reason given is that the owner's details had changed", key: "The reason given is that its key was compromised", withdrawn: "The reason given is that it should not have been issued" };
export const unpack = (file) => ({ ...file, now: Date.parse(file.measured), pages: file.pages.map((one, id) => ({ ...one, id, from: Date.parse(one.from), off: Date.parse(one.off), to: Date.parse(one.to) })) });

const at = (file, program) => file.programs.findIndex(([id]) => id === program);
// o: it let us in. r: it refused because the certificate was cancelled. x: it refused for another reason, before that came up.
export const did = (file, page, program) => page.did[at(file, program)];
export const endOf = (page, limit) => Math.min(page.to, page.from + limit * DAY);
export function count(file, program, limit = 398) {
  const those = (mark) => file.pages.filter((page) => did(file, page, program) === mark), open = those("o"), refused = those("r");
  const left = open.map((page) => (endOf(page, limit) - file.now) / DAY).filter((days) => days > 0);
  return { open, refused, other: those("x"), judged: open.length + refused.length, over: open.length - left.length, running: left.length, days: Math.round(left.reduce((sum, days) => sum + days, 0)) };
}
// Where a line starts and stops across the drawing, from 0 to 1000.
export const x = (time) => Math.round(((Math.min(END, Math.max(START, time)) - START) / (END - START)) * 1e4) / 10;
export const line = (file, page, limit = 398) => { const end = endOf(page, limit), now = x(file.now), from = x(page.from); return { from, past: Math.max(0, Math.min(now, x(end)) - from), ahead: Math.max(0, x(end) - now), now }; };
