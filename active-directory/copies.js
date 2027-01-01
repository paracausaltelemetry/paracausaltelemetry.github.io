// Active Directory (/active-directory/): replication. Three domain controllers each hold the
// whole list, and tell each other what changed. When a change arrives, which of two changes
// wins and who is given a copy are worked out here, from the waits that Windows comes with. No
// page in here, so tests/active-directory/run.mjs can check it.
import { FIND, OBJECTS, TOP, may } from "./directory.js?v=di10";

export const SITES = { head: "Head office", branch: "The branch" };
/** The first one is told about every new password at once (it holds the role called PDC emulator). */
export const CONTROLLERS = [{ id: "dc1", site: "head", first: true }, { id: "dc2", site: "head" }, { id: "dc3", site: "branch" }];
export const LINKS = [{ id: "slow", name: "Every 3 hours", every: 10800, say: "as it comes" }, { id: "quick", name: "Every 15 minutes", every: 900, say: "the least it can be set to" }, { id: "now", name: "Straight away", every: 0, say: "with a setting on the link" }];
/** In one building, a domain controller waits this many seconds before it tells the next. */
export const NOTICE = 15;
const SITE = Object.fromEntries(CONTROLLERS.map((one) => [one.id, one.site]));
const FIRST = CONTROLLERS.find((one) => one.first).id;

/** When a change that is on one of them reaches another. The link between offices runs on a clock. */
const arrives = (from, to, at, every) => {
  if (SITE[from] === SITE[to]) return at + NOTICE;
  if (from === "dc2" || to === "dc2") return null; // DC1 speaks for head office
  return every ? (Math.floor(at / every) + 1) * every : at + NOTICE;
};
/** Which of two values is kept: the one changed more often, and only then the later one. */
export const better = (a, b) => (a.version !== b.version ? a.version > b.version : a.at !== b.at ? a.at > b.at : a.on > b.on);

/** Plays the changes through. Gives, for each domain controller, what it held and since when. */
export const play = (writes, link, urgent = false) => {
  const every = LINKS.find((one) => one.id === link).every, held = Object.fromEntries(CONTROLLERS.map(({ id }) => [id, [{ since: 0, version: 1, at: -1, on: "", value: "old" }]]));
  const queue = writes.map((one) => ({ time: one.at, on: one.on, write: one })), now = (id) => held[id].at(-1);
  while (queue.length) {
    queue.sort((a, b) => a.time - b.time); const { time, on, write, stamp, from } = queue.shift();
    if (!write && better(now(from), stamp)) continue; // only the newest value is ever sent
    const next = write ? { version: now(on).version + 1, at: write.at, on, value: write.value, by: write.by } : stamp; if (!write && !better(next, now(on))) continue;
    held[on].push({ ...next, since: time, from: from ?? null });
    for (const { id } of CONTROLLERS) { if (id === on || id === from) continue; const when = urgent && write && id === FIRST ? time : arrives(on, id, time, every); if (when !== null) queue.push({ time: when, on: id, stamp: next, from: on }); }
  }
  return held;
};
export const at = (held, id, time) => held[id].filter((one) => one.since <= time).at(-1);

export const LEAVER = "t.berg";
/** Things that happen to the list. `stop` is the moment worth looking at first. */
export const STORIES = [
  { id: "leaver", name: "Somebody leaves", stop: 2700, writes: () => [{ on: "dc1", at: 0, value: "off", by: "adm.wong" }] },
  { id: "password", name: "A new password", stop: 6, urgent: true, writes: () => [{ on: "dc3", at: 0, value: "new", by: LEAVER }] },
  { id: "both", name: "Two changes at once", stop: 11400, writes: (twice) => [{ on: "dc1", at: 0, value: twice ? "0150" : "0151", by: "r.lopez" }, twice && { on: "dc1", at: 300, value: "0151", by: "r.lopez" }, { on: "dc3", at: 1200, value: "0199", by: "adm.wong" }].filter(Boolean) },
  { id: "copy", name: "Somebody asks for a copy" },
  { id: "stolen", name: "One is stolen" }
];
export const STORY = Object.fromEntries(STORIES.map((one) => [one.id, one]));

/** What happens when t.berg signs in at one of them, at that moment. */
export const signIn = (held, id, time) => {
  const value = at(held, id, time).value, first = at(held, FIRST, time).value;
  if (Object.values(held).some((list) => list.some((one) => one.value === "off"))) return value === "off" ? { in: false, say: "Turned away" } : { in: true, wrong: true, say: "Still lets them in" };
  return value === "new" ? { in: true, say: "Knows the new one" } : first === "new" ? { in: true, say: "Asks DC1, and lets them in" } : { in: false, say: "Knows only the old one" };
};
/** How long after the first change the last of them has it. */
export const settled = (held) => Math.max(...CONTROLLERS.map(({ id }) => held[id].at(-1).since));
export const clock = (seconds) => seconds < 60 ? `${Math.round(seconds)} second${Math.round(seconds) === 1 ? "" : "s"}` : seconds < 3600 ? `${Math.floor(seconds / 60)} minute${Math.floor(seconds / 60) === 1 ? "" : "s"}` : `${Math.floor(seconds / 3600)} hour${Math.floor(seconds / 3600) === 1 ? "" : "s"}${Math.floor((seconds % 3600) / 60) ? ` ${Math.floor((seconds % 3600) / 60)} minutes` : ""}`;

const every = (link) => LINKS.find((one) => one.id === link).every;
export const words = (story, link, twice) => {
  if (story === "leaver") { const late = settled(play(STORY.leaver.writes(), link)); return { title: late > 60 ? "The branch has not heard yet" : "Everybody knows in seconds", say: `t.berg leaves the company, and adm.wong turns the account off on DC1. DC2 hears after ${NOTICE} seconds. DC3 is in another office, and ${every(link) ? `the two offices only talk ${LINKS.find((one) => one.id === link).name.toLowerCase()}. Until then, t.berg can sign in at the branch` : "the link between them is set to pass changes on straight away, so it hears just as fast"}.`, helps: "Turn an account off on a domain controller in the office where the person is. Then do the same in the cloud. Tickets that they hold already go on working for up to ten hours." }; }
  if (story === "password") return { title: "A new password does not wait", say: `t.berg picks a new password at the branch. DC3 tells DC1 at once, ahead of everything else. DC2 has to wait ${NOTICE} seconds. If t.berg tries it there first, DC2 does not say no: it asks DC1.`, helps: "One of them, here DC1, hears about every new password first. If it is down, people who have just changed theirs are turned away in odd places." };
  const held = play(STORY.both.writes(twice), link), last = at(held, "dc1", 1e9), all = held.dc1.concat(held.dc3), one = all.find((x) => x.by === "r.lopez" && x.value === "0151"), two = all.find((x) => x.by === "adm.wong"), clash = one.version >= two.version;
  return { title: last.by === "r.lopez" ? "The older change wins" : "The later change wins", say: `r.lopez changes their own phone number at head office${twice ? ", then puts a mistake right" : ""}. Twenty minutes in, adm.wong, at the branch, changes it as well${every(link) === 10800 ? ", before the first change has arrived" : ", where the first change has already arrived"}. ${last.by === "r.lopez" ? `r.lopez's has been changed ${one.version - 1 === 2 ? "twice" : "more often"} and adm.wong's once, so r.lopez's is kept, though it is older.` : clash ? "Each has been changed once, so the later one is kept." : "So adm.wong's comes on top of it, and there is nothing to settle."}`, helps: "Nobody is told that a change was thrown away. For things that matter, change them in one place." };
};

/* ---------- copies of everything ---------- */
/** Every account with a password on the list. */
export const secrets = () => OBJECTS.filter((one) => ["user", "service", "key", "computer", "server", "dc"].includes(one.kind)).map((one) => one.id);
export const ASKERS = [["dc2", "DC2", "a domain controller"], ["sync01", "SYNC01", "copies to the cloud"], ["adm.wong", "A thief", "who has adm.wong's password"], ["r.lopez", "A thief", "who has r.lopez's password"]];
export const ask = (who) => { const by = may(who, "copy", TOP), thief = FIND[who].kind === "user"; return { given: Boolean(by), thief, title: !by ? "DC1 says no" : thief ? "DC1 hands over everything" : who === "dc2" ? "DC1 hands over what has changed" : "DC1 hands over the passwords",
  say: !by ? `${who} may read most of the list, but nobody ever gave them the right to a copy with the passwords in it.` : thief ? "The thief is at an ordinary computer and says that it wants to keep up, as a domain controller would. DC1 only looks at whether adm.wong has the right, and Domain Admins do. It never asks whether this is a domain controller." : who === "dc2" ? "This is how they keep up with each other, all day long. The passwords go too, scrambled, or DC2 could not check anybody's." : "It sends scrambled passwords on to the cloud, so it was given the same right as a domain controller. Whoever gets into SYNC01 has it too.",
  helps: by && !thief ? "Know every computer and account that has this right, and look at the list twice a year. Guard each one as you would a domain controller." : "Watch for a domain controller being asked for copies by an address that is not one. It should never happen." }; };
/** What is on the branch's domain controller: everybody's passwords, or only the ones it was let keep. */
export const KEPT = ["t.berg", "ws-0507", "dc3"];
export const holds = (readOnly) => (readOnly ? KEPT : secrets());
export const stolen = (readOnly) => readOnly
  ? { title: "They have the branch's passwords", say: `This is a read-only one. It has the list, but keeps the passwords of only the people it was told to: here, the ${KEPT.length} accounts at the branch. It signs tickets with a key of its own, and nobody can change the list on it.`, helps: "Remove it from the list. Windows then offers to reset the passwords that it was keeping." }
  : { title: "They have everybody's passwords", say: `Somebody walks out of the branch with DC3 under their arm. It is a whole copy, so all ${secrets().length} passwords are on its disk, scrambled, and so is the key that signs every ticket. They can take their time.`, helps: "Encrypt its disk and lock its door. Where you cannot lock a door, use a read-only domain controller." };
