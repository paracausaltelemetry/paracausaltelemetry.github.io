# Files, the registry, shares and devices

reviewed: 2026-12-27

## evt-4663
title: 4663 / 4656 / 4660: A file or key was opened, used or deleted
ids: 4663, 4656, 4658, 4660, 4690
also: An attempt was made to access an object, A handle to an object was requested, The handle to an object was closed, An object was deleted, file auditing, object access, SACL, file read, file deleted
category: credential-access, collection
attack: T1005, T1003.002, T1485
ms: 4663, 4656, 4658, 4660, 4690
links: evt-4670, evt-4907, evt-5140, evt-4657, attack-ransomware, attack-sam-and-lsa-secrets-dumping

Somebody opened a file, a folder or a registry key that you chose to watch, and this says what they did with it. 4656 is asking, 4663 is doing, and 4660 is deleting.

Windows does not keep a list of who reads which file. You choose a few that matter, such as payroll or a false password list that nobody should ever open, and these are the result.

### Record
log: Security log, event 4663 | on the computer with the file
SubjectUserName = r.lopez ~ m.chen | Who. ! Not in the team that owns it.
ObjectName = D:\Finance\2026\budget.xlsx ~ D:\Finance\Payroll\2026.xlsx | Which file, folder or key. ! One of the few that you marked.
AccessMask = 0x2 ~ 0x1 | What they did. The numbers are in the list below. ! They read it.
ProcessName = C:\Program Files\Microsoft Office\root\Office16\EXCEL.EXE ~ C:\Users\m.chen\Downloads\rclone.exe | The program. Empty when it was over the network. ! A tool that copies whole folders to the cloud.
HandleId = 0x1bc | Ties the records together. 4660 has this number and no name, so find the 4663 or 4656 with the same one.

### Logged
Security | File System, Registry, Removable Storage, Handle Manipulation
Then add an auditing entry (a SACL) to each file, folder or key that you want to watch: Properties, Security, Advanced, Auditing. The last setting gives 4656 and 4658, which are seldom worth having.

### Values
What AccessMask can say
0x1 | Read, or list a folder.
0x2 | Write, or add a file.
0x4 | Add to the end, or make a folder.
0x10000 | Delete.
0x40000 | Change who may use it.
0x80000 | Take ownership.

### Check
- For an empty ProcessName, look at 5145 for the same file. That has the address.
- Count the files for each person in ten minutes. Hundreds, all being written or deleted, is ransomware or a thief.
- For a decoy that nobody should open, treat even one as real.

### Normal
As much as you asked for. Antivirus, backups and search open everything, so choose the files carefully, and choose people and not SYSTEM.

### Queries
```powershell Who used the watched files, and how, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4663; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[SubjectUserName]; Object=$p[ObjectName]; Did='0x{0:X}' -f $p[AccessMask]; Program=$p[ProcessName] }
  } | Where-Object User -notlike '*$' | Group-Object User, Object, Did, Program |
  Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one person and many files
SecurityEvent
| where EventID == 4663 and ObjectType == "File" and SubjectUserName !endswith "$"
| summarize Files = dcount(ObjectName) by SubjectAccount, Computer, AccessMask, bin(TimeGenerated, 10m)
| where Files >= 200
```

## evt-4661
title: 4661: Somebody looked at accounts and groups
ids: 4661
on: windows, identity
also: A handle to an object was requested, SAM_GROUP, SAM_USER, SAM_DOMAIN, group enumeration, net group, account discovery
category: discovery
attack: T1087.002, T1069.002
ms: 4661
links: evt-4662, evt-4799, evt-ldap-1644, attack-port-scanning-and-service-discovery

Somebody asked a domain controller, in an older way, about one account or group. The "net group" and "net user" commands work like this.

The first question that most intruders ask is "who is a domain admin?" This can catch them asking it.

### Record
log: Security log, event 4661 | on the domain controller
SubjectUserName = adm.wong ~ j.smith | Who asked. ! An ordinary user.
ObjectType = SAM_GROUP | What it was about: SAM_USER, SAM_GROUP, SAM_ALIAS or SAM_DOMAIN.
ObjectName = S-1-5-21-1004336348-1177238915-682003330-513 ~ S-1-5-21-1004336348-1177238915-682003330-512 | Which one, as a number. 513 is Domain Users. ! 512 is Domain Admins.
ProcessName = C:\Windows\System32\lsass.exe | Always this. It answers the question for whoever asked.

### Logged
Security | SAM, Handle Manipulation

### Check
- Look for numbers that end in -500, -512, -518 and -519, asked for by people.
- Take SubjectLogonId to 4624 for the address, then see what ran on that computer at that time.
- Look for 4799 and 5145 from the same person. A list of groups is usually followed by a look at the shares.

### Normal
A great many on a domain controller, from software and from administrators' tools. Turn it on for domain controllers only, if at all.

### Queries
```powershell People who asked about the main admin groups (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4661; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[SubjectUserName]; Kind=$p[ObjectType]; Asked=$p[ObjectName] }
  } | Where-Object { $_.User -notlike '*$' -and $_.Asked -match '-(500|512|518|519)$' }
```

## evt-4657
title: 4657: A registry value was modified
ids: 4657
also: registry modified, audit registry, registry change, value set, registry auditing
category: defense-evasion, persistence
attack: T1112, T1547.001
ms: 4657
links: sysmon-13, reg-run-keys, reg-lsa-ssp, evt-4663, attack-registry-run-key-persistence

A value was changed in a part of the registry that you chose to watch. It has the old value and the new one, side by side.

Few records show both. Sysmon 13 covers far more of the registry, but it only knows the new value.

### Record
log: Security log, event 4657 | on the computer
SubjectUserName = WS-0412$ ~ r.lopez | Who changed it. ! A person, who thinks that they only opened a document.
ObjectName = \REGISTRY\MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\Run | The key. This one starts programs when somebody signs in.
ObjectValueName = SecurityHealth ~ OneDriveSync | The value inside it. ! Almost the name of something real.
OperationType = %%1905 ~ %%1904 | %%1904 is new, %%1905 is changed and %%1906 is deleted. ! New.
OldValue = %windir%\system32\SecurityHealthSystray.exe ~ - | How it was. ! It did not exist.
NewValue = "%windir%\system32\SecurityHealthSystray.exe" ~ C:\Users\Public\ods.exe | How it is now. ! A file in the Public folder, where anybody can put one.
ProcessName = C:\Windows\System32\msiexec.exe ~ C:\Windows\System32\reg.exe | The program that did it. ! Windows' own tool for editing the registry from a command.

### Logged
Security | Registry
Then add an auditing entry for "Set Value" to each key that you want to watch, in Registry Editor under Permissions, Advanced, Auditing.

### Check
- Read NewValue as a command. Where is the program, and is it signed?
- Look at 4688 with the same ProcessId, to see what started that program.
- Put OldValue back if the change was not wanted. You have it in front of you.

### Normal
Installers and updates, in short bursts. Watch a few keys that attackers use, such as the Run keys, Winlogon and Lsa, and not a whole branch.

### Queries
```powershell Every change to the watched keys, old and new (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4657; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{
      Time=$_.TimeCreated; By=$p[SubjectUserName]; Key=$p[ObjectName]; Value=$p[ObjectValueName]
      Old=$p[OldValue]; New=$p[NewValue]; Program=$p[ProcessName]
    }
  } | Format-List
```
```kql Microsoft Sentinel, programs that start by themselves
SecurityEvent
| where EventID == 4657
| where ObjectName has_any ("CurrentVersion\\Run", "Winlogon", "Control\\Lsa")
| project TimeGenerated, Computer, SubjectAccount, ObjectName, ObjectValueName, OldValue, NewValue, ProcessName
```

## evt-4670
title: 4670: Who may use something was changed
ids: 4670
also: Permissions on an object were changed, icacls, takeown, file permissions changed, DACL
category: defense-evasion, persistence
attack: T1222.001
ms: 4670
links: evt-4663, evt-4907, evt-5136, attack-ransomware
source: MITRE ATT&CK, Windows Permissions | https://attack.mitre.org/techniques/T1222/001/

The permissions on a file, a folder or a registry key were changed. You get the old list and the new one.

Opening a folder to everybody is how data leaks by accident, and ransomware does it on purpose, so that nothing is beyond its reach.

### Record
log: Security log, event 4670 | on the computer with the file
SubjectUserName = adm.wong ~ r.lopez | Who changed it. ! A person who does not manage this server.
ObjectType = File | Token is a program's own rights, and is only noise.
ObjectName = D:\Finance\Payroll | What was changed.
OldSd = D:PAI(A;OICI;FA;;;BA)(A;OICI;0x1200a9;;;S-1-5-21-…-1131) | The permissions before, in Windows' short form.
NewSd = D:PAI(A;OICI;FA;;;BA)(A;OICI;0x1301bf;;;S-1-5-21-…-1131) ~ D:PAI(A;OICI;FA;;;BA)(A;OICI;FA;;;WD) | The permissions now. ! WD is Everyone, and FA is full access.
ProcessName = C:\Windows\explorer.exe ~ C:\Windows\System32\icacls.exe | The program that did it. ! A command, which can do thousands of files at once.

### Logged
Security | File System, Registry
The file or key also needs an auditing entry for "Change permissions" and "Take ownership".

### Values
Letters to know in OldSd and NewSd
WD | Everyone.
AN | Anybody, without signing in.
AU | Anybody who has signed in.
BU | Users.
BA | Administrators.
FA | Full access.
A, D | Allow, deny.

### Check
- Look for WD, AN, AU or BU in NewSd that is not in OldSd.
- Count them. One change is a person, and thousands in a minute are a script.
- Put the old list back from OldSd, once you have dealt with the cause.

### Normal
Almost all of them have ObjectType Token, and mean nothing. Leave those out first.

### Queries
```powershell Files and keys that were opened to everybody (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4670; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; Kind=$p[ObjectType]; Object=$p[ObjectName]; Now=$p[NewSd] }
  } | Where-Object { $_.Kind -ne 'Token' -and $_.Now -match ';;;(WD|AN|AU|BU)\)' }
```

## evt-4907
title: 4907: What is watched was changed
ids: 4907
also: Auditing settings on object were changed, SACL changed, auditing removed
category: defense-evasion
attack: T1685.001
ms: 4907
links: evt-4663, evt-4719, attack-log-clearing-and-defence-impairment

Somebody changed the auditing entry on one file or registry key, which is what decides whether 4663 and 4657 are written for it.

Taking the entry off a file means that nobody will know who opens it next. It is a quieter way to go unseen than emptying a log.

### Record
log: Security log, event 4907 | on the computer with the file
SubjectUserName = WS-0412$ ~ adm.wong | Who changed it. ! A person.
ObjectName = C:\Windows\WinSxS\amd64_… ~ D:\Finance\Payroll | What it was changed on. ! One of the few folders that you watch.
OldSd = - ~ S:AI(AU;OICISAFA;0x1;;;WD) | How it was watched before. ! Every read, by everybody.
NewSd = S:ARAI(AU;SAFA;DCLCRPCRSDWDWO;;;WD) ~ S:AI | How it is watched now. ! Not at all.
ProcessName = C:\Windows\WinSxS\…\TiWorker.exe ~ C:\Windows\explorer.exe | The program that did it. TiWorker.exe is Windows Update. ! Somebody clicked through the Properties window.

### Logged
Security | Audit Policy Change

### Check
- Leave out Windows Update, and read what is left.
- For a folder that you watch, compare NewSd with OldSd. If it is shorter, put it back.
- See what the same person did to that folder afterwards. 5145 may still show it, if they came over the network.

### Normal
Thousands in a night when Windows updates itself, all by TiWorker.exe or poqexec.exe.

### Queries
```powershell Changes that Windows Update did not make (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4907; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; Object=$p[ObjectName]; Was=$p[OldSd]; Now=$p[NewSd]; Program=$p[ProcessName] }
  } | Where-Object Program -notmatch 'TiWorker|poqexec|TrustedInstaller' | Format-List
```

## evt-5140
title: 5140 / 5145: A network share object was accessed
ids: 5140, 5145, 5168
also: network share access, file share access, admin share, SMB access, C$, ADMIN$, IPC$, A network share object was checked to see whether client can be granted desired access, Spn check for SMB/SMB2 fails, admin share access
category: lateral-movement, discovery
attack: T1021.002, T1135
ms: 5140, 5145, 5168
links: evt-4624, evt-7045, evt-4663, evt-5142, attack-smb-and-admin-share-lateral-movement, service-smb
source: MITRE ATT&CK, SMB and admin shares | https://attack.mitre.org/techniques/T1021/002/

Another computer opened a shared folder on this one. 5140 is written once for each visit, and 5145 for every file.

C$ and ADMIN$ are the whole disk and the Windows folder, open to administrators on every computer. They are how tools are copied from one to the next.

### Record
log: Security log, event 5145 | on the computer with the share
SubjectUserName = r.lopez ~ adm.wong | Who. ! An administrator's account.
IpAddress = 10.0.4.31 ~ 10.0.4.57 | Where from. ! An ordinary PC. Administrators work from their own.
ShareName = \\*\Reports ~ \\*\ADMIN$ | Which share. ! The Windows folder of this computer.
RelativeTargetName = 2026\summary.docx ~ kXpQzTtv.exe | Which file, from the top of the share. Only 5145 has this. ! A program with a random name.
AccessMask = 0x120089 ~ 0x2 | What they asked for. 0x120089 is reading, and 0x2 is writing. ! They put it there.

### Logged
Security | File Share, Detailed File Share
The first setting gives 5140, and the second 5145. The second is very busy on file servers and domain controllers.

### Check
- Look for ADMIN$ and C$ from ordinary PCs. Those should only come from administrators' computers and your management server.
- If a program was written, look for 7045 or 4698 on the same computer within a minute. That is what runs it.
- One address that opens shares on many computers in a few minutes is looking for something.

### Normal
Every PC reads SYSVOL and NETLOGON on the domain controllers, all day. IPC$ is only a way to talk, though the name in RelativeTargetName can matter there. 5168 is a mismatch of server names, and usually a fault in the settings.

### Queries
```powershell Use of the hidden admin shares, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5140; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[SubjectUserName]; From=$p[IpAddress]; Share=$p[ShareName] }
  } | Where-Object Share -match '\\(ADMIN|[A-Z])\$$' | Group-Object User, From, Share | Select-Object Count, Name
```
```kql Microsoft Sentinel, programs written to an admin share
SecurityEvent
| where EventID == 5145
| where ShareName endswith "ADMIN$" or ShareName endswith "C$"
| where RelativeTargetName has_any (".exe", ".dll", ".ps1", ".bat")
| where AccessMask has "0x2"
| project TimeGenerated, Computer, SubjectAccount, IpAddress, ShareName, RelativeTargetName
```

## evt-5142
title: 5142 / 5143 / 5144: A shared folder was made, changed or removed
ids: 5142, 5143, 5144
also: A network share object was added, A network share object was modified, A network share object was deleted, new share, net share, share permissions
category: collection, lateral-movement
attack: T1021.002, T1074
ms: 5142, 5143, 5144
links: evt-5140, evt-4670, service-smb

Somebody shared a folder (5142), changed a share (5143) or stopped sharing one (5144).

A new share on a server is a quick way to gather files before they are taken away. A share that is open to everybody is one of the most common ways that data gets out by accident.

### Record
log: Security log, event 5142 | on the computer with the share
SubjectUserName = adm.wong ~ m.chen | Who made it. ! They work in finance.
ShareName = \\*\Reports ~ \\*\tmp$ | Its name on the network. ! The $ hides it from people who browse.
ShareLocalPath = D:\Reports ~ C:\ | The folder behind it. ! The whole disk.

### Logged
Security | File Share

### Check
- Look at ShareLocalPath. A whole disk, or a Windows folder, should not be shared again.
- See who may use it, with the command below. Everyone with full access is the thing to fix.
- Look at 5140 for who has used it since.

### Normal
A few in a year on a file server. An ordinary PC should have none.

### Queries
```powershell Every share here, and who may use it (as administrator)
Get-SmbShare | Where-Object Special -eq $false | Get-SmbShareAccess |
  Select-Object Name, AccountName, AccessControlType, AccessRight
```
```kql Microsoft Sentinel, new shares
SecurityEvent
| where EventID == 5142
| project TimeGenerated, Computer, SubjectAccount, ShareName, ShareLocalPath
```

## evt-6416
title: 6416: A new device was plugged in
ids: 6416, 6419, 6420, 6421, 6422, 6423, 6424
also: A new external device was recognized by the system, USB, USB stick, removable media, A device was disabled, A device was enabled, The installation of this device is forbidden by system policy, plug and play
category: initial-access, collection
attack: T1091, T1200, T1052.001
ms: 6416, 6419, 6420, 6421, 6422, 6423
links: evt-4663, evt-4688, attack-usb-drop-and-baiting

Windows met a new device: a USB stick, a phone, a keyboard, a screen. The others cover one that was switched off, switched on or refused.

It has the make and often the serial number, so the same stick can be followed from one computer to the next.

### Record
log: Security log, event 6416 | on the computer it was plugged into
DeviceId = USBSTOR\Disk&Ven_SanDisk&Prod_Ultra&Rev_1.00\4C530001… ~ HID\VID_F000&PID_0001\7&2a… | What it is, with its serial number at the end. ! A keyboard, from a maker that does not exist.
ClassName = DiskDrive ~ Keyboard | What kind of device it says it is. ! A second keyboard, on a laptop that has one.
DeviceDescription = SanDisk Ultra USB Device ~ HID Keyboard Device | Its name. ! A stick that says it is a keyboard can type.
SubjectUserName = WS-0412$ | Always the computer itself. Look at 4624 for who was there.

### Logged
Security | PNP Activity

### Values
What each number means
6416 | A new device was found.
6419, 6420 | Somebody asked for a device to be switched off, and it was.
6421, 6422 | Somebody asked for a device to be switched on, and it was.
6423 | It was refused, by your rules on devices.
6424 | It was allowed, after being refused before.

### Check
- For DiskDrive, search for the same serial number on other computers.
- For Keyboard or Net, ask what was plugged in. Attack tools pretend to be both.
- Read 4688 for the next minute. A false keyboard opens a window and types very fast.

### Normal
One device can leave five or six, for each part of it. Docks and screens leave a dozen every morning.

### Queries
```powershell Disks that were plugged in, last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=6416; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Kind=$p[ClassName]; Name=$p[DeviceDescription]; Id=$p[DeviceId] }
  } | Where-Object Kind -in 'DiskDrive','WPD'
```
