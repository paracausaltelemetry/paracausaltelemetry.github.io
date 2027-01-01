// The cloud (/cloud/): what a stolen key opens, and what ends it. Whoever holds a key may do what
// its owner may, and may become others. Which of the seven things that opens is asked of
// decide() in policy.js, one by one. Then what the thief has by then, how long each of those
// works, and which of your steps ends it. No page in here, so tests/cloud/run.mjs can check it.
import { decide } from "./policy.js?v=cl3";
import { COPIES, SHOP, policy } from "./rights.js?v=cl3";

const role = (name) => `arn:aws:iam::${SHOP}:role/${name}`, allow = (Action, Resource) => ({ Effect: "Allow", Action, Resource });
const WHO = {
  build: { name: "The release tool", what: "puts new versions online", kind: "user", arn: `arn:aws:iam::${SHOP}:user/build-bot`, wide: policy(allow("s3:PutObject", "arn:aws:s3:::shop-pictures/*"), allow(["ec2:RunInstances", "iam:PassRole"], "*")), tight: policy(allow("s3:PutObject", "arn:aws:s3:::shop-pictures/*")) },
  web: { name: "The website's role", what: "serves the shop", kind: "role", arn: role("shop-web"), servers: true, wide: policy(allow("s3:*", "*"), allow("secretsmanager:GetSecretValue", "*")), tight: policy(allow(["s3:GetObject", "s3:PutObject"], "arn:aws:s3:::shop-orders/*"), allow("secretsmanager:GetSecretValue", "*")) },
  dev: { name: "A developer's role", what: "writes the shop", kind: "role", arn: role("developer"), wide: policy(allow("*", "*")), tight: policy(allow("s3:*", "arn:aws:s3:::shop-pictures/*"), allow("ec2:Describe*", "*")) },
  admin: { name: "An old role that may do anything", what: "made for a server, years ago", kind: "role", arn: role("admin"), servers: true, wide: policy(allow("*", "*")), tight: policy(allow("*", "*")) }
};
export const THINGS = [
  { id: "pictures", name: "The website's files", what: "change them", action: "s3:PutObject", on: "arn:aws:s3:::shop-pictures/front.jpg" },
  { id: "servers", name: "New servers", what: "start them, on your bill", action: "ec2:RunInstances", on: "*" },
  { id: "orders", name: "Every order", what: "read them", action: "s3:GetObject", on: "arn:aws:s3:::shop-orders/10492.json" },
  { id: "password", name: "The database's password", what: "read it", action: "secretsmanager:GetSecretValue", on: `arn:aws:secretsmanager:eu-west-2:${SHOP}:secret:shop-db-a1b2c3` },
  { id: "copies", name: "The copies", what: "delete them", action: "s3:DeleteObject", on: "arn:aws:s3:::shop-copies/2026-12.tar" },
  { id: "people", name: "New users", what: "make them, and come back later", action: "iam:CreateUser", on: `arn:aws:iam::${SHOP}:user/support2` },
  { id: "log", name: "The log", what: "stop it", action: "cloudtrail:StopLogging", on: `arn:aws:cloudtrail:eu-west-2:${SHOP}:trail/shop` }
];
export const STARTS = [
  { id: "code", with: "with the key itself", name: "A key left in code", what: "it never runs out", who: "build", title: "A key left in code", say: "Somebody put it into a file, and the file went to a site where code is shared. It belongs to the release tool." },
  { id: "server", with: "with those keys", name: "The web server's own keys", what: "they last about six hours", who: "web", title: "The web server's own keys", say: "Every server in the cloud can ask for the keys of its role, at one address that only it can reach. A flaw in the website made it ask, and pass on the answer." },
  { id: "laptop", with: "with the sign-in", name: "A developer's sign-in", what: "copied from a laptop", who: "dev", title: "A developer's sign-in", say: "A harmful program copied it from the browser. No password was needed, and no second step." }
];
export const SWITCHES = [
  { id: "tight", name: "Each may do only what it needs", what: "and no more" },
  { id: "pass", name: "Only the website's role can be handed on", what: "to a new server" },
  { id: "away", name: "The copies are in another account", what: "with other people in charge" },
  { id: "limit", name: "Nobody stops the log", what: "a limit from the company above" }
];
export const START = Object.fromEntries(STARTS.map((one) => [one.id, one]));

/* ---------- what it opens ---------- */
const limits = (on) => policy(allow("*", "*"), ...(on.has("limit") ? [{ Effect: "Deny", Action: ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail"], Resource: "*" }] : []), ...(on.has("pass") ? [{ Effect: "Deny", Action: "iam:PassRole", NotResource: WHO.web.arn }] : []));
const may = (id, action, thing, on, owner = SHOP) => decide({ who: { kind: WHO[id].kind, account: SHOP, arn: WHO[id].arn }, action, on: thing, owner }, { limits: limits(on), own: WHO[id][on.has("tight") ? "tight" : "wide"] }).allowed;
/** Whoever may start a server and hand it a role can act as that role. Only some roles were made for servers. */
const becomes = (id, on) => Object.keys(WHO).filter((next) => next !== id && WHO[next].servers && may(id, "iam:PassRole", WHO[next].arn, on) && may(id, "ec2:RunInstances", "*", on));
const open = (id, on) => THINGS.filter((thing) => may(id, thing.action, thing.on, on, thing.id === "copies" && on.has("away") ? COPIES : SHOP)).map((thing) => thing.id);
/** Who the thief is to begin with, who they become, and who opens what first. A step is only worth it if it opens something more. */
export const reach = (start, on) => {
  const first = START[start].who, mine = open(first, on), by = Object.fromEntries(mine.map((id) => [id, first])), more = becomes(first, on).map((id) => ({ id, opens: open(id, on).filter((one) => !by[one]) })).filter((one) => one.opens.length).sort((a, b) => b.opens.length - a.opens.length), steps = [];
  for (const one of more) { const fresh = one.opens.filter((id) => !by[id]); if (!fresh.length) continue; steps.push(one.id); for (const id of fresh) by[id] = one.id; }
  return { first, steps, by, open: THINGS.filter((one) => by[one.id]).map((one) => one.id), mine };
};
export const person = (id) => ({ name: WHO[id].name, what: WHO[id].what });

const MANY = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six", "All seven"];
export const opens = (start, on) => {
  const got = reach(start, on), many = got.open.length, title = many === 7 ? "All seven are open" : `${MANY[many]} of the seven ${many === 1 ? "is" : "are"} open`;
  const why = got.steps.includes("admin") ? `The key itself opens ${got.mine.length === 1 ? "one" : MANY[got.mine.length].toLowerCase()} of them. But it may start a server and hand it any role there is, so it picks the strongest, and acts as that.`
    : got.steps.includes("web") ? "It can only hand on the website's role now. But that is still a role, and it opens what the website opens."
      : start === "code" ? "It can put new files on the website, which is its work, and nothing else. That is bad enough, but it ends there."
        : start === "server" ? (on.has("tight") ? "The website needs the orders and the password, so whoever acts as the website has them. What is left is to close the hole." : "Somebody gave the website every right on every bucket, as that was quicker. So it can read all of them, and delete the copies.")
          : on.has("tight") ? "A developer does not need the customers to write a shop. What is left can be put back from the last version." : "Developers were given every right there is, as nobody knew what they would need.";
  return { title, say: why, many };
};

/* ---------- what ends it ---------- */
const NEVER = Infinity;
export const STEPS = {
  code: [["password", "Change the password"], ["off", "Turn off the key"], ["refuse", "Refuse the user everything"], ["revoke", "End the role's sessions"], ["clean", "Remove what they made"]],
  server: [["stop", "Turn the server off"], ["revoke", "End the role's sessions"], ["mend", "Close the hole in the website"]],
  laptop: [["wipe", "Wipe the laptop"], ["signin", "End their sign-in"], ["revoke", "End the role's sessions"], ["clean", "Remove what they made"]]
};
/** What the thief holds by the time you notice, how many hours each goes on, and what ends it. */
export const holds = (start, on) => {
  const got = reach(start, on), made = got.open.includes("people") && { id: "user", name: "A new user that they made", hours: NEVER, ends: ["clean"], why: "It has a key of its own. Nothing that you do to the stolen one touches it." };
  const all = {
    code: [
      { id: "key", name: "The key", hours: NEVER, ends: ["off", "refuse"], why: "A key like this works until somebody turns it off. A password has nothing to do with it." },
      { id: "session", name: "A session made with the key", hours: 36, ends: ["refuse"], why: "It lasts up to 36 hours, with the key or without. It may do what the user may, so refuse the user everything." },
      ...(got.steps.length ? [{ id: "machine", name: "The server that they started", hours: NEVER, ends: ["clean"], why: "It goes on getting new keys for its role, for as long as it runs." }, { id: "copied", name: "The role's keys, copied from it", hours: 6, ends: ["revoke"], why: "They belong to the role now, not to the user, so nothing you do to the user ends them." }] : []), made
    ],
    server: [
      { id: "copied", name: "The keys, copied", hours: 6, ends: ["revoke"], why: "They work from anywhere, whether the server is on or off, until they run out after about six hours." },
      { id: "fresh", name: "New ones, through the same hole", hours: NEVER, ends: ["mend", "stop"], why: "Ending the sessions counts for keys that are out already. The server gets new ones, and so does whoever can still ask it." }
    ],
    laptop: [
      { id: "signin", name: "The sign-in", hours: 8, ends: ["signin"], why: "It opens the page where they pick an account and a role, for eight hours unless you have changed that. It was copied, so the laptop does not matter any more." },
      { id: "role", name: "The session in the role", hours: 12, ends: ["revoke"], why: "Once it has begun it runs by itself, for up to 12 hours. Ending the sign-in does not end it." }, made
    ]
  };
  return all[start].filter(Boolean);
};
export const after = (start, on, done) => holds(start, on).map((one) => ({ ...one, over: one.ends.some((step) => done.has(step)) }));
export const left = (start, on, done) => {
  const all = after(start, on, done), still = all.filter((one) => !one.over), long = still.some((one) => one.hours === NEVER), most = Math.max(0, ...still.map((one) => one.hours));
  if (!still.length) return { title: "Nothing of theirs works any more", say: "Now look at what they did while it still worked. That is what the log is for.", many: 0 };
  return { title: done.size ? `${still.length === 1 ? "One thing still works" : `${MANY[still.length]} things still work`}${long ? "" : `, for up to ${most} hours`}` : `They hold ${MANY[still.length].toLowerCase()} ${still.length === 1 ? "thing" : "things"} by now`, next: done.size ? still[0].name : "", say: done.size ? still[0].why : "Pick what you do about it, and see what goes on working.", many: still.length };
};
/** Where a number of hours is on the line under the bars, from 0 to 1. The steps between the marks are not the same length of time. */
export const MARKS = [[0, "now"], [6, "6 hours"], [12, "12 hours"], [36, "36 hours"], [NEVER, "no end"]];
export const along = (hours) => { const k = MARKS.findIndex(([mark]) => mark >= hours); if (k <= 0) return 0; const [low] = MARKS[k - 1], [high] = MARKS[k]; return (k - 1 + (high === NEVER ? 1 : (hours - low) / (high - low))) / (MARKS.length - 1); };
