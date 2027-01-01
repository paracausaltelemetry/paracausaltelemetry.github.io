// Active Directory (/active-directory/): Group Policy. Which policies a computer reads, in which
// order, and what it ends up with. The order comes from the folders in directory.js, and the
// last one to speak wins. No page in here, so tests/active-directory/run.mjs can check it.
import { ACCOUNTS, FIND, OBJECTS, TOP, above, may } from "./directory.js?v=di10";

export const SETTINGS = [["firewall", "Firewall"], ["lock", "Screen lock"], ["usb", "USB drives"], ["scripts", "Script logs"], ["password", "Shortest password"]];
/** A policy, where it is linked, and what it says. What it does not mention, it leaves alone. */
export const POLICIES = [
  { id: "p-local", name: "The computer's own", at: null, sets: { firewall: "On", lock: "Never", usb: "Allowed", scripts: "Off", password: "None" } },
  { id: "p-site", name: "Head office", at: "site", sets: { lock: "20 min" } },
  { id: "p-domain", name: "Default Domain Policy", at: TOP, sets: { password: "12" } },
  { id: "p-everyone", name: "Company standard", at: TOP, sets: { firewall: "On", lock: "15 min", usb: "Blocked", scripts: "On" } },
  { id: "p-office", name: "Office computers", at: "f-office", sets: { lock: "10 min", password: "8" } },
  { id: "p-screens", name: "Reception", at: "f-screens", sets: { lock: "Never" } },
  { id: "p-servers", name: "Servers", at: "f-servers", sets: { lock: "5 min" } },
  { id: "p-old", name: "Old finance app", at: "f-servers", sets: { firewall: "Off", scripts: "Off" } },
  { id: "p-dcs", name: "Domain controllers", at: "f-dcs", sets: { lock: "5 min" } }
];
export const POLICY = Object.fromEntries(POLICIES.map((one) => [one.id, one]));
export const TARGETS = [["ws-0412", "WS-0412", "r.lopez's"], ["kiosk1", "KIOSK1", "in reception"], ["fs01", "FS01", "shared folders"], ["dc1", "DC1", "a domain controller"]];
export const LEVELS = { local: "On the computer itself", site: "For the building", domain: "For the whole domain", folder: "For its folder" };
const level = (policy) => (!policy.at ? "local" : policy.at === "site" ? "site" : policy.at === TOP ? "domain" : "folder");
const ENFORCED = "p-everyone", BRANCH = ["ws-0507", "dc3"];

/** Every policy that speaks to a computer, in the order that it reads them. */
export const order = (target, { enforce = false, block = false } = {}) => {
  const folders = above(target).filter((id) => id !== TOP), nearest = folders[0];
  const read = POLICIES.filter((one) => ["local", "site", "domain"].includes(level(one)) || folders.includes(one.at));
  const depth = (one) => ({ local: 0, site: 1, domain: 2 })[level(one)] ?? 3 + folders.length - folders.indexOf(one.at);
  const list = read.map((one) => ({ ...one, level: level(one), enforced: enforce && one.id === ENFORCED, blocked: block && level(one) !== "local" && one.at !== nearest && !(enforce && one.id === ENFORCED) }));
  // Nothing in a folder can change what an enforced one says, so it goes to the end.
  return list.sort((a, b) => a.enforced - b.enforced || depth(a) - depth(b));
};
/** What the computer ends up with: for each setting, who said it last and who was talked over. */
export const settle = (target, options = {}) => {
  const list = order(target, options), dc = FIND[target].kind === "dc";
  return Object.fromEntries(SETTINGS.map(([id]) => {
    // Passwords of accounts on the list come from the domain's own policy, whatever a folder says.
    const said = list.filter((one) => one.sets[id] !== undefined && (dc && id === "password" ? one.level === "domain" || one.level === "local" : !one.blocked)), last = said.at(-1);
    return [id, { value: last.sets[id], from: last.id, lost: said.slice(0, -1).map((one) => one.id) }];
  }));
};

const SAYS = {
  firewall: { On: "the firewall is on", Off: "the firewall is off" },
  lock: { Never: "the screen never locks" },
  usb: { Allowed: "USB drives work", Blocked: "USB drives do not work" },
  scripts: { On: "every PowerShell script is written to the log", Off: "nobody can see afterwards which scripts ran" },
  password: { None: "a password can be any length" }
};
const plain = (setting, value) => SAYS[setting][value] ?? (setting === "lock" ? `the screen locks after ${value.replace("min", "minutes")}` : `a password needs ${value} characters`);
export const explain = (target, setting, options = {}) => {
  const { value, from, lost } = settle(target, options)[setting], here = FIND[target].name, winner = POLICY[from], enforced = options.enforce && from === ENFORCED, loser = POLICY[lost.at(-1)];
  const ends = plain(setting, value), words = [];
  if (enforced) words.push(`${winner.name} is enforced, so nothing in a folder can change what it says: ${ends}.`);
  else if (loser && loser.id !== "p-local") words.push(`${loser.name} says ${loser.sets[setting]}. ${winner.name} is read after it and says ${value}, so ${ends}.`);
  else if (from === "p-local") words.push(`No policy from the domain gets through to say anything about this, so ${here} goes by its own settings: ${ends}.`);
  else words.push(`${winner.name} is the only one from the domain that ${options.block ? "gets through and " : ""}mentions this, so ${ends}.`);
  if (setting === "password") words.push(FIND[target].kind === "dc" ? "This one is for every account on the list. Domain controllers take it from the domain's own policy, whatever a folder says." : from === "p-domain" ? `That goes for everybody on the list, and for accounts kept on ${here} itself.` : `But this is only for accounts kept on ${here} itself. r.lopez's is kept on the list, so it goes by the domain's: ${settle("dc1").password.value} characters.`);
  else if (setting === "firewall" && from === "p-old") words.push("One policy, made for one program and then forgotten, has turned it off on every server.");
  else if (setting === "lock" && target === "kiosk1" && enforced) words.push("That is what enforcing costs: the screen in reception now locks as well.");
  return words.join(" ");
};

/** The computers that read a policy, whether or not another one talks over it. */
export const under = (id) => { const { at } = POLICY[id]; return OBJECTS.filter((one) => ["computer", "server", "dc"].includes(one.kind) && (at === "site" ? !BRANCH.includes(one.id) : !at || above(one.id).includes(at))).map((one) => one.id); };
export const editors = (id) => ACCOUNTS.filter((who) => may(who, "policy", id));
export const about = (id) => {
  const one = POLICY[id];
  if (id === "p-local") return "Kept on the computer itself. Whoever is an administrator there can change it, and nearly everything from the domain talks over it.";
  if (id === "p-site") return "A site is a place, such as an office. Few companies use these.";
  const many = under(id).length, who = editors(id), where = one.at === TOP ? "Linked at the top of the domain" : `Linked to the folder ${FIND[one.at].name}`;
  return `${where}, so ${many === 1 ? "one computer reads" : `${many} computers read`} it. ${who.join(" and ")} may change it. A policy can also run a program, so whoever may change this one can run what they like on ${many === 1 ? "that computer" : `all ${many}`}.`;
};
