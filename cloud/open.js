// The cloud (/cloud/): how things are left open. There are three of them: a file, a database and
// a role for a supplier. Somebody tries to get at each in a few ways, and each guard is asked in
// turn. Who gets through is worked out from what the guards really check, so none of it is
// written in. No page in here, so tests/cloud/run.mjs can check every combination.
import { decide } from "./policy.js?v=cl3";
import { SHOP, policy } from "./rights.js?v=cl3";

const TOOL = "444455556666", STRANGER = "123456789012", NUMBER = "shop-7f3a", OFFICE = "198.51.100.0/24";
const everybody = (name) => decide({ who: { kind: "anybody" }, action: "s3:GetObject", on: "arn:aws:s3:::shop-orders/10492.json", owner: SHOP }, { thing: name }).allowed;
const PUBLIC = policy({ Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: "arn:aws:s3:::shop-orders/*" });

/* Each guard has pass(how, on): does it let this try through? It is asked only while it is on, or if it always is. */
const FILE = {
  id: "file", name: "A file", what: "one order, in a bucket", end: "The order",
  tries: [
    { id: "policy", short: "The bucket says so", name: "The bucket's policy lets everybody read", bad: true, say: "Somebody wanted to share one picture, and wrote a policy that gives every file to the world. Programs look for buckets like that all day.", door: "policy", signed: false },
    { id: "list", short: "The file says so", name: "The file carries a list that lets everybody read", bad: true, say: "An older way of sharing. Each file has a small list of its own, and a program that puts files there can set it to everybody without anyone seeing.", door: "list", signed: false },
    { id: "link", short: "A signed link", name: "Somebody passed on a signed link", bad: true, say: "A signed link opens one file for whoever holds it. It works until it runs out, in a mail, a chat or a search engine as well.", door: "link", signed: true }
  ],
  guards: [
    { id: "block", name: "Block Public Access", what: "on for every new bucket since April 2023", pass: (how) => how.door === "link" || !everybody(PUBLIC) },
    { id: "lists", name: "No lists on files", what: "the same, since April 2023", pass: (how) => how.door !== "list" },
    { id: "short", name: "Links that last minutes", what: "one can last up to 7 days", pass: (how) => how.door !== "link" },
    { id: "key", name: "Locked with your own key", what: "it opens only for a request that is signed", pass: (how) => how.signed },
    { id: "plain", name: "Encrypted", what: "every new file is, since January 2023", always: true, pass: () => true, note: "It opens for anybody who may read" }
  ],
  starts: [["new", "A new bucket", ["block", "lists"]], ["old", "One from before April 2023", []]],
  written: (on) => [
    ["The bucket's policy", JSON.stringify(PUBLIC.Statement[0])], ["Block Public Access", on.has("block") ? "On, all four settings" : "Off"], ["Object Ownership", on.has("lists") ? "Bucket owner enforced, so lists do nothing" : "Object writer, so lists count"], ["Encryption", on.has("key") ? "SSE-KMS, with a key of your own" : "SSE-S3, with Amazon's key"]
  ]
};
const BASE = {
  id: "database", name: "A database", what: "the shop's customers", end: "The customers",
  tries: [
    { id: "shop", short: "The website", name: "The website looks up a customer", bad: false, say: "This is what it is there for. Whatever you shut, this has to go on working.", from: "website", to: "port" },
    { id: "straight", short: "Straight at it", name: "A stranger knocks at the database itself", bad: true, say: "Programs try every address on the internet, all day long, so it is soon found. Then it is one guessed password, or one flaw, away.", from: "internet", to: "port" },
    { id: "copy", short: "A copy of its disk", name: "A copy of its disk was shared with everybody", bad: true, say: "Every copy is a whole database. If it is marked public, anybody with an account can make a disk from it and read it at home, and the database never knows.", from: "internet", to: "copy" }
  ],
  guards: [
    { id: "address", name: "No public address", what: "it has one only inside your network", pass: (how) => how.to !== "port" || how.from === "website" },
    { id: "wall", name: "Only the website may knock", what: "its own firewall, called a security group", pass: (how) => how.to !== "port" || how.from === "website" },
    { id: "copies", name: "No public copies", what: "one switch for each region", pass: (how) => how.to !== "copy" },
    { id: "key", name: "Locked with your own key", what: "a locked copy cannot be made public", pass: (how) => how.to !== "copy" },
    { id: "password", name: "A password", what: "the last thing in the way", always: true, covers: (how) => how.to === "port", pass: () => true, note: "It opens for anybody who has it, or guesses it" }
  ],
  starts: [["care", "Set up with care", ["address", "wall", "copies", "key"]], ["hurry", "Set up in a hurry", []]],
  written: (on) => [
    ["Public access", on.has("address") ? "No" : "Yes"], ["Who may knock (port 5432)", on.has("wall") ? "sg-website" : "0.0.0.0/0, which is everybody"], ["Public copies of disks", on.has("copies") ? "Blocked" : "Allowed"], ["Encryption", on.has("key") ? "On, with a key of your own" : "Off"]
  ]
};
const TRUST = (on) => {
  const Condition = { ...(on.has("number") && { StringEquals: { "sts:ExternalId": NUMBER } }), ...(on.has("place") && { IpAddress: { "aws:SourceIp": OFFICE } }) };
  return policy({ Effect: "Allow", Principal: on.has("name") ? { AWS: TOOL } : "*", Action: "sts:AssumeRole", ...(Object.keys(Condition).length && { Condition }) });
};
/** Would the role's own policy let them become it? Another company needs a yes from its own side too, and it gives itself one. */
const becomes = (how, on) => decide({ who: { kind: "role", account: how.account, arn: `arn:aws:iam::${how.account}:role/tool` }, action: "sts:AssumeRole", on: "*", owner: SHOP, context: { "aws:SourceIp": how.address, ...(how.number && { "sts:ExternalId": how.number }) } }, { thing: TRUST(on), own: policy({ Effect: "Allow", Action: "sts:AssumeRole", Resource: "*" }) }).allowed;
const ROLE = {
  id: "supplier", name: "A way in for a supplier", what: "a role that they can become", end: "What the role may do",
  tries: [
    { id: "work", short: "The supplier", name: "The supplier does its work", bad: false, say: "It adds up your bills, so it has to get in. You made a role for it, and it becomes that role each time.", account: TOOL, number: NUMBER, address: "198.51.100.20" },
    { id: "stranger", short: "A stranger", name: "Somebody you never heard of", bad: true, say: "The name of a role is not a secret. If it lets in everybody, anybody with an account of their own can become it.", account: STRANGER, address: "203.0.113.99" },
    { id: "other", short: "Another customer", name: "Another customer of the same supplier", bad: true, say: "They sign up with the same supplier, and give your role's name as if it were theirs. The supplier means no harm, and opens your account for them.", account: TOOL, number: "other-19c2", address: "198.51.100.20" },
    { id: "inside", short: "A thief at theirs", name: "Somebody breaks into the supplier", bad: true, say: "The thief has the supplier's own keys, and the numbers too. In October 2026 data was taken from dozens of Qubole's customers like this. Most of the roles were no longer in use.", account: TOOL, number: NUMBER, address: "203.0.113.99" }
  ],
  guards: [
    { id: "name", name: "Only their account", what: "named in the role's policy", pass: (how) => becomes(how, new Set(["name"])) },
    { id: "number", name: "Ask for a number", what: "one for each customer, called an external ID", pass: (how) => becomes(how, new Set(["number"])) },
    { id: "place", name: "Only from their addresses", what: "the ones they told you", pass: (how) => becomes(how, new Set(["place"])) },
    { id: "gone", name: "Taken away after the work", what: "the role is deleted", pass: () => false }
  ],
  starts: [["care", "Set up with care", ["name", "number", "place"]], ["hurry", "Set up in a hurry", []]],
  written: (on) => (on.has("gone") ? [["The role", "There is none any more"]] : [["Who may become the role", JSON.stringify(TRUST(on).Statement[0])]])
};
export const THINGS = [FILE, BASE, ROLE], THING = Object.fromEntries(THINGS.map((one) => [one.id, one]));

/** One try, guard by guard: does the guard have a say, would it stop it, and where does the try end? */
export const follow = (thing, id, on) => {
  const { guards, tries } = THING[thing], how = tries.find((one) => one.id === id); let stop = null;
  const steps = guards.map((guard) => { const could = !guard.always && !guard.pass(how, on), is = Boolean(guard.always) || on.has(guard.id), stops = could && is && !stop, before = stop; if (stops) stop = guard.id; return { id: guard.id, could, is, stops, reached: !before, covers: guard.always ? (guard.covers ? guard.covers(how) : true) : could }; });
  return { ...how, steps, stop, gets: !stop };
};
export const play = (thing, on) => THING[thing].tries.map((one) => follow(thing, one.id, on));

const count = ["Nobody", "One of them", "Two of them", "Three of them"];
export const verdict = (thing, on) => {
  const all = play(thing, on), bad = all.filter((one) => one.bad && one.gets), good = all.find((one) => !one.bad), total = all.filter((one) => one.bad).length, works = !good || good.gets;
  if (thing === "supplier" && on.has("gone")) return { title: "Nobody can become it, and nobody has to", say: "The work is done, so the best guard is that there is nothing left to guard. Look once a month for roles that nobody has used.", open: 0, works };
  const title = bad.length === total ? { file: "All three ways are open", database: "Both ways are open", supplier: "All three get in" }[thing] : !bad.length ? { file: "No way is open", database: "Only the website gets in", supplier: "Only the supplier gets in" }[thing] : thing === "supplier" ? `${count[bad.length]} still ${bad.length === 1 ? "gets" : "get"} in` : `${bad.length === 1 ? "One way is" : "Two ways are"} still open`;
  const say = bad.length ? { file: bad.some((one) => one.id === "link") && bad.length === 1 ? "Nothing on the bucket stops a signed link, not even the block on public access: whoever signed it was allowed to read. What ends one is time, or turning off the key that signed it." : "Encryption does not help here. It guards the disks, and the store opens each file by itself for whoever may read it.", database: bad.length === 1 && bad[0].id === "copy" ? "The database itself is well shut. A copy of its disk has none of that around it." : "Nothing between the internet and your customers but a password.", supplier: bad.length === 1 && bad[0].id === "inside" ? "They come as the supplier, with the right number. Only where they come from gives them away." : bad.some((one) => one.id === "stranger") ? "The role asks nothing that a stranger could not answer." : "The supplier's own computers ask, so the name and the address are right. Only a number that belongs to you tells the customers apart." }[thing] : { file: "Each of the three mistakes is still there, and none of them matters any more.", database: "Everything that you shut was shut to strangers only. The shop has not noticed.", supplier: "Three checks, and each of them stops somebody whom the others let by." }[thing];
  return { title, say, open: bad.length, works };
};
/** What a try ends in, in a few words. */
export const ends = (thing, one) => { if (one.gets) return one.bad ? { file: "Anybody can read it", database: one.id === "copy" ? "Anybody can copy it" : "Only a password is left", supplier: "They are in" }[thing] : "It works"; const guard = THING[thing].guards.find((g) => g.id === one.stop); return `Stopped by "${guard.name}"`; };
