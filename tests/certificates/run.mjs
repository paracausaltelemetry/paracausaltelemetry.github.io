// Tests for Certificates (/certificates/). The figure's numbers are counted a second way, straight from
// the file, and the text is held to them. Then the reader: on certificates made fresh on each run by
// make.mjs, on the real one that the page opens with, and on thousands of broken ones, with Node's own
// reader to compare with. Run `node tests/certificates/run.mjs`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { X509Certificate, webcrypto } from "node:crypto";
import * as der from "../../certificates/der.js";
import * as read from "../../certificates/read.js";
import * as off from "../../certificates/cancelled.js";
import * as make from "./make.mjs";

globalThis.crypto ??= webcrypto; let count = 0;
const ok = (value, words) => { count += 1; assert.ok(value, words); }, same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); };
const fails = (what, words, about) => { count += 1; assert.throws(what, (error) => error.constructor.name === "Misread" && words.test(error.message), about ?? String(words)); };
const DASH = /[\u2013\u2014]/;

/* ---------- the 106 cancelled certificates ---------- */
const from = (name) => readFileSync(new URL(`../../certificates/${name}`, import.meta.url), "utf8"); const raw = JSON.parse(from("measured.json")), file = off.unpack(raw), now1 = Date.parse(raw.measured);
same(file.programs.map(([id]) => id), ["chrome", "edge", "firefox", "curl", "python", "node"]); same(new Set(raw.pages.map((page) => page.url)).size, raw.pages.length, "no page is there twice"); same(raw.pages.map((page) => page.to), raw.pages.map((page) => page.to).toSorted(), "soonest to run out first");
for (const page of raw.pages) {
  ok(/^https:\/\/[^/]+\/?\S*$/.test(page.url) && page.by && !/[<{]|function/.test(page.by), page.url); ok(/^[orx]{6}$/.test(page.did), `${page.url}: ${page.did}`); ok(page.why in off.WHY && ["", "good", "revoked"].includes(page.note), page.url);
  ok(Date.parse(page.from) <= Date.parse(page.off) && Date.parse(page.off) < now1 && Date.parse(page.from) < Date.parse(page.to), `${page.url}: its dates are out of order`); ok((Date.parse(page.to) - Date.parse(page.from)) / 864e5 <= 398.01, `${page.url} runs for too long`); ok(!DASH.test(page.by + page.url));
}
// The same sums, done the long way round: a minute at a time would be slow, so a day at a time.
file.programs.forEach(([id], at) => {
  const mark = (one) => raw.pages.filter((page) => page.did[at] === one), all = off.count(file, id); same([all.open.length, all.refused.length, all.other.length], [mark("o").length, mark("r").length, mark("x").length], id); same(all.judged, mark("o").length + mark("r").length);
  for (const [limit] of off.LIMITS) {
    const got = off.count(file, id, limit); let days = 0, running = 0; for (const page of mark("o")) { let left = 0; while (now1 + (left + 1) * 864e5 <= Date.parse(page.to) && now1 + (left + 1) * 864e5 <= Date.parse(page.from) + limit * 864e5) left += 1; const more = Math.min(Date.parse(page.to), Date.parse(page.from) + limit * 864e5) - now1 - left * 864e5; if (left || more > 0) { running += 1; days += left + more / 864e5; } }
    same([got.running, got.over, got.days], [running, mark("o").length - running, Math.round(days)], `${id} at ${limit}`);
  }
  const days = off.LIMITS.map(([limit]) => off.count(file, id, limit).days); same(days, days.toSorted((a, b) => b - a), "a shorter limit never leaves more days");
});
// Every line is in the drawing, and the two parts of it meet at the day it was measured.
for (const page of file.pages) for (const [limit] of off.LIMITS) { const { from: a, past, ahead, now } = off.line(file, page, limit), end = off.endOf(page, limit); ok(a >= 0 && past >= 0 && ahead >= 0 && a + past <= now + 1e-6 && now + ahead <= 1000, page.url); same(ahead > 0.05, off.x(end) - now > 0.05, page.url); ok(ahead === 0 || Math.abs(a + past - now) < 0.11, `${page.url}: a gap at the line`); }
same([off.x(off.START), off.x(off.END), off.x(0)], [0, 1000, 0]); same(off.LIMITS.slice(1, 4).map(([days]) => days), read.LIMITS.slice(1).map(([, days]) => days), "the limits are the rules'"); ok(!DASH.test(JSON.stringify([off.LIMITS, off.WHY])));
same(raw.lists.reasons.reduce((sum, [, all]) => sum + all, 0), raw.lists.cancelled); ok(raw.lists.reasons.every(([why, all, have]) => why in off.WHY && have <= all)); same(raw.expired, { asked: 110, opened: 0 });
ok(raw.sites.every(([name, a, b]) => /^[a-z0-9.-]+$/.test(name) && Date.parse(a) < now1 && Date.parse(b) > now1 && (Date.parse(b) - Date.parse(a)) / 864e5 <= 398.01) && new Set(raw.sites.map(([name]) => name)).size === raw.sites.length);

/* ---------- the page says what was counted ---------- */
const page = from("index.html"), says = page.replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); ok(!/undefined|NaN|\[object/.test(says)); ok(!DASH.test(says));
for (const said of ["We opened 106 that had been, and Chrome let us in to 76.", "76 of the 83", "6,417 days left to run", "Out of 96 cancelled certificates it let in one.", "every one of the 52 it judged that had been issued before 10 December, and 27 of the 50 issued since. The other 23 it let in", "names 376,177 certificates", "336,739 certificates, and Chrome's has 12,641 of those", "12,489 of 16,272", "0 of 50,517", "We tried all 110 of those", "The middle one had 76 days left"]) ok(says.includes(said), `the page does not say "${said}"`);
same((page.match(/<g class="is-[orx]">/g) ?? []).length, 106); same(["o", "r", "x"].map((mark) => page.split(`<g class="is-${mark}">`).length - 1), [76, 7, 23], "drawn without JavaScript as Chrome left them"); same((page.match(/ r="5.4"><title>/g) ?? []).length, 113); ok(!/<(img|iframe|script|link)[^>]+(src|href)="https?:(?!\/\/paracausaltelemetry\.com)/.test(page), "nothing is loaded from anywhere else");
const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)); for (const { href, label } of JSON.parse(from("index.json")).entries) ok(!href.split("#")[1] || href.endsWith("#read-own") || ids.has(href.split("#")[1]), `${label} goes nowhere`);

/* ---------- DER ---------- */
for (const n of [0, 1, 127, 128, 255, 256, 65535, 65536, 2n ** 64n, 2n ** 255n]) { const bytes = make.int(n); const node = der.parse(bytes); same(der.number(bytes, node), BigInt(n)); ok(!(bytes[node.at] & 0x80), `${n} would be read as negative`); }
same(der.hex(make.int(128)), "02020080"); same(der.hex(make.oid("1.2.840.113549.1.1.11")), "06092a864886f70d01010b"); same(der.hex(make.oid("2.5.29.17")), "0603551d11");
for (const id of ["1.2.840.10045.4.3.2", "2.5.4.3", "2.23.140.1.2.1", "1.3.6.1.4.1.311.25.2", "0.9.2342.19200300.100.1.25", "2.16.840.1.101.3.4.2.1"]) { const bytes = make.oid(id); same(der.oidOf(bytes, der.parse(bytes)), id); }
for (const size of [0, 1, 127, 128, 255, 256, 70000]) { const bytes = make.octets(new Uint8Array(size)); const node = der.parse(bytes); same([node.end - node.at, node.end], [size, bytes.length]); }
same(der.hex(make.flags(0)), "03020780"); same(der.hex(make.flags(5, 6)), "03020106"); for (const on of [[0], [5, 6], [0, 2, 8], [7]]) { const bytes = make.flags(...on); same(der.flagsOf(bytes, der.parse(bytes)), on); }
for (const [when, tag] of [["2049-12-31T23:59:59Z", 0x17], ["2050-01-01T00:00:00Z", 0x18], ["1999-06-01T01:02:03Z", 0x17]]) { const bytes = make.time(new Date(when)); same(bytes[0], tag, when); same(der.timeOf(bytes, der.parse(bytes)), new Date(when)); }
fails(() => der.parse(Uint8Array.of(0x30)), /stops in the middle/); fails(() => der.parse(Uint8Array.of(0x30, 5, 1)), /says it is 5 bytes long, and only 1/); fails(() => der.parse(Uint8Array.of(0x30, 0x80, 0, 0)), /left open/); fails(() => der.parse(Uint8Array.of(4, 0x85, 1, 1, 1, 1, 1)), /far too big/);
let deep = make.nothing(); for (let i = 0; i < 60; i++) deep = make.seq(deep); fails(() => der.parse(deep), /too deeply/);
for (const size of [1, 2, 3, 47, 48, 49, 200]) { const bytes = make.random(size); same(der.unbase(make.pem(bytes).replace(/-----[^-]+-----/g, "")), bytes); ok(make.pem(bytes).split("\n").every((line) => line.length <= 64)); }

/* ---------- the certificates, read by Node as well ---------- */
const now = new Date("2026-12-28T12:00:00Z"); const world = await make.makeWorld(now); const mine = Object.fromEntries(Object.entries(world.certs).map(([id, bytes]) => [id, read.open(bytes)])); const theirs = Object.fromEntries(Object.entries(world.certs).map(([id, bytes]) => [id, new X509Certificate(bytes)]));
for (const [id, c] of Object.entries(mine)) {
  const x = theirs[id]; same(c.serial.toUpperCase(), x.serialNumber, id); same([c.from, c.to], [new Date(x.validFrom), new Date(x.validTo)], id); same(c.ca, x.ca, id); same(c.names.map((name) => `DNS:${name}`).join(", "), x.subjectAltName ?? "", id);
  same(c.who.map((pair) => pair.join("=")).join("\n"), x.subject, id); same(c.by.map((pair) => pair.join("=")).join("\n"), x.issuer, id); same(der.hex(c.key.spki), x.publicKey.export({ type: "spki", format: "der" }).toString("hex"), id); same(read.colons(await make.sha256(c.bytes)).toUpperCase(), x.fingerprint256, id);
  ok(parseInt(c.serial.slice(0, 2), 16) < 128 && c.serial.length === 32, `${id}: the serial is 16 bytes and not negative`);
}
const kinds = Object.keys(mine); for (const a of kinds) for (const b of kinds) { const good = await read.signedBy(mine[a], mine[b]); same(good, theirs[a].verify(theirs[b].publicKey), `${a} signed by ${b}`); }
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

same([["2019-01-01", null], ["2026-03-14", 398], ["2026-03-15", 200], ["2027-03-15", 100], ["2030-01-01", 47]].map(([date]) => read.limitOn(new Date(date))), [null, 398, 200, 100, 47]);

/* ---------- what people paste ---------- */
const text = make.pem(world.certs.site); same(read.unpaste(text), [world.certs.site]); same(read.unpaste(`  subject=x\r\n${text.replace(/\n/g, "\r\n")}\n${make.pem(world.certs.middle)}`), [world.certs.site, world.certs.middle]); same(read.unpaste(Buffer.from(world.certs.site).toString("base64")), [world.certs.site]); same(read.unpaste(der.hex(world.certs.site)), [world.certs.site]); same(read.unpaste(read.colons(world.certs.site)), [world.certs.site]);
fails(() => read.unpaste(""), /Paste a certificate/); fails(() => read.unpaste("hello"), /does not look like/); fails(() => read.unpaste("-----BEGIN PRIVATE KEY-----\nMII=\n-----END PRIVATE KEY-----"), /private key/); fails(() => read.unpaste("-----BEGIN RSA PRIVATE KEY-----\nMII"), /private key/); fails(() => read.unpaste(text.slice(0, 200)), /The end is missing/); fails(() => read.unpaste(text.replace(/PUBLIC|CERTIFICATE/g, "PKCS7")), /bundle/); fails(() => read.unpaste(text.replace("MII", "M!I")), /base64/); fails(() => read.unpaste(text.replace(/CERTIFICATE/g, "PUBLIC KEY")), /marked "PUBLIC KEY"/);
// However it is damaged, it is read, or it says what is wrong. It never falls over.
for (const bytes of Object.values(world.certs)) {
  for (let i = 0; i < 400; i++) { const broken = bytes.slice(); broken[Math.floor(i / 400 * bytes.length)] ^= 1 << i % 8; try { const c = read.open(broken); read.describe(c); read.notices(c, now); count += 1; } catch (error) { ok(error.constructor.name === "Misread", `byte ${i}: ${error.stack}`); } }
  for (let size = 0; size < bytes.length; size += 7) fails(() => read.open(bytes.slice(0, size)), /./); fails(() => read.open(make.join(bytes, 0)), /1 byte left over|left over/);
}
/* ---------- things worth noticing ---------- */
const notes = (c, when = now) => read.notices(c, when).map((one) => one.text).join(" "); same(notes(mine.site), ""); ok(/Only 10 days left/.test(notes(mine.site, new Date(+now + 50 * make.DAY)))); ok(/Out of date since/.test(notes(mine.site, new Date(+now + 70 * make.DAY)))); ok(/Not good until/.test(notes(mine.site, new Date(+now - 40 * make.DAY)))); ok(/runs for 365 days\. A public CA could give at most 200/.test(notes(mine.selfmade))); ok(/draft/.test(notes(mine.draft)) && !/no promise/.test(notes(mine.draft))); ok(/no promise/.test(notes(mine.bare))); ok(/star/.test(notes(mine.wild))); ok(/vouches for itself/.test(notes(mine.root)));
// What would become of it if it were cancelled, by what it says about where to look.
ok(/for another 60 days\. One that does look has to fetch the list at http:\/\/crl\.example\.net\/1\.crl\. There is nobody to ask\.$/.test(read.fate(mine.site, now))); ok(/for another 363 days/.test(read.fate(mine.selfmade, now))); ok(/for another 1 day\. /.test(read.fate(mine.site, new Date(+now + 58.5 * make.DAY)))); for (const c of Object.values(mine)) ok(!DASH.test(read.fate(c, now)) && /\.$/.test(read.fate(c, now)));

/* ---------- the real one that the page opens with ---------- */
{ const [bytes, ...more] = read.unpaste(from("slipped.pem")), c = read.open(bytes), x = new X509Certificate(bytes), that = raw.pages.find((one) => one.url === raw.slip.url); same(more.length, 0); same([c.from, c.to, c.serial.toUpperCase(), c.names.join()], [new Date(x.validFrom), new Date(x.validTo), x.serialNumber, x.subjectAltName.replaceAll("DNS:", "").replaceAll(", ", ",")]);
  same(new URL(raw.slip.url).host, c.names[0]); same(c.from.getTime(), Date.parse(that.from)); same([that.did[3], that.note, that.off.slice(0, 10)], ["o", "good", "2026-12-31"]); const fields = read.describe(c).flatMap((part) => part.fields); ok(fields.length > 15 && fields.every((one) => one.value && !/undefined|NaN|\[object/.test(one.value + one.about)));
  same(read.fate(c, new Date(raw.measured)), "If its key were copied today and it were cancelled within the hour, a program that does not look would still accept it for another 28 days. One that does look can ask at http://ocsp.digicert.com, or fetch the list at http://crl3.digicert.com/DigiCertG5TLSECCSHA3842021CA1-1.crl and http://crl4.digicert.com/DigiCertG5TLSECCSHA3842021CA1-1.crl."); same(read.fate(c, new Date("2028-01-01")), "It ran out on 29 January 2027, so anything that checks certificates refuses it now, whether or not anybody cancelled it."); }
console.log(`Certificates tests passed: ${count} checks.`);
