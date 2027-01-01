import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asLines, copyAfter, covered, fits, growth, hasStar, readPolicy, since, unpack } from "../../cloud/drift.js";
import { blocksOf, layOut, placeOf, squareAt } from "../../cloud/field.js";

/*
 * The cloud (/cloud/): what a policy allows, and how much of it is newer than the policy. Every
 * policy is counted again with a second way of matching, written without the page's, and both are
 * held against the count that came with the data. Then the patterns, reading what somebody typed,
 * where the squares go, and the page itself. Run `node tests/cloud/run.mjs`. It asks nobody anything.
 */
let count = 0;
const ok = (value, note) => { assert.ok(value, note); count += 1; };
const same = (a, b, note) => { assert.deepEqual(a, b, note); count += 1; };
const file = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const json = (path) => JSON.parse(file(path));

const data = json("cloud/actions.json"), first = json("cloud/first.json"), { policies, attachable } = json("cloud/policies.json"), { reading } = json("cloud/reading.json");
const actions = unpack(data), { dates } = data;

// The list: every action once, each with a copy that it was first seen in.
same([...dates].sort(), dates, "the copies are in order");
same(new Set(dates).size, dates.length, "one copy to a day");
same(new Set(actions.map((one) => one.name.toLowerCase())).size, actions.length, "every action is there once");
ok(actions.every((one) => one.first >= 0 && one.first < dates.length && "rwpu".includes(one.level) && /^[a-z0-9-]+:[A-Za-z0-9-]+$/.test(one.name)), "every action has a copy and a level");
same(data.totals.length, dates.length);
same(data.totals.at(-1), actions.length, "the last copy is the list as it is now");
const grew = growth(actions, dates.length);
ok(grew.every((many, k) => many <= data.totals[k] && (!k || many >= grew[k - 1])), "what is left of each copy is no more than it held");
for (const [service, packed] of Object.entries(first.services)) same(packed, data.services[service], `${service} is the same in both files`);
same([first.dates, first.totals, first.measured], [dates, data.totals, data.measured]);

// A second way of matching, one letter at a time, with no regular expressions.
const glob = (pattern, name) => {
  let p = 0, k = 0, star = -1, from = 0;
  while (k < name.length) {
    if (p < pattern.length && (pattern[p] === "?" || (pattern[p] !== "*" && pattern[p] === name[k]))) { p += 1; k += 1; }
    else if (pattern[p] === "*") { star = p; from = k; p += 1; }
    else if (star >= 0) { p = star + 1; from += 1; k = from; }
    else return false;
  }
  while (pattern[p] === "*") p += 1;
  return p === pattern.length;
};
const lower = actions.map((one) => one.name.toLowerCase());
const marked = (patterns) => {
  const on = new Uint8Array(lower.length);
  for (const pattern of patterns.map((one) => one.toLowerCase())) for (let k = 0; k < lower.length; k += 1) if (!on[k] && glob(pattern, lower[k])) on[k] = 1;
  return on;
};
same([glob("a*c", "abbc"), glob("a*c", "abcb"), glob("*", ""), glob("a?c", "abc"), glob("a?c", "ac"), glob("*b*b", "abab"), glob("*b*b", "aba")], [true, false, true, true, false, true, false]);
ok(policies.length === 352 && attachable > policies.length, "how many have grown");
for (const one of policies) {
  const mine = covered(actions, readPolicy(asLines(one))), fresh = since(mine, copyAfter(dates, one.edited));
  const allow = marked(one.allow), outs = (one.except ?? []).map(marked), deny = marked(one.deny ?? []);
  const theirs = actions.filter((_, k) => (allow[k] || outs.some((out) => !out[k])) && !deny[k]);
  same(mine.length, one.now, `${one.name} allows ${one.now}`);
  same(theirs.length, one.now, `${one.name}, counted the other way`);
  ok(mine.every((action, k) => action === theirs[k]), `${one.name}: the very same actions`);
  const born = dates.findIndex((day) => day >= one.edited), limit = born < 0 ? dates.length - 1 : born;
  same([fresh.length, theirs.filter((action) => action.first > limit).length], [one.new, one.new], `${one.name} has gained ${one.new}`);
  ok(one.new > 0 && /^v\d+$/.test(one.version) && one.edited <= data.measured, one.name);
  // What is new came in through a star or an exception, because a name written out was there to be written.
  const typed = new Set(one.allow.filter((name) => !hasStar(name)).map((name) => name.toLowerCase()));
  same(fresh.filter((action) => !typed.has(action.name.toLowerCase())).length, one.byStar ?? one.new, `${one.name}: what its wording let in`);
}
same(new Set(policies.map((one) => one.name)).size, policies.length, "no policy twice");

// A policy written today has gained nothing, and the earlier it was written the more it has.
const all = covered(actions, readPolicy("*"));
same(all.length, actions.length, "a star is everything");
same(since(all, copyAfter(dates, "2099-01-01")).length, 0);
ok(dates.every((day, k) => !k || since(all, copyAfter(dates, day)).length <= since(all, copyAfter(dates, dates[k - 1])).length), "growth only goes one way");
same([copyAfter(dates, "2000-01-01"), copyAfter(dates, dates[3]), copyAfter(["2020-01-01", "2020-03-01"], "2020-01-02")], [0, 3, 1], "the first copy on or after a day");

// The patterns, as Amazon matches them.
for (const [pattern, name, want] of [["ec2:*", "ec2:RunInstances", true], ["EC2:run*", "ec2:RunInstances", true], ["ec2:*", "ec2-instance-connect:OpenTunnel", false], ["ec2*", "ec2-instance-connect:OpenTunnel", true], ["s3:Get?bject", "s3:GetObject", true], ["s3:Get?", "s3:Get", false], ["s3:GetObject", "s3:GetObjectAcl", false], ["s3:*Object", "s3:GetObjectAcl", false], ["*", "iam:PassRole", true], ["*:Get*", "s3:GetObject", true]]) {
  same(fits(pattern)(name), want, `${pattern} and ${name}`);
  same(glob(pattern.toLowerCase(), name.toLowerCase()), want, `${pattern} and ${name}, the other way`);
}
const some = ["s3:GetObject", "s3:PutObject", "iam:PassRole", "ec2:RunInstances"].map((name) => ({ name, service: name.split(":")[0], first: 0 }));
const names = (text) => covered(some, readPolicy(text)).map((one) => one.name);
same(names("not iam:*"), ["s3:GetObject", "s3:PutObject", "ec2:RunInstances"], "everything except");
same(names("not iam:*\nnot s3:*"), ["ec2:RunInstances"], "one exception with two families");
same(names("*\ndeny s3:put*"), ["s3:GetObject", "iam:PassRole", "ec2:RunInstances"], "a refusal wins");
same(names("not iam:*\niam:PassRole").length, 4, "what an exception leaves out can be allowed by name");

// What somebody typed or pasted.
ok(actions.every((one) => readPolicy(one.name).any?.[0] === one.name), "every action can be typed");
const wrong = (text, about) => { const read = readPolicy(text); ok(read.wrong && about.test(read.wrong), `${String(text).slice(0, 40)}: ${read.wrong}`); };
wrong("", /Write a pattern/);
wrong("   \n ", /Write a pattern/);
wrong("ec2 run", /is not an action/);
wrong("RunInstances", /is not an action/);
wrong("deny s3:*", /only takes things away/);
wrong("{\"Statement\":", /not complete JSON/);
wrong("{}", /no statement/);
wrong("[]", /no statement/);
wrong("{\"Statement\":[null,{\"Effect\":\"Maybe\",\"Action\":\"s3:*\"}]}", /no statement/);
wrong("{\"Effect\":\"Allow\",\"Action\":[5]}", /is not an action/);
wrong("x".repeat(200_001), /too long/);
for (const key of ["AKIA" + "ABCDEFGHIJKLMNOP", "ASIA" + "ABCDEFGHIJKLMNOP", "aws_secret_" + "access_key = x", "-----BEGIN RSA PRIVATE " + "KEY-----"]) wrong(key, /looks like a key/);
same(readPolicy(" 'ec2:*', \"s3:Get*\"\n").any, ["ec2:*", "s3:Get*"], "quotes and commas are let go");
const pasted = (statement) => readPolicy(JSON.stringify({ Version: "2012-10-17", Statement: statement }));
const flat = pasted([{ Effect: "Allow", Action: "s3:*", Resource: "*" }, { Effect: "Deny", Action: ["s3:Delete*"], Resource: "*" }]);
same([flat.effect, flat.any, flat.minus, flat.notes], ["Allow", ["s3:*"], ["s3:Delete*"], []], "a flat refusal comes off");
const sometimes = pasted([{ Effect: "Allow", Action: "s3:*", Resource: "*", Condition: {} }, { Effect: "Deny", Action: "s3:Delete*", Resource: "arn:aws:s3:::amzn-s3-demo-bucket" }]);
same([sometimes.minus, sometimes.notes.length], [[], 2], "what only holds sometimes is said, and not counted");
same(pasted({ Effect: "Deny", NotAction: "iam:*", Resource: "*" }), { effect: "Deny", any: [], except: [["iam:*"]], minus: [], notes: [] }, "a policy that only refuses");
const two = pasted([{ Effect: "Allow", NotAction: ["iam:*"], Resource: "*" }, { Effect: "Allow", NotAction: ["s3:*"], Resource: "*" }]);
same(covered(some, two).length, 4, "two exceptions each let in what the other leaves out");
same(readPolicy("{\"PolicyVersion\":{\"Document\":{\"Statement\":{\"Effect\":\"Allow\",\"Action\":\"s3:*\"}}}}").any, ["s3:*"], "as Amazon's own tool prints it");

// Where the squares go: each has a place of its own, pointing at it finds it, and they all fit.
for (const [text, width, height] of [["ec2:*", 720, 540], ["ec2:*\ncloudwatch:*\nautoscaling:*\nelasticloadbalancing:*", 720, 540], ["*", 720, 540], ["*", 328, 460], ["s3:GetObject", 300, 460], ["not iam:*", 1100, 540]]) {
  const mine = covered(actions, readPolicy(text)), laid = layOut(blocksOf(mine), width, height), taken = new Set();
  for (const block of laid.blocks) block.actions.forEach((one, k) => {
    const [x, y] = placeOf(laid, block, k);
    if (squareAt(laid, x + laid.side / 2, y + laid.side / 2) !== one || x + laid.side > width || y + laid.side > laid.height) throw new Error(`${one.name} is not where it is drawn`);
    taken.add(`${x} ${y}`);
  });
  same(taken.size, mine.length, `${text} at ${width}: a square each`);
  ok(laid.blocks.every((block) => block.actions.every((one, k) => !k || one.first >= block.actions[k - 1].first)), `${text}: the oldest first`);
  ok(laid.height <= height || laid.pitch <= 3, `${text} at ${width} fits`);
}
same([squareAt(layOut(blocksOf(some), 300, 300), -5, 40), squareAt(layOut(blocksOf(some), 300, 300), 5, 2)], [null, null], "nothing is there to point at");

// The page: every link into it lands, every policy it names was counted, and nothing unsafe or stale is left.
const page = file("cloud/index.html"), script = file("cloud/cloud-page.js"), entries = json("cloud/index.json").entries;
const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((one) => one[1]);
same(new Set(ids).size, ids.length, "every id is used once");
for (const { href } of entries) ok(!href.includes("#") || ids.includes(href.split("#")[1]), `${href} is on the page`);
for (const [, id] of script.matchAll(/\$\("([a-z-]+)"\)/g)) ok(ids.includes(id), `the script's #${id} is on the page`);
for (const [, name] of page.matchAll(/data-policy="([^"]+)"/g)) ok(policies.some((one) => one.name === name), `${name} was counted`);
for (const id of ids) ok(!policies.some((one) => one.name === id), `#${id} is not also a policy`);
const box = /<textarea id="patterns"[^>]*>([^<]*)</.exec(page)[1], start = policies.find((one) => one.name === /id="name" list="names" value="([^"]+)"/.exec(page)[1]);
same(box, asLines(start), "the box starts with the policy that it names");
same(covered(unpack(first), readPolicy(box)).length, start.now, "the small file is enough for the first policy");
same([...page.matchAll(/<circle class="is-policy/g)].length, policies.length, "a dot for each policy");
ok(reading.length === dates.length && reading.every(([day], k) => day === dates[k]), "the second chart has every copy");
const files = ["cloud/drift.js", "cloud/field.js"].map(file);
const tokens = new Set([page, script].flatMap((text) => [...text.matchAll(/(?:cloud\.css|cloud-page\.js|drift\.js|field\.js)\?v=(\w+)/g)].map((one) => one[1])));
same(tokens.size, 1, "one token for all its files");
ok(!/innerHTML|insertAdjacentHTML|outerHTML|eval\(/.test(script), "what is typed is only ever set as text");
ok(!/https?:\/\/(?!www\.w3\.org)/.test(script), "the script asks nobody else");
for (const text of [page, script, ...files, JSON.stringify(entries)]) ok(!/[\u2013\u2014]/.test(text), "no long dashes");
ok(/Parliament/.test(file("cloud/licences.txt")) && /MIT License/.test(file("cloud/licences.txt")), "the licences are kept with the counts");
console.log(`The cloud: ${count} checks on ${policies.length} policies and ${actions.length} actions pass.`);
