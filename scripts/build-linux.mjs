import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LAB, LAB_STEPS, PEOPLE, tellLab } from "../linux/files.js";
import { EVENTS, OPTIONS } from "../linux/logs.js";
import { ACTIONS, HOST, SYSTEM } from "../linux/machine.js";
import { GROUPS, TOOLS } from "../linux/tools.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Inside Linux (/linux/): one small server, opened up. What runs on it, where things are
 * kept, what gets written down, and which tool answers which question.
 * linux/machine.js, files.js, logs.js and tools.js hold the rules and the words, and none
 * of them has a page, so the tests can check them. linux/linux-page.js draws.
 * This writes linux/index.html and linux/index.json, the Ctrl+K entries. Run
 * `node scripts/build-linux.mjs`; CI runs it with --check and fails if the committed
 * output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "lx13"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const TABS = [["running", "Processes"], ["files", "Files"], ["logs", "Logs"], ["tools", "Tools"]];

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
                <p class="lx-key"><span class="is-root">Runs as root</span><span class="is-other">Runs as another account</span><span class="is-kernel">Part of the kernel</span></p>
              </div>
              <div class="lx-slot"><div class="lx-about-one" data-part="about"></div></div>
            </div>`),
  view("files", "Files: where things are, and who may open them", `<div class="lx-ask"><h3>Who are you?</h3><div class="lx-tries" data-part="people" role="group" aria-label="Who are you?">${buttons(Object.keys(PEOPLE).map((name) => [name, name]), "alex")}</div><p data-part="is">${esc(PEOPLE.alex.is)}</p></div>
            <div class="lx-split lx-filing">
              <div class="lx-picture">
                <div class="lx-map" data-part="map"></div>
                <p class="lx-key"><span><b>r</b> read</span><span><b>w</b> write</span><span><b>x</b> run, or go into a folder</span><span class="is-memory">Only in memory</span></p>
              </div>
              <div class="lx-slot"><div class="lx-about-one" data-part="about"></div></div>
            </div>
            <div class="lx-bench">
              <div>
                <h3>What a file really is</h3>
                <p class="lx-words" data-part="said" aria-live="polite">${esc(tellLab(LAB))}</p>
                <div class="lx-steps" data-part="steps" role="group" aria-label="Things to do to the file">${Object.entries(LAB_STEPS).map(([value, words]) => `<button type="button" class="lx-button" value="${value}">${esc(words)}</button>`).join("")}</div>
              </div>
              <div class="lx-lab" data-part="lab"><svg data-part="wires" aria-hidden="true"></svg><ul class="lx-names" data-part="names"></ul><p class="lx-inode" data-part="inode" data-node="inode"></p><p class="lx-bytes" data-part="bytes" data-node="bytes"><span>Disk</span></p></div>
            </div>`),
  view("logs", "Logs: what is written down", `<div class="lx-tries" data-part="tries" role="group" aria-label="Something happens">${buttons(names(EVENTS), "signin")}</div>
            <div class="lx-flow" data-part="flow">
              <svg data-part="wires" aria-hidden="true"></svg>
              <ul class="lx-speak" data-part="speak" aria-label="Who says something"></ul>
              <p class="lx-carry is-journald" data-node="journald"><b>journald</b><span>keeps every message</span></p>
              <p class="lx-carry is-rsyslogd" data-node="rsyslogd"><b>rsyslogd</b><span>sorts them into files</span></p>
              <p class="lx-carry is-auditd" data-node="auditd" hidden><b>auditd</b><span>records commands</span></p>
              <ol class="lx-places" data-part="places" aria-label="Where it is written"></ol>
            </div>
            <div class="lx-switches" data-part="options" role="group" aria-label="Ways to keep more">${Object.entries(OPTIONS).map(([value, words]) => `<button type="button" class="lx-switch" value="${value}" aria-pressed="false">${esc(words)}</button>`).join("")}</div>
            <div class="lx-lower">
              <div><h3>What happens</h3><p data-part="words" aria-live="polite">${esc(EVENTS.signin.words)}</p><p data-part="odd"><strong>What would be odd:</strong> ${esc(EVENTS.signin.odd)}</p><p class="lx-left" data-part="left" aria-live="polite"></p></div>
              <div class="lx-place" data-part="place"></div>
            </div>`),
  view("tools", "Tools: which one to use", `<div class="lx-split lx-asking">
              <div class="lx-asks" data-part="asks">${Object.entries(GROUPS).map(([group, title]) => `<div role="group" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${buttons(inGroup(group).map(([id, one]) => [id, one.ask]), "ps")}</div>`).join("")}</div>
              <p class="lx-choose"><label for="lx-choose">What do you want to know?</label><select id="lx-choose" data-part="choose">${Object.entries(GROUPS).map(([group, title]) => `<optgroup label="${esc(title)}">${inGroup(group).map(([id, one]) => `<option value="${id}"${id === "ps" ? " selected" : ""}>${esc(one.ask)}</option>`).join("")}</optgroup>`).join("")}</select></p>
              <div class="lx-answer">
                <h3 class="lx-asked" data-part="ask">${esc(TOOLS.ps.ask)}</h3>
                <p class="lx-command"><code data-part="command">${esc(TOOLS.ps.command)}</code><button type="button" class="lx-button" data-part="copy">Copy</button><span data-part="copied" role="status"></span></p>
                <div class="lx-tries" data-part="state" role="group" aria-label="Which computer">${buttons([["good", "As it should be"], ["wrong", "Something is wrong"]], "good")}</div>
                <div class="lx-screen" data-part="screen" tabindex="0" role="region" aria-label="What it prints"></div>
                <div class="lx-warn" data-part="odd" hidden></div>
                <div class="lx-three"><div><h3>What it tells you</h3><p data-part="tells">${esc(TOOLS.ps.tells)}</p></div><div><h3>What it cannot</h3><p data-part="misses">${esc(TOOLS.ps.misses)}</p></div><div><h3>Where it looks</h3><ul class="lx-from" data-part="from"></ul></div></div>
                <p data-part="more"></p>
              </div>
            </div>`)
];

const MAN = "https://man7.org/linux/man-pages", UBUNTU = "https://manpages.ubuntu.com/manpages/noble/en";
const SOURCES = [
  ["Starting up", `${MAN}/man7/bootup.7.html`], ["Before the kernel", `${MAN}/man7/boot.7.html`], ["Copying a process (fork)", `${MAN}/man2/fork.2.html`], ["Becoming another program (execve)", `${MAN}/man2/execve.2.html`], ["Ending, and who gets the children", `${MAN}/man2/_exit.2.html`], ["Zombies (wait)", `${MAN}/man2/wait.2.html`], ["When systemd starts a daemon again", `${MAN}/man5/systemd.service.5.html`], ["Signing out, and what is left running", `${MAN}/man5/logind.conf.5.html`],
  ["Why sshd waits for the first caller on Ubuntu", "https://discourse.ubuntu.com/t/sshd-now-uses-socket-based-activation-ubuntu-22-10-and-later/30189"], ["How sshd splits in two", "https://github.com/openssh/openssh-portable/blob/V_9_6/README.privsep"], ["nginx and its workers", "https://nginx.org/en/docs/beginners_guide.html"], ["sudo and its settings", `${UBUNTU}/man5/sudoers.5.html`], ["cron", `${UBUNTU}/man8/cron.8.html`],
  ["What each folder is for", `${MAN}/man7/hier.7.html`], ["What systemd expects of them", `${MAN}/man7/file-hierarchy.7.html`], ["Who may open what", `${MAN}/man7/path_resolution.7.html`], ["Permissions, and the s and t", `${MAN}/man7/inode.7.html`], ["Deleting a name (unlink)", `${MAN}/man2/unlink.2.html`], ["The program behind a process", `${MAN}/man5/proc_pid_exe.5.html`],
  ["journald", `${MAN}/man8/systemd-journald.service.8.html`], ["journald's settings", `${MAN}/man5/journald.conf.5.html`], ["How rsyslog reads the kernel", "https://docs.rsyslog.com/doc/configuration/modules/imklog.html"], ["utmp, wtmp and btmp", `${MAN}/man5/utmp.5.html`], ["When bash writes its history", `${MAN}/man1/bash.1.html`], ["nginx's log", "https://nginx.org/en/docs/http/ngx_http_log_module.html"], ["auditd", `${MAN}/man8/auditd.8.html`], ["Red Hat's logs, in Rocky Linux's guide", "https://docs.rockylinux.org/books/admin_guide/17-log/"], ["Red Hat's packages, in the same guide", "https://docs.rockylinux.org/books/admin_guide/13-softwares/"],
  ["ps, for processes", `${MAN}/man1/ps.1.html`], ["ss, for connections", `${MAN}/man8/ss.8.html`], ["lsof, for open files", `${MAN}/man8/lsof.8.html`], ["find", `${MAN}/man1/find.1.html`], ["who", `${MAN}/man1/who.1.html`], ["last and lastb", `${UBUNTU}/man1/last.1.html`], ["dpkg", `${MAN}/man1/dpkg.1.html`], ["journalctl", `${MAN}/man1/journalctl.1.html`]
];

const url = `${SITE}/linux/`;
const description = "One small Linux server, opened up. Watch it start and see what runs, who may open which file, what gets written down when something happens, and which tool shows it.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Inside Linux", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Inside Linux: processes, files, logs and tools, drawn | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Inside Linux: processes, files, logs and tools, drawn" />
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
    <link rel="stylesheet" href="/linux/linux.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#linux">Skip to the server</a>
    <div class="page-shell">
      ${renderHeader({ label: "Inside Linux", current: "" })}
      <main class="lx-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Inside Linux</span></nav>
        <div class="lx" id="linux">
          <header class="lx-intro">
            <h1>Inside Linux<span class="signal-stop">.</span></h1>
            <p>One small web server, opened up. See what runs on it, where it keeps things, and what it writes down when something happens.</p>
          </header>
          <nav class="lx-tabs" aria-label="Inside Linux">${TABS.map(([id, name]) => `<a href="/linux/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="lx-note">The drawings need JavaScript.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="lx-about" aria-labelledby="lx-exact">
          <h2 id="lx-exact">What is real here, and what is made up</h2>
          <p>The server, ${HOST}, is made up, and so are its people and its process numbers. Everything else follows ${SYSTEM}: what starts what, the permissions, which file each message goes to and how the tools set out what they print. Long lists are cut short, and a real server has a few more daemons.</p>
          <p>Red Hat, Fedora and Rocky Linux work the same way with a few other names. There auth.log is called secure and syslog is called messages, and packages are looked after by rpm and dnf in place of dpkg and apt.</p>
          <details class="lx-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/linux/linux-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Inside Linux", detail, href: `/linux/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Inside Linux", "One small server, opened up", "", ["linux", "inside linux", "linux internals", "linux basics", "how linux works", "linux diagram", "ubuntu"]),
  entry("What runs on Linux", "Daemons, processes and what started them", "running", ["linux processes", "daemon", "daemons", "process tree", "pid 1", "systemd", "init", "linux boot", "boot process", "fork", "exec", "zombie process", "orphan process"]),
  entry("The Linux file system", "What each folder is for, and who may open it", "files", ["linux file system", "linux filesystem", "directory structure", "fhs", "linux permissions", "file permissions", "chmod", "rwx", "setuid", "inode", "hard link", "symlink", "symbolic link"]),
  entry("How Linux logging works", "journald, rsyslog, and which file gets what", "logs", ["linux logging", "linux logs", "journald", "rsyslog", "rsyslogd", "auth.log", "syslog file", "wtmp", "btmp", "kern.log", "var log"]),
  entry("Which Linux tool to use", "Ask a question, see the command and what it prints", "tools", ["linux tools", "linux commands", "system tools", "ps", "ss", "lsof", "lastb", "last command", "who command", "dpkg verify", "linux triage"])
];

let stale = false;
for (const [file, content] of [["linux/index.html", page], ["linux/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-linux.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Inside Linux: ${VIEWS.length} views, ${Object.keys(ACTIONS).length} things to watch, ${Object.keys(EVENTS).length} events, ${Object.keys(TOOLS).length} tools${CHECK ? ", up to date" : ""}`);
