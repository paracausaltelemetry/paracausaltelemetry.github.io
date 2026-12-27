# Services, scheduled tasks and other things that start by themselves

reviewed: 2026-12-27

## evt-7045
title: 7045: A new service was installed
ids: 7045
also: A service was installed in the system, new service, service creation, psexec, service persistence, service execution, lateral movement service, service installed
category: execution, persistence
attack: T1543.003, T1569.002
links: evt-4697, evt-7040, evt-4624, attack-windows-service-execution, attack-smb-and-admin-share-lateral-movement, reg-services
source: MITRE ATT&CK, Service Execution | https://attack.mitre.org/techniques/T1569/002/
source: MITRE ATT&CK, Windows Service | https://attack.mitre.org/techniques/T1543/003/
source: Sigma, a service that runs a script | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/system/service_control_manager/win_system_susp_service_installation_script.yml

A service was added to this computer. Services start without anybody signing in, and often run with the highest rights there are.

Tools such as PsExec work by copying a file across, making a service to run it and taking the service away again. This record stays behind, on every computer, without any setting.

### Record
log: System log, event 7045 | on the computer that got the service
ServiceName = Contoso Backup Agent ~ kXpQzTtv | Its name. ! Eight random letters. No product is called that.
ImagePath = "C:\Program Files\Contoso Backup\agent.exe" ~ %SystemRoot%\kXpQzTtv.exe | What it runs. ! A program straight in the Windows folder, with the same random name.
ServiceType = user mode service | A program, or a driver (kernel mode driver).
StartType = auto start ~ demand start | When it starts. ! Only when it is told to, which suits something that is needed once.
AccountName = LocalSystem | Whose rights it has. LocalSystem can do anything here.

### Logged
System | Service Control Manager
On by default. It does not say who made the service. Event 4697 does.

### Check
- Read ImagePath. Look for cmd, powershell, a network path, or a program outside Program Files and System32.
- Find who did it: a 4624 of type 3 on this computer, in the same second or two, gives the account and the address.
- Look for the same service name on other computers. Whoever made it here has often been round the rest.

### Normal
New software, drivers and updates. Management tools make a service for each job, with a name you can learn. PSEXESVC is PsExec, so ask who used it.

### Queries
```powershell Services that were added, last 30 days
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'; Id=7045; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Name=$p[ServiceName]; Runs=$p[ImagePath]; Starts=$p[StartType]; As=$p[AccountName] }
  }
```
```kql Microsoft Sentinel, if you collect the System log
Event
| where EventLog == "System" and Source == "Service Control Manager" and EventID == 7045
| parse EventData with * 'ServiceName">' Service '<' * 'ImagePath">' Runs '<' *
| where Runs has_any ("cmd", "powershell", "\\Temp\\", "\\Users\\", "ADMIN$")
| project TimeGenerated, Computer, Service, Runs
```

## evt-4697
title: 4697: A service was installed in the system
ids: 4697
also: service installed, audit service install, service persistence, Security System Extension, service installed security
category: execution, persistence
attack: T1543.003, T1569.002
ms: 4697
links: evt-7045, evt-4624, evt-7040, attack-windows-service-execution, reg-services

A service was added, as in 7045, but this record is in the Security log and says who did it.

The account is what you need to follow somebody across a network. An intruder who empties the System log may also forget that this copy exists.

### Record
log: Security log, event 4697 | on the computer that got the service
SubjectUserName = WS-0412$ ~ adm.wong | Who made it. ! A person. Take SubjectLogonId to 4624 for the address.
ServiceName = Contoso Backup Agent ~ kXpQzTtv | Its name. ! Random letters.
ServiceFileName = "C:\Program Files\Contoso Backup\agent.exe" ~ %SystemRoot%\kXpQzTtv.exe | What it runs. ! The same random name, in the Windows folder.
ServiceType = 0x10 | 0x10 is a program by itself, 0x20 a shared one, and 0x1 a driver.
ServiceStartType = 2 ~ 3 | 2 starts with Windows, 3 when it is asked for, and 4 is switched off. ! Only when asked.
SubjectLogonId = 0x3e7 ~ 0x4a3c70 | The session's number. ! A session that came over the network.

### Logged
Security | Security System Extension

### Check
- Search for SubjectLogonId in 4624. Type 3 means that they reached in from another computer.
- Treat ServiceType 0x1, 0x2 and 0x8 with more care. Those are drivers, and run at the heart of Windows.
- If the service is gone already, keep the file. It is often still in the Windows folder.

### Normal
The same as 7045. Your software deployment account will be behind most of them.

### Queries
```powershell Services made by a person, last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4697; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; Name=$p[ServiceName]; Runs=$p[ServiceFileName] }
  } | Where-Object By -notlike '*$'
```
```kql Microsoft Sentinel, the same service on several computers
SecurityEvent
| where EventID == 4697
| summarize Computers = dcount(Computer), First = min(TimeGenerated) by ServiceName, ServiceFileName, SubjectAccount
| where Computers >= 3
```

## evt-7040
title: 7036 / 7040: A service stopped, started or changed how it starts
ids: 7036, 7040, 7035
also: The start type of the service was changed, entered the stopped state, entered the running state, service disabled, service stopped
category: defense-evasion, impact
attack: T1489, T1685
links: evt-7045, evt-7031, def-5001, attack-ransomware, attack-log-clearing-and-defence-impairment
source: MITRE ATT&CK, Service Stop | https://attack.mitre.org/techniques/T1489/

A service went into another state (7036), or somebody changed whether it starts with Windows (7040).

Before ransomware scrambles files it stops the programs that hold them open, and the ones that could bring them back: databases, backups, antivirus. Dozens of these in one minute is a last warning.

### Record
log: System log, event 7040 | on the computer with the service
param1 = Background Intelligent Transfer Service ~ Volume Shadow Copy | The service, by its display name. ! It makes the copies that you would recover from.
param2 = auto start ~ demand start | How it used to start. ! When something asked for it.
param3 = demand start ~ disabled | How it starts now. ! Never.
param4 = BITS ~ VSS | Its short name. ! The same service. Tools use this one.
then: These are the field names in the log. Event Viewer turns them into a sentence.

### Logged
System | Service Control Manager
On by default. Newer Windows writes far fewer of 7036 than older ones did.

### Check
- Count them. One change is a person or an update, and twenty in a minute is a script.
- Look for the names of your backup, database and security services.
- If you see that, take the computer off the network first, and ask questions afterwards.

### Normal
Windows Update moves BITS and the Windows Modules Installer between manual and automatic all the time. Leave those two out.

### Queries
```powershell Services that were switched off, last 30 days
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'; Id=7040; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Service=$p[param1]; Was=$p[param2]; Now=$p[param3]; By=$_.UserId }
  } | Where-Object Now -eq 'disabled'
```

## evt-7031
title: 7031 / 7034 / 7023: A service failed
ids: 7031, 7034, 7023, 7024, 7000, 7009
also: terminated unexpectedly, terminated with the following error, failed to start, service crash, service control manager error
category: impact, defense-evasion
attack: T1489, T1685
links: evt-7040, evt-app-1000, evt-7045, def-5001
source: Sigma, an important service that failed | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/system/service_control_manager/win_system_service_terminated_error_important.yml

A service died without being asked to (7031, 7034), stopped with an error (7023, 7024) or never started (7000, 7009).

Most are ordinary faults. Two are not: a security service that dies just before trouble starts, and a service that fails to start because it was never a real service, only a command somebody wanted to run.

### Record
log: System log, event 7031 | on the computer with the service
param1 = Windows Search ~ Microsoft Defender Antivirus Service | The service. ! Your antivirus.
param2 = 1 ~ 3 | How many times it has died since the last restart. ! Every time that it came back.
param3 = 30000 | How long Windows will wait before it acts, in thousandths of a second.
param5 = Restart the service | What Windows will do.
then: These are the field names in the log. Event Viewer turns them into a sentence.

### Logged
System | Service Control Manager
On by default.

### Values
What each number means
7031 | It died, and Windows will do something about it.
7034 | It died, and nothing is set to happen.
7023, 7024 | It stopped and gave an error.
7000, 7009 | It would not start, or took too long to answer.

### Check
- Look for the names of your antivirus, firewall and logging services.
- For a 7009 or 7000, look at the ImagePath in 7045 for the same name. A plain command such as cmd.exe cannot answer Windows, so it is reported as a failure although it did run.
- See what was started in the minute before, in 4688.

### Normal
The same few names, over and over, on most computers: printer software, updaters, Windows Search.

### Queries
```powershell What fails here, most often first
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'; Id=7031,7034,7023,7000,7009} |
  ForEach-Object { [pscustomobject]@{ Id=$_.Id; Message=$_.Message.Split("`n")[0] } } |
  Group-Object Id, Message | Sort-Object Count -Descending | Select-Object Count, Name
```

## evt-4698
title: 4698: A scheduled task was created
ids: 4698
also: scheduled task, schtasks, Task Scheduler persistence, task created, cron windows, at job, task persistence, scheduled task created
category: execution, persistence
attack: T1053.005
ms: 4698
links: evt-4699, evt-task-106, evt-4688, attack-scheduled-task-persistence, art-scheduled-tasks
source: Microsoft, Tarrask and hidden tasks | https://www.microsoft.com/en-us/security/blog/2022/04/12/tarrask-malware-uses-scheduled-tasks-for-defense-evasion/

Somebody told Windows to run a program later, or again and again. The whole task is in the record: what it runs, when, and as whom.

A task survives a restart, needs nobody signed in and is made with a tool that every Windows has. That makes it one of the most common ways to stay.

### Record
log: Security log, event 4698 | on the computer with the task
SubjectUserName = adm.wong ~ j.smith | Who made it. ! An ordinary user.
TaskName = \Contoso\Nightly report ~ \OneDrive Update Service | Its name and folder. ! It sounds like OneDrive, but it is in the top folder, where OneDrive does not put it.
TaskContent = <Command>C:\Scripts\report.cmd</Command> ~ <Command>powershell.exe</Command> <Arguments>-WindowStyle Hidden -File C:\Users\Public\u.ps1</Arguments> | The task itself, in XML. Read Command, Arguments and UserId. ! A hidden window, and a script in a folder that anybody can write to.
ClientProcessId = 5120 | The program that made it, on newer versions of Windows.
RpcCallClientLocality = 0 | Whether the request came from another computer.

### Logged
Security | Other Object Access Events

### Check
- Read Command and Arguments. Ask why it needs a hidden window, a script in Temp or Public, or a command in code.
- Look at the trigger. Every minute, or at every sign-in, is worth a question.
- Find the same task name on other computers.

### Normal
Updaters for browsers, Office and Adobe make their own tasks, and make them again after each update. Learn those names. Real Windows tasks are under \Microsoft\Windows.

### Queries
```powershell Tasks that were made, and what they run (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4698; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    $task = ([xml]$p[TaskContent]).Task
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; Name=$p[TaskName]; Runs="$($task.Actions.Exec.Command) $($task.Actions.Exec.Arguments)" }
  }
```
```kql Microsoft Sentinel, tasks that run from odd places
SecurityEvent
| where EventID == 4698
| parse EventData with * 'SubjectUserName">' By '<' * 'TaskName">' Task '<' * 'TaskContent">' Content '</Data>' *
| where Content has_any ("\\Users\\Public", "\\Temp\\", "\\ProgramData\\", "powershell", "mshta", "rundll32")
| project TimeGenerated, Computer, By, Task, Content
```

## evt-4699
title: 4699 to 4702: A scheduled task was changed or deleted
ids: 4699, 4700, 4701, 4702
also: A scheduled task was deleted, A scheduled task was enabled, A scheduled task was disabled, A scheduled task was updated
category: persistence, defense-evasion
attack: T1053.005, T1070
ms: 4699, 4700, 4701, 4702
links: evt-4698, evt-task-106, attack-scheduled-task-persistence

A task was deleted (4699), switched on (4700), switched off (4701) or edited (4702).

A task that is made, run once and deleted within a minute was a way to run a command on somebody else's computer. An edit to an old task is quieter still, since the name is one that you trust.

### Record
log: Security log, event 4702 | on the computer with the task
SubjectUserName = WS-0412$ ~ j.smith | Who did it. ! A person, to a task that belongs to Windows.
TaskName = \Microsoft\Windows\UpdateOrchestrator\Schedule Scan ~ \Contoso\Nightly report | Which task. ! It runs every night as an administrator.
TaskContentNew = <Command>usoclient.exe</Command> ~ <Command>C:\Users\Public\r.exe</Command> | How it looks now. In 4699 to 4701 this field is called TaskContent. ! It runs something else.

### Logged
Security | Other Object Access Events

### Values
What each number means
4699 | Deleted.
4700 | Switched on.
4701 | Switched off.
4702 | Edited.

### Check
- Pair 4698 with 4699 for the same TaskName. A life of seconds is suspicious.
- For 4702, compare the new content with a copy from another computer.
- For 4701, see whether the task was a backup or a scan.

### Normal
Windows edits its own update tasks many times a day, which is most of 4702. Leave out \Microsoft\Windows\UpdateOrchestrator when the computer itself did it.

### Queries
```powershell Tasks that lived for less than five minutes (as administrator)
$made = @{}
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4698,4699; StartTime=(Get-Date).AddDays(-7)} -Oldest |
  ForEach-Object {
    $p = $_.Properties.Value
    if ($_.Id -eq 4698) { $made[$p[TaskName]] = $_.TimeCreated }
    elseif ($made[$p[TaskName]] -and ($_.TimeCreated - $made[$p[TaskName]]).TotalMinutes -lt 5) {
      [pscustomobject]@{ Task=$p[TaskName]; By=$p[SubjectUserName]; Made=$made[$p[TaskName]]; Gone=$_.TimeCreated }
    }
  }
```

## evt-task-106
title: Task Scheduler 106 / 140 / 141 / 200: What a task did
ids: 106, 140, 141, 142, 200, 201, 100, 102, 129
also: registered Task Scheduler task, updated Task Scheduler task, deleted Task Scheduler task, launched action, task history, TaskScheduler Operational
category: execution, persistence
attack: T1053.005
links: evt-4698, evt-4699, evt-4688, art-scheduled-tasks, attack-scheduled-task-persistence
source: Microsoft, the history of a task | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/dd363729(v=ws.10)
source: Microsoft, Tarrask and hidden tasks | https://www.microsoft.com/en-us/security/blog/2022/04/12/tarrask-malware-uses-scheduled-tasks-for-defense-evasion/

The history of every scheduled task: made (106), edited (140), deleted (141), and each time that it ran something (200) and finished (201).

4698 says that a task exists. Only this log says that it ran, and which program it started.

### Record
log: TaskScheduler log, event 200 | on the computer with the task
TaskName = \Contoso\Nightly report ~ \OneDrive Update Service | Which task. ! A name that is meant to be passed over.
ActionName = C:\Scripts\report.cmd ~ C:\Users\Public\u.exe | What it ran. ! OneDrive has nothing in the Public folder.
TaskInstanceId = {5f0c2f1e-7a0b-4b7e-9f0e-2d1f6c3a8b44} | This one run. 201 has the same number, with the result.
EnginePID = 2212 | The Task Scheduler process that ran it.

### Logged
Microsoft-Windows-TaskScheduler/Operational | Microsoft-Windows-TaskScheduler
Off by default on most versions. In Task Scheduler, choose "Enable All Tasks History", or use the command below.

### Values
What each number means
106 | Made, and by whom.
140 | Edited.
141 | Deleted.
142 | Switched off.
200, 201 | Ran a program, and finished, with its result.
129 | Ran a program, with its process number.

### Check
- For a strange task, list every 200 to see how often it has run, and since when.
- Take the process number from 129 to 4688 or Sysmon 1, to see what it did next.
- Turn this on now. It costs little, and cannot be filled in afterwards.

### Normal
Busy but regular. The same tasks run at the same hours, so anything new stands out.

### Queries
```powershell Turn it on (as administrator)
wevtutil set-log Microsoft-Windows-TaskScheduler/Operational /enabled:true
```
```powershell What tasks ran, rarest first
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-TaskScheduler/Operational'; Id=200} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Task=$p[TaskName]; Runs=$p[ActionName] }
  } | Group-Object Task, Runs | Sort-Object Count | Select-Object Count, Name -First 25
```

## evt-bits-59
title: BITS 3 / 59 / 60: A download in the background
ids: 3, 4, 59, 60, 61, 16403
also: Background Intelligent Transfer Service, bitsadmin, Start-BitsTransfer, BITS created a new job, BITS started the transfer job, BITS persistence
category: command-and-control, persistence, defense-evasion
attack: T1197, T1105
links: evt-4688, persist-bits, attack-living-off-the-land-binaries
source: MITRE ATT&CK, BITS Jobs | https://attack.mitre.org/techniques/T1197/
source: Sigma, a download from a bare address | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/bits_client/win_bits_client_new_transfer_via_ip_address.yml
source: Microsoft, about BITS | https://learn.microsoft.com/en-us/windows/win32/bits/about-bits

Windows' own download service was given a job (3), began to fetch a file (59) and finished or stopped (60). Windows Update and browsers use it.

Anybody can give it a job. It downloads from a program that every firewall trusts, carries on after a restart, and can start a program when it is done.

### Record
log: Bits-Client log, event 59 | on the computer that downloaded
name = Chrome Component Updater ~ up | The name that the job was given. ! Whoever made it did not try very hard.
url = https://edgedl.me.gvt1.com/edgedl/… ~ http://203.0.113.44/a.png | Where it came from. ! A bare address, and a picture that is probably not a picture.
Id = {3b93ef2a-6797-4e5c-a5cf-a190b12b486d} | The job. Event 3 has the same number in jobId, with the user and the program.
bytesTotal = 41822 | How big the file is.

### Logged
Microsoft-Windows-Bits-Client/Operational | Microsoft-Windows-Bits-Client
On by default. The log is small, so on a busy PC it may only go back a few weeks.

### Values
What each number means
3 | A job was made. It names the user and the program.
59 | It began to fetch.
60, 61 | It finished or was interrupted, with a status code. 0x0 is success.
4 | The job is complete.
16403 | A file was added to a job, with where it will be saved.

### Check
- Read the url. A bare address, or a site that nobody has heard of, is the sign.
- Find event 3 with the same job number, for the program that asked. It should be a browser or svchost.exe.
- List the jobs that are still waiting, for all users, with the command below.

### Normal
Microsoft, Google, Mozilla, Adobe and your management tool. Those few addresses are nearly all of it.

### Queries
```powershell Downloads from anywhere but the usual places
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Bits-Client/Operational'; Id=59} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Job=$p[name]; Url=$p[url] }
  } | Where-Object Url -notmatch 'microsoft|windowsupdate|gvt1|google|mozilla|adobe'
```
```powershell Jobs that are waiting now, for everybody (as administrator)
Get-BitsTransfer -AllUsers | Select-Object DisplayName, OwnerAccount, JobState, CreationTime, @{n='From';e={$_.FileList.RemoteName}}
```

## evt-wmi-5861
title: WMI-Activity 5857 to 5861: What WMI was used for
ids: 5857, 5858, 5859, 5860, 5861
also: WMI Activity, WMI event subscription, permanent event subscription, WMI persistence, consumer, filter binding, WMI Operational log
category: execution, persistence
attack: T1546.003, T1047
links: sysmon-19, evt-4688, persist-wmi, attack-wmi-event-subscription-persistence
source: MITRE ATT&CK, WMI Event Subscription | https://attack.mitre.org/techniques/T1546/003/

WMI is how Windows is managed by scripts. These records say what loaded (5857), what failed (5858), and who asked to be told when something happens (5859 to 5861).

5861 is the one to know. It means that something was set to run by itself, for good, whenever a certain thing happens. It is not in the Run keys, the services or the tasks, so many people never look.

### Record
log: WMI-Activity log, event 5861 | on the computer with the subscription
Namespace = //./root/subscription | Where it is kept.
ESS = SCM Event Log Filter ~ Updater | The trigger's name. ! Not one that comes with Windows.
CONSUMER = NTEventLogEventConsumer="SCM Event Log Consumer" ~ CommandLineEventConsumer="Updater" | What it does. ! It runs a command. The one that comes with Windows only writes to a log.
PossibleCause = … Query = "select * from MSFT_SCMEventLogEvent" … ~ … CommandLineTemplate = "powershell.exe -File C:\\Users\\Public\\u.ps1" … | The whole subscription, as text. ! The command, in full.

### Logged
Microsoft-Windows-WMI-Activity/Operational | Microsoft-Windows-WMI-Activity
On by default.

### Values
What each number means
5857 | A provider was loaded, with its file. A file outside System32 is worth a look.
5858 | A request failed. It names the user, the computer and the request.
5859, 5860 | Somebody asked to be told about something, until they stop or the computer restarts.
5861 | The same, for good.

### Check
- Find every 5861 that is not "SCM Event Log Consumer".
- Read CommandLineTemplate or ScriptText in PossibleCause. That is what will run.
- Remove all three parts: the filter, the consumer and the binding between them.

### Normal
One 5861 comes with Windows, the SCM Event Log one. Dell, HP and some management tools add their own. 5857 and 5858 are constant.

### Queries
```powershell Subscriptions that did not come with Windows
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WMI-Activity/Operational'; Id=5861} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Trigger=$p[ESS]; Does=$p[CONSUMER]; Whole=$p[PossibleCause] }
  } | Where-Object Trigger -ne 'SCM Event Log Filter' | Format-List
```
```powershell What is set up now (as administrator)
Get-CimInstance -Namespace root/subscription -ClassName __FilterToConsumerBinding | Select-Object Filter, Consumer
```
