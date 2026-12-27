# The Windows firewall

reviewed: 2026-12-27

## evt-fw-2097
title: Firewall 2097 / 4946: A firewall rule was added or changed
ids: 2004, 2005, 2006, 2071, 2097, 2099, 2052, 2033, 4946, 4947, 4948
on: windows, network
also: Windows Firewall exception list, A rule was added, A rule was modified, A rule was deleted, All rules have been deleted, netsh advfirewall, New-NetFirewallRule, firewall rule added
category: defense-evasion
attack: T1686.003
ms: 4946, 4947, 4948
links: evt-fw-2003, evt-5156, evt-4688, attack-log-clearing-and-defence-impairment
source: MITRE ATT&CK, Windows Host Firewall | https://attack.mitre.org/techniques/T1686/003/
source: Sigma, a rule for a program in an odd folder | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/firewall_as/win_firewall_as_add_rule_susp_folder.yml

Somebody opened or closed a hole in this computer's firewall.

An intruder who wants to come back needs a way in. One line of a command opens a port for their own program, or opens Remote Desktop to the whole world.

### Record
log: Firewall log, event 2097 | on the computer with the rule
RuleName = Microsoft Teams ~ Core Networking - Update | Its name. Anybody can choose any name. ! It sounds like one of Windows' own.
ApplicationPath = C:\Program Files\WindowsApps\MSTeams\ms-teams.exe ~ C:\Users\Public\svc.exe | The program that it is for. ! Nothing that you installed is kept in Public.
Direction = 1 | 1 is coming in, and 2 is going out.
Action = 3 | 3 lets it through, and 2 blocks it.
LocalPorts = * ~ 4444 | Which port. * is any. ! One that no product of yours uses.
RemoteAddresses = LocalSubnet ~ * | Who may use it. ! Anybody at all.
ModifyingApplication = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\netsh.exe | The program that added the rule. ! The old command for changing the firewall.

### Logged
Microsoft-Windows-Windows Firewall With Advanced Security/Firewall | Microsoft-Windows-Windows Firewall With Advanced Security
On by default. The Security log can hold a copy (4946 to 4948), but it has only the rule's name and number, and needs Audit MPSSVC Rule-Level Policy Change.

### Values
Which number to look for
2097, 2099 | Added, changed. Windows 11, as it is now.
2071 | Added. Earlier versions of Windows 11.
2004, 2005 | Added, changed. Windows 10 and Server.
2006, 2052 | Deleted: older versions, then newer.
2033 | Every rule was deleted.
4946, 4947, 4948 | Added, changed, deleted. The copy in the Security log.

### Check
- Look at ApplicationPath, LocalPorts and RemoteAddresses together. The name proves nothing.
- See what ran netsh.exe or PowerShell at that moment, in 4688.
- Search other computers for a rule with the same name.

### Normal
Installers add rules for their own programs, and Windows adds many of its own each time that it updates. Rules from group policy are not in 4946 to 4948.

### Queries
```powershell Rules added for programs outside the usual folders
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Firewall With Advanced Security/Firewall'; Id=2004,2071,2097} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Name=$p[RuleName]; Program=$p[ApplicationPath]; Port=$p[LocalPorts]; From=$p[RemoteAddresses]; By=$p[ModifyingApplication] }
  } | Where-Object { $_.Program -and $_.Program -notmatch '^(C:\\Program Files|C:\\Windows|System|%)' }
```
```kql Microsoft Sentinel, if you collect the Security copy
SecurityEvent
| where EventID in (4946, 4947, 4948)
| parse EventData with * 'RuleName">' RuleName '<' *
| project TimeGenerated, Computer, EventID, RuleName
```

## evt-fw-2003
title: Firewall 2003 / 5025: The firewall was switched off or changed
ids: 2002, 2003, 2010, 2082, 2083, 4949, 4950, 4956, 5024, 5025, 5027, 5030
on: windows, network
also: Windows Firewall setting has changed, firewall disabled, firewall turned off, The Windows Firewall service was stopped, Windows Firewall settings were restored to the default values, network profile changed
category: defense-evasion
attack: T1686.003
ms: 4949, 4950, 4956, 5024, 5025, 5027
links: evt-fw-2097, evt-7040, def-5001
source: Microsoft, the firewall's settings and their numbers | https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-fasp/5a6e0d39-802d-456b-b483-c7360566fcdd
source: Sigma, the firewall's settings were changed | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/firewall_as/win_firewall_as_setting_change.yml

A setting for the whole firewall changed (2003), or the firewall itself stopped (5025). One rule opens one hole, and this can take down the wall.

"Turn it off and see if that helps" is common advice, and people forget to turn it on again. Ransomware crews do it on purpose, on every computer at once.

### Record
log: Firewall log, event 2003 | on the computer
Profiles = 2 ~ 1 | Which network this is for: 1 is work (domain), 2 is private and 4 is public. ! The company's own network.
SettingType = 1 | Which setting. 1 is the main switch, for whether the firewall is on.
SettingValueString = Yes ~ No | What it was set to. ! Off.
ModifyingApplication = C:\Windows\System32\SecurityHealthService.exe ~ C:\Windows\System32\netsh.exe | The program that did it. ! A command.

### Logged
Microsoft-Windows-Windows Firewall With Advanced Security/Firewall | Microsoft-Windows-Windows Firewall With Advanced Security
On by default. The Security log's copies need Audit MPSSVC Rule-Level Policy Change (4950, 4949, 4956) and Audit Other System Events (5024, 5025).

### Values
What each number means
2003, 2082 | A setting changed for one kind of network. 2082 is on some versions of Windows 11.
2002, 2083 | A setting changed for all of them.
2010, 4956 | The computer moved to another kind of network.
4950 | A setting changed: the copy in the Security log.
4949 | Everything was put back to how it came.
5024, 5025 | The firewall started, stopped.
5027, 5030 | It could not read its rules, could not start.

### Check
- See how it is now, on every computer, with the command below.
- For 5025 at any time other than a shutdown, find out what stopped it. Windows does not do so by itself.
- For 2010 or 4956, a move to public or private can mean that the computer lost touch with the domain.

### Normal
5025 and 5024 at every shutdown and start. 2010 each time that a laptop changes network.

### Queries
```powershell Is it on now?
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, LogBlocked
```
```powershell Every change to its settings
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Firewall With Advanced Security/Firewall'; Id=2002,2003,2082,2083} |
  Select-Object TimeCreated, Id, Message | Format-List
```

## evt-5156
title: 5156 / 5158: A connection was allowed
ids: 5154, 5155, 5156, 5158, 5159
on: windows, network
also: Windows Filtering Platform has permitted a connection, permitted a bind to a local port, permitted an application or service to listen on a port, WFP, network connection
category: command-and-control, lateral-movement
attack: T1071, T1049
ms: 5154, 5155, 5156, 5158, 5159
links: evt-5157, sysmon-3, evt-4688, attack-c2-beaconing

A program connected to another computer, or was connected to. The record has the program, both addresses and both ports.

It answers a question that a network firewall cannot: which program on this computer was talking to that address? The price is one of the busiest records that Windows can write.

### Record
log: Security log, event 5156 | on the computer that made the connection
Application = \device\harddiskvolume3\program files\google\chrome\application\chrome.exe ~ \device\harddiskvolume3\windows\system32\notepad.exe | The program, written as Windows sees the disk. ! Notepad has no reason to use the network.
Direction = %%14593 | %%14592 is coming in, and %%14593 is going out.
SourceAddress = 10.0.4.31 | This computer, when it is going out.
DestAddress = 198.51.100.20 ~ 203.0.113.44 | The other computer. ! An address that nobody knows.
DestPort = 443 | The port over there.
Protocol = 6 | 6 is TCP, 17 is UDP and 1 is ping.
ProcessID = 7284 | Take it to 4688 for the command. This one is in ordinary numbers, and 4688 is in hexadecimal.

### Logged
Security | Filtering Platform Connection
Sysmon 3 does the same job, and can be told to leave out what you know.

### Values
What each number means
5156 | A connection was allowed.
5158 | A program took a port on this computer. It comes just before 5156.
5154 | A program began to wait for connections, as a server does.
5155, 5159 | The same two, refused.

### Check
- Look for programs that should not be on the network: notepad, calc, rundll32, regsvr32, dllhost.
- For 5154, look for a program outside Program Files and Windows that is waiting for connections.
- Look for a steady beat: the same program and address every sixty seconds.

### Normal
Hundreds a minute. Turn it on for one computer while you look into something, or for a few servers that should talk to very little.

### Queries
```powershell Which programs went where, last hour (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5156; StartTime=(Get-Date).AddHours(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    if ($p[Direction] -eq '%%14593') {
      [pscustomobject]@{ Program=Split-Path $p[Application] -Leaf; To=$p[DestAddress]; Port=$p[DestPort] }
    }
  } | Group-Object Program, To, Port | Sort-Object Count | Select-Object Count, Name
```
```kql Microsoft Sentinel, programs that should not be on the network
SecurityEvent
| where EventID == 5156
| parse EventData with * 'Application">' App '<' * 'DestAddress">' To '<' * 'DestPort">' Port '<' *
| where App has_any ("notepad.exe", "calc.exe", "regsvr32.exe", "rundll32.exe")
| summarize Times = count() by Computer, App, To, Port
```

## evt-5157
title: 5157 / 5152: A connection was blocked
ids: 5152, 5153, 5157, 5031
on: windows, network
also: Windows Filtering Platform has blocked a connection, blocked a packet, WFP drop, firewall block, Windows Firewall blocked an application from accepting incoming connections
category: discovery, lateral-movement
attack: T1046
ms: 5152, 5157, 5031
links: evt-5156, evt-fw-2097, attack-port-scanning-and-service-discovery

The firewall on this computer refused a connection (5157), dropped a single packet (5152) or stopped a program from waiting for connections (5031).

One computer that knocks on many ports, or on the same port of many computers, is looking for a way in. This sees it from the inside, where a network firewall may not.

### Record
log: Security log, event 5157 | on the computer that refused
Application = System ~ - | The program that it was for. ! None. Nothing here uses that port.
Direction = %%14592 | %%14592 is coming in.
SourceAddress = 10.0.4.1 ~ 10.0.4.57 | Who knocked. ! An ordinary PC.
DestPort = 137 ~ 3389 | Which port. ! Remote Desktop, and a minute later 22, 445 and 5985.
Protocol = 17 ~ 6 | 17 is UDP and 6 is TCP. ! TCP.
FilterRTID = 72310 | The rule that refused it. The command below says which one that is.

### Logged
Security | Filtering Platform Connection, Filtering Platform Packet Drop
5157 and 5031 are in the first setting, and 5152 in the second, which is far busier.

### Check
- Count the ports for each address. Ten or more in a minute is a scan.
- Ask the same of other computers: is the same address knocking there?
- To see which rule it was, run "netsh wfp show filters" and look for FilterRTID in the file that it writes.

### Normal
Constant small noise from printers, phones and televisions that announce themselves. Leave out the ports for those: 137, 138, 1900, 5353 and 5355.

### Queries
```powershell Who knocks on many ports, last hour (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5157; StartTime=(Get-Date).AddHours(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    if ($p[Direction] -eq '%%14592') { [pscustomobject]@{ From=$p[SourceAddress]; Port=$p[DestPort] } }
  } | Group-Object From |
  Select-Object Name, @{n='Ports';e={($_.Group.Port | Sort-Object -Unique).Count}} | Sort-Object Ports -Descending
```
```kql Microsoft Sentinel, one address and many ports
SecurityEvent
| where EventID == 5157
| parse EventData with * 'SourceAddress">' From '<' * 'DestPort">' Port '<' *
| summarize Ports = dcount(Port), Computers = dcount(Computer) by From, bin(TimeGenerated, 5m)
| where Ports >= 10 or Computers >= 10
```
