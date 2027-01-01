import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LAYERS, WAYS, answer } from "../cloud/job.js";
import { EVENTS, PLACES, SWITCHES as LOGS, WHEN, about, words as logWords } from "../cloud/log.js";
import { THINGS as LEFT, verdict } from "../cloud/open.js";
import { EXAMPLES } from "../cloud/policy.js";
import { ASKS, GATES, PEOPLE, SWITCHES, words } from "../cloud/rights.js";
import { MARKS, STARTS, SWITCHES as CUTS, THINGS, left, opens } from "../cloud/stolen.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * The cloud (/cloud/): what you rent, who may do what in it, how things are left open, what a
 * stolen key opens, and what is written down. policy.js, job.js, rights.js, open.js, stolen.js
 * and log.js hold the rules and the words: none of them has a page, so the tests can check them.
 * cloud-page.js draws. This writes cloud/index.html and index.json, the Ctrl+K entries. Run
 * `node scripts/build-cloud.mjs`; CI runs it with --check and fails if the committed output is
 * stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/cloud/";
const V = "cl3"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["job", "Whose job"], ["rights", "Who may do what"], ["open", "Left open"], ["stolen", "A stolen key"], ["log", "What is written down"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="cloud-view" data-view="${id}" aria-labelledby="cloud-title-${id}" hidden>
            <h2 class="visually-hidden" id="cloud-title-${id}">${title}</h2>
            ${inside}
          </section>`;
/** A row of buttons, one of them pressed. */
const pick = (name, part, items) => `<div class="cloud-pick"><h3 id="cloud-${part}">${name}</h3><div role="group" aria-labelledby="cloud-${part}" data-part="${part}">${items.map(([id, label, more]) => `<button type="button" data-id="${id}" aria-pressed="false">${label}${more ? `<small>${more}</small>` : ""}</button>`).join("")}</div></div>`;
const flip = (id, name, what) => `<button type="button" class="cloud-switch" data-flip="${id}" aria-pressed="false">${name}${what ? `<small>${what}</small>` : ""}</button>`;
const flips = (name, part, all) => `<div class="cloud-pick"><h3 id="cloud-${part}">${name}</h3><div role="group" aria-labelledby="cloud-${part}" data-part="${part}">${all.map((one) => flip(one.id, one.name, one.what)).join("")}</div></div>`;

// What each view says when it opens, from the same words that the page uses.
const limit = new Set(["limit"]), none = new Set(), fresh = new Set(LEFT[0].starts[0][2]);
const VIEWS = [
  view("job", "Whose job", `<p class="cloud-ask">The same shop, run in four ways. Solid is yours to look after, and the rest is theirs. Pick a layer to see who mends it when it fails.</p>
            <div class="cloud-two">
              <div class="cloud-stacks" data-part="stacks">
                <div class="cloud-heads">${WAYS.map((one) => `<div><h3>${one.name}</h3><p>${one.what}</p></div>`).join("")}</div>
                ${LAYERS.map((one) => `<button type="button" class="cloud-layer" data-id="${one.id}" aria-pressed="false"><span class="cloud-what"><b>${one.name}</b><small>${one.wrong}</small></span>${WAYS.map((way, k) => `<i class="${LAYERS.indexOf(one) < way.yours ? "is-yours" : "is-theirs"}" style="--k:${k}"><span>${LAYERS.indexOf(one) < way.yours ? "Yours" : "Theirs"}</span></i>`).join("")}</button>`).join("\n                ")}
              </div>
              <div class="cloud-told" aria-live="polite"><h3 class="cloud-title" data-part="title">${answer("system").title}</h3><p class="cloud-verdict" data-part="verdict"></p><dl class="cloud-who" data-part="parts"></dl><p class="cloud-point" data-part="real"></p><p data-part="more"></p></div>
            </div>`),
  view("rights", "Who may do what", `<div class="cloud-choices">${pick("Who asks?", "people", PEOPLE.map((one) => [one.id, one.name, one.what]))}${pick("For what?", "asks", ASKS.map((one) => [one.id, one.name]))}</div>
            <div class="cloud-path" data-part="path">
              ${GATES.map((one, k) => `<div class="cloud-gate" data-gate="${one.id}" style="--k:${k + 1}"><i class="cloud-wire"></i><button type="button" class="cloud-name" aria-pressed="false"><b>${one.name}</b><small>${one.what}</small></button><p class="cloud-says" data-says></p>${SWITCHES.filter((s) => s.at === one.id).map((s) => flip(s.id, s.name)).join("")}</div>`).join("\n              ")}
              <div class="cloud-answer" data-part="answer" style="--k:5"><i class="cloud-wire"></i><b data-part="short"></b></div>
            </div>
            <div class="cloud-two is-even">
              <div class="cloud-told" aria-live="polite"><h3 class="cloud-title" data-part="title">${words("dev", "log", limit).title}</h3><p data-part="say"></p></div>
              <div class="cloud-paper"><h3 data-part="paper">${GATES[0].name}</h3><p data-part="empty"></p><div data-part="text"></div></div>
            </div>
            <div class="cloud-read" id="read">
              <h3 class="cloud-title">Read one of yours</h3>
              <p class="cloud-under">Paste a policy, and it is put into plain words. It stays in this browser.</p>
              ${pick("Or look at one of these", "examples", EXAMPLES.map((one) => [one.id, one.name]))}
              <div class="cloud-two is-even">
                <div><label class="visually-hidden" for="cloud-policy">A policy, as JSON</label><textarea id="cloud-policy" data-part="typed" rows="15" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
                <div class="cloud-plain" data-part="plain" aria-live="polite"></div>
              </div>
            </div>`),
  view("open", "Left open", `<div class="cloud-choices">${pick("What is it?", "things", LEFT.map((one) => [one.id, one.name, one.what]))}<div class="cloud-pick"><h3 id="cloud-starts">Begin with</h3><div role="group" aria-labelledby="cloud-starts" data-part="starts"></div></div></div>
            <div class="cloud-two">
              <div class="cloud-lanes" data-part="lanes"></div>
              <div class="cloud-told">
                <div aria-live="polite"><h3 class="cloud-title" data-part="title">${verdict("file", fresh).title}</h3><p data-part="say"></p></div>
                <div class="cloud-point"><h4 data-part="try">${LEFT[0].tries.find((one) => one.id === "link").name}</h4><p data-part="about"></p></div>
                <h4 class="cloud-as">As it stands</h4>
                <dl class="cloud-written" data-part="written"></dl>
              </div>
            </div>`),
  view("stolen", "A stolen key", `<div class="cloud-choices">${pick("What was stolen?", "keys", STARTS.map((one) => [one.id, one.name, one.what]))}${flips("What had you done before?", "cuts", CUTS)}</div>
            <div class="cloud-verdict-line" aria-live="polite"><h3 class="cloud-title" data-part="title">${opens("code", none).title}</h3><p data-part="say"></p></div>
            <div class="cloud-map" data-part="map">
              <svg data-part="lines" aria-hidden="true"></svg>
              <div class="cloud-from"><div class="cloud-card is-in" data-part="first"></div></div>
              <div class="cloud-next" data-part="steps"></div>
              <ul class="cloud-things">${THINGS.map((one) => `<li data-thing="${one.id}"><b>${one.name}</b><span>${one.what}</span><small data-by></small></li>`).join("")}</ul>
            </div>
            <div class="cloud-ends">
              <h3 class="cloud-title">Now you notice. What ends it?</h3>
              <div class="cloud-pick"><h3 id="cloud-steps">What do you do?</h3><div role="group" aria-labelledby="cloud-steps" data-part="do"></div></div>
              <div class="cloud-two">
                <div class="cloud-bars"><ol data-part="bars"></ol><p class="cloud-marks" aria-hidden="true">${MARKS.map(([, name]) => `<span>${name}</span>`).join("")}</p></div>
                <div class="cloud-told" aria-live="polite"><h3 data-part="left">${left("code", none, none).title}</h3><p data-part="why"></p></div>
              </div>
            </div>`),
  view("log", "What is written down", `<div class="cloud-choices">${flips("What had you turned on?", "logs", LOGS)}${pick("When do you look?", "when", WHEN)}</div>
            <div class="cloud-two">
              <div class="cloud-hour">
                <div class="cloud-tops" aria-hidden="true"><span>What the thief did</span>${PLACES.map((one) => `<span>${one.short}</span>`).join("")}</div>
                <ol data-part="hour">${EVENTS.map((one) => `<li><button type="button" data-id="${one.id}" aria-pressed="false"><span class="cloud-what"><time>${one.time}</time> <b>${one.name}</b></span>${PLACES.map((place) => `<i data-place="${place.id}"><span class="visually-hidden"></span></i>`).join("")}</button></li>`).join("")}</ol>
                <ul class="cloud-key"><li class="is-there">It can be found here</li><li class="is-lost">It can be found nowhere</li></ul>
              </div>
              <div class="cloud-told">
                <div aria-live="polite"><h3 class="cloud-title" data-part="title">${logWords(none, "week").title}</h3><p data-part="say"></p></div>
                <div class="cloud-point" aria-live="polite"><h4 data-part="name">${about("copy", none, "week").title}</h4><p><code data-part="real"></code></p><p class="cloud-where" data-part="where"></p><p data-part="note"></p></div>
                <dl class="cloud-written">${PLACES.map((one) => `<div><dt>${one.name}</dt><dd>${one.what}</dd></div>`).join("")}</dl>
              </div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const here = (id, name) => `<a href="${PATH}#${id}">${name}</a>`;
const guide = (id, name) => `<a href="/field-guides/${id}/">${name}</a>`;
const NAMES = [
  ["What everything is in", "Account", "Subscription", "Project"],
  ["What holds many of them", "Organization", "Management group", "Organization and folders"],
  ["Who people sign in as", "IAM Identity Center, or an IAM user", "Microsoft Entra ID", "A Google account, or your own sign-in"],
  ["What a program signs in as", "Role", "Managed identity", "Service account"],
  ["What says who may do what", "Policy", "Role assignment", "Allow policy"],
  ["A limit from above", "Service and resource control policies", "Azure Policy", "Organization policies, and deny policies"],
  ["Where files are kept", "A bucket, in S3", "A container, in Blob Storage", "A bucket, in Cloud Storage"],
  ["The switch against open files", "Block Public Access", "Anonymous access, which is off by default", "Public access prevention"],
  ["A link that opens one file", "Presigned URL, for 7 days at most", "Shared access signature. One signed with the account's key may last for ever", "Signed URL, for 7 days at most"],
  ["The firewall around a server", "Security group", "Network security group", "Firewall rules"],
  ["What was done in it", "CloudTrail's event history, 90 days", "Activity log, 90 days", "Admin Activity logs, 400 days"],
  ["Who read which file", "Data events, off until you ask", "Resource logs, off until you ask", "Data Access logs, off until you ask, apart from BigQuery's"]
];
const HAPPENED = [
  ["Qubole's customers", "October 2026", "Somebody with two of this supplier's sign-ins became the roles that its customers had made for it, external ID and all. Dozens lost data. Most of the roles were no longer in use.", here("open-supplier", "A way in for a supplier")],
  ["Eight minutes", "November 2025", "Keys lay in a public bucket. Their owner could change the code of a function that had every right, and so could the thief, who had the whole account eight minutes later.", here("stolen-code", "A key left in code")],
  ["Amazon's Northern Virginia", "October 2025", "One part of its own DNS failed, and much of the region leans on that part. Whoever ran their shop in that region alone could only wait.", `${here("job-building", "Whose job")}, and <a href="/dns/">DNS</a>`],
  ["Codefinger", "January 2025", "With stolen keys, files in buckets were locked by a feature of the store itself, and only the thief had the key to them. Since April 2026 new buckets refuse that kind of lock.", here("stolen-code", "What a stolen key opens")],
  ["A link from Microsoft", "2023", "Researchers shared some files by a signed link. It was made for the whole store, for writing as well as reading, and until 2051. It opened 38 terabytes of private files.", here("open-file", "A signed link")],
  ["Capital One", "2019", "A badly set up firewall in front of a website passed on the server's own keys. That role could list and read every bucket. More than 100 million applications for a credit card were taken.", here("stolen-server", "The web server's own keys")],
  ["Uber", "2016", "An engineer had put a key on a site where code is shared. It opened files with the names and email addresses of 25 million people.", here("stolen-code", "A key left in code")],
  ["Code Spaces", "2014", "The company changed its passwords when it noticed. The thief had made other sign-ins by then, and used them to delete the servers and the copies.", here("stolen-code", "Now you notice")]
];
const DO = [
  ["Lock the first user away", "It needs no yes from anybody, and only a limit from above holds it back.", "No keys for it, a second step to sign in, and use it for nothing that somebody else can do. Limits do not bind the account at the very top, so keep nothing else in that one."],
  ["Have no keys that last", "They work until somebody turns them off, and they are the ones that turn up in code.", "People sign in for some hours, servers have roles, and a build service gets a new token for each run. Name the project in the role's policy."],
  ["Guard the right to hand out rights", "Whoever has it can have the rest.", "Few people, and a ceiling on those who must have it. Name the roles that may be handed to a server, never all of them."],
  ["Give little, and look at what is used", "Nobody complains about a right that they have too many of.", "IAM Access Analyzer lists the rights and roles that nobody has used, and what is open to other accounts."],
  ["Block public access for the whole company", "One switch is easier to check than a thousand buckets.", "S3 has one for all accounts at once since November 2025. Copies of disks have a switch of their own, in each region."],
  ["Keep a copy where your own account cannot delete it", "Whoever gets into yours can delete both.", "Another account, with other people in charge, and a lock on the files for some weeks."],
  ["Turn on the logs before you need them", "You cannot turn them on for last month.", "One trail for every account and region, run by the company above. File events for the buckets that matter."],
  ["Let servers give out keys in the new way only", "The old way answers any simple request, and a flawed website can be made to send one.", `Require IMDSv2 on all of them: ${observer("service-aws-ec2-instance-metadata-service", "how it works")}.`],
  ["Practise taking a key away", "It takes several steps, and the first one feels like enough.", `Know them before the day: ${here("stolen-code", "see what each of them ends")}.`]
];
const WATCH = [
  ["A key used from an address that it never came from", "It has been copied.", `${observer("attack-cloud-access-key-theft", "Access key theft")} and ${observer("attack-instance-metadata-credential-theft", "a server's own keys")}`],
  ["A new user, or a second key for an old one", "Somebody means to come back.", observer("attack-cloud-account-takeover", "Account takeover")],
  ["A policy that suddenly allows more", "Somebody is giving themselves the rest.", `${observer("attack-cloud-iam-policy-abuse", "Policy abuse")} and ${observer("attack-cloud-role-privilege-escalation", "stronger roles")}`],
  ["A trail that is stopped or changed", "There is hardly ever a good reason.", observer("attack-cloud-audit-log-tampering", "Tampering with the log")],
  ["A bucket or a copy of a disk that is made public", "A mistake, or a way to carry it out.", `${observer("attack-exposed-object-storage", "Open storage")} and ${observer("attack-public-cloud-snapshot-sharing", "public copies")}`],
  ["Many refusals in a row, from one key", "Somebody is trying what it may do.", guide("aws", "The AWS guide")],
  ["Servers in a region that you do not use", "Somebody is using your account to make money.", observer("attack-cryptojacking", "Cryptojacking")],
  ["A supplier's role at work at an odd hour, or after a long rest", "The supplier may have been broken into.", here("open-supplier", "A way in for a supplier")]
];
const AWS = "https://docs.aws.amazon.com", IAM = `${AWS}/IAM/latest/UserGuide`, S3 = `${AWS}/AmazonS3/latest/userguide`, TRAIL = `${AWS}/awscloudtrail/latest/userguide`, EC2 = `${AWS}/AWSEC2/latest/UserGuide`, AZURE = "https://learn.microsoft.com/en-us/azure", GOOGLE = "https://cloud.google.com";
const SOURCES = [
  ["Whose job each layer is (Microsoft)", `${AZURE}/security/fundamentals/shared-responsibility`], ["The same, from Amazon", "https://aws.amazon.com/compliance/shared-responsibility-model/"], ["Who updates a function's language (Amazon)", `${AWS}/lambda/latest/dg/runtimes-update.html`],
  ["How a request is decided (Amazon)", `${IAM}/reference_policies_evaluation-logic_policy-eval-denyallow.html`], ["From another account", `${IAM}/reference_policies_evaluation-logic-cross-account.html`], ["A ceiling: permissions boundaries", `${IAM}/access_policies_boundaries.html`], ["Limits from above: service control policies", `${AWS}/organizations/latest/userguide/orgs_manage_policies_scps.html`], ["Conditions, and a fact that is missing", `${IAM}/reference_policies_elements_condition_operators.html`], ["Who can be named in a policy", `${IAM}/reference_policies_elements_principal.html`], ["Handing a role to a service", `${IAM}/id_roles_use_passrole.html`], ["The first user", `${IAM}/id_root-user.html`], ["And a bucket's policy", `${AWS}/AmazonS3/latest/API/API_GetBucketPolicy.html`],
  ["Block Public Access (S3)", `${S3}/access-control-block-public-access.html`], ["On for new buckets since April 2023", "https://aws.amazon.com/about-aws/whats-new/2022/12/amazon-s3-automatically-enable-block-public-access-disable-access-control-lists-buckets-april-2023/"], ["For a whole company, November 2025", "https://aws.amazon.com/about-aws/whats-new/2025/11/amazon-s3-block-public-access-organization-level-enforcement/"], ["Lists on files, and turning them off", `${S3}/about-object-ownership.html`], ["Signed links, and how long they last", `${S3}/using-presigned-url.html`], ["Files are encrypted since January 2023", `${S3}/bucket-encryption.html`], ["With a key of your own", `${S3}/UsingKMSEncryption.html`], ["With a customer's key, off since April 2026", `${S3}/ServerSideEncryptionCustomerKeys.html`], ["A lock on files", `${S3}/object-lock.html`], ["Security groups", `${AWS}/vpc/latest/userguide/vpc-security-groups.html`], ["A database without a public address", `${AWS}/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html`], ["Sharing a copy of a disk", `${AWS}/ebs/latest/userguide/ebs-modifying-snapshot-permissions.html`], ["And blocking it", `${AWS}/ebs/latest/userguide/block-public-access-snapshots.html`], ["External IDs", `${IAM}/confused-deputy.html`],
  ["How long a session lasts", `${IAM}/id_credentials_temp_request.html`], ["Ending a role's sessions", `${IAM}/id_roles_use_revoke-sessions.html`], ["Taking away rights from a session", `${IAM}/id_credentials_temp_control-access_disable-perms.html`], ["A server's own keys", `${EC2}/iam-roles-for-amazon-ec2.html`], ["A person's sign-in, and their roles", `${AWS}/singlesignon/latest/userguide/authconcept.html`], ["What to do about a key that got out", "https://aws.amazon.com/blogs/security/what-to-do-if-you-inadvertently-expose-an-aws-access-key/"], ["Rights that nobody uses", `${IAM}/what-is-access-analyzer.html`],
  ["The history that every account has", `${TRAIL}/view-cloudtrail-events.html`], ["File events, off by default", `${TRAIL}/logging-data-events-with-cloudtrail.html`], ["Which calls on files are which", `${S3}/cloudtrail-logging-s3-info.html`], ["Where calls without a region are kept", `${TRAIL}/cloudtrail-concepts.html`], ["A trail that members cannot change", `${TRAIL}/creating-trail-organization.html`], ["The network's log", `${AWS}/vpc/latest/userguide/flow-logs.html`], ["What it leaves out", `${AWS}/vpc/latest/userguide/flow-logs-limitations.html`], ["What raises an alarm (GuardDuty)", `${AWS}/guardduty/latest/ug/guardduty_finding-types-iam.html`], ["How long alarms are kept", "https://aws.amazon.com/guardduty/faqs/"],
  ["Azure's activity log", `${AZURE}/azure-monitor/platform/activity-log`], ["Azure's open files", `${AZURE}/storage/blobs/anonymous-read-access-prevent`], ["Azure's shared access signatures", `${AZURE}/storage/common/storage-sas-overview`], ["Azure's role assignments", `${AZURE}/role-based-access-control/overview`], ["Google Cloud's audit logs", `${GOOGLE}/logging/docs/audit`], ["How long it keeps them", `${GOOGLE}/logging/quotas`], ["Google Cloud's public access prevention", `${GOOGLE}/storage/docs/public-access-prevention`], ["Its signed links", `${GOOGLE}/storage/docs/access-control/signed-urls`], ["Its policies", `${GOOGLE}/iam/docs/overview`],
  ["Qubole's customers (Wiz)", "https://www.wiz.io/blog/qubole-cross-account-access-abused-in-the-wild"], ["Dozens of them (BleepingComputer)", "https://www.bleepingcomputer.com/news/security/hackers-exploit-trusted-aws-access-to-breach-multiple-cloud-environments/"], ["Eight minutes (Sysdig)", "https://www.sysdig.com/blog/ai-assisted-cloud-intrusion-achieves-admin-access-in-8-minutes"], ["Amazon, October 2025", "https://aws.amazon.com/message/101925/"], ["Codefinger (Halcyon)", "https://www.halcyon.ai/blog/abusing-aws-native-services-ransomware-encrypting-s3-buckets-with-sse-c"], ["Snowflake's customers (Mandiant)", "https://cloud.google.com/blog/topics/threat-intelligence/unc5537-snowflake-data-theft-extortion"], ["UniSuper (Google Cloud)", "https://cloud.google.com/blog/products/infrastructure/details-of-google-cloud-gcve-incident"], ["Microsoft's link (Wiz)", "https://www.wiz.io/blog/38-terabytes-of-private-data-accidentally-exposed-by-microsoft-ai-researchers"], ["Toyota (TechCrunch)", "https://techcrunch.com/2023/05/12/toyota-japan-exposed-millions-locations-videos/"], ["OVH's fire (Data Center Knowledge)", "https://www.datacenterknowledge.com/uptime/fire-has-destroyed-ovh-s-strasbourg-data-center-sbg2-"], ["Capital One (Krebs on Security)", "https://krebsonsecurity.com/2019/08/what-we-can-learn-from-the-capital-one-hack/"], ["Uber (US Federal Trade Commission)", "https://www.ftc.gov/news-events/news/press-releases/2018/04/uber-agrees-expanded-settlement-ftc-related-privacy-security-claims"], ["Code Spaces (Ars Technica)", "https://arstechnica.com/information-technology/2014/06/aws-console-breach-leads-to-demise-of-service-with-proven-backup-plan/"]
];

const url = `${SITE}${PATH}`;
const description = "How a cloud account works, drawn: which parts are yours to look after, who may do what and why, how files are left open, what a stolen key opens and what ends it, and what is written down.";
const heading = "The cloud: who may do what, and what is left open";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "The cloud", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows, kind = "") => `<table class="cloud-table${kind}"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${heading} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${heading}" />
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
    <a class="skip-to-content" href="#account">Skip to the drawings</a>
    <div class="page-shell">
      ${renderHeader({ label: "The cloud", current: "" })}
      <main class="cloud-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">The cloud</span></nav>
        <div class="cloud" id="account">
          <header class="cloud-intro">
            <h1>The cloud<span class="signal-stop">.</span></h1>
            <p>In the cloud there is no door to lock. Everything is asked for over the internet, and a few lines of text say who gets it. So what counts is who may do what, what was left open, and what was written down.</p>
          </header>
          <nav class="cloud-tabs" aria-label="The cloud">${TABS.map(([id, name]) => `<a href="${PATH}#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="cloud-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="cloud-below" aria-labelledby="cloud-names">
          <h2 id="cloud-names">The same things in three clouds</h2>
          <p>The drawings follow Amazon's rules, as those are the best described. The ideas are the same in all three, and the names are not. There is a guide to each: ${guide("aws", "AWS")}, ${guide("azure", "Azure")} and ${guide("gcp", "Google Cloud")}.</p>
          ${table(["What it is", "Amazon (AWS)", "Microsoft (Azure)", "Google Cloud"], NAMES, " is-names")}
        </section>
        <section class="cloud-below" aria-labelledby="cloud-really">
          <h2 id="cloud-really">Ones that really happened</h2>
          ${table(["Name", "When", "What it was", "See"], HAPPENED, " is-four")}
        </section>
        <section class="cloud-below" aria-labelledby="cloud-do">
          <h2 id="cloud-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="cloud-below" aria-labelledby="cloud-watch">
          <h2 id="cloud-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="cloud-below" aria-labelledby="cloud-private">
          <h2 id="cloud-private">What is real here</h2>
          <p>The shop, its account and everybody in it are made up, and the account numbers, addresses and names are set aside for examples. The rules are real. Who gets in is worked out from real policies, in the order that Amazon uses, and checked against the examples in its own pages. Session policies and resource control policies are left out of the drawing. The times and the defaults are the ones that Amazon comes with, and yours may be set to others. Nothing you do or paste here is sent anywhere.</p>
          <details class="cloud-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}cloud-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "The cloud", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("The cloud", "Who may do what, what is left open, what a stolen key opens", "", ["cloud", "cloud security", "cloud computing", "cloud account", "how the cloud works"]),
  entry("Whose job it is in the cloud", "Which parts are yours, in four ways of running the same shop", "job", ["shared responsibility model", "shared responsibility", "iaas", "paas", "saas", "iaas paas saas", "serverless"]),
  entry("Who may do what in the cloud", "How policies add up, gate by gate, and why one no is enough", "rights", ["iam policy evaluation", "policy evaluation", "explicit deny", "implicit deny", "permissions boundary", "service control policy", "scp", "resource policy", "bucket policy", "cross account access"]),
  entry("Read a cloud policy in plain words", "Paste one, and see what it allows and what to look at twice", "read", ["iam policy", "policy reader", "explain policy", "iam policy explained", "policy json", "trust policy", "principal star"]),
  entry("How a file in the cloud is left open", "Three ways it happens, and what stops each of them", "open-file", ["open bucket", "open buckets", "block public access", "signed link", "bucket acl", "leaky bucket"]),
  entry("How a cloud database is left open", "Straight at it, or through a copy of its disk", "open-database", ["public database", "security group", "public snapshot", "exposed database"]),
  entry("A way in for a supplier", "A role they can become, and who else can", "open-supplier", ["external id", "confused deputy", "third party role", "assume role", "cross account role", "qubole"]),
  entry("What a stolen cloud key opens", "What it can do, who it can become, and what ends it", "stolen", ["stolen access key", "stolen cloud key", "passrole", "revoke sessions", "rotate credentials", "session token", "blast radius"]),
  entry("What a cloud account writes down", "Ten steps of a thief, and where each of them can be found", "log", ["cloudtrail data events", "event history", "data events", "cloud logging", "stoplogging", "organization trail"])
];

let stale = false;
for (const [file, content] of [["cloud/index.html", page], ["cloud/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-cloud.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`The cloud: ${LAYERS.length} layers, ${PEOPLE.length * ASKS.length} requests, ${LEFT.length} things left open and ${EVENTS.length} steps${CHECK ? ", up to date" : ""}`);
