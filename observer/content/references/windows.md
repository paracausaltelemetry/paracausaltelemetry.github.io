# Windows

reviewed: 2026-12-27

## windows-cmd-exe-and-batch-execution
also: Command Prompt, batch file, .bat, .cmd, wmiexec output, AutoRun
tools: cmd.exe
was: tech-t1059
attack: T1059.003
links: evt-4688, sysmon-1, ref-windows-powershell-for-defenders, ref-windows-wmi-and-wmic, attack-malicious-documents-and-macros, attack-web-shell, attack-smb-and-admin-share-lateral-movement
source: Microsoft, the cmd command | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmd
source: Microsoft, script rules in AppLocker | https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/applocker/script-rules-in-applocker
source: Sigma, a rule for commands sent from another computer | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_creation/proc_creation_win_hktl_impacket_lateral_movement.yml
source: MITRE ATT&CK, Windows Command Shell | https://attack.mitre.org/techniques/T1059/003/

cmd.exe is Windows's old command window. A batch file is a list of its commands in a text file, with a name that ends in .bat or .cmd.

Nearly every program can start it, and so can nearly every attacker. The window may close before anybody sees it, but the command line stays in the log if you have asked Windows to keep it.

### Inside
title: A command line from Security event 4688, and what started it.
Started by  {1:C:\Windows\System32\wbem\WmiPrvSE.exe}
{2:cmd.exe} {3:/Q} {4:/c} whoami /groups {5:1> \\127.0.0.1\ADMIN$\__1795144447.41} {6:2>&1}

1. What started it
This is the program that carries out WMI requests, and they can come from another computer. Nobody typed this here.

2. The program
The real one is in C:\Windows\System32. Anywhere else, it is a copy.

3. Say nothing
/Q stops cmd from repeating each command in its output. A person at a keyboard has little use for it.

4. Run and close
/c runs what follows and then ends. /k would leave the window open.

5. Where the answer goes
Not to the screen, but to a file in a hidden share of this same computer. Somebody far away can now read it, and then delete it.

6. The errors as well
This sends the error messages to the same place. Together these parts are how one well-known attack tool, wmiexec, runs commands.

### Check
- Look at the parent. Word, Excel, a web server or WmiPrvSE.exe has little reason to open a command window.
- Read all of the line, and follow what it joins together: "&" runs one command after another, and ">" writes to a file.
- If it ran a batch file, get the file. The record holds its name and not what is in it.

### Commands
```powershell Command windows that are open now
Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" |
  Select-Object ProcessId, ParentProcessId, CreationDate, CommandLine
```
```kql Command windows with an odd parent, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d)
| where FileName =~ "cmd.exe"
| where InitiatingProcessFileName in~ ("winword.exe", "excel.exe", "outlook.exe", "w3wp.exe", "wmiprvse.exe")
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, ProcessCommandLine
```
```powershell Commands set to run each time cmd opens
reg query "HKCU\Software\Microsoft\Command Processor" /v AutoRun
reg query "HKLM\Software\Microsoft\Command Processor" /v AutoRun
```

### Normal
Installers, sign-in scripts and company tools all use it, often many times a day. They come from the same parents with the same commands each time.

### Stop
- Have Windows keep the command line in event 4688. Without that setting the record says only that cmd.exe ran.
- Use AppLocker's script rules to say where batch files may run from. They cover .bat and .cmd as well as PowerShell files.

### Find
AutoRun, for one person | HKCU\Software\Microsoft\Command Processor | Windows | registry | Usually has no AutoRun value at all.
AutoRun, for everybody | HKLM\Software\Microsoft\Command Processor | Windows | registry | "cmd /d" starts without running it.

## windows-windows-network-utilities-ipconfig-netstat-route-arp-and-nslookup
also: Windows open ports, network connections on Windows, DNS cache, listening ports on Windows
tools: ipconfig, netstat, arp, nslookup, route print
attack: T1016, T1049
links: ref-windows-tcpview, sysmon-3, sysmon-22, service-dns, attack-c2-beaconing, attack-arp-spoofing, attack-port-scanning-and-service-discovery
source: Microsoft, netstat | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat
source: Microsoft, ipconfig | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig
source: Microsoft, arp | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/arp
source: Microsoft, route | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008
source: Microsoft, nslookup | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup

These five commands come with every Windows computer. Between them they show its addresses, the names it has looked up, and who it is connected to.

They are the quickest first look at a computer you suspect. Attackers use the same ones when they arrive, to find out where they are, so several in a row from one account is itself worth a look.

### Inside
title: Part of the output of "netstat -ano".
columns: yes
Proto  Local Address    Foreign Address   State        PID
TCP    {1:0.0.0.0:445}      0.0.0.0:0         {2:LISTENING}    {3:4}
TCP    10.0.4.23:50122  {4:203.0.113.52:443}  ESTABLISHED  {5:6372}
TCP    10.0.4.23:50131  10.0.4.10:445     {6:SYN_SENT}     6372
TCP    10.0.4.23:50132  10.0.4.11:445     {6:SYN_SENT}     6372

1. This computer's side
Its address and port. 0.0.0.0 means all of its addresses.

2. Ready to answer
A program here is waiting for others to connect. 445 is file sharing.

3. Windows itself
Process 4 is always the Windows system, and file sharing belongs to it.

4. The other side
Who this computer is connected to. This is the address to look up.

5. The owner
Only a number. "tasklist /svc" or the next command below turns it into a name.

6. No answer yet
It has knocked and is waiting. One program knocking on the same port of one computer after another is looking for a way in.

### Which
Which command to use
netstat -ano | Open connections and waiting ports, with the owner's number.
ipconfig /all | Addresses, and which DNS server it asks.
ipconfig /displaydns | Names that it looked up a short while ago.
arp -a | Computers it has spoken to on its own network.
route print | Where traffic goes, and any routes that were added for good.
nslookup | Asks a DNS server about one name.

### Check
- Give every outside connection a program, and every program a reason.
- Look for the same program connecting to many computers inside.
- Compare the DNS server in "ipconfig /all" with the one it should have. A changed one can send people anywhere.

### Commands
```powershell Open connections, with the program behind each
Get-NetTCPConnection -State Established |
  Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess,
    @{ n = 'Program'; e = { (Get-Process -Id $_.OwningProcess).Path } }
```
```powershell Names it looked up a short while ago
Get-DnsClientCache | Select-Object Entry, Data, TimeToLive
```
```powershell Which program and service one number is
tasklist /svc /fi "PID eq 6372"
```

### Mistakes
- Leaving out -n. netstat then waits while it looks up a name for each address.
- Taking one quiet look as proof. These show this moment, and Sysmon event 3 keeps the past.
- Trusting nslookup to say what a program sees. It asks the DNS server, while programs also use the hosts file.

## windows-windows-triage-utilities-tasklist-sc-wevtutil-reg-and-schtasks
also: schtasks query, Windows built-in commands, list services, list scheduled tasks, query event log from the command line
tools: tasklist, wevtutil, reg query, sc query
attack: T1007, T1057, T1012
links: evt-7045, evt-4698, evt-1102, ref-windows-autoruns-and-autorunsc, attack-windows-service-execution, attack-scheduled-task-persistence, attack-registry-run-key-persistence
source: Microsoft, tasklist | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tasklist
source: Microsoft, sc query | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/sc-query
source: Microsoft, sc config | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/sc-config
source: Microsoft, sc create | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/sc-create
source: Microsoft, schtasks query | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-query
source: Microsoft, reg query | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/reg-query
source: Microsoft, wevtutil | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/wevtutil

Five commands that come with Windows and answer five questions: what is running, which services there are, what runs on a timetable, what the registry says and what the logs say.

You can use them on a computer where you may not install anything, over a slow connection, and even in a recovery window. None of them changes anything as long as you only ask.

### Inside
title: The output of "sc.exe qc WinUpdSvc", which shows how one service is set up.
columns: yes
[SC] QueryServiceConfig SUCCESS
SERVICE_NAME: {1:WinUpdSvc}
        TYPE               : 10  WIN32_OWN_PROCESS
        START_TYPE         : {2:2   AUTO_START}
        BINARY_PATH_NAME   : {3:C:\Users\Public\svcupd.exe}
        DISPLAY_NAME       : {4:Windows Update Helper}
        SERVICE_START_NAME : {5:LocalSystem}

1. Its short name
The name that Windows uses. The real update service is called wuauserv.

2. When it starts
2 is every time the computer turns on. 3 is when somebody asks, and 4 is never.

3. What it runs
The line that matters most. Windows's own services are in C:\Windows, and anybody can write to C:\Users\Public.

4. The name people see
Free text, so it can say anything. This one is meant to look like Microsoft's.

5. Whose power it has
LocalSystem may do almost anything on this computer.

### Which
Which command answers which question
tasklist /svc | What is running, and which services are inside each program?
sc.exe query | Which services are running?
sc.exe qc | How is this one service set up?
schtasks /query | What runs on a timetable, and as whom?
reg query | What does this part of the registry say?
wevtutil qe | What does this log say?

### Check
- Read the path of each service and task before its name.
- Look for programs in a person's folder, in Temp, in ProgramData or in Users\Public.
- Match the time. Event 7045 says when a service was added, and 4698 does the same for a task.

### Commands
```powershell Every scheduled task, with all of its details
schtasks /query /fo LIST /v
```
```powershell Programs that start when anybody signs in
reg query "HKLM\Software\Microsoft\Windows\CurrentVersion\Run"
```
```powershell The last five services that were added
wevtutil qe System /q:"*[System[(EventID=7045)]]" /c:5 /rd:true /f:text
```
```powershell Every service, running or not
sc.exe query state= all
```

### Mistakes
- Typing "sc" in PowerShell. In Windows PowerShell that is short for Set-Content, which writes a file. Type "sc.exe".
- Leaving out the space in "state= all". sc needs one after the equals sign.
- Mixing up "wevtutil qe" and "wevtutil cl". The first reads a log, and the second empties it.

## windows-wmi-and-wmic
also: Windows Management Instrumentation, Get-CimInstance, WmiPrvSE, Win32_Process, wmiexec
tools: *WMIC, WMI
was: tech-t1047
attack: T1047
links: ref-windows-cmd-exe-and-batch-execution, sysmon-1, sysmon-19, evt-4688, service-rpc-dcom-endpoint-mapper, service-winrm-wsman, attack-wmi-event-subscription-persistence
source: Microsoft, about WMI | https://learn.microsoft.com/en-us/windows/win32/wmisdk/about-wmi
source: Microsoft, WMIC and its removal | https://learn.microsoft.com/en-us/windows/win32/wmisdk/wmic
source: Microsoft, what Win32_Process holds | https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process
source: Microsoft, Get-CimInstance | https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance
source: Microsoft, attack surface reduction rules | https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference
source: MITRE ATT&CK, Windows Management Instrumentation | https://attack.mitre.org/techniques/T1047/

WMI lets a program ask Windows about itself, or tell it to do something. WMIC was its old command. Microsoft has now taken WMIC out of Windows 11 24H2 and later, but WMI itself is still there, and PowerShell's Get-CimInstance asks the same questions.

It also works from one computer to another. That makes it a quiet way to run a program somewhere else, with nothing to install first.

### Inside
title: One program, from "Get-CimInstance Win32_Process". Most lines are left out.
columns: yes
Name            : {1:cmd.exe}
ProcessId       : 7184
ParentProcessId : {2:3920}
CreationDate    : {3:20/11/2026 03:16:40}
ExecutablePath  : {4:C:\Windows\System32\cmd.exe}
CommandLine     : {5:cmd.exe /c C:\Users\Public\u.bat}
PSComputerName  : {6:FS02}

1. The program
Only its file name, which anybody can copy.

2. What started it
A number. Ask for that one too: if it is WmiPrvSE.exe, a WMI request started this program.

3. When
Compare it with the sign-ins to this computer at the same moment.

4. Where it really is
The full path. An empty one often means that you are not running as an administrator.

5. What it was told to do
Often the most useful line. Here it runs a batch file from a folder that everybody can write to.

6. Which computer answered
Only there when you ask another computer. You can ask a hundred at once.

### Check
- Look for programs whose parent is WmiPrvSE.exe, above all cmd.exe and PowerShell.
- Find the network sign-in (event 4624, type 3) just before it. That gives you the account, and the computer it came from.
- Look at WMI's own subscriptions too. An attacker can leave one behind that starts a program later.

### Commands
```powershell Who started a program
Get-CimInstance Win32_Process -Filter "ProcessId=3920" |
  Select-Object Name, ProcessId, CreationDate, CommandLine
```
```powershell What WMI has been told to run by itself
Get-CimInstance -Namespace root/subscription -ClassName __EventConsumer
Get-CimInstance -Namespace root/subscription -ClassName __FilterToConsumerBinding
```
```kql Programs started through WMI, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessFileName =~ "wmiprvse.exe"
| summarize Times = count(), Computers = dcount(DeviceName) by FileName, ProcessCommandLine
| order by Computers asc
```

### Normal
Company tools use WMI all day to list programs, disks and updates. They mostly ask questions, and they come from the same few servers.

### Stop
- Block ports 135, 5985 and 5986 between ordinary computers. Only your management servers need them.
- Turn on Microsoft's rule that stops programs started by PsExec and WMI, after trying it in audit mode. Configuration Manager depends on WMI, so do not use it there.
