// Inside Windows (/windows/): where things are kept, who may open them, and what the
// registry really is. The lists are the ones that icacls and Get-Acl give on Windows 11,
// without the lines for app packages and the ones that only count for things inside. No
// page and no network, so the tests share it.

export const PEOPLE = {
  "r.lopez": { name: "r.lopez", in: ["r.lopez", "Users", "Authenticated Users", "INTERACTIVE", "Everyone"], is: "Works here, and is signed in at this computer. In the group Users, like everybody." },
  "m.chen": { name: "m.chen", in: ["m.chen", "Users", "Authenticated Users", "INTERACTIVE", "Everyone"], is: "A colleague who uses this computer too. In the group Users, and nothing more." },
  "adm.wong": { name: "adm.wong", in: ["adm.wong", "Users", "Authenticated Users", "INTERACTIVE", "Everyone"], aside: ["Administrators"], is: "An administrator, doing ordinary things. The group Administrators is set aside: it cannot open anything for adm.wong until somebody says Yes to the question." },
  elevated: { name: "adm.wong", label: "adm.wong, as administrator", in: ["adm.wong", "Administrators", "Users", "Authenticated Users", "INTERACTIVE", "Everyone"], is: "The same person, in a program started with Run as administrator. Now the group Administrators counts." },
  SYSTEM: { name: "SYSTEM", in: ["SYSTEM", "Administrators", "Authenticated Users", "Everyone"], is: "Windows itself, and most of the services. It is in the group Administrators as well." }
};
const f = (path, list, what, more = {}) => ({ path, list, what, folder: false, ...more }), d = (path, list, what, more) => f(path, list, what, { folder: true, ...more }), k = (path, list, what, more) => f(path, list, what, { folder: true, key: true, ...more });
const TI = "TrustedInstaller";
// The lists that come up again and again.
const WINDOWS = [`${TI}:F`, "SYSTEM:M", "Administrators:M", "Users:RX"], PROGRAM = [`${TI}:F`, "Administrators:RX", "SYSTEM:RX", "Users:RX"], MINE = ["SYSTEM:F", "Administrators:F", "r.lopez:F"], CLOSED = ["SYSTEM:F", "Administrators:F"], READ = ["SYSTEM:F", "Administrators:F", "Users:RX"], KEY = ["SYSTEM:F", "Administrators:F", "Users:R"], LOG = ["EventLog:F", "SYSTEM:F", "Administrators:F"], SECRET = ["SYSTEM:F", "Administrators:Rc,WDAC"];
const HOME = "C:\\Users\\r.lopez", S32 = "C:\\Windows\\System32", CONFIG = `${S32}\\config`, LOGS = `${S32}\\winevt\\Logs`;
const held = { held: true };
export const FILES = [
  d("C:\\", ["Administrators:F", "SYSTEM:F", "Users:RX", "Authenticated Users:AD"], "The disk that Windows is on. Every disk has a letter of its own. Anybody may make a folder here, but only an administrator may leave a file."),
  d("C:\\Documents and Settings", ["Everyone:DENY RD", "Everyone:RX", "SYSTEM:F", "Administrators:F"], "Where people's folders were until Windows Vista. It is only a signpost to C:\\Users now, for old programs.", { to: "C:\\Users", short: "Documents and Settings" }),
  d("C:\\$Recycle.Bin", ["Administrators:F", "SYSTEM:F", "Users:RX,AD,WA"], "What people have deleted. Each person has a folder in here, named after the number of their account.", { short: "$Recycle.Bin" }),
  d("C:\\System Volume Information", ["SYSTEM:F"], "Restore points, and the older copies of files that Windows keeps. Ransomware likes to delete those first.", { short: "System Volume Information", observer: "attack-inhibit-system-recovery" }),
  d("C:\\Program Files", WINDOWS, "Programs that were installed for everybody. An ordinary account cannot change them, so a virus that runs as one cannot either."),
  d("C:\\Program Files (x86)", WINDOWS, "The same, for 32-bit programs."),
  d("C:\\ProgramData", ["SYSTEM:F", "Administrators:F", "Users:RX", "Users:WD,AD,WEA,WA"], "What programs keep for the whole computer. It is hidden, and anybody may add a file, so it is a favourite place to leave things."),
  d("C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\StartUp", ["SYSTEM:F", "Administrators:F", "Users:RX", "Everyone:RX"], "Whatever is in here starts when anybody signs in.", { short: "Microsoft\\…\\StartUp", observer: "art-startup-folder" }),
  d("C:\\Users", ["SYSTEM:F", "Administrators:F", "Users:RX", "Everyone:RX"], "One folder for each person who has signed in."),
  d("C:\\Users\\Public", ["Administrators:F", "SYSTEM:F", "INTERACTIVE:RX,WD,AD", "SERVICE:RX,WD,AD", "BATCH:RX,WD,AD"], "For things that everybody at this computer may share. Intruders use it too.", { short: "Public" }),
  d(HOME, MINE, "r.lopez's own things. No colleague is on the list.", { short: "r.lopez" }),
  d(`${HOME}\\Downloads`, MINE, "What came from the internet. Windows adds a hidden note to each file here that says so.", { short: "r.lopez\\Downloads" }),
  d(`${HOME}\\AppData\\Local\\Temp`, MINE, "Where programs put things for a while. Something that runs from here is worth a look.", { short: "r.lopez\\AppData\\Local\\Temp" }),
  d(`${HOME}\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup`, MINE, "Whatever is in here starts when r.lopez signs in. No administrator is needed to add to it.", { short: "r.lopez\\AppData\\…\\Startup", observer: "attack-startup-folder-persistence" }),
  f(`${HOME}\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt`, MINE, "What r.lopez typed into PowerShell. r.lopez can edit it, so it proves little.", { short: "r.lopez\\AppData\\…\\ConsoleHost_history.txt", observer: "artefact-shell-history" }),
  f(`${HOME}\\NTUSER.DAT`, MINE, "r.lopez's part of the registry. In the registry it is called HKCU.", { short: "r.lopez\\NTUSER.DAT", observer: "art-userassist", ...held }),
  d("C:\\Windows", WINDOWS, "Windows itself."),
  f("C:\\Windows\\explorer.exe", PROGRAM, "The desktop, the taskbar and the windows that show folders.", { short: "explorer.exe" }),
  f("C:\\Windows\\regedit.exe", PROGRAM, "Registry Editor.", { short: "regedit.exe" }),
  f("C:\\Windows\\INF\\setupapi.dev.log", READ, "A line for each new device that was set up, with the time. It says when a USB stick was first plugged in.", { short: "INF\\setupapi.dev.log", observer: "attack-usb-drop-and-baiting" }),
  d("C:\\Windows\\Prefetch", CLOSED, "Notes that help programs start faster. Each has the name of a program and the last eight times that it ran, so they show what was used, and when.", { short: "Prefetch", observer: "art-prefetch" }),
  d("C:\\Windows\\SysWOW64", WINDOWS, "Windows' own files for 32-bit programs. The names are the wrong way round: the 64-bit ones are in System32.", { short: "SysWOW64" }),
  d("C:\\Windows\\Temp", ["SYSTEM:F", "Administrators:F", "Users:S,WD,AD,X"], "Where services put things for a while. Anybody may add a file, but not look at what is there.", { short: "Temp" }),
  d(S32, WINDOWS, "Where most of Windows is. A program with the name of a Windows one that runs from anywhere else is an impostor."),
  f(`${S32}\\cmd.exe`, PROGRAM, "Command Prompt, the older of the two shells.", { short: "cmd.exe", observer: "ref-windows-cmd-exe-and-batch-execution" }),
  f(`${S32}\\lsass.exe`, PROGRAM, "The program that checks passwords. Everybody may read the file. What matters is the memory of the running one.", { short: "lsass.exe", observer: "artefact-lsass-memory" }),
  f(`${S32}\\svchost.exe`, PROGRAM, "The program that loads the services which are not programs themselves.", { short: "svchost.exe" }),
  f(`${S32}\\WindowsPowerShell\\v1.0\\powershell.exe`, PROGRAM, "PowerShell. The folder has said v1.0 since the first version. What is in it is version 5.1.", { short: "WindowsPowerShell\\v1.0\\powershell.exe", observer: "ref-windows-powershell-for-defenders" }),
  d(CONFIG, CLOSED, "The registry, as files on the disk.", { short: "config" }),
  f(`${CONFIG}\\SAM`, CLOSED, "This computer's own accounts, with their passwords scrambled. The company's accounts are not here.", { short: "config\\SAM", observer: "artefact-sam-hive", ...held }),
  f(`${CONFIG}\\SECURITY`, CLOSED, "What Windows has to remember in secret: the passwords of services, and of the last few people who signed in.", { short: "config\\SECURITY", observer: "artefact-security-hive-and-lsa-secrets", ...held }),
  f(`${CONFIG}\\SOFTWARE`, CLOSED, "Settings for programs, and for much of Windows.", { short: "config\\SOFTWARE", ...held }),
  f(`${CONFIG}\\SYSTEM`, CLOSED, "Services, drivers and devices. It also has the key that unlocks SAM, which is why the two are stolen together.", { short: "config\\SYSTEM", observer: "artefact-system-hive-and-boot-key-material", ...held }),
  d(`${S32}\\drivers`, WINDOWS, "Drivers: programs that run inside the kernel. Whoever can put one here and have it loaded can do anything.", { short: "drivers" }),
  f(`${S32}\\drivers\\etc\\hosts`, READ, "Names and addresses that are looked at before DNS is asked. A line here can send a name to the wrong place.", { short: "drivers\\etc\\hosts" }),
  d(`${S32}\\Tasks`, ["Administrators:F", "SYSTEM:F", "Authenticated Users:W,Rc", "NETWORK SERVICE:W,Rc", "LOCAL SERVICE:W,Rc"], "One file for each scheduled task: what it runs, when, and who made it.", { short: "Tasks", observer: "art-scheduled-tasks" }),
  d(LOGS, [...LOG, "Authenticated Users:R"], "The event logs. The service EventLog keeps them open and does all the writing.", { short: "winevt\\Logs", observer: "ref-windows-windows-event-logs-and-audit-policy" }),
  f(`${LOGS}\\Security.evtx`, LOG, "Sign-ins, accounts, and whatever else the audit policy asks for.", { short: "winevt\\Logs\\Security.evtx", observer: "ref-windows-windows-event-logs-and-audit-policy" }),
  f(`${LOGS}\\System.evtx`, LOG, "What Windows and its services have to say. r.lopez may not open the file, and can still read the log in Event Viewer: the service has a list of its own.", { short: "winevt\\Logs\\System.evtx" }),
  k("HKLM\\SOFTWARE", KEY, "Settings for programs, and for much of Windows. HKLM is short for HKEY_LOCAL_MACHINE: it is about the computer, whoever is using it.", { short: "SOFTWARE", file: `${CONFIG}\\SOFTWARE` }),
  k("HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run", KEY, "Each line here is a program that starts when anybody signs in.", { short: "SOFTWARE\\…\\Run", file: `${CONFIG}\\SOFTWARE`, observer: "reg-run-keys" }),
  k("HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon", [`${TI}:F`, ...KEY], "What winlogon.exe starts at sign-in. It should say userinit.exe and explorer.exe, and nothing else.", { short: "SOFTWARE\\…\\Winlogon", file: `${CONFIG}\\SOFTWARE`, observer: "reg-winlogon" }),
  k("HKLM\\SYSTEM\\CurrentControlSet\\Services", KEY, "One key for each service and driver: which file, which account, and when to start it.", { short: "SYSTEM\\…\\Services", file: `${CONFIG}\\SYSTEM`, observer: "reg-services" }),
  k("HKLM\\SAM\\SAM", SECRET, "The accounts again, as the registry shows them. In Registry Editor it looks empty, even to an administrator.", { short: "SAM\\SAM", file: `${CONFIG}\\SAM`, observer: "attack-sam-and-lsa-secrets-dumping" }),
  k("HKLM\\SECURITY", SECRET, "The secrets again. Only SYSTEM may look.", { short: "SECURITY", file: `${CONFIG}\\SECURITY`, observer: "attack-sam-and-lsa-secrets-dumping" }),
  k("HKLM\\HARDWARE", ["SYSTEM:F", "Administrators:F", "Everyone:R"], "What Windows found when it started: the processor and the devices. It is made again each time, and there is no file for it.", { memory: true }),
  k("HKCU", ["RESTRICTED:R", "SYSTEM:F", "Administrators:F", "you:F"], "The settings of whoever is asking. It is short for HKEY_CURRENT_USER, and it is a signpost: everybody who looks here sees their own.", { own: true }),
  k("HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", ["you:F", "SYSTEM:F", "Administrators:F", "RESTRICTED:R"], "Each line here is a program that starts when you sign in. You need no administrator to add one, and nor does a program that you run.", { short: "Software\\…\\Run", own: true, observer: "attack-registry-run-key-persistence" })
];
export const BOXES = [["C:\\", "C:\\Documents and Settings", "C:\\$Recycle.Bin", "C:\\System Volume Information"], ["C:\\Program Files"], ["C:\\Program Files (x86)"], ["C:\\ProgramData"], ["C:\\Users"], ["C:\\Windows"], [S32], ["HKLM"], ["HKLM\\HARDWARE"], ["HKCU"]].map(([top, ...also]) => ({ top, also }));
const boxFor = (path) => BOXES.find((box) => box.also.includes(path)) ?? BOXES.filter((box) => path === box.top || path.startsWith(`${box.top}\\`)).sort((a, b) => b.top.length - a.top.length)[0];
export const inBox = (top) => FILES.filter((file) => boxFor(file.path).top === top);
export const fileAt = (path) => FILES.find((file) => file.path.toLowerCase() === path.toLowerCase()) ?? null;

/* ---------- who may do what ---------- */
const SAYS = { F: "everything", M: "read and change it", RX: "read and run it", R: "read it", AD: "add folders", "WD,AD,WEA,WA": "add files and folders", "RX,WD,AD": "read it, add files and folders", "RX,AD,WA": "read it, add folders", "S,WD,AD,X": "add files and folders", "W,Rc": "add to it", "Rc,WDAC": "see and change this list", "DENY RD": "may not list it" };
export const parts = (line) => { const [who, can] = line.split(":"); return { who, can: can.replace("DENY ", ""), deny: can.startsWith("DENY "), says: SAYS[can] }; };
const bits = (can, file) => { const all = can.split(","); const has = (...some) => all.some((one) => some.includes(one)); return { read: has("F", "M", "RX", "R", "RD"), write: has("F", "M", "W", "WD"), folders: file.folder && has("F", "M", "W", "AD"), list: has("F", "WDAC") }; };
// Which lines are about this person. A line for a group that is set aside may refuse, but not allow.
export const counts = (path, id) => { const file = fileAt(path), one = PEOPLE[id]; return file.list.map(parts).map((line) => { const mine = line.who === "you" ? id !== "SYSTEM" : one.in.includes(line.who); return { ...line, on: mine || (line.deny && Boolean(one.aside?.includes(line.who))), aside: !line.deny && Boolean(one.aside?.includes(line.who)) }; }); };
// From the top down, and the first line to settle a right is the one that counts. What nobody has allowed is refused.
export const rights = (path, id) => { const file = fileAt(path), may = { read: null, write: null, folders: null, list: null }; for (const line of counts(path, id).filter((one) => one.on)) { const said = bits(line.can, file); for (const key of Object.keys(may)) if (said[key] && may[key] === null) may[key] = !line.deny; } return Object.fromEntries(Object.entries(may).map(([key, value]) => [key, Boolean(value)])); };
const and = (all) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);
export const why = (path, id) => {
  const file = fileAt(path), lines = counts(path, id), on = lines.filter((one) => one.on), may = rights(path, id), who = PEOPLE[id].name;
  if (file.own) return id === "SYSTEM" ? "SYSTEM has settings of its own, kept in System32\\config with the rest, and may do anything with them." : `${who} is asking, so this is ${who}'s own, and ${who} may do anything with it.`;
  if (on.some((one) => one.deny)) return `The first line says no to Everyone, and it comes before the others. So nobody may look inside, not even ${id === "SYSTEM" ? "Windows itself" : "an administrator"}. It is no secret. A program that looks through every folder would find the same ones again and again, and never finish.`;
  const set = lines.find((one) => one.aside), more = rights(path, "elevated"); const hint = set && ((more.read && !may.read) || (more.write && !may.write)) ? ` The line for ${set.who} does not help while that group is set aside. Started with Run as administrator, it would.` : "";
  if (!on.length && set) return `The only line about ${who} is the one for ${set.who}, and it does not count while that group is set aside.${hint ? " Started with Run as administrator, it would." : ""}`;
  if (!on.length) return `No line names ${who}, or a group that ${who} is in. What nobody has allowed is refused.`;
  const can = [may.read && "read it", may.write ? (file.folder && !file.key ? "add to it" : "change it") : file.folder && may.folders && "add folders to it", !may.read && !may.write && may.list && "change this list"].filter(Boolean); const names = [...new Set(on.map((one) => one.who))];
  const first = `${names.length > 1 ? "The lines for" : "The line for"} ${and(names)} ${names.length > 1 ? "count" : "counts"}, so ${who} may ${and(can)}`; const boss = id === "elevated" || id === "SYSTEM";
  if (!may.read && may.list) return `${first}, and nothing more. That is enough to let themselves in, but it has to be done on purpose.`;
  if (boss && !may.write && file.list.some((line) => line.startsWith(TI))) return `${first}, but not change it. Only TrustedInstaller may, which is what updates run as. ${id === "elevated" ? "An administrator can take the file over and change the list, so this stops accidents and not people." : "It keeps Windows safe from its own services."}`;
  return `${first}${!may.read ? ", but not look at what is there" : !may.write ? ", but not change it" : ""}.${hint}`;
};

/* ---------- what the registry really is ---------- */
// Most of it is a handful of files, which Windows reads at the start and keeps open. HKCU is
// only a signpost to the part that belongs to whoever is asking.
const NUMBER = { "r.lopez": "S-1-5-21-…-1104", "adm.wong": "S-1-5-21-…-1108" };
export const HIVES = [["HKLM\\SYSTEM", `${CONFIG}\\SYSTEM`], ["HKLM\\SOFTWARE", `${CONFIG}\\SOFTWARE`], ["HKLM\\SAM", `${CONFIG}\\SAM`], ["HKLM\\SECURITY", `${CONFIG}\\SECURITY`], ["HKLM\\HARDWARE", null], ["r.lopez", `${HOME}\\NTUSER.DAT`], ["adm.wong", "C:\\Users\\adm.wong\\NTUSER.DAT"]].map(([id, file]) => ({ id, file, person: NUMBER[id] ? id : null, key: NUMBER[id] ? `HKU\\${NUMBER[id]}` : id }));
export const LAB = { on: true, signed: ["r.lopez"], asks: "r.lopez" };
export const LAB_STEPS = { join: "Sign adm.wong in too", ask: "Ask as somebody else", leave: "Sign r.lopez out", power: "Switch it off", again: "Start again" };
export const labCan = (lab, step) => ({ join: lab.on && !lab.signed.includes("adm.wong"), ask: lab.on && lab.signed.length > 1, leave: lab.on && lab.signed.includes("r.lopez"), power: lab.on, again: true })[step];
export const lab = (now, step) => {
  if (step === "again") return { ...LAB, signed: [...LAB.signed] }; if (!labCan(now, step)) return now; const next = { ...now, signed: [...now.signed] };
  if (step === "join") { next.signed.push("adm.wong"); next.asks ??= "adm.wong"; } if (step === "ask") next.asks = now.signed.find((one) => one !== now.asks); if (step === "leave") { next.signed = next.signed.filter((one) => one !== "r.lopez"); if (next.asks === "r.lopez") next.asks = next.signed[0] ?? null; } if (step === "power") { next.on = false; next.signed = []; next.asks = null; } return next;
};
// Which parts of the registry are there now, and which files are being held open.
export const loaded = (now) => HIVES.filter((one) => now.on && (!one.person || now.signed.includes(one.person)));
export const tellLab = (now, step) => {
  if (!now.on) return "Switched off, there is no registry: only the files. Somebody with the disk in their hands can open them all, unless the disk is encrypted. HARDWARE is gone, and will be made again at the next start.";
  if (step === "join" && now.asks === "adm.wong") return "adm.wong's file is opened, and joined on under HKU with the number of the account. HKCU leads there, as nobody else is signed in."; if (step === "join") return "adm.wong's file is opened as well, and joined on under HKU with the number of the account. HKCU still leads to r.lopez, because r.lopez is still the one asking."; if (step === "ask") return `Nothing has moved except the signpost. HKCU leads to ${now.asks} now, because a program that runs as ${now.asks} is asking. So a change to HKCU made as an administrator can end up in the wrong person's settings.`;
  if (step === "leave") return now.signed.length ? "r.lopez's part is written back to the file and closed. Now the file can be copied like any other, and an investigator can join it on again under another name with reg load." : "Nobody is signed in, so HKCU leads nowhere. The files under System32 stay open: Windows needs them all the time.";
  return "Registry Editor shows one big tree. In truth it is a handful of files, joined together as Windows starts, and kept open from then on. That is why nobody can simply copy them. One part, HARDWARE, has no file at all.";
};
