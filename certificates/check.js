// Certificates (/certificates/): the checks a browser makes before it opens a page,
// done for real on real certificates, and what each way of failing means. No page and
// no network, so the tests share it.
import { hex, parse, want, whole, wrap } from "./der.js?v=ct13";
import { OTHER, SCT_LIST, SITE, forge, promised, random, sha256, sign } from "./make.js?v=ct13";
import { DAY, covers, day, listed, open, plural, promisesOf, sameName, signedBy, verify } from "./read.js?v=ct13";

// Is there a promise from each of enough known logs? The promise covers the certificate as it
// was without the promises, so that extension comes out first (RFC 6962, 3.2).
export const logged = async (c, issuer, logs) => {
  const ext = c.exts.find((one) => one.id === SCT_LIST); if (!ext) return 0; const node = parse(c.says); const kids = node.kids.map((kid) => whole(c.says, kid)); const last = node.kids.at(-1); const list = want(last.kids[0], 16, "The list of extensions");
  const kept = list.kids.filter((_, i) => c.exts[i].id !== SCT_LIST).map((kid) => whole(c.says, kid)); const before = wrap(0x30, ...kids.slice(0, -1), wrap(0xa3, wrap(0x30, ...kept))); const print = await sha256(issuer.key.spki); const good = new Set();
  for (const one of promisesOf(parseOctets(ext.body)) ?? []) { const log = logs.find((known) => hex(known.print) === hex(one.log)); if (log && await verify(promised(before, print, one.time), { seal: { family: "ec", hash: "SHA-256" }, signature: one.signature }, { family: "ec", curve: log.curve, size: 256, spki: log.spki })) good.add(hex(one.log)); }
  return good.size;
};
const parseOctets = (bytes) => { const node = want(parse(bytes), 4, "The list of promises"); return bytes.subarray(node.at, node.end); };

export const STEPS = {
  name: ["It is for this address", "The address you typed is on the certificate's list of names."],
  dates: ["It is in date", "Every certificate has a first and a last day."],
  signed: ["Each one is signed by the next", "The signature on each is checked with the key in the one above."],
  may: ["Each signer is allowed to sign", "Only a certificate marked as a CA may vouch for others."],
  ends: ["It ends at one you already have", "Your device came with a list of roots. Trust starts there, and nowhere else."],
  withdrawn: ["It has not been withdrawn", "A CA can take a certificate back, when a key is stolen for instance."],
  logged: ["It is in the public logs", "At least two logs have promised to publish it."],
  key: ["The server has the private key", "It signs something new, there and then, with the key that only the owner has."]
};
// Everything that must be true, each one worked out from the certificates themselves.
export const check = async ({ address, now, sent, device, logs, withdrawn = [], proof }) => {
  const all = sent.map(open), roots = device.map((one) => ({ ...open(one.bytes), added: one.added, id: one.id })); const site = all[0]; const steps = [];
  const say = (id, state, words, about = []) => steps.push({ id, state, title: STEPS[id][0], words, about });
  // Up the chain: for each one, find a certificate with the name of its issuer.
  const chain = [site]; let signedAll = true, broken = null, gap = null; let end = null;
  for (let at = site; ;) {
    const own = at.selfmade; const root = roots.find((one) => (own ? hex(one.bytes) === hex(at.bytes) : sameName(at, one))); const next = own ? null : root ?? all.find((one) => !chain.includes(one) && sameName(at, one)); if (own) { end = root ?? null; if (!root) signedAll = await signedBy(at, at); break; }
    if (!next) { gap = at; break; } if (!await signedBy(at, next)) { signedAll = false; broken ??= at; } chain.push(next); if (root) { end = root; break; } at = next;
  }
  const place = (c) => chain.indexOf(c);
  const fits = site.names.some((one) => covers(one, address)); say("name", fits ? "yes" : "no", site.names.length ? `You typed ${address}. The certificate is for ${listed(site.names)}.` : "The certificate lists no names.", [0]);
  const out = chain.filter((c) => now < c.from || now > c.to); const late = out[0]; say("dates", late ? "no" : "yes", late ? (now > late.to ? `${late.name} ran out on ${day(late.to)}, ${plural(Math.ceil((now - late.to) / DAY), "day")} before the date on this device.` : `${late.name} is not good until ${day(late.from)}.`) : `The first to run out is ${chain.reduce((a, b) => (b.to < a.to ? b : a)).name}, on ${day(new Date(Math.min(...chain.map((c) => c.to))))}.`, late ? out.map(place) : chain.map(place));
  if (broken) say("signed", "no", `The signature on ${broken.name} was made for something else. A byte has changed since the CA signed it.`, [place(broken)]);
  else if (gap && chain.length === 1) say("signed", "no", `It says it was signed by ${gap.issuer}, and the server did not send that one.`, [0]);
  else if (site.selfmade) say("signed", signedAll ? "yes" : "no", "There is only one, and it signed itself.", [0]);
  else say("signed", "yes", `${chain.slice(1).map((c, i) => `${c.name} signed ${chain[i].name}`).reverse().join(", and ")}.`, chain.map(place));
  const wrong = chain.slice(1).find((c, i) => !c.ca || (c.usage && !c.usage.includes(5)) || (c.path !== null && i > c.path)); const many = chain.length > 1;
  say("may", !many ? "skip" : wrong ? "no" : "yes", !many ? "Nobody else has signed it." : wrong ? `${wrong.name} is a web site's certificate, not a CA's. It may not sign anything.` : `${listed(chain.slice(1).map((c) => c.name))} ${chain.length > 2 ? "are" : "is"} marked as a CA.`, wrong ? [place(wrong)] : chain.slice(1).map(place));
  say("ends", end ? "yes" : "no", end ? (end.added ? `${end.name} is on your device because somebody at your company put it there.` : `${end.name} came with your device.`) : gap ? `Nothing on your device is called ${gap.issuer}.` : `${chain.at(-1).name} is not on your device's list, and anyone can make one like it.`, [chain.length - 1]);
  const gone = chain.find((c) => withdrawn.includes(c.serial)); say("withdrawn", gone ? "no" : end ? "yes" : "skip", gone ? `${gone.issuer} has put the serial number of ${gone.name} on its list of withdrawn certificates.` : end ? "None of these serial numbers is on a list of withdrawn ones." : "There is no CA to ask.", gone ? [place(gone)] : chain.map(place));
  const issuer = chain[1]; const promises = issuer && !broken ? await logged(site, issuer, logs) : 0; const need = site.days > 180 ? 3 : 2;
  say("logged", !end || broken ? "skip" : end.added ? "skip" : promises >= need ? "yes" : "no", broken ? "The promises were made for the certificate as it was, before somebody changed it." : !end ? "Logs only matter for a CA that browsers know." : end.added ? "Not asked for when the root was added by hand. So this one is on no public record." : promises >= need ? `${plural(promises, "log")} promised to publish it, and both promises are signed.` : `It holds ${promises ? plural(promises, "promise") : "no promise"} from a log, and it needs ${need}.`, [0]);
  const holds = await verify(proof.asked, { seal: { family: "ec", hash: "SHA-256" }, signature: proof.answer }, site.key); say("key", holds ? "yes" : "no", holds ? "Your browser sent it something new to sign, and the answer fits the key in the certificate." : "The certificate is real, but whoever sent it cannot sign with its key. It is a copy.", [0]);
  return { chain, end, steps, now, failed: steps.filter((one) => one.state === "no").map((one) => one.id), gap, broken };
};

/* ---------- the cases ---------- */
export const CASES = {
  well: { name: "All well", words: "Your browser knows it is talking to the owner of www.example.com. That is all a padlock ever means: not that they are honest." },
  wild: { name: "A star in the name", words: "One certificate for every name one level down. It is handy, and it means that a key stolen from any one of those servers can pass for all of them." },
  late: { name: "Out of date", days: 75, words: "Usually somebody forgot to renew it. It still matters: a CA may stop keeping track of a certificate once it has run out, so nobody would tell you that its key was stolen." },
  name: { name: "The wrong name", words: "The certificate is real, and it is somebody else's. Without this check, anyone with a web site of their own could stand in for any other." },
  letter: { name: "One letter changed", words: "Somebody took a real certificate for www.example.net and wrote .com over .net. The signature was made for the old bytes, so it no longer fits, and only the CA can make a new one." },
  selfmade: { name: "It signed itself", words: "Anyone can make one of these in a second, with any name on it. It hides what you send from people listening, but you cannot tell who you are sending it to." },
  unknown: { name: "A CA nobody knows", words: "The signatures are all correct. But anybody can call themselves a CA, so a chain is only worth something if it ends at a root you already have." },
  gap: { name: "One left out", words: "The server should send every certificate except the root, and this one forgot one. Chrome tries to fetch it, and Firefox keeps a copy of most, so the page may open there while scripts and other programs fail." },
  byOther: { name: "Signed by a web site", words: "The owner of www.example.net has a real certificate, and used its key to sign another one. The signature is good. All that stops it is one line in their certificate that says it may not sign." },
  copied: { name: "A copied certificate", words: "A certificate is public, and every visitor is sent it. What cannot be copied is the private key, so the connection stops here, before any page is sent." },
  withdrawn: { name: "Withdrawn", words: "The owner told the CA that the key was stolen, and the CA took the certificate back. Browsers do not ask each time. They are sent short lists of what has been withdrawn, and Chrome's held about 1 in 100 of them when Mozilla looked in 2025. That is one reason why certificates now last for less and less time." },
  unlogged: { name: "Not in the logs", words: "The CA made it and told nobody. The public logs are how the owner of a name finds out that a certificate exists for it, so Chrome refuses one that was made in secret." },
  company: { name: "A company's proxy", words: "Your company put its own root on this device. Its proxy makes a certificate for each site as you visit, so the page opens and the company can read all of it. That is how a root on your device can be used, and why one you did not expect matters." }
};
// What Chrome shows, and which comes first when several things are wrong (cert_status_flags.cc and
// cert_verify_proc_builtin.cc in its source). A copy fails in the handshake, before the page.
const CODES = { name: "NET::ERR_CERT_COMMON_NAME_INVALID", dates: "NET::ERR_CERT_DATE_INVALID", signed: "NET::ERR_CERT_AUTHORITY_INVALID", may: "NET::ERR_CERT_INVALID", ends: "NET::ERR_CERT_AUTHORITY_INVALID", withdrawn: "NET::ERR_CERT_REVOKED", logged: "NET::ERR_CERTIFICATE_TRANSPARENCY_REQUIRED", key: "ERR_SSL_PROTOCOL_ERROR" };
export const codeOf = ({ failed }) => (failed.length ? CODES[failed.includes("may") && !["signed", "ends", "dates"].some((id) => failed.includes(id)) ? "may" : ["withdrawn", "signed", "ends", "name", "logged", "dates", "may", "key"].find((id) => failed.includes(id))] : null);
// What came of it, in words: the case's own if it went as it should, or the ones for whatever went wrong instead.
const FAILS = { late: "dates", name: "name", letter: "signed", selfmade: "ends", unknown: "ends", gap: "signed", byOther: "may", copied: "key", withdrawn: "withdrawn", unlogged: "logged" }, ALSO = { dates: "late", name: "name" };
export const verdict = (result, id, address) => {
  const { failed } = result, code = codeOf(result), own = FAILS[id]; const opens = !failed.length; const early = failed.includes("dates") && !result.chain.some((c) => result.now > c.to);
  const words = opens ? (["wild", "company"].includes(id) ? CASES[id].words : CASES.well.words.replace(SITE, address)) : own && failed.includes(own) ? CASES[id].words : early ? "Either the clock on this device is wrong, or somebody is using a certificate from the future. A wrong clock is far more common." : CASES[ALSO[failed[0]] ?? Object.keys(FAILS).find((one) => FAILS[one] === failed[0])].words;
  return { opens, code, title: opens ? (id === "company" ? "The page opens, and the company can read it" : "The page opens") : failed.length === 1 && failed[0] === "key" ? "The connection fails" : "The browser stops", words };
};

// What the server sends, and what is on the device, in each case.
export const scene = async (world, id, { address = SITE, days = 0 } = {}) => {
  const { certs, keys, logs } = world; const known = [{ id: "root", bytes: certs.root }]; const asked = random(32);
  const sent = { wild: [certs.wild, certs.middle], name: [certs.other, certs.middle], letter: [forge(certs.other, OTHER, SITE), certs.middle], selfmade: [certs.selfmade], unknown: [certs.unknownSite, certs.unknownRoot], gap: [certs.site], byOther: [certs.byOther, certs.other, certs.middle], unlogged: [certs.bare, certs.middle], company: [certs.companySite] }[id] ?? [certs.site, certs.middle];
  const holder = { name: keys.other, letter: keys.other, selfmade: keys.thief, unknown: keys.thief, byOther: keys.thief, copied: keys.thief, company: keys.thief }[id] ?? keys.site;
  return { address, now: new Date(world.now.getTime() + days * DAY), sent, device: id === "company" ? [...known, { id: "company", bytes: certs.companyRoot, added: true }] : known, logs, withdrawn: id === "withdrawn" ? [open(certs.site).serial] : [], proof: { asked, answer: await sign(asked, holder) } };
};
