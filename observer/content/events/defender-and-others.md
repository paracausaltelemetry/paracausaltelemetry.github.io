# Microsoft Defender, SQL Server and remote management

reviewed: 2026-12-27

## def-1116
title: Defender 1116 / 1117: Malware was found
ids: 1006, 1007, 1015, 1116, 1117, 1118, 1119
also: Defender Detection, malware detected, antivirus alert, quarantine, threat detected, Windows Defender detection, remediation failed
category: execution, malware
attack: T1204.002
links: def-5001, def-1121, evt-4688, attack-lsass-credential-dumping
source: Microsoft, Defender Antivirus events | https://learn.microsoft.com/en-us/defender-endpoint/troubleshoot-microsoft-defender-antivirus

Defender found something bad (1116), and then did something about it (1117). 1118 and 1119 mean that it tried and failed.

"Blocked" is not the end of it. The file came from somewhere, and an intruder whose first tool is caught will try a second.

### Record
log: Defender log, event 1116 | on the computer where it was found
Threat Name = PUA:Win32/InstallCore ~ HackTool:Win32/Mimikatz.D | What it is. PUA is a program that nobody really wants. ! A tool for stealing passwords, and used by people, not by accident.
Severity Name = Low ~ High | How bad Microsoft thinks that it is. ! High.
Path = file:_C:\Users\m.chen\Downloads\free-pdf-setup.exe ~ file:_C:\Windows\Temp\m64.exe | Where it was. ! Downloads is a person, and Windows\Temp is somebody with administrator rights.
Process Name = C:\Program Files\Google\Chrome\Application\chrome.exe ~ C:\Windows\System32\wsmprovhost.exe | What put it there or opened it. ! Remote PowerShell. They were on another computer.
Detection User = CORP\m.chen ~ CORP\adm.wong | Whose account. ! An administrator's.
Origin Name = Internet ~ Local machine | Where it came from. ! It was already inside.

### Logged
Microsoft-Windows-Windows Defender/Operational | Microsoft-Windows-Windows Defender
On by default.

### Values
What each number means
1116 | Something was found.
1117 | Something was done: Action Name says removed, quarantined, blocked or allowed.
1118, 1119 | It tried, and could not.
1006, 1007 | Found and dealt with, during a scan.
1015 | It behaved badly, whatever it is.

### Check
- Read 1117 for the same Detection ID. "Allow" means that it is still there.
- Look at the kind of threat. HackTool, Behavior and Backdoor matter more than PUA and Adware.
- Look at what the same account did in the hour before, on this computer and others.

### Normal
A steady trickle of unwanted programs from the web. The same file coming back every day means that something is putting it there.

### Queries
```powershell What was found here, and what was done
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117,1118,1119} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; Threat=$p[Threat Name]; Path=$p[Path]; By=$p[Process Name]; User=$p[Detection User]; Action=$p[Action Name] }
  } | Format-List
```
```kql Microsoft Sentinel, if you collect the Defender log
Event
| where Source == "Microsoft-Windows-Windows Defender" and EventID in (1116, 1117, 1118, 1119)
| parse EventData with * '"Threat Name">' Threat '<' * '"Path">' Path '<' *
| project TimeGenerated, Computer, EventID, Threat, Path
```

## def-5001
title: Defender 5001 / 5007 / 5013: Protection was switched off or changed
ids: 5001, 5000, 5004, 5007, 5008, 5010, 5012, 5013, 2001, 3002, 1013
also: Defender Disabled, Antivirus Disabled, Windows Defender Events, T1562.001, Tamper Protection, Defender exclusion, real-time protection disabled, exclusion added, Set-MpPreference, Add-MpPreference
category: defense-evasion
attack: T1685
links: def-1116, def-1121, evt-7040, evt-4688, evt-ps-4104, attack-log-clearing-and-defence-impairment
source: Microsoft, Defender Antivirus events | https://learn.microsoft.com/en-us/defender-endpoint/troubleshoot-microsoft-defender-antivirus
source: Microsoft, Tamper Protection | https://learn.microsoft.com/en-us/defender-endpoint/prevent-changes-to-security-settings-with-tamper-protection

Real-time protection was turned off (5001), a setting was changed (5007), or somebody tried and Tamper Protection stopped them (5013).

The quiet one is 5007 with an exclusion in it. Protection still looks as though it is on, but one folder is never looked at, and that is where the tools go.

### Record
log: Defender log, event 5007 | on the computer
New Value = HKLM\SOFTWARE\Microsoft\Windows Defender\ServiceStartStates = 0x1 ~ HKLM\SOFTWARE\Microsoft\Windows Defender\Exclusions\Paths\C:\Users\Public = 0x0 | The setting now, as a place in the registry. ! A folder that Defender will skip. The 0x0 means nothing.
Old Value = Default\ServiceStartStates = 0x0 ~ - | The setting before. ! It was not there.
Product Name = Microsoft Defender Antivirus | Always this. The record does not say who made the change.

### Logged
Microsoft-Windows-Windows Defender/Operational | Microsoft-Windows-Windows Defender
On by default.

### Values
What each number means
5001 | Real-time protection was turned off.
5000 | It was turned on again.
5010, 5012 | Scanning was turned off altogether.
5007 | A setting was changed.
5013 | Tamper Protection stopped a change.
2001 | An update failed. A week of these leaves you half protected.
3002 | Real-time protection broke.
1013 | The history of what was found was deleted.

### Check
- Search 5007 for the word Exclusions, and remove any that you cannot explain.
- Look in PowerShell 4104 for Set-MpPreference or Add-MpPreference at the same time. That gives you who and how.
- For 5013, find what tried. It failed, but it is running on that computer.

### Normal
Defender changes its own settings every time that it updates, so 5007 is common. Exclusions are not. If another antivirus is installed, Defender steps aside and writes 5001 or 5010.

### Queries
```powershell Exclusions that were added
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=5007} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Now=$p[New Value]; Was=$p[Old Value] }
  } | Where-Object Now -match '\\Exclusions\\'
```
```powershell How it is now (as administrator)
Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled, IsTamperProtected, AntivirusSignatureAge
Get-MpPreference | Select-Object ExclusionPath, ExclusionProcess, ExclusionExtension
```
```kql Microsoft Sentinel, switched off or told to look away
Event
| where Source == "Microsoft-Windows-Windows Defender"
| where EventID in (5001, 5010, 5012, 5013) or (EventID == 5007 and RenderedDescription has "Exclusions")
| project TimeGenerated, Computer, EventID, RenderedDescription
```

## def-1121
title: Defender 1121 / 1122: An attack surface rule stepped in
ids: 1121, 1122, 1123, 1124, 1125, 1126, 1127, 1129
also: attack surface reduction, ASR rule, Exploit Guard, controlled folder access, blocked an operation that is not allowed by your IT administrator, network protection
category: execution, defense-evasion
attack: T1204.002, T1003.001, T1486
links: def-1116, def-5001, attack-malicious-documents-and-macros, attack-lsass-credential-dumping
source: Microsoft, the attack surface rules | https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference
source: Microsoft, Defender Antivirus events | https://learn.microsoft.com/en-us/defender-endpoint/troubleshoot-microsoft-defender-antivirus
source: Microsoft, trying controlled folder access | https://learn.microsoft.com/en-us/defender-endpoint/controlled-folder-access-monitor

A rule stopped something that programs hardly ever need to do, such as Word starting another program (1121). In audit mode it only made a note (1122).

These rules look at what is done, and not at which file did it, so they catch tools that no antivirus has seen before.

### Record
log: Defender log, event 1121 | on the computer
ID = d4f940ab-401b-4efc-aadc-ad5f3c50688a ~ 9e6c4e1f-7d60-472f-ba1a-a39ef669e4b2 | Which rule. The common ones are in the list below. ! The one that protects passwords in memory.
Process Name = C:\Program Files\Microsoft Office\root\Office16\EXCEL.EXE ~ C:\Users\Public\up.exe | What was stopped. ! An unknown program.
Path = C:\Program Files\Contoso\addin-helper.exe ~ C:\Windows\System32\lsass.exe | What it wanted to start, open or change. ! The part of Windows that holds everybody's passwords.
User = CORP\r.lopez ~ CORP\adm.wong | Whose account. ! An administrator's.
Parent Commandline = "EXCEL.EXE" C:\Finance\forecast.xlsm ~ cmd.exe /c C:\Users\Public\up.exe | What was behind it. ! A command that somebody typed or scripted.

### Logged
Microsoft-Windows-Windows Defender/Operational | Microsoft-Windows-Windows Defender
Off until you turn on the rules, one at a time, in Intune, group policy or PowerShell. Begin in audit mode.

### Values
Rules you will meet most
d4f940ab-401b-4efc-aadc-ad5f3c50688a | Office may not start other programs.
9e6c4e1f-7d60-472f-ba1a-a39ef669e4b2 | Nobody may take passwords from lsass.exe.
d1e49aac-8f56-4280-b9ba-993a6d77406c | Nothing may be started by PsExec or WMI.
5beb7efe-fd9a-4556-801d-275e5ffc04cc | Scripts that look scrambled may not run.
56a863a9-875e-4185-98a7-b882c64b5ce5 | Drivers with known holes may not be saved.
1123, 1124 | Not a rule but a number: controlled folder access stopped a program that wanted to change your documents, or noted it.

### Check
- Look up the rule first. It tells you what was tried.
- Look at who started it, and with what command. A block is a warning that somebody is there.
- For 1122, ask whether it would have been right to stop it. When a month of them are all yes, turn the rule on.

### Normal
The lsass.exe rule is set off all day by updaters and by programs that list what is running, and hardly any of it is an attack. Leave out the ones that you have looked at.

### Queries
```powershell Which rules, and which programs
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1121,1122} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Id=$_.Id; Rule=$p[ID]; Program=$p[Process Name]; Wanted=$p[Path] }
  } | Group-Object Id, Rule, Program, Wanted | Sort-Object Count -Descending | Select-Object Count, Name
```
```powershell Which rules are on (1 is block, 2 is audit, 6 is warn)
$m = Get-MpPreference
for ($i = 0; $i -lt $m.AttackSurfaceReductionRules_Ids.Count; $i++) {
  '{0}  {1}' -f $m.AttackSurfaceReductionRules_Ids[$i], $m.AttackSurfaceReductionRules_Actions[$i]
}
```

## evt-winrm-91
title: WinRM 6 / 91: PowerShell from another computer
ids: 6, 8, 33, 81, 91, 142, 161, 193
on: windows, network
also: Creating WSMan Session, Creating WSMan shell on server, PowerShell Remoting, Enter-PSSession, Invoke-Command, winrs, Evil-WinRM, Windows Remote Management
category: lateral-movement
attack: T1021.006
links: evt-4624, evt-ps-4104, evt-4688, service-winrm-wsman, attack-powershell-abuse
source: JPCERT, what WinRS leaves behind | https://jpcertcc.github.io/ToolAnalysisResultSheet/details/WinRS.htm
source: MITRE ATT&CK, Windows Remote Management | https://attack.mitre.org/techniques/T1021/006/

Somebody ran commands on one computer from another. 6 is on the computer they sat at, and 91 is on the one they reached.

Event 6 is the useful one. After an account is stolen, it shows every place that the thief went from that computer.

### Record
log: WinRM log, event 6 | on the computer they came from
connection = mgmt01.corp.example/wsman?PSVersion=5.1.26100.4061 ~ dc01.corp.example/wsman?PSVersion=5.1.26100.4061 | Where they went. ! The server that holds every account.
then: The user is in the record's header, not in its fields. On the other side, event 91 has only one field, resourceUri, which is the kind of shell.

### Logged
Microsoft-Windows-WinRM/Operational | Microsoft-Windows-WinRM
On by default.

### Values
What each number means
6 | A session was begun to another computer. This is on the near side.
91 | A shell was made here for somebody else. This is on the far side.
81 | A request is being dealt with, such as CreateShell.
142 | A request failed.
161 | The sign-in was refused, with the reason.
193 | It ran as a temporary account, not as the person.

### Check
- On the far side, look for a 4624 of type 3 at the same second. That has the account and the address.
- Read PowerShell 4104 on the far side, or 4688 with wsmprovhost.exe as the parent. That is what they did.
- List every event 6 on a PC that you do not trust, to see where else to look.

### Normal
Management servers and administrators' own computers, all day. An ordinary PC that starts a session to a server is not normal.

### Queries
```powershell Where this computer has been
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WinRM/Operational'; Id=6} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$_.UserId; To=($p[connection] -split '/')[0] }
  } | Group-Object User, To | Select-Object Count, Name
```

## evt-sql-18456
title: SQL Server 18456 / 15457: A sign-in failed, or a setting changed
ids: 18456, 18453, 18454, 15457
also: Login failed for user, xp_cmdshell, Configuration option changed from 0 to 1, MSSQLSERVER, SQL brute force, sp_configure, SQL login
category: credential-access, execution
attack: T1110, T1505.001
links: service-microsoft-sql-server, evt-4688, attack-password-spraying
source: Microsoft, error 18456 | https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/mssqlserver-18456-database-engine-error?view=sql-server-ver16
source: Microsoft, xp_cmdshell | https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/xp-cmdshell-server-configuration-option?view=sql-server-ver16
source: Sigma, xp_cmdshell was changed | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/application/mssqlserver/win_mssql_xp_cmdshell_change.yml

SQL Server refused a sign-in (18456), or one of its settings was changed (15457).

Look for both, one after the other. Thousands of refusals for "sa" are somebody guessing, and then "xp_cmdshell changed from 0 to 1" means that they guessed right. That setting lets the database run commands on Windows.

### Record
log: Application log, event 18456 | on the database server
Login failed for user = 'CORP\srv-report' ~ 'sa' | Which account. ! The database's own administrator, which every attacker knows the name of.
Reason = Could not find a login matching the name provided. ~ Password did not match that for the login provided. | Why. ! The account is real, and only the password was wrong.
CLIENT = 10.0.4.20 ~ 203.0.113.44 | Where from. ! The internet. A database should never be reachable from there.
then: This log does not name its fields. These are the labels in the text.

### Logged
Application | MSSQLSERVER
Failed sign-ins and changed settings are on by default. A named instance writes as MSSQL$ and its name.

### Values
What each number means
18456 | A sign-in was refused.
18453, 18454 | A sign-in worked: with a Windows account, or with one of SQL Server's own. Off unless you ask for them.
15457 | A setting was changed. The text says which, from what and to what.

### Check
- Count the refusals for each address. Hundreds is guessing, and a few an hour is a program with an old password.
- Search 15457 for xp_cmdshell. If nobody planned it, treat the server as taken over.
- Look in 4688 for sqlservr.exe as the parent of cmd.exe or powershell.exe.

### Normal
A forgotten program with last year's password, every few minutes. 15457 appears when somebody installs or tunes the server.

### Queries
```powershell Who is guessing, and has anything been switched on?
Get-WinEvent -FilterHashtable @{LogName='Application'; Id=18456} |
  ForEach-Object { [regex]::Match($_.Message, "user '([^']*)'.*CLIENT: ([^\]]+)").Groups[1,2].Value -join ' from ' } |
  Group-Object | Sort-Object Count -Descending | Select-Object Count, Name -First 20
Get-WinEvent -FilterHashtable @{LogName='Application'; Id=15457} | Where-Object Message -match 'xp_cmdshell' | Select-Object TimeCreated, Message
```
```kql Microsoft Sentinel, the setting that runs commands
Event
| where EventLog == "Application" and Source startswith "MSSQL" and EventID == 15457
| where RenderedDescription has "xp_cmdshell" and RenderedDescription has "to 1"
| project TimeGenerated, Computer, RenderedDescription
```
