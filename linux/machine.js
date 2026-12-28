// Inside Linux (/linux/): one small server, and everything running on it. A process is
// started by copying another, may turn into a different program, and hands its children
// on when it ends: the same few rules as the real thing, so every picture follows from
// them. No page and no network, so the tests share it.

export const HOST = "web1", SYSTEM = "Ubuntu Server 24.04";
export const USERS = { root: 0, "www-data": 33, messagebus: 101, syslog: 102, sshd: 110, "systemd-resolve": 991, "systemd-timesync": 997, alex: 1000 };
const DAEMON = "daemon", KERNEL = "kernel", PERSON = "person", COMMAND = "command";
export const KINDS = { [DAEMON]: "Daemon", [KERNEL]: "Part of the kernel", [PERSON]: "Somebody's session", [COMMAND]: "Command" };

// Every program that can show up. `look` is a page of the file view, `wrong` is what would be odd.
export const PROGRAMS = {
  systemd: { name: "systemd", kind: DAEMON, is: "The first program that the kernel starts, and the one that starts the rest. Its number is always 1.", does: "It reads a small file for each daemon, starts them in the right order, and starts them again if they fall over.", file: "/usr/lib/systemd/systemd", settings: "/etc/systemd/system", wrong: "A unit file in /etc/systemd/system that nobody remembers adding.", observer: "attack-rogue-systemd-service" },
  kthreadd: { name: "[kthreadd]", kind: KERNEL, is: "Starts the kernel's own workers. They have numbers like everything else, but no program file.", does: "Its children tidy memory, write to the disk and look after devices.", wrong: "A name in square brackets that does have a file behind it. Anybody can call their program [kworker].", observer: "attack-kernel-module-rootkit" },
  kworker: { name: "[kworker]", kind: KERNEL, is: "One of the kernel's workers.", does: "It does whatever the kernel has put off until later.", wrong: "A parent other than number 2, or a program file. Neither belongs to a real one." },
  journald: { name: "systemd-journald", kind: DAEMON, is: "Collects what everything else has to say, and keeps it.", does: "It listens for messages, and adds who really sent each one. The sender cannot fake that part.", file: "/usr/lib/systemd/systemd-journald", settings: "/etc/systemd/journald.conf", wrong: "A gap in the journal, or one that begins this morning.", observer: "ref-linux-journalctl-and-linux-logging" },
  udevd: { name: "systemd-udevd", kind: DAEMON, is: "Reacts when a device is plugged in or found.", does: "It gives each device a name under /dev, and runs any rule that matches it.", file: "/usr/lib/systemd/systemd-udevd", settings: "/etc/udev/rules.d", wrong: "A rule that runs a program." },
  resolved: { name: "systemd-resolved", kind: DAEMON, is: "Looks up names, such as www.example.com.", does: "It asks a DNS server, and remembers the answer for a while.", file: "/usr/lib/systemd/systemd-resolved", settings: "/etc/systemd/resolved.conf", wrong: "A DNS server in its settings that you do not know." },
  timesyncd: { name: "systemd-timesyncd", kind: DAEMON, is: "Keeps the clock right.", does: "It asks a time server now and then. Every log depends on it.", file: "/usr/lib/systemd/systemd-timesyncd", settings: "/etc/systemd/timesyncd.conf", wrong: "Logs from two computers that disagree about the time." },
  dbus: { name: "dbus-daemon", kind: DAEMON, is: "Carries requests from one program to another.", does: "When you ask systemctl to restart something, the request can travel this way.", file: "/usr/bin/dbus-daemon", settings: "/etc/dbus-1", wrong: "Rarely the place to look." },
  logind: { name: "systemd-logind", kind: DAEMON, is: "Keeps track of who is signed in.", does: "It gives each sign-in a session, with a number, and clears up after it.", file: "/usr/lib/systemd/systemd-logind", settings: "/etc/systemd/logind.conf", wrong: "A session with no person behind it." },
  cron: { name: "cron", kind: DAEMON, is: "Runs things at set times.", does: "It wakes up once a minute and looks for a line whose time has come.", file: "/usr/sbin/cron", settings: "/etc/crontab", wrong: "A line that runs something from /tmp, or that downloads something.", observer: "attack-cron-and-systemd-timer-persistence" },
  rsyslogd: { name: "rsyslogd", kind: DAEMON, is: "Writes the text files in /var/log.", does: "It takes a copy of each message from the journal, sorts it by subject, and can send it to another computer.", file: "/usr/sbin/rsyslogd", settings: "/etc/rsyslog.conf", wrong: "Text logs that stop while the computer keeps running.", observer: "attack-linux-log-tampering" },
  nginx: { name: "nginx", kind: DAEMON, is: "The web server's manager.", does: "It runs as root for long enough to open port 80, as an ordinary account may not open the low ports. Then it starts the workers.", file: "/usr/sbin/nginx", settings: "/etc/nginx/nginx.conf", wrong: "A second one that systemd did not start." },
  worker: { name: "nginx: worker", kind: DAEMON, is: "Answers the visitors.", does: "All the talking to strangers happens here, as an account that can do very little.", file: "/usr/sbin/nginx", settings: "/etc/nginx/nginx.conf", wrong: "A child of any kind. It has no reason to start a program.", observer: "attack-web-shell" },
  php: { name: "php-fpm", kind: DAEMON, is: "The manager of the programs that build web pages.", does: "It keeps a few workers ready for nginx to hand pages to.", file: "/usr/sbin/php-fpm8.3", settings: "/etc/php/8.3/fpm", wrong: "New .php files that nobody put there.", observer: "attack-web-shell" },
  pool: { name: "php-fpm: pool", kind: DAEMON, is: "Runs the code behind a web page.", does: "Nginx passes it a request, and it passes back the page.", file: "/usr/sbin/php-fpm8.3", settings: "/etc/php/8.3/fpm", wrong: "A shell as its child. That is what a web shell looks like.", observer: "attack-web-shell" },
  agetty: { name: "agetty", kind: DAEMON, is: "Waits at the computer's own screen and keyboard.", does: "It asks for a name, then hands over to login.", file: "/usr/sbin/agetty", settings: "/etc/issue", wrong: "Nothing much. On a server it waits for ever." },
  sshd: { name: "sshd", kind: DAEMON, is: "Lets people sign in from other computers.", does: "It waits for a connection, and copies itself for each one.", file: "/usr/sbin/sshd", settings: "/etc/ssh/sshd_config", wrong: "Many failed sign-ins, then one that works.", observer: "attack-ssh-abuse" },
  sshpriv: { name: "sshd: [priv]", kind: DAEMON, is: "The half of a sign-in that keeps root's rights.", does: "It checks the key or the password, and does what only root may do.", file: "/usr/sbin/sshd", settings: "/etc/ssh/sshd_config", wrong: "One that stays open for days.", observer: "attack-ssh-abuse" },
  sshnet: { name: "sshd: [net]", kind: DAEMON, is: "The half of a sign-in that talks to the stranger.", does: "It runs as an account that can do nothing, so that a hole in it leads nowhere.", file: "/usr/sbin/sshd", settings: "/etc/ssh/sshd_config", wrong: "Dozens of these at once. Somebody is guessing.", observer: "attack-brute-force-and-password-guessing" },
  sshuser: { name: "sshd: alex@pts/0", kind: PERSON, is: "Carries alex's typing in, and the answers out.", does: "It runs as alex from here on. pts/0 is the name of the terminal.", file: "/usr/sbin/sshd", settings: "/home/alex/.ssh/authorized_keys", wrong: "An address that alex has never used.", observer: "attack-ssh-authorized-keys-persistence" },
  usermanager: { name: "systemd --user", kind: PERSON, is: "A small systemd of alex's own.", does: "It can start things when alex signs in, with no help from root.", file: "/usr/lib/systemd/systemd", settings: "/home/alex/.config/systemd/user", wrong: "A unit in alex's own folder that alex did not write.", observer: "attack-rogue-systemd-service" },
  bash: { name: "bash", kind: PERSON, is: "The shell: it reads what alex types, and starts it.", does: "The dash in -bash marks the first shell of a sign-in.", file: "/usr/bin/bash", settings: "/home/alex/.bashrc", wrong: "A shell whose parent is not a sign-in.", observer: "attack-shell-startup-file-persistence" },
  ls: { name: "ls", kind: COMMAND, is: "Lists a folder.", does: "It asks the kernel to read it, prints the names, and ends.", file: "/usr/bin/ls", wrong: "One that is not where it should be. A fake ls can leave names out." },
  sudo: { name: "sudo", kind: COMMAND, is: "Runs one command as somebody else, nearly always root.", does: "It is root from its first moment, because of the s in its permissions. Then it decides whether to do as you ask.", file: "/usr/bin/sudo", settings: "/etc/sudoers", wrong: "A rule in its settings that lets somebody skip the password.", observer: "attack-sudo-abuse" },
  systemctl: { name: "systemctl", kind: COMMAND, is: "Asks systemd to do something.", does: "It starts and stops nothing itself. It sends the request to number 1 and waits.", file: "/usr/bin/systemctl", wrong: "A daemon being switched off that ought to be on." },
  backup: { name: "backup.sh", kind: COMMAND, is: "A script of alex's own.", does: "A shell reads it line by line.", file: "/home/alex/backup.sh", wrong: "A script that nobody can explain, with number 1 as its parent." },
  sh: { name: "sh", kind: COMMAND, is: "A plain shell, started to run one line.", does: "Here it runs whatever the visitor sent.", file: "/usr/bin/dash", wrong: "Its parent. A web page should not need a shell.", observer: "attack-web-shell" },
  id: { name: "id", kind: COMMAND, is: "Prints which account you are.", does: "It is harmless, and very often the first thing that an intruder runs.", file: "/usr/bin/id", wrong: "The web server's account asking who it is.", observer: "attack-web-shell" }
};

/* ---------- the rules ---------- */
export const machine = () => ({ next: 1, all: new Map() });
const copy = (m) => ({ next: m.next, all: new Map([...m.all].map(([pid, one]) => [pid, { ...one }])) });
const born = (m, one) => { const pid = m.next; m.next += 1; m.all.set(pid, { pid, state: "S", ...one }); return pid; };
// Copying: the new one is the same program, as the same account, one step down.
export const fork = (m, parent) => { const { pid, was, ...same } = m.all.get(parent); return born(m, { ...same, ppid: parent, state: "R" }); };
// Turning into another program: the number stays. With the s bit on the file, the account is the owner's.
export const exec = (m, pid, key, args, { owner } = {}) => { const one = m.all.get(pid); Object.assign(one, { key, args }); if (owner) one.user = owner; };
export const become = (m, pid, user) => { m.all.get(pid).user = user; };
// Ending: children go to number 1, and the one that ended stays as a zombie until its parent has asked how it went.
export const end = (m, pid) => { const one = m.all.get(pid); for (const child of m.all.values()) if (child.ppid === pid) { child.ppid = 1; if (child.state === "Z") m.all.delete(child.pid); } one.state = "Z"; if (one.ppid <= 1) m.all.delete(pid); };
export const collect = (m, parent) => { for (const one of [...m.all.values()]) if (one.ppid === parent && one.state === "Z") m.all.delete(one.pid); };
export const settle = (m, pid) => { m.all.get(pid).state = "S"; };
const spawn = (m, parent, key, args, user) => { const pid = fork(m, parent); exec(m, pid, key, args); if (user) become(m, pid, user); settle(m, pid); return pid; };
export const find = (m, key) => [...m.all.values()].filter((one) => one.key === key).map((one) => one.pid);

// As a tree: each one below its parent, in the order they were started.
export const tree = (m) => { const out = []; const walk = (parent, depth) => { const kids = [...m.all.values()].filter((one) => one.ppid === parent).sort((a, b) => a.pid - b.pid); kids.forEach((one, i) => { out.push({ ...one, depth, last: i === kids.length - 1 }); walk(one.pid, depth + 1); }); }; walk(0, 0); return out; };

/* ---------- starting up ---------- */
// Some numbers are skipped, as other short-lived things run in between.
const skip = (m, to) => { m.next = Math.max(m.next, to); };
const BOOT = [
  { short: "Before Linux", words: "The power comes on. The computer's own firmware looks for a disk to start from, and finds the boot loader on it. Nothing is running yet.", do: () => {} },
  { short: "The kernel is loaded", words: "The boot loader, GRUB, copies the kernel into memory, with a small bundle of files to get going with, and starts it.", do: () => {} },
  { short: "The first two", words: "The kernel finds the processor, the memory and the disk. Then it starts its first program, systemd, as number 1. Number 2 looks after the kernel's own workers.", do: (m) => { born(m, { ppid: 0, key: "systemd", args: "/sbin/init", user: "root" }); born(m, { ppid: 0, key: "kthreadd", args: "[kthreadd]", user: "root" }); skip(m, 9); born(m, { ppid: 2, key: "kworker", args: "[kworker/0:1-events]", user: "root" }); } },
  { short: "First, somebody to write it down", words: "From here on systemd starts everything. One of the first is journald, so that whatever the others say is kept.", do: (m) => { skip(m, 348); spawn(m, 1, "journald", "/usr/lib/systemd/systemd-journald"); } },
  { short: "Then the devices", words: "udevd gives the disks, the network card and the rest their names.", do: (m) => { skip(m, 391); spawn(m, 1, "udevd", "/usr/lib/systemd/systemd-udevd"); } },
  { short: "Then the daemons", words: "Programs that run in the background with nobody at the keyboard. Many of them start side by side. Each runs as an account with as few rights as it can manage with.", do: (m) => { skip(m, 612); spawn(m, 1, "resolved", "/usr/lib/systemd/systemd-resolved", "systemd-resolve"); spawn(m, 1, "timesyncd", "/usr/lib/systemd/systemd-timesyncd", "systemd-timesync"); skip(m, 701); spawn(m, 1, "cron", "/usr/sbin/cron -f -P"); spawn(m, 1, "dbus", "@dbus-daemon --system --address=systemd:", "messagebus"); skip(m, 718); spawn(m, 1, "logind", "/usr/lib/systemd/systemd-logind"); spawn(m, 1, "rsyslogd", "/usr/sbin/rsyslogd -n -iNONE", "syslog"); } },
  { short: "The web server", words: "nginx starts as root, opens port 80, and then starts a worker as www-data, which can do much less. php-fpm does the same for the code behind the pages.", do: (m) => { skip(m, 744); const web = spawn(m, 1, "nginx", "nginx: master process /usr/sbin/nginx"); spawn(m, web, "worker", "nginx: worker process", "www-data"); skip(m, 752); const php = spawn(m, 1, "php", "php-fpm: master process"); spawn(m, php, "pool", "php-fpm: pool www", "www-data"); } },
  { short: "Ready", words: "A sign-in prompt waits at the screen. There is no sshd yet. On this system systemd holds port 22 itself, and starts sshd when somebody first connects.", do: (m) => { skip(m, 801); spawn(m, 1, "agetty", "/sbin/agetty -o -p -- \\u --noclear - linux"); skip(m, 1187); } }
];
const SIGN_IN = [
  { short: "Somebody connects", words: "A connection arrives on port 22. systemd starts sshd and hands the port over. From now on sshd waits there itself.", do: (m) => { spawn(m, 1, "sshd", "sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups"); } },
  { short: "A copy for this caller", words: "sshd copies itself, then splits in two. The half that talks to the stranger runs as sshd, an account that can do nothing. The other half keeps root's rights, and only answers its questions.", do: (m) => { const [listener] = find(m, "sshd"); const priv = spawn(m, listener, "sshpriv", "sshd: alex [priv]"); spawn(m, priv, "sshnet", "sshd: alex [net]", "sshd"); } },
  { short: "The key is right", words: "The half that talked to the stranger has done its job, and ends. systemd starts a small manager of alex's own.", do: (m) => { const [net] = find(m, "sshnet"), [priv] = find(m, "sshpriv"); end(m, net); collect(m, priv); skip(m, 1204); spawn(m, 1, "usermanager", "/usr/lib/systemd/systemd --user", "alex"); } },
  { short: "From root to alex", words: "A new copy gives up root's rights for good and becomes alex. Everything that alex starts will come from this one.", do: (m) => { skip(m, 1262); spawn(m, find(m, "sshpriv")[0], "sshuser", "sshd: alex@pts/0", "alex"); } },
  { short: "A shell", words: "It starts a shell, and alex sees a prompt. Follow the lines upwards: every process has a parent, all the way back to number 1.", do: (m) => { spawn(m, find(m, "sshuser")[0], "bash", "-bash"); } }
];
const COMMAND_RUN = [
  { short: "The shell copies itself", words: "alex types ls /var/log. The shell cannot turn into ls, or it would be gone. So it makes a copy of itself first. For a moment there are two shells.", do: (m) => { fork(m, find(m, "bash")[0]); } },
  { short: "The copy becomes ls", words: "The copy loads another program in place of itself. It is the same process, with the same number, but now it is ls.", do: (m) => { exec(m, find(m, "bash").at(-1), "ls", "ls --color=auto /var/log"); } },
  { short: "It is done", words: "ls has printed the names and ended, but it is still on the list, as a zombie. It keeps its number until its parent has asked how it went.", do: (m) => { end(m, find(m, "ls")[0]); } },
  { short: "The shell collects it", words: "The shell asks, gets the answer (0 means that all went well) and prints the next prompt. Now it is really gone. All of this takes a few thousandths of a second.", do: (m) => { collect(m, find(m, "bash")[0]); } }
];
const SUDO = [
  { short: "alex types sudo", words: "alex types sudo systemctl restart nginx. The file sudo belongs to root and has the s bit, so it runs as root, whoever starts it.", do: (m) => { const pid = fork(m, find(m, "bash")[0]); exec(m, pid, "sudo", "sudo systemctl restart nginx", { owner: "root" }); settle(m, pid); } },
  { short: "It checks, and starts a second copy", words: "sudo looks up alex in its rules, asks for alex's own password, and writes down what was asked for. Then a second copy holds a new terminal for the command, so that the command cannot type into alex's.", do: (m) => { const [first] = find(m, "sudo"); const second = fork(m, first); settle(m, second); spawn(m, second, "systemctl", "systemctl restart nginx"); } },
  { short: "systemctl asks number 1", words: "systemctl stops nothing itself. It asks systemd, which ends the old web server.", do: (m) => { const [web] = find(m, "nginx"); for (const pid of find(m, "worker")) { end(m, pid); collect(m, web); } end(m, web); } },
  { short: "A new web server", words: "systemd starts nginx again. Look at whose child it is: systemd's, not alex's. It has new numbers, and it will still be there when alex has gone home.", do: (m) => { const web = spawn(m, 1, "nginx", "nginx: master process /usr/sbin/nginx"); spawn(m, web, "worker", "nginx: worker process", "www-data"); } },
  { short: "Back to alex", words: "The command ends, then sudo. The shell was alex all along: only that one command ran as root.", do: (m) => { const [first, second] = find(m, "sudo"); end(m, find(m, "systemctl")[0]); collect(m, second); end(m, second); collect(m, first); end(m, first); collect(m, find(m, "bash")[0]); } }
];
const LEAVE = [
  { short: "Something in the background", words: "alex starts a long backup with nohup, which lets it carry on after the shell has gone, and a & at the end, so that the shell does not wait for it.", do: (m) => { spawn(m, find(m, "bash")[0], "backup", "/bin/bash ./backup.sh"); } },
  { short: "alex signs out", words: "The shell ends, and the sshd that carried it. The backup has lost its parent, so the kernel gives it a new one: number 1.", do: (m) => { const [shell] = find(m, "bash"), [user] = find(m, "sshuser"), [priv] = find(m, "sshpriv"), [listener] = find(m, "sshd"); end(m, shell); collect(m, user); end(m, user); collect(m, priv); end(m, priv); collect(m, listener); } },
  { short: "Still running", words: "alex's own manager stops a little later, and the backup carries on. This is why a parent of 1 does not prove that systemd started something. On some systems a setting ends everything when you sign out.", do: (m) => { end(m, find(m, "usermanager")[0]); } }
];
const KILL = [
  { short: "It dies at once", words: "Root runs kill -9 on cron. That signal cannot be refused, and cron has no time to tidy up or to say anything.", do: (m) => { end(m, find(m, "cron")[0]); } },
  { short: "Its parent is told", words: "The kernel tells the parent, systemd, which writes down that cron was killed. Its unit file says Restart=on-failure, and this counts as a failure.", do: () => {} },
  { short: "It is back", words: "systemd starts it again, with a new number. An ordinary kill would have been taken as a polite request to stop, and cron would have stayed off.", do: (m) => { spawn(m, 1, "cron", "/usr/sbin/cron -f -P"); } }
];
const SHELL = [
  { short: "An ordinary request", words: "A visitor asks for a page. nginx passes the request to a php-fpm worker, which sends back the page. Nothing new was started: that is how it should look.", do: () => {} },
  { short: "A web shell", words: "This time the visitor asks for a file that an intruder has left among the pages. Its code starts a shell. A web server with a shell for a child is one of the clearest signs of trouble there is.", do: (m) => { spawn(m, find(m, "pool")[0], "sh", "sh -c id; ls /home"); } },
  { short: "The visitor's command", words: "The shell runs what the visitor sent, as www-data. The first command is often id: who am I, and what may I do?", do: (m) => { spawn(m, find(m, "sh")[0], "id", "id"); } },
  { short: "Gone in a moment", words: "Both end, and the list looks ordinary again. The web server's own log has the request, but nothing wrote down the command. Unless something was watching for new processes, that is all you will have.", do: (m) => { const [shell] = find(m, "sh"), [pool] = find(m, "pool"); end(m, find(m, "id")[0]); collect(m, shell); end(m, shell); collect(m, pool); } }
];

const run = (m, steps) => { for (const step of steps) step.do(m); return m; };
export const booted = () => run(machine(), BOOT);
export const signedIn = () => run(booted(), SIGN_IN);
export const ACTIONS = {
  boot: { name: "Start it up", from: machine, steps: BOOT }, signin: { name: "Sign in over SSH", from: booted, steps: SIGN_IN }, command: { name: "Run a command", from: signedIn, steps: COMMAND_RUN }, sudo: { name: "Use sudo", from: signedIn, steps: SUDO },
  leave: { name: "Leave something running", from: signedIn, steps: LEAVE }, kill: { name: "Kill a daemon", from: booted, steps: KILL }, shell: { name: "A web shell", from: booted, steps: SHELL }
};
// Every step, with the machine as it is afterwards, and which processes are new, changed or gone.
export const play = (id) => {
  let m = ACTIONS[id].from(); return ACTIONS[id].steps.map((step) => { const before = m; m = copy(m); step.do(m); const now = m.all; const fresh = [...now.keys()].filter((pid) => { const was = before.all.get(pid), one = now.get(pid); return !was || was.key !== one.key || was.user !== one.user || was.ppid !== one.ppid || (was.state !== "Z") !== (one.state !== "Z"); }); return { short: step.short, words: step.words, machine: m, fresh, gone: [...before.all.values()].filter((one) => !now.has(one.pid)) }; });
};
export const line = (m, one) => { const chain = []; for (let at = one; at; at = m.all.get(at.ppid)) chain.push(at); return chain; };
