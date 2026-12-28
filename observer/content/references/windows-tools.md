# Windows tools

reviewed: 2026-12-28

## windows-the-sysinternals-suite
title: The Sysinternals suite: which tool to open
also: sysinternals, sysinternals live, live.sysinternals.com
links: ref-windows-process-explorer, ref-windows-process-monitor, ref-windows-autoruns-and-autorunsc, ref-windows-tcpview, ref-windows-sigcheck-and-signature-trust, ref-windows-sysmon-architecture-configuration-and-event-model
source: Microsoft, the Sysinternals suite | https://learn.microsoft.com/en-us/sysinternals/downloads/sysinternals-suite
source: Microsoft, about Sysinternals | https://learn.microsoft.com/en-us/sysinternals/
source: Microsoft, the licence questions | https://learn.microsoft.com/en-us/sysinternals/license-faq

Sysinternals is a set of about 70 small, free tools from Microsoft for looking inside Windows. Most are a single file, with nothing to install.

They answer questions that Task Manager cannot. Because they are signed by Microsoft and found on many admins' computers, attackers bring a few of them along too.

### Inside
title: What you type, and what each part is for.
{1:\\live.sysinternals.com\tools\}{2:handle64.exe} {3:-accepteula} {4:-nobanner} {5:payroll.xlsx}

1. Where it runs from
Microsoft shares the tools on the internet as well as offering them to download. Many companies block this address, and that is sensible.

2. The tool
The 64 at the end means the 64-bit version. Some have one for Arm too.

3. Agree to the licence
Without it, a window asks the first time. The answer is kept in the registry, and that is a trace that the tool was used.

4. Less to read
It leaves out the lines about the tool and its copyright.

5. What you want to know
Here: which program has this file open?

### Which
Start with the question
What is running, and what started it? | Process Explorer
What is this program doing to files and the registry? | Process Monitor
What starts by itself? | Autoruns
What is it connected to? | TCPView
Who signed this file? | Sigcheck
Who can change this? | AccessChk
Which program has this open? | Handle
Can I have a log of all this from now on? | Sysmon

### Check
- Get the tools from Microsoft, then check the signature. Copies elsewhere may have been changed.
- Keep them in one folder that only administrators can write to, and note the version you used.
- If you find one that nobody admits to using, look at when it arrived and what ran after it.

### Commands
```powershell Who has agreed to a Sysinternals licence on this computer?
Get-ChildItem HKCU:\Software\Sysinternals -ErrorAction SilentlyContinue |
  Select-Object PSChildName, @{ n = 'Agreed'; e = { $_.GetValue('EulaAccepted') } }
```
```kql Sysinternals tools in use, whatever they have been renamed to, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d)
| where ProcessVersionInfoCompanyName has "Sysinternals"
| summarize Runs=count(), Computers=dcount(DeviceName) by FileName, ProcessVersionInfoOriginalFileName, AccountName
```

### Mistakes
- Allowing or blocking all of them as one. A help desk may need Process Explorer, and hardly anybody needs PsExec.
- Expecting help from Microsoft support. The tools come as they are, with a forum.

## windows-process-explorer
title: Process Explorer: what is running, and what started it
also: procexp, procexp64, process tree
tools: Process Explorer
links: evt-4688, sysmon-1, ref-windows-process-monitor, ref-windows-handle-listdlls-and-strings, attack-process-injection
source: Microsoft, Process Explorer | https://learn.microsoft.com/en-us/sysinternals/downloads/process-explorer
source: Microsoft, the Sysinternals talks and books | https://learn.microsoft.com/en-us/sysinternals/resources/

Process Explorer is Task Manager with the family tree drawn in. The top half lists what is running and who owns it. The bottom half shows the files or the DLLs that the one you picked is using.

The tree is why analysts like it. A command window under Explorer is a person. The same window under Word is probably a trap.

### Inside
title: Part of the tree, with the columns worth adding.
columns: yes
Process                 PID    {1:User}      {2:Verified Signer}            {3:Command Line}
{4:explorer.exe}            4120   LAB\sam   (Verified) Microsoft ...   C:\Windows\Explorer.EXE
  WINWORD.EXE           7316   LAB\sam   (Verified) Microsoft ...   "...\WINWORD.EXE" /n "invoice.docm"
    {5:powershell.exe}      7924   LAB\sam   (Verified) Microsoft ...   powershell -w hidden -File a.ps1
      {6:svchost.exe}       8260   LAB\sam   (No signature was ...)     C:\Users\sam\AppData\Local\svchost.exe

1. Who owns it
Anything as SYSTEM that hangs under a person's program is worth a question.

2. Who signed it
Switch this on in the Options menu. It is off to begin with.

3. How it was started
Add this column first. It says what the program was told to do.

4. The desktop
Everything that Sam opened by hand hangs under this.

5. A strange child
Word has no everyday reason to start PowerShell, least of all in a hidden window.

6. A borrowed name
The real svchost.exe belongs to services.exe and lives in System32. This one is not signed, and is in Sam's profile.

### Check
- Follow the tree up from anything odd until you reach something you can explain.
- Open its properties and compare the text in the file with the text in memory. If they are very different, it has unpacked itself.
- Note the number and the start time along with the name. Windows gives a number to a new process once the old one ends.

### Commands
```powershell A plain list with parents, if you cannot use the tool
$all = Get-CimInstance Win32_Process
$names = @{}; $all | ForEach-Object { $names[$_.ProcessId] = $_.Name }
$all | Select-Object ProcessId, Name, ParentProcessId, @{ n = 'Parent'; e = { $names[$_.ParentProcessId] } }, CommandLine
```

### Mistakes
- Ending a process before you have written anything down. Its memory goes with it.
- Sending files to VirusTotal without thinking. Looking up a fingerprint is private enough, but an uploaded file can be seen by others.
- Running it without being an administrator. A lot of the columns stay empty, and an empty column looks like nothing to see.

## windows-process-monitor
title: Process Monitor: every file and registry step a program takes
also: procmon, procmon64, filemon, regmon, .pml
tools: Process Monitor
links: ref-windows-process-explorer, sysmon-11, sysmon-13, attack-dll-search-order-hijacking-and-side-loading
source: Microsoft, Process Monitor | https://learn.microsoft.com/en-us/sysinternals/downloads/procmon

Process Monitor writes down each time any program opens a file, reads the registry or starts something. It does this as it happens, thousands of lines a second.

Use it when you know which program and want to know what it does. It also explains many ordinary faults, as the line before the error is often the cause.

### Inside
title: A few lines, after filtering to one program.
columns: yes
{1:Time}          Process      {2:Operation}      Path                                      {3:Result}
10:02:14.118  setup.exe    CreateFile     {4:C:\Apps\Tool\version.dll}                  NAME NOT FOUND
10:02:14.119  setup.exe    CreateFile     C:\Windows\System32\version.dll           SUCCESS
10:02:14.301  setup.exe    {5:WriteFile}      C:\Users\sam\AppData\Roaming\t.exe        SUCCESS
10:02:14.322  setup.exe    {6:RegSetValue}    HKCU\...\CurrentVersion\Run\Tool          SUCCESS

1. Down to a fraction of a second
The order matters more than the time itself.

2. What it asked for
CreateFile means "open", even when nothing new is made.

3. How it went
NAME NOT FOUND is normal, and happens all day long.

4. It looked here first
Windows tries the program's own folder before System32. If other people can write to that folder, they can leave a file here for it to load.

5. A file was written
This is a new program, in the user's profile.

6. And set to come back
The two lines together tell most of the story.

### Which
Filters that cut the noise
Process Name is setup.exe | One program.
Operation is WriteFile | What it wrote.
Operation is RegSetValue | What it changed in the registry.
Path ends with .dll, Result is NAME NOT FOUND | Files that it looks for and cannot find.
Operation is Process Create | What it started.

### Check
- Set the filter before you start, and tick Drop Filtered Events if you will leave it running.
- Record for a short time: start, do the one thing, stop.
- Save as PML with all the events. You can change your mind about the filter later.

### Commands
```powershell Record quietly to a file, then stop
Procmon64.exe /AcceptEula /Quiet /Minimized /BackingFile C:\Cases\run.pml
Procmon64.exe /Terminate
```
```powershell Turn a recording into a table
Procmon64.exe /AcceptEula /OpenLog C:\Cases\run.pml /SaveAs C:\Cases\run.csv
```

### Mistakes
- Leaving it on. It keeps everything in memory or on the page file, and can fill a small disk in an hour.
- Reading every line that failed as a fault. Programs look in many places on purpose.
- Running something harmful on your own computer to watch it. Use a separate machine that you can throw away.

## windows-autoruns-and-autorunsc
title: Autoruns: everything that starts by itself
also: autorunsc, auto-start extensibility points, asep
tools: Autoruns
attack: T1547
links: persist-overview, reg-run-keys, reg-services, reg-ifeo, persist-wmi, ref-windows-sigcheck-and-signature-trust
source: Microsoft, Autoruns and Autorunsc | https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns

Autoruns reads all the places in Windows that can start a program, and puts them in one list. autorunsc is the same thing for the command line, and can write a table.

Doing this by hand means dozens of registry keys and folders for each person. This takes a minute, and does not forget any that it knows.

### Inside
title: The command that most people want, piece by piece.
autorunsc64.exe {1:-a *} {2:-s} {3:-h} {4:-m} {5:-c} {6:*}

1. Which places
A star means all of them. Leave this out and you only get sign-in entries.

2. Check signatures
Without it, the publisher is only what the file claims.

3. Fingerprints
Hashes to look up, and to compare between computers.

4. Hide Microsoft
Shorter, but use it for a second look and not the first. Together with -s, it hides only files with a good Microsoft signature.

5. A table
Comma-separated, for a spreadsheet. -ct uses tabs, and -x gives XML.

6. Every user
The star at the end means all profiles, and not just yours.

### Which
Letters for -a, if you do not want everything
l | Sign-in entries. This is what you get if you say nothing.
s | Services, and drivers that are not switched off.
t | Scheduled tasks.
m | WMI entries.
h | Image hijacks, which includes Debugger values.
d | AppInit DLLs.
r | LSA security providers.
w | Winlogon entries.

### Check
- Save a report from a clean computer. Comparing two reports beats reading one.
- Look at the lines in yellow in the window: the file is missing. It may be left over, or somebody may have tidied up.
- For a signed program such as rundll32.exe or wscript.exe, judge the file that it was told to open.

### Commands
```powershell Save today's report, then show what is new since the last one
autorunsc64.exe -accepteula -nobanner -a * -s -h -c * | Out-File today.csv
Compare-Object (Import-Csv last.csv) (Import-Csv today.csv) -Property 'Entry Location', 'Entry', 'Image Path' |
  Where-Object SideIndicator -eq '=>'
```

### Mistakes
- Deleting an entry to see what happens. Untick it, which can be undone.
- Thinking that it lists everything. It covers Windows, and not a stolen account, a cloud app or a changed router.

## windows-tcpview
title: TCPView: which program is talking to whom
also: tcpvcon, network connections by process
tools: TCPView
links: sysmon-3, evt-5156, ref-windows-windows-network-utilities-ipconfig-netstat-route-arp-and-nslookup, attack-c2-beaconing, art-srum
source: Microsoft, TCPView | https://learn.microsoft.com/en-us/sysinternals/downloads/tcpview
source: Microsoft, Get-NetTCPConnection | https://learn.microsoft.com/en-us/powershell/module/nettcpip/get-nettcpconnection

TCPView shows each network connection on the computer beside the program that made it. The list changes in front of you, once a second.

netstat can print the same facts once. Here, you can sit and watch something connect, wait, and connect again.

### Inside
title: Five rows from the window.
columns: yes
Process        PID    {1:State}         {2:Local}              {3:Remote}
svchost.exe    1184   Listen        0.0.0.0:135        0.0.0.0:0
chrome.exe     9022   Established   192.0.2.15:51844   198.51.100.7:443
{4:notepad.exe}    7710   Established   192.0.2.15:51902   203.0.113.44:443
{5:<unknown>}      0      Time Wait     192.0.2.15:51877   198.51.100.7:443
sqlservr.exe   2210   {6:Syn Sent}      192.0.2.15:51910   192.0.2.200:445

1. How far it has got
Listen waits for others. Established is a live conversation.

2. This end
0.0.0.0 means that anybody who can reach this computer may connect.

3. The other end
Turn off the names (there is a button). Looking up a name tells the owner of that address that you are curious.

4. This should not be here
Notepad has no reason to talk to the internet. Something else may be living inside it.

5. Nobody
The program has closed, and Windows keeps the line for a short time.

6. Trying
It has knocked, and nobody has answered. A lot of these from one program is a scan.

### Check
- For each remote address, ask whether this program should be speaking to anybody.
- Watch for two minutes. A line that comes and goes at an even pace is a beacon.
- Take the process number to Process Explorer, and find what started it.

### Commands
```powershell The same list, with program names
Get-NetTCPConnection -State Established, Listen |
  Select-Object State, LocalAddress, LocalPort, RemoteAddress, RemotePort, CreationTime,
    @{ n = 'Program'; e = { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).Path } }
```
```powershell A table from the command-line version
tcpvcon64.exe -accepteula -nobanner -a -c
```

### Mistakes
- Closing the connection as a first step. It can warn somebody, and the program will simply connect again.
- Trusting a quiet minute. Some malware calls home once a day.

## windows-sigcheck-and-signature-trust
title: Sigcheck: who signed this file, and is that enough?
also: sigcheck, authenticode, digital signature, code signing, catalog signature
tools: Sigcheck
attack: T1553.002
links: sysmon-7, evt-3077, ref-windows-autoruns-and-autorunsc, art-amcache
source: Microsoft, Sigcheck | https://learn.microsoft.com/en-us/sysinternals/downloads/sigcheck
source: Microsoft, Get-AuthenticodeSignature | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/get-authenticodesignature
source: MITRE ATT&CK, Code Signing | https://attack.mitre.org/techniques/T1553/002/

A signature says two things: who published a file, and that nobody has changed it since. Sigcheck reads it, along with the version, the dates and the fingerprints.

It does not say that the file is safe. Attackers steal certificates, buy them through false companies, and use honest signed programs for dishonest jobs.

### Record
log: Sigcheck, with -a and -h | in the window you ran it in
Verified = Signed ~ Unsigned | Whether the signature is good. ! Plenty of good software is unsigned. One that claims to be from Microsoft should not be.
Signing date = 09:14 12/11/2026 ~ n/a | When it was signed. ! There is no signature, so the line below is all you have to go on.
Link date = 09:01 12/11/2026 ~ 23:47 01/12/2026 | When it was built, from inside the file. ! It was built two days before it was found, late at night. The person who builds a file can write any date.
Publisher = Microsoft Windows ~ n/a | The name in the certificate. ! Nobody has put their name to it.
Company = Microsoft Corporation | Free text that anybody can type. It is the same on both, and that is the point.
Original Name = certutil.exe ~ rclone.exe | The name it was given when it was made. ! The file on the disk has another name. Somebody renamed it.
Entropy = 6.1 ~ 7.9 | How mixed up the contents are, from 0 to 8. ! Close to 8 means packed or encrypted.
then: "Signed" with a publisher you have never heard of is a question too. Look at how many of your computers have the file.

### Check
- Compare Publisher with Company. One is proved, and the other is only a claim.
- See when the certificate was issued. One that is a few days old is worth a second look.
- Look up the fingerprint before you upload anything.

### Commands
```powershell Unsigned programs in a folder that should have none
sigcheck64.exe -accepteula -nobanner -u -e C:\Windows\System32
```
```powershell With nothing to download
Get-ChildItem C:\ProgramData -Recurse -Include *.exe, *.dll -ErrorAction SilentlyContinue |
  Get-AuthenticodeSignature | Where-Object Status -ne 'Valid' |
  Select-Object Status, Path
```

### Mistakes
- Using -vs on a private file. The s sends the file itself to VirusTotal, where others can get it.
- Calling a Windows file unsigned because its Properties has no Digital Signatures tab. Windows signs many of its files through a separate catalogue, and Sigcheck knows to look there.

## windows-accesschk-and-accessenum
title: AccessChk: who can change this?
also: accesschk, accessenum, effective access, writable service
tools: AccessChk, AccessEnum
links: reg-services, evt-4670, attack-windows-service-execution, ref-windows-the-sysinternals-suite
source: Microsoft, AccessChk | https://learn.microsoft.com/en-us/sysinternals/downloads/accesschk
source: Microsoft, AccessEnum | https://learn.microsoft.com/en-us/sysinternals/downloads/accessenum

AccessChk tells you what a person or a group is allowed to do to a file, a folder, a registry key or a service. AccessEnum shows the same kind of thing for a whole tree, in a window.

It matters when something powerful trusts something weak. If a service runs as SYSTEM and everybody can swap its program, then everybody is SYSTEM.

### Inside
title: Can ordinary users write to this? Two answers.
{1:accesschk64.exe -nobanner -w -v} {2:"Users"} C:\Apps\Backup\
C:\Apps\Backup\agent.exe
  {3:Medium Mandatory Level (Default) [No-Write-Up]}
  {4:RW BUILTIN\Users}
        {5:FILE_ALL_ACCESS}
C:\Apps\Backup\readme.txt
  {6:R  BUILTIN\Users}

1. What you asked
-w shows only things that can be written to, and -v spells out the rights. This print keeps the second file, to compare.

2. For whom
Leave the name out and you get everybody who is mentioned.

3. The file's level
A program at a lower level, such as a browser tab, cannot write to it whatever the lines below say.

4. Read and write
Any user can change this program. If it runs as SYSTEM, that is the hole.

5. In full
They can do anything to it, even hand it to somebody else.

6. Read only
This is what you hope to see for a program.

### Which
What to put before the name
-c | It is a service. Put a star for every service.
-k | It is a registry key.
-p | It is a running process.
-d | Only the folder, and not what is in it.
-s | Everything below it too.

### Check
- Test as "Users", "Authenticated Users" and "Everyone". They overlap, and any of them will do for an attacker.
- Check the folder as well as the file. Somebody who can write to the folder can rename one and add another.
- Then ask what uses it. A file that anybody can write to is harmless if nothing powerful opens it.

### Commands
```powershell Services that ordinary users can change
accesschk64.exe -accepteula -nobanner -u -w -c "Authenticated Users" *
```
```powershell Folders under Program Files that ordinary users can write to
accesschk64.exe -accepteula -nobanner -u -w -d -s "Users" "C:\Program Files"
```

### Mistakes
- Reading one line of a permissions window. Groups inside groups, and refusals, change the real answer.
- Running it as an administrator and asking about yourself. Name the account that you care about.

## windows-handle-listdlls-and-strings
title: Handle, ListDLLs and Strings: three quick questions
also: handle.exe, listdlls, strings.exe, open handle, loaded dll
tools: Handle, ListDLLs, *Strings
links: ref-windows-process-explorer, sysmon-7, attack-dll-search-order-hijacking-and-side-loading, ref-detection-hunting-yara-rules
source: Microsoft, Handle | https://learn.microsoft.com/en-us/sysinternals/downloads/handle
source: Microsoft, ListDLLs | https://learn.microsoft.com/en-us/sysinternals/downloads/listdlls
source: Microsoft, Strings | https://learn.microsoft.com/en-us/sysinternals/downloads/strings

Three small tools, with one question each. Handle: which program has this open? ListDLLs: what has this program loaded? Strings: what readable text is in this file?

They work where a window cannot, such as over a remote session or in a script, and the answers are short enough to paste into your notes.

### Inside
title: One question to each tool.
> handle64.exe payroll.xlsx
{1:EXCEL.EXE  pid: 6120  type: File}   {2:1A4:} C:\Finance\payroll.xlsx
> listdlls64.exe {3:-u} notepad.exe
{4:0x000000006bac0000  0x1f000}  {5:C:\Users\sam\AppData\Local\Temp\q.dll}
> strings64.exe {6:-n 8} q.dll
{7:http://update.example/check}
{8:cmd.exe /c %s}

1. Who has it open
The program and its number.

2. The handle
The number for this one opening. The tool can close it with -c, and that can crash the program.

3. Only unsigned
Leaves out most of the list.

4. Where and how big
Its place in memory, and its size.

5. A file from Temp
It has been loaded into Notepad, and it is not signed.

6. At least eight letters
The usual three gives you pages of rubbish.

7. An address
Something to look for in your DNS and proxy logs. (example is a name that nobody can own.)

8. A gap to fill
%s means that a command will be put here as it runs.

### Check
- Write down the process number and the time with each answer. Both will change.
- Take the fingerprint of any file you find, before anything cleans it up.
- Believe text from a file only once something else backs it up. It is easy to plant.

### Commands
```powershell Which programs have loaded this DLL?
listdlls64.exe -accepteula -nobanner -d q.dll
```
```powershell Addresses in a file
strings64.exe -accepteula -nobanner -n 8 C:\Cases\q.dll | Select-String 'https?://|\d+\.\d+\.\d+\.\d+'
```

### Mistakes
- Finding nothing with Strings, and calling the file clean. Packed files hide their text until they run.
- Running Handle without being an administrator. It refuses.

## windows-rammap-and-vmmap
title: RAMMap and VMMap: where the memory went
also: rammap, vmmap, memory usage, working set, standby list
tools: RAMMap, VMMap
links: attack-process-injection, ref-windows-process-explorer, sysmon-8
source: Microsoft, RAMMap | https://learn.microsoft.com/en-us/sysinternals/downloads/rammap
source: Microsoft, VMMap | https://learn.microsoft.com/en-us/sysinternals/downloads/vmmap

RAMMap shows how Windows is sharing out the computer's memory. VMMap shows the same for one program, block by block.

Mostly they settle arguments about a slow computer. For security work, VMMap has one good use: it shows memory that holds code but did not come from any file.

### Inside
title: Blocks of one program in VMMap.
columns: yes
Type            Size      {1:Protection}             {2:Details}
Image           1,204 K   Execute/Read           C:\Windows\System32\kernel32.dll
Image             312 K   Execute/Read           C:\Program Files\Acme\acme.exe
Heap            8,192 K   {3:Read/Write}             Private Data
Mapped File     3,300 K   Read                   C:\Windows\Globalization\Sorting\SortDefault.nls
{4:Private Data}      276 K   {5:Execute/Read/Write}

1. What it may do
Code needs Execute, and data needs Write. A block seldom needs both.

2. Where it came from
Code normally has a file behind it.

3. Ordinary data
Can be changed, and cannot be run.

4. Not from a file
Made by the program while it was running.

5. All three at once
Code that something wrote into memory. Browsers and .NET programs do this on purpose, and few others do.

### Which
Which one do you want?
The whole computer is short of memory | RAMMap, on the Use Counts tab.
One program keeps growing | VMMap, with two snapshots to compare.
A file seems to be stuck in memory | RAMMap, on the File Summary tab.

### Check
- For a slow computer, look at Standby first. It is a cache that Windows gives back when asked, so a lot of it is good.
- For a suspect program, sort by protection, and look at blocks that can run and have no file.
- Compare with a healthy copy of the same program before you decide.

### Commands
```powershell The programs that use the most, with nothing to download
Get-Process | Sort-Object PrivateMemorySize64 -Descending |
  Select-Object -First 15 Name, Id, @{ n = 'Private MB'; e = { [int]($_.PrivateMemorySize64 / 1MB) } }
```

### Mistakes
- Using the Empty menu in RAMMap to "free" memory. Windows then has to read it all back from the disk.
- Treating one block that can be written and run as proof. It is a place to look.

## windows-psexec
title: PsExec: running a program on another computer
also: psexec64, PSEXESVC, remote execution, paexec
tools: PsExec
attack: T1569.002, T1021.002
links: evt-7045, evt-5140, evt-4624, sysmon-17, attack-windows-service-execution, attack-smb-and-admin-share-lateral-movement, attack-pass-the-hash, port-445
source: Microsoft, PsExec | https://learn.microsoft.com/en-us/sysinternals/downloads/psexec
source: MITRE ATT&CK, Service Execution | https://attack.mitre.org/techniques/T1569/002/
source: Microsoft, Defender's attack surface reduction rules | https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference

PsExec starts a program on another computer and shows you the result here. It needs an administrator's account over there, and nothing installed beforehand.

Admins have used it for twenty years. So have many ransomware crews, because it is quick, signed by Microsoft and seldom blocked.

### Steps
who: you = Admin's computer | where the command is typed | laptop
who: target = FILES01 | the other computer | server

you > target: Signs in over the network
PsExec connects to the hidden ADMIN$ share with an administrator's account.
log: target | Security event 4624 | on FILES01
LogonType = 3
TargetUserName = helpdesk1 ~ svc-backup ! A service account is being used by hand.
IpAddress = 192.0.2.20 ~ 192.0.2.77 ! This is an ordinary desk, and not an admin's computer.

you > target: Copies a small program
PSEXESVC.exe goes into C:\Windows, the folder behind that share.
log: target | Security event 5145, if you turned it on | on FILES01
ShareName = \\*\ADMIN$
RelativeTargetName = PSEXESVC.exe ~ mstdc.exe ! PsExec has an option to use another name (-r), and somebody did.

you > target: Starts it as a service
The service runs your command and passes the text back and forth.
log: target | System event 7045 | on FILES01
ServiceName = PSEXESVC ~ mstdc ! It is close to the name of a real Windows service.
ImagePath = %SystemRoot%\PSEXESVC.exe ~ %SystemRoot%\mstdc.exe
AccountName = LocalSystem
then: This is the best single record to look for, and it is on by default.

target > you: Sends the answer back
Everything travels through named pipes, inside the same connection.
log: target | Sysmon event 17 | on FILES01
PipeName = \PSEXESVC-ADMINPC-4412-stdout ~ \mstdc-DESK31-4412-stdout ! The middle of the name is the computer that it came from.

you > target: Tidies up
The service and its file are removed when your command ends.
quiet: Windows does not record a service being removed. If the connection breaks, both are left behind.

### Which
The options worth knowing when you read a command
\\name | The computer to run on. \\* means every computer in the domain.
@file | A list of computers.
-s | Run as SYSTEM.
-c | Copy my program over there first.
-d | Do not wait for it to finish.
-r | Call the service something else.
-u and -p | Another account. A password typed here ends up in the logs.

### Check
- Find who signed in just before the service appeared, and from which computer.
- Look for the same service on other computers within a few minutes. One is an errand, and fifty is a roll-out or an attack.
- See what the service started next. That is the command somebody wanted to run.

### Commands
```powershell New services on this computer that look like PsExec
Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 7045 } |
  Where-Object { $_.Message -match 'PSEXESVC|%SystemRoot%\\\w+\.exe' } |
  Select-Object TimeCreated, Message
```
```kql PsExec's service starting something, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessVersionInfoOriginalFileName =~ "psexesvc.exe" or InitiatingProcessFileName =~ "PSEXESVC.exe"
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, FileName, ProcessCommandLine
```

### Mistakes
- Looking only for the name PSEXESVC. It can be changed, and many copies of the idea use names of their own.
- Thinking that -p is safe because the network traffic is encrypted. The command line on your own computer is not.

### Stop
- Block port 445 between ordinary computers. Nearly nothing needs it.
- Turn on Defender's rule that blocks programs started by PsExec and WMI, first in audit mode.
- Give admins PowerShell remoting instead. It keeps better logs, and does not need a service.

## windows-pstools-for-defensive-administration
title: PsTools: small jobs on other computers
also: pstools, pslist, psloggedon, psloglist, psservice, psinfo, pskill, psgetsid
tools: PsTools
links: ref-windows-psexec, ref-windows-windows-triage-utilities-tasklist-sc-wevtutil-reg-and-schtasks, ref-windows-powershell-for-defenders, evt-5140
source: Microsoft, PsTools | https://learn.microsoft.com/en-us/sysinternals/downloads/pstools
source: Microsoft, PsLoggedOn | https://learn.microsoft.com/en-us/sysinternals/downloads/psloggedon
source: Microsoft, PsLogList | https://learn.microsoft.com/en-us/sysinternals/downloads/psloglist

PsTools is a dozen command-line tools that work on this computer or on another one. PsExec is the famous member, and the rest list, stop and look things up.

They are from the days before PowerShell remoting. You will meet them in old scripts, and in the bags of people who should not be there.

### Inside
title: Who is on this server? One answer from PsLoggedOn.
{1:psloggedon64.exe -nobanner} {2:\\FILES01}
{3:Users logged on locally:}
     02/12/2026 08:41:10    LAB\helpdesk1
     {4:<unknown time>}         NT AUTHORITY\LOCAL SERVICE
{5:Users logged on via resource shares:}
     02/12/2026 09:12:55    LAB\sam
     02/12/2026 09:14:31    {6:LAB\you}

1. The tool
It reads the other computer's registry, so the Remote Registry service has to be running there.

2. Which computer
Leave it out for this one. Give a person's name instead, and it goes looking for them.

3. At the keyboard or over Remote Desktop
Strictly, everybody whose profile is loaded.

4. A service
Accounts like this one are always there.

5. Using a share
People with files open, or a drive connected.

6. You
Asking the question signs you in. Do not mistake yourself for a stranger.

### Which
What each one does
PsList | Lists what is running.
PsKill, PsSuspend | Stops or pauses it.
PsLoggedOn | Says who is signed in.
PsLogList | Prints an event log.
PsService | Lists and controls services.
PsInfo | Gives the version, the uptime and the updates.
PsGetSid | Turns a name into its number, and back.
PsFile | Shows files that others have opened over the network.
PsPasswd, PsShutdown | Do what they say. Handle with care.

### Check
- Before you use one, note your own account, your computer and the time, so that nobody chases you later.
- If you find them where they do not belong, see which ones. PsPasswd and PsKill are for changing things, and not for looking.
- Look at the sign-ins to several computers at the same minute. That is a list being worked through.

### Commands
```powershell The same questions without PsTools
Invoke-Command -ComputerName FILES01 -ScriptBlock {
  quser; Get-Process | Sort-Object StartTime -Descending | Select-Object -First 20 Name, Id, StartTime
}
```
```powershell The last day of one log on another computer
psloglist64.exe -accepteula -nobanner \\FILES01 -d 1 -s System
```

### Mistakes
- Treating an antivirus warning as proof of an attack. Microsoft's own page says that they set some scanners off.
- Allowing the whole set because one team needs PsInfo.

## windows-powershell-for-defenders
title: PowerShell for defenders: the ten commands you will use
also: powershell cheat sheet, Get-WinEvent, Get-CimInstance, pwsh
links: evt-ps-4104, evt-4103, evt-ps-400, attack-powershell-abuse, ref-windows-windows-event-logs-and-audit-policy, ref-windows-wmi-and-wmic
source: Microsoft, Get-WinEvent | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-winevent
source: Microsoft, PowerShell logging on Windows | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_logging_windows
source: Microsoft, Get-FileHash | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-filehash

PowerShell is on every Windows computer, and it can ask Windows nearly anything. For a defender, it is the tool that never needs to be installed.

Its commands give you objects and not text. You can sort, filter and save the answers without cutting up lines.

### Inside
title: One question, piece by piece.
{1:Get-WinEvent} {2:-FilterHashtable} @{ {3:LogName='Security'}; {4:Id=4625}; {5:StartTime=(Get-Date).AddHours(-1)} }
  {6:|} Select-Object {7:TimeCreated, @{ n='Account'; e={ $_.Properties[5].Value } }}

1. The command
Verb, then thing. Get only looks, and Set, Remove, Stop and Invoke do something.

2. Filter first
Windows does the sorting, so only the answers come back. On a big log, that is seconds in place of minutes.

3. Which log
Security needs an administrator.

4. Which event
4625 is a failed sign-in. You can give several, with commas.

5. Since when
The last hour.

6. Hand it on
What comes out of the left goes into the right.

7. What to show
The time, and the sixth detail in the record (they count from 0), which is the account's name.

### Which
Questions and the command that answers them
What is running? | Get-CimInstance Win32_Process
What is connected? | Get-NetTCPConnection
What services are there? | Get-CimInstance Win32_Service
What tasks are there? | Get-ScheduledTask
Who is an administrator here? | Get-LocalGroupMember Administrators
What is this file's fingerprint? | Get-FileHash
Who signed it? | Get-AuthenticodeSignature
Was it downloaded, and from where? | Get-Content file -Stream Zone.Identifier
What is in this registry key? | Get-ItemProperty
Can I ask another computer? | Invoke-Command -ComputerName

### Check
- Read a script to the end before you run it, above all if it came from a web page.
- Test on one computer with a Get command, and only then on many.
- Keep a transcript (Start-Transcript) while you work on a case. It records what you typed and what you saw.

### Commands
```powershell Failed sign-ins in the last hour, counted by account
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625; StartTime = (Get-Date).AddHours(-1) } |
  Group-Object { $_.Properties[5].Value } -NoElement | Sort-Object Count -Descending
```
```powershell Programs changed this week in folders that anybody can write to
Get-ChildItem C:\ProgramData, C:\Users\Public, $env:TEMP -Recurse -File -Include *.exe, *.dll, *.ps1 -ErrorAction SilentlyContinue |
  Where-Object LastWriteTime -gt (Get-Date).AddDays(-7) |
  Get-FileHash | Select-Object Hash, Path
```
```powershell Is script block logging on? 1 means yes
(Get-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -ErrorAction SilentlyContinue).EnableScriptBlockLogging
```

### Mistakes
- Using Where-Object to filter a log. It works, after reading all of it.
- Forgetting that there are two. Windows PowerShell 5.1 (powershell.exe) and PowerShell 7 (pwsh.exe) keep separate logs and separate settings.
- Thinking that the execution policy is a lock. It stops accidents, and not people.
