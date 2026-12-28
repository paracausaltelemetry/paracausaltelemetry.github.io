# Traces that Windows keeps

reviewed: 2026-12-28

## art-prefetch
title: Prefetch: which programs ran, and when
also: PF Files, Evidence of Execution, .pf, PECmd
links: evt-4688, sysmon-1, art-amcache, art-shimcache, art-userassist, art-mft
source: libscca, the Prefetch file format | https://github.com/libyal/libscca/blob/main/documentation/Windows%20Prefetch%20File%20(PF)%20format.asciidoc
source: PECmd, the usual reader | https://github.com/EricZimmerman/PECmd
source: Velociraptor, collecting Prefetch | https://docs.velociraptor.app/artifact_references/pages/windows.forensics.prefetch/

Windows writes a small file about each program that starts, so that it can load the program faster next time. The file stays when the program is deleted.

It answers three questions at once: what ran, how many times, and when. Few other traces on a computer say all three so clearly.

### Inside
title: One Prefetch file, read with PECmd (shortened).
{1:C:\Windows\Prefetch\RCLONE.EXE-5B1C0A7E.pf}
Executable name: RCLONE.EXE
{2:Hash: 5B1C0A7E}
{3:Run count: 2}
{4:Last run: 2026-12-03 02:41:18}
{4:Other run times: 2026-12-02 23:10:52}
Files referenced: 38
{5:07: ...\PERFLOGS\RCLONE.EXE}
{6:31: ...\PERFLOGS\RCLONE.CONF}

1. The file's name
The program's name, then a code. The name is cut at 29 letters.

2. The code
It is worked out from where the program was. The same name with two codes means two folders (or, for a few Windows programs, two ways of starting).

3. How many times
This counts starts and not people. It does not say who.

4. When
The last eight starts are kept, in UTC. On older versions of Windows it is only the last one.

5. Where it was
PerfLogs is a folder that most people never open, and an odd home for a copying tool.

6. What else it opened
These are files used in the first seconds. Here, the settings file says where the data was going, so look for that next.

### Check
- Sort by last run and read the hour around the incident.
- For anything odd, read the list of files it used. It often names a folder you have not looked in yet.
- See when the .pf file itself was made. That is close to the first time the program ran from there.

### Commands
```powershell The newest files, as an administrator
Get-ChildItem C:\Windows\Prefetch\*.pf | Sort-Object LastWriteTime -Descending |
  Select-Object -First 30 LastWriteTime, CreationTime, Name
```
```powershell Read them all into a table
PECmd.exe -d C:\Windows\Prefetch --csv C:\Cases\out
```
```powershell Is it turned on? 0 means off
(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management\PrefetchParameters').EnablePrefetcher
```

### Mistakes
- Taking an empty folder to mean that nothing ran. It may be switched off, or somebody may have emptied it.
- Running your own tools on the computer first. Each one adds a file, and old ones are dropped to make room.
- Expecting a user name. Get that from UserAssist, BAM or the logs.

### Find
The files | C:\Windows\Prefetch\ | Windows | path | One for each program and place.

## art-amcache
title: Amcache: programs that were on the disk, with their SHA-1
also: Amcache Hive, Amcache.hve, RecentFileCache, AmcacheParser
links: art-shimcache, art-prefetch, artefact-windows-credential-manager-and-vault, ref-windows-sigcheck-and-signature-trust
source: AmcacheParser, the usual reader | https://github.com/EricZimmerman/AmcacheParser
source: Velociraptor, collecting Amcache | https://docs.velociraptor.app/artifact_references/pages/windows.detection.amcache/
source: The DFIR Spot, what Amcache can and cannot show | https://www.thedfirspot.com/post/evidence-of-program-existence-amcache

Amcache is a registry file where Windows notes the programs and drivers it has come across. It uses the list to work out what will still run after an upgrade.

Its value is the fingerprint. When a tool has been deleted, its SHA-1 may still be here, and you can look that up.

### Inside
title: One line of AmcacheParser's file list, turned on its side.
{1:FileKeyLastWriteTimestamp}  2026-12-03 02:39:55
{2:FullPath}                   c:\perflogs\rclone.exe
{3:SHA1}                       2f1c9e0b7a5d4c3e8b6a19f0d2c4e6a8b0d1f3e5
{4:LinkDate}                   2026-08-14 10:02:31
{5:ProductName}                Rclone
{6:IsOsComponent}              False

1. When this was written
It is when Windows made the note. It is not when the program ran.

2. Where it was
The file may have gone since, or been moved.

3. The fingerprint
Search for it in threat reports and in your other computers. (This one is made up.)

4. When it was built
This comes from inside the program, and whoever built it can write any date.

5. What it says it is
Also from inside. A renamed tool often still gives its real name here.

6. Part of Windows?
False means it came from somebody else.

### Check
- Look up the fingerprint first. A match saves hours.
- Compare the product name with the file name. "svchost.exe" by "Rclone" has been renamed.
- Prove that it ran with something else, such as Prefetch or event 4688.

### Commands
```powershell Read a copy of the file
AmcacheParser.exe -f C:\Cases\Amcache.hve -i --csv C:\Cases\out
```
```kql The same fingerprint anywhere else, in Defender
DeviceFileEvents
| where Timestamp > ago(30d)
| where SHA1 == "2f1c9e0b7a5d4c3e8b6a19f0d2c4e6a8b0d1f3e5"
| project Timestamp, DeviceName, FolderPath, InitiatingProcessFileName
```

### Mistakes
- Saying "it ran". A scheduled task looks through folders such as Program Files and the desktop, and notes programs that nobody has ever opened.
- Quoting the time as the time of the attack. It can be the time that the task came round.
- Copying only the .hve file. Take the .LOG1 and .LOG2 files next to it, as the newest changes may be there.

### Find
The file | C:\Windows\AppCompat\Programs\Amcache.hve | Windows | path | Windows holds it open, so you need a collection tool.

## art-shimcache
title: Shimcache: a list of programs that Windows has seen
also: AppCompatCache, Application Compatibility Cache, AppCompatCacheParser
links: art-amcache, art-prefetch, artefact-system-hive-and-boot-key-material
source: Mandiant, Caching Out | https://cloud.google.com/blog/topics/threat-intelligence/caching-out-the-val/
source: nullsec, AppCompatCache on Windows 10 and 11 | https://nullsec.us/windows-10-11-appcompatcache-deep-dive/
source: Windows Registry knowledge base, the format | https://winreg-kb.readthedocs.io/en/latest/sources/system-keys/Application-compatibility-cache.html
source: Magnet Forensics, Shimcache and Amcache compared | https://www.magnetforensics.com/blog/shimcache-vs-amcache-key-windows-forensic-artifacts/

Before Windows runs a program, it checks whether that program needs help to work on this version. Shimcache is the list of its answers.

The list is in order, newest first, and holds full paths. It is good for showing that a file was on this computer, in this folder, even if every copy has been removed.

### Inside
title: Three neighbours in the list, read with AppCompatCacheParser.
columns: yes
{1:Pos}  {2:LastModifiedTimeUTC}   {3:Path}                             {4:Executed}
12   2026-11-20 09:14:02   C:\Windows\System32\net.exe      Yes
13   {5:2019-02-07 16:40:00}   C:\Users\Public\ns.exe           Yes
14   2026-11-20 09:14:02   C:\Windows\System32\whoami.exe   Yes

1. The position
0 is the newest. These three were noted one after another, so they probably belong together.

2. A time that misleads
It is when the file was last changed, according to the disk. It says nothing about when it was used.

3. The whole path
Files on USB sticks and network shares are listed too.

4. Did it run?
Worked out from the last four bytes of the entry. It is new knowledge about Windows 10 and 11, so back it up with another trace.

5. An old date
The file was built or copied with its old date. It tells you nothing about when it reached this computer.

### Check
- Read the neighbours of anything you find. The order can be worth more than the times.
- Compare the file's date with the one on the disk, if it is still there. A different date is a different file.
- Look in the older control sets and in backups of the SYSTEM hive for entries that have since dropped off.

### Commands
```powershell Read a copy of the SYSTEM hive
AppCompatCacheParser.exe -f C:\Cases\SYSTEM --csv C:\Cases\out
```

### Mistakes
- Reading the time as when the program ran. This is the mistake most often made with this list.
- Looking for today's activity on a computer that is still on. The list is kept in memory, and only saved as Windows shuts down.
- Treating a line as proof on Windows 7, 8 or Server 2012. There, just opening a folder could add the programs in it.

### Find
The list | HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\AppCompatCache | Windows | registry | One long binary value.

## art-srum
title: SRUM: how much each program sent, hour by hour
also: System Resource Usage Monitor, SRUDB, SrumECmd
links: attack-data-exfiltration, ref-windows-tcpview, sysmon-3, art-prefetch
source: Elcomsoft, analysing the SRUM database | https://blog.elcomsoft.com/2025/08/analyzing-the-windows-srum-database/
source: SrumECmd, the usual reader | https://github.com/EricZimmerman/Srum
source: Velociraptor, collecting SRUM | https://docs.velociraptor.app/artifact_references/pages/windows.forensics.srum/

SRUM is a small database where Windows notes what each program uses. For every program and person, that includes how much was sent and received.

It is one of the few places on a computer that remembers amounts. If nobody was recording the network, this may be the only way to say how much left.

### Inside
title: Rows from SrumECmd's NetworkUsages table.
columns: yes
{1:Timestamp}            {2:ExeInfo}                                     {3:UserName}   {4:BytesReceived}  {5:BytesSent}
2026-12-03 01:58:00  \device\harddiskvolume3\...\msedge.exe      sam        48210344       2210877
2026-12-03 02:59:00  \device\harddiskvolume3\perflogs\rclone.exe svc-backup 91022113       {6:38654705664}

1. When the row was saved
The traffic happened at some point before this time. SRUM adds up a stretch and then writes one row.

2. The program
A full path, so a renamed copy or an odd folder shows.

3. Whose it was
Stored as a number. The SOFTWARE hive turns it into a name, so collect that as well.

4. Received
Replies count here, even when the program is only sending.

5. Sent
In bytes. Divide by 1,073,741,824 for gigabytes.

6. The answer
36 GB in one stretch, from a tool that copies files to cloud storage.

### Check
- Sort by bytes sent, and explain each of the top five programs.
- Add up every row for one program. A slow copy is spread over many rows.
- Compare the total with your firewall's figures, if you have them.

### Commands
```powershell Read a copy, with names filled in
SrumECmd.exe -f C:\Cases\SRUDB.dat -r C:\Cases\SOFTWARE --csv C:\Cases\out
```

### Mistakes
- Waiting. It normally keeps 30 days, and trims the oldest as it goes.
- Reading a row's time as an exact moment. It is the end of a period.
- Expecting to see where the data went. This table has amounts, not addresses.

### Find
The database | C:\Windows\System32\sru\SRUDB.dat | Windows | path | In use while Windows runs. Collect the whole folder.
Names for the numbers | C:\Windows\System32\config\SOFTWARE | Windows | path | Needed for people and wireless networks.

## art-lnk-jumplists
title: Shortcuts and Jump Lists: files that somebody opened
also: LNK Files, Shortcut Files, Jump Lists, Recent Files, LECmd, JLECmd, automaticDestinations
links: art-shellbags, sysmon-11, evt-6416, attack-phishing
source: Microsoft, the shortcut format | https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-shllink/16cb4ca1-9339-4d0c-a68d-bf1d6cc0f943
source: Microsoft, the tracker block in a shortcut | https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-shllink/df8e3748-fba5-4524-968a-f72be06d71fc
source: LECmd, a shortcut reader | https://github.com/EricZimmerman/LECmd
source: Velociraptor, collecting Jump Lists | https://docs.velociraptor.app/artifact_references/pages/windows.forensics.jumplists/

When you open a document, Windows makes a shortcut to it in your Recent folder. Jump Lists are the same thing kept for each program: right-click one on the taskbar and you see them.

A shortcut remembers a lot about its target: the path, the size, the dates and the disk it was on. It goes on remembering when the file, or the USB stick, has gone.

### Inside
title: One shortcut from a Recent folder, read with LECmd (shortened).
Source file: C:\Users\sam\AppData\Roaming\Microsoft\Windows\Recent\Payroll.xlsx.lnk
  {1:Source created:}  2026-12-01 17:20:09
  {2:Source modified:} 2026-12-02 08:55:41
  {3:Target modified:} 2026-11-30 12:01:17
Drive type: {4:Removable storage media (Floppy, USB)}
Volume serial number: {5:7C2A19E4}
Local path: E:\Payroll.xlsx
Machine ID: {6:lab-pc07}

1. First opened
When the shortcut was made is about when Sam first opened a file with this name.

2. Last opened
Windows changes the same shortcut each time.

3. The file itself
These dates were copied from the file. They are not when it was opened.

4. What it was on
A USB stick. For a share, you would see the server's name.

5. Which stick
Changes when a disk is formatted. Match it with the USB records to find the real one.

6. Which computer
The computer that the file was on when the shortcut was made. A shortcut that arrived by email may show its maker's.

### Check
- Look for files you know were taken, then for archives (.zip, .7z, .rar) made around the same time.
- Note every drive that is not C:, and every server name.
- If a shortcut came from outside, read its target and its arguments, and do not open it.

### Commands
```powershell Read every shortcut in one profile
LECmd.exe -d C:\Users\sam\AppData\Roaming\Microsoft\Windows\Recent --csv C:\Cases\out
```
```powershell Read the Jump Lists beside them
JLECmd.exe -d C:\Users\sam\AppData\Roaming\Microsoft\Windows\Recent --csv C:\Cases\out
```

### Mistakes
- Saying that a file was read or copied. The shortcut only shows that it was opened.
- Forgetting that these belong to one profile. Somebody using Sam's account leaves them in Sam's name.

### Find
Shortcuts | %APPDATA%\Microsoft\Windows\Recent\ | Windows | path | One for each file name.
Jump Lists | %APPDATA%\Microsoft\Windows\Recent\AutomaticDestinations\ | Windows | path | One file for each program.

## art-shellbags
title: ShellBags: folders that somebody looked in
also: Folder Access History, BagMRU, SBECmd, UsrClass.dat
links: art-lnk-jumplists, art-mft, evt-5140, evt-6416
source: Velociraptor, collecting ShellBags | https://docs.velociraptor.app/artifact_references/pages/windows.forensics.shellbags/
source: Magnet Forensics, analysing ShellBags | https://www.magnetforensics.com/blog/forensic-analysis-of-windows-shellbags/

File Explorer remembers how you like each folder: the size of the icons, how they are sorted. To do that, it has to keep a list of every folder you have opened.

The list includes USB sticks, network shares and folders that no longer exist. It is good evidence that somebody knew a place was there.

### Inside
title: A few rows from SBECmd, as a tree.
columns: yes
{1:Desktop}
  My Computer
    C:\Finance\2026
    {2:E:\}                          {3:first 2026-12-01 17:19:30}
      {4:to send}                    last  2026-12-01 17:24:02
  Network
    {5:\\files01\HR}                 last  2026-12-01 17:11:48

1. The top
Everything in Explorer hangs off the desktop, so the tree starts there.

2. A drive that is not here now
A letter that this computer does not normally have. Match it with the USB records.

3. When
SBECmd works these out from the times of the registry keys, so not every folder gets one.

4. A folder on that drive
Its name is kept, and the files in it are not.

5. A share
Somebody opened it by hand. A program reading it would leave nothing here.

### Check
- Look for places this person has no reason to be in, such as another team's share.
- Line the times up with the shortcuts in Recent. The two together show the folder and then the file.
- Compare with the disk. A folder that is only in this list has been removed.

### Commands
```powershell Read every profile on a mounted copy of the disk
SBECmd.exe -d D:\Users --csv C:\Cases\out
```

### Mistakes
- Expecting to see work done at a command line. Only Explorer, and the Open and Save windows, add to the list.
- Naming a file. These are folders, plus a few things such as .zip files that Explorer opens like one.
- Reading one hive. Most entries are in UsrClass.dat, and some are in NTUSER.DAT.

### Find
Most of the list | %LOCALAPPDATA%\Microsoft\Windows\UsrClass.dat | Windows | path | See Local Settings\Software\Microsoft\Windows\Shell\BagMRU.
The rest | HKCU\Software\Microsoft\Windows\Shell\BagMRU | Windows | registry | In NTUSER.DAT.

## art-userassist
title: UserAssist and BAM: who ran what
also: UserAssist, BAM, DAM, Background Activity Moderator, ROT13
links: art-prefetch, evt-4688, evt-4624, ref-windows-windows-event-logs-and-audit-policy
source: Windows Registry knowledge base, User Assist | https://winreg-kb.readthedocs.io/en/latest/sources/explorer-keys/User-assist.html
source: Windows Registry knowledge base, BAM | https://winreg-kb.readthedocs.io/en/latest/sources/system-keys/Background-activity-moderator.html
source: Velociraptor, collecting UserAssist | https://docs.velociraptor.app/artifact_references/pages/windows.registry.userassist/
source: Magnet Forensics, UserAssist | https://www.magnetforensics.com/blog/artifact-profile-userassist/

These are two short lists in the registry, each kept for one person. UserAssist counts programs that were opened from the desktop. BAM keeps the last time each program ran.

Most traces of a program say what and when. These two add who.

### Inside
title: The same program in both lists.
columns: yes
HKCU\...\Explorer\UserAssist\{1:CEBFF5CD-ACE2-4F4F-9178-9926F41749EA}\Count
    {2:P:\CresYbtf\apfpna.rkr}
    decoded: C:\PerfLogs\ncscan.exe   {3:run count 3}   last 2026-12-02 22:51:07
HKLM\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings\{4:S-1-5-21-...-1104}
    {5:\Device\HarddiskVolume3\PerfLogs\ncscan.exe}
    {6:first 8 bytes: 2026-12-02 22:51:09}

1. Which list
This one is for programs. F4E57C4B-2036-45F0-A9AB-443BCFE33D9F is for shortcuts.

2. A name in disguise
Each letter has been moved 13 places (ROT13). It is not secret, and any reader turns it back.

3. How often
Three times, by somebody using a mouse and windows.

4. Whose list
BAM is in one place for everybody, with a key for each person's number.

5. The program
The disk is given by its device name. HarddiskVolume3 is often C:.

6. The last time it ran
Only the last. An earlier run is written over.

### Check
- Turn the person's number into a name, and check who was signed in at that time.
- Compare the two times. A program that is only in BAM was probably started by another program, or typed.
- Look for tools that the person's job does not need.

### Commands
```powershell BAM, for everybody, as an administrator
$bam = 'HKLM:\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings'
Get-ChildItem $bam | ForEach-Object {
  $sid = $_.PSChildName
  foreach ($name in $_.Property | Where-Object { $_ -like '\Device\*' }) {
    [pscustomobject]@{ User = $sid; LastRun = [DateTime]::FromFileTimeUtc([BitConverter]::ToInt64($_.GetValue($name), 0)); Program = $name }
  }
} | Sort-Object LastRun -Descending
```

### Mistakes
- Looking for commands in UserAssist. Programs started from a command window do not appear in it.
- Trusting its focus time. The people who write the readers warn that it is not reliable.
- Looking for BAM on an old computer. It arrived with Windows 10 version 1709.

### Find
UserAssist | HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\UserAssist | Windows | registry | In each person's NTUSER.DAT.
BAM | HKLM\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings | Windows | registry | Older versions leave out "State".

## art-scheduled-tasks
title: Scheduled task files: the task itself, on disk and in the registry
also: Task Files, Scheduled Task XML, Tasks Folder, TaskCache, Tarrask
attack: T1053.005
links: evt-4698, evt-task-106, evt-4699, attack-scheduled-task-persistence, persist-overview
source: Microsoft, the Tarrask malware hid its tasks | https://www.microsoft.com/en-us/security/blog/2022/04/12/tarrask-malware-uses-scheduled-tasks-for-defense-evasion/
source: Microsoft, the task file's schema | https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema
source: MITRE ATT&CK, Scheduled Task | https://attack.mitre.org/techniques/T1053/005/

Every task is kept twice: as a small XML file, and as a set of registry keys called TaskCache. Task Scheduler reads the registry copy.

If the log that recorded the task has been cleared, both copies are still here. If the two do not agree, somebody has been hiding something.

### Inside
title: C:\Windows\System32\Tasks\OneDrive Sync Helper
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Date>{1:2026-12-02T23:04:11}</Date>
    <Author>{2:LAB\svc-print}</Author>
  </RegistrationInfo>
  <Triggers>{3:<LogonTrigger><Enabled>true</Enabled></LogonTrigger>}</Triggers>
  <Principals><Principal><UserId>{4:S-1-5-18}</UserId></Principal></Principals>
  <Settings>{5:<Hidden>true</Hidden>}</Settings>
  <Actions><Exec>
    <Command>{6:C:\ProgramData\od\sync.exe}</Command>
  </Exec></Actions>
</Task>

1. When it was made
Whoever makes the task can write any date here. Compare it with the date of the file.

2. Who made it
An account for printers has no business with OneDrive.

3. When it runs
Every time that anybody signs in.

4. Who it runs as
S-1-5-18 is SYSTEM, the most powerful account on the computer.

5. Hidden
Task Scheduler leaves it out of the list until you choose to show hidden tasks. Some Windows tasks use this too.

6. What it runs
Start here. OneDrive does not live in ProgramData\od.

### Check
- Read the command of every task outside the \Microsoft\ folder, then of any that are new inside it.
- Compare the two lists of names. One in the registry with no file, or the other way round, needs explaining.
- Look for a key under Tree with no value called SD. Without it, the task vanishes from Task Scheduler and still runs.

### Commands
```powershell What each task outside \Microsoft\ runs
Get-ScheduledTask | Where-Object TaskPath -notlike '\Microsoft\*' |
  Select-Object TaskPath, TaskName, @{ n = 'Runs'; e = { $_.Actions.Execute + ' ' + $_.Actions.Arguments } }
```
```powershell Tasks with no SD value (run as SYSTEM, or on a copy of the hive)
$tree = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Schedule\TaskCache\Tree'
Get-ChildItem $tree -Recurse | Where-Object { $_.Property -contains 'Id' -and $_.Property -notcontains 'SD' }
```

### Normal
A new Windows computer has well over a hundred tasks, nearly all under \Microsoft\Windows\. Browsers, graphics drivers and update tools add a handful outside it, with their maker's name on the program they run.

### Find
The files | C:\Windows\System32\Tasks\ | Windows | path | One for each task, with no file ending.
The index | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Schedule\TaskCache\Tree | Windows | registry | Names, with Id and SD.
The details | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Schedule\TaskCache\Tasks | Windows | registry | One key for each Id.

## art-startup-folder
title: Startup folders: anything here opens when you sign in
also: Startup Folder, Start Menu Startup, All Users Startup, shell:startup
attack: T1547.001
links: attack-startup-folder-persistence, reg-run-keys, sysmon-11, art-lnk-jumplists, persist-overview
source: Microsoft, where the known folders are | https://learn.microsoft.com/en-us/windows/win32/shell/knownfolderid
source: MITRE ATT&CK, Registry Run Keys and Startup Folder | https://attack.mitre.org/techniques/T1547/001/

There are two of these folders, one for you and one for everybody. Windows opens whatever it finds in them after you sign in.

You can put a file in your own one without any special rights, and so can anything that you run. It is an old trick, and it still works.

### Inside
title: One person's folder, with the target of each shortcut.
columns: yes
{1:C:\Users\sam\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup}
  {2:desktop.ini}
  Send to OneNote.lnk      -> C:\Program Files\Microsoft Office\root\Office16\ONENOTEM.EXE /tsr
  {3:Adobe Update.lnk}         -> {4:C:\Windows\System32\cmd.exe} {5:/c start /min C:\Users\sam\AppData\Local\a.bat}
  {6:invoice.pdf.hta}

1. Whose folder
Only Sam's. The other folder, in ProgramData, needs an administrator.

2. A normal file
Windows puts this in most folders. It only sets the folder's name and icon.

3. A borrowed name
Anybody can call a shortcut this. Read where it goes.

4. The real target
An updater from Adobe would not go through a command window.

5. What it was told
Start a batch file with its window shrunk, so that nobody sees it.

6. Not a shortcut at all
A script that opens as a web page. Because Windows hides the last part of a name, Sam sees "invoice.pdf".

### Check
- Read the target and the arguments of each shortcut, not its name or its icon.
- Do this for every profile, then for the folder that everybody shares.
- Find out what put it there. Sysmon event 11 names the program that made the file.

### Commands
```powershell Both kinds of folder, with the target of each shortcut
$shell = New-Object -ComObject WScript.Shell
Get-ChildItem 'C:\Users\*\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\*',
  'C:\ProgramData\Microsoft\Windows\Start Menu\Programs\StartUp\*' -Force |
  ForEach-Object {
    $link = if ($_.Extension -eq '.lnk') { $shell.CreateShortcut($_.FullName) }
    [pscustomobject]@{ File = $_.FullName; Made = $_.CreationTime; Target = $link.TargetPath; Arguments = $link.Arguments }
  }
```

### Normal
Many folders hold nothing but desktop.ini. A few programs, such as OneNote, VPN clients and chat programs, add a shortcut to themselves in Program Files. A script, or a program that has been copied straight into the folder, is unusual.

### Find
One person's | %APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup | Windows | path | Type shell:startup into Run to open it.
Everybody's | %ProgramData%\Microsoft\Windows\Start Menu\Programs\StartUp | Windows | path | Type shell:common startup.

## art-mft
title: $MFT and $UsnJrnl: what happened on the disk
also: MFT, Master File Table, USN Journal, $UsnJrnl, NTFS timeline, timestomping, MFTECmd
attack: T1070.006
links: sysmon-2, sysmon-11, sysmon-23, art-prefetch, evt-4663
source: Microsoft, the Master File Table | https://learn.microsoft.com/en-us/windows/win32/fileio/master-file-table
source: Microsoft, change journal records | https://learn.microsoft.com/en-us/windows/win32/fileio/change-journal-records
source: Microsoft, every reason in the journal | https://learn.microsoft.com/en-us/windows/win32/api/winioctl/ns-winioctl-usn_record_v2
source: MITRE ATT&CK, Timestomp | https://attack.mitre.org/techniques/T1070/006/
source: Magnet Forensics, times that do not match | https://www.magnetforensics.com/blog/expose-evidence-of-timestomping-with-the-ntfs-timestamp-mismatch-artifact-in-magnet-axiom-4-4/

Windows keeps two hidden lists on each NTFS disk. $MFT has an entry for every file, with its dates. $UsnJrnl is a diary of changes: made, renamed, written, deleted.

Together they rebuild the story of a disk in order. A deleted file often still has its entry, and nearly always has its lines in the diary.

### Inside
title: One program in both lists, read with MFTECmd (shortened).
From $MFT
  FileName             update.exe   {1:InUse  False}
  {2:Created 0x10}         2019-03-19 04:45:12.0000000
  {3:Created 0x30}         2026-12-03 02:38:40.5521874
From $UsnJrnl
  02:38:40  u7.tmp       FileCreate
  02:38:41  u7.tmp       {4:RenameOldName}
  02:38:41  update.exe   RenameNewName
  02:38:42  update.exe   {5:BasicInfoChange}
  02:52:09  update.exe   {6:FileDelete, Close}

1. It has gone
The entry is free to be used again. Until that happens, the details can still be read.

2. The date that people see
This is the one in the file's Properties. Any program can change it.

3. The date that Windows keeps
Much harder to change. It is seven years later than the first, so the first is false. The row of zeros is another clue.

4. A new name
It arrived under one name and was used under another. Search for both.

5. The moment of the lie
The dates or other settings were changed here, two seconds after it arrived.

6. The end
Deleted 14 minutes after it was made.

### Check
- Start with a time that you trust, and read ten minutes on either side.
- Compare the two "Created" dates for anything you suspect.
- Follow the file's number and not its name, as the name can change.

### Commands
```powershell Read copies of both lists
MFTECmd.exe -f 'C:\Cases\$MFT' --csv C:\Cases\out
MFTECmd.exe -f 'C:\Cases\$J' -m 'C:\Cases\$MFT' --csv C:\Cases\out
```
```powershell How far back does the diary go? As an administrator
fsutil usn queryjournal C:
```

### Mistakes
- Calling every difference between the two dates a trick. Installing, copying and unpacking a file can all cause one.
- Waiting. The diary has a fixed size, often about 30 MB, and the oldest lines are cut to make room. A busy server may only keep a day or two.
- Expecting to see what was written. The diary says that a file changed, and not how.

### Find
The table | C:\$MFT | Windows | path | Hidden. You need a tool that reads the raw disk.
The diary | C:\$Extend\$UsnJrnl:$J | Windows | path | A stream inside a hidden file.
