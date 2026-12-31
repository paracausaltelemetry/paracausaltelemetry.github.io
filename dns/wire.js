// DNS (/dns/): real messages and real signatures. It writes a question or an answer byte for
// byte (RFC 1035), reads one back, and signs and checks records as DNSSEC does (RFC 4034 and
// RFC 6605). No page in here, so tests/dns/run.mjs can check it against the standards' examples.
export const TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28, DS: 43, RRSIG: 46, DNSKEY: 48 };
const NAMES = Object.fromEntries(Object.entries(TYPES).map(([name, number]) => [number, name]));
export const LONGEST_PART = 63, LONGEST_NAME = 253; // characters, without the dot at the end

const u8 = (...n) => Uint8Array.from(n), u16 = (n) => u8(n >> 8 & 255, n & 255), u32 = (n) => u8(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255);
export const join = (...parts) => { const out = new Uint8Array(parts.reduce((sum, one) => sum + one.length, 0)); let at = 0; for (const one of parts) { out.set(one, at); at += one.length; } return out; };
const text = (words) => new TextEncoder().encode(words);
export const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
export const from64 = (words) => Uint8Array.from(atob(words.replace(/\s/g, "")), (c) => c.charCodeAt(0));

export const parts = (name) => (name ? name.split(".") : []);
/** Can this be a name? Each part is 63 characters at most, and the whole 253. */
export const fits = (name) => name.length <= LONGEST_NAME && parts(name).every((one) => one.length > 0 && one.length <= LONGEST_PART);
export const nameBytes = (name) => join(...parts(name.toLowerCase()).map((one) => join(u8(one.length), text(one))), u8(0));

/** What a record says, as bytes. */
export const data = (type, said) => {
  if (type === "A") return u8(...said.split(".").map(Number));
  if (type === "NS" || type === "CNAME") return nameBytes(said);
  if (type === "MX") { const [order, host] = said.split(" "); return join(u16(Number(order)), nameBytes(host)); }
  if (type === "TXT") return join(...(said.match(/[^]{1,255}/g) ?? [""]).map((one) => join(u8(one.length), text(one))));
  if (type === "SOA") return join(nameBytes(said.server), nameBytes(said.contact), ...[said.serial, said.refresh, said.retry, said.expire, said.negative].map(u32));
  if (type === "DNSKEY") return join(u16(said.flags), u8(3, said.algorithm), said.key);
  if (type === "DS") return join(u16(said.tag), u8(said.algorithm, said.digestType), said.digest);
  return said;
};

/** A whole message. A name that was written before is pointed back to, as real servers do. */
export const message = ({ id = 0, reply = false, sure = false, found = true, name, type, answers = [], owners = [] }) => {
  const seen = new Map(); let out = join(u16(id), u16((reply ? 0x8000 : 0) | (sure ? 0x0400 : 0) | (reply ? 0 : 0x0100) | (found ? 0 : 3)), u16(1), u16(answers.length), u16(owners.length), u16(0));
  const add = (...bytes) => { out = join(out, ...bytes); };
  const put = (long) => { let rest = parts(long.toLowerCase()); while (rest.length) { const key = rest.join("."); if (seen.has(key)) { add(u16(0xc000 | seen.get(key))); return; } if (out.length < 0x4000) seen.set(key, out.length); add(u8(rest[0].length), text(rest[0])); rest = rest.slice(1); } add(u8(0)); };
  put(name); add(u16(TYPES[type]), u16(1));
  for (const one of [...answers, ...owners]) {
    put(one.name); add(u16(TYPES[one.type]), u16(1), u32(one.ttl)); const at = out.length; add(u16(0));
    if (one.type === "NS" || one.type === "CNAME") put(one.said); else if (one.type === "MX") { add(u16(Number(one.said.split(" ")[0]))); put(one.said.split(" ")[1]); } else add(data(one.type, one.said));
    const long = out.length - at - 2; out[at] = long >> 8; out[at + 1] = long & 255;
  }
  return out;
};

/** Reads a message back: what was asked and what came with it. */
export const read = (bytes) => {
  const two = (at) => bytes[at] << 8 | bytes[at + 1], four = (at) => (two(at) * 65536) + two(at + 2);
  const name = (at) => { const got = []; let end = null, jumps = 0; for (;;) { const long = bytes[at]; if (long === undefined || jumps > 20) throw new Error("This name does not end."); if (long === 0) { end ??= at + 1; break; } if (long >> 6 === 3) { end ??= at + 2; at = two(at) & 0x3fff; jumps++; continue; } got.push(new TextDecoder().decode(bytes.subarray(at + 1, at + 1 + long))); at += 1 + long; } return [got.join("."), end]; };
  let [asked, at] = name(12); const type = NAMES[two(at)]; at += 4;
  const records = (many) => Array.from({ length: many }, () => { const [who, next] = name(at), kind = NAMES[two(next)], ttl = four(next + 4), long = two(next + 8), start = next + 10; at = start + long; const said = kind === "A" ? [...bytes.subarray(start, start + 4)].join(".") : kind === "NS" || kind === "CNAME" ? name(start)[0] : kind === "MX" ? `${two(start)} ${name(start + 2)[0]}` : bytes.subarray(start, start + long); return { name: who, type: kind, ttl, said }; });
  const answers = records(two(6)), owners = records(two(8)); return { id: two(0), reply: Boolean(bytes[2] & 128), sure: Boolean(bytes[2] & 4), found: (bytes[3] & 15) === 0, name: asked, type, answers, owners, end: at };
};

/* ---------- signatures ---------- */
const CURVE = { name: "ECDSA", namedCurve: "P-256" }, SIGN = { name: "ECDSA", hash: "SHA-256" };
/** A zone's key: 257 says that it is the one its parent points at, and 13 that it is ECDSA P-256. */
export const zoneKey = (key) => ({ flags: 257, algorithm: 13, key });
/** The short number that a key goes by (RFC 4034, appendix B). */
export const keyTag = (key) => { const bytes = data("DNSKEY", key); let sum = 0; bytes.forEach((b, i) => { sum += i & 1 ? b : b << 8; }); return (sum + (sum >>> 16 & 0xffff)) & 0xffff; };
/** What a parent says about its child's key: its number and its SHA-256. */
export const pointer = async (zone, key) => ({ tag: keyTag(key), algorithm: key.algorithm, digestType: 2, digest: new Uint8Array(await crypto.subtle.digest("SHA-256", join(nameBytes(zone), data("DNSKEY", key)))) });
const compare = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
/** The exact bytes that a signature is over: who signs, for how long, and every record in the set. */
export const signed = ({ name, type, ttl, says, zone, tag, from, until }) => {
  const labels = parts(name).filter((one) => one !== "*").length, head = join(u16(TYPES[type]), u8(13, labels), u32(ttl), u32(until), u32(from), u16(tag), nameBytes(zone));
  return join(head, ...says.map((one) => data(type, one)).sort(compare).map((one) => join(nameBytes(name), u16(TYPES[type]), u16(1), u32(ttl), u16(one.length), one)));
};
export const newKey = async () => { const pair = await crypto.subtle.generateKey(CURVE, false, ["sign", "verify"]); return { secret: pair.privateKey, open: zoneKey(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)).slice(1)) }; };
export const sign = async (secret, set) => new Uint8Array(await crypto.subtle.sign(SIGN, secret, signed(set)));
export const check = async (key, set, signature) => crypto.subtle.verify(SIGN, await crypto.subtle.importKey("raw", join(u8(4), key.key), CURVE, false, ["verify"]), signature, signed(set));
export const same = (a, b) => a.length === b.length && a.every((one, i) => one === b[i]);
