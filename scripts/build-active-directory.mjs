import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ASKERS, CONTROLLERS, LINKS as OFFICES, SITES, STORIES } from "../active-directory/copies.js";
import { OBJECTS, VIEWERS } from "../active-directory/directory.js";
import { BACK, CLOUD, PLACE, TRUSTS } from "../active-directory/neighbours.js";
import { POLICIES, SETTINGS, TARGETS } from "../active-directory/rules.js";
import { FIXES, LINKS, STARTS } from "../active-directory/way.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Active Directory (/active-directory/): the list that most companies run on. The list itself
 * and who may change it, Group Policy, how the copies keep up, what falls with what, and the
 * way up from one tricked person to everything. directory.js, rules.js, copies.js,
 * neighbours.js and way.js hold the rules and the words: none of them has a page, so the tests
 * can check them. directory-page.js draws. This writes active-directory/index.html and
 * index.json, the Ctrl+K entries. Run `node scripts/build-active-directory.mjs`; CI runs it
 * with --check and fails if the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/active-directory/";
const V = "di10"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["list", "The list"], ["rules", "The rules"], ["copies", "The copies"], ["others", "The neighbours"], ["way", "The way up"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="dir-view" data-view="${id}" aria-labelledby="dir-title-${id}" hidden>
            <h2 class="visually-hidden" id="dir-title-${id}">${title}</h2>
            ${inside}
          </section>`;
/** A row of buttons, one of them pressed. */
const pick = (name, part, items, hint = "") => `<div class="dir-pick"${hint}><h3 id="dir-${part}">${name}</h3><div role="group" aria-labelledby="dir-${part}" data-part="${part}">${items.map(([id, label, more]) => `<button type="button" data-id="${id}" aria-pressed="false">${label}${more ? `<small>${more}</small>` : ""}</button>`).join("")}</div></div>`;
const lines = '<svg data-part="lines" aria-hidden="true"></svg>';
const site = (id) => SITES[CONTROLLERS.find((one) => one.id === id).site];
const placeBox = (id) => `<div class="dir-place" data-place="${id}"><button type="button" aria-pressed="false"><b>${PLACE[id].name}</b><span>${PLACE[id].what}</span></button><strong data-result></strong><p data-say></p></div>`;

const VIEWS = [
  view("list", "The list", `${pick("Look at it as", "who", VIEWERS)}
            <p class="dir-count" data-part="count" role="status"></p>
            <div class="dir-list">
              <div>
                <div class="dir-map" data-part="map"></div>
                <ul class="dir-key"><li class="is-mine" data-part="may">May change it</li><li class="is-read">May only read it</li><li class="is-hidden">Hidden from everybody</li></ul>
              </div>
              <div class="dir-record" data-part="record" aria-live="polite">
                <h3 class="dir-title" data-part="name">Server team</h3>
                <p class="dir-kind" data-part="kind"></p>
                <dl class="dir-fields" data-part="fields"></dl>
                <h4>Who can change it</h4>
                <ul class="dir-holders" data-part="holders"></ul>
              </div>
            </div>`),
  view("rules", "The rules", `<div class="dir-choices">${pick("Which computer?", "targets", TARGETS)}
              <div class="dir-pick"><h3 id="dir-switches">Two ways to change who wins</h3><div role="group" aria-labelledby="dir-switches"><button type="button" class="dir-switch" data-part="enforce" aria-pressed="false">Enforce Company standard<small>so that no folder can change it</small></button><button type="button" class="dir-switch" data-part="block" aria-pressed="false"><span>Block</span><small>what comes from above</small></button></div></div>
            </div>
            <div class="dir-rules">
              <div class="dir-policies" data-part="drawing">
                ${lines}
                <div class="dir-heads" aria-hidden="true"><span>Read in this order</span>${SETTINGS.map(([, name]) => `<span>${name}</span>`).join("")}</div>
                <ol data-part="rows"></ol>
                <div class="dir-ends" data-part="ends"><h3><b data-part="target">FS01</b> ends up with</h3>${SETTINGS.map(([id, name]) => `<button type="button" data-id="${id}" aria-pressed="false">${name}</button>`).join("")}</div>
              </div>
              <div class="dir-told" aria-live="polite">
                <h3 class="dir-title" data-part="title">Firewall</h3>
                <p data-part="say"></p>
                <p class="dir-point">Each computer reads its policies again about every 90 minutes, and a domain controller every five. So a change here is on every computer within two hours, whoever made it.</p>
              </div>
            </div>`),
  view("copies", "The copies", `${pick("What happens?", "stories", STORIES.map((one) => [one.id, one.name]))}
            <div class="dir-copies">
              <div>
                <div data-part="timed">
                  <div class="dir-lanes" data-part="lanes">
                    ${lines}
                    ${["dc2", "dc1", "dc3"].map((id) => `<div class="dir-lane"><h3>${id.toUpperCase()}<small>${site(id)}</small></h3><div class="dir-bar" data-bar="${id}"></div><p data-state="${id}"></p></div>`).join("\n                    ")}
                    <div class="dir-lane is-axis" aria-hidden="true"><div class="dir-axis">${[["0", "Now"], ["1", "15 s"], ["2", "1 min"], ["3", "5 min"], ["4", "15 min"], ["6", "1 hour"], ["7", "3 hours"]].map(([k, name]) => `<span style="--k:${k}">${name}</span>`).join("")}</div></div>
                    <div class="dir-lane is-time"><label for="dir-time" data-part="clock">At once</label><input type="range" id="dir-time" data-part="time" min="0" max="800" step="1" value="0"></div>
                  </div>
                </div>
                <div data-part="vault" hidden>
                  <div class="dir-pair" data-part="pair"><p data-part="asker"></p><i aria-hidden="true"></i><p><b>DC1</b><span>Head office</span></p></div>
                  <h3 data-part="many">Passwords</h3>
                  <ul class="dir-safe" data-part="safe"></ul>
                </div>
              </div>
              <div class="dir-told" aria-live="polite">
                <div data-part="offices">${pick("The two offices talk", "links", OFFICES.map((one) => [one.id, one.name, one.say]))}</div>
                <button type="button" class="dir-switch" data-part="twice" aria-pressed="false" hidden>r.lopez changes it twice</button>
                <div data-part="asks" hidden>${pick("Who asks?", "askers", ASKERS)}</div>
                <button type="button" class="dir-switch" data-part="kept" aria-pressed="false" hidden>Make it a read-only one</button>
                <h3 class="dir-title" data-part="title">${STORIES[0].name}</h3>
                <p data-part="say"></p>
                <p class="dir-helps"><b>What helps</b><span data-part="helps"></span></p>
              </div>
            </div>`),
  view("others", "The neighbours", `<p class="dir-ask">Pick one to be taken over, and see what falls with it. The arrows show which way people can go.</p>
            <div class="dir-others" data-part="drawing">
              ${lines}
              ${placeBox("cloud")}
              <div class="dir-forest is-ours" data-forest="ours"><h3>One forest</h3>${placeBox("corp")}${placeBox("factory")}</div>
              <div class="dir-forest is-theirs" data-forest="theirs"><h3>Another forest</h3>${placeBox("partner")}</div>
              <div class="dir-how">
                ${pick("The trust with partner.example", "trust", TRUSTS)}
                ${pick("Who runs the cloud?", "cloud", CLOUD)}
                ${pick("Are new passwords copied back from it?", "back", BACK)}
              </div>
            </div>
            <p class="dir-point"><b data-part="words"></b> The thick frame is the only real wall here.</p>`),
  view("way", "The way up", `<div class="dir-top">${pick("Where does it start?", "starts", STARTS)}</div>
            <div class="dir-way">
              <div class="dir-climb" data-part="drawing"><div data-part="bands"></div>${lines}</div>
              <div class="dir-steps" aria-live="polite">
                <h3 class="dir-title" data-part="title" tabindex="-1">The way up</h3>
                <p data-part="say" hidden></p>
                <ol data-part="steps"></ol>
                <p class="dir-point">Every link that goes up a level is a mistake, and each has something that takes it away. The links that stay are people doing their jobs.</p>
              </div>
              <div class="dir-fixes"><h3>What the company could do</h3><ul data-part="fixes">${FIXES.map((one) => `<li><button type="button" class="dir-switch" data-id="${one.id}" aria-pressed="false">${one.name}</button><p>${one.how}</p></li>`).join("")}</ul><button type="button" class="dir-undo" data-part="undo" hidden>Undo them all</button></div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const here = (id, name) => `<a href="${PATH}#${id}">${name}</a>`;
const cve = (id) => `<a href="/watchfloor/?cve=${id}">${id}</a>`;
const WORDS = [
  ["Active Directory", "Microsoft's list of a company's people, computers and groups, with the rules for them. Its full name now is Active Directory Domain Services."],
  ["Domain", "One list, and everybody who is on it."],
  ["Domain controller", "A server that holds a copy of the list and answers for it. Signing in goes through one."],
  ["Forest", "One or more domains that share an owner. This is the real wall, and a domain is not."],
  ["Organisational unit (OU)", "A folder. A right or a policy that is given to it goes for everything in it."],
  ["Group Policy", `Settings that computers and people read from the list. They are kept in SYSVOL, a shared folder on every domain controller that everybody can read. ${here("rules-fs01", "See The rules")}.`],
  ["LDAP", `How programs read the list, and change it. ${observer("service-ldap", "More about LDAP")}.`],
  ["Kerberos", `Signing in with tickets, which domain controllers give out. <a href="/signing-in/#follow-windows">Follow one</a>.`],
  ["Replication", "How the copies of the list keep up with each other."],
  ["Service account", "An account for a program. Nobody sits at it, so nobody notices when somebody else does."],
  ["krbtgt", "The account whose password signs every ticket. Whoever has it can write their own, which is called a golden ticket."],
  ["Microsoft Entra ID", "The cloud's own list. It used to be called Azure AD, but it works in another way: it has no folders and no Group Policy."]
];
const HAPPENED = [
  ["Maersk", "2017", "NotPetya wiped about 150 domain controllers at once. Each was the backup for the others, so there was no other. One was left, in Ghana, where a power cut had taken it off the network.", `${here("copies-stolen", "The copies")}, and <a href="/threat-actors/sandworm-team/">Sandworm</a>`],
  ["Storm-0501", "2025", "They took over a company's domains, then its server for copying accounts to the cloud. A cloud administrator was one of the copied accounts and had no second step. They deleted the data and the backups, and asked for money.", here("others-corp", "The neighbours")],
  ["SwiftSlicer", "2023", "A program that wipes computers, sent out through Group Policy in a network in Ukraine. Every computer fetched it for itself.", `${here("rules-fs01", "The rules")}, and <a href="/threat-actors/sandworm-team/">Sandworm</a>`],
  ["BadSuccessor", `2025, ${cve("CVE-2025-53779")}`, "Windows Server 2025 has a new kind of account that can take another's place. Anybody who could make one, in any folder, could take the place of an administrator.", here("list-f-service", "Service accounts")],
  ["noPac", `2021, ${cve("CVE-2021-42278")} and ${cve("CVE-2021-42287")}`, "Any member of staff could add a computer to the list, rename it after a domain controller, and be taken for one.", here("list-corp", "The number of computers")],
  ["Zerologon", `2020, ${cve("CVE-2020-1472")}`, "Anybody who could reach a domain controller over the network could pretend to be a computer it knew, without a password, and take the domain.", here("copies-copy", "The copies")],
  ["Passwords in policies", `2014, ${cve("CVE-2014-1812")}`, "A policy could set a password on every computer. It was locked with a key that anybody could look up, in a folder that everybody can read. Old ones are still found.", observer("artefact-group-policy-preferences-cpassword", "What one looks like")]
];
const DO = [
  ["Give each administrator an account for each level", "Whoever runs a computer can act as anybody who is signed in on it.", "One for mail, one for servers, one for the domain. Use policies to stop each from signing in on a lower level."],
  ["Guard four kinds of server alike", "Domain controllers, the server that copies to the cloud, the one that gives out certificates, and the backups each lead to everything.", "The same few people, from computers that they use for nothing else."],
  ["Turn on Windows LAPS", "One administrator's password on every computer means that one computer is every computer.", "It comes with Windows. Let the help desk read the passwords for office computers, and only those."],
  ["Use managed service accounts", "Anybody signed in may take away something locked with a service account's password, and guess.", "Where a program cannot use one, give it a long random password, and only the rights that it needs."],
  ["Look for rights that nobody needs", "Rights are given for a project, and outlive it.", "Look twice a year, with a tool that draws them. Start with who may change groups, and who may ask for a copy."],
  ["Set the number of computers to 0", "As it comes, every member of staff may add ten to the list.", "It is <code>ms-DS-MachineAccountQuota</code>, at the top of the domain."],
  ["Put top administrators in Protected Users", "It keeps their passwords out of other computers' memory, and stops NTLM and old kinds of encryption.", "Try it with one account first. Leave service accounts and computers out of it."],
  ["Keep a copy that nothing can reach", "Every domain controller can be wiped at once.", "A backup of one, off the network. Then practise bringing the whole forest back from it."]
];
const WATCH = [
  ["A domain controller asked for a copy by an address that is not one", "Somebody has everybody's passwords.", `${observer("attack-dcsync", "DCSync")} and ${observer("evt-4662", "event 4662")}`],
  ["One person asking for tickets to many services", "They are taking them away to guess at.", `${observer("attack-kerberoasting", "Kerberoasting")} and ${observer("evt-4769", "event 4769")}`],
  ["Somebody new in Domain Admins", "The end of the way up, or the start of a way back in.", observer("evt-4728", "Event 4728")],
  ["A policy that was changed at an odd hour", "Every computer under it is about to run something.", `${observer("attack-group-policy-abuse", "Group Policy abuse")} and ${observer("evt-5136", "event 5136")}`],
  ["A new computer, added by somebody who does not add computers", "A first step in several ways up.", observer("evt-4741", "Event 4741")],
  ["A certificate asked for in another person's name", "A way in that a new password does not stop.", `${observer("attack-ad-cs-certificate-abuse", "Certificate abuse")} and ${observer("evt-4886", "event 4886")}`],
  ["A copy of NTDS.dit anywhere but on a domain controller", "It is the list itself, passwords and all.", `${observer("artefact-ntds-dit", "NTDS.dit")} and ${observer("attack-ntdsdit-theft", "its theft")}`]
];
const LEARN = "https://learn.microsoft.com/en-us", OLD = `${LEARN}/previous-versions/windows/it-pro`, ADDS = `${LEARN}/windows-server/identity/ad-ds`, POL = `${OLD}/windows-10/security/threat-protection/security-policy-settings`, HYBRID = `${LEARN}/entra/identity/hybrid/connect`, MITRE = "https://attack.mitre.org/techniques", NVD = "https://nvd.nist.gov/vuln/detail", BLOG = "https://www.microsoft.com/en-us/security/blog", KB = "https://support.microsoft.com/en-us/topic";
const SOURCES = [
  ["Seventeen ways in, and what stops them (six countries' cyber agencies)", "https://www.cyber.gov.au/business-government/detecting-responding-to-threats/detecting-and-mitigating-active-directory-compromises"], ["What Active Directory is", `${ADDS}/get-started/virtual-dc/active-directory-domain-services-overview`], ["Domains and forests", `${OLD}/windows-server-2003/cc759073(v=ws.10)`], ["Its groups, and what each may do", `${ADDS}/manage/understand-security-groups`], ["Its own accounts, krbtgt too", `${ADDS}/manage/understand-default-user-accounts`],
  ["Ten computers each", `${LEARN}/windows/win32/adschema/a-ms-ds-machineaccountquota`], ["Nobody can read a password", `${LEARN}/troubleshoot/windows-server/active-directory/change-windows-active-directory-user-password`], ["Passwords of computers", `${POL}/domain-member-maximum-machine-account-password-age`], ["Protected accounts and AdminSDHolder", `${ADDS}/plan/security-best-practices/appendix-c--protected-accounts-and-groups-in-active-directory`], ["The right to ask for a copy", `${LEARN}/troubleshoot/windows-server/windows-security/grant-replicating-directory-changes-permission-adma-service`],
  ["How policies are read, and which wins", `${LEARN}/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing`], ["Where policies are kept", `${LEARN}/previous-versions/windows/desktop/policy/group-policy-storage`], ["Password rules come from the domain", `${POL}/account-policies`], ["Password rules for some people", `${ADDS}/get-started/adac/fine-grained-password-policies`],
  ["How the copies keep up", `${OLD}/windows-server-2003/cc772726(v=ws.10)`], ["Every three hours, or fifteen minutes", `${OLD}/windows-server-2003/cc755994(v=ws.10)`], ["Fifteen seconds in one building", `${LEARN}/troubleshoot/windows-server/active-directory/modify-default-intra-site-dc-replication-interval`], ["Who hears about new passwords first", `${LEARN}/troubleshoot/windows-server/active-directory/fsmo-roles`], ["Read-only domain controllers", `${OLD}/windows-server-2008-r2-and-2008/cc732801(v=ws.10)`], ["When one of those is stolen", `${OLD}/windows-server-2008-r2-and-2008/cc835490(v=ws.10)`], ["How long a ticket lasts", `${POL}/maximum-lifetime-for-user-ticket`],
  ["Whoever runs one domain runs the forest", `${ADDS}/plan/service-administrator-scope-of-authority`], ["Which way a trust goes", `${LEARN}/entra/identity/domain-services/concepts-forest-trust`], ["What another forest's people may do", `${OLD}/windows-server-2003/cc755321(v=ws.10)`], ["Copying accounts to the cloud, and its rights", `${HYBRID}/reference-connect-accounts-permissions`], ["Guard that server like a domain controller", `${HYBRID}/how-to-connect-install-prerequisites`], ["Copying passwords to the cloud", `${HYBRID}/how-to-connect-password-hash-synchronization`], ["Copying new ones back", `${LEARN}/entra/identity/authentication/concept-sspr-writeback`], ["Keep the cloud's administrators apart", `${LEARN}/entra/architecture/protect-m365-from-on-premises-attacks`], ["Active Directory and Entra ID compared", `${LEARN}/entra/fundamentals/compare`],
  ["Levels, and keeping to them", `${LEARN}/security/privileged-access-workstations/privileged-access-access-model`], ["Which ways of signing in leave a password behind", `${LEARN}/windows-server/identity/securing-privileged-access/reference-tools-logon-types`], ["Windows LAPS", `${LEARN}/windows-server/identity/laps/laps-overview`], ["Managed service accounts", `${ADDS}/manage/group-managed-service-accounts/group-managed-service-accounts/group-managed-service-accounts-overview`], ["Guessing a service account's password", `${BLOG}/2024/10/11/microsofts-guidance-to-help-mitigate-kerberoasting/`], ["Certificate forms that let too much through", `${LEARN}/defender-for-identity/security-posture-assessments/certificates`], ["Protected Users", `${LEARN}/windows-server/security/credentials-protection-and-management/protected-users-security-group`], ["Changing krbtgt twice", `${ADDS}/manage/forest-recovery-guide/ad-forest-recovery-reset-the-krbtgt-password`], ["Bringing a forest back", `${ADDS}/manage/forest-recovery-guide/ad-forest-recovery-guide`],
  ["Maersk and NotPetya (Wired)", "https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/"], ["Storm-0501 (Microsoft)", `${BLOG}/2025/08/27/storm-0501s-evolving-techniques-lead-to-cloud-based-ransomware/`], ["SwiftSlicer (ESET)", "https://www.welivesecurity.com/2023/01/27/swiftslicer-new-destructive-wiper-malware-ukraine/"], ["BadSuccessor, after the fix (Akamai)", "https://www.akamai.com/blog/security-research/badsuccessor-is-dead-analyzing-badsuccessor-patch"], ["CVE-2021-42278", `${KB}/kb5008102-active-directory-security-accounts-manager-hardening-changes-cve-2021-42278-5975b463-4c95-45e1-831a-d120004e258e`], ["CVE-2020-1472", `${NVD}/CVE-2020-1472`], ["CVE-2014-1812", `${NVD}/CVE-2014-1812`],
  ["DCSync (MITRE ATT&amp;CK)", `${MITRE}/T1003/006/`], ["Changing policies (MITRE ATT&amp;CK)", `${MITRE}/T1484/001/`], ["Kerberoasting (MITRE ATT&amp;CK)", `${MITRE}/T1558/003/`], ["Flaws that are being used (CISA)", "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"]
];

const url = `${SITE}${PATH}`;
const description = "How a company's list of people and computers works, drawn: who can change it, which policy wins, how the copies keep up, and the way up from one tricked person to everything.";
const heading = "Active Directory: who controls what, and the way up";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Active Directory", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows, kind = "") => `<table class="dir-table${kind}"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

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
    <link rel="stylesheet" href="${PATH}directory.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#who">Skip to the drawings</a>
    <div class="page-shell">
      ${renderHeader({ label: "Active Directory", current: "" })}
      <main class="dir-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Active Directory</span></nav>
        <div class="dir" id="who">
          <header class="dir-intro">
            <h1>Active Directory<span class="signal-stop">.</span></h1>
            <p>Most companies run on one list. It says who everybody is, and what each of them may do. So the question is who can change it.</p>
          </header>
          <nav class="dir-tabs" aria-label="Active Directory">${TABS.map(([id, name]) => `<a href="${PATH}#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="dir-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="dir-below" aria-labelledby="dir-words">
          <h2 id="dir-words">The words</h2>
          ${table(["Word", "What it is"], WORDS)}
        </section>
        <section class="dir-below" aria-labelledby="dir-real">
          <h2 id="dir-real">Ones that really happened</h2>
          ${table(["Name", "When", "What it was", "See"], HAPPENED, " is-four")}
        </section>
        <section class="dir-below" aria-labelledby="dir-do">
          <h2 id="dir-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="dir-below" aria-labelledby="dir-watch">
          <h2 id="dir-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="dir-below" aria-labelledby="dir-private">
          <h2 id="dir-private">What is real here</h2>
          <p>The company, its people and its mistakes are made up. The rules are not: the order of policies, the waits between copies and the rights are the ones that Windows comes with. A real list has many more groups and parts to each record. Nothing you do here is sent anywhere.</p>
          <details class="dir-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}directory-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Active Directory", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Active Directory", "Who controls what in a company, drawn", "", ["ad", "ad ds", "active directory domain services", "windows domain", "domain", "ldap", "directory", "domain admin", "active directory security"]),
  entry("What is on the list", "Every person, computer and group, and who can change each", "list", ["ou", "organisational unit", "organizational unit", "acl", "dacl", "object permissions", "delegation", "bloodhound", "adminsdholder", "machine account quota", "ms-ds-machineaccountquota"]),
  entry("krbtgt", "The account whose password signs every ticket", "list-krbtgt", ["krbtgt password", "golden ticket key"]),
  entry("Which Group Policy wins", "Computer, site, domain, folder: the last one to speak", "rules-ws-0412", ["gpo", "group policy", "lsdou", "policy order", "enforced", "block inheritance", "resultant set of policy", "rsop", "gpresult", "sysvol"]),
  entry("Where a password rule has to be", "Only the domain's own policy counts for people on the list", "rules-dc1-password", ["domain password policy", "minimum password length", "default domain policy", "fine-grained password policy"]),
  entry("How domain controllers keep up", "Turn an account off, and see when the branch hears", "copies-leaver", ["replication", "ad replication", "sites and services", "site link", "pdc emulator", "fsmo", "disabled account still works", "domain controller", "dc"]),
  entry("Asking for a copy of everything", "Who a domain controller hands the passwords to", "copies-copy", ["dcsync", "replicating directory changes", "ds-replication-get-changes-all"]),
  entry("When a domain controller is stolen", "Every password, or only the branch's", "copies-stolen", ["rodc", "read-only domain controller", "ntds.dit"]),
  entry("What falls with a domain", "Forests, trusts and the cloud", "others", ["forest", "forest trust", "trust direction", "sid filtering", "child domain", "entra connect", "hybrid identity", "security boundary"]),
  entry("The way up", "From one tricked person to everything, and seven things that stop it", "way", ["attack path", "attack paths", "lateral movement", "privilege escalation", "tiering", "tier 0", "tiered administration", "enterprise access model", "laps", "gmsa", "domain compromise"])
];

let stale = false;
for (const [file, content] of [["active-directory/index.html", page], ["active-directory/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-active-directory.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Active Directory: ${OBJECTS.length} things on the list, ${POLICIES.length} policies, ${STORIES.length} changes and ${LINKS.length} links${CHECK ? ", up to date" : ""}`);
