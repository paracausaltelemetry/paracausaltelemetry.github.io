// Active Directory (/active-directory/): the way up. Who controls what in the same company, as a
// map of links, and the shortest way along them from one tricked person to everything. A fix
// takes links away, and the way is worked out again. Links that come from a right or from a
// group have to be so in directory.js, and the tests check it. No page in here, so
// tests/active-directory/run.mjs can.
import { FIND, TOP, groupsOf } from "./directory.js?v=di10";

export const BANDS = [["top", "Whoever runs these runs everything"], ["servers", "Servers, and what looks after them"], ["office", "People and their computers"]];
export const NODES = [
  { id: TOP, band: "top", kind: "domain", name: "Everything" }, { id: "form", band: "top", kind: "form", name: "Certificate form" }, { id: "adm.wong", band: "top" }, { id: "sync01", band: "top" },
  { id: "svc-backup", band: "servers" }, { id: "fs01", band: "servers" }, { id: "server-team", band: "servers" },
  { id: "t.berg", band: "office" }, { id: "ws-0507", band: "office" }, { id: "ws-0430", band: "office" }, { id: "p.nair", band: "office" }, { id: "m.wong", band: "office" }
].map((one) => ({ kind: FIND[one.id]?.kind, name: FIND[one.id]?.name, ...one }));
export const NODE = Object.fromEntries(NODES.map((one) => [one.id, one]));
export const STARTS = [["t.berg", "t.berg", "opened a bad attachment"], ["p.nair", "p.nair", "was talked into it by phone"], ["fs01", "FS01", "had a flaw that nobody had fixed"]];
export const GOAL = TOP;

export const FIXES = [
  { id: "rights", name: "Take the old right away", how: "Look for rights that no job needs any more. Tools such as PingCastle and BloodHound draw them, much as this page does." },
  { id: "managed", name: "Give the backup account a managed password", how: "A group managed service account has a password of 120 characters, and Windows changes it every 30 days." },
  { id: "forms", name: "Close the certificate form", how: "Let nobody choose the name on their own certificate, or have somebody approve each one." },
  { id: "top", name: "Guard SYNC01 like a domain controller", how: "Only the domain's own administrators may run it, and no other program does." },
  { id: "apart", name: "Keep each administrator account to its own level", how: "One account for mail, one for servers, one for the domain. None of them ever signs in on a level below its own." },
  { id: "own", name: "Let nobody run their own computer", how: "Take staff out of the Administrators group on their computers." },
  { id: "laps", name: "Give every computer a password of its own", how: "Turn on Windows LAPS. Each computer picks its own administrator's password and keeps changing it." }
];
export const FIX = Object.fromEntries(FIXES.map((one) => [one.id, one]));

const STAFF = ["t.berg", "p.nair", "m.wong"];
/** Every link: whoever has the first has the second as well. `by` is the fix that takes it away. */
export const LINKS = [
  { from: "t.berg", to: "server-team", by: "rights", say: "Finance may still change who is in the Server team. It was for a project in 2019, and nobody took it away. So the thief puts t.berg in." },
  ...STAFF.map((from) => ({ from, to: "svc-backup", by: "managed", any: true, say: "Anybody signed in may ask for a ticket to the backup service. Part of it is locked with the password of svc-backup, which was set in 2017. The thief takes the ticket away and guesses until it opens." })),
  ...STAFF.map((from) => ({ from, to: "form", by: "forms", any: true, say: "Every member of staff may ask for a certificate, and this form lets them write in any name." })),
  { from: "form", to: "adm.wong", say: "The certificate says adm.wong. Windows takes a certificate in place of a password." },
  { from: "t.berg", to: "ws-0507", by: "own", say: "t.berg was made an administrator of their own computer, to put in one program. So whatever the thief runs can do anything there." },
  { from: "ws-0507", to: "ws-0430", by: "laps", say: "Every office computer was set up from one copy, with one administrator's password. The scrambled password from WS-0507 opens all of them." },
  { from: "ws-0507", to: "t.berg", say: "Whoever runs a computer can act as anybody who is signed in on it." },
  { from: "ws-0430", to: "p.nair", say: "Whoever runs a computer can act as anybody who is signed in on it. This one belongs to the help desk." },
  ...["ws-0507", "ws-0430"].map((to) => ({ from: "p.nair", to, say: "The help desk is an administrator of every office computer. That is its job." })),
  ...["m.wong", "t.berg"].map((to) => ({ from: "p.nair", to, say: `The help desk sets new passwords for staff. That is its job. ${to} is staff, so the thief sets a new one and signs in with it.` })),
  { from: "m.wong", to: "server-team", by: "apart", say: "m.wong looks after the servers with the same account that reads the mail." },
  { from: "server-team", to: "sync01", by: "top", say: "SYNC01 is kept with the ordinary servers, so the server team are its administrators." },
  { from: "server-team", to: "fs01", say: "The server team are administrators of every ordinary server. That is their job." },
  { from: "svc-backup", to: "sync01", by: "top", say: "The backup program runs on SYNC01 as well, as an administrator." },
  { from: "svc-backup", to: "fs01", say: "The backup program is an administrator of every server that it backs up." },
  { from: "fs01", to: "svc-backup", say: "The backup program runs here, so whoever runs FS01 can use its account." },
  { from: "fs01", to: "adm.wong", by: "apart", say: "adm.wong came to look at something and is still signed in. Whoever runs a computer can act as anybody who is signed in on it." },
  { from: "sync01", to: TOP, say: "SYNC01 copies accounts to the cloud, so it may ask a domain controller for everybody's passwords. Now the thief asks, and the key that signs every ticket comes with them." },
  { from: "adm.wong", to: TOP, say: "adm.wong is in Domain Admins, and they run every computer in the domain." }
];
const LEVEL = { office: 0, servers: 1, top: 2 };
/** Does a link go up a level? Those are the ones that should not be there. */
export const up = (link) => LEVEL[NODE[link.to].band] > LEVEL[NODE[link.from].band];
export const open = (fixed) => LINKS.filter((one) => !one.by || !fixed.has(one.by));

/** Everything that somebody can get to, and the link that first got them there. */
export const spread = (start, fixed) => {
  const came = new Map([[start, null]]), queue = [start], links = open(fixed);
  while (queue.length) { const here = queue.shift(); for (const link of links) if (link.from === here && !came.has(link.to)) { came.set(link.to, link); queue.push(link.to); } }
  return came;
};
/** The shortest way from a start to everything, as links in order. None if there is no way. */
export const way = (start, fixed) => { const came = spread(start, fixed), list = []; if (!came.has(GOAL)) return null; for (let link = came.get(GOAL); link; link = came.get(link.from)) list.unshift(link); return list; };
export const verdict = (start, fixed) => {
  const path = way(start, fixed), got = [...spread(start, fixed).keys()], here = NODE[start].name, others = got.length - 1;
  if (path) return { title: `${path.length} steps from ${here} to everything`, say: null };
  const top = got.some((id) => NODE[id].band === "servers"), many = others === 0 ? "nothing else" : others === 1 ? `only ${NODE[got[1]].name} besides` : `${others} other things`;
  return { title: `No way up from ${here}`, say: others === 0 ? `The thief has ${here}, and what ${here} may open. That is bad enough, but it is where it ends.` : NODE[start].band === "office" && !top ? `The thief gets ${many}, all on the bottom level. Nothing leads up from there.` : `The thief gets ${many}. Nothing leads to the top from there.` };
};
/** Is this person really in the group that a link says? The tests ask. */
export const inGroup = (who, group) => groupsOf(who).includes(group);
