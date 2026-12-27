# Sysmon

reviewed: 2026-12-27

## sysmon-1
title: Sysmon 1: Process creation
ids: 1
also: Sysmon Process Create, Sysmon EventID 1, process tree, parent process, OriginalFileName, command line, hashes
category: sysmon, execution
attack: T1059
links: evt-4688, sysmon-3, sysmon-10, sysmon-5, evt-ps-4104, attack-living-off-the-land-binaries, ref-windows-sysmon-architecture-configuration-and-event-model
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, process creation | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/process-creation.md

A program was started. It is 4688 with the gaps filled in: the whole command, the command of whatever started it, and a fingerprint of the file.

Two parts are worth having Sysmon for. A renamed program still gives its real name in OriginalFileName, and ProcessGuid ties together everything that the program did afterwards.

### Record
log: Sysmon log, event 1 | on the computer where it ran
Image = C:\Program Files\7-Zip\7z.exe ~ C:\Users\Public\notes.exe | The file that ran. ! No program is meant to be kept in the Public folder.
OriginalFileName = 7z.exe ~ PowerShell.EXE | The name that its maker gave it. ! It does not match. Somebody copied PowerShell and renamed it.
CommandLine = 7z.exe a D:\Backup\week50.7z D:\Reports ~ notes.exe -w hidden -enc JABzAD0A… | The whole command. ! A hidden window, and a command in code.
ParentImage = C:\Windows\System32\cmd.exe ~ C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE | What started it. ! A Word document.
User = CORP\srv-backup ~ CORP\r.lopez | Whose rights it has. ! Somebody in the office, who only wanted to read an invoice.
Hashes = SHA256=8D5C…,IMPHASH=1F0E… | Its fingerprints, to look up elsewhere.
ProcessGuid = {5e005301-7a10-676e-5a02-000000003c00} | Search for this in every other Sysmon event, to see what it did.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
On as soon as Sysmon is installed. Your configuration decides what is left out.

### Check
- Compare the name in Image with OriginalFileName.
- Follow ParentProcessGuid back, one step at a time, until you reach a person or a service.
- Search other computers for the same hash. One place is a clue, and forty is an outbreak or an update.

### Normal
Every program that starts. A good configuration leaves out the few dozen that run all day, by full path and command.

### Queries
```powershell Renamed programs, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=1; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; File=Split-Path $p[Image] -Leaf; RealName=$p[OriginalFileName]; Command=$p[CommandLine] }
  } | Where-Object { $_.RealName -match '^(PowerShell|Cmd|rundll32|regsvr32|mshta|certutil)' -and $_.File -ne $_.RealName }
```
```kql Microsoft Sentinel, Office starting something else
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 1
| parse EventData with * 'Image">' Image '<' * 'CommandLine">' Command '<' * 'ParentImage">' Parent '<' *
| where Parent has_any ("WINWORD.EXE", "EXCEL.EXE", "OUTLOOK.EXE") and Image has_any ("cmd.exe", "powershell.exe", "mshta.exe", "wscript.exe")
| project TimeGenerated, Computer, Parent, Image, Command
```

## sysmon-2
title: Sysmon 2: A file's creation time was changed
ids: 2
also: FileCreateTime, timestomping, timestomp, file creation time changed, creation date changed
category: sysmon, defense-evasion
attack: T1070.006
links: sysmon-11, sysmon-1, art-mft, evt-4616
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, changed creation times | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-create-time-change.md

A program gave a file a new birthday.

It is called timestomping. A tool that arrived today is made to look as old as the rest of the Windows folder, so that nobody who sorts by date will see it.

### Record
log: Sysmon log, event 2 | on the computer with the file
Image = C:\Users\m.chen\AppData\Local\Microsoft\OneDrive\OneDrive.exe ~ C:\Users\Public\up.exe | The program that did it. OneDrive does this for every file that it brings down. ! Nobody knows this one.
TargetFilename = C:\Users\m.chen\OneDrive\minutes.docx ~ C:\Windows\System32\wbem\hlp.dll | The file. ! It is among the files of Windows.
PreviousCreationUtcTime = 2026-12-18 09:14:03.112 ~ 2026-12-18 02:41:55.310 | When it was really made. ! In the middle of the night.
CreationUtcTime = 2026-11-02 14:20:00.000 ~ 2024-04-01 07:21:18.000 | When it says that it was made. ! The same second as its neighbours.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a FileCreateTime rule in your configuration. It can be left fairly open, as there are few of these.

### Check
- Look at the gap. A few days is a copied file, and years is worth a look.
- Look at the file: who signed it, and what is its hash?
- Do not trust any other date on it. The file system keeps a second set, which the $MFT page explains.

### Normal
OneDrive, Dropbox, installers, zip tools and browsers, which give a file the date that it had where it came from.

### Queries
```powershell Files whose date was moved by more than 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=2} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Program=$p[Image]; File=$p[TargetFilename]; Was=[datetime]$p[PreviousCreationUtcTime]; Now=[datetime]$p[CreationUtcTime] }
  } | Where-Object { ($_.Was - $_.Now).TotalDays -gt 30 -and $_.Program -notmatch 'OneDrive|Dropbox|msiexec' }
```
```xml Sysmon configuration for the folders that matter
<FileCreateTime onmatch="include">
  <TargetFilename condition="begin with">C:\Windows\</TargetFilename>
  <TargetFilename condition="begin with">C:\Users\</TargetFilename>
</FileCreateTime>
```

## sysmon-3
title: Sysmon 3: Network connection
ids: 3
on: windows, network
also: Sysmon Network Connection, Sysmon EventID 3, NetworkConnect, outbound connection, beaconing
category: sysmon, command-and-control
attack: T1071
links: sysmon-1, sysmon-22, evt-5156, attack-c2-beaconing
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, network connections | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/network-connections.md

A program made or received a connection, with the program, both addresses and both ports.

A firewall sees that a PC talked to a strange address. This says which program did, and that is the difference between a browser and a burglar.

### Record
log: Sysmon log, event 3 | on the computer that connected
Image = C:\Program Files\Mozilla Firefox\firefox.exe ~ C:\Windows\System32\rundll32.exe | The program. ! It has no reason of its own to use the network.
DestinationIp = 198.51.100.20 ~ 203.0.113.44 | The other end. ! Nobody else in the company goes there.
DestinationPort = 443 | The port over there. 443 proves nothing. Everybody uses it.
DestinationHostname = www.example.com ~ - | A name for the address, looked up backwards. It is often empty or wrong. ! There is none.
Initiated = true | True means that this computer started it. False means that somebody connected to it.
User = CORP\r.lopez | Whose rights the program has.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Off by default. Turn it on with a NetworkConnect rule that lists programs or ports, and not everything.

### Check
- Look for programs that should be silent: rundll32, regsvr32, mshta, notepad, or anything in Temp.
- Look at the times. The same place every sixty seconds is a program that is waiting for orders.
- Take DestinationIp to your other computers, and to a reputation service.

### Normal
Browsers, Teams, OneDrive and updaters are nearly all of it. Leave those out by full path. Sysmon 22 has the name that was asked for, which is better than DestinationHostname.

### Queries
```powershell Windows' own tools that went to the internet (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=3; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Program=Split-Path $p[Image] -Leaf; To=$p[DestinationIp]; Port=$p[DestinationPort] }
  } | Where-Object { $_.Program -match '^(rundll32|regsvr32|mshta|powershell|wscript|cscript|certutil|msbuild)' -and $_.To -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|::1|fe80)' } |
  Group-Object Program, To, Port | Select-Object Count, Name
```
```kql Microsoft Sentinel, a steady beat to one address
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 3
| parse EventData with * 'Image">' Image '<' * 'DestinationIp">' To '<' * 'DestinationPort">' Port '<' *
| where not(ipv4_is_private(To))
| summarize Times = count(), Hours = dcount(bin(TimeGenerated, 1h)) by Computer, Image, To, Port
| where Hours >= 20 and Times between (200 .. 5000)
```

## sysmon-4
title: Sysmon 4 / 16: Sysmon stopped, started or was given new rules
ids: 4, 16
also: Sysmon service state changed, Sysmon config state changed, ServiceConfigurationChange, Sysmon stopped, Sysmon configuration changed
category: sysmon, defense-evasion
attack: T1685
links: sysmon-255, evt-1102, evt-7040, attack-log-clearing-and-defence-impairment
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, Sysmon's own events | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/operational-events.md

These are about Sysmon itself: its service stopped or started (4), or somebody gave it a new configuration (16).

An intruder with administrator rights can stop it, or give it rules that leave them out. Rules cannot hide these two events, so they are the last thing you will see.

### Record
log: Sysmon log, event 16 | on the computer
Configuration = C:\ProgramData\Sysmon\sysmonconfig.xml ~ C:\Windows\Temp\s.xml | The file or command that gave it new rules. ! Not where your rules are kept.
ConfigurationFileHash = SHA256=5B1E… ~ SHA256=E07A… | That file's fingerprint. ! It matches none of your versions.
UtcTime = 2026-12-18 09:14:03.112 | When.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Always, whatever your configuration says.

### Check
- Keep a list of the hashes of your own configurations, and compare.
- For a 4 that says Stopped, look for a restart. If there is none, somebody did it.
- An edit straight in the registry leaves no 16. Watch the key HKLM\SYSTEM\CurrentControlSet\Services\SysmonDrv\Parameters with event 13 or 4657.

### Normal
A Stopped and a Started for each restart, and one 16 on every computer whenever you send out new rules.

### Queries
```powershell Stops, starts and new rules (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=4,16} | Select-Object TimeCreated, Id, Message | Format-List
```
```kql Microsoft Sentinel, a set of rules that few computers have
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 16
| parse EventData with * 'Configuration">' File '<' * 'ConfigurationFileHash">' Hash '<' *
| summarize Computers = dcount(Computer), Example = any(Computer) by Hash, File
| order by Computers asc
```

## sysmon-5
title: Sysmon 5: A program ended
ids: 5
also: ProcessTerminate, process terminated, process ended, program stopped
category: sysmon, defense-evasion
attack: T1489
links: sysmon-1, evt-4689, evt-7031, attack-ransomware
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, programs that end | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/process-termination.md

A program finished, or was made to.

By itself it says little. Record it for a short list of programs that should never stop, such as your antivirus, backup and database, and each one becomes an alarm.

### Record
log: Sysmon log, event 5 | on the computer where it ran
Image = C:\Windows\System32\notepad.exe ~ C:\Program Files\Contoso Backup\agent.exe | The program that ended. ! It should run from start-up to shutdown.
ProcessGuid = {5e005301-7a10-676e-5a02-000000003c00} | The same number as in its event 1.
UtcTime = 2026-12-18 09:14:03.112 | When it ended. Take away the time of its event 1 for how long it lived.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Name the few programs that you care about in a ProcessTerminate rule. The rest is as busy as event 1.

### Check
- See what started in the ten seconds before: taskkill, net stop, sc or an unknown program.
- See whether it started again by itself. If not, start it, and ask why.
- Several at once means that somebody is clearing the way. Take the computer off the network.

### Normal
Updates stop and start these programs, usually within a minute, and a shutdown ends everything.

### Queries
```powershell How long did a program live? (as administrator)
$guid = '{5e005301-7a10-676e-5a02-000000003c00}'
$filter = "*[EventData[Data[@Name='ProcessGuid']='$guid'] and System[EventID=1 or EventID=5]]"
Get-WinEvent -LogName 'Microsoft-Windows-Sysmon/Operational' -FilterXPath $filter | Select-Object TimeCreated, Id
```
```xml Sysmon configuration for programs that must not stop
<ProcessTerminate onmatch="include">
  <Image condition="end with">MsMpEng.exe</Image>
  <Image condition="end with">sqlservr.exe</Image>
</ProcessTerminate>
```

## sysmon-6
title: Sysmon 6: A driver was loaded
ids: 6
also: DriverLoad, driver loaded, kernel driver, vulnerable driver, BYOVD, bring your own vulnerable driver, rootkit, LOLDrivers
category: sysmon, privilege-escalation, defense-evasion
attack: T1068, T1014, T1543.003
links: evt-3077, evt-7045, evt-4826, evt-5038, attack-bootkit
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, driver loading | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/driver-loading.md

A driver was loaded into the heart of Windows, where it can see and change everything, your security software included.

Intruders seldom write their own. They bring somebody else's, properly signed and with a known hole, and climb through that.

### Record
log: Sysmon log, event 6 | on the computer
ImageLoaded = C:\Windows\System32\drivers\tcpip.sys ~ C:\Users\Public\rt.sys | The driver's file. ! Drivers do not live there.
Signed = true ~ true | Whether it is signed at all. ! Signed, which is just what they needed.
Signature = Microsoft Windows ~ Old Motherboard Tools Ltd. | Who signed it. ! A company whose tool nobody here has installed.
SignatureStatus = Valid ~ Revoked | Whether the signature still holds. ! It has been withdrawn, usually because it was misused.
Hashes = SHA256=02E1… | Look this up in the LOLDrivers list of dangerous drivers.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Record all of them. A computer loads 10 to 50 in a day.

### Check
- Look at the folder, then at SignatureStatus, then look up the hash.
- Look for 7045 a second earlier, with "kernel mode driver" in it. That is how it was loaded.
- See whether your security software went quiet afterwards.

### Normal
The same list after every restart. New ones come with new hardware, VPN programs, games with anti-cheat, and updates.

### Queries
```powershell Drivers that Microsoft did not sign (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=6} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ File=$p[ImageLoaded]; By=$p[Signature]; State=$p[SignatureStatus] }
  } | Where-Object By -notlike 'Microsoft*' | Sort-Object File -Unique
```
```kql Microsoft Sentinel, drivers that only one computer has
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 6
| parse EventData with * 'ImageLoaded">' File '<' * 'Hashes">' Hashes '<' * 'Signature">' By '<' *
| summarize Computers = dcount(Computer), Example = any(Computer) by Hashes, File, By
| where Computers == 1
```

## sysmon-7
title: Sysmon 7: Image (DLL) loaded
ids: 7
also: Sysmon Image Loaded, Sysmon EventID 7, DLL Load, Unsigned DLL, T1574.002, DLL side-loading, DLL hijacking, ImageLoad
category: sysmon, defense-evasion, persistence
attack: T1574.001, T1129
links: sysmon-1, sysmon-11, sysmon-6, attack-dll-search-order-hijacking-and-side-loading
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, image loading | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/image-loading.md

A program loaded a library (a DLL): code in a separate file that then runs as part of it.

Put a false library beside a trusted program, and the trusted program will run it for you. In the list of programs there is nothing but a name that you know.

### Record
log: Sysmon log, event 7 | on the computer where it ran
Image = C:\Program Files\VideoLAN\VLC\vlc.exe ~ C:\Users\r.lopez\AppData\Roaming\vlc\vlc.exe | The program. ! The real one, but copied to a folder where it does not belong.
ImageLoaded = C:\Program Files\VideoLAN\VLC\libvlc.dll ~ C:\Users\r.lopez\AppData\Roaming\vlc\libvlc.dll | The library that it loaded. ! It has the right name, beside the copy.
Signed = true ~ false | Whether the library is signed. ! The real one is.
Signature = VideoLAN ~ - | Who signed it. ! Nobody.
SignatureStatus = Valid ~ Unavailable | Whether the signature holds. ! There is none to check.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Off by default. Turn it on with an ImageLoad rule for unsigned files, or for folders that people can write to.

### Check
- Look for a signed program with an unsigned library, both outside Program Files and Windows.
- Find when the library arrived, with Sysmon 11 and the same path.
- Compare the hash with the maker's own copy.

### Normal
Unsigned libraries are common in smaller products and in programs written in-house. A program loads hundreds, so never record all of them.

### Queries
```powershell Unsigned libraries from users' folders (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=7} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Program=$p[Image]; Library=$p[ImageLoaded]; Signed=$p[Signed] }
  } | Where-Object { $_.Signed -eq 'false' -and $_.Library -match '^C:\\(Users|ProgramData|Windows\\Temp)\\' } | Sort-Object Library -Unique
```
```xml Sysmon configuration for the folders people can write to
<ImageLoad onmatch="include">
  <Rule groupRelation="and">
    <ImageLoaded condition="begin with">C:\Users\</ImageLoaded>
    <Signed condition="is">false</Signed>
  </Rule>
</ImageLoad>
```

## sysmon-8
title: Sysmon 8: CreateRemoteThread
ids: 8
also: Sysmon CreateRemoteThread, Sysmon EventID 8, Remote Thread Injection, code injection, DLL injection
category: sysmon, defense-evasion, privilege-escalation
attack: T1055
links: sysmon-10, sysmon-25, sysmon-1, sysmon-7, attack-process-injection
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, remote threads | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/create-remote-thread.md

One program started something running inside another.

It is the plainest way to hide in a trusted program and to borrow its rights. Very little honest software needs it, so there are few of these to read.

### Record
log: Sysmon log, event 8 | on the computer where it ran
SourceImage = C:\Windows\System32\csrss.exe ~ C:\Users\Public\up.exe | Who did it. ! An unknown program.
TargetImage = C:\Windows\System32\cmd.exe ~ C:\Windows\explorer.exe | Who it was done to. ! The desktop, which every signed-in person has.
StartModule = C:\Windows\System32\kernel32.dll ~ - | The file that the code came from. ! None. The code is only in memory.
StartFunction = CtrlRoutine ~ - | The function that it began with. LoadLibraryA or LoadLibraryW means that it was told to load a library. ! Not known.
TargetProcessId = 5120 | The program to look at now.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Record all of them with a CreateRemoteThread rule, and leave out what you learn is normal.

### Check
- Look at StartModule. An empty one is the strongest sign.
- Look at what the target did next, in events 3 and 22 with its ProcessGuid.
- Look at both programs' owners. From a person's program into a SYSTEM one is somebody climbing.

### Normal
csrss.exe does it when you press Ctrl+C in a window. Debuggers, some antivirus and some accessibility tools do it too. Newer tools have ways round this event, so none does not mean safe.

### Queries
```powershell Threads that came from no file (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=8} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; From=$p[SourceImage]; Into=$p[TargetImage]; Module=$p[StartModule]; Function=$p[StartFunction] }
  } | Where-Object Module -in '-','',$null
```
```kql Microsoft Sentinel, who does this and to whom
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 8
| parse EventData with * 'SourceImage">' From '<' * 'TargetImage">' Into '<' * 'StartModule">' Module '<' *
| summarize Computers = dcount(Computer), Times = count() by From, Into, Module
| order by Computers asc
```

## sysmon-9
title: Sysmon 9: The disk was read directly
ids: 9
also: RawAccessRead, raw disk access, direct volume access, reading ntds.dit from disk, ninjacopy
category: sysmon, credential-access
attack: T1006, T1003.003
links: sysmon-1, attack-ntdsdit-theft, attack-sam-and-lsa-secrets-dumping, art-mft
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, raw reads | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/raw-access-read.md

A program read the disk itself, instead of asking Windows for a file.

That goes round every lock and permission. It is how somebody copies the file with every password in the company from a domain controller, while Windows is using it.

### Record
log: Sysmon log, event 9 | on the computer
Image = C:\Program Files\Contoso Backup\agent.exe ~ C:\Users\Public\nc.exe | The program that did it. ! Not a backup.
Device = \Device\HarddiskVolume3 | Which disk it read. It does not say which files, as there were none, only the disk.
ProcessGuid = {5e005301-7a10-676e-5a02-000000003c00} | Its event 1 has the same number, and the whole command.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Record all of them with a RawAccessRead rule. Most computers have none for days.

### Check
- Ask whether this program is a backup, disk or recovery tool that you own.
- On a domain controller, treat an unknown one as the theft of every password.
- Look at Sysmon 11 for what the same program wrote straight after. That is the copy.

### Normal
Backup, imaging, disk encryption and defragmenting tools, and Windows' own search and storage parts, each at its own time of day.

### Queries
```powershell Every program that read a disk directly (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=9} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Program=$p[Image]; Disk=$p[Device] }
  } | Group-Object Program, Disk | Sort-Object Count | Select-Object Count, Name
```

## sysmon-10
title: Sysmon 10: Process access (LSASS)
ids: 10
also: Sysmon Process Access, Sysmon EventID 10, LSASS Access, GrantedAccess, CallTrace, credential dumping, mimikatz
category: sysmon, credential-access
attack: T1003.001, T1055
links: sysmon-1, sysmon-8, evt-4703, evt-3077, attack-lsass-credential-dumping, attack-process-injection
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, process access | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/process-access.md

One program opened another, and this says what it asked to be allowed to do there.

It is most use for one program, lsass.exe, which keeps the passwords and tickets of everybody who is signed in. Anything that asks to read its memory needs a very good reason.

### Record
log: Sysmon log, event 10 | on the computer
SourceImage = C:\Windows\System32\Taskmgr.exe ~ C:\Users\Public\up.exe | Who opened it. ! An unknown program.
TargetImage = C:\Windows\System32\lsass.exe | What was opened.
GrantedAccess = 0x1000 ~ 0x1010 | What it may do there. 0x1000 is only asking its name and state. ! That, and reading its memory.
CallTrace = C:\Windows\SYSTEM32\ntdll.dll+9d4a4|… ~ …|UNKNOWN(000001F3A2B40021) | The code that asked, step by step. ! Part of it is not in any file.
SourceUser = CORP\j.smith ~ CORP\adm.wong | Whose rights it has. ! An administrator's, which it needs for this.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a ProcessAccess rule. Record it for lsass.exe only, or it will drown you.

### Values
What GrantedAccess can say
0x1000, 0x1400 | Asked for its name and state. Harmless.
0x1010 | That, and reading its memory. Mimikatz asks for this.
0x1438, 0x143a | Reading and writing. Mimikatz, again.
0x1fffff | Everything. ProcDump asks for this, and so do careless programs.

### Check
- Look for 0x10 in the mask. That is the right to read memory, and it is part of 0x1010, 0x1410, 0x1438 and 0x1fffff.
- Look for UNKNOWN, dbghelp.dll or dbgcore.dll in CallTrace.
- If it looks real, treat every account that was signed in to that computer as stolen.

### Normal
Antivirus and other security software read it all day. Learn their full paths, and leave them out together with their masks.

### Queries
```powershell Who read the memory of lsass.exe (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=10} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ From=$p[SourceImage]; To=$p[TargetImage]; Mask=$p[GrantedAccess] }
  } | Where-Object { $_.To -like '*\lsass.exe' -and ([Convert]::ToInt64($_.Mask, 16) -band 0x10) } |
  Group-Object From, Mask | Select-Object Count, Name
```
```xml Sysmon configuration for lsass.exe
<ProcessAccess onmatch="include">
  <TargetImage condition="is">C:\Windows\System32\lsass.exe</TargetImage>
</ProcessAccess>
```

## sysmon-11
title: Sysmon 11: A file was created
ids: 11
also: FileCreate, Sysmon File Create, Sysmon EventID 11, file dropped, new file, dropped file
category: sysmon, execution, persistence
attack: T1105, T1547.001
links: sysmon-15, sysmon-1, sysmon-23, sysmon-27, art-startup-folder, attack-startup-folder-persistence
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, file creation | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-create.md

A file was made, or an old one written over.

Tools have to arrive before they can run. Watch the few places where they land, such as the Startup folder, Temp and Public, and you see them before anybody clicks.

### Record
log: Sysmon log, event 11 | on the computer with the file
Image = C:\Windows\explorer.exe ~ C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE | The program that made it. ! Word makes documents, and not programs.
TargetFilename = C:\Users\r.lopez\Documents\notes.txt ~ C:\Users\r.lopez\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\upd.lnk | The file. ! Everything in this folder starts when the person signs in.
CreationUtcTime = 2026-12-18 09:14:03.112 | When it was made.
User = CORP\r.lopez | The account that it was running as.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Name the folders and kinds of file that you care about in a FileCreate rule. It does not include a hash.

### Check
- Read the ending and the folder together. A .exe, .dll, .ps1, .lnk or .iso in a place for documents is worth a look.
- See whether the file ran, in event 1 with the same path in Image.
- See where it came from, in event 15 for the same file.

### Normal
Browsers, updates and Office's own temporary files make thousands an hour. This is why you name folders.

### Queries
```powershell Files that will start by themselves (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=11} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Program=$p[Image]; File=$p[TargetFilename] }
  } | Where-Object File -match '\\Start Menu\\Programs\\Startup\\'
```
```kql Microsoft Sentinel, Office and browsers that leave programs behind
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 11
| parse EventData with * 'Image">' Image '<' * 'TargetFilename">' File '<' *
| where Image has_any ("WINWORD.EXE", "EXCEL.EXE", "OUTLOOK.EXE") and File matches regex @"(?i)\.(exe|dll|js|vbs|ps1|hta|lnk)$"
| project TimeGenerated, Computer, Image, File
```

## sysmon-13
title: Sysmon 12 / 13 / 14: The registry was changed
ids: 13, 12, 14
also: Sysmon Registry, Sysmon EventID 13, Registry Value Set, RegistryEvent, registry key created, registry key deleted, registry rename
category: sysmon, persistence, defense-evasion
attack: T1547.001, T1112
links: evt-4657, reg-run-keys, reg-winlogon, reg-services, reg-ifeo, attack-registry-run-key-persistence
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, registry events | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/registry-actions.md

A registry key was made or deleted (12), a value was set (13), or one of them was renamed (14).

Most ways to survive a restart end with one line in the registry. 13 catches that line as it is written, along with the program that wrote it.

### Record
log: Sysmon log, event 13 | on the computer
Image = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\reg.exe | The program that wrote it. ! Somebody used a command and not an installer.
TargetObject = HKLM\System\CurrentControlSet\Services\W32Time\Config\Status ~ HKU\S-1-5-21-…-1604\Software\Microsoft\Windows\CurrentVersion\Run\OneDriveSync | The key and the value. ! A Run key, which starts programs when somebody signs in.
Details = DWORD (0x00000001) ~ C:\Users\Public\ods.exe | What was written. ! Only sign-in programs belong here, and this one is in Public.
EventType = SetValue | 12 says CreateKey, DeleteKey or DeleteValue here, and 14 says RenameKey or RenameValue.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Name the keys that you care about in a RegistryEvent rule. Published configurations have a good list.

### Check
- Read Details as a command, and look at the file that it names.
- Look at who wrote it. reg.exe, powershell.exe and wscript.exe are more interesting than an installer.
- Remember that this has no old value. Event 4657 does, if you turned it on.

### Normal
Installers and updates write to Run and Services. HKLM, HKU and HKCR are Sysmon's short names for the longer ones that you see elsewhere.

### Queries
```powershell What was set to start by itself (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=13} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[Image]; Key=$p[TargetObject]; Value=$p[Details] }
  } | Where-Object Key -match 'CurrentVersion\\Run|Winlogon\\(Shell|Userinit)|Image File Execution Options'
```
```kql Microsoft Sentinel, new entries in the Run keys
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 13
| parse EventData with * 'Image">' By '<' * 'TargetObject">' Key '<' * 'Details">' Value '<' *
| where Key has "CurrentVersion\\Run"
| summarize Computers = dcount(Computer) by By, Key, Value
| order by Computers asc
```

## sysmon-15
title: Sysmon 15: File create stream hash (ADS / Mark-of-the-Web)
ids: 15
also: Sysmon ADS, Sysmon EventID 15, Alternate Data Stream, Mark of the Web, Zone.Identifier, FileCreateStreamHash, MOTW, HostUrl
category: sysmon, defense-evasion, initial-access
attack: T1564.004, T1553.005
links: sysmon-11, sysmon-1, art-lnk-jumplists, attack-drive-by-download
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, file streams | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-stream-creation-hash.md

A file was given a second part that is hidden from view, called a stream. Browsers use one to note where a download came from.

So for almost every download, this has the address that it came from. It also catches somebody who hides a program inside the stream of an innocent file.

### Record
log: Sysmon log, event 15 | on the computer with the file
Image = C:\Program Files\Google\Chrome\Application\chrome.exe ~ C:\Windows\System32\cmd.exe | The program that wrote it. ! A command and not a browser.
TargetFilename = C:\Users\m.chen\Downloads\invoice.zip:Zone.Identifier ~ C:\ProgramData\readme.txt:s.exe | The file, a colon and the stream. ! A program, hidden inside a text file.
Contents = [ZoneTransfer] ZoneId=3 HostUrl=https://files.example.net/invoice.zip ~ - | What the stream says, if it is short text. HostUrl is where the file came from. ! It is not text.
Hash = SHA256=77AF… | The fingerprint of the file itself.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a FileCreateStreamHash rule. Taking everything is fine on most computers.

### Values
What ZoneId can say
0 | This computer.
1 | The company's own network.
2 | A trusted site.
3 | The internet. This is the usual one.
4 | A site that is not trusted.

### Check
- Read HostUrl for a download that you are looking into. It is often the start of the story.
- Look for any stream that is not called Zone.Identifier.
- If a program came from the web but has no mark, ask how. Some archives and disk images lose it, which attackers like.

### Normal
One for each download. Office, Dropbox and Outlook use a few streams of their own.

### Queries
```powershell Where downloads came from (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=15} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; File=$p[TargetFilename]; From=[regex]::Match($p[Contents], 'HostUrl=(\S+)').Groups[1].Value }
  } | Where-Object From
```
```powershell Streams on the files in a folder, now
Get-ChildItem C:\ProgramData -File | Get-Item -Stream * | Where-Object Stream -notin ':$DATA','Zone.Identifier'
```

## sysmon-17
title: Sysmon 17 / 18: Named pipe created / connected
ids: 17, 18
also: Sysmon Named Pipe, Sysmon EventID 17, Named Pipe C2, PipeEvent, pipe connected, psexesvc, Cobalt Strike, msagent, SMB beacon
category: sysmon, command-and-control, lateral-movement
attack: T1021.002, T1570
links: sysmon-8, sysmon-1, evt-7045, evt-5140, attack-c2-beaconing, attack-smb-and-admin-share-lateral-movement
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, named pipes | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/named-pipes.md

A pipe is a private line between two programs, on one computer or two. 17 is the line being opened, and 18 is somebody picking up at the other end.

Attack tools use pipes to pass orders from one computer to the next, without going near the internet. Several of them forget to change the name that the pipe came with.

### Record
log: Sysmon log, event 17 | on the computer
PipeName = \mojo.7312.5520.1184390264 ~ \msagent_4f | The pipe's name. mojo is Chrome, talking to itself. ! What Cobalt Strike calls its pipes, unless somebody changes it.
Image = C:\Program Files\Google\Chrome\Application\chrome.exe ~ C:\Windows\System32\rundll32.exe | The program that opened it. ! It has no pipes of its own.
EventType = CreatePipe | 18 says ConnectPipe here.
ProcessGuid = {5e005301-7a10-676e-5a02-000000003c00} | Find event 1 with the same one, for the command.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a PipeEvent rule. Published configurations leave out the common ones, or name the known bad ones.

### Values
Names to know
\msagent_, \MSSE-, \postex_, \status_ | Cobalt Strike, as it comes.
\PSEXESVC | PsExec. Ask who used it.
\lsass, \samr, \svcctl, \srvsvc | Windows' own, for passwords, accounts, services and shares.
\mojo. | Chrome, Edge and apps built like them.

### Check
- Look for the names above, and for short random ones that you see on several computers.
- Look at Image. rundll32, regsvr32 or an unknown program that opens a pipe is worth following.
- For 18 with System in Image, the other end is on another computer. A 4624 at the same second says where.

### Normal
Browsers, SQL Server and Windows itself use them all day. Most names have a number in them that changes, so match the start.

### Queries
```powershell Names that attack tools are known for (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=17,18} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Pipe=$p[PipeName]; Program=$p[Image] }
  } | Where-Object Pipe -match '^\\(msagent_|MSSE-|postex_|status_|PSEXESVC|paexec|remcom)'
```
```kql Microsoft Sentinel, pipes that few computers have
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 17
| parse EventData with * 'PipeName">' Pipe '<' * 'Image">' Image '<' *
| extend Name = replace_regex(Pipe, @"\d+", "#")
| summarize Computers = dcount(Computer) by Name, Image
| where Computers <= 2
```

## sysmon-19
title: Sysmon 19 / 20 / 21: WMI event monitoring
ids: 19, 20, 21
also: Sysmon WMI, Sysmon EventID 19, WMI Filter Consumer Binding, WmiEvent, WmiEventFilter, WmiEventConsumer, WmiEventConsumerToFilter
category: sysmon, persistence, execution
attack: T1546.003
links: evt-wmi-5861, sysmon-1, persist-wmi, attack-wmi-event-subscription-persistence
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, WMI events | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/WMI-events.md

Somebody told WMI to do something whenever a certain thing happens. The trigger is 19, what to do is 20, and tying the two together is 21.

It is a favourite way to stay in: no file in Startup, no service and no task. All three events, close together, mean that one has just been set up.

### Record
log: Sysmon log, event 20 | on the computer
Name = "SCM Event Log Consumer" ~ "Updater" | The name that it was given. ! It could be anything.
Type = Event Log ~ Command Line | What kind of thing it does. Event Log only writes a line. ! It runs a command.
Destination = - ~ "powershell.exe -File C:\\Users\\Public\\u.ps1" | The command or script. ! A script in a folder that anybody can write to.
Operation = Created | Created, Modified or Deleted.
User = NT AUTHORITY\SYSTEM ~ CORP\adm.wong | Who set it up. ! A person.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a WmiEvent rule. Take everything, as there are very few.

### Values
What each number has in it
19 | The trigger: a name, and the Query that says what to wait for.
20 | What to do: a name, and the command in Destination.
21 | The link: which trigger goes with which action.

### Check
- In 20, look for Command Line or Script in Type, and read Destination.
- In 19, read Query. "Every 60 minutes" or "five minutes after start-up" is what attackers choose.
- Look at WMI-Activity 5861 as well. Sysmon only watches root\subscription, and it is possible to use another place.

### Normal
A few, when management software from Dell, HP or Microsoft is installed. Weeks may pass with none.

### Queries
```powershell All three, in order (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=19,20,21} | Sort-Object TimeCreated |
  Select-Object TimeCreated, Id, Message | Format-List
```
```kql Microsoft Sentinel, anything that runs a command
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 20
| parse EventData with * 'Name">' Name '<' * 'Type">' Type '<' * 'Destination">' Runs '<' *
| where Type in ("Command Line", "Script")
| project TimeGenerated, Computer, Name, Runs
```

## sysmon-22
title: Sysmon 22: DNS query
ids: 22
on: windows, network
also: Sysmon DNS, Sysmon EventID 22, DNS Query Logging, DnsQuery, name lookup, QueryName
category: sysmon, command-and-control
attack: T1071.004
links: sysmon-3, sysmon-1, attack-dns-tunnelling, attack-c2-beaconing, service-dns
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, DNS queries | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/dns-query.md

A program looked up a name, such as www.example.com. You get the name, the answer and the program.

The DNS server only knows which computer asked. Here you learn which program it was, and that turns a bad name on a list into a file that you can remove.

### Record
log: Sysmon log, event 22 | on the computer that asked
Image = C:\Program Files\Mozilla Firefox\firefox.exe ~ C:\Users\r.lopez\AppData\Local\Temp\inv.exe | The program. ! It was in an email this morning.
QueryName = www.example.com ~ a8f3k2q9z1x7.update-check.example | The name that it asked for. ! Random letters, under a name that sounds safe.
QueryStatus = 0 ~ 9003 | 0 is an answer, and 9003 means that there is no such name. ! It has tried forty like this, looking for one that exists.
QueryResults = ::ffff:198.51.100.20; ~ - | The answer. The ::ffff: in front means nothing. ! None.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a DnsQuery rule and Windows 8.1 or later. Leave out the names that everybody uses.

### Check
- Look for programs that should not need names at all, and for long or random names.
- Count 9003 for each program. Dozens means that it is guessing at names until one works.
- Look for event 3 from the same program a moment later, to see whether it connected.

### Normal
Very many from browsers. A program that talks to DNS by itself, as some browsers and some malware do, does not appear here.

### Queries
```powershell Programs that ask for names which do not exist (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=22; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Program=$p[Image]; Name=$p[QueryName]; Status=$p[QueryStatus] }
  } | Where-Object Status -eq '9003' | Group-Object Program | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, many long names under one domain
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID == 22
| parse EventData with * 'QueryName">' Name '<' * 'Image">' Image '<' *
| extend Parts = split(Name, "."), Domain = strcat(split(Name, ".")[-2], ".", split(Name, ".")[-1])
| where strlen(tostring(Parts[0])) >= 25
| summarize Names = dcount(Name) by Computer, Image, Domain
| where Names >= 50
```

## sysmon-23
title: Sysmon 23 / 26: A file was deleted
ids: 23, 26
also: FileDelete, FileDeleteDetected, file deleted, ArchiveDirectory, deleted file archived, ransomware deletion
category: sysmon, impact, defense-evasion
attack: T1070.004, T1485
links: sysmon-11, sysmon-27, evt-4663, attack-ransomware, attack-wiper-and-destructive-malware
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, file deletion | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-delete.md
source: TrustedSec, deletion without a copy | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file_delete_detected.md

A program deleted a file. With 23, Sysmon keeps a copy. With 26, it only makes a note.

People tidy up their tools when they have finished. If you asked for 23 on programs and scripts, you still have the tool, and can find out what it was.

### Record
log: Sysmon log, event 23 | on the computer that had the file
Image = C:\Windows\System32\msiexec.exe ~ C:\Windows\System32\cmd.exe | The program that deleted it. ! A command, just after the file ran.
TargetFilename = C:\Windows\Installer\MSI4F1.tmp ~ C:\Users\Public\up.exe | What was deleted. ! It was there for less than a minute.
Hashes = SHA256=C41B… ~ SHA256=9D77… | Its fingerprint. The copy has this as its name. ! Nobody has seen it before.
IsExecutable = true | Whether it was a program.
Archived = true | Whether there is a copy. Only 23 has this.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs a FileDelete or FileDeleteDetected rule. Copies go to C:\Sysmon, unless you choose another folder, and nobody clears it for you.

### Check
- For one program, get the copy from the archive folder and look it up by its hash.
- For many documents in a minute, from one program, act now. That is ransomware or a wiper.
- Look at event 1 for the command that did the deleting.

### Normal
Installers, updates and browsers delete all day. Keep 23 for programs and scripts in people's folders, and use 26 for documents.

### Queries
```powershell Programs that were deleted, and kept (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=23} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[Image]; File=$p[TargetFilename]; Hash=$p[Hashes]; Program=$p[IsExecutable] }
  } | Where-Object Program -eq 'true'
```
```kql Microsoft Sentinel, one program that deletes many files
Event
| where Source == "Microsoft-Windows-Sysmon" and EventID in (23, 26)
| parse EventData with * 'Image">' Image '<' * 'TargetFilename">' File '<' *
| summarize Files = dcount(File) by Computer, Image, bin(TimeGenerated, 1m)
| where Files >= 100
```

## sysmon-24
title: Sysmon 24: Something was copied to the clipboard
ids: 24
also: ClipboardChange, clipboard capture, copy and paste, clipboard monitoring, rdpclip
category: sysmon, collection
attack: T1115
links: sysmon-1, rdp-21, attack-rdp-abuse-and-session-hijacking
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, clipboard capture | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/clipboard-capture.md

Text was copied, and Sysmon kept it. The record has a fingerprint, and the text itself goes into a protected folder.

On a server that people reach by Remote Desktop, it shows what a visitor pasted. On anybody's own PC it will collect their passwords and private messages, so think hard before you turn it on, and tell people.

### Record
log: Sysmon log, event 24 | on the computer
Image = C:\Windows\explorer.exe ~ C:\Windows\System32\rdpclip.exe | The program that it came from. ! Remote Desktop's own clipboard, so it came from the visitor's computer.
Session = 1 ~ 3 | Which session. 1 is usually the person at the screen. ! Somebody who came in from outside.
ClientInfo = user: CORP\j.smith ~ user: CORP\adm.wong ip: 10.0.4.57 hostname: WS-0412 | Who, and from where. ! An administrator's account, from an ordinary PC.
Hashes = SHA256=1B9F… | The text's fingerprint, which is also the name of the file that holds it.
Archived = true | Whether the text was kept.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Off by default. Turn on CaptureClipboard and a ClipboardChange rule only on servers that need it, and after asking whoever looks after privacy where you work.

### Check
- Look at ClientInfo for sessions from places that you do not expect.
- Read the text only if you have a reason that you could write down. Only SYSTEM can open the folder.
- Copy what you need for the case, and delete the rest.

### Normal
Everything that everybody copies. On a jump server, that is mostly commands.

### Queries
```powershell What came in over Remote Desktop, and from whom (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=24} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Program=$p[Image]; Who=$p[ClientInfo]; Hash=$p[Hashes] }
  } | Where-Object Program -like '*\rdpclip.exe'
```

## sysmon-25
title: Sysmon 25: Process tampering
ids: 25
also: ProcessTampering, process image change, process hollowing, herpaderping, Image is replaced
category: sysmon, defense-evasion
attack: T1055.012
links: sysmon-1, sysmon-3, sysmon-10, attack-process-injection, ref-windows-sysmon-architecture-configuration-and-event-model
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, process tampering | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/process-tampering.md
source: Sigma, process hollowing | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_tampering/proc_tampering_susp_process_hollowing.yml
source: MITRE ATT&CK, Process Hollowing | https://attack.mitre.org/techniques/T1055/012/

The code of a running program no longer matches the file it was started from.

It is a way to hide. The intruder starts a trusted program, empties it, and runs their own code inside, so a list of running programs still shows the trusted name. The event is rare enough to look at each one.

### Record
log: Sysmon log, event 25 | on the PC
Image = C:\Program Files\Google\Chrome\Application\chrome.exe ~ C:\Windows\System32\svchost.exe | The program whose code changed. ! Part of Windows, and a favourite place to hide.
Type = Image is locked for access ~ Image is replaced | What Sysmon saw. ! Other code is running in its place.
ProcessId = 7312 ~ 5188 | The program's number, in decimal. ! Look at this one while it is still running.
ProcessGuid = {5e005301-7a10-676e-5a02-000000003c00} | Sysmon's own number for it. Every other Sysmon event about this program has the same one.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Needs Sysmon 13 or later, with a ProcessTampering rule in its configuration.

### Values
What Type can say
Image is replaced | The code in memory is not the code in the file. This is the serious one.
Image is locked for access | Something was holding the file. It can be security software at work.

### Check
- Find event 1 with the same ProcessGuid, and read its command line and what started it.
- Find event 3 with the same ProcessGuid, to see where it connected.
- On a server, treat it as an attack until you can explain it. Servers should hardly ever show one.

### Normal
Browsers, their updaters and apps built like a browser (Slack, Teams, VS Code) cause most of them. Leave those out by full path, never by name alone. Some kinds of hollowing leave no event 25, so an empty search proves nothing.

### Queries
```powershell Programs whose code was replaced (as administrator)
$filter = "*[System[EventID=25] and EventData[Data[@Name='Type']='Image is replaced']]"
Get-WinEvent -LogName 'Microsoft-Windows-Sysmon/Operational' -FilterXPath $filter |
  Select-Object TimeCreated, Message | Format-List
```
```xml Sysmon configuration that records all of them
<ProcessTampering onmatch="exclude">
</ProcessTampering>
```

## sysmon-27
title: Sysmon 27 / 28 / 29: A new program file was blocked or noticed
ids: 27, 28, 29
also: FileBlockExecutable, FileBlockShredding, FileExecutableDetected, file block, SDelete, executable created, Sysmon blocking
category: sysmon, execution, defense-evasion
attack: T1105, T1070.004
links: sysmon-11, sysmon-23, attack-malicious-documents-and-macros, evt-applocker-8004
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, blocking new programs | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-block-exe.md
source: TrustedSec, blocking shredding | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/file-blockshredding.md

Sysmon stopped a program file from being saved (27), stopped a file from being shredded (28), or only noted a new program file (29).

It looks at what is inside the file and not at its name, so a program that calls itself holiday.jpg is still seen for what it is.

### Record
log: Sysmon log, event 27 | on the computer
Image = C:\Windows\System32\msiexec.exe ~ C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE | The program that tried. ! A document should never write a program.
TargetFilename = C:\Users\m.chen\AppData\Local\Temp\setup.exe ~ C:\Users\r.lopez\AppData\Local\Temp\holiday.jpg | The file. ! The name says picture, and the inside says program.
Hashes = SHA256=5F20… ~ SHA256=B3C9… | Its fingerprint. ! It is worth looking up.
User = CORP\m.chen ~ CORP\r.lopez | Whose rights the program had. ! The person who opened the document.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Nothing is blocked until you write a rule. 27 needs Sysmon 14 or later, 28 needs 14.1 and 29 needs 15.

### Values
What each number means
27 | A program file was not allowed to be saved.
28 | A file was not allowed to be overwritten before it was deleted.
29 | A program file was saved, and this is only a note of it.

### Check
- Look at Image. Office, PDF readers, mshta and script hosts have no reason to write a program.
- After a 27, see whether the same thing was tried in another folder. Then 11 or 29 may show that it worked.
- After a 28, keep the file. Somebody wanted it gone for good.

### Normal
Nothing at all until you write rules. Begin with 29 for a few weeks to see who saves programs, and then block the ones that never should. The person sees no message when Sysmon blocks something.

### Queries
```powershell What was blocked (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=27,28} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; By=$p[Image]; File=$p[TargetFilename]; Hash=$p[Hashes] }
  }
```
```xml Sysmon configuration that stops Office from saving programs
<FileBlockExecutable onmatch="include">
  <Image condition="end with">WINWORD.EXE</Image>
  <Image condition="end with">EXCEL.EXE</Image>
  <Image condition="end with">POWERPNT.EXE</Image>
</FileBlockExecutable>
```

## sysmon-255
title: Sysmon 255: Sysmon itself has a problem
ids: 255
also: Sysmon error, Sysmon failure, Error report, driver unloaded, events dropped
category: sysmon, defense-evasion
attack: T1685
links: sysmon-4, evt-1102, attack-log-clearing-and-defence-impairment
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: TrustedSec, Sysmon's own events | https://github.com/trustedsec/SysmonCommunityGuide/blob/master/chapters/operational-events.md
source: sysmon-modular, events dropped when the queue is full | https://github.com/olafhartong/sysmon-modular/issues/198

Something went wrong inside Sysmon, so it may be missing things.

It is usually a very busy computer. It can also mean that somebody has unloaded its driver, or broken its rules on purpose, and Sysmon can no longer see.

### Record
log: Sysmon log, event 255 | on the computer
ID = QUEUE ~ DriverCommunication | Which part failed. ! It has lost touch with its driver, which is what does the watching.
Description = Events dropped from driver queue: ProcessAccess:14 ~ Failed to retrieve events | What happened. ! Nothing is coming in.
UtcTime = 2026-12-18 09:14:03.112 | When.

### Logged
Microsoft-Windows-Sysmon/Operational | Microsoft-Windows-Sysmon
Always, whatever your configuration says.

### Check
- See whether other Sysmon events are still being written. If they stopped at the same moment, treat it as an attack.
- Run "fltmc" as administrator, and look for SysmonDrv in the list. If it is not there, somebody took it out.
- For a full queue, make your rules narrower. ProcessAccess and ImageLoad are the usual cause.

### Normal
A few on busy servers. The same one on many computers after a change is a mistake in your configuration.

### Queries
```powershell What went wrong, and how often (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=255} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Part=$p[ID]; What=$p[Description] }
  } | Group-Object Part, What | Sort-Object Count -Descending | Select-Object Count, Name
```
