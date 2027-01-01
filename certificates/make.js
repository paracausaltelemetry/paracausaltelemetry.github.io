// Certificates (/certificates/): makes real keys and real certificates, in the
// browser, each time the page opens. So no private key is kept anywhere, a check can
// really pass or fail, and the dates are always about today. No page and no network.
import { bits, flags, int, join, marked, nothing, octets, oid, plain, seq, set, time, utf8, yes } from "./der.js?v=ct10";

const subtle = () => { if (!globalThis.crypto?.subtle) throw new Error("no crypto"); return globalThis.crypto.subtle; };
export const DAY = 864e5; // A site signs with P-256 and SHA-256. A CA uses the next size up, as its keys have to last for years.
const KINDS = { "P-256": ["SHA-256", "1.2.840.10045.4.3.2"], "P-384": ["SHA-384", "1.2.840.10045.4.3.3"] };
export const sha256 = async (bytes) => new Uint8Array(await subtle().digest("SHA-256", bytes));
export const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const newKey = async (curve = "P-256") => { const pair = await subtle().generateKey({ name: "ECDSA", namedCurve: curve }, true, ["sign", "verify"]); const spki = new Uint8Array(await subtle().exportKey("spki", pair.publicKey)); return { curve, secret: pair.privateKey, open: pair.publicKey, spki, print: await sha256(spki) }; };

// WebCrypto gives a signature as two numbers side by side. A certificate holds them as a list of two.
export const toList = (raw) => seq(int(raw.slice(0, raw.length / 2)), int(raw.slice(raw.length / 2)));
export const sign = async (bytes, key) => toList(new Uint8Array(await subtle().sign({ name: "ECDSA", hash: KINDS[key.curve][0] }, key.secret, bytes)));

const how = (key) => seq(oid(KINDS[key.curve][1])), NAME = { country: "2.5.4.6", organisation: "2.5.4.10", common: "2.5.4.3" };
export const nameOf = ({ common, organisation }) => seq(organisation ? set(seq(oid(NAME.organisation), utf8(organisation))) : [], common ? set(seq(oid(NAME.common), utf8(common))) : []);
const extension = (id, value, critical = false) => seq(oid(id), critical ? yes() : [], octets(value));
export const dnsNames = (names) => seq(...names.map((name) => plain(2, new TextEncoder().encode(name))));
const keyId = async (key) => (await sha256(key.spki.slice(key.curve === "P-256" ? -65 : -97))).slice(0, 20); const link = (url) => plain(6, new TextEncoder().encode(url));
export const SCT_LIST = "1.3.6.1.4.1.11129.2.4.2", DRAFT = "1.3.6.1.4.1.11129.2.4.3";

// Everything a CA signs. What it may be used for is the difference between a site's and a CA's.
const inside = async ({ who, names = [], by, key, byKey, from, to, serial, ca = null, signer = byKey, extra = [] }) => seq(
  marked(0, int(2)), int(serial), how(signer), nameOf(by), seq(time(from), time(to)), nameOf(who), key.spki,
  marked(3, seq(
    extension("2.5.29.15", ca ? flags(5, 6) : flags(0), true),
    ca ? [] : extension("2.5.29.37", seq(oid("1.3.6.1.5.5.7.3.1"))),
    extension("2.5.29.19", ca ? seq(yes(), ca.path === undefined ? [] : int(ca.path)) : seq(), true),
    extension("2.5.29.14", octets(await keyId(key))),
    extension("2.5.29.35", seq(plain(0, await keyId(byKey)))),
    names.length ? extension("2.5.29.17", dnsNames(names)) : [],
    ca ? [] : extension("2.5.29.32", seq(seq(oid("2.23.140.1.2.1")))),
    ca && key === byKey ? [] : extension("2.5.29.31", seq(seq(marked(0, marked(0, link("http://crl.example.net/1.crl")))))),
    ca && key === byKey ? [] : extension("1.3.6.1.5.5.7.1.1", seq(seq(oid("1.3.6.1.5.5.7.48.2"), link("http://ca.example.net/1.cer")))),
    ...extra
  ))
);
export const seal = async (tbs, key) => seq(tbs, how(key), bits(await sign(tbs, key)));

// A log's promise to publish it: signed over the certificate as it was before the promises went in (RFC 6962, 3.2).
const big = (n, size) => Uint8Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (size - 1 - i)) % 256);
export const promised = (tbs, issuerPrint, when) => join(0, 0, big(when, 8), 0, 1, issuerPrint, big(tbs.length, 3), tbs, 0, 0);
const promise = async (tbs, byKey, log, when) => { const signature = await sign(promised(tbs, byKey.print, when), log); return join(0, log.print, big(when, 8), 0, 0, 4, 3, big(signature.length, 2), signature); };
const listOf = (promises) => { const all = join(...promises.map((one) => [big(one.length, 2), one])); return octets(big(all.length, 2), all); };

export const certificate = async (says) => {
  const { logs = [], signer = says.byKey } = says; const serial = says.serial ?? (() => { const out = random(16); out[0] = out[0] & 0x7f | 0x40; return out; })(); const base = { ...says, serial };
  const first = await inside(base); if (says.draft) return seal(await inside({ ...base, extra: [extension(DRAFT, nothing(), true)] }), signer); if (!logs.length) return seal(first, signer);
  const promises = []; for (const log of logs) promises.push(await promise(first, says.byKey, log, says.from.getTime() + 36e5)); return seal(await inside({ ...base, extra: [extension(SCT_LIST, listOf(promises))] }), signer);
};

// A request: the same name and key, signed with the key itself to show whoever asks has it (RFC 2986).
export const request = async (names, key) => { const says = seq(int(0), nameOf({ common: names[0] }), key.spki, marked(0, seq(oid("1.2.840.113549.1.9.14"), set(seq(extension("2.5.29.17", dnsNames(names))))))); return seal(says, key); };

/* ---------- a small world to check ---------- */
export const SITE = "www.example.com", OTHER = "www.example.net";
export const CAS = { root: { organisation: "Example Trust", common: "Example Root" }, middle: { organisation: "Example Trust", common: "Example Issuing CA" }, unknown: { common: "Homemade CA" }, company: { organisation: "Your company", common: "Company Root" } };
const spell = (text) => new TextEncoder().encode(text);
// The same bytes with one name written over another of the same length: what a forger can do without a key.
export const forge = (bytes, was, now) => { const out = bytes.slice(), a = spell(was), b = spell(now); if (a.length !== b.length) throw new Error("not the same length"); for (let i = 0; i + a.length <= out.length; i++) if (a.every((c, n) => out[i + n] === c)) out.set(b, i); return out; };

export const makeWorld = async (now = new Date()) => {
  const at = (days) => new Date(Math.floor((now.getTime() + days * DAY) / 1000) * 1000);
  const [root, middle, site, other, thief, unknown, company, ...logs] = await Promise.all(["P-384", "P-384", "P-256", "P-256", "P-256", "P-384", "P-384", "P-256", "P-256"].map(newKey));
  const top = { who: CAS.root, by: CAS.root, key: root, byKey: root, from: at(-3300), to: at(5800), ca: {} };
  const own = { who: { common: SITE }, names: [SITE, "example.com"], by: CAS.middle, key: site, byKey: middle, from: at(-30), to: at(60), logs };
  const serial = random(16); serial[0] = serial[0] & 0x7f | 0x40; own.serial = serial;
  const lone = (name, key) => ({ who: CAS[name], by: CAS[name], key, byKey: key, from: at(-400), to: at(3250), ca: {} });
  const names = ["root", "middle", "site", "wild", "other", "bare", "selfmade", "unknownRoot", "unknownSite", "companyRoot", "companySite", "byOther", "draft"];
  const made = await Promise.all([
    certificate(top), certificate({ who: CAS.middle, by: CAS.root, key: middle, byKey: root, from: at(-500), to: at(1325), ca: { path: 0 } }), certificate(own), certificate({ ...own, serial: undefined, who: { common: "*.example.com" }, names: ["*.example.com"] }),
    certificate({ ...own, serial: undefined, who: { common: OTHER }, names: [OTHER], key: other }), certificate({ ...own, logs: [] }), certificate({ who: { common: SITE }, names: [SITE], by: { common: SITE }, key: thief, byKey: thief, from: at(-2), to: at(363) }),
    certificate(lone("unknown", unknown)), certificate({ ...own, by: CAS.unknown, key: thief, byKey: unknown, logs: [] }), certificate(lone("company", company)), certificate({ ...own, by: CAS.company, key: thief, byKey: company, from: at(-1), to: at(30), logs: [] }),
    certificate({ ...own, by: { common: OTHER }, key: thief, byKey: other, logs: [] }), certificate({ ...own, draft: true })
  ]);
  return { now, keys: { root, middle, site, other, thief, unknown, company }, logs, certs: Object.fromEntries(names.map((name, i) => [name, made[i]])) };
};
