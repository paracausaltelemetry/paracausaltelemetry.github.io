// Inside Linux (/linux/): what gets written down when something happens, who carries it
// and where it ends up. Which text file a message goes to follows the three rules that
// Ubuntu's own rsyslog settings have. The process numbers come from machine.js, so they
// agree with the other views. No page and no network, so the tests share it.
import { HOST, find, play, signedIn } from "./machine.js";

export const WHEN = { iso: "2026-11-20", month: "Nov 20", day: "Fri Nov 20", web: "20/Nov/2026", epoch: Date.UTC(2026, 10, 20) / 1000 };
const HOME = "203.0.113.52", STRANGER = "203.0.113.77";
const seconds = (clock) => clock.split(":").reduce((all, n) => all * 60 + Number(n), 0);

/* ---------- the places ---------- */
export const PLACES = {
  journal: { name: "The journal", path: "/var/log/journal", read: "journalctl", what: "Every message, with who really sent it. It is not text, so you read it with journalctl." },
  auth: { name: "auth.log", path: "/var/log/auth.log", read: "sudo less /var/log/auth.log", what: "Sign-ins, sudo and new accounts, as text. Red Hat calls it secure." },
  syslog: { name: "syslog", path: "/var/log/syslog", read: "sudo less /var/log/syslog", what: "Nearly everything else, as text. Red Hat calls it messages." },
  kern: { name: "kern.log", path: "/var/log/kern.log", read: "sudo less /var/log/kern.log", what: "What the kernel itself said. It is in syslog as well." },
  wtmp: { name: "wtmp", path: "/var/log/wtmp", read: "last", what: "Every sign-in, sign-out and restart. It is not text: read it with last." },
  btmp: { name: "btmp", path: "/var/log/btmp", read: "sudo lastb", what: "Sign-ins that failed. It is not text: read it with lastb." },
  web: { name: "access.log", path: "/var/log/nginx/access.log", read: "sudo less /var/log/nginx/access.log", what: "One line for each request to the web server, written by nginx itself." },
  history: { name: ".bash_history", path: "/home/alex/.bash_history", read: "less ~/.bash_history", what: "What alex typed. The shell writes it as it ends, and alex can change it." },
  audit: { name: "audit.log", path: "/var/log/audit/audit.log", read: "sudo ausearch -k commands -i", what: "Every command that was started, and who by. The kernel reports it.", needs: "audit" },
  remote: { name: "Another computer", path: "logs.example.com", what: "A copy of what rsyslog passes on, out of reach of whoever gets into this one. What nginx, sshd and the shell write by themselves is not in it.", needs: "remote" }
};
// The three lines of /etc/rsyslog.d/50-default.conf that are in use, in its own words.
export const RULES = [
  { place: "auth", rule: "auth,authpriv.*", fits: (about) => about === "auth" || about === "authpriv" },
  { place: "syslog", rule: "*.*;auth,authpriv.none", fits: (about) => about !== "auth" && about !== "authpriv" },
  { place: "kern", rule: "kern.*", fits: (about) => about === "kern" }
];
export const OPTIONS = { audit: "Record every command (auditd)", remote: "Send a copy elsewhere" };

/* ---------- what happens ---------- */
const after = (id, step = -1) => play(id).at(step).machine;
const say = (at, name, pid, about, text, more = {}) => ({ at, name, pid, about, text, ...more });
const NGINX = "nginx.service - A high performance web server and a reverse proxy server", CRON = "cron.service - Regular background program processing daemon";
const sudoLine = (command) => `    alex : TTY=pts/0 ; PWD=/home/alex ; USER=root ; COMMAND=${command}`;
const opened = (service, who, uid, by, from) => `pam_unix(${service}:session): session opened for user ${who}(uid=${uid}) by ${by}(uid=${from})`;
const inside = signedIn(), next = inside.next;
const signin = after("signin"), asRoot = after("sudo", 1), listed = after("command", 1), broken = after("shell", 2), killed = after("kill");
// A program that was started: who by (login is the person who signed in, if anybody did), and with what words.
const UID = { root: 0, alex: 1000, "www-data": 33 }; const ran = (at, m, pid, login, exe, args) => ({ at, pid, ppid: m.all.get(pid).ppid, uid: UID[m.all.get(pid).user], login, exe, args });
const quiet = { silent: true };

export const EVENTS = {
  signin: { name: "Sign in", words: "sshd says that a key was accepted, and from where. logind gives the session a number. All of it goes through the journal, and rsyslog copies it to the text files. sshd also adds a line to wtmp by itself.", odd: "An address that this person has never used, or a password where there is normally a key.", observer: "attack-ssh-abuse",
    says: [say("14:02:11", "sshd", find(signin, "sshpriv")[0], "auth", `Accepted publickey for alex from ${HOME} port 50122 ssh2: ED25519 SHA256:k2Xw...9Fa`), say("14:02:11", "sshd", find(signin, "sshpriv")[0], "authpriv", opened("sshd", "alex", 1000, "alex", 0)), say("14:02:11", "systemd-logind", find(signin, "logind")[0], "auth", "New session 1 of user alex."), say("14:02:11", "systemd", 1, "daemon", "Started session-1.scope - Session 1 of User alex.")],
    writes: [{ by: "sshd", place: "wtmp", line: `alex     pts/0        ${HOME}     ${WHEN.day} 14:02   still logged in` }], runs: [ran("14:02:11", signin, find(signin, "bash")[0], 1000, "/usr/bin/bash", ["-bash"])] },
  wrong: { name: "Guess a password", words: "Each wrong guess leaves several lines, with the name that was tried and the address. It is also counted in btmp. Any server on the internet collects thousands of these.", odd: "A long run of failures from one address, and then one that worked.", observer: "attack-brute-force-and-password-guessing",
    says: [say("14:05:40", "sshd", next, "auth", `Invalid user admin from ${STRANGER} port 40122`), say("14:05:41", "sshd", next, "authpriv", "pam_unix(sshd:auth): check pass; user unknown"), say("14:05:41", "sshd", next, "authpriv", `pam_unix(sshd:auth): authentication failure; logname= uid=0 euid=0 tty=ssh ruser= rhost=${STRANGER} `), say("14:05:43", "sshd", next, "auth", `Failed password for invalid user admin from ${STRANGER} port 40122 ssh2`)],
    writes: [{ by: "sshd", place: "btmp", line: `admin    ssh:notty    ${STRANGER}     ${WHEN.day} 14:05 - 14:05  (00:00)` }], runs: [{ at: "14:05:40", pid: next, ppid: find(inside, "sshd")[0], uid: 0, login: null, exe: "/usr/sbin/sshd", args: ["/usr/sbin/sshd", "-D", "-R"] }] },
  sudo: { name: "Use sudo", words: "sudo writes down who asked, from which folder, and the whole command. Then systemd says what it did about it. sudo does not give its own number in the text file, but the journal looks it up and adds it.", odd: "sudo used to start a shell, such as COMMAND=/usr/bin/bash. What happens inside that shell is not written down.", observer: "attack-sudo-abuse",
    says: [say("14:09:02", "sudo", find(asRoot, "sudo")[0], "authpriv", sudoLine("/usr/bin/systemctl restart nginx"), quiet), say("14:09:02", "sudo", find(asRoot, "sudo")[0], "authpriv", opened("sudo", "root", 0, "alex", 1000), quiet), say("14:09:02", "systemd", 1, "daemon", `Stopping ${NGINX}...`), say("14:09:02", "systemd", 1, "daemon", `Stopped ${NGINX}.`), say("14:09:02", "systemd", 1, "daemon", `Started ${NGINX}.`), say("14:09:02", "sudo", find(asRoot, "sudo")[0], "authpriv", "pam_unix(sudo:session): session closed for user root", quiet)],
    runs: [ran("14:09:02", asRoot, find(asRoot, "systemctl")[0], 1000, "/usr/bin/systemctl", ["systemctl", "restart", "nginx"])] },
  account: { name: "Add an account", words: "useradd writes down the new name, its number, its folder and its shell. sudo has already said who asked for it.", odd: "A number of 0. That account is root, whatever its name says.", observer: "artefact-etc-shadow",
    says: [say("14:12:20", "sudo", next, "authpriv", sudoLine("/usr/sbin/useradd -m -s /bin/bash helper"), quiet), say("14:12:20", "sudo", next, "authpriv", opened("sudo", "root", 0, "alex", 1000), quiet), say("14:12:20", "useradd", next + 2, "auth", "new group: name=helper, GID=1001"), say("14:12:20", "useradd", next + 2, "auth", "new user: name=helper, UID=1001, GID=1001, home=/home/helper, shell=/bin/bash, from=/dev/pts/1"), say("14:12:20", "sudo", next, "authpriv", "pam_unix(sudo:session): session closed for user root", quiet)],
    runs: [{ at: "14:12:20", pid: next + 2, ppid: next + 1, uid: 0, login: 1000, exe: "/usr/sbin/useradd", args: ["useradd", "-m", "-s", "/bin/bash", "helper"] }] },
  command: { name: "Run a command", words: "alex runs ls /var/log, and nothing is written down at all. Linux does not record what people run unless somebody has asked it to. The shell adds the line to alex's own history when it ends, and alex can edit that.", odd: "An empty history file, or one that has become a shortcut to /dev/null.", observer: "artefact-shell-history", says: [],
    writes: [{ by: "bash", place: "history", line: "ls /var/log", late: "When the shell ends" }], runs: [ran("14:15:07", listed, find(listed, "ls")[0], 1000, "/usr/bin/ls", ["ls", "--color=auto", "/var/log"])] },
  shell: { name: "Use a web shell", words: "The web server writes down the request, as it does for every visitor. Nothing says that it started a shell, or what the shell did. That is why a request for a strange page is worth following up.", odd: "A .php file in a folder that is meant for pictures, asked for by one address only.", observer: "attack-web-shell", says: [],
    writes: [{ by: "nginx", place: "web", line: `${STRANGER} - - [${WHEN.web}:14:21:36 +0000] "GET /uploads/logo.php?c=id;ls%20/home HTTP/1.1" 200 54 "-" "curl/8.5.0"` }], runs: [ran("14:21:36", broken, find(broken, "sh")[0], null, "/usr/bin/dash", ["sh", "-c", "id; ls /home"]), ran("14:21:36", broken, find(broken, "id")[0], null, "/usr/bin/id", ["id"])] },
  cron: { name: "A cron job", words: "cron writes down each command as it starts it, and which account it ran as. This one runs whatever is in /etc/cron.hourly. What the job itself did is up to the job.", odd: "A line that runs something from /tmp or from somebody's own folder.", observer: "attack-cron-and-systemd-timer-persistence",
    says: [say("14:17:01", "CRON", next, "authpriv", opened("cron", "root", 0, "root", 0)), say("14:17:01", "CRON", next + 1, "cron", "(root) CMD (cd / && run-parts --report /etc/cron.hourly)"), say("14:17:01", "CRON", next, "authpriv", "pam_unix(cron:session): session closed for user root")],
    runs: [{ at: "14:17:01", pid: next + 1, ppid: next, uid: 0, login: 0, exe: "/usr/bin/dash", args: ["/bin/sh", "-c", "cd / && run-parts --report /etc/cron.hourly"] }] },
  usb: { name: "Plug in USB", words: "The kernel sees it and says so. Two programs read what the kernel says, journald and rsyslog, each for itself. So these messages do not depend on one passing them to the other.", odd: "A stick in a server that nobody has been near.", observer: "attack-usb-drop-and-baiting",
    says: [say("14:25:13", "kernel", null, "kern", "usb 1-1: New USB device found, idVendor=0781, idProduct=5581, bcdDevice= 1.00"), say("14:25:13", "kernel", null, "kern", "usb 1-1: New USB device strings: Mfr=1, Product=2, SerialNumber=3"), say("14:25:14", "kernel", null, "kern", "sd 2:0:0:0: [sdb] Attached SCSI removable disk")] },
  kill: { name: "Kill a daemon", words: "cron had no time to say anything, but its parent noticed. systemd writes down how it died, and that it started it again.", odd: "A daemon that stops and does not come back, and logs that stop with it.", observer: "attack-linux-log-tampering",
    says: [say("14:31:48", "systemd", 1, "daemon", "cron.service: Main process exited, code=killed, status=9/KILL"), say("14:31:48", "systemd", 1, "daemon", "cron.service: Failed with result 'signal'."), say("14:31:48", "systemd", 1, "daemon", "cron.service: Scheduled restart job, restart counter is at 1."), say("14:31:48", "systemd", 1, "daemon", `Started ${CRON}.`)], runs: [ran("14:31:48", killed, find(killed, "cron")[0], null, "/usr/sbin/cron", ["/usr/sbin/cron", "-f", "-P"])] }
};

/* ---------- how each place writes it ---------- */
const fraction = (i) => String((412906 + i * 7331) % 1e6).padStart(6, "0");
// The journal looks up the sender's number for itself. The text file only has what the program said.
export const inJournal = (one) => `${WHEN.month} ${one.at} ${HOST} ${one.name}${one.pid === null ? "" : `[${one.pid}]`}: ${one.text}`;
export const inText = (one, i = 0) => `${WHEN.iso}T${one.at}.${fraction(i)}+00:00 ${HOST} ${one.name}${one.pid === null || one.silent ? "" : `[${one.pid}]`}: ${one.text}`;
// Anything with a space or a quote in it is written as a long number.
const word = (text) => (/[^\x21-\x7e]|"/.test(text) ? [...text].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")).join("") : `"${text}"`);
export const inAudit = (run, i) => {
  const stamp = `msg=audit(${WHEN.epoch + seconds(run.at)}.${fraction(i).slice(0, 3)}:${8841 + i})`;
  return [`type=SYSCALL ${stamp}: arch=c000003e syscall=59 success=yes ppid=${run.ppid} pid=${run.pid} auid=${run.login ?? 4294967295} uid=${run.uid} comm="${run.exe === "/usr/bin/dash" ? "sh" : run.exe.split("/").at(-1)}" exe="${run.exe}" key="commands"`, `type=EXECVE ${stamp}: argc=${run.args.length} ${run.args.map((arg, n) => `a${n}=${word(arg)}`).join(" ")}`];
};

// Everything that is written down, place by place. `of` is the thing it is a record of.
export const written = (id, { audit = false, remote = false } = {}) => {
  const event = EVENTS[id], out = []; event.says.forEach((one, i) => { const of = `say${i}`; out.push({ place: "journal", of, line: inJournal(one) }); for (const { place, fits, rule } of RULES) if (fits(one.about)) out.push({ place, of, rule, line: inText(one, i) }); if (remote) out.push({ place: "remote", of, line: inText(one, i) }); });
  for (const [i, one] of (event.writes ?? []).entries()) out.push({ place: one.place, of: `write${i}`, line: one.line, late: one.late }); if (audit) for (const [i, run] of (event.runs ?? []).entries()) for (const line of inAudit(run, i)) out.push({ place: "audit", of: `run${i}`, line }); return out;
};
// The way there: who speaks, who carries it, where it lands.
export const speakers = (id) => [...new Set([...EVENTS[id].says.map((one) => one.name), ...(EVENTS[id].writes ?? []).map((one) => one.by)])];
export const ways = (id, options = {}) => {
  const event = EVENTS[id], out = new Set(), go = (from, to) => out.add(`${from}>${to}`); const lines = written(id, options);
  for (const one of event.says) { go(one.name, "journald"); go("journald", "journal"); go(one.name === "kernel" ? "kernel" : "journald", "rsyslogd"); for (const { place, fits } of RULES) if (fits(one.about)) go("rsyslogd", place); if (options.remote) go("rsyslogd", "remote"); }
  for (const one of event.writes ?? []) go(one.by, one.place); if (lines.some((one) => one.place === "audit")) { go("kernel", "auditd"); go("auditd", "audit"); } return [...out].map((way) => way.split(">"));
};

/* ---------- when somebody wipes a file ---------- */
const list = (all) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);
const called = (place) => (place === "journal" ? "the journal" : place === "remote" ? "the other computer" : PLACES[place].name);
export const left = (id, options, wiped) => { const all = written(id, options), kept = all.filter((one) => !wiped.has(one.place)); return { all: new Set(all.map((one) => one.of)).size, kept: new Set(kept.map((one) => one.of)).size, places: Object.keys(PLACES).filter((place) => kept.some((one) => one.place === place)) }; };
export const tellLeft = (id, options, wiped) => {
  const used = new Set(written(id, options).map((one) => one.place)), gone = Object.keys(PLACES).filter((place) => wiped.has(place) && used.has(place)); if (!gone.length) return ""; const { all, kept, places } = left(id, options, wiped); const start = `Suppose somebody with root's rights empties ${list(gone.map(called))}.`;
  if (!kept) return `${start} Then nothing on this computer says that it happened. An empty log is a sign in itself, but it does not say what was in it.`; const where = list(places.map(called)); if (kept === all) return `${start} It is all still in ${where}.`; return `${start} ${kept} of the ${all} things recorded ${kept === 1 ? "is" : "are"} still in ${where}. The rest is lost.`;
};
