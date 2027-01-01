// Makes real keys and certificates for the tests, so that the reader on /certificates/ is tried on files
// whose every byte is known. Nothing here is on the site. First DER, the way a certificate is put into
// bytes: a type, a length and what it holds. Then the certificates.

/* ---------- DER ---------- */
export const join = (...parts) => {
  const all = parts.flat(Infinity).map((one) => (typeof one === "number" ? [one] : one)); const out = new Uint8Array(all.reduce((sum, one) => sum + one.length, 0)); let at = 0;
  for (const one of all) { out.set(one, at); at += one.length; } return out;
};
const lengthOf = (n) => { if (n < 128) return [n]; const out = []; for (let left = n; left; left = Math.floor(left / 256)) out.unshift(left % 256); return [0x80 | out.length, ...out]; };
export const wrap = (tag, ...inside) => { const body = join(...inside); return join(tag, lengthOf(body.length), body); };
export const letters = (text) => new TextEncoder().encode(text);

export const seq = (...inside) => wrap(0x30, ...inside), set = (...inside) => wrap(0x31, ...inside);
export const octets = (...inside) => wrap(0x04, ...inside), bits = (body, spare = 0) => wrap(0x03, spare, body);
export const yes = () => wrap(0x01, 0xff), nothing = () => wrap(0x05);
export const utf8 = (text) => wrap(0x0c, letters(text)), printable = (text) => wrap(0x13, letters(text)), ia5 = (text) => wrap(0x16, letters(text));
// A tag of its own meaning: [0], [1] and so on, holding other things or a plain value.
export const marked = (n, ...inside) => wrap(0xa0 | n, ...inside), plain = (n, ...inside) => wrap(0x80 | n, ...inside);
// A whole number, never read as negative: a leading 0 goes on when the first bit is set.
export const int = (value) => {
  let body = value instanceof Uint8Array ? [...value] : []; if (!(value instanceof Uint8Array)) for (let left = BigInt(value); left; left >>= 8n) body.unshift(Number(left & 255n));
  while (body.length > 1 && !body[0]) body.shift(); if (!body.length) body = [0]; return wrap(0x02, body[0] & 0x80 ? [0, ...body] : body);
};
export const oid = (dotted) => {
  const [first, second, ...rest] = dotted.split(".").map(Number);
  return wrap(0x06, [first * 40 + second, ...rest].flatMap((n) => { const out = [n % 128]; for (let left = Math.floor(n / 128); left; left = Math.floor(left / 128)) out.unshift(128 | left % 128); return out; }));
};
const two = (n) => String(n).padStart(2, "0");
// Two figures for the year until 2049, and four from then on (RFC 5280, 4.1.2.5).
export const time = (date) => {
  const year = date.getUTCFullYear(); const rest = `${two(date.getUTCMonth() + 1)}${two(date.getUTCDate())}${two(date.getUTCHours())}${two(date.getUTCMinutes())}${two(date.getUTCSeconds())}Z`;
  return year < 2050 ? wrap(0x17, letters(two(year % 100) + rest)) : wrap(0x18, letters(year + rest));
};
// Named bits, first one on the left, with the empty ones at the end left off.
export const flags = (...on) => { const last = Math.max(...on); const body = new Uint8Array((last >> 3) + 1); for (const n of on) body[n >> 3] |= 0x80 >> n % 8; return bits(body, 7 - last % 8); };

export const pem = (bytes, label = "CERTIFICATE") => { let raw = ""; for (const b of bytes) raw += String.fromCharCode(b); return `-----BEGIN ${label}-----\n${btoa(raw).replace(/.{64}(?=.)/g, "$&\n")}\n-----END ${label}-----\n`; };

/* ---------- certificates ---------- */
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

/* ---------- a small world to read ---------- */
export const SITE = "www.example.com", OTHER = "www.example.net";
const ROOT = { organisation: "Example Trust", common: "Example Root" }, MIDDLE = { organisation: "Example Trust", common: "Example Issuing CA" };
export const makeWorld = async (now = new Date()) => {
  const at = (days) => new Date(Math.floor((now.getTime() + days * DAY) / 1000) * 1000);
  const [root, middle, site, other, ...logs] = await Promise.all(["P-384", "P-384", "P-256", "P-256", "P-256", "P-256"].map(newKey));
  const serial = random(16); serial[0] = serial[0] & 0x7f | 0x40; // the draft has the same one
  const own = { who: { common: SITE }, names: [SITE, "example.com"], by: MIDDLE, key: site, byKey: middle, from: at(-30), to: at(60), logs, serial };
  const made = {
    root: { who: ROOT, by: ROOT, key: root, byKey: root, from: at(-3300), to: at(5800), ca: {} }, middle: { who: MIDDLE, by: ROOT, key: middle, byKey: root, from: at(-500), to: at(1325), ca: { path: 0 } }, site: own, draft: { ...own, draft: true }, bare: { ...own, logs: [] },
    wild: { ...own, serial: undefined, who: { common: "*.example.com" }, names: ["*.example.com"] }, other: { ...own, serial: undefined, who: { common: OTHER }, names: [OTHER], key: other }, selfmade: { who: { common: SITE }, names: [SITE], by: { common: SITE }, key: other, byKey: other, from: at(-2), to: at(363) }
  };
  return { now, keys: { root, middle, site, other }, logs, certs: Object.fromEntries(await Promise.all(Object.entries(made).map(async ([name, says]) => [name, await certificate(says)]))) };
};
