import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BEFORE, DAY, MARKS, NEVER, SINCE, STOLEN, along, inWords, standing, summary, until, useless } from "../../signing-in/after.js?v=si12";
import { FAKE, SITE, accepts, answer, codeAt, hashed, hex, letters, makeWorld, mayUse, newKey, stepAt, token, tokenHolds, url64 } from "../../signing-in/make.js?v=si12";
import { CLAIMS, Misread, read } from "../../signing-in/read.js?v=si12";
import { ANSWERS, ATTACKS, KINDS, outcome, score } from "../../signing-in/stops.js?v=si12";
import { PARTIES, THINGS, WAYS, ending, follow } from "../../signing-in/ways.js?v=si12";

/*
 * Signing in (/signing-in/): the rules and the words, with no page. Run
 * `node tests/signing-in/run.mjs`.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const file = (path) => readFileSync(resolve(ROOT, path), "utf8");
let done = 0; const wrong = [];
const ok = (what, fine) => { done += 1; if (!fine) wrong.push(what); };
const same = (what, got, want) => ok(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`, JSON.stringify(got) === JSON.stringify(want));
const plain = (what, text, most = 200) => { ok(`${what}: "${text}" is too long (${text.length})`, text.length <= most); ok(`${what}: "${text}" has a long dash`, !/[\u2013\u2014]/.test(text)); ok(`${what}: "${text}" has a stray word`, !/\b(undefined|null|NaN)\b|\[object/.test(text)); ok(`${what}: "${text}" does not end as a sentence`, /[.?!)]$/.test(text)); };
const refuses = (what, text, words) => { try { read(text); ok(`${what} was read`, false); } catch (error) { ok(`${what}: ${error.constructor.name} ${error.message}`, error instanceof Misread && words.test(error.message)); } };

/* ---------- real codes, keys and tokens ---------- */
const now = new Date("2026-12-30T12:00:00Z"), world = await makeWorld(now, { rounds: 1000 });
for (const [seconds, code] of [[59, "94287082"], [1111111109, "07081804"], [1234567890, "89005924"], [20000000000, "65353130"]]) same(`RFC 6238 at ${seconds}`, await codeAt(letters("12345678901234567890"), new Date(seconds * 1000), 8), code);
same("Six digits", world.code, await codeAt(world.secret, now)); same("A code lasts for half a minute", stepAt(new Date("2026-12-30T12:00:29Z")), stepAt(now)); ok("and then changes", stepAt(new Date("2026-12-30T12:00:30Z")) === stepAt(now) + 1);
// PBKDF2-HMAC-SHA256, from RFC 7914, section 11.
same("PBKDF2", hex(await hashed("passwd", letters("salt"), 1)).slice(0, 32), "55ac046e56e3089fec1691c22544b605");
for (const [name, address, fine] of [["example.com", "https://mail.example.com", true], ["example.com", "https://example.com", true], ["example.com", "https://mail.example.net", false], ["example.com", "http://mail.example.com", false], ["example.com", "https://notexample.com", false], ["mail.example.com", "https://example.com", false], ["example.com", "https://example.com.example.net", false], ["example.com", "https://mail.example.com.example.net", false]]) same(`${name} at ${address}`, mayUse(name, address), fine);
const about = { name: SITE.passkeyFor, origin: SITE.origin, challenge: world.challenge }, reply = await answer(world.passkey, about);
ok("The right site takes the answer", await accepts(reply, world.passkey, about)); same("A fake one gets none", await answer(world.passkey, { ...about, origin: FAKE.origin }), null); ok("Another number is refused", !(await accepts(reply, world.passkey, { ...about, challenge: letters("another number entirely") }))); ok("Another key is refused", !(await accepts(reply, await newKey(), about))); ok("An answer for another address is refused", !(await accepts(reply, world.passkey, { ...about, origin: "https://example.com" })));
ok("The ID token holds", await tokenHolds(world.idToken, world.signer)); ok("but not with another key", !(await tokenHolds(world.idToken, await newKey()))); { const [a, b, c] = world.idToken.split("."); ok("and not when changed", !(await tokenHolds(`${a}.${b.slice(0, -2)}${b.endsWith("AA") ? "BB" : "AA"}.${c}`, world.signer))); }

/* ---------- the seven ways ---------- */
const catalog = file("observer/data/catalog.json"); const known = (id) => new RegExp(`"id": ?"${id}"`).test(catalog);
const GETS_IN = { password: true, code: true, push: true, passkey: false, other: true, windows: false, ntlm: true };
const secrets = new Set(["private", "phoneKey", "seed"]);
for (const way of Object.keys(WAYS)) for (const middle of [false, true]) {
  const what = `${way}${middle ? ", in the middle" : ""}`, one = await follow(way, middle, world), ids = one.parties.map(([id]) => id);
  ok(`${what}: ${ids.length} columns`, ids.length >= 2 && ids.length <= 4 && new Set(ids).size === ids.length && ids.every((id) => PARTIES[id])); ok(`${what}: ${one.steps.length} steps`, one.steps.length >= 4 && one.steps.length <= 9); same(`${what}: a thief is there`, ids.includes("thief"), middle);
  same(`${what}: you get in`, one.you, !middle); same(`${what}: the thief gets in`, one.thief, middle && GETS_IN[way]); plain(`${what}, the end`, `${ending(way, middle)}.`, 70); ok(`${what}: the end says who`, /thief is in/.test(ending(way, middle)) === one.thief && /^You are in/.test(ending(way, middle)) === one.you);
  one.steps.forEach((step, i) => {
    const at = `${what}, step ${i + 1}`; ok(`${at}: from and to`, ids.includes(step.from) && ids.includes(step.to)); plain(at, step.words, 200); plain(`${at}, title`, `${step.title}.`, 48); ok(`${at}: the name on its arrow is ${step.short.length} long`, step.short.length > 1 && step.short.length <= 15);
    for (const [name, value, kind] of step.shows) { ok(`${at}: ${name}`, typeof name === "string" && typeof value === "string" && value && (kind === undefined || ["sealed", "words"].includes(kind))); ok(`${at}: ${name} has no long dash`, !/[\u2013\u2014]/.test(name + value)); for (const host of value.match(/https?:\/\/[^/\s"]+/g) ?? []) ok(`${at}: ${host} is set aside for examples`, /\.example\.(com|net|org)$/.test(host)); }
    if (step.log) { ok(`${at}: ${step.log[0]} is in Observer`, known(step.log[0])); ok(`${at}: ${step.log[1]} is that event`, step.log[0] === `evt-${step.log[1].split(",")[0]}`); } if (step.read) ok(`${at}: read`, ["cookie", "id"].includes(step.read));
    for (const [who, things] of Object.entries(step.holds)) for (const thing of things) { ok(`${at}: ${thing}`, THINGS[thing]); if (who === "thief") ok(`${at}: the thief never gets ${thing}`, !secrets.has(thing)); if (secrets.has(thing)) ok(`${at}: ${thing} has not moved`, (one.start[who] ?? []).includes(thing)); }
    // What somebody has just been given has to come from that step's own arrow, or be made there.
    for (const who of Object.keys(step.gets)) ok(`${at}: ${who} gets something from an arrow that is not theirs`, step.to === who || step.from === who);
  });
  const all = JSON.stringify(one); ok(`${what}: no private key is shown`, !all.includes('"d":') && !all.includes(hex(world.secret))); if (middle && !GETS_IN[way]) same(`${what}: the thief has nothing`, one.steps.at(-1).holds.thief, []);
  if (way === "passkey") ok(`${what}: no password in it`, !all.includes('"password"'));
}
{ const one = await follow("other", false, world); ok("Notes never has the password", one.steps.every((step) => !step.holds.notes.includes("password"))); const kerberos = await follow("windows", false, world); ok("Nor do the servers", kerberos.steps.every((step) => !step.holds.server.includes("password") && !step.holds.server.includes("tgt"))); }
for (const [id, thing] of Object.entries(THINGS)) { plain(`Thing ${id}`, thing.is, 170); if (thing.after) ok(`Thing ${id}: ${thing.after}`, STOLEN[thing.after]); }

/* ---------- what stops what ---------- */
for (const kind of Object.keys(KINDS)) { ok(`${kind} has a long name`, KINDS[kind].long); for (const attack of Object.keys(ATTACKS)) { const { result, words } = outcome(kind, attack); ok(`${kind}, ${attack}: ${result}`, ANSWERS[result]); plain(`${kind}, ${attack}`, words, 190); } }
for (const [way, kind] of [["password", "password"], ["code", "code"], ["push", "number"], ["passkey", "passkey"]]) same(`The grid and the journey agree on ${kind}`, outcome(kind, "middle").result === "in", (await follow(way, true, world)).thief);
for (const kind of Object.keys(KINDS)) { same(`A bad program and ${kind}`, outcome(kind, "device").result, "in"); same(`The help desk and ${kind}`, outcome(kind, "desk").result, "maybe"); ok(`A passkey is at least as good as ${kind}`, score("passkey") >= score(kind)); ok(`${kind} is at least as good as a password`, score(kind) >= score("password")); }
same("A passkey stops all but the last two", score("passkey"), Object.keys(ATTACKS).length - 2); same("A password stops nothing", score("password"), 0); same("Only a text message goes with the number", Object.keys(KINDS).filter((kind) => outcome(kind, "sim").result === "in"), ["password", "text"]);

/* ---------- after a theft ---------- */
const set = (...ids) => new Set(ids), left = (id, before = set(), since = set()) => until(id, before, since).hours, near = (what, got, want) => ok(`${what}: ${got}`, got === want || Math.abs(got - want) < 1e-9);
for (const [what, got, want] of [
  ["A TGT with nothing done", left("tgt"), 168], ["A TGT after a new password", left("tgt", set(), set("change")), 168], ["and after a reset", left("tgt", set(), set("reset")), 168], ["and with the account disabled", left("tgt", set(), set("disable")), 1 / 3], ["A server's ticket, whatever is done", left("st", set("guard"), set(...Object.keys(SINCE))), 10],
  ["The password after a change", left("password", set(), set("change")), 1 / 12], ["and after two resets", left("password", set(), set("reset")), 0], ["An access token", left("access"), 1.5], ["with an app that listens", left("access", set("listen")), 28], ["and revoked", left("access", set("listen"), set("revoke")), 1 / 12], ["An access token when nobody listens", left("access", set(), set("change", "reset", "revoke", "disable")), 1.5],
  ["A refresh token after a new password", left("refresh", set(), set("change")), 0], ["but not if no password was used", left("refresh", set("nopass"), set("change")), NEVER], ["A reset takes those back", left("refresh", set("nopass"), set("reset")), 0], ["but not the cookie", left("cookie", set("nopass"), set("reset")), NEVER], ["which has to be revoked", left("cookie", set("nopass"), set("revoke")), 0],
  ["krbtgt", left("krbtgt", set(), set("change", "reset", "revoke", "disable")), NEVER], ["krbtgt, reset twice", left("krbtgt", set(), set("krbtgt")), 10]
]) near(what, got, want);
for (const id of ["nt", "tgt"]) same(`Credential Guard keeps ${id}`, left(id, set("guard")), null); same("Credential Guard does not keep a server's ticket", left("st", set("guard")), 10);
const acts = Object.keys(SINCE), befores = Object.keys(BEFORE); const subsets = (all) => Array.from({ length: 2 ** all.length }, (_, n) => new Set(all.filter((_, i) => n >> i & 1)));
for (const before of subsets(befores)) for (const since of subsets(acts)) {
  const what = `[${[...before]}] [${[...since]}]`; for (const id of Object.keys(STOLEN)) { const { hours, why, by } = until(id, before, since); ok(`${what} ${id}: why`, typeof why === "string" && why.length > 20); ok(`${what} ${id}: by ${by}`, by === null || since.has(by)); for (const act of acts) { const more = until(id, before, new Set([...since, act])).hours; ok(`${what} ${id}: ${act} makes it last longer`, hours === null ? more === null : more <= hours); } }
  plain(what, summary(before, since), 100);
}
for (const [id, one] of Object.entries(STOLEN)) { for (const before of subsets(befores)) for (const act of acts) { const helps = left(id, before, set(act)) !== left(id, before), text = useless(id, act, before); if (left(id, before) !== null && !helps) ok(`${id}, ${act}: nothing says why it is no help`, text || STOLEN[id].ends[act]); if (text) plain(`${id}, ${act}`, text, 130); } ok(`${id}: has a name`, one.name.length < 34); plain(`${id}, now`, one.lasts({})[1], 130); }
same("After everything, one is left", standing(DAY, set(), set(...acts)), ["site"]); near("A bar with no end", along(NEVER), 1); ok("The marks go up", MARKS.every(([hours], i) => !i || (along(hours) > along(MARKS[i - 1][0]) && hours > MARKS[i - 1][0]))); for (const [hours, name] of MARKS) same("A mark's name", inWords(hours), { "1 day": "24 hours", "7 days": "7 days" }[name] ?? name);

/* ---------- read one ---------- */
{ const one = read(world.idToken, now); same("An ID token", [one.what, one.signed, one.parts.length], ["An ID token", "an elliptic curve key", 3]); ok("with a life", one.life.until > one.life.from); same("How they signed in", one.claims.find(({ name }) => name === "amr").plain, "With a password and a one-time code"); ok("ends in an hour", /17|13:00 UTC \(in 60 minutes\)/.test(one.claims.find(({ name }) => name === "exp").plain)); }
{ const one = read(`Authorization: Bearer ${world.accessToken}`, now); same("An access token, with the word before it", one.what, "An access token"); ok("is worth something to a thief", one.notices[0].watch && /Whoever has a copy/.test(one.notices[0].words)); ok("has run out by tomorrow", /ran out/.test(read(world.accessToken, new Date(now.getTime() + 864e5)).notices[0].words)); }
const made = (claims, head) => token(claims, world.signer, head); const hour = Math.floor(now / 1000);
{ const one = read(await made({ iss: "https://id.example.com", aud: "x", idtyp: "app", roles: ["a"], nbf: hour, exp: hour + 3600 }), now); same("An app by itself", one.what, "An access token, for an app by itself"); const bound = read(await made({ scp: "a", aud: "x", cnf: { jkt: "x" }, nbf: hour, exp: hour + 3600 }), now); ok("A token tied to a key is no use to a thief", !bound.notices[0].watch && /tied to a key/.test(bound.notices[0].words)); ok("A week is a long time", read(await made({ scp: "a", aud: "x", nbf: hour, exp: hour + 604800 }), now).notices.some(({ words }) => /7 days/.test(words))); }
{ const one = read(`${url64(letters('{"alg":"none"}'))}.${url64(letters('{"sub":"<img src=x onerror=alert(1)>"}'))}.`, now); same("Nobody signed it", one.signed, "nobody"); ok("and that is said", one.notices[0].watch && /Nobody has signed/.test(one.notices[0].words)); same("What it says is left as it is", one.claims[0].value, "<img src=x onerror=alert(1)>"); ok("It has no end and no reader", one.notices.filter(({ watch }) => watch).length === 3); }
{ const good = read("Set-Cookie: __Host-session=abc; Secure; HttpOnly; SameSite=Lax; Path=/", now), bad = read("session=1; Domain=example.com; Max-Age=31536000", now); ok("A careful cookie has nothing to watch", good.notices.every(({ watch }) => !watch)); ok("A careless one has", bad.notices.filter(({ watch }) => watch).length === 3); ok("__Host- with a domain is refused", read("__Host-a=1; Secure; Path=/; Domain=example.com", now).notices.some(({ words, watch }) => watch && /refuse/.test(words))); ok("None without Secure is refused", read("a=1; SameSite=None", now).notices.some(({ words }) => /refuse/.test(words))); same("An old one is thrown away", read("a=1; Max-Age=0; Secure; HttpOnly", now).notices.at(-1).words, "This tells the browser to throw the cookie away."); ok("A token inside a cookie is noticed", read(`a=${world.idToken}; Secure; HttpOnly`, now).notices.some(({ words }) => /is a token/.test(words))); }
refuses("Nothing", " ", /Paste a token/); refuses("A word", "hello", /not a token/); refuses("Two parts", "eyJh.eyJh", /three parts/); refuses("Not base64", "a.b.c", /first part/); refuses("Not JSON", `${url64(letters("hello"))}.${url64(letters("{}"))}.x`, /JSON/); refuses("Five parts", `${url64(letters('{"alg":"dir"}'))}.a.b.c.d`, /sealed/); refuses("A private key", "-----BEGIN PRIVATE KEY-----\nabc", /private key/i); refuses("A refresh token", "0.AXoAxxxx", /Only Microsoft|three parts/);
for (const text of ["....", "a=", "=a", ";;;", "eyJ", "Set-Cookie:", "Set-Cookie: a", "🙂.🙂.🙂", "a".repeat(50000), `${"a".repeat(9)}.`.repeat(400), '{"alg":"none"}']) { try { read(text, now); done += 1; } catch (error) { ok(`${text.slice(0, 20)}: ${error}`, error instanceof Misread); } }
{ const odd = read(`${url64(letters('{"alg":5,"typ":null}'))}.${url64(letters('{"exp":"soon","iat":1e99,"amr":"pwd","wids":7,"xms_cc":{},"nbf":-1,"aud":[]}'))}.x`, now); ok("Odd values are still read", odd.claims.length === 7 && odd.claims.every(({ value }) => typeof value === "string")); }
for (const [name, says] of Object.entries(CLAIMS)) plain(`Claim ${name}`, says, 110);

/* ---------- the page and its entries ---------- */
const page = file("signing-in/index.html"), entries = JSON.parse(file("signing-in/index.json")).entries, builder = file("scripts/build-signing-in.mjs");
for (const path of ["ways.js", "read.js", "signing-in-page.js"]) for (const [, name, v] of file(`signing-in/${path}`).matchAll(/from "\.\/([\w-]+\.js)\?v=(\w+)"/g)) same(`${path} asks for ${name}`, v, /const V = "(\w+)"/.exec(builder)[1]);
for (const [, id] of page.matchAll(/\/observer\/\?id=([\w-]+)/g)) ok(`${id} is in Observer`, known(id));
const links = [...page.matchAll(/<li><a href="(https:[^"]+)" target="_blank"/g)].map(([, href]) => href); ok(`${links.length} sources, each once`, links.length > 30 && new Set(links).size === links.length); ok("No long dashes on the page", !/[\u2013\u2014]/.test(page)); same("Red dot, one heading", (page.match(/<h1/g) ?? []).length, 1);
const good = (hash) => { const [view, ...rest] = hash.split("-"); if (!hash) return true; if (view === "follow") return WAYS[rest[0]] && (!rest[1] || rest[1] === "middle"); if (view === "stops") return !rest.length || (ATTACKS[rest[0]] && KINDS[rest[1]]); if (view === "after") return rest.every((id) => BEFORE[id] || SINCE[id]); return view === "read" && ["own", "id", "access", "app", "forged", "cookie", "weak"].includes(rest[0]); };
ok("No name is used twice", !Object.keys(BEFORE).some((id) => SINCE[id])); for (const entry of entries) { ok(`${entry.href} leads somewhere`, entry.href.startsWith("/signing-in/") && good(entry.href.split("#")[1] ?? "")); ok(`${entry.label}: ${entry.detail.length}`, entry.detail.length <= 90 && entry.terms.length); }
same("Every way has an entry, or shares one", ["password", "code", "passkey", "other", "windows", "ntlm"].filter((way) => !entries.some(({ href }) => href.includes(`follow-${way}`))), []);

if (wrong.length) { console.error(`${wrong.length} of ${done} checks failed:\n${wrong.slice(0, 40).map((one) => `  ${one}`).join("\n")}`); process.exit(1); }
console.log(`Signing in: ${done} checks passed`);
