// DNS (/dns/): who may send mail in a name. Three records say so: which servers (SPF, RFC 7208),
// which signature (DKIM, RFC 6376) and what to do with the rest (DMARC, RFC 9989). Seven letters
// are judged by those rules, and no result is written in. No page in here, so
// tests/dns/run.mjs can check it.
export const SHOP = "shop.example";
export const POLICIES = [["none-yet", "No record"], ["none", "Only tell me"], ["quarantine", "Junk it"], ["reject", "Refuse it"]];
/** Seven letters. `shown` is what a person reads, `back` where a bounce goes, and `signs` whose signature is on it. */
export const LETTERS = [
  { id: "own", name: "The shop's own server", real: true, from: "203.0.113.25", shown: SHOP, back: SHOP, signs: (on) => (on.dkim ? SHOP : null) },
  { id: "news", name: "Its newsletter company", real: true, from: "198.51.100.40", shown: SHOP, back: "bounce.news.example", signs: (on) => (on.dkim && on.news ? SHOP : "news.example") },
  { id: "forward", name: "Passed on from an old address", real: true, from: "192.0.2.60", shown: SHOP, back: SHOP, signs: (on) => (on.dkim ? SHOP : null) },
  { id: "list", name: "Passed on by a mailing list", real: true, from: "192.0.2.90", shown: SHOP, back: "list.example", changed: true, signs: (on) => (on.dkim ? SHOP : null) },
  { id: "fake", name: "Somebody using the shop's name", real: false, from: "198.51.100.200", shown: SHOP, back: "mailer.example", signs: () => "mailer.example" },
  { id: "part", name: "Somebody adding a word to it", real: false, from: "198.51.100.200", shown: `bills.${SHOP}`, back: "mailer.example", signs: () => "mailer.example" },
  { id: "alike", name: "Somebody with a name like it", real: false, from: "198.51.100.200", shown: "shop-help.example", back: "shop-help.example", signs: () => "shop-help.example" }
];
export const LETTER = Object.fromEntries(LETTERS.map((one) => [one.id, one]));

/** The records as they stand in DNS. The shop's change with the switches, and the others look after their own. */
export const records = (on) => {
  const all = {
    "bounce.news.example": "v=spf1 ip4:198.51.100.0/26 -all", "list.example": "v=spf1 ip4:192.0.2.90 -all", "mailer.example": "v=spf1 ip4:198.51.100.200 -all", "shop-help.example": "v=spf1 ip4:198.51.100.200 -all",
    "_dmarc.shop-help.example": "v=DMARC1; p=reject"
  };
  if (on.spf) all[SHOP] = "v=spf1 ip4:203.0.113.25 -all"; if (on.policy !== "none-yet") all[`_dmarc.${SHOP}`] = `v=DMARC1; p=${on.policy}; rua=mailto:reports@${SHOP}`; return all;
};
const number = (ip) => ip.split(".").reduce((sum, one) => sum * 256 + Number(one), 0);
export const within = (ip, range) => { const [base, bits = "32"] = range.split("/"), size = 2 ** (32 - Number(bits)); return Math.floor(number(ip) / size) === Math.floor(number(base) / size); };
/** SPF: may this address send for this name? */
export const spf = (all, name, ip) => {
  const words = all[name]?.split(" "); if (words?.[0] !== "v=spf1") return "none";
  for (const word of words.slice(1)) { const [, sign, what] = /^([-~?+]?)(.+)$/.exec(word), hit = what === "all" || what.startsWith("ip4:") && within(ip, what.slice(4)) || what.startsWith("include:") && spf(all, what.slice(8), ip) === "pass"; if (hit) return { "": "pass", "+": "pass", "-": "fail", "~": "softfail", "?": "neutral" }[sign]; }
  return "neutral";
};
/** The name that was bought: here, the last two parts. Names that share it belong together. */
export const owner = (name) => name.split(".").slice(-2).join(".");
const tags = (record) => Object.fromEntries(record.split(";").map((one) => one.trim().split("=")).filter((one) => one[1]));
/** What a receiver works out about one letter. */
export const judge = (id, on) => {
  const letter = LETTER[id], all = records(on), signed = letter.signs(on), sent = spf(all, letter.back, letter.from), whole = Boolean(signed) && !letter.changed;
  const byServer = sent === "pass" && owner(letter.back) === owner(letter.shown), bySignature = whole && owner(signed) === owner(letter.shown), record = all[`_dmarc.${letter.shown}`] ?? all[`_dmarc.${owner(letter.shown)}`], rule = record ? tags(record).p : null, pass = byServer || bySignature;
  return { letter, sent, signed, whole, byServer, bySignature, rule, pass, ends: pass ? "in" : { quarantine: "junk", reject: "refused" }[rule] ?? "in" };
};
export const ENDS = { in: "Delivered", junk: "In the junk", refused: "Refused" };
/** Is that how it should have ended? */
export const right = (got) => got.letter.real === (got.ends === "in");
export const score = (on) => { const all = LETTERS.map((one) => judge(one.id, on)); return { lost: all.filter((one) => one.letter.real && one.ends !== "in").length, fakes: all.filter((one) => !one.letter.real && one.ends === "in").length }; };

/** The two checks and the end, in words. */
export const explain = (id, on) => {
  const got = judge(id, on), { letter } = got, out = [];
  out.push(["Which server?", got.byServer, got.sent === "none" ? `${letter.back} does not say which servers may send for it.` : got.sent === "pass" ? got.byServer ? `${letter.from} may send for ${letter.back}, which is the name that is shown.` : `${letter.from} may send for ${letter.back}. But that is not the name that is shown.` : `${letter.from} is not one of ${letter.back}'s servers.`]);
  out.push(["Which signature?", got.bySignature, !got.signed ? "Nobody signed it." : !got.whole ? `${got.signed} signed it, and the list then added a line at the end. So the signature no longer fits.` : got.bySignature ? `${got.signed} signed it, and nobody has changed it since.` : `${got.signed} signed it. That is not the name that is shown.`]);
  const why = got.pass ? "One of the two is enough." : got.rule === null ? "Neither fits, and the shop has not said what to do about it. So it is up to the spam filter, and it looks like any other letter." : got.rule === "none" ? "Neither fits. The shop has asked only to be told, so it gets a report and the letter gets in." : got.rule === "quarantine" ? "Neither fits, and the shop has asked for such letters to go to the junk." : "Neither fits, and the shop has asked for such letters to be refused. Some receivers put them in the junk instead, as the standard asks them to look twice.";
  return { checks: out, why: letter.id === "alike" ? "Everything fits, as it is their own name. No record of the shop's can stop this one, so somebody has to notice the name." : why };
};
/** What to do next, from what is switched on. */
export const advice = (on) => {
  const { lost, fakes } = score(on), others = fakes - 1;
  if (on.policy === "none-yet") return on.spf || on.dkim ? "Two lines of proof, and nobody has been told to act on them. So letters in the shop's name still get in." : "The shop says nothing, so anybody can send as it.";
  if (on.policy === "none") return !on.dkim || !on.news ? `Nothing is stopped yet. The reports show what would be: ${LETTERS.filter((one) => one.real && !judge(one.id, on).pass).length} of the shop's own four letters. Fix those first.` : "Nothing is stopped yet, and the reports show only the mailing list failing. This is the time to go on.";
  if (lost > 1) return `${lost} of the shop's own letters are lost. This is what happens to a company that starts at the end.`; if (others > 0) return "Somebody still gets in with the shop's name.";
  return on.policy === "reject" ? "Nobody gets in with the shop's name. The mailing list is the price, which is why the standard asks companies whose people write to lists to think twice." : "Letters in the shop's name go to the junk. After some weeks without surprises, they can be refused.";
};
