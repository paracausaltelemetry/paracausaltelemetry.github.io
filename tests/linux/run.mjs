// Tests for Inside Linux (/linux/): how processes start and end, who may open what,
// where each message ends up, and what the tools print.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACTIONS, KINDS, PROGRAMS, USERS, booted, collect, end, exec, find, fork, line, play, signedIn, tree } from "../../linux/machine.js";
import { EVENTS, OPTIONS, PLACES, RULES, inJournal, inText, left, speakers, tellLeft, ways, written } from "../../linux/logs.js";
import { GROUPS, TOOLS, commandOf, listening, machines, output, ps, talking } from "../../linux/tools.js";
import { FILES, LAB, LAB_STEPS, PEOPLE, fileAt, lab, labCan, letters, rights, stoppedAt, tellLab, which, why } from "../../linux/files.js";

let count = 0; const ok = (value, words) => { count += 1; assert.ok(value, words); }, same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); };
const DASH = /[\u2013\u2014]/; const plain = (text) => { ok(!DASH.test(text) && !/undefined|NaN|(?<!\/dev\/)null|\s{2}/.test(text), text); ok(/^[A-Za-z].*[.?]$/s.test(text), text); };
const catalog = new Set(JSON.parse(readFileSync(new URL("../../observer/data/catalog.json", import.meta.url))).entries.map((one) => one.id));

/* ---------- processes ---------- */
for (const [key, one] of Object.entries(PROGRAMS)) { for (const text of [one.is, one.does, one.wrong]) plain(text); ok(KINDS[one.kind], key); if (one.observer) ok(catalog.has(one.observer), `${key}: ${one.observer}`); ok(!one.file || one.file.startsWith("/")); }
{ // the rules, one at a time
  const m = signedIn(); const [shell] = find(m, "bash"); const child = fork(m, shell); same([m.all.get(child).key, m.all.get(child).user, m.all.get(child).ppid], ["bash", "alex", shell], "a copy is the same program and account");
  exec(m, child, "ls", "ls"); same([m.all.get(child).pid, m.all.get(child).key, m.all.get(child).user], [child, "ls", "alex"], "the number stays"); const grand = fork(m, child); end(m, child); same(m.all.get(child).state, "Z", "a zombie until collected"); same(m.all.get(grand).ppid, 1, "an orphan goes to number 1"); collect(m, shell); ok(!m.all.has(child)); end(m, grand); ok(!m.all.has(grand), "number 1 always collects"); const root = fork(m, shell); exec(m, root, "sudo", "sudo", { owner: "root" }); same(m.all.get(root).user, "root", "the s bit");
}
for (const id of Object.keys(ACTIONS)) {
  const steps = play(id); same(steps.length, ACTIONS[id].steps.length); steps.forEach((step, i) => {
    plain(step.words); ok(/^[A-Za-z]/.test(step.short) && !/\.$/.test(step.short)); const rows = tree(step.machine); same(rows.length, step.machine.all.size, `${id} ${i}: every process has a place in the tree`); for (const one of rows) { ok(PROGRAMS[one.key], one.key); ok(one.user in USERS, one.user); ok(one.args); ok(one.ppid === 0 || step.machine.all.has(one.ppid)); if (one.ppid) ok(one.ppid < one.pid || one.ppid === 1); ok(line(step.machine, one).at(-1).pid <= 2, "every line leads back to the start"); }
    for (const pid of step.fresh) ok(step.machine.all.has(pid)); if (i) ok(step.fresh.length || step.gone.length || ["boot", "kill", "shell"].includes(id), `${id} ${i} changes something`);
  });
}
same([1, 2].map((pid) => booted().all.get(pid).key), ["systemd", "kthreadd"]); same(find(booted(), "sshd"), [], "sshd waits for the first caller"); same(tree(play("command").at(-1).machine).map((one) => one.pid), tree(signedIn()).map((one) => one.pid), "a command leaves nothing behind");
{ const last = play("sudo").at(-1).machine, before = signedIn(); const [web] = find(last, "nginx"); ok(web > find(before, "nginx")[0]); same(last.all.get(web).ppid, 1); same(find(last, "sudo"), []); const [left] = find(play("leave").at(-1).machine, "backup"); same(play("leave").at(-1).machine.all.get(left).ppid, 1); same(find(play("leave").at(-1).machine, "bash"), []); ok(find(play("kill").at(-1).machine, "cron")[0] > find(booted(), "cron")[0]); const bad = play("shell")[2].machine; same(line(bad, bad.all.get(find(bad, "id")[0])).map((one) => one.key), ["id", "sh", "pool", "php", "systemd"]); same(bad.all.get(find(bad, "id")[0]).user, "www-data"); same(play("command").map((step) => step.machine.all.size - signedIn().all.size), [1, 1, 1, 0]); }

/* ---------- files ---------- */
same([letters(0o755, "d"), letters(0o640), letters(0o4755), letters(0o1777, "d"), letters(0o1730, "d"), letters(0o2755, "d"), letters(0o777, "l"), letters(0o660, "b")], ["drwxr-xr-x", "-rw-r-----", "-rwsr-xr-x", "drwxrwxrwt", "drwx-wx--T", "drwxr-sr-x", "lrwxrwxrwx", "brw-rw----"]);
for (const file of FILES) { plain(file.what); if (file.observer) ok(catalog.has(file.observer), file.observer); for (const person of Object.keys(PEOPLE)) { plain(why(file.path, person)); const may = rights(file.path, person); if (person === "root") ok(may.read, `${file.path}: root may read it`); ok(["owner", "group", "others"].includes(which(file, person))); } const parts = file.path.split("/").filter(Boolean); parts.forEach((_, i) => { if (i) ok(fileAt(`/${parts.slice(0, i).join("/")}`), `${file.path}: ${i}`); }); }
// What a real Ubuntu 24.04 answered to "test -r", "-w" and "-x" for the first account made on it.
for (const [path, r, w, x] of [["/etc/passwd", 1, 0, 0], ["/etc/shadow", 0, 0, 0], ["/etc/sudoers", 0, 0, 0], ["/var/log/auth.log", 1, 0, 0], ["/var/log/syslog", 1, 0, 0], ["/var/log/wtmp", 1, 0, 0], ["/var/log/btmp", 0, 0, 0], ["/var/log/journal", 1, 0, 1], ["/root", 0, 0, 0], ["/home", 1, 0, 1], ["/tmp", 1, 1, 1], ["/var/spool/cron/crontabs", 0, 0, 0], ["/boot", 1, 0, 1], ["/proc/1/environ", 0, 0, 0], ["/usr/bin/sudo", 1, 0, 1], ["/dev/null", 1, 1, 0], ["/dev/sda", 0, 0, 0], ["/run/utmp", 1, 0, 0], ["/etc/ssh", 1, 0, 1]]) { const may = rights(path, "alex"); same([may.read, may.write, may.enter].map(Number), [r, w, x], path); }
same(stoppedAt("/home/alex/.bash_history", "www-data"), "/home/alex"); same(rights("/home/alex/.bash_history", "alex").write, true); same(rights("/var/log/auth.log", "www-data").read, false); same(rights("/var/log/nginx/access.log", "www-data").write, true); same(rights("/var/www/html", "www-data").write, false);
for (const [key, one] of Object.entries(PROGRAMS)) ok(!one.settings || one.settings.startsWith("/"), key);

{ // names, inodes and bytes, as "ln", "rm" and /proc showed them on the real thing
  let now = lab(LAB, "link"); same(now.links, 2); now = lab(now, "shortcut"); same(now.links, 2, "a shortcut is not a name"); now = lab(now, "open"); now = lab(now, "remove"); same([now.links, now.kept], [1, true]); now = lab(now, "remove"); same([now.links, now.kept], [0, true], "still open"); ok(/still there/.test(tellLab(now, "remove"))); now = lab(now, "close"); same(now.kept, false); same(lab(now, "again"), LAB); same(lab(now, "link"), now, "too late");
  const seen = new Set(); const walk = (state) => { const key = JSON.stringify(state); if (seen.has(key)) return; seen.add(key); same(state.links, state.names.length); same(state.kept, state.links > 0 || state.open); for (const step of Object.keys(LAB_STEPS)) { const next = lab(state, step); if (labCan(state, step)) plain(tellLab(next, step)); walk(next); } }; walk(LAB); ok(seen.size > 10 && seen.size < 60, String(seen.size));
}

/* ---------- what is written down ---------- */
const CHOICES = [{}, { audit: true }, { remote: true }, { audit: true, remote: true }]; const on = (id, place, options) => written(id, options).filter((one) => one.place === place).map((one) => one.line);
for (const [place, one] of Object.entries(PLACES)) { plain(one.what); if (!one.needs) ok(fileAt(one.path)?.what, one.path); else ok(OPTIONS[one.needs]); }
for (const [id, event] of Object.entries(EVENTS)) {
  plain(event.words); plain(event.odd); ok(catalog.has(event.observer), event.observer); const clocks = event.says.map((one) => one.at); same(clocks, [...clocks].sort(), `${id}: in order`);
  for (const options of CHOICES) {
    const lines = written(id, options); ok(lines.length); for (const one of lines) { ok(PLACES[one.place]); ok(!/undefined|NaN|null/.test(one.line) && !DASH.test(one.line), one.line); if (PLACES[one.place].needs) ok(options[PLACES[one.place].needs]); }
    same(on(id, "journal", options).length, event.says.length, "the journal has everything that was said"); same(on(id, "auth", options).length + on(id, "syslog", options).length, event.says.length, "each message goes to one of the two"); if (options.remote) same(on(id, "remote", options).length, event.says.length);
    // Every line has a way there, and every way ends at a line.
    const roads = ways(id, options), ends = new Set(roads.map(([, to]) => to)); for (const one of lines) ok(ends.has(one.place), `${id}: ${one.place}`); for (const to of ends) if (PLACES[to]) ok(lines.some((one) => one.place === to), `${id}: ${to}`); const from = new Set([...speakers(id), "journald", "rsyslogd", "kernel", "auditd"]); for (const [who] of roads) ok(from.has(who), who);
    same(tellLeft(id, options, new Set()), ""); const used = [...new Set(lines.map((one) => one.place))]; for (const place of used) plain(tellLeft(id, options, new Set([place]))); const none = left(id, options, new Set(used)); same([none.kept, none.places], [0, []]); ok(/nothing on this computer/.test(tellLeft(id, options, new Set(used))));
  }
}
same(RULES.map((one) => one.rule), ["auth,authpriv.*", "*.*;auth,authpriv.none", "kern.*"], "Ubuntu's own words"); same(written("command"), [{ place: "history", of: "write0", line: "ls /var/log", late: "When the shell ends" }]); same(written("shell").map((one) => one.place), ["web"], "only the request"); ok(on("shell", "audit", { audit: true }).some((line) => line.includes("a2=69643B206C73202F686F6D65")), "a space makes it a long number"); ok(on("shell", "audit", { audit: true }).every((line) => !line.includes("auid=") || line.includes("auid=4294967295")), "nobody signed in");
same(Buffer.from("69643B206C73202F686F6D65", "hex").toString(), "id; ls /home"); ok(on("sudo", "journal")[0].includes("sudo[1264]:     alex : TTY=pts/0"), "the journal adds the number"); ok(on("sudo", "auth")[0].includes("web1 sudo:     alex : TTY=pts/0"), "and the text file has none"); ok(ways("usb").some(([a, b]) => a === "kernel" && b === "rsyslogd"), "rsyslog reads the kernel for itself"); ok(!ways("usb").some(([a, b]) => a === "journald" && b === "rsyslogd"));
{ const one = EVENTS.signin.says[0]; same(inText(one), "2026-11-20T14:02:11.412906+00:00 web1 sshd[1188]: Accepted publickey for alex from 203.0.113.52 port 50122 ssh2: ED25519 SHA256:k2Xw...9Fa"); same(inJournal(one).slice(0, 38), "Nov 20 14:02:11 web1 sshd[1188]: Accep"); same(left("signin", {}, new Set(["journal", "auth"])), { all: 5, kept: 2, places: ["syslog", "wtmp"] }); }
for (const [id, event] of Object.entries(EVENTS)) for (const run of event.runs ?? []) { ok(run.pid && run.ppid && run.uid !== undefined, id); ok(run.exe.startsWith("/usr/")); }

/* ---------- the tools ---------- */
for (const [id, one] of Object.entries(TOOLS)) { ok(GROUPS[one.group]); for (const text of [one.tells, one.odd, one.misses, one.ask]) plain(text); ok(catalog.has(one.observer), one.observer); ok(one.from.length); for (const from of one.from) ok(!from.startsWith("/") || fileAt(from)?.what, from); for (const wrong of [false, true]) { const lines = output(id, wrong); ok(lines.length); ok(commandOf(id, wrong)); same(lines.some((line) => line.odd), wrong, `${id}: something is odd only when it should be`); for (const line of lines) ok(!/undefined|NaN|null/.test(line.text) && !DASH.test(line.text), line.text); } }
for (const m of Object.values(machines)) { const lines = ps(m).slice(1).map((line) => line.text ?? line); same(lines.length, m.all.size, "ps shows every process"); for (const line of lines) { const [, user, pid, ppid] = /^(\S+) +(\d+) +(\d+) /.exec(line); same([user, Number(ppid)], [m.all.get(Number(pid)).user, m.all.get(Number(pid)).ppid]); } for (const line of [...listening(m), ...talking(m)].map((one) => one.text ?? one).slice(1)) for (const [, pid] of line.matchAll(/pid=(\d+)/g)) ok(m.all.has(Number(pid)), line); }
ok(ps(machines.good).includes("root                   1       0 /sbin/init"), "laid out as the real one"); ok(ps(machines.good).includes("www-data             745     744  \\_ nginx: worker process"));
for (const text of [...Object.values(TOOLS).flatMap((one) => [...one.print(), ...one.wrong()].map((line) => line.text ?? line)), ...Object.keys(EVENTS).flatMap((id) => written(id, CHOICES[3]).map((one) => one.line))]) for (const [address] of text.matchAll(/\b\d+\.\d+\.\d+\.\d+\b/g)) ok(/^(203\.0\.113|198\.51\.100|127\.0\.0|0\.0\.0)\./.test(address), `${address} is set aside for examples`);
console.log(`Inside Linux tests passed: ${count} checks.`);
