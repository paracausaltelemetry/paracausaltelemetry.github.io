# Ways to stay

reviewed: 2026-12-28

## persist-overview
title: Persistence: where to look for something that comes back
also: Persistence, Autostart Locations, ASEP, Persistence Mechanisms, autostart extensibility points
attack: T1547, T1053.005, T1543.003, T1546.003
links: ref-windows-autoruns-and-autorunsc, reg-run-keys, reg-services, reg-winlogon, art-startup-folder, art-scheduled-tasks, persist-wmi, persist-bits, evt-7045, evt-4698
source: Microsoft, Autoruns | https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns
source: MITRE ATT&CK, Boot or Logon Autostart Execution | https://attack.mitre.org/techniques/T1547/

Persistence is anything that starts a program again after a restart, a sign-out or a clean-up. Windows has dozens of places that can do it.

There is no single place to check, so work down a list. If you remove the malware and miss the thing that starts it, you will be back tomorrow.

### Inside
title: Part of an autorunsc report. Each block is one kind of place.
{1:HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Run}
   SecurityHealth
     %windir%\system32\SecurityHealthSystray.exe
     {2:(Verified) Microsoft Windows}
{3:Task Scheduler}
   \Updater\Check
     {4:C:\Users\Public\upd.exe}
     {5:(Not verified)}
{6:WMI Database Entries}
   SCM Event Log Consumer

1. The registry
The best-known place. It runs when somebody signs in.

2. Who signed it
"Verified" means that the signature is good. It does not mean that the program is wanted.

3. Scheduled tasks
These can run at a time, at start-up, or when something happens.

4. What it starts
Everybody can write to C:\Users\Public. Installed software does not live there.

5. No signature
This is a reason to look, and not proof. Plenty of small honest tools are not signed.

6. WMI
This has no file of its own and no line in the registry. This one entry is part of Windows.

### Which
The places to check, and what makes each one start
Run keys and Startup folders | Somebody signs in.
Services and drivers | Windows starts.
Scheduled tasks | A time, a start-up or an event.
WMI subscriptions | Something happens that WMI can see.
BITS jobs | A download ends or fails.
Winlogon, LSA and AppInit | Deep in Windows, and seldom touched.
Office add-ins and browser extensions | That program opens.
Accounts, keys and apps | Never on the computer at all. Look in the directory and the cloud too.

### Check
- Take a full report first, before you hide anything or delete anything.
- Sort by when each thing was added. The one that arrived on the day of the break-in is the one you want.
- After the clean-up, restart and take a second report. Anything that returned has a helper that you missed.

### Commands
```powershell A full report to keep, with signatures and hashes
autorunsc.exe -accepteula -nobanner -a * -s -h -c > autoruns.csv
```
```powershell Services and tasks added in the last two weeks
Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 7045; StartTime = (Get-Date).AddDays(-14) } -ErrorAction SilentlyContinue
Get-ScheduledTask | Where-Object { $_.Date -and [datetime]$_.Date -gt (Get-Date).AddDays(-14) } |
  Select-Object TaskPath, TaskName, Author, Date
```

### Mistakes
- Stopping at the first find. People who want to stay leave more than one way back.
- Hiding everything that Microsoft signed. A signed program such as rundll32.exe can be told to load something that is not.
- Forgetting other people's profiles. Half of these places are kept for each person.

## persist-wmi
title: WMI subscriptions: three objects that wait for something to happen
also: WMI Persistence, Permanent Event Subscription, Filter Consumer Binding, __EventFilter, CommandLineEventConsumer
attack: T1546.003
links: evt-wmi-5861, sysmon-19, attack-wmi-event-subscription-persistence, ref-windows-wmi-and-wmic, persist-overview
source: Microsoft, receiving events at all times | https://learn.microsoft.com/en-us/windows/win32/wmisdk/receiving-events-at-all-times
source: Microsoft, CommandLineEventConsumer | https://learn.microsoft.com/en-us/windows/win32/wmisdk/commandlineeventconsumer
source: MITRE ATT&CK, WMI Event Subscription | https://attack.mitre.org/techniques/T1546/003/

WMI can watch for something and act when it happens. It takes three objects: what to wait for, what to do, and a link that joins the two.

All three live in WMI's own database, so there is no Run key, task or service to find. The action runs as SYSTEM, and keeps running until somebody removes it.

### Inside
title: The three objects, as PowerShell shows them (shortened).
columns: yes
{1:__EventFilter}
  Name  : {2:Updater}
  Query : {3:SELECT * FROM __InstanceModificationEvent WITHIN 60 WHERE ... SystemUpTime >= 240}
{4:CommandLineEventConsumer}
  Name  : Updater
  CommandLineTemplate : {5:C:\ProgramData\upd\run.cmd}
{6:__FilterToConsumerBinding}
  Filter   : __EventFilter.Name="Updater"
  Consumer : CommandLineEventConsumer.Name="Updater"

1. What to wait for
On its own, this does nothing.

2. The name
Chosen by whoever made it. The link below refers to it.

3. The question
WMI asks this every 60 seconds. It becomes true four minutes after Windows starts, when the start-up checks are over.

4. What to do
There are five standard kinds. This one runs a command, and ActiveScriptEventConsumer runs a script. Those are the two to worry about.

5. The command
This is the part to collect and read.

6. The link
Without it, the other two never meet. Remove this one first and the whole thing stops.

### Check
- Read every consumer that runs a command or a script, and find out who made it.
- Use the time in WMI-Activity event 5861 to see what else happened just then.
- Look in other namespaces as well as root\subscription. That is only the usual place.

### Commands
```powershell All three kinds of object
'__EventFilter', '__EventConsumer', '__FilterToConsumerBinding' | ForEach-Object {
  Get-CimInstance -Namespace root\subscription -ClassName $_ }
```
```powershell Links that were made, from the log
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-WMI-Activity/Operational'; Id = 5861 } |
  Select-Object TimeCreated, Message
```

### Normal
Windows has one of its own: a filter called SCM Event Log Filter, joined to SCM Event Log Consumer, which writes to a log. Management tools such as Configuration Manager, and some laptop makers' software, add more. They are the same on every computer of that kind, so the one that appears on a single computer stands out.

### Find
The objects | root\subscription | Windows | store | A WMI namespace, not a folder.
The database behind it | C:\Windows\System32\wbem\Repository\OBJECTS.DATA | Windows | path | Collect it with the files beside it.

## persist-bits
title: BITS jobs: downloads that Windows does for somebody else
also: Background Intelligent Transfer Service, bitsadmin, BITS Persistence, Start-BitsTransfer, SetNotifyCmdLine
was: tech-t1197
attack: T1197
links: evt-bits-59, evt-4688, attack-living-off-the-land-binaries, persist-overview
source: Microsoft, about BITS | https://learn.microsoft.com/en-us/windows/win32/bits/about-bits
source: Microsoft, bitsadmin /setnotifycmdline | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/bitsadmin-setnotifycmdline
source: Microsoft, the life of a BITS job | https://learn.microsoft.com/en-us/windows/win32/bits/life-cycle-of-a-bits-job
source: MITRE ATT&CK, BITS Jobs | https://attack.mitre.org/techniques/T1197/

BITS copies files in the background, using whatever part of your connection is free. Windows Update uses it, and so can any program or person.

A job carries on after the program that made it has closed, and picks up again after a restart. It can also run a command when it ends, and that makes it a hiding place as well as a downloader.

### Inside
title: One job, from bitsadmin /list /allusers /verbose (shortened).
{1:GUID: 6A1F0B3E-0000-4000-8000-52C7D9E10F42} DISPLAY: {2:'Font Update'}
TYPE: DOWNLOAD STATE: {3:ERROR} OWNER: {4:LAB\sam}
CREATION TIME: 28/11/2026 02:14:07  MODIFICATION TIME: 28/12/2026 02:14:31
RETRY DELAY: {5:600}
{6:NOTIFICATION COMMAND LINE: 'C:\ProgramData\fonts\f.cmd'}
JOB FILES:
	0 / UNKNOWN WORKING {7:http://203.0.113.40/none.dat} -> C:\ProgramData\fonts\none.dat

1. The job's number
Events 59 and 60 carry one like it, so you can follow a job through the log.

2. The name
Free text. Real updaters use dull names, and so do people who are copying them.

3. How it is going
This job is failing. That may be the plan, because an error can start the command too.

4. Whose job it is
A person's name, and not SYSTEM, which Windows Update would use.

5. When it tries again
In seconds, so every ten minutes.

6. What runs when it ends
Few honest jobs have this line filled in. It is the first thing to read.

7. Where it downloads from
A bare address in place of a company's name is unusual here.

### Check
- List the jobs of every user, and not only your own. That needs an administrator.
- Read the command line of any job that has one, then the address and the folder.
- Note how old it is. BITS gives up on a job after 90 days by default, so an older one had help.

### Commands
```powershell Every job on the computer, as an administrator
Get-BitsTransfer -AllUsers |
  Select-Object DisplayName, OwnerAccount, JobState, CreationTime, NotifyCmdLine
```
```powershell Downloads in the last week, from the log
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-Bits-Client/Operational'; Id = 59; StartTime = (Get-Date).AddDays(-7) } |
  Select-Object TimeCreated, Message
```
```kql bitsadmin or PowerShell making a job, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d)
| where FileName =~ "bitsadmin.exe" or ProcessCommandLine has "Start-BitsTransfer"
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, ProcessCommandLine
```

### Normal
Windows Update, Microsoft Store apps, browsers' updaters and Defender all make jobs, mostly as SYSTEM or a service account. Their addresses belong to the maker, and they finish within the day. The log is small (about 1 MB), so busy computers may only remember a few days.

### Find
The log | Microsoft-Windows-Bits-Client/Operational | Windows | store | On by default.
The job database | C:\ProgramData\Microsoft\Network\Downloader\ | Windows | path | Holds jobs that are waiting.
