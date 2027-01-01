// The cloud (/cloud/): who may do what in the shop's account. A request passes four places where
// a policy may have a say, and decide() in policy.js says how far it gets and why. This holds the
// people, what they ask for, the policies that can be switched on, and the words. No page in
// here, so tests/cloud/run.mjs can check every combination.
import { decide } from "./policy.js?v=cl3";

export const SHOP = "111122223333", BOOKS = "444455556666", COPIES = "777788889999";
const ORDERS = "arn:aws:s3:::shop-orders/*";
export const policy = (...all) => ({ Version: "2012-10-17", Statement: all });
const allow = (Action, Resource, more = {}) => ({ Effect: "Allow", Action, Resource, ...more }), deny = (Action, Resource, more = {}) => ({ Effect: "Deny", Action, Resource, ...more });

export const PEOPLE = [
  { id: "dev", name: "A developer", what: "may do anything, on paper", they: "the developer", who: { kind: "role", account: SHOP, arn: `arn:aws:iam::${SHOP}:role/developer` }, own: policy(allow("*", "*")) },
  { id: "server", name: "The web server", what: "has a role of its own", they: "the web server", who: { kind: "role", account: SHOP, arn: `arn:aws:iam::${SHOP}:role/shop-web` }, own: policy(allow(["s3:GetObject", "s3:PutObject"], ORDERS)) },
  { id: "books", name: "The bookkeepers", what: "another company, with its own account", they: "the bookkeepers", who: { kind: "role", account: BOOKS, arn: `arn:aws:iam::${BOOKS}:role/reports` }, own: policy(allow("s3:GetObject", ORDERS)) },
  { id: "first", name: "The first user", what: "opened the account (root)", they: "the first user", who: { kind: "root", account: SHOP, arn: `arn:aws:iam::${SHOP}:root` }, own: null }
];
export const ASKS = [
  { id: "read", name: "Read an order", does: "read an order", action: "s3:GetObject", on: "arn:aws:s3:::shop-orders/10492.json", file: true },
  { id: "wipe", name: "Delete an order", does: "delete an order", action: "s3:DeleteObject", on: "arn:aws:s3:::shop-orders/10492.json", file: true },
  { id: "rights", name: "Hand out rights", does: "hand out rights", action: "iam:AttachRolePolicy", on: `arn:aws:iam::${SHOP}:role/developer` },
  { id: "log", name: "Stop the log", does: "stop the log", action: "cloudtrail:StopLogging", on: `arn:aws:cloudtrail:eu-west-2:${SHOP}:trail/shop` }
];
/** The policies that can be switched on, and the gate that each one belongs to. */
export const SWITCHES = [
  { id: "limit", at: "limits", name: "Nobody stops the log" },
  { id: "share", at: "thing", name: "The bookkeepers may read" },
  { id: "keep", at: "thing", name: "Nobody deletes an order" },
  { id: "ceiling", at: "ceiling", name: "Developers: files and servers" }
];
export const GATES = [
  { id: "limits", name: "The company's limits", what: "for all its accounts" },
  { id: "thing", name: "The bucket's own policy", what: "on the orders themselves" },
  { id: "own", name: "Their own policy", what: "what they were given" },
  { id: "ceiling", name: "Their ceiling", what: "the most it can come to" }
];
export const PERSON = Object.fromEntries(PEOPLE.map((one) => [one.id, one])), ASK = Object.fromEntries(ASKS.map((one) => [one.id, one]));

/** The policies as they stand, for one person and one request. Only the orders have a policy of their own. */
export const papers = (who, what, on) => {
  const share = { Effect: "Allow", Principal: { AWS: PERSON.books.who.arn }, Action: "s3:GetObject", Resource: ORDERS }, keep = { Effect: "Deny", Principal: "*", Action: "s3:DeleteObject", Resource: ORDERS }, thing = [on.has("share") && share, on.has("keep") && keep].filter(Boolean);
  return {
    limits: on.has("limit") ? policy(allow("*", "*"), deny(["cloudtrail:StopLogging", "cloudtrail:DeleteTrail"], "*")) : null,
    thing: ASK[what].file && thing.length ? policy(...thing) : null,
    own: PERSON[who].own, ceiling: who === "dev" && on.has("ceiling") ? policy(allow(["s3:*", "ec2:*"], "*")) : null
  };
};
export const ask = (who, what, on) => decide({ who: PERSON[who].who, action: ASK[what].action, on: ASK[what].on, owner: SHOP }, papers(who, what, on));

/** What each gate says to this request, in a word or two, and whether the request gets past it. */
export const gates = (who, what, on) => {
  const got = ask(who, what, on), order = GATES.map((one) => one.id), stop = got.allowed ? 9 : order.indexOf(got.by), away = PERSON[who].who.account !== SHOP;
  const none = { limits: away ? "Does not reach them" : "No limit set", own: "Needs none", ceiling: who === "dev" ? "None set" : "Has none" };
  return order.map((id, k) => {
    const says = got.gates[id], by = got.allowed && got.by === "thing" && id !== "thing" && says === "nothing";
    return { id, says, words: says === "no" ? "Says no" : says === "yes" ? (id === "limits" || id === "ceiling" ? "Within it" : "Says yes") : says === "nothing" ? (id === "ceiling" ? "Not in it" : !ASK[what].file && id === "thing" ? "Has none" : "Says nothing") : none[id], past: k < stop, stops: k === stop, settles: got.by === id, skipped: by };
  });
};
/** The answer in one line, and why. */
export const words = (who, what, on) => {
  const got = ask(who, what, on), one = PERSON[who], does = ASK[what].does, title = `${got.allowed ? "Allowed" : "Refused"}: ${one.they} ${got.allowed ? "may" : "may not"} ${does}`;
  const no = { limits: "The company above says no, for every account it has.", thing: "The bucket's own policy says no.", own: "Their own policy says no.", ceiling: "The ceiling says no." };
  const say = {
    no: `${no[got.by]} One no is enough, whatever the others say.${who === "first" && got.by === "thing" ? " The first user can still take that policy away again, as nothing on a bucket can lock its owner out." : who === "first" ? " Only a limit from above can hold the first user back." : ""}`,
    nobody: "Nobody has said no, but nobody has said yes either. That is a no.",
    beyond: "Their own policy says yes to everything, but this is not under the ceiling. A ceiling gives nothing. It only says how far a yes can go.",
    first: "The first user needs no yes from anybody. That is why it should stay locked away, with no keys, and be used for almost nothing.",
    given: "The bucket names them itself, and inside one account that is enough.",
    yes: got.gates.thing === "nothing" && !ASK[what].file ? "Their own policy says yes, and nothing says no." : "Their own policy says yes, and nothing says no. The bucket does not have to agree, as both are in the same account.",
    both: got.allowed ? "They come from another account, so both sides have to say yes: their own company, and the bucket. Both have." : got.by === "thing" ? (ASK[what].file ? `They come from another account, so both sides have to say yes. ${got.gates.own === "yes" ? "Their own company has, and the bucket has not." : "Neither has."}` : "They come from another account, and nothing in this one has said yes to them.") : "They come from another account, so both sides have to say yes. The bucket has, and their own company has not."
  }[got.why];
  const risk = got.allowed && who === "dev" && what === "rights" ? " Whoever can hand out rights can have all of them, so this is the one to guard." : "";
  return { title, say: say + risk };
};
/** The policy at a gate as it is written, one piece for each statement, and the piece that settled it. */
export const written = (who, what, on, gate) => {
  const paper = papers(who, what, on)[gate], got = ask(who, what, on); if (!paper || (gate === "limits" && got.gates.limits === "none")) return null;
  return paper.Statement.map((one, k) => ({ text: JSON.stringify(one, null, 2), here: got.at[gate] === k }));
};
/** What a gate without a policy means. */
export const empty = (who, what, gate) => ({ limits: PERSON[who].who.account === SHOP ? "The company above has set no limit for this account. Amazon calls these service control policies." : "A limit binds the people in your own accounts. The bookkeepers are in somebody else's, so yours does not reach them.", thing: ASK[what].file ? "The bucket has no policy of its own, so it leaves the matter to the others." : "Only things that other accounts may be let into have a policy of their own. There is none here.", own: "The first user has no policy, and needs none. It may do everything.", ceiling: who === "dev" ? "No ceiling has been set, so their own policy counts in full. Amazon calls it a permissions boundary." : "There is a ceiling only for the developers here." })[gate];
