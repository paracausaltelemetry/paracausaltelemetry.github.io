// Active Directory (/active-directory/): a small made-up company's list, and who may do what to
// it. The company is the one in Inside Windows and Signing in. Who may change a thing is worked
// out from the groups, the folders and the rights given, never written in. No page in here, so
// tests/active-directory/run.mjs can check it.
export const DOMAIN = "CORP", DNS = "corp.example", TOP = "corp";
export const KINDS = { domain: "The domain", folder: "A folder", user: "A person's account", service: "A program's account", key: "Windows' own account", computer: "A computer", server: "A server", dc: "A domain controller", group: "A group" };

const NOBODY = ["unicodePwd", null, "The password, scrambled. Nobody can read this, an administrator included. It can only be replaced.", "password"];
const NAME = (id) => ["sAMAccountName", id, "The name that they sign in with."];
const MEMBER_OF = ["memberOf", "groups", "The groups that it is in. They decide most of what it may do."];
const MEMBERS = (say) => ["member", "members", say, "members"];
const SYSTEM = (name) => ["operatingSystem", name, "The computer writes this itself, so anybody can look for the old ones."];
const OWN = ["unicodePwd", null, "Computers have passwords too. This one changes its own, every 30 days.", null];
const HOST = (id) => ["dNSHostName", `${id}.${DNS}`, "Where to find it."];

/** Everything on the list: what it is, the folder it is in, and what is written about it. */
export const OBJECTS = [
  { id: TOP, kind: "domain", name: DNS, fields: [
    ["ms-DS-MachineAccountQuota", "10", "Anybody who can sign in may add this many computers to the list. That is how it comes. Set it to 0."],
    ["minPwdLength", "12", "The shortest password that anybody here may have. A policy sets it: see The rules."],
    ["nTSecurityDescriptor", "copiers", "Who may ask for a copy of everything, with the passwords."]] },
  { id: "f-dcs", kind: "folder", name: "Domain Controllers", in: TOP },
  { id: "dc1", kind: "dc", name: "DC1", in: "f-dcs", fields: [HOST("dc1"), ["description", "Head office", "It holds a whole copy of this list. A change of password comes here first."], SYSTEM("Windows Server 2025"), OWN] },
  { id: "dc2", kind: "dc", name: "DC2", in: "f-dcs", fields: [HOST("dc2"), ["description", "Head office", "It holds a whole copy of this list as well, so either can take over from the other."], SYSTEM("Windows Server 2025"), OWN] },
  { id: "dc3", kind: "dc", name: "DC3", in: "f-dcs", fields: [HOST("dc3"), ["description", "Branch, under the stairs", "One more whole copy, passwords and all. It needs a locked door as much as the other two."], SYSTEM("Windows Server 2022"), OWN] },
  { id: "f-staff", kind: "folder", name: "Staff", in: TOP },
  { id: "r.lopez", kind: "user", name: "r.lopez", in: "f-staff", fields: [NAME("r.lopez"), MEMBER_OF, ["telephoneNumber", "020 7946 0142", "One of the few parts that people may change for themselves.", "own"], ["pwdLastSet", "3 November 2026", "When the password was last changed."], NOBODY] },
  { id: "t.berg", kind: "user", name: "t.berg", in: "f-staff", fields: [NAME("t.berg"), MEMBER_OF, ["telephoneNumber", "0113 496 0118", "One of the few parts that people may change for themselves.", "own"], ["pwdLastSet", "19 October 2026", "When the password was last changed."], NOBODY] },
  { id: "p.nair", kind: "user", name: "p.nair", in: "f-staff", fields: [NAME("p.nair"), MEMBER_OF, ["telephoneNumber", "020 7946 0100", "One of the few parts that people may change for themselves.", "own"], ["pwdLastSet", "1 December 2026", "When the password was last changed."], NOBODY] },
  { id: "m.wong", kind: "user", name: "m.wong", in: "f-staff", fields: [NAME("m.wong"), ["memberOf", "groups", "This is m.wong's everyday account, for mail and the web. It looks after every server as well, and that is a mistake."], ["telephoneNumber", "020 7946 0107", "One of the few parts that people may change for themselves.", "own"], ["pwdLastSet", "8 November 2026", "When the password was last changed."], NOBODY] },
  { id: "f-office", kind: "folder", name: "Office computers", in: TOP },
  ...[["ws-0412", "r.lopez's"], ["ws-0430", "p.nair's, on the help desk"], ["ws-0507", "t.berg's, at the branch"]].map(([id, whose]) => ({ id, kind: "computer", name: id.toUpperCase(), in: "f-office", fields: [HOST(id), ["description", whose, "Whose it is. Handy for the help desk, and for anybody else who is looking for the help desk."], SYSTEM("Windows 11 Enterprise"), ["msLAPS-EncryptedPassword", "", "Empty, as Windows LAPS is not turned on. So every office computer still has the same administrator's password."], OWN] })),
  { id: "f-screens", kind: "folder", name: "Reception", in: "f-office" },
  { id: "kiosk1", kind: "computer", name: "KIOSK1", in: "f-screens", fields: [HOST("kiosk1"), ["description", "The screen by the front door", "In a folder of its own, so that it can have a rule of its own."], SYSTEM("Windows 11 Enterprise"), OWN] },
  { id: "f-servers", kind: "folder", name: "Servers", in: TOP },
  { id: "fs01", kind: "server", name: "FS01", in: "f-servers", fields: [HOST("fs01"), ["description", "Shared folders", "What it is for."], SYSTEM("Windows Server 2022"), OWN] },
  { id: "sync01", kind: "server", name: "SYNC01", in: "f-servers", fields: [HOST("sync01"), ["description", "Copies accounts to the cloud", "To do that it may ask for everybody's passwords, scrambled. So it matters as much as a domain controller, and it is kept with the ordinary servers."], SYSTEM("Windows Server 2022"), OWN] },
  { id: "ca01", kind: "server", name: "CA01", in: "f-servers", fields: [HOST("ca01"), ["description", "Certificates", "It gives out certificates that people can sign in with. One of its forms lets anybody write in any name."], SYSTEM("Windows Server 2019"), OWN] },
  { id: "f-teams", kind: "folder", name: "Teams", in: TOP },
  { id: "finance", kind: "group", name: "Finance", in: "f-teams", members: ["r.lopez", "t.berg"], fields: [MEMBERS("Who is in it."), ["description", "Invoices and pay", "What it is for."]] },
  { id: "help-desk", kind: "group", name: "Help desk", in: "f-teams", members: ["p.nair"], fields: [MEMBERS("Who is in it."), ["description", "Sets new passwords for staff", "It may do that for every account in the Staff folder."]] },
  { id: "server-team", kind: "group", name: "Server team", in: "f-teams", members: ["m.wong"], fields: [MEMBERS("Whoever is in here is an administrator of every server. Look at who may change it."), ["description", "Looks after the servers", "What it is for."]] },
  { id: "f-service", kind: "folder", name: "Service accounts", in: TOP },
  { id: "svc-backup", kind: "service", name: "svc-backup", in: "f-service", fields: [NAME("svc-backup"),
    ["servicePrincipalName", `backup/fs01.${DNS}`, "It runs a service, so anybody signed in may ask for a ticket to it. Part of that ticket is locked with its password, and can be taken away and guessed at."],
    ["pwdLastSet", "14 March 2017", "Nobody has changed it since. A managed account would change its own."],
    ["description", "Backups. Password: ask m.wong", "Everybody can read this. Some people write the password itself here."], NOBODY] },
  { id: "f-admins", kind: "folder", name: "Administrators", in: TOP },
  { id: "adm.wong", kind: "user", name: "adm.wong", in: "f-admins", shielded: true, fields: [["sAMAccountName", "adm.wong", "m.wong's second account, kept for work that needs it."], MEMBER_OF, ["adminCount", "1", "Protected. Once an hour Windows puts its own rights back on this account, so nobody can be given a way in by mistake."], ["pwdLastSet", "2 December 2026", "When the password was last changed."], NOBODY] },
  { id: "f-users", kind: "folder", name: "Users", in: TOP },
  { id: "domain-admins", kind: "group", name: "Domain Admins", in: "f-users", members: ["adm.wong"], shielded: true, fields: [MEMBERS("Whoever is in here runs every computer in the domain."), ["adminCount", "1", "Protected, in the same way as the accounts in it."]] },
  { id: "krbtgt", kind: "key", name: "krbtgt", in: "f-users", shielded: true, fields: [["description", "Key Distribution Center Service Account", "Nobody signs in with it. Its password is the key that every ticket is signed with."], ["pwdLastSet", "9 May 2014", "The day that the domain was made. It is never changed for you, and after a theft it has to be changed twice."], NOBODY] }
];
export const FIND = Object.fromEntries(OBJECTS.map((one) => [one.id, one]));
export const ACCOUNTS = OBJECTS.filter((one) => ["user", "service"].includes(one.kind)).map((one) => one.id);
/** The three people whose eyes the list can be seen through. */
export const VIEWERS = [["r.lopez", "r.lopez", "in Finance"], ["p.nair", "p.nair", "on the help desk"], ["adm.wong", "adm.wong", "who runs the domain"]];

/** Rights that somebody gave out. One on a folder goes for everything in it. */
export const RIGHTS = [
  { who: "domain-admins", right: "all", on: TOP, why: "It comes with being in Domain Admins." },
  { who: "help-desk", right: "password", on: "f-staff", why: "The help desk sets new passwords for staff. That is its job." },
  { who: "finance", right: "members", on: "server-team", old: true, why: "Finance was given this for a project in 2019, and nobody took it away." },
  { who: "server-team", right: "policy", on: "p-servers", why: "The server team looks after this policy." },
  { who: "server-team", right: "policy", on: "p-old", why: "The server team looks after this policy." },
  ...["dc1", "dc2", "dc3"].map((who) => ({ who, right: "copy", on: TOP, why: "It is a domain controller, and this is how they keep up with each other." })),
  { who: "sync01", right: "copy", on: TOP, why: "It copies accounts to the cloud, scrambled passwords and all, so it was given this right." }
];
export const DOES = { all: "Change anything in it", password: "Set a new password", members: "Change who is in it", own: "Change their own phone number, and their own password", copy: "Ask for a copy of everything", policy: "Change this policy" };

/** The folders that a thing is in, nearest first. */
export const above = (id) => { const list = []; for (let at = FIND[id]?.in; at; at = FIND[at].in) list.push(at); return list; };
export const inside = (id) => OBJECTS.filter((one) => one.in === id);
/** Every group that an account is in, and the groups that those are in. */
export const groupsOf = (id) => { const found = []; const look = (one) => { for (const group of OBJECTS) if (group.members?.includes(one) && !found.includes(group.id)) { found.push(group.id); look(group.id); } }; look(id); return found; };

/** What lets an account do something to a thing: the right that was given, or nothing. */
export const may = (who, right, on) => {
  const me = [who, ...groupsOf(who)], here = [on, ...above(on)], shielded = FIND[on]?.shielded;
  // A policy hangs over the whole domain, so whoever may change the domain may change it.
  if (on.startsWith("p-")) here.push(TOP);
  return RIGHTS.find((one) => me.includes(one.who) && (one.right === right || one.right === "all") && here.includes(one.on) && (!shielded || one.on === on || one.right === "all"))
    ?? (right === "own" && who === on && FIND[on].kind === "user" ? { who, right, on, why: "People may change a few things about themselves." } : null);
};
/** Everything that an account may do to a thing, the greatest first. */
export const can = (who, on) => { const found = ["all", "password", "members", "own"].map((right) => ({ right, by: may(who, right, on) })).filter((one) => one.by); return found[0]?.right === "all" ? [found[0]] : found; };
/** May this account change this part of the record? */
export const changes = (who, on, field) => { const needs = field[3] === undefined ? "all" : field[3]; return Boolean(needs ? may(who, needs, on) || (needs === "password" && may(who, "own", on)) : field[0] !== "unicodePwd" && may(who, "all", on)); };
/** Everybody who may change a thing, with the right that lets them. */
export const holders = (on) => ACCOUNTS.flatMap((who) => can(who, on).filter((one) => one.right !== "own").map((one) => ({ who, ...one })));
export const copiers = () => ["dc1", "dc2", "dc3", "sync01", ...ACCOUNTS].filter((who) => may(who, "copy", TOP));
/** Everything that an account may change, other than itself. */
export const reach = (who) => OBJECTS.filter((one) => one.id !== who && can(who, one.id).length).map((one) => one.id);

/** What a part of the record says, with groups and members looked up. */
export const value = (one, [, said]) => said === "groups" ? groupsOf(one.id).map((id) => FIND[id].name).join(", ") : said === "members" ? one.members.map((id) => FIND[id].name).join(", ") : said === "copiers" ? copiers().map((id) => FIND[id].name).join(", ") : said;
/** What is on a folder: the rights that were given there. */
export const given = (id) => RIGHTS.filter((one) => one.on === id && one.right !== "copy");
