import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ASKERS, CONTROLLERS, KEPT, LEAVER, LINKS as OFFICES, STORIES, STORY, ask, at, better, clock, holds, play, secrets, settled, signIn, stolen, words } from "../../active-directory/copies.js";
import { ACCOUNTS, DOES, FIND, KINDS, OBJECTS, RIGHTS, TOP, VIEWERS, above, can, changes, copiers, given, groupsOf, holders, inside, may, reach, value } from "../../active-directory/directory.js";
import { BACK, CLOUD, PLACES, RESULTS, START, TRUSTS, after, falls, lets, trustWords } from "../../active-directory/neighbours.js";
import { POLICIES, SETTINGS, TARGETS, about, editors, explain, order, settle, under } from "../../active-directory/rules.js";
import { BANDS, FIX, FIXES, GOAL, LINKS, NODE, NODES, STARTS, inGroup, open, spread, up, verdict, way } from "../../active-directory/way.js";

/*
 * Active Directory (/active-directory/): the rules behind the five views, with no page. Who may
 * change what, which policy wins, when a change arrives, what falls with what, and the way up.
 * Run `node tests/active-directory/run.mjs`.
 */
let count = 0;
const ok = (value, message) => { assert.ok(value, message); count += 1; };
const same = (a, b, message) => { assert.deepEqual(a, b, message); count += 1; };

/* ---------- the list ---------- */
same(new Set(OBJECTS.map((one) => one.id)).size, OBJECTS.length, "no two things share a name");
for (const one of OBJECTS) {
  ok(KINDS[one.kind], `${one.id} is of a kind that is explained`); ok(one.id === TOP ? !one.in : FIND[one.in]?.kind === "folder" || one.in === TOP, `${one.id} is in a folder`); same(one.id === TOP ? [] : [above(one.id).at(-1)], one.id === TOP ? [] : [TOP], `${one.id} is in the domain`);
  for (const id of one.members ?? []) ok(ACCOUNTS.includes(id), `${id} is somebody who can be in ${one.id}`);
  for (const field of one.fields ?? []) { ok(field[2].length > 9, `${one.id}: ${field[0]} is explained`); ok(field[1] === null || typeof value(one, field) === "string", `${one.id}: ${field[0]} has a value`); ok(field[1] === null || !/undefined|null/.test(value(one, field)), field[0]); }
  if (one.kind !== "folder") ok(one.fields?.length > 1, `${one.id} has a record`); else ok(inside(one.id).length, `${one.id} is not empty`);
}
for (const right of RIGHTS) { ok(FIND[right.who] && DOES[right.right], `${right.who} exists and ${right.right} is explained`); ok(right.on.startsWith("p-") ? POLICIES.some((one) => one.id === right.on) : FIND[right.on], `${right.on} exists`); }
same(groupsOf("adm.wong"), ["domain-admins"], "adm.wong runs the domain"); same(groupsOf("m.wong"), ["server-team"], "m.wong runs the servers");
same(reach("r.lopez"), ["server-team"], "r.lopez may change one thing, and it is the wrong one"); same(reach("adm.wong").length, OBJECTS.length - 1, "adm.wong may change everything");
same(reach("p.nair"), ["f-staff", "r.lopez", "t.berg", "m.wong"], "the help desk may change staff, and nobody else"); same(reach("svc-backup"), [], "the backup account may change nothing on the list");
// A shielded account takes nothing from the folder that it is in, so the help desk cannot get at an administrator.
for (const one of OBJECTS.filter((x) => x.shielded)) same(holders(one.id).map((x) => x.who), ["adm.wong"], `${one.id} is protected`);
ok(OBJECTS.filter((x) => x.fields?.some(([name]) => name === "adminCount")).every((x) => x.shielded), "whatever says it is protected is");
same(holders("server-team").map((x) => `${x.who}:${x.right}`), ["r.lopez:members", "t.berg:members", "adm.wong:all"], "who may change the server team");
for (const [who] of VIEWERS) for (const one of OBJECTS) { const does = can(who, one.id); same(does.length > 0, one.id === who || reach(who).includes(one.id), `${who} and ${one.id}`); for (const field of one.fields ?? []) if (changes(who, one.id, field)) ok(does.length, `${who} may change ${field[0]} of ${one.id}`); }
ok(changes("r.lopez", "r.lopez", FIND["r.lopez"].fields.find(([x]) => x === "telephoneNumber")) && !changes("r.lopez", "p.nair", FIND["p.nair"].fields.find(([x]) => x === "telephoneNumber")), "people may change their own number, and nobody else's");
for (const one of OBJECTS) for (const field of one.fields ?? []) if (field[0] === "unicodePwd") ok(field[1] === null, `${one.id}: nobody can read a password`);
same(copiers(), ["dc1", "dc2", "dc3", "sync01", "adm.wong"], "who may ask for a copy of everything"); ok(!may("r.lopez", "copy", TOP) && !may("p.nair", "copy", TOP), "staff may not");
same(given("f-staff").map((x) => x.who), ["help-desk"], "what was given on Staff");

/* ---------- the rules ---------- */
const won = (target, how) => Object.fromEntries(Object.entries(settle(target, how)).map(([id, one]) => [id, one.value]));
same(won("ws-0412"), { firewall: "On", lock: "10 min", usb: "Blocked", scripts: "On", password: "8" }, "WS-0412"); same(won("kiosk1"), { firewall: "On", lock: "Never", usb: "Blocked", scripts: "On", password: "8" }, "a folder in a folder");
same(won("fs01"), { firewall: "Off", lock: "5 min", usb: "Blocked", scripts: "Off", password: "12" }, "FS01, with an old policy"); same(won("fs01", { enforce: true }), { firewall: "On", lock: "15 min", usb: "Blocked", scripts: "On", password: "12" }, "FS01, enforced from above");
same(won("ws-0412", { block: true }), { firewall: "On", lock: "10 min", usb: "Allowed", scripts: "Off", password: "8" }, "blocked: only its own folder and itself"); same(won("ws-0412", { block: true, enforce: true }).usb, "Blocked", "a block does not stop what is enforced");
same(won("dc1", { block: true }).password, "12", "a domain controller takes the password rule from the domain, whatever is blocked");
for (const [target] of TARGETS) for (const enforce of [false, true]) for (const block of [false, true]) {
  const how = { enforce, block }, list = order(target, how), got = settle(target, how), rank = ["local", "site", "domain", "folder"];
  const plain = list.filter((one) => !one.enforced).map((one) => rank.indexOf(one.level)); same(plain, [...plain].sort(), `${target}: computer, site, domain, folder`); ok(!enforce || list.at(-1).enforced, "what is enforced has the last word");
  const folders = list.filter((one) => one.level === "folder").map((one) => one.at); for (let k = 1; k < folders.length; k += 1) ok(folders[k] === folders[k - 1] || above(folders[k]).includes(folders[k - 1]), `${target}: the outer folder first`);
  for (const [setting] of SETTINGS) { const { from, lost } = got[setting], said = list.find((one) => one.id === from); ok(said.sets[setting] === got[setting].value && (!said.blocked || setting === "password"), `${target}: ${setting} comes from ${from}`); ok(lost.every((id) => list.findIndex((one) => one.id === id) < list.indexOf(said)), "the last one to speak wins"); const text = explain(target, setting, how); ok(text.endsWith(".") && !/undefined/.test(text), text); }
}
ok(under("p-office").length === 4 && under("p-servers").length === 3 && under("p-dcs").length === 3 && under("p-everyone").length === 10, "how many read each"); same(editors("p-old"), ["m.wong", "adm.wong"], "who may change it"); same(editors("p-everyone"), ["adm.wong"], "and the one at the top");
for (const one of POLICIES) ok(!/undefined/.test(about(one.id)), one.id);

/* ---------- the copies ---------- */
const since = (held) => CONTROLLERS.map(({ id }) => held[id].at(-1).since);
same(since(play(STORY.leaver.writes(), "slow")), [0, 15, 10800], "fifteen seconds in the building, three hours to the branch"); same(since(play(STORY.leaver.writes(), "quick")), [0, 15, 900], "or fifteen minutes"); same(since(play(STORY.leaver.writes(), "now")), [0, 15, 15], "or at once");
for (const { id } of OFFICES) same(since(play(STORY.password.writes(), id, true)), [0, 15, 0], `a new password reaches DC1 at once (${id})`);
const gone = play(STORY.leaver.writes(), "slow"); same(CONTROLLERS.map(({ id }) => signIn(gone, id, 3600).in), [false, false, true], "after an hour the branch still lets them in"); ok(CONTROLLERS.every(({ id }) => !signIn(gone, id, 10800).in), "after three it does not"); ok(signIn(gone, "dc3", 60).wrong, "and that is wrong");
const fresh = play(STORY.password.writes(), "slow", true); ok(CONTROLLERS.every(({ id }) => signIn(fresh, id, 0).in) && at(fresh, "dc2", 14).value === "old", "a new password works everywhere at once, though DC2 has not got it");
const kept = (link, twice) => { const held = play(STORY.both.writes(twice), link), last = CONTROLLERS.map(({ id }) => held[id].at(-1).value); same(new Set(last).size, 1, `all three agree in the end (${link}, ${twice})`); return last[0]; };
same(["slow", "quick", "now"].flatMap((link) => [kept(link, false), kept(link, true)]), ["0199", "0151", "0199", "0199", "0199", "0199"], "changed more often wins, and only then the later one");
ok(better({ version: 3, at: 0 }, { version: 2, at: 99 }) && better({ version: 2, at: 9 }, { version: 2, at: 8 }), "how two changes are compared");
for (const story of STORIES.filter((one) => one.writes)) for (const { id } of OFFICES) for (const twice of [false, true]) { const told = words(story.id, id, twice); ok(told.title && told.say.endsWith(".") && told.helps.endsWith(".") && !/undefined/.test(told.say), `${story.id}, ${id}`); ok(settled(play(story.writes(twice), id, story.urgent)) <= 10815, "it settles"); for (const one of story.writes(twice)) ok(one.value === "off" ? may(one.by, "all", LEAVER) : one.value === "new" ? one.by === LEAVER : may(one.by, "own", "r.lopez") || may(one.by, "all", "r.lopez"), `${one.by} may do that`); }
same([clock(15), clock(1), clock(900), clock(10800), clock(5400)], ["15 seconds", "1 second", "15 minutes", "3 hours", "1 hour 30 minutes"], "times in words");
same(ASKERS.map(([who]) => ask(who).given), [true, true, true, false], "who is handed a copy"); ok(ASKERS.every(([who]) => ask(who).given === copiers().includes(who)), "and it is whoever has the right");
same(holds(false), secrets(), "a stolen one has every password"); ok(KEPT.every((id) => secrets().includes(id)) && holds(true).length < 4, "a read-only one has three"); ok(stolen(false).say.includes(String(secrets().length)), "the number is counted");

/* ---------- the neighbours ---------- */
for (const [trust] of TRUSTS) for (const [cloud] of CLOUD) for (const [back] of BACK) for (const taken of PLACES) {
  const how = { trust, cloud, back }, got = after(taken.id, how); same(got[taken.id].result, "taken", "what was taken is taken"); for (const one of PLACES) { ok(RESULTS[got[one.id].result] && got[one.id].say.endsWith("."), `${taken.id} and ${one.id}`); if (one.forest && taken.forest && one.id !== taken.id) same(got[one.id].result, one.forest === taken.forest ? "all" : lets(one.id, taken.id, how) ? "some" : "none", "a forest falls together, and a trust lets some in"); }
  ok(trustWords(how), trust);
}
same(["ours", "theirs", "both", "none"].map((trust) => [lets("corp", "partner", { trust }), lets("partner", "corp", { trust })]), [[true, false], [false, true], [true, true], [false, false]], "people go the other way from the trust");
same([falls("corp", "cloud").result, falls("corp", "cloud", { ...START, cloud: "apart" }).result, falls("cloud", "corp").result, falls("cloud", "corp", { ...START, back: "off" }).result], ["all", "some", "some", "none"], "the list and the cloud");

/* ---------- the way up ---------- */
const none = new Set(), all = new Set(FIXES.map((one) => one.id)), first = (...ids) => way("t.berg", new Set(ids))?.map((one) => one.to) ?? null;
same(first(), ["server-team", "sync01", GOAL], "with nothing fixed, three steps"); same(first("rights"), ["svc-backup", "sync01", GOAL], "take one away, and there is another"); same(first("rights", "managed"), ["form", "adm.wong", GOAL], "and another");
same(first("rights", "managed", "forms").length, 7, "then it is a long way round"); same(first("rights", "managed", "forms", "top").length, 8, "and longer"); same(first("forms", "top", "apart"), null, "three fixes shut it");
for (const link of LINKS) { ok(NODE[link.from] && NODE[link.to], `${link.from} to ${link.to}`); ok(!link.by || FIX[link.by], `${link.by} is a fix`); ok(link.say?.endsWith("."), link.say); }
for (const link of LINKS.filter(up)) ok(link.by, `${link.from} to ${link.to} goes up a level, so there is something to be done about it`); same(LINKS.filter((one) => !up(one) && one.by).map((one) => one.by), ["own", "laps"], "two fixes stop one computer becoming every computer, and nothing more");
for (const { id } of FIXES) ok(LINKS.some((one) => one.by === id), `${id} takes something away`);
ok(!open(all).some(up), "with everything done, nothing leads up");
// What the links say has to be so on the list.
ok(may("t.berg", "members", "server-team")?.old && inGroup("m.wong", "server-team") && inGroup("adm.wong", "domain-admins") && inGroup("p.nair", "help-desk"), "rights and groups"); ok(may("sync01", "copy", TOP), "SYNC01 may ask for a copy");
for (const link of LINKS.filter((one) => one.from === "p.nair" && NODE[one.to].kind === "user")) ok(may("p.nair", "password", link.to), `the help desk may set ${link.to}'s password`); ok(!may("p.nair", "password", "adm.wong"), "but not adm.wong's");
for (let bits = 0; bits < 2 ** FIXES.length; bits += 1) {
  const fixed = new Set(FIXES.filter((_, k) => (bits >> k) & 1).map((one) => one.id));
  for (const [start] of STARTS) {
    const path = way(start, fixed), got = spread(start, fixed), told = verdict(start, fixed); same(Boolean(path), got.has(GOAL), "a way is found if there is one"); ok(told.title.includes(NODE[start].name), told.title);
    if (path) { same([path[0].from, path.at(-1).to], [start, GOAL], "it goes from one end to the other"); for (let k = 0; k < path.length; k += 1) { ok(!path[k].by || !fixed.has(path[k].by), "over nothing that was fixed"); if (k) same(path[k].from, path[k - 1].to, "step by step"); } ok(path.some((one) => one.by), "and something could be done about it"); }
    else { ok(/^No way up/.test(told.title) && told.say, "or it says that there is none"); ok({ "t.berg": ["forms"], "p.nair": ["forms", "apart"], fs01: ["top", "apart"] }[start].every((id) => fixed.has(id)), "it takes those at least"); }
    for (const id of fixed) { const less = new Set(fixed); less.delete(id); const before = way(start, less); ok(!path || (before && before.length <= path.length), "a fix never makes it easier"); }
  }
}
same(BANDS.map(([id]) => NODES.filter((one) => one.band === id).length > 2), [true, true, true], "three levels");

/* ---------- the page ---------- */
const page = readFileSync(new URL("../../active-directory/index.html", import.meta.url), "utf8"), script = readFileSync(new URL("../../active-directory/directory-page.js", import.meta.url), "utf8");
const text = [page, script, ...["directory", "rules", "copies", "neighbours", "way"].map((name) => readFileSync(new URL(`../../active-directory/${name}.js`, import.meta.url), "utf8"))].join("\n");
ok(!/[\u2013\u2014]/.test(text), "no long dashes"); ok(!/https?:\/\/(?!paracausaltelemetry\.com|www\.w3\.org\/2000\/svg)[^"'\s]*/.test(script), "the script talks to nobody");
const observer = JSON.parse(readFileSync(new URL("../../observer/data/catalog.json", import.meta.url), "utf8")), known = JSON.stringify(observer); for (const [, id] of page.matchAll(/\/observer\/\?id=([\w-]+)/g)) ok(known.includes(`"${id}"`), `Observer has ${id}`);
for (const [, id] of page.matchAll(/href="\/active-directory\/#([\w.-]+)"/g)) { const [view, ...rest] = id.split("-"), name = rest.join("-"); ok(["list", "rules", "copies", "others", "way"].includes(view), id); if (view === "list" && name) ok(FIND[name], id); if (view === "way" && name) ok(STARTS.some(([one]) => one === name), id); if (view === "copies" && name) ok(STORY[name], id); }
for (const [, path] of page.matchAll(/href="(\/(?:signing-in|windows|certificates|threat-actors|field-guides|vms-and-containers)\/[^"#?]*)/g)) ok(readFileSync(new URL(`../..${path}index.html`, import.meta.url)), path);
console.log(`Active Directory: ${count} checks passed`);
