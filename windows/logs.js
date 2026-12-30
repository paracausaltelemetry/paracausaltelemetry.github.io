// Inside Windows (/windows/): what gets written down when something happens, who decides
// whether it is, and where it ends up. The process numbers come from machine.js, so they
// agree with the other views, and the names of the fields are the ones that Windows uses.
// No page and no network, so the tests share it.
import { DOMAIN, HOST, PROGRAMS, booted, find, play, signedIn, start } from "./machine.js";

export const DAY = "20/11/2026";
const S32 = "C:\\Windows\\System32", LOGS = `${S32}\\winevt\\Logs`, THERE = "10.20.4.77", DESK = "10.20.4.15";

/* ---------- the places ---------- */
const ADMINS = "Administrators, and the group Event Log Readers", ANYBODY = "Anybody who is signed in here";
export const PLACES = {
  security: { name: "Security", path: `${LOGS}\\Security.evtx`, read: "Get-WinEvent -LogName Security -MaxEvents 20", who: ADMINS, what: "Sign-ins, accounts, and whatever else the audit policy asks for. No program can add to it: only Windows itself, by way of lsass.exe." },
  system: { name: "System", path: `${LOGS}\\System.evtx`, read: "Get-WinEvent -LogName System -MaxEvents 20", who: ANYBODY, what: "What Windows, its services and its drivers have to say. Its neighbour, Application, has the same for programs." },
  shell: { name: "Windows PowerShell", path: `${LOGS}\\Windows PowerShell.evtx`, read: 'Get-WinEvent -LogName "Windows PowerShell" -MaxEvents 20', who: ANYBODY, what: "A record each time PowerShell starts, with the command line that started it. A newer log, PowerShell/Operational, can keep the commands themselves, once that is turned on." },
  remote: { name: "Remote sessions", path: `${LOGS}\\Microsoft-Windows-TerminalServices-LocalSessionManager%4Operational.evtx`, read: "Get-WinEvent -LogName Microsoft-Windows-TerminalServices-LocalSessionManager/Operational", who: ANYBODY, what: "Who came in over Remote Desktop, from where, and when they left. Its full name is TerminalServices-LocalSessionManager/Operational." },
  devices: { name: "Devices", path: `${LOGS}\\Microsoft-Windows-Kernel-PnP%4Configuration.evtx`, read: "Get-WinEvent -LogName Microsoft-Windows-Kernel-PnP/Configuration", who: ANYBODY, what: "Each device that was set up and started. Its full name is Kernel-PnP/Configuration." },
  setup: { name: "setupapi.dev.log", path: "C:\\Windows\\INF\\setupapi.dev.log", read: "notepad C:\\Windows\\INF\\setupapi.dev.log", who: ANYBODY, text: true, what: "A plain text file about every new device that was set up. It is not an event log, so nobody who clears those touches it." },
  history: { name: "ConsoleHost_history.txt", path: "C:\\Users\\r.lopez\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt", read: "notepad (Get-PSReadLineOption).HistorySavePath", who: "r.lopez and administrators", text: true, what: "What r.lopez typed into PowerShell, one line for each command. A script leaves nothing here. r.lopez can change it." },
  sysmon: { name: "Sysmon", path: `${LOGS}\\Microsoft-Windows-Sysmon%4Operational.evtx`, read: "Get-WinEvent -LogName Microsoft-Windows-Sysmon/Operational -MaxEvents 20", who: ADMINS, needs: "sysmon", what: "What Sysmon saw. It is a free tool of Microsoft's that writes down far more than Windows does, with the parent and a fingerprint of each program." },
  away: { name: "Another computer", path: "logs.example.com", needs: "away", what: "A copy of the event logs, out of reach of whoever gets into this one. The two text files are not in it." }
};
export const OPTIONS = { audit: "Ask for more in the audit policy", sysmon: "Install Sysmon", away: "Send a copy elsewhere" };
// What the audit policy asks for on Windows 11 before anybody changes it, for the records used here.
export const POLICY = { Logon: true, "Special Logon": true, "User Account Management": true, "Security Group Management": true, "Process Creation": false, "Security System Extension": false, "Other Object Access Events": false, "Plug and Play Events": false };

/* ---------- what happens ---------- */
const after = (id, step = -1) => play(id).at(step).machine;
const hex = (pid) => `0x${pid.toString(16)}`;
const boot = booted(), inside = signedIn(), bad = after("bad", 2), killed = after("service", 2);
const typing = after("signin"); start(typing, 9404, find(typing, "explorer")[0], "powershell", "powershell.exe"); start(typing, 9836, 9404, "ipconfig", "ipconfig  /all"); const FILES = { ipconfig: `${S32}\\ipconfig.exe`, wevtutil: `${S32}\\wevtutil.exe` };
const admin = after("admin"); start(admin, 9932, find(admin, "explorer")[0], "powershell", "powershell.exe", { full: true }); start(admin, 10016, 9932, "wevtutil", '"C:\\Windows\\system32\\wevtutil.exe" cl Security', { full: true });
const image = (one) => FILES[one.key] ?? PROGRAMS[one.key].file; const full = (user) => (/^(SYSTEM|LOCAL SERVICE|NETWORK SERVICE)$/.test(user) ? `NT AUTHORITY\\${user}` : `${DOMAIN}\\${user}`);

// A record: when, who speaks, which number, what it says, and the fields that matter.
const say = (at, by, place, id, source, title, fields, more = {}) => ({ at, by, place, id, source, title, fields, ...more });
const audited = (at, by, id, title, policy, fields, more) => say(at, by, "security", id, "Microsoft-Windows-Security-Auditing", title, fields, { policy, ...more });
const subject = (who = "adm.wong") => [["SubjectUserName", who], ["SubjectDomainName", DOMAIN]];
// A program that was started leaves the same two records everywhere, if somebody asked for them.
const ran = (at, m, pid, more = {}) => {
  const one = m.all.get(pid), up = m.all.get(one.ppid); const who = one.user === "SYSTEM" ? `${HOST}$` : one.user;
  return [audited(at, "System", 4688, "A new process has been created.", "Process Creation", [["SubjectUserName", who], ["NewProcessId", hex(pid)], ["NewProcessName", image(one)], ["ProcessId", hex(one.ppid)], ["ParentProcessName", image(up)], ["CommandLine", one.args]], more),
    say(at, "Sysmon", "sysmon", 1, "Microsoft-Windows-Sysmon", "Process Create", [["User", full(one.user)], ["ProcessId", String(pid)], ["Image", image(one)], ["CommandLine", one.args], ["ParentProcessId", String(one.ppid)], ["ParentImage", image(up)]], more)];
};
const STICK = "USBSTOR\\Disk&Ven_Example&Prod_Flash_Drive&Rev_1.00\\0123456789AB&0";
export const EVENTS = {
  signin: { name: "Sign in", words: "lsass.exe has checked the password, and writes a 4624 in Security. LogonType says how: 2 is at this keyboard, 3 is over the network, 10 is Remote Desktop. winlogon.exe adds a record of its own to System.", odd: "Type 10 or 3 on a computer that people only ever sit at, or a time when nobody is there.", observer: "evt-4624",
    says: [audited("08:52:14", "lsass.exe", 4624, "An account was successfully logged on.", "Logon", [["TargetUserName", "r.lopez"], ["TargetDomainName", DOMAIN], ["LogonType", "2"], ["IpAddress", "127.0.0.1"]]), say("08:52:15", "winlogon.exe", "system", 7001, "Microsoft-Windows-Winlogon", "User Logon Notification for Customer Experience Improvement Program", [["TSId", "1"], ["UserSid", "S-1-5-21-…-1104"]])] },
  wrong: { name: "Guess a password", words: "Somebody at another computer tries a password for adm.wong, and it is wrong. The record has the name, the address and the reason. adm.wong is a company account, so the domain controller has a record of it as well.", odd: "One address and many names, or many failures and then a 4624.", observer: "evt-4625",
    says: [audited("09:31:40", "lsass.exe", 4625, "An account failed to log on.", "Logon", [["TargetUserName", "adm.wong"], ["LogonType", "3"], ["IpAddress", THERE], ["Status", "0xc000006d"], ["SubStatus", "0xc000006a"]])] },
  remote: { name: "Remote Desktop", words: "The password is checked before the screen is shown, so there is a type 3 first and a type 10 after it. 4672 says that this is an administrator. The log about sessions has the address too, and is often still there when Security has been cleared.", odd: "An address that is not a computer an administrator would use.", observer: "attack-rdp-abuse-and-session-hijacking",
    says: [audited("10:04:27", "lsass.exe", 4624, "An account was successfully logged on.", "Logon", [["TargetUserName", "adm.wong"], ["LogonType", "3"], ["IpAddress", DESK]]), audited("10:04:29", "lsass.exe", 4624, "An account was successfully logged on.", "Logon", [["TargetUserName", "adm.wong"], ["LogonType", "10"], ["IpAddress", DESK]]), audited("10:04:29", "lsass.exe", 4672, "Special privileges assigned to new logon.", "Special Logon", [...subject()]), say("10:04:30", "Local Session Manager", "remote", 21, "Microsoft-Windows-TerminalServices-LocalSessionManager", "Remote Desktop Services: Session logon succeeded", [["User", `${DOMAIN}\\adm.wong`], ["SessionID", "2"], ["Address", DESK]])] },
  command: { name: "Run a command", words: "r.lopez types ipconfig /all into PowerShell. The event logs say nothing: Windows does not record which programs are started unless somebody asks it to. PowerShell adds the line to r.lopez's own history at once.", odd: "A history file that is empty, or missing.", observer: "evt-4688",
    says: [{ at: "10:41:07", by: "powershell.exe", place: "history", line: "ipconfig /all" }, ...ran("10:41:07", typing, 9836)] },
  bad: { name: "A bad attachment", words: "Word starts PowerShell, and PowerShell starts a program from Temp. Out of the box only PowerShell says anything: that it started, and with which command line. Nothing says that Word was behind it, and nothing at all mentions updater.exe.", odd: "Hidden, or a script in Temp, in the HostApplication line.", observer: "evt-ps-400",
    says: [...ran("11:18:52", bad, find(bad, "powershell")[0]), say("11:18:53", "powershell.exe", "shell", 400, "PowerShell", "Engine state is changed from None to Available.", [["HostName", "ConsoleHost"], ["HostApplication", bad.all.get(find(bad, "powershell")[0]).args]]), say("11:18:55", "Sysmon", "sysmon", 11, "Microsoft-Windows-Sysmon", "File created", [["User", `${DOMAIN}\\r.lopez`], ["Image", PROGRAMS.powershell.file], ["TargetFilename", PROGRAMS.updater.file]]), ...ran("11:18:56", bad, find(bad, "updater")[0])] },
  account: { name: "Add an account", words: "adm.wong makes an account called helper, and puts it in Administrators. Both steps are recorded, with who did it. There are a few more records for the password and the settings. For an account of this computer, 4732 gives only the number of the new member.", odd: "An account that is made, made an administrator and used, all within a few minutes.", observer: "evt-4720",
    says: [audited("13:12:20", "lsass.exe", 4720, "A user account was created.", "User Account Management", [["TargetUserName", "helper"], ["TargetDomainName", HOST], ...subject()]), audited("13:12:20", "lsass.exe", 4722, "A user account was enabled.", "User Account Management", [["TargetUserName", "helper"], ...subject()]), audited("13:12:44", "lsass.exe", 4732, "A member was added to a security-enabled local group.", "Security Group Management", [["TargetUserName", "Administrators"], ["MemberName", "-"], ["MemberSid", "S-1-5-21-…-1002"], ...subject()])] },
  service: { name: "Add a service", words: "services.exe writes down every new service in System, with the program and the account it runs as. That needs no audit policy. The record in Security also says who added it, but only if somebody has asked for it.", odd: "A program in C:\\ProgramData or Temp, or a name made of random letters.", observer: "evt-7045",
    says: [say("13:40:03", "services.exe", "system", 7045, "Service Control Manager", "A service was installed in the system.", [["ServiceName", "Display Helper"], ["ImagePath", "C:\\ProgramData\\display.exe"], ["StartType", "auto start"], ["AccountName", "LocalSystem"]]), audited("13:40:03", "lsass.exe", 4697, "A service was installed in the system.", "Security System Extension", [...subject(), ["ServiceName", "Display Helper"], ["ServiceFileName", "C:\\ProgramData\\display.exe"], ["ServiceAccount", "LocalSystem"]])] },
  task: { name: "Add a task", words: "Out of the box this leaves no record at all, as the Task Scheduler's own log is switched off. What it does leave is the task: a file in C:\\Windows\\System32\\Tasks that says what it runs, when, and who made it.", odd: "A task with no author, or one that runs a program from a folder anybody may write to.", observer: "evt-4698",
    says: [audited("13:58:31", "lsass.exe", 4698, "A scheduled task was created.", "Other Object Access Events", [...subject(), ["TaskName", "\\Display Update"], ["TaskContent", "The whole task, as XML"]])] },
  usb: { name: "Plug in USB", words: "Windows has not seen this stick before, so it sets it up. That leaves records in the log about devices, and several lines in setupapi.dev.log with the time. The number at the end is the stick's own, so you can look for it on other computers.", odd: "A stick that turns up on several computers in one afternoon.", observer: "attack-usb-drop-and-baiting",
    says: [{ at: "14:25:13", by: "System", place: "setup", line: `>>>  [Device Install (Hardware initiated) - ${STICK}]\n>>>  Section start 2026/11/20 14:25:13.412` }, say("14:25:13", "System", "devices", 400, "Microsoft-Windows-Kernel-PnP", "Device was configured.", [["DeviceInstanceId", STICK], ["DriverName", "disk.inf"], ["DriverProvider", "Microsoft"]]), say("14:25:14", "System", "devices", 410, "Microsoft-Windows-Kernel-PnP", "Device was started.", [["DeviceInstanceId", STICK], ["ServiceName", "disk"]]), audited("14:25:14", "System", 6416, "A new external device was recognized by the system.", "Plug and Play Events", [["DeviceId", STICK], ["DeviceDescription", "Example Flash Drive USB Device"], ["ClassName", "DiskDrive"]])] },
  kill: { name: "Kill a service", words: "The spooler had no time to say anything, but services.exe noticed. It writes down that this was not a normal stop, how many times it has happened, and what it will do next.", odd: "Defender, or a tool that sends logs away, in the same record.", observer: "evt-7031",
    says: [say("14:31:48", "services.exe", "system", 7031, "Service Control Manager", "The Print Spooler service terminated unexpectedly. It has done this 1 time(s). The following corrective action will be taken in 5000 milliseconds: Restart the service.", [["param1", "Print Spooler"], ["param2", "1"], ["param3", "5000"], ["param5", "Restart the service"]]), say("14:31:48", "Sysmon", "sysmon", 5, "Microsoft-Windows-Sysmon", "Process terminated", [["ProcessId", String(find(boot, "spooler")[0])], ["Image", PROGRAMS.spooler.file]]), ...ran("14:31:53", killed, find(killed, "spooler")[0])] },
  clear: { name: "Clear a log", words: "adm.wong empties the Security log. Everything that was in it is gone, but the new, empty log always begins with a 1102 that says who did it. No setting turns that off. For the other logs, the record is a 104 in System.", odd: "Any 1102 that nobody can explain at once.", observer: "evt-1102",
    says: [...ran("14:52:10", admin, 10016, { before: true }), say("14:52:10", "Event Log", "security", 1102, "Microsoft-Windows-Eventlog", "The audit log was cleared.", [...subject()])] }
};
export const WHERE = inside;

/* ---------- where it all goes ---------- */
// What is written, place by place. `of` is the thing it is a record of. A record that is only made
// when the audit policy asks for it is left out until it does, and `before` marks one that was in the
// log when it was emptied.
export const written = (id, { audit = false, sysmon = false, away = false } = {}) => {
  const out = []; EVENTS[id].says.forEach((one, i) => {
    if (one.place === "sysmon" && !sysmon) return; if (one.policy && !POLICY[one.policy] && !audit) return; const of = `${one.id ?? one.place}-${i}`; const lost = one.before && one.place === "security";
    if (!lost) out.push({ ...one, of }); if (away && !PLACES[one.place].text) out.push({ ...one, of, place: "away", from: one.place });
  }); return out;
};
// The records that nobody asked for, so that they were never made.
export const unasked = (id, { audit = false } = {}) => (audit ? [] : EVENTS[id].says.filter((one) => one.policy && !POLICY[one.policy]).map((one) => ({ id: one.id, policy: one.policy })));
export const speakers = (id, options = {}) => [...new Set(EVENTS[id].says.filter((one) => one.by !== "Sysmon" || options.sysmon).map((one) => one.by))].filter((by) => by !== "Event Log");
// The way there: who speaks, what it goes through, where it lands. `stop` is a way that ends at the audit policy.
export const ways = (id, options = {}) => {
  const out = new Map(), go = (from, to, stop = false) => { const key = `${from}>${to}`; out.set(key, { from, to, stop: stop && (out.get(key)?.stop ?? true) }); }; const lines = written(id, options);
  EVENTS[id].says.forEach((one, i) => {
    const landed = lines.filter((line) => line.of === `${one.id ?? one.place}-${i}`); if (one.by === "Sysmon" && !options.sysmon) return; if (PLACES[one.place].text) { go(one.by, one.place); return; }
    if (one.policy) { const asked = POLICY[one.policy] || options.audit; go(one.by, "policy", !asked); if (!asked) return; go("policy", "eventlog"); } else if (one.by !== "Event Log") go(one.by, "eventlog");
    for (const line of landed) go("eventlog", line.place);
  }); return [...out.values()];
};

/* ---------- when somebody clears a log ---------- */
const list = (all) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);
const called = (place) => (place === "away" ? "the other computer" : PLACES[place].name);
export const left = (id, options, wiped) => { const all = written(id, options), kept = all.filter((one) => !wiped.has(one.place)); return { all: new Set(all.map((one) => one.of)).size, kept: new Set(kept.map((one) => one.of)).size, places: Object.keys(PLACES).filter((place) => kept.some((one) => one.place === place)) }; };
export const tellLeft = (id, options, wiped) => {
  const used = new Set(written(id, options).map((one) => one.place)), gone = Object.keys(PLACES).filter((place) => wiped.has(place) && used.has(place)); if (!gone.length) return ""; const { all, kept, places } = left(id, options, wiped);
  const logs = gone.filter((place) => !PLACES[place].text && place !== "away"), others = logs.filter((place) => place !== "security"); const mark = [logs.includes("security") && "a 1102 in Security", others.length && `a 104 in System${others.length > 1 ? " for each of the others" : ""}`].filter(Boolean); const start = `Suppose an administrator empties ${list(gone.map(called))}.`;
  const what = !kept ? "Then nothing on this computer says what happened." : kept === all ? `It is all still in ${list(places.map(called))}.` : `${kept} of the ${all} things recorded ${kept === 1 ? "is" : "are"} still in ${list(places.map(called))}. The rest is lost.`; return `${start} ${what}${mark.length ? ` Clearing leaves a mark of its own: ${list(mark)}, with the name of whoever did it.` : ""}`;
};
