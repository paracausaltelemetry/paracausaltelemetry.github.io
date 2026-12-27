# Signing in and out

reviewed: 2026-12-27

## evt-4624
title: 4624: An account was successfully logged on
ids: 4624
also: successful logon, sign in, logon type, who logged in, session start, account logon success
category: authentication
attack: T1078
ms: 4624
links: evt-4625, evt-4672, evt-4634, evt-4648, rdp-21, attack-pass-the-hash, attack-rdp-abuse-and-session-hijacking

Somebody, or something, signed in to this computer and a session was opened for them. It is written on the computer that was reached, not the one they came from.

It answers who was on a computer, when, and from where. Every other record of that session carries the same TargetLogonId, so this is where an investigation starts.

### Record
log: Security log, event 4624 | on the computer that was signed in to
TargetUserName = r.lopez ~ adm.wong | Who signed in. ! An administrator, on an ordinary PC.
LogonType = 2 ~ 3 | How. The numbers are in the list below. ! Over the network, which is how a stolen password is used.
IpAddress = 127.0.0.1 ~ 10.0.4.57 | Where from. ! Another PC. They rarely need to talk to each other.
WorkstationName = WS-0412 ~ LAPTOP-07 | The name the other computer gave for itself. It can be made up. ! Not this administrator's computer.
AuthenticationPackageName = Negotiate ~ NTLM | How the password was checked. ! In a domain, Kerberos is usual. NTLM is what a stolen hash gives.
ElevatedToken = %%1843 ~ %%1842 | Whether the session has administrator rights: %%1842 is yes and %%1843 is no. ! Yes.
TargetLogonId = 0x8dcdc | The session's number, until the next restart.

### Logged
Security | Logon

### Values
What LogonType can say
2 | At the keyboard.
3 | Over the network, such as opening a shared folder.
4 | A scheduled task.
5 | A service that started.
7 | Unlocking the screen.
8 | Over the network, with the password readable by the program that took it.
9 | The same person, with another account's password for the network (runas /netonly).
10 | Remote Desktop.
11 | At the keyboard, with no domain controller in reach.

### Check
- Read LogonType first. It decides what the other fields mean.
- Search for TargetLogonId to see what the session did: 4672 for its rights, 4688 for the programs it started.
- Look for 4625 from the same address just before. Failures and then a success is a guessed password.

### Normal
Hundreds an hour on a server. Most are type 3 from computers, whose names end in $, and type 5 for services. Leave those two out and people begin to show.

### Queries
```powershell People who reached this computer, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; Type=$p[LogonType]; From=$p[IpAddress] }
  } |
  Where-Object { $_.Type -in 2,3,10,11 -and $_.User -notlike '*$' } |
  Group-Object User, Type, From | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one account on many computers within an hour
SecurityEvent
| where EventID == 4624 and LogonType == 3 and TargetUserName !endswith "$"
| summarize Computers = dcount(Computer) by TargetAccount, IpAddress, bin(TimeGenerated, 1h)
| where Computers >= 10
| sort by Computers desc
```

## evt-4625
title: 4625: An account failed to log on
ids: 4625
also: failed logon, failed login, bad password, wrong password, logon failure, brute force, password spray, failed logons
category: authentication
attack: T1110.001, T1110.003
ms: 4625
links: evt-4624, evt-4740, evt-4771, evt-4776, attack-password-spraying, attack-brute-force-and-password-guessing

A sign-in to this computer was refused. SubStatus says why.

It is how password guessing shows itself. The pattern tells you which kind: many failures for one name is guessing at a person, and one or two failures for each of many names is spraying a common password.

### Record
log: Security log, event 4625 | on the computer that refused
TargetUserName = r.lopez ~ administrator | The name that was tried. ! A name that every Windows has.
SubStatus = 0xc000006a ~ 0xc0000064 | Why it failed. The codes are in the list below. ! There is no such user, so somebody is guessing names.
IpAddress = - ~ 203.0.113.44 | Where from. Empty when it was at the keyboard. ! An address on the internet.
LogonType = 2 ~ 3 | How, with the same numbers as 4624. ! Over the network. Remote Desktop shows as 3 here when it asks for the password first.
WorkstationName = WS-0412 ~ - | The other computer's name. ! Not given.

### Logged
Security | Logon
Failures are on by default on servers. Check that they are on for PCs.

### Values
What SubStatus can say
0xC000006A | The name is right and the password is wrong.
0xC0000064 | There is no such name.
0xC0000234 | The account is locked.
0xC0000072 | The account is disabled.
0xC000006F | Outside the hours it is allowed.
0xC0000070 | Not allowed from that computer.
0xC0000071 | The password has expired.
0xC000015B | The password is right, but this account may not sign in that way here.

### Check
- Count the names for each address, and the addresses for each name.
- Look for a 4624 from the same address afterwards. That is the one that matters.
- A steady failure every few minutes, day and night, is a service or a phone with an old password.

### Normal
A few for each person, mostly first thing in the morning. A server that can be reached from the internet will never stop collecting them, so take it off the internet.

### Queries
```powershell Who was tried, and from where, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; From=$p[IpAddress]; Why='0x{0:X8}' -f $p[SubStatus] }
  } |
  Group-Object User, From, Why | Sort-Object Count -Descending | Select-Object Count, Name -First 20
```
```kql Microsoft Sentinel, one address and many names
SecurityEvent
| where EventID == 4625
| summarize Failures = count(), Names = dcount(TargetUserName) by IpAddress, bin(TimeGenerated, 1h)
| where Names >= 10
| sort by Names desc
```

## evt-4634
title: 4634 / 4647: An account was logged off
ids: 4634, 4647
also: User initiated logoff, logoff, logout, sign out, session end, logon session end
category: authentication
ms: 4634, 4647
links: evt-4624, rdp-4778, rdp-21, evt-4800

A session ended (4634), or somebody chose to sign out (4647). A person who signs out normally leaves both.

It gives a session its end. With 4624 you can say that an account was on a computer from this minute to that one.

### Record
log: Security log, event 4634 | on the computer that was signed in to
TargetUserName = r.lopez | Whose session it was.
TargetLogonId = 0x8dcdc | The session's number. Match it with the same number in 4624.
LogonType = 2 | How they had signed in. The numbers are listed under 4624.

### Logged
Security | Logoff

### Check
- Match TargetLogonId with 4624 on the same computer. The number starts again after a restart, so stay between two startups.
- Put the times of the two side by side with whatever you are investigating.
- If there is no 4634, do not assume that the session is still open. Windows does not always write one.

### Normal
For type 3 they come seconds after the sign-in, in great numbers. Only the ones for people at the keyboard, or over Remote Desktop, are worth reading.

### Queries
```powershell Start and end of each session at the keyboard or by Remote Desktop (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624,4647; StartTime=(Get-Date).AddDays(-2)} |
  ForEach-Object {
    $x = ([xml]$_.ToXml()).Event.EventData.Data
    $v = @{}; $x | ForEach-Object { $v[$_.Name] = $_.'#text' }
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; User=$v.TargetUserName; Session=$v.TargetLogonId; Type=$v.LogonType }
  } | Where-Object { $_.Id -eq 4647 -or $_.Type -in 2,10,11 } | Sort-Object Session, Time
```

## evt-4648
title: 4648: A logon was attempted using explicit credentials
ids: 4648
also: explicit credentials, runas, alternate credentials, netonly, lateral movement, explicit credential logon, explicit logon
category: authentication, lateral-movement
attack: T1078, T1021
ms: 4648
links: evt-4624, evt-4672, evt-4688, attack-smb-and-admin-share-lateral-movement, attack-overpass-the-hash

Somebody who was already signed in used a second account's name and password to start or reach something.

It is written on the computer they came from, with the name of the one they were going to. Few other events show the way out, so it is a good place to follow an intruder from one computer to the next.

### Record
log: Security log, event 4648 | on the computer they came from
SubjectUserName = adm.wong ~ j.smith | Who was signed in. ! An ordinary user.
TargetUserName = adm.wong-t0 ~ adm.wong | Whose password was used. ! Somebody else's, and an administrator's.
TargetServerName = localhost ~ fs01.corp.example | Where it was used. ! A server they have no work on.
ProcessName = C:\Windows\System32\svchost.exe ~ C:\Users\j.smith\AppData\Local\Temp\m.exe | The program that used it. ! It runs from a temporary folder.

### Logged
Security | Logon

### Check
- Compare the two names. Different people is the interesting case.
- Go to the server that is named, and find the 4624 for the same second.
- Look at the program. Scheduled tasks and "Run as administrator" explain most of them.

### Normal
Administrators with two accounts, scheduled tasks, and Windows itself now and then. Saved passwords for mapped drives do it as well.

### Queries
```powershell One person using another's account, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4648; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ By=$p[SubjectUserName]; Used=$p[TargetUserName]; On=$p[TargetServerName]; Program=$p[ProcessName] }
  } |
  Where-Object { $_.By -notlike '*$' -and $_.By -ne $_.Used } |
  Group-Object By, Used, On, Program | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one account going out to many servers
SecurityEvent
| where EventID == 4648 and SubjectUserName !endswith "$"
| where TargetServerName !in~ ("localhost", "-", "")
| summarize Servers = dcount(TargetServerName) by SubjectAccount, TargetAccount, Computer, bin(TimeGenerated, 1h)
| where Servers >= 5
```

## evt-4672
title: 4672: Special privileges assigned to new logon
ids: 4672
also: privileged logon, admin logon, sensitive privileges, SeDebugPrivilege, administrator signed in, privileged user logon, special logon
category: authentication, privilege
attack: T1078
ms: 4672
links: evt-4624, evt-4688, evt-4728, evt-4673

A session was opened with powerful rights, such as an administrator's. It comes in the same second as its 4624.

It is the simplest list there is of when administrators signed in, and where. An administrator's session on an ordinary PC is what a password thief waits for.

### Record
log: Security log, event 4672 | on the computer that was signed in to
SubjectUserName = SYSTEM ~ j.smith | Who has the rights. ! An ordinary user, who should not have any of these.
SubjectLogonId = 0x3e7 ~ 0x2f8d1a | The session's number. ! Search for this to find where they came from.
PrivilegeList = SeTcbPrivilege, SeSecurityPrivilege ~ SeDebugPrivilege, SeBackupPrivilege, SeTakeOwnershipPrivilege | The rights. The ones to know are in the list below. ! Enough to read every file and every program's memory.

### Logged
Security | Special Logon

### Values
Rights to look out for
SeDebugPrivilege | Read and change any program, including the one that holds passwords.
SeBackupPrivilege | Read any file, whatever its permissions.
SeRestorePrivilege | Write any file, whatever its permissions.
SeTakeOwnershipPrivilege | Become the owner of anything.
SeImpersonatePrivilege | Act as somebody who connects to it. Services need this.
SeLoadDriverPrivilege | Add code to the heart of Windows.
SeTcbPrivilege | Act as Windows itself.

### Check
- List the names over a week. Every person on it should be an administrator you know about.
- Match SubjectLogonId with TargetLogonId in 4624, for the address and the way they signed in.
- For an unexpected name, find out which group gave them the rights: 4728, 4732 or 4756.

### Normal
SYSTEM, LOCAL SERVICE and NETWORK SERVICE fill the log. Leave those three out, and computer names that end in $.

### Queries
```powershell People who signed in with powerful rights, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4672; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object { $p = $_.Properties.Value; $p[SubjectUserName] } |
  Where-Object { $_ -notin 'SYSTEM','LOCAL SERVICE','NETWORK SERVICE' -and $_ -notlike '*$' } |
  Group-Object | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, administrators seen on a computer for the first time in 14 days
let before = SecurityEvent
| where TimeGenerated between (ago(14d) .. ago(1d)) and EventID == 4672
| distinct SubjectAccount, Computer;
SecurityEvent
| where TimeGenerated > ago(1d) and EventID == 4672 and SubjectUserName !endswith "$"
| join kind=leftanti before on SubjectAccount, Computer
| summarize First = min(TimeGenerated) by SubjectAccount, Computer
```

## evt-4627
title: 4627: Group membership information
ids: 4627
also: groups at logon, group membership at sign in, token groups
category: authentication
attack: T1078
ms: 4627
links: evt-4624, evt-4672, evt-4728, attack-golden-ticket

Every group that an account belonged to at the moment it signed in. It arrives beside 4624.

A person's groups change, and the directory only shows them as they are now. This keeps the list as it was at the time.

### Record
log: Security log, event 4627 | on the computer that was signed in to
TargetUserName = r.lopez ~ r.lopez | Who signed in. ! Not an administrator in the directory.
TargetLogonId = 0x8dcdc | The session's number, as in 4624.
GroupMembership = %{S-1-5-21-1004336348-1177238915-682003330-513} %{S-1-1-0} ~ %{S-1-5-21-1004336348-1177238915-682003330-513} %{S-1-5-21-1004336348-1177238915-682003330-512} | The groups, as numbers. 513 is Domain Users. ! 512 is Domain Admins. A forged ticket can claim a group the account is not in.
EventCountTotal = 1 | A long list is split over several records. This says how many.

### Logged
Security | Group Membership
Audit Logon has to be on as well.

### Check
- Look for numbers that end in -512, -518 or -519 and S-1-5-32-544: the domain's and the computer's administrators.
- Compare the list with the account's groups in the directory. A group that is only here points to a forged ticket.
- If EventCountTotal is more than 1, collect all of them before you decide.

### Normal
One for each sign-in, reported by the computer itself.

### Queries
```powershell Sign-ins with Domain Admins rights, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4627; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[TargetUserName]; Groups=[string]$p[GroupMembership] }
  } | Where-Object Groups -match '-512\}'
```

## evt-4649
title: 4649: A replay attack was detected
ids: 4649
on: windows, identity
also: KRB_AP_ERR_REPEAT, Kerberos replay, replayed ticket
category: authentication, kerberos
attack: T1558
ms: 4649
links: evt-4768, evt-4769, attack-pass-the-ticket

A domain controller was given exactly the same Kerberos message twice, and refused the second one.

Somebody may have copied the message as it went past and sent it again. Far more often, a network device has sent the same packet twice.

### Record
log: Security log, event 4649 | on the domain controller
TargetUserName = r.lopez | Whose message was repeated.
WorkstationName = WS-0412 | The computer it came from.
AuthenticationPackage = Kerberos | How they were signing in.
SubjectUserName = DC01$ | The domain controller that noticed.

### Logged
Security | Other Logon/Logoff Events

### Check
- Ask the network team about a routing loop, a load balancer or a repeated link on the path to this domain controller.
- See whether one computer or one account is behind all of them.
- For one account only, check 4624 and 4769 for that name from any other address.

### Normal
It should be silent. A run of them from one site, starting on the day that something was changed in the network, is a fault and not an attack.

### Queries
```powershell Every one, with the name and computer (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4649} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[TargetUserName]; From=$p[WorkstationName] }
  }
```

## evt-4675
title: 4675: SIDs were filtered
ids: 4675
on: windows, identity
also: SID filtering, trust filtering, foreign SID removed
category: authentication
attack: T1134.005
ms: 4675
links: evt-4765, evt-4706, attack-domain-trust-abuse
source: Microsoft, securing trusts | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc755321(v=ws.10)

Somebody from a trusted domain signed in with identities that their domain has no right to hand out, and Windows took those away.

It is the defence at the border between two domains doing its job. If the identity that was removed belonged to one of your administrators, somebody in the other domain has tried to be one.

### Record
log: Security log, event 4675 | on the domain controller
TargetUserName = p.novak | Who signed in.
TargetDomainName = PARTNER | Their own domain.
SidList = S-1-5-21-1202660629-789336058-1343024091-2231 ~ S-1-5-21-1004336348-1177238915-682003330-519 | What was taken away. ! Your own Enterprise Admins.
TdoDirection = 2 | Which way the trust runs: 1 they trust you, 2 you trust them, 3 both.

### Logged
Security | Logon

### Check
- Compare the start of each number in SidList with your own domain's. Yours should never come from outside.
- Ask the other domain's administrators about the account that is named.
- List your trusts, and close those that nobody uses.

### Normal
During a merger people carry old identities, and those are filtered too. They belong to the other domain, or to one that has gone.

### Queries
```powershell What was taken away, and from whom (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4675} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[TargetUserName]; From=$p[TargetDomainName]; Removed=[string]$p[SidList] }
  }
```

## evt-4964
title: 4964: Special groups have been assigned to a new logon
ids: 4964
also: special groups, SpecialGroups registry, watch a group sign in
category: authentication, privilege
attack: T1078
ms: 4964
links: evt-4672, evt-4624, evt-4627
source: Microsoft, Audit Special Logon | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-special-logon

A member of a group that you chose has signed in. Windows writes nothing until you give it a list of groups.

It is a tripwire that you set yourself. Put Domain Admins on the list of every ordinary PC, and each of these is a rule being broken.

### Record
log: Security log, event 4964 | on the computer that was signed in to
TargetUserName = adm.wong | Who signed in.
SidList = %{S-1-5-21-1004336348-1177238915-682003330-512} | Which of your groups they are in. This one is Domain Admins.
TargetLogonId = 0x4a3c70 | The session's number, to look for in 4624.

### Logged
Security | Special Logon
Then list the groups in the registry, as a text value named SpecialGroups under HKLM\SYSTEM\CurrentControlSet\Control\Lsa\Audit, with a semicolon between them.

### Check
- Find the matching 4624, to see how they signed in and from where.
- Ask them why, on the same day. If they cannot remember, assume that it was not them.
- Check that the list is still in place on every PC. An intruder can empty it.

### Normal
None on ordinary PCs. If it fires on servers that administrators do manage, take those off the list.

### Queries
```powershell Which groups are being watched on this computer
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa\Audit' -Name SpecialGroups -ErrorAction SilentlyContinue |
  Select-Object SpecialGroups
```
```kql Microsoft Sentinel, every one
SecurityEvent
| where EventID == 4964
| project TimeGenerated, Computer, TargetAccount
```

## evt-4800
title: 4800 / 4801: The workstation was locked or unlocked
ids: 4800, 4801, 4802, 4803
also: The workstation was locked, The workstation was unlocked, The screen saver was invoked, The screen saver was dismissed, screen lock, screen unlock
category: authentication
ms: 4800, 4801, 4802, 4803
links: evt-4624, evt-4634, rdp-4778

The screen was locked (4800) or unlocked (4801). With 4802 the screen saver came on, and with 4803 it went away.

It shows when somebody was at their desk. That can settle whether a person or a program did something at a given minute.

### Record
log: Security log, event 4800 | on the PC
TargetUserName = r.lopez | Whose screen it was.
TargetLogonId = 0x8dcdc | Their session, as in 4624.
SessionId = 1 | The desktop's number. Someone on Remote Desktop has a higher one.

### Logged
Security | Other Logon/Logoff Events

### Check
- Set the times beside what you are investigating. Work done on a locked PC was not done at its keyboard.
- Unlocking also leaves a 4624 of type 7, which is on by default. Use that where these are missing.
- Treat it with care. These are records of a person's day, so look at them only for a reason you could explain.

### Normal
Several pairs a day for everybody.

### Queries
```powershell Locked and unlocked, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4800,4801; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; What=@{4800='locked';4801='unlocked'}[$_.Id]; User=$p[TargetUserName] }
  } | Sort-Object Time
```

## evt-4825
title: 4825: A user was denied the access to Remote Desktop
ids: 4825
also: Remote Desktop denied, RDP access denied, not a member of Remote Desktop Users
category: authentication, lateral-movement
attack: T1021.001
links: evt-4625, rdp-1149, rdp-21, evt-4728, attack-rdp-abuse-and-session-hijacking
source: Randy Franklin Smith, event 4825 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4825

Somebody gave the right name and password for Remote Desktop, but the account is not allowed to use it on this computer.

The password was correct. If the owner did not try it, someone else has it and is looking for a door that opens.

### Record
log: Security log, event 4825 | on the computer that refused
AccountName = r.lopez ~ srv-backup | Who was refused. ! A service account. No person should use it.
ClientAddress = 10.0.4.31 ~ 10.0.4.57 | Where from. ! The same address was refused on six other servers.
AccountDomain = CORP | The account's domain.

### Logged
Security | Other System Events
Microsoft does not list this number under any setting. Randy Franklin Smith's guide puts it here.

### Check
- Ask the owner of the account. If it was not them, change the password now.
- Look for the same address on other computers, for more refusals and for any success.
- Resist the easy fix of adding the account to Remote Desktop Users before you know who it was.

### Normal
A new member of staff on their first day, or a server that people used to reach and no longer may.

### Queries
```powershell Who was refused, and from where (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4825} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[AccountName]; From=$p[ClientAddress] }
  }
```

## rdp-1149
title: RDP 1149 / 261: Somebody connected to Remote Desktop
ids: 1149, 261
also: User authentication succeeded, RemoteConnectionManager, Remote Desktop connection, terminal services, RDP logon, RemoteConnectionManager 1149
category: lateral-movement, network
attack: T1021.001
links: rdp-21, rdp-4778, evt-4624, evt-4625, attack-rdp-abuse-and-session-hijacking
source: Ponder the Bits, Windows event logs for Remote Desktop | https://ponderthebits.com/2018/02/windows-rdp-related-event-logs-identification-tracking-and-investigation/
source: Remote Desktop events that intruders leave | https://osdfir.blogspot.com/2015/02/remote-desktop-connections-terminal.html

Remote Desktop on this computer was contacted. 261 says that a connection arrived, and 1149 names the user and the address behind it.

Windows describes 1149 as "User authentication succeeded", and that is misleading. It does not prove that anybody got in. For that you need event 21 or 4624.

### Record
log: RemoteConnectionManager log, event 1149 | on the computer that was contacted
Param1 = adm.wong ~ administrator | The user name that was given. ! The first name that a guesser tries.
Param2 = CORP ~ KALI | The domain that was given. Often the sender's own computer name. ! Not a computer of yours.
Param3 = 10.0.4.31 ~ 203.0.113.44 | The address it came from. ! The internet.

### Logged
Microsoft-Windows-TerminalServices-RemoteConnectionManager/Operational | Microsoft-Windows-TerminalServices-RemoteConnectionManager
On by default.

### Check
- Look for event 21 from the same address a few seconds later, which means that they did sign in.
- Read Param2 even when nothing came of it. It can give away the name of the sender's own computer.
- If the address is outside your network, find out why this computer can be reached at all.

### Normal
Administrators, from the few computers they work on. This log is small and is kept for a long time, so it often goes back further than the Security log.

### Queries
```powershell Names and addresses that reached Remote Desktop (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-TerminalServices-RemoteConnectionManager/Operational'; Id=1149} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[Param1]; Domain=$p[Param2]; From=$p[Param3] }
  }
```

## rdp-21
title: RDP 21 / 23 / 24 / 25: Remote Desktop sessions
ids: 21, 22, 23, 24, 25, 39, 40
also: Session logon succeeded, Session logoff succeeded, Session has been disconnected, Session reconnection succeeded, LocalSessionManager, tscon, session hijacking, LocalSessionManager 21
category: lateral-movement, authentication
attack: T1021.001, T1563.002
links: rdp-1149, rdp-4778, rdp-1024, evt-4624, attack-rdp-abuse-and-session-hijacking
source: Ponder the Bits, Windows event logs for Remote Desktop | https://ponderthebits.com/2018/02/windows-rdp-related-event-logs-identification-tracking-and-investigation/
source: MITRE ATT&CK, RDP Hijacking | https://attack.mitre.org/techniques/T1563/002/

The life of a desktop session: signed in, disconnected, reconnected and signed out. Each number is one of those steps.

It proves that somebody really reached the desktop, and for how long. It also shows one session being taken over by another.

### Record
log: LocalSessionManager log, event 21 | on the computer that was reached
User = CORP\adm.wong ~ CORP\srv-backup | Who. ! A service account has no use for a desktop.
SessionID = 3 | The session's number. Follow it through the other events.
Address = LOCAL ~ 10.0.4.57 | Where from. LOCAL means at the keyboard. ! An ordinary PC.

### Logged
Microsoft-Windows-TerminalServices-LocalSessionManager/Operational | Microsoft-Windows-TerminalServices-LocalSessionManager
On by default.

### Values
What each number means
21, 22 | Signed in, then the desktop appeared.
23 | Signed out.
24 | Disconnected. The programs carry on running.
25 | Came back to a session that was still open.
39 | One session was disconnected by another. If the two numbers differ, somebody was pushed out.
40 | Disconnected or reconnected, with a reason code.

### Check
- Follow one SessionID from 21 to 23, and note each address on the way.
- For a 25, compare the address with the one before. A new address may be a new person.
- For a 39 with two different numbers, find out who owned the second session.

### Normal
Most people close the window, which leaves 24, and return the next morning, which leaves 25. LOCAL is somebody at the computer itself.

### Queries
```powershell Every session from another computer (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-TerminalServices-LocalSessionManager/Operational'; Id=21,24,25} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; User=$p[User]; Session=$p[SessionID]; From=$p[Address] }
  } | Where-Object From -ne 'LOCAL'
```

## rdp-1024
title: RDP 1024 / 1102: Somebody used Remote Desktop from this computer
ids: 1024, 1102, 1026, 1029
also: RDP ClientActiveX is trying to connect to the server, RDP client log, outgoing Remote Desktop, mstsc
category: lateral-movement
attack: T1021.001
links: rdp-21, rdp-1149, evt-4648, attack-rdp-abuse-and-session-hijacking
source: Ponder the Bits, Windows event logs for Remote Desktop | https://ponderthebits.com/2018/02/windows-rdp-related-event-logs-identification-tracking-and-investigation/
source: The DFIR Spot, logs from Remote Desktop | https://www.thedfirspot.com/post/lateral-movement-remote-desktop-protocol-rdp-event-logs
source: nullsec.us, what is in event 1029 | https://nullsec.us/windows-event-id-1029-hashes/

The Remote Desktop program on this computer set out to reach another one. 1024 has the name that was typed, and 1102 the address.

Most Remote Desktop records are on the computer that was reached. This one is on the computer it was done from, which is where an intruder is sitting.

### Record
log: RDPClient log, event 1024 | on the computer they came from
Name = Server Name | A label, always the same.
Value = fs01.corp.example ~ dc01.corp.example | The computer they were going to. ! A domain controller, from an ordinary PC.
CustomLevel = Info | Nothing to learn here.

### Logged
Microsoft-Windows-TerminalServices-RDPClient/Operational | Microsoft-Windows-TerminalServices-ClientActiveXCore
On by default.

### Values
What each number means
1024 | Trying to connect, by name.
1102 | Connecting, by address. It has nothing to do with 1102 in the Security log.
1026 | Disconnected, with a reason code.
1029 | The user name, scrambled with SHA-256. Scramble the names you suspect in the same way, and compare.

### Check
- Read Value, and ask whether this person has work on that computer.
- Go there, and look for events 21 and 1149 at the same time.
- Follow the chain. The computer they reached has a log like this too.

### Normal
Administrators have long lists. An ordinary PC has an empty log.

### Queries
```powershell Where this computer went by Remote Desktop
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-TerminalServices-RDPClient/Operational'; Id=1024,1102} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; Server=$p[Value]; Who=$_.UserId }
  }
```

## rdp-4778
title: 4778 / 4779: A session was reconnected / disconnected
ids: 4778, 4779
also: A session was reconnected to a Window Station, A session was disconnected from a Window Station, session reconnect, session disconnect, fast user switching, RDP reconnect
category: lateral-movement, authentication
attack: T1021.001, T1563.002
ms: 4778, 4779
links: rdp-21, rdp-1149, evt-4624, evt-4634

Somebody came back to a desktop that was still open (4778), or left one open and went away (4779).

It has something the other Remote Desktop records lack: the name of the computer at the far end, beside its address.

### Record
log: Security log, event 4778 | on the computer that was reached
AccountName = adm.wong ~ adm.wong | Whose session it is. ! They left it open at six, and went home.
ClientName = LAPTOP-07 ~ DESKTOP-Q7R2 | The computer they came back from. ! Not theirs, and not one of yours.
ClientAddress = 10.0.4.31 ~ 10.0.4.57 | Its address. ! A different one from the 4779 before.
SessionName = RDP-Tcp#3 | RDP-Tcp is Remote Desktop. Console is the keyboard, or switching between users.

### Logged
Security | Other Logon/Logoff Events

### Check
- Compare ClientName and ClientAddress with the 4779 that came before.
- Ask the owner whether they reconnected.
- Set servers to sign people out some time after they disconnect, so that nothing is left to take over.

### Normal
The same person and the same computer, going away for lunch. Switching users on a shared PC leaves these as well, with Console and Unknown.

### Queries
```powershell Sessions that came back from a different computer (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4778,4779} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; User=$p[AccountName]; Client=$p[ClientName]; From=$p[ClientAddress] }
  } | Sort-Object User, Time
```
