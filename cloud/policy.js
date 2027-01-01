// The cloud (/cloud/): what a policy says. decide() answers a request the way AWS does, and
// explain() puts a policy into plain words. Every other view asks decide(), so nobody is let in
// by hand. No page in here, so tests/cloud/run.mjs can check it.

const list = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);

/** Does a pattern with * and ? fit a text? In one pass, so a long one that was pasted cannot hold up the page. */
export const fits = (pattern, text) => {
  let p = 0, t = 0, star = -1, back = 0;
  while (t < text.length) {
    if (p < pattern.length && pattern[p] === "*") { star = p; p += 1; back = t; }
    else if (p < pattern.length && (pattern[p] === "?" || pattern[p] === text[t])) { p += 1; t += 1; }
    else if (star >= 0) { p = star + 1; back += 1; t = back; }
    else return false;
  }
  while (pattern[p] === "*") p += 1;
  return p === pattern.length;
};
const action = (pattern, name) => fits(pattern.toLowerCase(), name.toLowerCase());

/* ---------- deciding ---------- */
const number = (address) => address.split(".").reduce((sum, one) => sum * 256 + Number(one), 0);
const within = (range, address) => { const [base, bits = "32"] = range.split("/"), size = 2 ** (32 - Number(bits)); return Math.floor(number(base) / size) === Math.floor(number(address) / size); };
const TEST = {
  StringEquals: (want, got) => want === got, StringLike: fits, ArnEquals: fits, ArnLike: fits, Bool: (want, got) => String(want) === String(got),
  IpAddress: within, DateLessThan: (want, got) => Date.parse(got) < Date.parse(want), DateGreaterThan: (want, got) => Date.parse(got) > Date.parse(want)
};
const OPPOSITE = { StringNotEquals: "StringEquals", StringNotLike: "StringLike", NotIpAddress: "IpAddress", ArnNotLike: "ArnLike", ArnNotEquals: "ArnEquals" };
/** Every condition has to hold. If the thing asked about is missing, only a "not" holds. */
const holds = (conditions = {}, context = {}) => Object.entries(conditions).every(([operator, tests]) => {
  const maybe = operator.endsWith("IfExists"), plain = maybe ? operator.slice(0, -8) : operator, not = plain in OPPOSITE, test = TEST[not ? OPPOSITE[plain] : plain];
  if (!test) throw new Error(`no rule for ${operator}`);
  return Object.entries(tests).every(([key, want]) => { const got = context[key]; if (got === undefined) return not || maybe; return list(want).some((one) => test(one, got)) !== not; });
});
/** Is this person named in a policy that goes on a thing? "account" means that their own account has to let them as well. */
const named = (principal, who) => {
  if (principal === "*") return "anybody";
  if (who.kind === "anybody") return list(principal?.AWS).includes("*") ? "anybody" : null;
  for (const one of list(principal?.AWS)) { if (one === "*") return "anybody"; if (one === who.arn) return "them"; if (one === who.account || one === `arn:aws:iam::${who.account}:root`) return "account"; }
  return who.service && list(principal?.Service).includes(who.service) ? "them" : null;
};
const statements = (policy) => list(policy?.Statement);
/** What one policy says about a request: the first yes and the first no in it. */
const says = (policy, ask, onThing) => {
  let yes = null, no = null;
  statements(policy).forEach((one, at) => {
    const who = onThing ? (one.NotPrincipal ? (named(one.NotPrincipal, ask.who) ? null : "anybody") : named(one.Principal, ask.who)) : "them"; if (!who) return;
    const does = one.NotAction ? !list(one.NotAction).some((name) => action(name, ask.action)) : list(one.Action).some((name) => action(name, ask.action)); if (!does) return;
    const on = one.NotResource ? !list(one.NotResource).some((name) => fits(name, ask.on)) : one.Resource === undefined ? onThing : list(one.Resource).some((name) => fits(name, ask.on)); if (!on || !holds(one.Condition, ask.context)) return;
    if (one.Effect === "Deny") no ??= { at }; else if (!yes || (yes.who === "account" && who !== "account")) yes = { at, who };
  });
  return { yes, no };
};

/**
 * Is a request let through, and what settled it? The policies are looked at in this order:
 *   limits   what the company above allows its accounts at all. It gives nothing.
 *   thing    the policy on the thing that is asked for. It may let somebody in by itself.
 *   own      the policies of whoever asks.
 *   ceiling  the most that their own policies may come to. It gives nothing either.
 * A no in any of them ends it. ask = { who: { kind, account, arn }, action, on, owner, context }.
 */
export const decide = (ask, { limits = null, thing = null, own = null, ceiling = null } = {}) => {
  const same = ask.who.account === ask.owner, first = ask.who.kind === "root", out = ask.who.kind === "anybody";
  const on = says(thing, ask, true), all = { limits: !limits || (!same && !out) ? null : says(limits, ask), thing: on, own: first || out ? null : says(own, ask), ceiling: !ceiling || first || out ? null : says(ceiling, ask) };
  const gates = {
    limits: all.limits ? (all.limits.no ? "no" : all.limits.yes ? "yes" : "nothing") : "none",
    thing: on.no ? "no" : on.yes ? "yes" : "nothing",
    own: all.own ? (all.own.no ? "no" : all.own.yes ? "yes" : "nothing") : "none",
    ceiling: all.ceiling ? (all.ceiling.no ? "no" : all.ceiling.yes ? "yes" : "nothing") : "none"
  };
  const at = Object.fromEntries(Object.entries(all).map(([name, one]) => [name, one?.no?.at ?? one?.yes?.at ?? null])), end = (allowed, by, why) => ({ allowed, by, why, gates, at });
  for (const name of ["limits", "thing", "own", "ceiling"]) if (gates[name] === "no") return end(false, name, "no");
  if (gates.limits === "nothing") return end(false, "limits", "beyond");
  const direct = on.yes && on.yes.who !== "account"; // it names them, or everybody
  if (out) return direct ? end(true, "thing", "open") : end(false, "thing", "closed");
  if (!same) { if (!on.yes) return end(false, "thing", "both"); if (gates.own !== "yes" && !first) return end(false, "own", "both"); return gates.ceiling === "nothing" ? end(false, "ceiling", "beyond") : end(true, "own", "both"); }
  if (first) return end(true, "own", "first");
  // A user who is named on the thing itself needs nothing more. A role that is named there still has its ceiling.
  if (direct && (ask.who.kind === "user" || on.yes.who === "anybody")) return end(true, "thing", "given");
  if (!direct && gates.own !== "yes") return end(false, "own", "nobody");
  if (gates.ceiling === "nothing") return end(false, "ceiling", "beyond");
  return gates.own === "yes" ? end(true, "own", "yes") : end(true, "thing", "given");
};

/* ---------- in plain words ---------- */
const SERVICE = { s3: "files (S3)", ec2: "servers and networks (EC2)", iam: "who may do what (IAM)", sts: "becoming somebody else (STS)", lambda: "functions (Lambda)", kms: "keys (KMS)", rds: "databases (RDS)", dynamodb: "tables (DynamoDB)", logs: "logs (CloudWatch)", cloudwatch: "measurements (CloudWatch)", cloudtrail: "the record of what was done (CloudTrail)", secretsmanager: "secrets (Secrets Manager)", ssm: "settings and server control (Systems Manager)", sns: "notices (SNS)", sqs: "queues (SQS)", ecr: "container images (ECR)", ecs: "containers (ECS)", eks: "Kubernetes (EKS)", cloudformation: "building from a template (CloudFormation)", cloudfront: "the web cache (CloudFront)", route53: "DNS (Route 53)", organizations: "the company's accounts (Organizations)", guardduty: "alarms (GuardDuty)", bedrock: "AI models (Bedrock)", states: "workflows (Step Functions)", events: "events (EventBridge)", athena: "questions about data (Athena)", glue: "data jobs (Glue)", execute: "APIs (API Gateway)", "execute-api": "APIs (API Gateway)" };
const ACTION = {
  "s3:getobject": "read files", "s3:putobject": "write files", "s3:deleteobject": "delete files", "s3:listbucket": "see which files there are", "s3:listallmybuckets": "see which buckets there are", "s3:putbucketpolicy": "change who a bucket is open to", "s3:putobjectacl": "change who a file is open to", "s3:putbucketpublicaccessblock": "change the block on public access", "s3:getbucketpolicy": "see who a bucket is open to",
  "sts:assumerole": "become this role", "sts:assumerolewithwebidentity": "become this role", "sts:assumerolewithsaml": "become this role", "sts:tagsession": "add labels to the session", "sts:getcalleridentity": "ask who they are",
  "iam:passrole": "hand a role to a service", "iam:createuser": "make a user", "iam:createaccesskey": "make a key for a user", "iam:attachuserpolicy": "give a user a policy", "iam:attachrolepolicy": "give a role a policy", "iam:putuserpolicy": "write a policy for a user", "iam:putrolepolicy": "write a policy for a role", "iam:attachgrouppolicy": "give a group a policy", "iam:putgrouppolicy": "write a policy for a group", "iam:createpolicyversion": "rewrite a policy", "iam:setdefaultpolicyversion": "choose which version of a policy counts", "iam:updateassumerolepolicy": "change who may become a role", "iam:addusertogroup": "put a user into a group", "iam:createloginprofile": "give a user a password", "iam:updateloginprofile": "change a user's password",
  "ec2:runinstances": "start servers", "ec2:terminateinstances": "delete servers", "ec2:startinstances": "turn servers on", "ec2:stopinstances": "turn servers off", "ec2:describeinstances": "see which servers there are", "ec2:modifysnapshotattribute": "share a copy of a disk", "lambda:invokefunction": "run a function", "lambda:updatefunctioncode": "change a function's code", "lambda:createfunction": "make a function",
  "kms:decrypt": "open what was locked with a key", "kms:encrypt": "lock something with a key", "kms:generatedatakey": "get a fresh key to lock a file with", "secretsmanager:getsecretvalue": "read a secret", "ssm:getparameter": "read a setting", "ssm:startsession": "open a command line on a server", "ssm:sendcommand": "run a command on a server", "cloudtrail:stoplogging": "stop the record of what is done", "cloudtrail:deletetrail": "delete the record's settings", "logs:putlogevents": "write to a log", "dynamodb:getitem": "read from a table", "dynamodb:putitem": "write to a table", "dynamodb:query": "look things up in a table", "dynamodb:scan": "read a whole table"
};
const spread = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").toLowerCase();
const actionWords = (name) => {
  if (name === "*") return "do anything at all";
  const cut = name.indexOf(":"), service = name.slice(0, cut).toLowerCase(), verb = name.slice(cut + 1), about = SERVICE[service] ?? service; if (cut < 1) return name;
  if (verb === "*") return `do anything with ${about}`;
  if (ACTION[name.toLowerCase()]) return ACTION[name.toLowerCase()];
  const begins = /^(Get|List|Describe|Put|Create|Delete|Update)\*$/i.exec(verb); if (begins) return `${{ get: "read anything about", list: "list anything about", describe: "see anything about", put: "write anything about", create: "make anything in", delete: "delete anything in", update: "change anything in" }[begins[1].toLowerCase()]} ${about}`;
  return `${spread(verb.replaceAll("*", "…"))}, in ${about}`;
};
const GONE = /^A(IDA|ROA)[A-Z0-9]{12,}$/;
const arnWords = (arn) => {
  if (arn === "*") return "everything";
  const p = arn.split(":"); if (p[0] !== "arn" || p.length < 6) return arn; const service = p[2], rest = p.slice(5).join(":"), account = p[4];
  if (service === "s3") { const cut = rest.indexOf("/"), bucket = cut < 0 ? rest : rest.slice(0, cut), file = cut < 0 ? "" : rest.slice(cut + 1); if (bucket === "*") return file || cut < 0 ? "every bucket and file" : "every bucket"; return !file ? `the bucket ${bucket}` : file === "*" ? `every file in ${bucket}` : `${file} in ${bucket}`; }
  const cut = /^([a-z-]+)[/:](.+)$/i.exec(rest), kind = { role: "the role", user: "the user", group: "the group", policy: "the policy", function: "the function", instance: "the server", key: "the key", table: "the table", secret: "the secret", trail: "the trail", db: "the database", "log-group": "the log", parameter: "the setting" }[cut?.[1]];
  const what = kind && cut[2] === "*" ? `every ${kind.slice(4)}` : kind ? `${kind} ${cut[2]}` : rest === "*" ? `everything in ${SERVICE[service] ?? service}` : `${rest}, in ${SERVICE[service] ?? service}`; return account && account !== "*" ? `${what}, in account ${account}` : what;
};
const personWords = (kind, id) => {
  if (id === "*") return "anybody at all, signed in or not";
  if (kind === "Service") return `the service ${id.replace(/\.amazonaws\.com(\.cn)?$/, "")}`;
  if (kind === "Federated") return /saml-provider/.test(id) ? `people who sign in through ${id.split("/").pop()}` : `whoever ${id.replace(/^arn:aws[^:]*:iam::\d+:oidc-provider\//, "")} vouches for`;
  if (kind === "CanonicalUser") return "one account, by its long number";
  if (GONE.test(id)) return `somebody who has been deleted (${id})`;
  if (/^\d{12}$/.test(id)) return `account ${id}, and whoever it lets`;
  const got = /^arn:aws[^:]*:(iam|sts)::(\d{12}|cloudfront|\*):(.+)$/.exec(id); if (!got) return id; const [, , account, rest] = got;
  if (rest === "root") return `account ${account}, and whoever it lets`; const cut = rest.indexOf("/"), name = rest.slice(cut + 1); return `${{ role: "the role", user: "the user", "assumed-role": "the session", "federated-user": "the session" }[rest.slice(0, cut)] ?? "the identity"} ${name}, in account ${account}`;
};
const KEY = {
  "aws:sourceip": "the address they come from", "aws:multifactorauthpresent": "a second step at sign-in", "aws:multifactorauthage": "the seconds since their second step", "aws:securetransport": "a sealed connection (HTTPS)", "aws:principalorgid": "the organisation they belong to", "aws:principalarn": "who they are", "aws:principalaccount": "the account they come from", "sts:externalid": "the external ID they give", "aws:sourcevpc": "the network they come from", "aws:sourcevpce": "the private way in that they use", "aws:requestedregion": "the region", "aws:sourcearn": "what the service is acting for", "aws:sourceaccount": "the account the service is acting for", "iam:passedtoservice": "the service it is handed to", "kms:viaservice": "the service that asks for them", "s3:prefix": "the folder", "s3:x-amz-acl": "the list they put on the file", "s3:x-amz-server-side-encryption": "how the file is locked", "aws:tokenissuetime": "when their session began", "aws:currenttime": "the time", "aws:username": "their user name", "s3:signatureage": "how long ago the link was signed, in thousandths of a second"
};
const keyWords = (key) => KEY[key.toLowerCase()] ?? (/:sub$/i.test(key) ? "which project or person is asking" : /:aud$/i.test(key) ? "who the token was made for" : /^aws:(principal|resource|request)tag\//i.test(key) ? `the label ${key.split("/").slice(1).join("/")}` : key);
const operatorWords = (operator) => {
  const plain = operator.replace(/^For(AnyValue|AllValues):/, "").replace(/IfExists$/, "");
  return { StringEquals: "is", StringEqualsIgnoreCase: "is", StringNotEquals: "is not", StringNotEqualsIgnoreCase: "is not", StringLike: "looks like", StringNotLike: "does not look like", ArnEquals: "is", ArnLike: "looks like", ArnNotEquals: "is not", ArnNotLike: "does not look like", Bool: "is", IpAddress: "is in", NotIpAddress: "is not in", DateLessThan: "is before", DateLessThanEquals: "is at or before", DateGreaterThan: "is after", DateGreaterThanEquals: "is at or after", NumericLessThan: "is under", NumericLessThanEquals: "is at most", NumericGreaterThan: "is over", NumericGreaterThanEquals: "is at least", NumericEquals: "is", NumericNotEquals: "is not", Null: "is missing:" }[plain] ?? plain;
};
const conditionWords = (conditions = {}) => Object.entries(conditions).flatMap(([operator, tests]) => Object.entries(tests ?? {}).map(([key, want]) => {
  const plain = operator.replace(/IfExists$/, ""), values = list(want).map(String), yes = plain === "Bool" && /^(aws:multifactorauthpresent|aws:securetransport)$/i.test(key);
  return `${yes ? `there is ${values[0].toLowerCase() === "true" ? "" : "no "}${keyWords(key)}`.replace("no a ", "no ") : `${keyWords(key)} ${operatorWords(operator)} ${values.join(" or ")}`}${/IfExists$/.test(operator) ? ", or it is not known" : ""}`;
}));

const covers = (names, name) => names.some((one) => action(one, name));
const RIGHTS = ["iam:AttachUserPolicy", "iam:AttachRolePolicy", "iam:AttachGroupPolicy", "iam:PutUserPolicy", "iam:PutRolePolicy", "iam:PutGroupPolicy", "iam:CreatePolicyVersion", "iam:SetDefaultPolicyVersion", "iam:UpdateAssumeRolePolicy", "iam:CreateAccessKey", "iam:CreateLoginProfile", "iam:UpdateLoginProfile", "iam:AddUserToGroup"];
const conditionKeys = (one) => Object.values(one.Condition ?? {}).flatMap((tests) => Object.keys(tests ?? {})).map((key) => key.toLowerCase());
/** What to look at twice. "wide" opens more than most people mean, and "note" is worth knowing. */
const notesOn = (one) => {
  const notes = [], add = (kind, text) => notes.push({ kind, text }), yes = one.Effect !== "Deny", does = list(one.Action).map(String), on = list(one.Resource).map(String), keys = conditionKeys(one), people = one.Principal === "*" ? ["*"] : Object.values(one.Principal ?? {}).flatMap(list).map(String);
  if (yes) {
    if (people.includes("*")) { if (!keys.length) add("wide", "Anybody on the internet may do this, with no account and no password."); else add("note", "Anybody may do this if the condition holds, so the condition is all there is."); }
    if (one.NotPrincipal) add("wide", "It lets in everybody except the ones named.");
    if (one.NotAction) add("wide", "It allows everything except this list. Whatever Amazon adds later is in it as well.");
    if (one.NotResource) add("wide", "It is for everything except this list.");
    if (does.includes("*") && on.includes("*")) add("wide", "This is everything there is. Whoever has it has the account.");
    else if (!people.length && !keys.length) {
      if (covers(does, "iam:PassRole") && on.some((name) => name === "*" || /:role\/\*$/.test(name))) add("wide", "It may hand any role to a server or a function, even one that is stronger than itself. Name the roles that it needs.");
      if (RIGHTS.some((name) => covers(does, name))) add("wide", "It may change who may do what, so it may be able to give itself the rest.");
      if (covers(does, "lambda:UpdateFunctionCode") && on.some((name) => /\*$/.test(name))) add("wide", "It may change what functions do, and a function runs with rights of its own.");
    }
    const github = list(one.Principal?.Federated).some((name) => /token\.actions\.githubusercontent\.com/.test(name)); if (github && !keys.some((key) => /:sub$/.test(key))) add("wide", "It does not say which project, so a project of somebody else at GitHub could use it.");
    if (people.some((id) => id !== "*" && /^(\d{12}|arn:aws[^:]*:iam::\d{12}:root)$/.test(id)) && covers(does, "sts:AssumeRole") && !keys.includes("sts:externalid")) add("note", "If this is a supplier's account, ask for an external ID too. Without one, another customer of theirs might get in through them.");
  } else if (people.includes("*") || !one.Principal) add("note", "This is a no. It wins over every yes, wherever that is.");
  if (people.some((id) => GONE.test(id))) add("note", "One of them has been deleted, and this is what is left. It can go.");
  const files = ["s3:getobject", "s3:putobject", "s3:deleteobject"], stores = ["s3:listbucket", "s3:getbucketlocation"], low = does.map((name) => name.toLowerCase()), plain = on.filter((name) => /^arn:aws[^:]*:s3:::/.test(name));
  if (plain.length && plain.length === on.length) { if (low.some((name) => files.includes(name)) && plain.every((name) => !name.includes("/") && !name.includes("*"))) add("note", "This does not fit any file. For the files in a bucket, the name has to end in /*."); if (low.some((name) => stores.includes(name)) && plain.every((name) => name.includes("/"))) add("note", "Seeing which files there are is asked of the bucket, so that needs its name without /*."); }
  if (Object.keys(one.Condition ?? {}).some((operator) => /IfExists$/.test(operator))) add("note", "IfExists means that it holds when the fact is missing, too.");
  return notes;
};

const LIMIT = 200000;
/** Takes a policy as text, as it comes from the console or the command line, and says what it means. */
export const explain = (text) => {
  const words = text.trim(); if (!words) return { empty: true }; if (words.length > LIMIT) return { wrong: "That is too long to be a policy." };
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----|aws_secret_access_key/i.test(words)) return { wrong: "That looks like a key, not a policy. Do not paste keys into web pages, this one included." };
  let got; try { got = JSON.parse(words); } catch (error) { const at = /position (\d+)/.exec(error.message); return { wrong: `This is not complete JSON${at ? `: look near line ${words.slice(0, Number(at[1])).split("\n").length}` : ""}. Copy the whole policy, from the first { to the last }.` }; }
  for (let k = 0; k < 4 && got && typeof got === "object" && !got.Statement; k += 1) { let inside = got.PolicyVersion?.Document ?? got.PolicyDocument ?? got.AssumeRolePolicyDocument ?? got.Policy ?? got.Document ?? got.Role; if (typeof inside === "string") { try { inside = JSON.parse(inside); } catch { inside = null; } } if (!inside) break; got = inside; }
  if (!got || typeof got !== "object" || !got.Statement) return { wrong: "There is no Statement in this, so it is not a policy that AWS would read." };
  const all = list(got.Statement).filter((one) => one && typeof one === "object"); if (!all.length) return { wrong: "The policy is empty. It says nothing, and that is a no." };
  const onThing = all.some((one) => one.Principal || one.NotPrincipal), trust = onThing && all.every((one) => list(one.Action).some((name) => /^sts:/i.test(String(name))));
  const rows = all.map((one) => {
    const people = one.Principal ?? one.NotPrincipal, who = !people ? [] : people === "*" ? [personWords("AWS", "*")] : Object.entries(people).flatMap(([kind, ids]) => list(ids).map((id) => personWords(kind, String(id))));
    return { id: one.Sid ? String(one.Sid) : "", yes: one.Effect !== "Deny", who, except: Boolean(one.NotPrincipal), does: list(one.NotAction ?? one.Action).map((name) => ({ name: String(name), words: actionWords(String(name)) })), butNot: Boolean(one.NotAction), on: list(one.NotResource ?? one.Resource).map((name) => ({ name: String(name), words: arnWords(String(name)) })), butNotOn: Boolean(one.NotResource), when: conditionWords(one.Condition), notes: notesOn(one) };
  });
  const notes = []; if (!got.Version || got.Version === "2008-10-17") notes.push({ kind: "note", text: `It ${got.Version ? "uses the version of 2008" : "gives no version, so it counts as the one of 2008"}. Names such as \${aws:username} do not work in that one. Write 2012-10-17.` }); if (rows.every((one) => !one.yes)) notes.push({ kind: "note", text: "There is no yes in it. It only takes away, so somebody else has to do the giving." });
  return { kind: trust ? "It says who may become a role." : onThing ? "It goes on a thing, and says who may use it." : "It goes on a person or a program, or on a group of them, and says what they may do.", rows, notes, wide: rows.some((one) => one.notes.some((note) => note.kind === "wide")) };
};

const policy = (...all) => JSON.stringify({ Version: "2012-10-17", Statement: all }, null, 2);
export const EXAMPLES = [
  { id: "public", name: "A public bucket", text: policy({ Sid: "PublicRead", Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: "arn:aws:s3:::amzn-s3-demo-bucket/*" }) },
  { id: "server", name: "A web server's role", text: policy({ Effect: "Allow", Action: ["s3:GetObject", "s3:PutObject"], Resource: "arn:aws:s3:::amzn-s3-demo-bucket/orders/*" }, { Effect: "Allow", Action: "secretsmanager:GetSecretValue", Resource: "arn:aws:secretsmanager:eu-west-2:111122223333:secret:shop-db-*" }, { Effect: "Deny", Action: "s3:*", Resource: "*", Condition: { Bool: { "aws:SecureTransport": "false" } } }) },
  { id: "supplier", name: "A supplier's way in", text: policy({ Effect: "Allow", Principal: { AWS: "arn:aws:iam::444455556666:root" }, Action: "sts:AssumeRole", Condition: { StringEquals: { "sts:ExternalId": "shop-7f3a" }, IpAddress: { "aws:SourceIp": "198.51.100.0/24" } } }) },
  { id: "build", name: "A build at GitHub", text: policy({ Effect: "Allow", Principal: { Federated: "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" }, Action: "sts:AssumeRoleWithWebIdentity", Condition: { StringEquals: { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" } } }) },
  { id: "deploy", name: "A release tool", text: policy({ Effect: "Allow", Action: ["ec2:RunInstances", "ec2:Describe*", "iam:PassRole"], Resource: "*" }, { Effect: "Allow", Action: ["s3:ListBucket", "s3:PutObject"], Resource: "arn:aws:s3:::amzn-s3-demo-bucket/*" }) }
];
