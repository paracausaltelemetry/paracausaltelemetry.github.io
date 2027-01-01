// What a policy allows, and what it has come to allow since it was written. No page in here, so the
// tests can check it. An action is { name, first, level }: first is the number of the dated copy of
// Amazon's list that it was first seen in, and level is r (reads), w (changes), p (manages
// permissions) or u (Amazon does not say).

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

export function unpack(data) {
  return Object.entries(data.services).flatMap(([service, [title, packed]]) =>
    packed.split(" ").map((one) => ({ name: `${service}:${one.slice(0, -2)}`, service, title, first: DIGITS.indexOf(one.at(-2)), level: one.at(-1) })));
}

// Amazon's own rule: * is any run of characters, ? is any one, and capitals do not matter.
export const hasStar = (pattern) => /[*?]/.test(pattern);
export const fits = (pattern) => {
  const rule = new RegExp(`^${pattern.toLowerCase().replace(/[.+^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*").replaceAll("?", ".")}$`);
  return (name) => rule.test(name.toLowerCase());
};

// Many patterns at once. Names written out are looked up, and a pattern is only tried on its own service.
function fitsAny(patterns) {
  const names = new Set();
  const inside = new Map();
  const anywhere = [];
  for (const pattern of patterns) {
    const service = pattern.split(":")[0].toLowerCase();
    if (!hasStar(pattern)) names.add(pattern.toLowerCase());
    else if (hasStar(service)) anywhere.push(fits(pattern));
    else inside.set(service, [...(inside.get(service) ?? []), fits(pattern)]);
  }
  return ({ name, service }) => names.has(name.toLowerCase()) || (inside.get(service.toLowerCase()) ?? []).some((one) => one(name)) || anywhere.some((one) => one(name));
}

// A policy is { effect, any, except, minus }: what its patterns cover, or everything except a list,
// less whatever it refuses outright.
export function covered(actions, { any = [], except = [], minus = [] }) {
  const yes = fitsAny(any);
  const outs = except.map(fitsAny);
  const no = fitsAny(minus);
  return actions.filter((one) => (yes(one) || outs.some((out) => !out(one))) && !no(one));
}

// The first dated copy of the list made on or after a day. Anything in that copy counts as there
// already, so an action is only called new when it is certain to be.
export function copyAfter(dates, day) {
  const at = dates.findIndex((date) => date >= day);
  return at < 0 ? dates.length - 1 : at;
}
export const since = (actions, copy) => actions.filter((one) => one.first > copy);
export const growth = (actions, copies) => Array.from({ length: copies }, (_, copy) => actions.reduce((sum, one) => sum + (one.first <= copy), 0));

/* ---------- reading what somebody typed ---------- */
const many = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const isPattern = (word) => typeof word === "string" && (word === "*" || /^[a-z0-9*?-]+:[a-z0-9*?-]+$/i.test(word));
const LONGEST = 200_000;

export function readPolicy(text) {
  const words = String(text).trim();
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----|aws_secret_access_key|\b(AKIA|ASIA)[A-Z0-9]{16}\b/i.test(words)) return { wrong: "That looks like a key, not a policy. Do not paste keys into web pages, this one included." };
  if (!words) return { wrong: "Write a pattern such as s3:Get*, one to a line, or paste a whole policy." };
  if (words.length > LONGEST) return { wrong: "That is too long to be a policy." };
  return /^[{[]/.test(words) ? readJson(words) : readLines(words);
}

// One pattern to a line. "not" before one makes an exception to everything, as NotAction does, and
// "deny" takes something away.
function readLines(words) {
  const policy = { effect: "Allow", any: [], except: [], minus: [], notes: [] };
  const nots = [];
  for (const line of words.split(/[\n,]+/).map((one) => one.trim().replace(/^["']|["']$/g, "")).filter(Boolean)) {
    const [, lead, pattern] = /^(?:(not|deny)\s+)?(.*)$/i.exec(line);
    if (!isPattern(pattern)) return { wrong: `“${line.slice(0, 60)}” is not an action. One looks like ec2:RunInstances, or ec2:* with a star.` };
    (lead?.toLowerCase() === "not" ? nots : lead ? policy.minus : policy.any).push(pattern);
  }
  if (nots.length) policy.except.push(nots);
  if (!policy.any.length && !nots.length) return { wrong: "That only takes things away. Write what it allows as well." };
  return policy;
}

function readJson(words) {
  let parsed;
  try { parsed = JSON.parse(words); } catch { return { wrong: "That starts like a policy but is not complete JSON." }; }
  const statements = many(parsed.Statement ?? (Array.isArray(parsed) || parsed.Effect ? parsed : parsed.PolicyVersion?.Document?.Statement));
  const usable = statements.filter((one) => one && (one.Effect === "Allow" || one.Effect === "Deny") && (one.Action || one.NotAction));
  if (!usable.length) return { wrong: "There is no statement in that with an Effect and an Action." };
  for (const word of usable.flatMap((one) => [...many(one.Action), ...many(one.NotAction)])) if (!isPattern(word)) return { wrong: `“${String(word).slice(0, 60)}” is not an action.` };
  const allows = usable.filter((one) => one.Effect === "Allow");
  const denies = usable.filter((one) => one.Effect === "Deny");
  const told = allows.length ? allows : denies;
  const notes = [];
  const flat = (one) => !one.Condition && one.Action && many(one.Resource).includes("*");
  const minus = allows.length ? denies.filter(flat).flatMap((one) => many(one.Action)) : [];
  if (allows.length && denies.some((one) => !flat(one))) notes.push("It also refuses some things in some cases, which are not taken off here.");
  if (told.some((one) => one.Condition)) notes.push("Its conditions are not counted: they decide when, not what.");
  return { effect: allows.length ? "Allow" : "Deny", any: told.flatMap((one) => many(one.Action)), except: told.filter((one) => one.NotAction).map((one) => many(one.NotAction)), minus, notes };
}

// One of Amazon's own, as lines for the box.
export const asLines = ({ allow = [], except = [], deny = [] }) => [...allow, ...except.flat().map((one) => `not ${one}`), ...deny.map((one) => `deny ${one}`)].join("\n");
