// Tests for Certificates (/certificates/). The keys and certificates are made fresh on
// each run, and read back with Node's own reader as well as ours.
import assert from "node:assert/strict";
import { X509Certificate, createPublicKey, webcrypto } from "node:crypto";
import * as der from "../../certificates/der.js";
import * as make from "../../certificates/make.js";
import * as read from "../../certificates/read.js";
import * as checks from "../../certificates/check.js";
import * as seals from "../../certificates/sign.js";
import { PARTIES, journey, thumbprint } from "../../certificates/journey.js";

globalThis.crypto ??= webcrypto; let count = 0;
const ok = (value, words) => { count += 1; assert.ok(value, words); }, same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); };
const fails = (what, words, about) => { count += 1; assert.throws(what, (error) => error.constructor.name === "Misread" && words.test(error.message), about ?? String(words)); };
const DASH = /[\u2013\u2014]/;

/* ---------- DER ---------- */
for (const n of [0, 1, 127, 128, 255, 256, 65535, 65536, 2n ** 64n, 2n ** 255n]) { const bytes = der.int(n); const node = der.parse(bytes); same(der.number(bytes, node), BigInt(n)); ok(!(bytes[node.at] & 0x80), `${n} would be read as negative`); }
same(der.hex(der.int(128)), "02020080"); same(der.hex(der.oid("1.2.840.113549.1.1.11")), "06092a864886f70d01010b"); same(der.hex(der.oid("2.5.29.17")), "0603551d11");
for (const id of ["1.2.840.10045.4.3.2", "2.5.4.3", "2.23.140.1.2.1", "1.3.6.1.4.1.311.25.2", "0.9.2342.19200300.100.1.25", "2.16.840.1.101.3.4.2.1"]) { const bytes = der.oid(id); same(der.oidOf(bytes, der.parse(bytes)), id); }
for (const size of [0, 1, 127, 128, 255, 256, 70000]) { const bytes = der.octets(new Uint8Array(size)); const node = der.parse(bytes); same([node.end - node.at, node.end], [size, bytes.length]); }
same(der.hex(der.flags(0)), "03020780"); same(der.hex(der.flags(5, 6)), "03020106"); for (const on of [[0], [5, 6], [0, 2, 8], [7]]) { const bytes = der.flags(...on); same(der.flagsOf(bytes, der.parse(bytes)), on); }
for (const [when, tag] of [["2049-12-31T23:59:59Z", 0x17], ["2050-01-01T00:00:00Z", 0x18], ["1999-06-01T01:02:03Z", 0x17]]) { const bytes = der.time(new Date(when)); same(bytes[0], tag, when); same(der.timeOf(bytes, der.parse(bytes)), new Date(when)); }
fails(() => der.parse(Uint8Array.of(0x30)), /stops in the middle/); fails(() => der.parse(Uint8Array.of(0x30, 5, 1)), /says it is 5 bytes long, and only 1/); fails(() => der.parse(Uint8Array.of(0x30, 0x80, 0, 0)), /left open/); fails(() => der.parse(Uint8Array.of(4, 0x85, 1, 1, 1, 1, 1)), /far too big/);
let deep = der.nothing(); for (let i = 0; i < 60; i++) deep = der.seq(deep); fails(() => der.parse(deep), /too deeply/);
for (const size of [1, 2, 3, 47, 48, 49, 200]) { const bytes = make.random(size); same(der.unbase(der.pem(bytes).replace(/-----[^-]+-----/g, "")), bytes); ok(der.pem(bytes).split("\n").every((line) => line.length <= 64)); }

/* ---------- the certificates, read by Node as well ---------- */
const now = new Date("2026-12-28T12:00:00Z"); const world = await make.makeWorld(now); const mine = Object.fromEntries(Object.entries(world.certs).map(([id, bytes]) => [id, read.open(bytes)])); const theirs = Object.fromEntries(Object.entries(world.certs).map(([id, bytes]) => [id, new X509Certificate(bytes)]));
for (const [id, c] of Object.entries(mine)) {
  const x = theirs[id]; same(c.serial.toUpperCase(), x.serialNumber, id); same([c.from, c.to], [new Date(x.validFrom), new Date(x.validTo)], id); same(c.ca, x.ca, id); same(c.names.map((name) => `DNS:${name}`).join(", "), x.subjectAltName ?? "", id);
  same(c.who.map((pair) => pair.join("=")).join("\n"), x.subject, id); same(c.by.map((pair) => pair.join("=")).join("\n"), x.issuer, id); same(der.hex(c.key.spki), x.publicKey.export({ type: "spki", format: "der" }).toString("hex"), id); same(read.colons(await make.sha256(c.bytes)).toUpperCase(), x.fingerprint256, id);
  ok(parseInt(c.serial.slice(0, 2), 16) < 128 && c.serial.length === 32, `${id}: the serial is 16 bytes and not negative`);
}
const ids = Object.keys(mine); for (const a of ids) for (const b of ids) { const good = await read.signedBy(mine[a], mine[b]); same(good, theirs[a].verify(theirs[b].publicKey), `${a} signed by ${b}`); }
same(mine.draft.serial, mine.site.serial, "the draft has the number of the certificate"); ok(mine.draft.exts.find((one) => one.id === make.DRAFT).critical); ok(mine.site.exts.filter((one) => one.critical).length === 2);
same([mine.root.key.curve, mine.middle.key.curve, mine.site.key.curve, mine.site.seal.name], ["P-384", "P-384", "P-256", "ECDSA with SHA-384"]);

/* ---------- every field, and every byte ---------- */
for (const [id, c] of Object.entries({ ...mine, request: read.open(await make.request([make.SITE], world.keys.site)) })) {
  const parts = read.describe(c); const fields = parts.flatMap((part) => part.fields); ok(fields.length >= 6, id); let at = 0;
  for (const one of fields) { ok(one.from >= at && one.end > one.from && one.end <= c.bytes.length, `${id}: ${one.name} is out of place`); ok(one.from - at < (id === "request" ? 24 : 16), `${id}: ${one.from - at} bytes before ${one.name} belong to nothing`); at = one.end; ok(one.value && one.about.endsWith("."), `${id}: ${one.name} says nothing`); ok(!DASH.test(one.name + one.value + one.about)); ok(!/undefined|NaN|\[object/.test(one.value + one.about), `${id}: ${one.name}: ${one.value}`); ok(!one.name.startsWith("Extension 1"), `${id}: ${one.name} has no words`); }
  same(at, c.bytes.length, `${id}: the last field ends at the end`);
}
const field = (c, id) => read.describe(c).flatMap((part) => part.fields).find((one) => one.id === id)?.value;
same(field(mine.site, "2.5.29.17"), "www.example.com and example.com"); same(field(mine.site, "2.5.29.19"), "No"); same(field(mine.middle, "2.5.29.19"), "Yes, but only sites, not another CA"); same(field(mine.site, "2.5.29.35"), field(mine.middle, "2.5.29.14")); same(field(mine.middle, "2.5.29.35"), field(mine.root, "2.5.29.14"));
same(field(mine.site, "1.3.6.1.5.5.7.1.1"), "its certificate: http://ca.example.net/1.cer"); same(field(mine.site, "2.5.29.31"), "http://crl.example.net/1.crl"); same(read.promisesOf(der.body(world.certs.site, mine.site.exts.at(-1).value).slice(3))?.length ?? 2, 2);

/* ---------- a request ---------- */
const asked = read.open(await make.request([make.SITE, "example.com"], world.keys.site)); same([asked.kind, asked.name, asked.names, asked.key.curve], ["request", make.SITE, [make.SITE, "example.com"], "P-256"]); ok(await read.verify(asked.says, asked, asked.key)); ok(!(await read.verify(asked.says, asked, mine.other.key)));

/* ---------- names: RFC 9525 ---------- */
for (const [pattern, name, fits] of [["www.example.com", "www.example.com", true], ["WWW.example.com", "www.EXAMPLE.com.", true], ["*.example.com", "www.example.com", true], ["*.example.com", "example.com", false], ["*.example.com", "a.b.example.com", false], ["*.com", "example.com", false], ["www.example.com", "example.com", false], ["*.example.com", ".example.com", false], ["w*.example.com", "www.example.com", false], ["example.com", "notexample.com", false]]) same(read.covers(pattern, name), fits, `${pattern} and ${name}`);
same([["2019-01-01", null], ["2026-03-14", 398], ["2026-03-15", 200], ["2027-03-15", 100], ["2030-01-01", 47]].map(([date]) => read.limitOn(new Date(date))), [null, 398, 200, 100, 47]);

/* ---------- the cases ---------- */
const WANT = {
  well: [[], null, 3], wild: [[], null, 3], late: [["dates"], "NET::ERR_CERT_DATE_INVALID", 3], name: [["name"], "NET::ERR_CERT_COMMON_NAME_INVALID", 3], letter: [["signed"], "NET::ERR_CERT_AUTHORITY_INVALID", 3], selfmade: [["ends"], "NET::ERR_CERT_AUTHORITY_INVALID", 1], unknown: [["ends"], "NET::ERR_CERT_AUTHORITY_INVALID", 2], gap: [["signed", "ends"], "NET::ERR_CERT_AUTHORITY_INVALID", 1],
  byOther: [["may", "logged"], "NET::ERR_CERT_INVALID", 4], copied: [["key"], "ERR_SSL_PROTOCOL_ERROR", 3], withdrawn: [["withdrawn"], "NET::ERR_CERT_REVOKED", 3], unlogged: [["logged"], "NET::ERR_CERTIFICATE_TRANSPARENCY_REQUIRED", 3], company: [[], null, 2]
};
same(Object.keys(WANT), Object.keys(checks.CASES)); const run = async (id, more = {}) => { const set = await checks.scene(world, id, { days: checks.CASES[id].days ?? 0, ...more }); return checks.check(set); };
for (const [id, [failed, code, long]] of Object.entries(WANT)) {
  const result = await run(id); same(result.failed, failed, id); same(checks.codeOf(result), code, id); same(result.chain.length, long, id); same(result.steps.map((one) => one.id), Object.keys(checks.STEPS), id); const said = checks.verdict(result, id, make.SITE);
  same(said.opens, !failed.length, id); if (failed.length) same(said.words, checks.CASES[id].words, `${id} has its own words`);
  for (const step of result.steps) { ok(/^[A-Z0-9*w].*\.$/.test(step.words), `${id}: ${step.words}`); ok(!DASH.test(step.words) && !/undefined|NaN|Invalid/.test(step.words), step.words); ok(step.about.every((n) => n >= 0 && n < result.chain.length), `${id}: ${step.id} points at nothing`); }
}
// The clock, and the address, work with any case.
same((await run("well", { days: 61 })).failed, ["dates"]); same((await run("well", { days: -31 })).failed, ["dates"]); ok(/clock/.test(checks.verdict(await run("well", { days: -31 }), "well", make.SITE).words)); same((await run("late", { days: 0 })).failed, []); same((await run("well", { address: "example.com" })).failed, []); same((await run("well", { address: "mail.example.com" })).failed, ["name"]); same((await run("wild", { address: "mail.example.com" })).failed, []); same((await run("wild", { address: "example.com" })).failed, ["name"]); same((await run("wild", { address: "a.b.example.com" })).failed, ["name"]); same((await run("name", { address: make.OTHER })).failed, []);
same(checks.codeOf(await run("withdrawn", { days: 75 })), "NET::ERR_CERT_REVOKED"); same(checks.codeOf(await run("selfmade", { address: "other.example.com" })), "NET::ERR_CERT_AUTHORITY_INVALID"); same(checks.codeOf(await run("late", { address: "other.example.com", days: 75 })), "NET::ERR_CERT_COMMON_NAME_INVALID");
// One byte changed anywhere in what was signed breaks it.
for (let i = 0; i < 24; i++) { const at = mine.site.top.kids[0].from + 9 + Math.floor((mine.site.says.length - 9) * i / 24); const says = mine.site.says.slice(); says[at - mine.site.top.kids[0].from] ^= 1; ok(!(await read.verify(says, mine.site, mine.middle.key)), `byte ${at}`); }
// The promises are signed by the logs, over the certificate without them.
same(await checks.logged(mine.site, mine.middle, world.logs), 2); same(await checks.logged(mine.site, mine.root, world.logs), 0); same(await checks.logged(mine.site, mine.middle, world.logs.slice(1)), 1); same(await checks.logged(mine.bare, mine.middle, world.logs), 0);
ok(!DASH.test(JSON.stringify(checks.CASES) + JSON.stringify(checks.STEPS)));

/* ---------- signing: the signature opens to the hash ---------- */
const [key, wrong] = await Promise.all([seals.newSeal(), seals.newSeal()]);
for (const text of ["", "Pay Sam £100", "a".repeat(3000)]) { const signature = await seals.stamp(text, key), opened = seals.unseal(signature, key); same(signature.length, 256); ok(opened.fits); same(opened.hash, await seals.hashOf(text)); ok(await seals.holds(text, signature, key)); ok(!(await seals.holds(`${text}.`, signature, key))); const off = seals.unseal(signature, wrong); ok(!off.fits); ok(!(await seals.holds(text, signature, wrong))); }
same(der.hex(await seals.hashOf("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "the example in FIPS 180-4"); same(seals.bitsOf(Uint8Array.of(0x81)), [1, 0, 0, 0, 0, 0, 0, 1]); same(seals.apart(Uint8Array.of(3), Uint8Array.of(1)).indexOf(true), 6);
for (const text of ["Pay Sam 100", "a", "z", "", "!!", "Z9z"]) ok(seals.nudge(text) !== text, text); same([...seals.nudge("Pay Sam 100")].filter((c, i) => c !== "Pay Sam 100"[i]).length, 1);

/* ---------- getting one ---------- */
const steps = await journey(world); same(steps.length, 12); for (const step of steps) { ok(PARTIES[step.from] && PARTIES[step.to], step.title); ok(step.words.endsWith("."), step.title); ok(!DASH.test(JSON.stringify([step.title, step.words, step.shows]))); ok(!/undefined|NaN/.test(JSON.stringify(step.shows)), step.title); ok(step.short.length <= 17, step.short); if (step.read) ok(read.open(step.read.bytes).key.curve === "P-256", step.title); }
ok(/longer than 200 days, and that falls to 100 on 15 March 2027, then 47 on 15 March 2029/.test(steps.at(-1).words)); ok(/longer than 47 days, so/.test((await journey({ ...world, now: new Date("2030-01-01") })).at(-1).words)); ok(steps[3].shows[1][1].startsWith(steps[2].shows[0][1].replace("…", "")), "the answer starts with the token");
// The example key and its thumbprint are RFC 7638's own way of doing it, for an elliptic curve key.
{ const pair = await make.newKey(); const jwk = createPublicKey({ key: Buffer.from(pair.spki), format: "der", type: "spki" }).export({ format: "jwk" }); same(await thumbprint(pair), Buffer.from(await make.sha256(new TextEncoder().encode(`{"crv":"P-256","kty":"EC","x":"${jwk.x}","y":"${jwk.y}"}`))).toString("base64url")); }

/* ---------- what people paste ---------- */
const text = der.pem(world.certs.site); same(read.unpaste(text), [world.certs.site]); same(read.unpaste(`  subject=x\r\n${text.replace(/\n/g, "\r\n")}\n${der.pem(world.certs.middle)}`), [world.certs.site, world.certs.middle]); same(read.unpaste(Buffer.from(world.certs.site).toString("base64")), [world.certs.site]); same(read.unpaste(der.hex(world.certs.site)), [world.certs.site]); same(read.unpaste(read.colons(world.certs.site)), [world.certs.site]);
fails(() => read.unpaste(""), /Paste a certificate/); fails(() => read.unpaste("hello"), /does not look like/); fails(() => read.unpaste("-----BEGIN PRIVATE KEY-----\nMII=\n-----END PRIVATE KEY-----"), /private key/); fails(() => read.unpaste("-----BEGIN RSA PRIVATE KEY-----\nMII"), /private key/); fails(() => read.unpaste(text.slice(0, 200)), /The end is missing/); fails(() => read.unpaste(text.replace(/PUBLIC|CERTIFICATE/g, "PKCS7")), /bundle/); fails(() => read.unpaste(text.replace("MII", "M!I")), /base64/); fails(() => read.unpaste(text.replace(/CERTIFICATE/g, "PUBLIC KEY")), /marked "PUBLIC KEY"/);
// However it is damaged, it is read, or it says what is wrong. It never falls over.
for (const bytes of Object.values(world.certs)) {
  for (let i = 0; i < 400; i++) { const broken = bytes.slice(); broken[Math.floor(i / 400 * bytes.length)] ^= 1 << i % 8; try { const c = read.open(broken); read.describe(c); read.notices(c, now); count += 1; } catch (error) { ok(error.constructor.name === "Misread", `byte ${i}: ${error.stack}`); } }
  for (let size = 0; size < bytes.length; size += 7) fails(() => read.open(bytes.slice(0, size)), /./); fails(() => read.open(der.join(bytes, 0)), /1 byte left over|left over/);
}
/* ---------- things worth noticing ---------- */
const notes = (c, when = now) => read.notices(c, when).map((one) => one.text).join(" "); same(notes(mine.site), ""); ok(/Only 10 days left/.test(notes(mine.site, new Date(+now + 50 * make.DAY)))); ok(/Out of date since/.test(notes(mine.site, new Date(+now + 70 * make.DAY)))); ok(/Not good until/.test(notes(mine.site, new Date(+now - 40 * make.DAY)))); ok(/runs for 365 days\. A public CA could give at most 200/.test(notes(mine.selfmade))); ok(/draft/.test(notes(mine.draft)) && !/no promise/.test(notes(mine.draft))); ok(/no promise/.test(notes(mine.bare))); ok(/star/.test(notes(mine.wild))); ok(/vouches for itself/.test(notes(mine.root)));
console.log(`Certificates tests passed: ${count} checks.`);
