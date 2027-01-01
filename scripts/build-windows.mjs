import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LAB, LAB_STEPS, PEOPLE, tellLab } from "../windows/files.js";
import { EVENTS, OPTIONS } from "../windows/logs.js";
import { ACTIONS, HOST, SYSTEM } from "../windows/machine.js";
import { GROUPS, TOOLS } from "../windows/tools.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Inside Windows (/windows/): one office computer, opened up. What runs on it, where things
 * are kept and who may open them, what gets written down, and which command answers which
 * question. windows/machine.js, files.js, logs.js and tools.js hold the rules and the words,
 * and none of them has a page, so the tests can check them. windows/windows-page.js draws,
 * and the page borrows Inside Linux's styles.
 * This writes windows/index.html and windows/index.json, the Ctrl+K entries. Run
 * `node scripts/build-windows.mjs`; CI runs it with --check and fails if the committed
 * output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "wn13"; // the page's scripts name it too
const LINUX = "lx14"; // Inside Linux's own token, for its stylesheet

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const TABS = [["running", "Processes"], ["files", "Files"], ["logs", "Logs"], ["tools", "Commands"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="lx-view" data-view="${id}" aria-labelledby="lx-title-${id}" hidden>
            <h2 class="visually-hidden" id="lx-title-${id}">${title}</h2>
            ${inside}
          </section>`;
const buttons = (all, first = "") => all.map(([value, words]) => `<button type="button" value="${value}" aria-pressed="${value === first}">${esc(words)}</button>`).join("");
const names = (all) => Object.entries(all).map(([id, one]) => [id, one.name]);
const inGroup = (group) => Object.entries(TOOLS).filter(([, one]) => one.group === group);

const VIEWS = [
  view("running", "Processes: what is running", `<div class="lx-tries" data-part="tries" role="group" aria-label="Things to watch">${buttons(names(ACTIONS), "boot")}</div>
            <div class="lx-split lx-running">
              <div class="lx-step">
                <div class="lx-moves"><button type="button" class="lx-button" data-part="back">Back</button><button type="button" class="lx-button" data-part="play">Play</button><button type="button" class="lx-button" data-part="next">Next</button><ol class="lx-ticks" data-part="ticks" aria-label="Steps"></ol></div>
                <h3 data-part="title">${esc(ACTIONS.boot.steps.at(-1).short)}</h3>
                <p class="lx-words" data-part="words" aria-live="polite">${esc(ACTIONS.boot.steps.at(-1).words)}</p>
              </div>
              <div class="lx-picture">
                <p class="lx-nothing" data-part="empty" hidden>Nothing is running yet.</p>
                <ol class="lx-tree" data-part="tree" aria-label="Processes, each below the one that started it"></ol>
                <p class="lx-gone" data-part="gone"></p>
                <p class="lx-key"><span class="is-root">Runs as SYSTEM</span><span class="is-admin">Has an administrator's rights</span><span class="is-other">Has less</span><span class="is-lost">Its parent has ended</span></p>
              </div>
              <div class="lx-slot"><div class="lx-about-one" data-part="about"></div></div>
            </div>`),
  view("files", "Files: where things are, and who may open them", `<div class="lx-ask"><h3>Who are you?</h3><div class="lx-tries wn-people" data-part="people" role="group" aria-label="Who are you?">${buttons(Object.entries(PEOPLE).map(([id, one]) => [id, one.label ?? one.name]), "r.lopez")}</div><p data-part="is">${esc(PEOPLE["r.lopez"].is)}</p></div>
            <div class="lx-split lx-filing">
              <div class="lx-picture">
                <div class="lx-map" data-part="map"></div>
                <p class="lx-key"><span><b>R</b> read</span><span><b>W</b> write, or add to a folder</span><span class="is-memory">Only in memory</span></p>
                <p class="wn-admin">HKLM and HKCU are the registry. What counts is the list on the thing itself: Windows does not ask the folders above it.</p>
              </div>
              <div class="lx-slot"><div class="lx-about-one" data-part="about"></div></div>
            </div>
            <div class="lx-bench">
              <div>
                <h3>What the registry really is</h3>
                <p class="lx-words" data-part="said" aria-live="polite">${esc(tellLab(LAB))}</p>
                <div class="lx-steps" data-part="steps" role="group" aria-label="Things to do to the computer">${Object.entries(LAB_STEPS).map(([value, words]) => `<button type="button" class="lx-button" value="${value}">${esc(words)}</button>`).join("")}</div>
              </div>
              <div><p class="wn-heads" aria-hidden="true"><span>In the registry</span><span>On the disk</span></p><div class="lx-lab wn-lab" data-part="lab"><svg data-part="wires" aria-hidden="true"></svg><ul class="wn-hives" data-part="hives" aria-label="Each part of the registry, and its file"></ul></div></div>
            </div>`),
  view("logs", "Logs: what is written down", `<div class="lx-tries wn-tries" data-part="tries" role="group" aria-label="Something happens">${buttons(names(EVENTS), "signin")}</div>
            <div class="lx-flow wn-flow" data-part="flow">
              <svg data-part="wires" aria-hidden="true"></svg>
              <ul class="lx-speak" data-part="speak" aria-label="Who says something"></ul>
              <p class="lx-carry is-policy" data-node="policy"><b>Audit policy</b><span data-part="policy"></span></p>
              <p class="lx-carry is-eventlog" data-node="eventlog"><b>Event Log service</b><span>writes the records</span></p>
              <ol class="lx-places" data-part="places" aria-label="Where it is written"></ol>
            </div>
            <div class="lx-switches" data-part="options" role="group" aria-label="Ways to record more">${Object.entries(OPTIONS).map(([value, words]) => `<button type="button" class="lx-switch" value="${value}" aria-pressed="false">${esc(words)}</button>`).join("")}</div>
            <div class="lx-lower">
              <div><h3>What happens</h3><p data-part="words" aria-live="polite">${esc(EVENTS.signin.words)}</p><p data-part="missed"></p><p data-part="odd"><strong>What would be odd:</strong> ${esc(EVENTS.signin.odd)}</p><p class="lx-left" data-part="left" aria-live="polite"></p></div>
              <div class="lx-place" data-part="place"></div>
            </div>`),
  view("tools", "Commands: which one to use", `<div class="lx-split lx-asking">
              <div class="lx-asks" data-part="asks">${Object.entries(GROUPS).map(([group, title]) => `<div role="group" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${buttons(inGroup(group).map(([id, one]) => [id, one.ask]), "tree")}</div>`).join("")}</div>
              <p class="lx-choose"><label for="lx-choose">What do you want to know?</label><select id="lx-choose" data-part="choose">${Object.entries(GROUPS).map(([group, title]) => `<optgroup label="${esc(title)}">${inGroup(group).map(([id, one]) => `<option value="${id}"${id === "tree" ? " selected" : ""}>${esc(one.ask)}</option>`).join("")}</optgroup>`).join("")}</select></p>
              <div class="lx-answer">
                <h3 class="lx-asked" data-part="ask">${esc(TOOLS.tree.ask)}</h3>
                <p class="lx-command"><code data-part="command">${esc(TOOLS.tree.command)}</code><button type="button" class="lx-button" data-part="copy">Copy</button><span data-part="copied" role="status"></span></p>
                <p class="wn-admin" data-part="admin">Type it in a PowerShell window that was started with Run as administrator.</p>
                <div class="lx-tries" data-part="state" role="group" aria-label="Which computer">${buttons([["good", "As it should be"], ["wrong", "Something is wrong"]], "good")}</div>
                <div class="lx-screen" data-part="screen" tabindex="0" role="region" aria-label="What it prints"></div>
                <div class="lx-warn" data-part="odd" hidden></div>
                <div class="lx-three"><div><h3>What it tells you</h3><p data-part="tells">${esc(TOOLS.tree.tells)}</p></div><div><h3>What it cannot</h3><p data-part="misses">${esc(TOOLS.tree.misses)}</p></div><div><h3>Where it looks</h3><ul class="lx-from" data-part="from"></ul></div></div>
                <p data-part="more"></p>
              </div>
            </div>`)
];

const LEARN = "https://learn.microsoft.com/en-us", WIN32 = `${LEARN}/windows/win32`, COMMANDS = `${LEARN}/windows-server/administration/windows-commands`, POWERSHELL = `${LEARN}/powershell/module`, AUDIT = `${LEARN}/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing`;
const SOURCES = [
  ["Starting up, step by step", `${LEARN}/troubleshoot/windows-client/performance/windows-boot-issues-troubleshooting`], ["The Registry process", "https://blogs.windows.com/windows-insider/2017/12/19/announcing-windows-10-insider-preview-build-17063-pc/"], ["Starting a program", `${WIN32}/procthread/creating-processes`], ["Ending one", `${WIN32}/procthread/terminating-a-process`], ["What a parent's number is worth", `${WIN32}/cimwin32prov/win32-process`], ["csrss.exe", `${LEARN}/windows-hardware/drivers/debugger/debugging-csrss`], ["winlogon.exe", `${LEARN}/windows-hardware/drivers/debugger/debugging-winlogon`], ["What starts the usual processes", "https://andreafortuna.org/2017/06/15/standard-windows-processes-a-brief-reference/"], ["What Windows cannot run without", `${LEARN}/windows-hardware/drivers/debugger/bug-check-0xef--critical-process-died`],
  ["The program that runs the services", `${WIN32}/services/service-control-manager`], ["Why there are so many svchost.exe", `${LEARN}/windows/application-management/svchost-service-refactoring`], ["What happens when a service fails", `${WIN32}/api/winsvc/ns-winsvc-service_failure_actionsw`], ["Protected services", `${WIN32}/services/protecting-anti-malware-services-`], ["SYSTEM, the account", `${WIN32}/services/localsystem-account`], ["LOCAL SERVICE", `${WIN32}/services/localservice-account`], ["Signing in", `${LEARN}/windows-server/security/windows-authentication/credentials-processes-in-windows-authentication`], ["The sign-in screen", `${WIN32}/secauthn/winlogon-and-credential-providers`], ["Run as administrator", `${LEARN}/windows/security/application-security/application-control/user-account-control/how-it-works`], ["consent.exe, and whose child it makes", "https://malwaremaloney.blogspot.com/2025/11/lets-talk-about-consent.html"], ["Administrator protection", `${LEARN}/windows/security/application-security/application-control/administrator-protection/`], ["Choosing a false parent", "https://attack.mitre.org/techniques/T1134/004/"], ["Tasks, and what they may do", `${WIN32}/taskschd/task-security-hardening`], ["The browser's many processes", "https://developer.chrome.com/blog/inside-browser-part1"], ["Macros from the internet", `${LEARN}/microsoft-365-apps/security/internet-macros-blocked`],
  ["Lists of who may do what", `${WIN32}/secauthz/access-control-lists`], ["How the list is read", `${WIN32}/secauthz/how-dacls-control-access-to-an-object`], ["Why a no comes first", `${WIN32}/secauthz/order-of-aces-in-a-dacl`], ["Groups that are set aside", `${WIN32}/secauthz/sid-attributes-in-an-access-token`], ["Why the folders above are not asked", `${LEARN}/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/bypass-traverse-checking`], ["Old folder names that lead elsewhere", `${LEARN}/previous-versions/technet-magazine/ee851567(v=msdn.10)`], ["System32 and SysWOW64", `${WIN32}/winprog64/file-system-redirector`], ["The registry's files", `${WIN32}/sysinfo/registry-hives`], ["HKLM, HKCU and the rest", `${WIN32}/sysinfo/predefined-keys`], ["Who may open HKLM\\SECURITY", "https://www.stigviewer.com/stigs/microsoft_windows_11/2026-02-12/finding/V-253431"], ["The Run keys", `${WIN32}/setupapi/run-and-runonce-registry-keys`],
  ["What the audit policy asks for", `${LEARN}/windows-server/identity/ad-ds/plan/security-best-practices/audit-policy-recommendations`], ["Who may read and write each log", `${WIN32}/eventlog/event-logging-security`], ["Signing in: 4624", `${AUDIT}/event-4624`], ["A wrong password: 4625", `${AUDIT}/event-4625`], ["Programs: 4688", `${AUDIT}/event-4688`], ["Command lines in 4688", `${LEARN}/windows-server/identity/ad-ds/manage/component-updates/command-line-process-auditing`], ["Tasks: 4698", `${AUDIT}/event-4698`], ["Accounts: 4720", `${AUDIT}/event-4720`], ["Groups: 4732", `${AUDIT}/event-4732`], ["Devices: 6416", `${AUDIT}/event-6416`], ["The log of new devices", `${LEARN}/windows-hardware/drivers/install/setupapi-text-logs`], ["PowerShell's logs", `${POWERSHELL}/microsoft.powershell.core/about/about_logging_windows?view=powershell-5.1`], ["PowerShell's history", `${POWERSHELL}/psreadline/about/about_psreadline?view=powershell-5.1`], ["Sysmon", `${LEARN}/sysinternals/downloads/sysmon`], ["Sending events elsewhere", `${LEARN}/windows/security/operating-system-security/device-management/use-windows-event-forwarding-to-assist-in-intrusion-detection`],
  ["tasklist", `${COMMANDS}/tasklist`], ["netstat", `${COMMANDS}/netstat`], ["quser", `${COMMANDS}/query-user`], ["reg query", `${COMMANDS}/reg-query`], ["auditpol", `${COMMANDS}/auditpol-get`], ["icacls", `${COMMANDS}/icacls`], ["Get-WinEvent", `${POWERSHELL}/microsoft.powershell.diagnostics/get-winevent?view=powershell-5.1`], ["Get-LocalGroupMember", `${POWERSHELL}/microsoft.powershell.localaccounts/get-localgroupmember?view=powershell-5.1`], ["Get-AuthenticodeSignature", `${POWERSHELL}/microsoft.powershell.security/get-authenticodesignature?view=powershell-5.1`], ["Get-NetTCPConnection", `${POWERSHELL}/nettcpip/get-nettcpconnection?view=windowsserver2025-ps`], ["Get-MpComputerStatus", `${POWERSHELL}/defender/get-mpcomputerstatus?view=windowsserver2025-ps`], ["The note on a downloaded file", `${LEARN}/openspecs/windows_protocols/ms-fscc/6e3f7352-d11c-4d76-8c39-2516a9df36e8`]
];

const url = `${SITE}/windows/`;
const description = "One Windows 11 computer, opened up. Watch it start and see what runs, who may open which file, what the logs keep when something happens, and which command shows it.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Inside Windows", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Inside Windows: processes, files, logs and commands, drawn | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Inside Windows: processes, files, logs and commands, drawn" />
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
    <link rel="stylesheet" href="/linux/linux.css?v=${LINUX}" />
    <link rel="stylesheet" href="/windows/windows.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#windows">Skip to the computer</a>
    <div class="page-shell">
      ${renderHeader({ label: "Inside Windows", current: "" })}
      <main class="lx-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Inside Windows</span></nav>
        <div class="lx" id="windows">
          <header class="lx-intro">
            <h1>Inside Windows<span class="signal-stop">.</span></h1>
            <p>One office computer, opened up. See what runs on it, where it keeps things and who may open them, and what it writes down when something happens.</p>
          </header>
          <nav class="lx-tabs" aria-label="Inside Windows">${TABS.map(([id, name]) => `<a href="/windows/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="lx-note">The drawings need JavaScript.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="lx-about" aria-labelledby="lx-exact">
          <h2 id="lx-exact">What is real here, and what is made up</h2>
          <p>The computer, ${HOST}, is made up, and so are its company, its people and its process numbers. Everything else follows ${SYSTEM}: what starts what, who may open which file, what the audit policy asks for before anybody changes it, and how the commands set out what they print. Long lists are cut short, and a real computer runs a hundred programs or more.</p>
          <p>Windows Server is built the same way. A company can change much of this, the audit policy above all, so check what yours does. For the other system, see <a href="/linux/">Inside Linux</a>.</p>
          <details class="lx-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/windows/windows-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Inside Windows", detail, href: `/windows/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Inside Windows", "One office computer, opened up", "", ["windows", "inside windows", "windows internals", "windows basics", "how windows works", "windows diagram", "windows 11"]),
  entry("What runs on Windows", "Services, processes and what started them", "running", ["windows processes", "windows services", "svchost", "svchost.exe", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe", "explorer.exe", "windows boot", "parent process", "uac", "user account control", "run as administrator", "token", "consent.exe", "session 0"]),
  entry("Windows files and the registry", "What each folder is for, and who may open it", "files", ["windows file system", "windows filesystem", "ntfs", "ntfs permissions", "windows permissions", "acl", "dacl", "access control list", "icacls", "trustedinstaller", "system32", "syswow64", "programdata", "registry", "registry hive", "hives", "hklm", "hkcu", "ntuser.dat"]),
  entry("How Windows logging works", "The audit policy, the event logs, and what is missed", "logs", ["windows logging", "windows logs", "event log", "event logs", "event viewer", "audit policy", "evtx", "security log", "system log", "setupapi.dev.log", "consolehost_history.txt"]),
  entry("Which Windows command to use", "Ask a question, see the command and what it prints", "tools", ["windows commands", "windows tools", "powershell commands", "windows triage", "tasklist", "netstat", "quser", "auditpol", "schtasks", "reg query", "get-winevent", "get-ciminstance", "zone.identifier", "mark of the web"])
];

let stale = false;
for (const [file, content] of [["windows/index.html", page], ["windows/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-windows.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Inside Windows: ${VIEWS.length} views, ${Object.keys(ACTIONS).length} things to watch, ${Object.keys(EVENTS).length} events, ${Object.keys(TOOLS).length} commands${CHECK ? ", up to date" : ""}`);
