import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { asLines, copyAfter, covered, readPolicy, since, unpack } from "../cloud/drift.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * The cloud (/cloud/): an essay on what the star in a policy lets in, round one live figure.
 * measure-cloud.py counted what Amazon's own policies allow, and how much of it came after their
 * last edit, into cloud/actions.json, first.json, policies.json and reading.json. drift.js reads a
 * policy and counts, and field.js places the squares: neither has a page, so the tests can check
 * them. cloud-page.js draws. This writes cloud/index.html and index.json, the Ctrl+K entries. Run
 * `node scripts/build-cloud.mjs`; CI runs it with --check and fails if the committed output is
 * stale.
 *
 * The text quotes its own counts, and `must` stops the build when the two no longer agree. After
 * counting again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/cloud/";
const V = "cl7"; // the page's scripts name it too

const json = (file) => JSON.parse(readFileSync(resolve(ROOT, "cloud", file), "utf8"));
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
const AWS = "https://docs.aws.amazon.com", IAM = `${AWS}/IAM/latest/UserGuide`, MANAGED = `${AWS}/aws-managed-policy/latest/reference`;
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

/* ---------- what was counted ---------- */
const data = json("actions.json"), { policies, attachable } = json("policies.json"), { reading } = json("reading.json");
const actions = unpack(data);
const long = (day) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const n = (count) => count.toLocaleString("en-GB");
const by = (name) => policies.find((one) => one.name === name);
const now = (name) => covered(actions, readPolicy(asLines(by(name))));
const grown = policies.filter((one) => (one.byStar ?? one.new) > 0);
const ec2 = by("AmazonEC2FullAccess"), power = by("PowerUserAccess");
const gives = actions.filter((one) => one.level === "p");
const powerGives = now("PowerUserAccess").filter((one) => one.level === "p");
const named = actions.filter((one) => /:(get|list|describe)/i.test(one.name)), misnamed = named.filter((one) => "wp".includes(one.level));
const has = (name) => actions.find((one) => one.name === name);
const watch = actions.filter((one) => one.service === "cloudwatch");
const LIMIT = 6144;

const must = (ok, what) => { if (!ok) throw new Error(`cloud: the text says something that the counts do not: ${what}`); };
must(ec2.edited === "2018-11-27" && ec2.version === "v5" && ec2.now === 1207 && ec2.new === 734, "the policy at the top allowed 473 and allows 1,207");
must(now(ec2.name).length === ec2.now && since(now(ec2.name), copyAfter(data.dates, ec2.edited)).length === ec2.new, "the figure counts the same as the data");
must(data.totals[0] === 6030 && data.totals.at(-1) === 24103 && actions.length === 24103, "6,030 then and 24,103 now");
must(Math.round(actions.filter((one) => one.first > 0).length / ((Date.parse(data.measured) - Date.parse(data.dates[0])) / 864e5)) === 7, "about seven a day");
must(attachable === 1266 && grown.length === 352 && grown.filter((one) => (one.byStar ?? one.new) >= one.now / 2).length === 68, "352 of 1,266, and 68 at least doubled");
must(has("ec2:EnableSerialConsoleAccess").first > 0 && has("ec2:CreateInstanceConnectEndpoint").first > 0, "both doors are newer than the policy");
must(watch.length === 196 && watch.filter((one) => one.first === 0).length === 23, "CloudWatch went from 23 to 196");
must(watch.filter((one) => one.level === "p").length === 8 && watch.filter((one) => one.level === "p").every((one) => data.dates[one.first] === "2026-10-01"), "eight that manage permissions, all in one quarter");
must(named.length === 9835 && misnamed.length === 79 && misnamed.includes(has("redshift:GetClusterCredentials")), "79 of 9,835");
must(reading[0][2] === 3562 && reading.at(-1)[2] === 10313 && reading.find((one) => one[2] > LIMIT)[0] === "2023-07-03", "the list stopped fitting by July 2023");
must(power.edited === "2026-02-12" && power.new === 3652, "3,652 since February");
must(gives.length === 604 && powerGives.length === 518 && new Set(powerGives.map((one) => one.service)).size === 116, "518 of 604, in 116 services");
for (const name of ["s3:PutBucketPolicy", "kms:PutKeyPolicy", "ram:CreateResourceShare"]) must(powerGives.includes(has(name)), name);
must(Object.keys(data.services).length === 477, "477 services");

/* ---------- the two charts ---------- */
const WIDE = 720, year = (day) => 1970 + Date.parse(day) / 31556952000;
const chartOfPolicies = (() => {
  const left = 46, right = 20, top = 14, high = 400, from = 2015, to = 2027.05;
  const x = (day) => left + ((year(day) - from) * (WIDE - left - right)) / (to - from);
  const y = (share) => top + (1 - share) * (high - top - 40);
  const told = { AdministratorAccess: [9, -9, "start"], AmazonEC2FullAccess: [-10, 5, "end"], PowerUserAccess: [-9, 5, "end"], AmazonS3FullAccess: [10, 5, "start"], AWSIoTSiteWiseFullAccess: [10, 5, "start"] };
  const dots = grown.map((one) => ({ ...one, share: one.new / one.now, tell: told[one.name] })).sort((a, b) => Boolean(a.tell) - Boolean(b.tell));
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="Each of 352 policies by the year it was last edited and the share of what it allows today that is newer than that. Older policies tend to have grown more. AdministratorAccess, from 2015, is at ${Math.round((by("AdministratorAccess").new / by("AdministratorAccess").now) * 100)}%, and AmazonEC2FullAccess, from 2018, at ${Math.round((ec2.new / ec2.now) * 100)}%.">
              ${[0, 0.25, 0.5, 0.75, 1].map((p) => `<path class="is-grid${p === 0.5 ? " is-half" : ""}" d="M${left} ${y(p)}H${WIDE - right}"/><text x="${left - 8}" y="${y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join("")}
              ${[2015, 2017, 2019, 2021, 2023, 2025, 2027].map((one) => `<text x="${x(`${one}-01-01`).toFixed(1)}" y="${high - 12}" text-anchor="middle">${one}</text>`).join("")}
              ${dots.map((one) => `<circle class="is-policy${one.tell ? " is-told" : ""}" cx="${x(one.edited).toFixed(1)}" cy="${y(one.share).toFixed(1)}" r="${one.tell ? 5 : 3.5}"><title>${one.name}, ${Math.round(one.share * 100)}%</title></circle>`).join("")}
              ${dots.filter((one) => one.tell).map((one) => `<text class="is-name${/S3|IoT|EC2/.test(one.name) ? " is-extra" : ""}" x="${(x(one.edited) + one.tell[0]).toFixed(1)}" y="${(y(one.share) + one.tell[1]).toFixed(1)}" text-anchor="${one.tell[2]}">${one.name}</text>`).join("")}
              <text class="is-name is-phone" x="${(x(ec2.edited) + 12).toFixed(1)}" y="${(y(ec2.new / ec2.now) + 8).toFixed(1)}">${ec2.name}</text>
            </svg>`;
})();
const chartOfNames = (() => {
  const left = 60, right = 74, top = 16, high = 320, from = year("2019-09-01"), to = year("2027-01-05"), most = 11000;
  const x = (day) => left + ((year(day) - from) * (WIDE - left - right)) / (to - from);
  const y = (count) => top + (1 - count / most) * (high - top - 40);
  const points = reading.map(([day, , size]) => [x(day), y(size)]);
  const last = points.at(-1);
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="Characters needed to name every action that only reads EC2: 3,562 in September 2019, over the limit of 6,144 by July 2023, and 10,313 in January 2027.">
              ${[0, 2000, 4000, 8000, 10000].map((count) => `<path class="is-grid" d="M${left} ${y(count).toFixed(1)}H${WIDE - right}"/><text x="${left - 8}" y="${(y(count) + 5).toFixed(1)}" text-anchor="end">${n(count)}</text>`).join("")}
              ${[2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027].map((one) => `<text x="${x(`${one}-01-01`).toFixed(1)}" y="${high - 12}" text-anchor="middle">${one}</text>`).join("")}
              <path class="is-limit" d="M${left} ${y(LIMIT).toFixed(1)}H${WIDE - right}"/><text class="is-name is-extra" x="${WIDE - right}" y="${(y(LIMIT) + 24).toFixed(1)}" text-anchor="end">The most one policy can hold: 6,144</text><text class="is-name is-phone" x="${WIDE - right}" y="${(y(LIMIT) + 32).toFixed(1)}" text-anchor="end">Limit: 6,144</text>
              <path class="is-line" d="${points.map(([a, b], k) => `${k ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("")}"/>
              <circle class="is-dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="5"/><text class="is-name" x="${(last[0] + 11).toFixed(1)}" y="${(last[1] + 5).toFixed(1)}">${n(reading.at(-1)[2])}</text>
            </svg>`;
})();

/* ---------- the page ---------- */
const see = (name, words = `<code>${name}</code>`) => `<button type="button" class="star-see" data-policy="${name}">${words}</button>`;
const title = "This policy has not changed since 2018. What it allows has.";
const description = "A cloud policy is a pattern held up against a list that somebody else writes. What 352 of Amazon's own policies have come to allow without an edit, counted, and what you can still be sure of.";
const url = `${SITE}${PATH}`;
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Cloud access policies", datePublished: data.measured, author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />
    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="${PATH}cloud.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#text">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "The cloud", current: "" })}
      <main class="star">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">The cloud</span></nav>
        <header class="star-head">
          <h1>${title}</h1>
          <div>
            <p>Amazon last edited <code>${ec2.name}</code> on ${long(ec2.edited)}. When its actions were first counted, the following September, there were ${ec2.now - ec2.new}. The same five lines now allow ${n(ec2.now)}. A cloud policy is a pattern held up against a list, and somebody else writes the list.</p>
            <p class="star-when">Counted on ${long(data.measured)}, from ${data.dates.length} dated copies of Amazon's list of actions.</p>
          </div>
        </header>

        <section class="star-live" id="live" aria-label="What a policy allows, then and now">
          <p class="star-say" aria-live="polite"><label class="visually-hidden" for="name">One of Amazon's policies</label><input type="text" id="name" list="names" value="${ec2.name}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" /><datalist id="names"></datalist> <span id="said">was last edited on <b>${long(ec2.edited)}</b>. It allows <b>${n(ec2.now)}</b> actions now, and at most <b>${ec2.now - ec2.new}</b> of them are that old.</span> <b class="star-crux" id="crux">The other ${ec2.new} were let in without an edit.</b></p>
          <div class="star-both">
            <div class="star-policy">
              <div class="star-effect"><span aria-hidden="true">"Effect":</span> <span role="group" aria-label="What the policy does"><button type="button" id="allow" aria-pressed="true">"Allow"</button> <button type="button" id="deny" aria-pressed="false">"Deny"</button></span></div>
              <label for="patterns">"Action":</label>
              <textarea id="patterns" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="help">${esc(asLines(ec2))}</textarea>
              <p id="help"><span id="problem" role="status"></span>Change a line, or paste a policy of your own. It is read here, in your browser, and sent nowhere.</p>
            </div>
            <div class="star-field">
              <canvas id="field" role="img" aria-label="One square for each action"></canvas>
              <p class="star-point" id="point">One square for each action. The red ones came after that date. Point at one for its name.</p>
              <div class="star-time"><svg id="time" aria-hidden="true"></svg><label class="visually-hidden" for="written">The day it was written</label><input type="range" id="written" min="0" max="1" step="1" value="0" /></div>
              <details class="star-names"><summary id="names-of">Read the names</summary><div id="list"></div></details>
            </div>
          </div>
          <noscript><p>The figure needs JavaScript. The text and its charts do not.</p></noscript>
        </section>

        <article class="star-text" id="text">
          <h2 id="the-star">Who decides what the star means</h2>
          <p>Every request to Amazon's cloud names an action. <code>ec2:RunInstances</code> starts a server, and <code>s3:GetObject</code> reads a file. A policy says which actions its holder may take, and it may say so with a star: <code>ec2:*</code> is every action that begins with <code>ec2:</code>. Nothing in the policy records which ones those were on the day it was written. Each request is compared with the pattern as it arrives, so the star means whatever Amazon has filed under EC2 by then.</p>
          <p>In March 2021 Amazon added a console that reaches a server through its serial port, for the times when the network is no help. It stays off until somebody turns it on for the account, and turning it on is an EC2 action. In June 2023 it added a way in to servers that have no public address, and building one is an EC2 action too. Anybody who was given this policy in 2018 to start and stop servers has had both powers since the day they appeared. Nobody made a mistake. There was no moment at which anybody was asked.</p>
          <p class="star-note is-tall">Amazon's announcements of the ${link("https://aws.amazon.com/about-aws/whats-new/2021/03/introducing-ec2-serial-console/", "serial console")} and the ${link("https://aws.amazon.com/about-aws/whats-new/2023/06/amazon-ec2-instance-connect-ssh-rdp-public-ip-address/", "way in without an address")}. Going through either door takes one more action, from a separate family called <code>ec2-instance-connect</code>, which this policy does not include.</p>
          <p>The same policy has <code>cloudwatch:*</code> in it, so that its holder can set alarms. That was 23 actions and is now 196. In the third quarter of 2026 alone it gained eight that Amazon classes as managing permissions, <code>cloudwatch:CreateAccessGrant</code> among them.</p>
          <p>This is the ordinary state of things. Amazon had ${n(data.totals[0])} actions in September 2019 and has ${n(data.totals.at(-1))} now, which is about seven new ones every day. It publishes ${n(attachable)} ready-made policies that can be attached to a person or a program. In ${grown.length} of them, the wording has let in actions that were not on the list when the policy was last edited. In 68, those make up at least half of what the policy allows today.</p>
          <figure class="star-wide star-chart">${chartOfPolicies}<figcaption>Each dot is one of the ${grown.length}, by the date of its last edit. Its height is the share of what it allows now that is newer than that edit.</figcaption></figure>

          <h2 id="two-ways">Two ways to be out of date</h2>
          <p>The obvious remedy is to write the names out, so that the policy goes on meaning what it meant. It then goes out of date in the other direction. Amazon's <code>ReadOnlyAccess</code> is mostly such a list, 3,327 entries long, and it is on its 193rd version, because every new service leaves it short.</p>
          <p class="star-note">${link(`${MANAGED}/ReadOnlyAccess.html`, "ReadOnlyAccess")}, as it stood on ${long(data.measured)}. 383 of its entries have a star in them.</p>
          <p>The two kinds of error are not equal. In 1975 Jerome Saltzer and Michael Schroeder argued that a system should name what is permitted and refuse the rest, because of how each kind of mistake comes to light. Forget to permit something, and somebody is refused, complains, and has it put right. Forget to exclude something, and it is allowed, a failure that “may go unnoticed in normal use”. A star in a policy looks like the first kind of rule and behaves like the second. It names what is permitted, and permits what nobody has thought of yet.</p>
          <p class="star-note">${link("https://web.mit.edu/Saltzer/www/publications/protection/Basic.html", "The Protection of Information in Computer Systems")}, in the design principle they called fail-safe defaults.</p>
          <p>The two policies make a fair comparison. The 193 versions of <code>ReadOnlyAccess</code> are what it costs to keep a list. The five versions of <code>${ec2.name}</code> are what it costs to use a star, or as much of the cost as anybody can see.</p>

          <h2 id="the-list">The list no longer fits</h2>
          <p>The usual advice is to grant only what is needed, by name. For some quite ordinary needs that has stopped being possible. Amazon gives a policy you write yourself 6,144 characters, not counting white space. In September 2019, naming every action that only reads EC2 took 3,562 of them. By July 2023 the names no longer fitted, and now they take 10,313.</p>
          <p class="star-note">Amazon's ${link(`${IAM}/reference_iam-quotas.html`, "limits")}. The list can be split over several policies, up to the number that one person or program may hold.</p>
          <figure class="star-wide star-chart">${chartOfNames}<figcaption>Characters needed to name every action that Amazon classed as only reading EC2, in each of the ${data.dates.length} copies.</figcaption></figure>
          <p>So somebody who should look at servers and touch nothing is given <code>ec2:Describe*</code> and <code>ec2:Get*</code>, and whoever wrote that is trusting Amazon to name things well. Mostly the trust is earned. Of ${n(named.length)} actions whose names begin with Get, List or Describe, Amazon itself classes only ${misnamed.length} as changing something or managing permissions. One of those is <code>redshift:GetClusterCredentials</code>. What it gets is a password.</p>
          <p>The three large clouds have settled this differently. Google refuses a star in any role you write yourself, and adds permissions to its own ready-made roles as new features arrive. Microsoft accepts a star and recommends against it, because of what future actions would let in, though its own Contributor role is built on one. Amazon accepts it and uses it. Under all three, what a ready-made role allows is still being decided after you have handed it out.</p>
          <p class="star-note is-tall">Google on ${link("https://cloud.google.com/iam/docs/creating-custom-roles", "roles you write")} and ${link("https://cloud.google.com/iam/docs/roles-overview", "its own")}. Microsoft on ${link("https://learn.microsoft.com/en-us/azure/role-based-access-control/custom-roles", "roles you write")} and ${link("https://learn.microsoft.com/en-us/azure/role-based-access-control/role-definitions", "Contributor")}, which it says covers actions defined in the future.</p>

          <h2 id="everything-except">Everything except</h2>
          <p>${see("PowerUserAccess")} comes at it from the other side. It allows everything except three families of action, the ones for users and groups, for the organisation and for the account itself, so that its holder can build anything without handing out access. It was last edited on ${long(power.edited)}, and ${n(power.new)} actions have joined it since.</p>
          <p>The exceptions were drawn round the obvious places to hand out access. Amazon marks ${gives.length} actions, all over its cloud, as ones that manage permissions, and the holder of <code>PowerUserAccess</code> has ${powerGives.length} of them, in ${new Set(powerGives.map((one) => one.service)).size} services. They include the right to say who may open a store of files, who may use a key, and which other accounts share what you have built. An exclusion is a list too. It lists the dangers that somebody had thought of.</p>
          <p class="star-note">The three are <code>s3:PutBucketPolicy</code>, <code>kms:PutKeyPolicy</code> and <code>ram:CreateResourceShare</code>.</p>

          <h2 id="reach">Permissions that make permissions</h2>
          <p>Those ${gives.length} change the question. What a policy allows is a matter of looking it up. What its holder could end up with is a matter of following every right to change a right, and every right to act through something that has more. A policy can be short, exact and free of stars, and still lead a long way.</p>
          <p>Michael Harrison, Walter Ruzzo and Jeffrey Ullman took up that question in a paper of 1976, for any system in which rights are entries in a table and rules may alter the table. They asked whether a given right could ever reach somebody who ought not to have it, and proved that no program can answer for every such system. Tighten the rules and answers return. A year later Richard Lipton and Lawrence Snyder took one simple system that was already being studied, and gave a quick method for it.</p>
          <p class="star-note">${link("https://doi.org/10.1145/360303.360333", "Protection in Operating Systems")}, 1976, and ${link("https://doi.org/10.1145/322017.322025", "A Linear Time Algorithm for Deciding Subject Security")}, 1977.</p>
          <p>Amazon's is one system and not every system, so the proof does not make its case hopeless. It does mean that there is no general method to fall back on. A tool that looks for ways to climb works from the ways it has been taught, and with seven new actions a day nobody can say that the set is complete.</p>

          <h2 id="certain">What can be known for certain</h2>
          <p>Some things can be proved all the same. Amazon has a reasoner called Zelkova, which turns a policy into a formula and works out whether any request at all could satisfy it. It does not try examples, so it does not matter how many there are, and by 2022 it was being asked a billion questions a day. The two that Amazon offers as examples are whether a store of files is open to the public, and whether a key can be used from another account.</p>
          <p class="star-note">Amazon on ${link("https://aws.amazon.com/blogs/security/protect-sensitive-data-in-the-cloud-with-automated-reasoning-zelkova/", "how it works")} and ${link("https://www.amazon.science/blog/a-billion-smt-queries-a-day", "what it is asked")}.</p>
          <p>Both are questions about who. That is the way out. What can be done in a cloud changes seven times a day, and somebody else decides it. Who belongs to your organisation and which accounts are yours change slowly, and you decide that. A rule about who can be written once, and it can have a star in it.</p>
          <div class="star-wide star-rule">
            <p class="is-open"><span>In an <strong>Allow</strong>, the star lets in</span> <span>whatever is invented next.</span></p>
            <p><span>In a <strong>Deny</strong>, it keeps out</span> <span>whatever is invented next.</span></p>
          </div>
          <p>Turn the policy at the top into a <button type="button" class="star-see" data-effect="Deny">Deny</button> and not one square moves. The growth is the same, and now it is on your side: ${ec2.new} actions refused before they had names. A rule across a whole organisation that denies <code>*</code> to anybody outside it is as open-ended as anything on this page, and it gets stricter as Amazon gets larger. Amazon calls a set of such rules a data perimeter.</p>
          <p class="star-note">${link(`${IAM}/access_policies_data-perimeters.html`, "Data perimeters")} are built on who is asking, whose the thing is, and which network the request came from.</p>
          <p>So allow by name, for as long as the names fit. Where they do not, use the star and say in writing that you did. Then deny by star, on a condition about who or where, and the part of your policy that grows by itself will be the part that says no.</p>
          <p>It has edges, and each of them is a list again. Amazon's example of a rule that keeps an account to chosen regions makes exceptions for five families that belong to no region, and tells you to add any others you use. Rules set across an organisation do not bind its own management account. And the kind that is attached to the data, whoever is asking, covers 88 services so far, out of ${Object.keys(data.services).length} on the list.</p>
          <p class="star-note">${link(`${IAM}/reference_policies_examples_aws_deny-requested-region.html`, "The example for regions")}, and the ${link(`${AWS}/organizations/latest/userguide/orgs_manage_policies_rcps.html`, "88 services")} that take resource control policies.</p>

          <h2 id="left-out">What this leaves out</h2>
          <ol class="star-end star-wide">
            <li><b>The first ten months.</b> The oldest copy of the list is from ${long(data.dates[0])}. Whatever was added between the last edit of a policy and the next copy counts as old, which leaves some of the growth out.</li>
            <li><b>When an action really began.</b> The list is Amazon's documentation. An action can work before it is written down, so some of what looks new may only be newly listed.</li>
            <li><b>Whether it can be used.</b> Allowed is not the same as possible. Another policy may refuse it, the service may be off in your region, and some actions are no use without a second one.</li>
            <li><b>What it is allowed on.</b> Only the verbs are counted here. A star over one store of files is a smaller thing than a star over all of them, though both grow.</li>
            <li><b>Some of Amazon's policies.</b> 386 that only its own services can hold, and 81 it has retired, are not in the ${n(attachable)}.</li>
            <li><b>Whose copies they are.</b> The list up to July 2023 was kept by ${link("https://github.com/duo-labs/parliament", "Parliament")}, from Duo Labs, and since then by the ${link("https://github.com/iann0036/iam-dataset", "IAM Dataset")}. The policies are from ${link(`${MANAGED}/about-managed-policy-reference.html`, "Amazon's own pages")}. Their <a href="${PATH}licences.txt">licences</a> are kept with the counts.</li>
          </ol>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}cloud-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "The cloud", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("The cloud", "What the star in a policy lets in, and what you can still be sure of", "", ["cloud", "cloud security", "aws security", "cloud account", "cloud access policies"]),
  entry("IAM policy: what one allows now, and what it allowed then", "Amazon's ready-made policies, or one of your own", "live", ["iam policy", "iam policy explained", "aws managed policies", "read a policy", "policy reader", "policy drift", "amazonec2fullaccess"]),
  entry("The star in a cloud policy", "Who decides what it means, and how 473 actions became 1,207", "the-star", ["wildcard", "wildcard permissions", "policy wildcard", "iam wildcard", "ec2 star", "iam actions"]),
  entry("Two ways for a policy to go out of date", "Allow by name and it falls short. Allow by star and it grows", "two-ways", ["readonlyaccess", "fail-safe defaults", "default deny", "allow list", "saltzer and schroeder"]),
  entry("When a list of permissions no longer fits", "6,144 characters, and 10,313 needed", "the-list", ["least privilege", "iam policy size", "policy size limit", "6144", "custom role", "azure contributor"]),
  entry("Everything except three things", "PowerUserAccess, and the 518 ways to hand out access that it keeps", "everything-except", ["poweruseraccess", "power user access", "notaction", "permissions management"]),
  entry("Permissions that make permissions", "Why no program can always say who could end up with what", "reach", ["privilege escalation in the cloud", "iam privilege escalation", "safety problem", "harrison ruzzo ullman", "take-grant", "access matrix"]),
  entry("What can be proved about a cloud account", "Questions about who, a data perimeter, and a star in a Deny", "certain", ["zelkova", "data perimeter", "service control policy", "scp", "resource control policy", "rcp", "explicit deny", "block public access", "access analyzer", "automated reasoning"])
];

let stale = false;
for (const [file, content] of [["cloud/index.html", page], ["cloud/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const where = resolve(ROOT, file);
  const old = existsSync(where) ? readFileSync(where, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-cloud.mjs`); stale = true; } else { writeFileSync(where, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`The cloud: ${n(actions.length)} actions and ${policies.length} policies, counted on ${long(data.measured)}${CHECK ? ", up to date" : ""}`);
