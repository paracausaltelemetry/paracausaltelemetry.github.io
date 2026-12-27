# Logs, start-up and the clock

reviewed: 2026-12-27

## evt-1102
title: 1102: The audit log was cleared
ids: 1102
also: Security Log Cleared, Cleared Logs, Audit Log Cleared, Log Wipe, T1070.001, wevtutil, Clear-EventLog
category: defense-evasion
attack: T1685.005
ms: 1102
links: evt-104, evt-1100, evt-4719, attack-log-clearing-and-defence-impairment
source: MITRE ATT&CK, Clear Windows Event Logs | https://attack.mitre.org/techniques/T1685/005/

Somebody emptied the Security log. This is the first record in the new, empty one.

Windows makes room by itself, so there is hardly ever a reason to do this by hand. Whoever did it wanted something not to be read, and Windows wrote down their name.

### Record
log: Security log, event 1102 | on the computer whose log was emptied
SubjectUserName = adm.wong ~ srv-backup | Who emptied it. ! A service's account, which should never do this.
SubjectLogonId = 0x3f1a2 ~ 0x9c4e10 | Their session. ! It came over the network, and its 4624 went with the rest of the log.
SubjectDomainName = CORP | Their domain.
then: Newer versions of Windows add ClientProcessId, which is the program that did it.

### Logged
Security | Microsoft-Windows-Eventlog
Always, whatever the audit settings say. It cannot be switched off without stopping the log itself.

### Check
- If you send logs to another place, read the hour before this there. That is what somebody wanted gone.
- If you do not, use what is left: the System log, PowerShell 4104, Sysmon and Prefetch.
- Look for the same account on other computers. People who do this do it everywhere they have been.

### Normal
Never, on a computer that people work on. A new computer may have one from when it was set up.

### Queries
```powershell Has this log ever been emptied? (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=1102} | Select-Object TimeCreated, Message | Format-List
```
```kql Microsoft Sentinel, any log that was emptied
union isfuzzy=true
  (SecurityEvent | where EventID == 1102 | project TimeGenerated, Computer, Who = Account, Log = "Security"),
  (Event | where EventLog == "System" and EventID == 104 | project TimeGenerated, Computer, Who = UserName, Log = RenderedDescription)
```

## evt-104
title: 104: An event log was cleared (non-Security logs)
ids: 104
also: Log Cleared 104, System Log Cleared, Application Log Cleared, PowerShell log cleared, T1070.001, log file was cleared
category: defense-evasion
attack: T1685.005
links: evt-1102, evt-1100, evt-ps-4104, attack-log-clearing-and-defence-impairment
source: MITRE ATT&CK, Clear Windows Event Logs | https://attack.mitre.org/techniques/T1685/005/

A log other than Security was emptied: System, Application, PowerShell or any of the hundreds of smaller ones. The record is always in System.

Careful intruders leave the Security log alone, because everybody watches it, and empty only the one that shows what they typed.

### Record
log: System log, event 104 | on the computer whose log was emptied
Channel = Microsoft-Windows-Diagnosis-PLA/Operational ~ Microsoft-Windows-PowerShell/Operational | Which log. ! The one with every script that was run here.
SubjectUserName = adm.wong ~ adm.wong | Who emptied it. ! They were on holiday.
BackupPath = - | Where a copy was saved first. A dash means that none was.

### Logged
System | Microsoft-Windows-Eventlog
On by default.

### Check
- Read Channel first. PowerShell, Sysmon, TaskScheduler and the Remote Desktop logs are the ones that matter.
- Count them. A script that empties every log leaves hundreds of these in a few seconds.
- If System itself was emptied, this is its first record, and it is all that is left.

### Normal
Rare. Some programs that clean up a PC do it, as do people who are looking into a fault.

### Queries
```powershell Which logs were emptied, and when
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Eventlog'; Id=104} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Who=$p[SubjectUserName]; Log=$p[Channel]; Copy=$p[BackupPath] }
  }
```

## evt-1100
title: 1100: The event logging service was shut down
ids: 1100, 1101, 1104, 1105, 1108
also: Event Log Service Shutdown, Logging Stopped, T1562.002, security log is now full, Event log automatic backup, audit events have been dropped by the transport
category: defense-evasion
attack: T1685.001
ms: 1100, 1104, 1105, 1108
links: evt-1102, evt-104, evt-4719, evt-sys-1074

The part of Windows that writes logs has stopped. From here until it starts again, nothing is recorded.

It happens at every shutdown. If the computer was not shutting down, then somebody stopped it on purpose, and the gap is where you should look.

### Record
log: Security log, event 1100 | on the computer
then: This record has nothing in it but the time. Everything depends on what is beside it: a 1074 or 4608 means a restart, and nothing at all means trouble.

### Logged
Security | Microsoft-Windows-Eventlog
Always, whatever the audit settings say.

### Values
What each number means
1100 | Logging has stopped.
1101 | Some records were lost, often after a power cut.
1104 | The log is full, and set not to overwrite. Nothing more will be written.
1105 | The log is full, so it was put aside and a new one begun.
1108 | One record could not be written.

### Check
- Look for 6006 and 1074 in the System log at the same time. Those belong to a real shutdown.
- Look for the next 4608. If there is none, the computer went on running with no logs.
- For 1104, make the log bigger, or let it overwrite. Until then the computer is blind.

### Normal
One for each shutdown or restart, and no others. 1104 should never happen.

### Queries
```powershell Each time that logging stopped, with the restart beside it (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=1100,4608} | Select-Object TimeCreated, Id, Message -First 40
```
```kql Microsoft Sentinel, stopped with no restart
let Stopped = SecurityEvent | where EventID == 1100 | project Computer, Stop = TimeGenerated;
let Started = SecurityEvent | where EventID == 4608 | project Computer, Start = TimeGenerated;
Stopped
| join kind=leftouter Started on Computer
| summarize Back = countif(Start between (Stop .. (Stop + 30m))) by Computer, Stop
| where Back == 0
```

## evt-4719
title: 4719: System audit policy was changed
ids: 4719, 4902, 4912
also: Audit Policy Changed, Audit Policy Tampering, T1562.002, auditpol, Per User Audit Policy was changed, audit subcategory disabled
category: defense-evasion
attack: T1685.001
ms: 4719, 4902, 4912
links: evt-1102, evt-4907, evt-1100, evt-4688, attack-log-clearing-and-defence-impairment

Somebody changed what this computer writes down. It is quieter than emptying a log: the log is still there, and goes on filling, without the part that matters.

It is written even when auditing is off, so the change that blinds you is the one thing that you can always see.

### Record
log: Security log, event 4719 | on the computer
SubjectUserName = WS-0412$ ~ adm.wong | Who changed it. The computer's own name means that group policy did. ! A person, at the computer.
SubcategoryId = %%12544 ~ %%13312 | Which setting. %%12544 is Logon. ! Process Creation. Without it there is no 4688.
AuditPolicyChanges = %%8449, %%8451 ~ %%8448, %%8450 | What was done to it. The codes are in the list below. ! Both switched off.
CategoryId = %%8273 ~ %%8276 | The group that the setting belongs to. ! Detailed tracking, which is where programs are.

### Logged
Security | Audit Policy Change
Microsoft says that this one is always written, whatever the setting.

### Values
What AuditPolicyChanges can say
%%8448 | Successes are no longer recorded.
%%8449 | Successes are now recorded.
%%8450 | Failures are no longer recorded.
%%8451 | Failures are now recorded.

### Check
- Look for %%8448 and %%8450. Something was switched off.
- Look in 4688 for auditpol.exe at the same moment, if there still is a 4688.
- Put it back with "gpupdate /force", and then see whether it changes again.

### Normal
Group policy sets everything again when it changes, under the computer's own name. 4902 comes at start-up, and 4912 is about settings for a single user, which almost nobody uses.

### Queries
```powershell What was switched off, and by whom (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4719} |
  Where-Object { $_.Properties[7].Value -match '8448|8450' } |
  Select-Object TimeCreated, @{n='Who';e={$_.Properties[1].Value}}, Message | Format-List
```
```powershell What is recorded now (as administrator)
auditpol /get /category:*
```
```kql Microsoft Sentinel, auditing switched off by a person
SecurityEvent
| where EventID == 4719 and SubjectUserName !endswith "$"
| where AuditPolicyChanges has_any ("8448", "8450")
| project TimeGenerated, Computer, SubjectAccount, SubcategoryGuid, AuditPolicyChanges
```

## evt-4616
title: 4616: The clock was changed
ids: 4616
also: The system time was changed, time change, clock changed, timestomping, Kernel-General 1
category: defense-evasion
attack: T1070.006
ms: 4616
links: evt-4771, evt-4688, art-mft, service-ntp

The computer's clock was set to another time. Windows does this itself, many times a day, by tiny amounts.

A clock that somebody has moved puts every record in the wrong order. It can also bring an old certificate or licence back to life, and a few minutes are enough to stop Kerberos working.

### Record
log: Security log, event 4616 | on the computer
SubjectUserName = LOCAL SERVICE ~ r.lopez | Who changed it. LOCAL SERVICE is Windows' own time service. ! A person.
PreviousTime = 2026-12-18T09:14:03.112Z | The clock before.
NewTime = 2026-12-18T09:14:03.094Z ~ 2026-11-02T09:14:00.000Z | The clock after. A few thousandths of a second is nothing. ! Six weeks back.
ProcessName = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\cmd.exe | The program that did it. ! A command.

### Logged
Security | Security State Change
Microsoft says that this one is always written, whatever the setting.

### Check
- Work out the difference. Under a few seconds, by LOCAL SERVICE, can be left out.
- For a large one, sort that computer's logs by record number and not by time.
- See what ran while the clock was wrong. It may have been the reason.

### Normal
Many small ones each day. Virtual machines jump further when they are paused and started again, and so does a PC with a flat battery on its main board.

### Queries
```powershell Changes of more than a minute (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4616} |
  ForEach-Object {
    $p = $_.Properties.Value
    $was = [datetime]$p[PreviousTime]; $now = [datetime]$p[NewTime]
    [pscustomobject]@{ Time=$_.TimeCreated; Who=$p[SubjectUserName]; Was=$was; Now=$now; Minutes=[math]::Round(($now - $was).TotalMinutes, 1); Program=$p[ProcessName] }
  } | Where-Object { [math]::Abs($_.Minutes) -gt 1 }
```

## evt-4826
title: 4826: How Windows was told to start
ids: 4826
also: Boot Configuration Data loaded, bcdedit, test signing, testsigning, kernel debugging, nointegritychecks, boot settings
category: defense-evasion, persistence
attack: T1553.006, T1542
ms: 4826
links: evt-3077, evt-5038, evt-sys-1074, attack-bootkit

At each start, Windows writes down the settings that it started with. A few of them switch off the check on who signed a driver.

Those are the settings that somebody needs in order to load their own driver, and so to hide from everything above it. They only take effect after a restart, which is why this record is where they show.

### Record
log: Security log, event 4826 | on the computer, at start-up
TestSigning = %%1843 ~ %%1842 | Whether drivers signed only for testing are accepted. %%1843 is no. ! Yes.
DisableIntegrityChecks = %%1843 | Whether the check on drivers is off altogether.
KernelDebug = %%1843 ~ %%1842 | Whether another computer may look inside this one as it runs. ! Yes. Only people who write drivers need that.
SubjectUserName = - | Always the computer itself. It does not say who changed the setting.

### Logged
Security | Other Policy Change Events
Microsoft says that this one is always written, whatever the setting.

### Check
- Look for %%1842 in TestSigning, DisableIntegrityChecks or KernelDebug.
- Look for bcdedit.exe in 4688 or Sysmon 1, before the restart. That is who did it.
- See what drivers are loaded that Microsoft did not sign, with Sysmon 6 or "driverquery /si".

### Normal
One for each start, always the same. People who write drivers have test signing on. On a PC with Secure Boot, Windows will not let it be switched on.

### Queries
```powershell Starts with a check switched off (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4826} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Test=$p[TestSigning]; NoChecks=$p[DisableIntegrityChecks]; Debug=$p[KernelDebug] }
  } | Where-Object { "$($_.Test)$($_.NoChecks)$($_.Debug)" -match '1842' }
```
```powershell The settings now (as administrator)
bcdedit /enum '{current}'
```

## evt-5038
title: 5038 / 6281: A file is not what it was signed as
ids: 5038, 6281, 6410
also: Code integrity determined that the image hash of a file is not valid, page hashes of an image file are not valid, corrupt driver, tampered file
category: defense-evasion
attack: T1553, T1554
links: evt-3077, evt-4826, sysmon-6
source: Microsoft, Audit System Integrity | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-system-integrity

A program or driver does not match its signature. Either it has been changed since it was signed, or the disk is failing.

The second is far more common. But a file in System32 that has been altered is about as serious as it gets, so it is worth five minutes to find out which.

### Record
log: Security log, event 5038 | on the computer
param1 = \Device\HarddiskVolume3\Program Files\OldScanner\scan.sys ~ \Device\HarddiskVolume3\Windows\System32\drivers\tcpip.sys | The file. ! Part of Windows itself.

### Logged
Security | System Integrity

### Check
- Compare the file with the same one on another computer at the same version: Get-FileHash and Get-AuthenticodeSignature.
- Look for disk faults in the System log at the same time (event 7, 51 or 153).
- If Windows' own file is wrong and the disk is healthy, treat the computer as taken over.

### Normal
A few old printer and scanner drivers, at every start. 6281 is the same for a part of a file, and some antivirus and copy-protection software sets it off.

### Queries
```powershell Every file that failed, with its signature now (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5038,6281} |
  ForEach-Object { $_.Properties[0].Value } | Sort-Object -Unique |
  ForEach-Object {
    $file = $_ -replace '^\\Device\\HarddiskVolume\d+', $env:SystemDrive
    [pscustomobject]@{ File=$file; Signature=(Get-AuthenticodeSignature $file).Status }
  }
```

## evt-sys-1074
title: 1074 / 6008 / 41: The computer stopped or restarted
ids: 1074, 1076, 6005, 6006, 6008, 6009, 6013, 41, 12, 13, 4608, 4609
also: Windows is starting up, unexpected shutdown, The previous system shutdown was unexpected, has initiated the restart of computer, The Event log service was started, Kernel-Power, reboot, uptime, Event log service was stopped
category: impact
attack: T1529
ms: 4608
links: evt-1100, evt-7045, evt-4826, attack-ransomware
source: Microsoft, finding out why a computer restarted | https://learn.microsoft.com/en-us/troubleshoot/windows-server/performance/troubleshoot-unexpected-reboots-system-event-logs
source: Microsoft, event 41 | https://learn.microsoft.com/en-us/troubleshoot/windows-client/performance/event-id-41-restart

Together these tell you when a computer went down, when it came back, and whether anybody asked it to.

A restart finishes many kinds of attack: a new driver loads, a service starts, or a wiped disk is found to be empty. A server that restarts by itself at three in the morning needs a reason.

### Record
log: System log, event 1074 | on the computer that restarted
param1 = C:\Windows\System32\svchost.exe (FS01) ~ C:\Windows\System32\shutdown.exe (FS01) | The program that asked for it. svchost.exe is usually Windows Update. ! The shutdown command.
param3 = Operating System: Service pack (Planned) ~ No title for this reason could be found | The reason that it gave. ! None.
param5 = restart ~ restart | Restart or power off. ! It happened to eleven other servers in the same minute.
param7 = NT AUTHORITY\SYSTEM ~ CORP\srv-backup | Whose rights it used. ! A service's account, which has no reason to.
then: These are the field names in the log. Event Viewer turns them into a sentence.

### Logged
System | User32
On by default. All of these are in the System log except 4608, which is in Security.

### Values
What each number means
1074 | Somebody or something asked for it. It says who.
6006, 13 | It went down in good order.
6005, 6009, 12, 4608 | It started.
6008 | The last time, it went down without warning. It says when.
41 | The same, from another part of Windows. It may have a crash code.
6013 | How long it has been up, once a day.

### Check
- Put them in order. 1074, 6006, 6005 is a tidy restart, and 6005 with 6008 is not.
- For 1074, see whether other computers have one at the same time, from the same account.
- For 41 with a BugcheckCode that is not 0, Windows crashed. Look at new drivers before you suspect anybody.

### Normal
Update night. Laptops have many 41s and 6008s, from flat batteries and people who hold the power button.

### Queries
```powershell This computer's starts and stops, newest first
Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,1074,6005,6006,6008} -MaxEvents 60 |
  Where-Object ProviderName -in 'User32','EventLog','Microsoft-Windows-Kernel-Power' |
  Select-Object TimeCreated, Id, @{n='What';e={($_.Message -split "`r?`n")[0]}}
```
```kql Microsoft Sentinel, many computers that restarted together
Event
| where EventLog == "System" and Source == "User32" and EventID == 1074
| summarize Computers = dcount(Computer) by UserName, bin(TimeGenerated, 5m)
| where Computers >= 5
```

## evt-routine
title: Events that rarely matter: 4904, 4985, 5447 and others
ids: 4904, 4905, 4985, 5447, 4793, 5378, 4664, 4614, 4610, 4611, 4622, 4691
also: An attempt was made to register a security event source, The state of a transaction has changed, A Windows Filtering Platform filter has been changed, The Password Policy Checking API was called, An attempt was made to create a hard link, notification package, authentication package, security package, credentials delegation was disallowed, noise events
category: defense-evasion, persistence
attack: T1547.002, T1547.005, T1556.002
ms: 4904, 4905, 4985, 5447, 4793, 5378, 4664, 4691
links: evt-4719, evt-5156, reg-lsa-ssp

Some numbers fill the log and almost never tell you anything. This page is so that you can move on when you meet one, with a note of the few times when you should not.

Three of them do deserve a second look: 4610, 4614 and 4622 name the parts that Windows loads to check passwords, and a new one there can read every password that is typed.

### Record
log: Security log, event 4614 | on the computer, at start-up
NotificationPackageName = scecli ~ mimifilt | A part that is told each new password. scecli is Windows' own. ! No product of yours is called that.

### Logged
Security | Security System Extension, Other Policy Change Events, File System
4610, 4611, 4614 and 4622 are in the first setting. The others are spread over the rest.

### Values
What each number means
4904, 4905 | A program signed up to write to the Security log, or left. IIS does at every start.
4985 | Windows' own bookkeeping for a group of file changes.
5447 | A rule deep in the firewall changed. Group policy does this constantly.
4793 | A program asked whether a password is good enough.
5378 | A sign-in was not allowed to be passed on to another computer, usually a mistake in PowerShell settings.
4664 | A second name was made for a file.
4691 | A program asked to talk to another inside the computer.
4610, 4614, 4622 | A part that checks or receives passwords was loaded.
4611 | A program may now ask for people to be signed in.

### Check
- For 4614, expect scecli and rassfm. Look up anything else.
- For 4610 and 4622, compare with another computer of the same kind. The list should be the same.
- For 4904, look at ProcessName. A program outside System32 has no business there.

### Normal
All of it. If your log is too small to hold a week, these are the first to switch off.

### Queries
```powershell What is loaded to check passwords, all time (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4610,4614,4622} |
  Group-Object Id, { $_.Properties[0].Value } | Select-Object Count, Name
```
```powershell What fills this log? (as administrator)
Get-WinEvent -LogName Security -MaxEvents 20000 | Group-Object Id | Sort-Object Count -Descending | Select-Object Count, Name -First 15
```
