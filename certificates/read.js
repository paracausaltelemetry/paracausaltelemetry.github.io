// Certificates (/certificates/): takes any certificate or request apart, field by
// field, and says what each part is for. No page and no network, so the tests share it.
import { Misread, body, flagsOf, hex, isOwn, number, oidOf, parse, textOf, timeOf, unbase, want, whole } from "./der.js?v=ct15";

export const DAY = 864e5;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const day = (date) => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
export const clock = (date) => `${day(date)}, ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")} UTC`;
export const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const plural = (n, word) => `${commas(n)} ${word}${n === 1 ? "" : "s"}`;
export const listed = (all, last = "and") => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} ${last} ${all.at(-1)}`);
const colons = (bytes) => hex(bytes, ":");
const evenly = (n) => { const text = n.toString(16); return (text.length % 2 ? `0${text}` : text).replace(/..(?=.)/g, "$&:"); };

/* ---------- the numbers that stand for things ---------- */
const PARTS = { "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.7": "L", "2.5.4.8": "ST", "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.5": "serialNumber", "2.5.4.9": "street", "2.5.4.17": "postalCode", "2.5.4.15": "businessCategory", "2.5.4.97": "organizationIdentifier", "1.3.6.1.4.1.311.60.2.1.1": "jurisdictionL", "1.3.6.1.4.1.311.60.2.1.2": "jurisdictionST", "1.3.6.1.4.1.311.60.2.1.3": "jurisdictionC", "0.9.2342.19200300.100.1.25": "DC", "0.9.2342.19200300.100.1.1": "UID", "1.2.840.113549.1.9.1": "emailAddress" };
const CURVES = { "1.2.840.10045.3.1.7": ["P-256", 256], "1.3.132.0.34": ["P-384", 384], "1.3.132.0.35": ["P-521", 521] };
// Each way of signing: what it is called, the hash it uses, and the family of key.
const SEALS = {
  "1.2.840.10045.4.3.2": ["ECDSA with SHA-256", "SHA-256", "ec"], "1.2.840.10045.4.3.3": ["ECDSA with SHA-384", "SHA-384", "ec"], "1.2.840.10045.4.3.4": ["ECDSA with SHA-512", "SHA-512", "ec"], "1.2.840.10045.4.1": ["ECDSA with SHA-1", "SHA-1", "ec"],
  "1.2.840.113549.1.1.11": ["RSA with SHA-256", "SHA-256", "rsa"], "1.2.840.113549.1.1.12": ["RSA with SHA-384", "SHA-384", "rsa"], "1.2.840.113549.1.1.13": ["RSA with SHA-512", "SHA-512", "rsa"], "1.2.840.113549.1.1.5": ["RSA with SHA-1", "SHA-1", "rsa"], "1.2.840.113549.1.1.4": ["RSA with MD5", "MD5", "rsa"], "1.2.840.113549.1.1.10": ["RSA-PSS", "", "pss"],
  "1.3.101.112": ["Ed25519", "", "ed"], "1.3.101.113": ["Ed448", "", ""]
};
const USES = { "1.3.6.1.5.5.7.3.1": "web sites and other servers", "1.3.6.1.5.5.7.3.2": "signing in as a client", "1.3.6.1.5.5.7.3.3": "signing programs", "1.3.6.1.5.5.7.3.4": "email", "1.3.6.1.5.5.7.3.8": "time stamps", "1.3.6.1.5.5.7.3.9": "answering whether a certificate is cancelled", "1.3.6.1.4.1.311.20.2.2": "signing in with a smart card", "2.5.29.37.0": "anything at all" };
const KEY_USES = ["signing", "proving something was signed", "wrapping other keys", "encrypting data", "agreeing a key", "signing certificates", "signing lists of cancelled ones", "encrypting only", "decrypting only"];
const POLICIES = { "2.23.140.1.2.1": "only the domain was checked", "2.23.140.1.2.2": "the organisation was checked as well", "2.23.140.1.2.3": "a person was checked as well", "2.23.140.1.1": "extended checks on the organisation", "2.5.29.32.0": "any" };

/* ---------- opening one ---------- */
const nameParts = (bytes, node) => node.kids.flatMap((group) => group.kids.map((pair) => { const id = oidOf(bytes, want(pair.kids[0], 6, "The kind of name")); return [PARTS[id] ?? id, textOf(bytes, pair.kids[1])]; }));
const written = (parts) => parts.map(([kind, value]) => `${kind}=${value}`).join(", ");
const short = (parts) => (parts.findLast(([kind]) => kind === "CN") ?? parts.findLast(([kind]) => kind === "O") ?? parts.at(-1) ?? ["", ""])[1];
const address = (raw) => (raw.length === 4 ? raw.join(".") : Array.from({ length: raw.length / 2 }, (_, i) => (raw[i * 2] * 256 + raw[i * 2 + 1]).toString(16)).join(":"));
const generalName = (bytes, node) => { const own = body(bytes, node); return node.tag === 7 ? address(own) : node.tag === 4 ? written(nameParts(bytes, node.kids[0])) : node.tag === 0 ? `another kind of name (${oidOf(bytes, node.kids[0])})` : [1, 2, 6].includes(node.tag) ? textOf(bytes, node) : hex(own); };
const keyOf = (bytes, node) => {
  want(node, 16, "The public key"); const [kind, value] = node.kids; const id = oidOf(bytes, want(kind?.kids[0], 6, "The kind of key")); want(value, 3, "The key itself"); const raw = body(bytes, value).subarray(1); const spki = whole(bytes, node);
  if (id === "1.2.840.10045.2.1") { const curve = kind.kids[1]?.tag === 6 ? CURVES[oidOf(bytes, kind.kids[1])] : null; return { id, family: "ec", name: curve ? `Elliptic curve, ${curve[0]}` : "Elliptic curve", curve: curve?.[0], size: curve?.[1] ?? 0, raw, spki, node, kind, value }; }
  if (id === "1.2.840.113549.1.1.1") { const pair = parse(raw); const n = number(raw, want(pair.kids[0], 2, "The key's number")), e = number(raw, want(pair.kids[1], 2, "The key's power")); const size = n.toString(2).length; return { id, family: "rsa", name: `RSA, ${commas(size)} bits`, n, e, size, raw, spki, node, kind, value }; }
  return { id, family: id === "1.3.101.112" ? "ed" : "", name: SEALS[id]?.[0] ?? `Kind ${id}`, size: 0, raw, spki, node, kind, value };
};
const sealOf = (bytes, node) => { const id = oidOf(bytes, want(want(node, 16, "How it was signed").kids[0], 6, "How it was signed")); const [name, hash, family] = SEALS[id] ?? [`Kind ${id}`, "", ""]; return { id, name, hash, family, node }; };
const extensionsOf = (bytes, list) => want(list, 16, "The list of extensions").kids.map((node) => { const [id, ...rest] = want(node, 16, "An extension").kids; const value = want(rest.at(-1), 4, "What the extension says"); return { id: oidOf(bytes, want(id, 6, "The kind of extension")), critical: rest.length > 1 && Boolean(bytes[rest[0].at]), node, value, body: body(bytes, value) }; });

// What a program needs to know about a certificate, or a request for one.
export const open = (bytes) => {
  const top = want(parse(bytes), 16, "A certificate"); if (top.end !== bytes.length) throw new Misread(`There ${bytes.length - top.end === 1 ? "is 1 byte" : `are ${commas(bytes.length - top.end)} bytes`} left over at the end.`);
  const [says, seal, signature] = top.kids; if (!says || says.home || says.tag !== 16 || !signature) throw new Misread("This is not a certificate, or a request for one."); want(signature, 3, "The signature");
  const kids = [...says.kids]; const versioned = isOwn(kids[0], 0) ? kids.shift() : null; const out = { bytes, top, says: whole(bytes, says), seal: sealOf(bytes, seal), signature: body(bytes, signature).subarray(1), signatureNode: signature, exts: [] };
  const asks = !versioned && kids[0]?.tag === 2 && kids[1]?.tag === 16 && kids[2]?.tag === 16 && kids[2].kids[1]?.tag === 3;
  if (asks) {
    const [version, who, key, more] = kids; Object.assign(out, { kind: "request", version: Number(number(bytes, version)) + 1, versionNode: version, who: nameParts(bytes, who), whoNode: who, key: keyOf(bytes, key) });
    const wish = more?.kids.find((one) => one.kids[0]?.tag === 6 && oidOf(bytes, one.kids[0]) === "1.2.840.113549.1.9.14"); if (wish) out.exts = extensionsOf(bytes, wish.kids[1].kids[0]);
  } else {
    const [serial, inner, by, dates, who, key, ...more] = kids; want(serial, 2, "The serial number"); want(by, 16, "The issuer"); want(dates, 16, "The dates"); want(who, 16, "The subject");
    Object.assign(out, { kind: "certificate", version: versioned ? Number(number(bytes, want(versioned.kids[0], 2, "The version"))) + 1 : 1, versionNode: versioned, serial: hex(body(bytes, serial)).replace(/^00(?=.)/, ""), serialNode: serial, inner: sealOf(bytes, inner), by: nameParts(bytes, by), byNode: by, from: timeOf(bytes, dates.kids[0]), to: timeOf(bytes, dates.kids[1]), datesNode: dates, who: nameParts(bytes, who), whoNode: who, key: keyOf(bytes, key) });
    const wish = more.find((one) => isOwn(one, 3)); if (wish) out.exts = extensionsOf(bytes, wish.kids[0]);
  }
  const ext = (id) => out.exts.find((one) => one.id === id); const inside = (id) => { const one = ext(id); return one && parse(one.body); };
  const alt = inside("2.5.29.17"), limits = inside("2.5.29.19"), usage = inside("2.5.29.15"), uses = inside("2.5.29.37");
  out.names = alt ? alt.kids.filter((one) => one.home === 2 && [2, 7].includes(one.tag)).map((one) => generalName(ext("2.5.29.17").body, one)) : [];
  out.ca = Boolean(limits?.kids[0]?.tag === 1 && ext("2.5.29.19").body[limits.kids[0].at]); const path = limits?.kids.find((one) => one.tag === 2); out.path = path ? Number(number(ext("2.5.29.19").body, path)) : null;
  out.usage = usage ? flagsOf(ext("2.5.29.15").body, usage) : null; out.uses = uses ? uses.kids.map((one) => oidOf(ext("2.5.29.37").body, one)) : null; out.name = short(out.who) || out.names[0] || "(no name)"; out.issuer = out.by ? short(out.by) : null;
  out.selfmade = out.kind === "certificate" && hex(whole(bytes, out.byNode)) === hex(whole(bytes, out.whoNode)); out.days = out.to ? Math.round((out.to - out.from) / DAY) : 0; return out;
};

/* ---------- checking a signature ---------- */
const HASH_IDS = { "1.3.14.3.2.26": "SHA-1", "2.16.840.1.101.3.4.2.1": "SHA-256", "2.16.840.1.101.3.4.2.2": "SHA-384", "2.16.840.1.101.3.4.2.3": "SHA-512" };
const raw = (signature, size) => { const pair = parse(signature); const out = new Uint8Array(size * 2); pair.kids.forEach((one, i) => { const digits = body(signature, one); const trimmed = digits.subarray(Math.max(0, digits.length - size)); out.set(trimmed, size * (i + 1) - trimmed.length); }); return out; };
// True, false, or null when this browser cannot tell.
export const verify = async (bytes, { seal, signature }, key) => {
  try {
    let how, use; if (seal.family === "ec" && key.family === "ec" && key.curve) { how = { name: "ECDSA", namedCurve: key.curve }; use = { name: "ECDSA", hash: seal.hash }; signature = raw(signature, Math.ceil(key.size / 8)); }
    else if (seal.family === "rsa" && key.family === "rsa" && seal.hash !== "MD5") { how = { name: "RSASSA-PKCS1-v1_5", hash: seal.hash }; use = how.name; }
    else if (seal.family === "pss" && key.family === "rsa") { const said = seal.node.kids[1]?.kids ?? []; const hash = said.find((one) => isOwn(one, 0)), salt = said.find((one) => isOwn(one, 2)); how = { name: "RSA-PSS", hash: hash ? HASH_IDS[oidOf(seal.bytes, hash.kids[0].kids[0])] : "SHA-1" }; use = { name: "RSA-PSS", saltLength: salt ? Number(number(seal.bytes, salt.kids[0])) : 20 }; }
    else if (seal.family === "ed" && key.family === "ed") { how = { name: "Ed25519" }; use = how; }
    else if (seal.family && key.family && seal.family !== key.family) return false; else return null;
    const own = await crypto.subtle.importKey("spki", key.spki, how, false, ["verify"]); return await crypto.subtle.verify(use, own, signature, bytes);
  } catch (error) { return error?.name === "NotSupportedError" ? null : false; }
};
export const signedBy = (child, parent) => verify(child.says, { seal: { ...child.seal, bytes: child.bytes }, signature: child.signature }, parent.key);

/* ---------- field by field ---------- */
// The longest a public CA may give a site's certificate, by the day it was issued.
export const LIMITS = [["2020-09-01", 398], ["2026-03-15", 200], ["2027-03-15", 100], ["2029-03-15", 47]];
export const limitOn = (date) => LIMITS.findLast(([start]) => date >= new Date(start))?.[1] ?? null;
const EXT = {
  "2.5.29.17": ["Names it is for", (b, node) => listed(node.kids.map((one) => generalName(b, one))), "The list a browser looks in. It ignores the common name in the subject. A star stands for one part of a name, so *.example.com covers www.example.com, and not example.com itself."],
  "2.5.29.19": ["May it sign others?", (b, node, c) => (c.ca ? `Yes${c.path === null ? "" : c.path ? `, with up to ${plural(c.path, "more CA")} below it` : ", but only sites, not another CA"}` : "No"), "Called basic constraints. This one line is what stops the owner of any web site from making certificates for everybody else's."],
  "2.5.29.15": ["What the key may do", (b, node) => listed(flagsOf(b, node).map((n) => KEY_USES[n] ?? `use ${n}`)), "Called key usage. A CA needs \"signing certificates\" here, and a site needs \"signing\"."],
  "2.5.29.37": ["What it is good for", (b, node) => listed(node.kids.map((one) => USES[oidOf(b, one)] ?? oidOf(b, one))), "Called extended key usage. A certificate for email is no use to a web site. In a Windows domain, one that is good for signing in as a client can act as a password, so look closely at who can get one."],
  "2.5.29.14": ["This key's number", (b, node) => colons(body(b, node)), "A short name for the key inside, so that a certificate signed with it can point back here."],
  "2.5.29.35": ["The signer's key number", (b, node) => { const own = node.kids.find((one) => isOwn(one, 0)); return own ? colons(body(b, own)) : "Given another way"; }, "Which of the CA's keys signed this. It matches \"this key's number\" in the certificate above, and is a quick way to find it. The proof is the signature."],
  "2.5.29.31": ["Where cancelled ones are listed", (b, node) => listed(node.kids.flatMap((one) => one.kids.filter((kid) => isOwn(kid, 0)).flatMap((kid) => kid.kids.flatMap((full) => full.kids.map((name) => generalName(b, name)))))) || "Given another way", "The CA's list of the serial numbers that it has cancelled (a CRL). Browsers rarely fetch it themselves. Firefox is sent a digest of them all, and Chrome a short list of its own."],
  "1.3.6.1.5.5.7.1.1": ["More about the signer", (b, node) => listed(node.kids.map((one) => `${{ "1.3.6.1.5.5.7.48.1": "ask", "1.3.6.1.5.5.7.48.2": "its certificate" }[oidOf(b, one.kids[0])] ?? "other"}: ${generalName(b, one.kids[1])}`)), "Where to fetch the certificate above this one, if a site forgets to send it. Older ones also say where to ask whether this one is cancelled (OCSP)."],
  "2.5.29.32": ["How the owner was checked", (b, node) => listed(node.kids.map((one) => { const id = oidOf(b, one.kids[0]); return POLICIES[id] ? POLICIES[id][0].toUpperCase() + POLICIES[id].slice(1) : id; })), "The CA's rules for giving this one out. For most sites it only checked who controls the domain, and says nothing about whether they are honest."],
  "1.3.6.1.4.1.11129.2.4.2": ["Promises from public logs", (b, node) => { const all = promisesOf(body(b, node)); return all ? `${all.length}, made on ${listed([...new Set(all.map((one) => day(one.when)))])}` : "Unreadable"; }, "Each log has promised to publish this certificate, so that nobody can make one in secret. Chrome wants two for a certificate of up to 180 days, and three for a longer one."],
  "1.3.6.1.4.1.11129.2.4.3": ["Draft", () => "Do not accept", "This is a draft for the logs, not a certificate for use. The mark makes every program refuse it."],
  "1.3.6.1.5.5.7.1.24": ["What the server must do", (b, node) => (node.kids.some((one) => Number(number(b, one)) === 5) ? "Prove that it is not cancelled" : "Support certain parts of TLS"), "Also called must-staple."],
  "2.5.29.30": ["Which names it may sign for", (b, node) => listed(node.kids.map((group) => `${group.tag ? "never" : "only"} ${listed(group.kids.map((one) => generalName(b, one.kids[0])))}`)), "A CA with this can only sign for these names, however badly it is run."],
  "1.3.6.1.4.1.311.20.2": ["Windows template", (b, node) => textOf(b, node), "Which template in Active Directory this was made from."],
  "1.3.6.1.4.1.311.21.7": ["Windows template", (b, node) => oidOf(b, node.kids[0]), "Which template in Active Directory this was made from, by number."],
  "1.3.6.1.4.1.311.25.2": ["Whose account it is", (b, node) => { const text = textOf(b, node); return /S-1-[\d-]+/.exec(text)?.[0] ?? "Given another way"; }, "The number of the Windows account that asked for it. Domain controllers use it to tie a certificate to one account, whatever name is written inside."]
};
export const promisesOf = (bytes) => {
  const at = (from, size) => bytes.subarray(from, from + size).reduce((sum, b) => sum * 256 + b, 0); const out = []; let next = 2; const end = 2 + at(0, 2); if (end > bytes.length) return null;
  while (next + 2 <= end) { const size = at(next, 2), from = next + 2; if (size < 47 || from + size > end) return null; const extra = at(from + 41, 2), sig = from + 43 + extra; out.push({ log: bytes.subarray(from + 1, from + 33), when: new Date(at(from + 33, 8)), time: at(from + 33, 8), signature: bytes.subarray(sig + 4, sig + 4 + at(sig + 2, 2)) }); next = from + size; }
  return out;
};
const seals = (seal) => (/SHA-1|MD5/.test(seal.name) ? "Too weak to trust today: two different files can be made with the same hash." : "First a hash of everything above is made, then the hash is signed.");
export const describe = (c) => {
  const field = (id, name, node, value, about) => ({ id, name, from: node.from, end: node.end, value, about }); const { bytes } = c; const asks = c.kind === "request";
  const says = [
    c.versionNode ? field("version", "Version", c.versionNode, String(c.version), asks ? "Always 1 for a request." : "3 is the one that has room for the extensions, and every site's certificate needs those.") : null,
    asks ? null : field("serial", "Serial number", c.serialNode, evenly(BigInt(`0x${c.serial || 0}`)), "The CA's own number for this one, and what goes on the list if it is cancelled. At least 64 bits of it are random, so nobody can guess what the CA is about to sign."),
    asks ? null : field("inner", "To be signed with", c.inner.node, c.inner.name, "The same is said again beside the signature, and the two must match. This copy is covered by the signature, so nobody can swap the method for a weaker one."),
    asks ? null : field("by", "Issuer", c.byNode, written(c.by) || "(empty)", c.selfmade ? "The same as the subject, so it vouches for itself. That is normal for a root, and proves nothing by itself." : "The CA that vouches for this. The next certificate up the chain must have exactly this name as its subject."),
    asks ? null : field("dates", "Good between", c.datesNode, `${day(c.from)} and ${day(c.to)}`, `${plural(c.days, "day")}, from ${clock(c.from)} to ${clock(c.to)}.`),
    field("who", "Subject", c.whoNode, written(c.who) || "(empty)", c.ca ? "The name of this CA." : "Who it is for. For a web site, browsers go by the list of names instead, and this may be empty."),
    field("key", "Public key", c.key.node, c.key.name, `${asks ? "The key to be vouched for" : "The point of the whole thing: this is the key that belongs to the name"}. Anyone may see it. Only the owner has the private key that goes with it.`)
  ].filter(Boolean);
  const allows = c.exts.map((ext) => {
    const known = EXT[ext.id]; let value = `${plural(ext.body.length, "byte")}`, about = "An extension that this page does not know."; if (known) { about = known[2]; try { value = known[1](ext.body, parse(ext.body), c) || "(empty)"; } catch { value = `${plural(ext.body.length, "byte")}, unreadable`; } }
    return { ...field(ext.id, known ? known[0] : `Extension ${ext.id}`, ext.node, value, about + (ext.critical ? " It is marked critical: a program that does not understand it must refuse the certificate." : "")), critical: ext.critical };
  });
  const sealed = [field("how", "Signed with", c.seal.node, c.seal.name, seals(c.seal)), field("signature", "Signature", c.signatureNode, colons(c.signature), `${plural(c.signature.length, "byte")}, made with ${asks ? "the private key that matches the public key above, to show that whoever asks really has it" : `the private key of ${c.selfmade ? "this certificate itself" : c.issuer || "the issuer"}`}. Change one letter above and it no longer fits.`)];
  return [
    { id: "says", name: asks ? "What it asks for" : "What it says", what: asks ? "The name and the key that the CA is asked to vouch for." : "A name and a key, who says they belong together, and until when.", fields: says },
    ...(allows.length ? [{ id: "allows", name: asks ? "What it would like added" : "What it allows", what: asks ? "The CA decides what to do with these." : "The extensions. Most of the rules that keep the web safe are in here.", fields: allows }] : []),
    { id: "sealed", name: "The signature", what: "Covers every byte of the parts before it.", fields: sealed }
  ].map((part) => ({ ...part, size: part.fields.reduce((sum, one) => sum + one.end - one.from, 0), total: bytes.length }));
};

// What somebody should notice about it.
export const notices = (c, now = new Date()) => {
  const out = []; const say = (watch, text) => out.push({ watch, text }); if (c.kind === "request") { if (!c.names.length) say(true, "It lists no names. Most CAs take them from the order, but some will refuse it."); return out; }
  const left = Math.floor((c.to - now) / DAY), site = !c.ca && (!c.uses || c.uses.includes("1.3.6.1.5.5.7.3.1")); const most = limitOn(c.from);
  if (now > c.to) say(true, `Out of date since ${day(c.to)}.`); else if (now < c.from) say(true, `Not good until ${day(c.from)}.`); else if (left < Math.min(30, c.days / 3) && !c.ca) say(true, left ? `Only ${plural(left, "day")} left.` : "It runs out today.");
  if (c.exts.some((one) => one.id === "1.3.6.1.4.1.11129.2.4.3")) say(true, "This is a draft for the public logs. No program will accept it.");
  if (/SHA-1|MD5/.test(c.seal.name) && !c.selfmade) say(true, `Signed with ${c.seal.hash}, which browsers have refused for years.`);
  if (c.key.family === "rsa" && c.key.size < 2048) say(true, `The key is only ${commas(c.key.size)} bits. 2,048 is the least that a public CA may accept.`);
  if (site && !c.names.length) say(true, "It has no list of names, so no browser will accept it for a web site.");
  if (site && most && c.days > most) say(true, `It runs for ${plural(c.days, "day")}. A public CA could give at most ${most} when this was made, so it comes from a private one.`);
  if (c.ca) say(false, `This is a CA: it may sign other certificates${c.path === 0 ? ", but not make another CA" : ""}.`); if (c.selfmade) say(false, "It vouches for itself. It means nothing unless you already have it on your device.");
  if (c.names.some((one) => one.startsWith("*."))) say(false, "It has a star in it, so it covers every name one level down. Whoever takes the key can be any of them.");
  if (site && !c.selfmade && !c.exts.some((one) => /^1\.3\.6\.1\.4\.1\.11129\.2\.4\.[23]$/.test(one.id))) say(false, "It holds no promise from a public log. That is normal for a company's own CA. From a public one, Chrome would refuse it."); return out;
};

// What would happen if it were cancelled this minute, which is the question this page is about.
export const fate = (c, now) => {
  const left = Math.floor((c.to - now) / DAY), says = describe(c).flatMap((part) => part.fields), value = (id) => says.find((one) => one.id === id)?.value ?? "";
  const ask = /(?:^|, | and )ask: (\S+?)(?=,| and |$)/.exec(value("1.3.6.1.5.5.7.1.1"))?.[1], listAt = value("2.5.29.31");
  if (now > c.to) return `It ran out on ${day(c.to)}, so anything that checks certificates refuses it now, whether or not anybody cancelled it.`;
  return `If its key were copied today and it were cancelled within the hour, a program that does not look would still accept it for another ${plural(left, "day")}. ${ask && listAt ? `One that does look can ask at ${ask}, or fetch the list at ${listAt}.` : listAt ? `One that does look has to fetch the list at ${listAt}. There is nobody to ask.` : ask ? `One that does look can ask at ${ask}.` : "It gives no way to find out, so no program could look."}`;
};

/* ---------- what somebody pasted ---------- */
export const unpaste = (text) => {
  const found = [...text.matchAll(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g)]; if (/PRIVATE KEY-----/.test(text)) throw new Misread("There is a private key in there. It has not left this browser, but take it out: a private key should never be pasted anywhere.");
  if (found.length) { const other = found.find(([, label]) => !/^(X509 |TRUSTED )?CERTIFICATE$|^(NEW )?CERTIFICATE REQUEST$/.test(label)); if (other) throw new Misread(/PKCS7|CMS/.test(other[1]) ? "This is a bundle (PKCS #7). Unpack it first with openssl pkcs7 -print_certs, then paste what that prints." : `This is marked "${other[1]}". This page reads certificates and requests for them.`); return found.map(([, , inside]) => unbase(inside)); }
  if (/-----BEGIN/.test(text)) throw new Misread("The end is missing. Copy it all, down to the END line."); const bare = text.replace(/\s+/g, ""); if (!bare) throw new Misread("Paste a certificate to begin.");
  if (/^[0-9a-f:]+$/i.test(bare) && /^30:?8/i.test(bare)) { const digits = bare.replace(/:/g, ""); if (digits.length % 2) throw new Misread("There is half a byte at the end."); return [Uint8Array.from(digits.match(/../g), (pair) => parseInt(pair, 16))]; }
  if (/^MI[A-Za-z0-9+/]+=*$/.test(bare)) return [unbase(bare)]; throw new Misread("This does not look like a certificate. One usually starts with -----BEGIN CERTIFICATE-----.");
};
export { Misread, colons };
