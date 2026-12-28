# Techniques that have no attack page of their own

reviewed: 2026-12-28

## tech-t1078
title: Valid accounts: signing in like anybody else (T1078)
also: Valid Accounts, Legitimate Credentials, Account Abuse, stolen credentials, dormant account
attack: T1078, T1078.002, T1078.003, T1078.004
links: evt-4624, evt-4672, evt-4648, attack-cloud-account-takeover, attack-vpn-account-abuse, attack-credential-stuffing, tech-t1098
source: MITRE ATT&CK, Valid Accounts | https://attack.mitre.org/techniques/T1078/
source: Microsoft, what risk detections mean | https://learn.microsoft.com/en-us/entra/id-protection/concept-identity-protection-risks

Somebody uses a real name and a real password. Nothing is broken into, no malware is needed, and the log says that the sign-in worked.

So a single record never gives it away. You find it by knowing what this account usually does, and noticing when it does something else.

### Record
log: Security event 4624 | on a file server
TimeCreated = 2026-12-02 09:04 ~ 2026-12-06 03:12 | When. ! It is a Sunday, at three in the morning.
TargetUserName = svc-backup | Whose account. It is the same on both sides, and it is real.
LogonType = 5 ~ 10 | How they signed in: 5 is a service starting, and 10 is Remote Desktop. ! A service does not use a desktop. A person is behind this account now.
IpAddress = - ~ 192.0.2.61 | Where from. ! A service on this computer has no address. This is somebody's laptop.
ElevatedToken = %%1842 | Whether it has full administrator rights. %%1842 means yes.
then: Next, take the TargetLogonId from this record and look for the same number in event 4688. It lists what they ran.

### Which
What to compare with what is usual
Time | A day worker at night.
Place | A new country, a new network, or two places too far apart.
Computer | One that this account has never used.
Way in | A service account at a desktop.
What next | Straight to a new server, a new inbox rule or a new admin.

### Check
- Look back 30 days for this account, and list its usual computers, times and ways in.
- Ask the owner, by phone and not by email. If the account was taken, the inbox was too.
- See whether it belongs to somebody who has left. Old accounts that were never closed are a favourite.

### Commands
```kql Accounts using a computer for the first time in 30 days
let before = SecurityEvent
  | where TimeGenerated between (ago(30d) .. ago(1d)) and EventID == 4624
  | distinct TargetAccount, Computer;
SecurityEvent
| where TimeGenerated > ago(1d) and EventID == 4624 and LogonType in (2, 3, 10)
| join kind=leftanti before on TargetAccount, Computer
| summarize First=min(TimeGenerated), From=make_set(IpAddress, 5) by TargetAccount, Computer, LogonType
```
```powershell Accounts that nobody has used for 90 days, on a domain controller
Search-ADAccount -AccountInactive -TimeSpan 90 -UsersOnly |
  Where-Object Enabled | Select-Object SamAccountName, LastLogonDate
```

### Normal
People travel, change laptops and work late before a deadline. New starters look strange for a month. One oddity is a question, and three together (new place, new computer, new behaviour) are worth stopping the account for.

### Stop
- Ask for a second step at every sign-in from outside, with a passkey or a security key where you can.
- Give service accounts no right to sign in at a desktop, and use managed ones that change their own passwords.
- Close accounts on the day that people leave.

## tech-t1098
title: Account manipulation: giving an account more than it had (T1098)
also: Account Manipulation, Group Membership Change, Privilege Persistence, AdminSDHolder
attack: T1098, T1098.001, T1098.007
links: evt-4728, evt-4738, evt-4722, evt-4723, evt-5136, evt-4780, tech-t1136, attack-shadow-credentials
source: MITRE ATT&CK, Account Manipulation | https://attack.mitre.org/techniques/T1098/
source: MITRE ATT&CK, additional groups | https://attack.mitre.org/techniques/T1098/007/
source: Microsoft, protected accounts and groups | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/appendix-c--protected-accounts-and-groups-in-active-directory

Here nobody makes a new account. They change one that exists: put it in a stronger group, reset its password, wake it up again or add a second key to it.

It gives somebody a way back that survives a clean computer. A password reset may not close it either, because the group and the extra key are still there.

### Record
log: Security event 4728, somebody joined a group | on a domain controller
SubjectUserName = helpdesk1 ~ svc-print | Who did it. ! An account for printers has no reason to run the directory.
MemberName = CN=Jo Patel,OU=Staff,DC=lab,DC=example ~ CN=svc-old,OU=Disabled,DC=lab,DC=example | Who was added. ! It was in the folder for accounts that were switched off.
TargetUserName = Finance-Read ~ Domain Admins | Which group (the record calls it a user). ! This is full control of the domain.
SubjectLogonId = 0x5e1a02 ~ 0x9c31fe | The session it was done in. ! Search for this number, to see where that session came from.
then: Look for event 4722 just before it, which would be the old account being switched back on.

### Which
What was changed, and the event that says so
Joined a group | 4728, 4732 or 4756.
Password reset by somebody else | 4724.
Switched back on | 4722.
Its settings changed | 4738.
A new key or right in the directory | 5136.
Something in Entra ID | The audit log, as "Add member to role" or "Update application".

### Check
- Match each change with a ticket. Powerful groups change so seldom that you can do this for all of them.
- Look inside the groups that are inside the group. Nobody reads those.
- See whether the member left again within the hour. In, use it, and out is a pattern.

### Commands
```powershell Everybody in the strongest groups, including through other groups
'Domain Admins', 'Enterprise Admins', 'Administrators', 'Account Operators', 'Backup Operators' | ForEach-Object {
  $group = $_
  Get-ADGroupMember $group -Recursive | Select-Object @{ n = 'Group'; e = { $group } }, SamAccountName, objectClass
}
```
```kql Changes to powerful groups in the last week
SecurityEvent
| where TimeGenerated > ago(7d) and EventID in (4728, 4732, 4756)
| where TargetUserName has_any ("Admins", "Administrators", "Operators")
| project TimeGenerated, Computer, SubjectAccount, MemberName, TargetUserName
```

### Normal
A help desk adds people to ordinary groups and resets passwords all day. Projects that end produce a batch of removals. What stands out is a powerful group, an account that does not do this work, or a change with nothing written down.

### Stop
- Let an alert go to a person each time a powerful group changes.
- Give admin rights for an hour at a time, with approval, and not for ever.
- After a break-in, compare every group and key with a copy from before it.

## tech-t1136
title: Creating an account: a door of their own (T1136)
also: Create Account, Backdoor Account, Rogue Account, net user, New-LocalUser
attack: T1136, T1136.001, T1136.002, T1136.003
links: evt-4720, evt-4728, evt-4741, evt-4688, tech-t1098, tech-t1564
source: MITRE ATT&CK, Create Account | https://attack.mitre.org/techniques/T1136/
source: MITRE ATT&CK, Local Account | https://attack.mitre.org/techniques/T1136/001/
source: Microsoft, events to watch | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/appendix-l--events-to-monitor

Once inside, somebody makes an account for themselves. It can be on one computer, in the domain or in the cloud.

They no longer need the password that they stole, or any malware. It is also one of the easiest things to catch, as an ordinary computer hardly ever gains an account.

### Steps
who: pc = PC-07 | somebody has admin rights here | laptop
who: sam = Its account list | kept by Windows | app
who: later = Next week | from outside | user

pc > sam: Makes an account
One command, or two clicks. The name is meant to look dull.
log: pc | Security event 4720 | on PC-07
SubjectUserName = sam
TargetUserName = support_svc
then: A person's own account did this, and not your management tool. The new name copies the style of yours, but nobody on your team knows it.

pc > sam: Makes it an administrator
This nearly always follows within a minute.
log: pc | Security event 4732 | on PC-07
TargetUserName = Administrators
MemberSid = S-1-5-21-...-1003
then: On a single computer, this record gives the new member's number and leaves the name empty. Match it with the one above.

pc > sam: Hides it
A value in the registry takes it off the sign-in screen.
quiet: Only Sysmon would see this, if it is watching that key: event 13, with a value under Winlogon\SpecialAccounts\UserList set to 0.

later > pc: Comes back
A quiet sign-in with a good password.
log: pc | Security event 4624 | on PC-07
TargetUserName = support_svc
LogonType = 10

### Check
- Ask how accounts are meant to be made here. Anything made another way needs an owner.
- Read the ten minutes before it. The way in is usually there.
- Look for the same name on your other computers. The same person often makes it on each.

### Commands
```powershell Accounts on this computer
Get-LocalUser | Select-Object Name, Enabled, LastLogon, PasswordLastSet, Description, SID
```
```powershell Accounts that are hidden from the sign-in screen
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon\SpecialAccounts\UserList' -ErrorAction SilentlyContinue
```
```kql Accounts made on a computer and not in the domain
SecurityEvent
| where TimeGenerated > ago(30d) and EventID == 4720
| where TargetDomainName =~ tostring(split(Computer, ".")[0])
| project TimeGenerated, Computer, SubjectAccount, TargetUserName
```

### Normal
Building a computer makes one or two accounts, and so do some backup, database and remote support programs. In the domain, a joiners' process makes them in office hours from one known account. In the cloud, a sync tool does.

### Stop
- Take administrator rights away from everyday accounts. Without them, this cannot be done.
- Use Windows LAPS, so that each computer has one local administrator with a password that changes.
- Alert on every 4720 that comes from a laptop.

## tech-t1112
title: Changing the registry: settings that let somebody in (T1112)
also: Modify Registry, Registry Tampering, reg add, Set-ItemProperty
attack: T1112
links: sysmon-13, evt-4657, reg-run-keys, reg-services, def-5001, attack-log-clearing-and-defence-impairment
source: MITRE ATT&CK, Modify Registry | https://attack.mitre.org/techniques/T1112/
source: Microsoft, tamper protection | https://learn.microsoft.com/en-us/defender-endpoint/prevent-changes-to-security-settings-with-tamper-protection

The registry holds the settings for Windows and most programs. Change the right one and a protection is off, a password is kept in plain text, or a program starts by itself.

Windows changes it thousands of times an hour, so watching all of it is hopeless. A short list of keys catches most of what matters.

### Record
log: Sysmon event 13, a registry value was set | on the computer
Image = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\reg.exe | What made the change. ! Policies are applied by svchost.exe. reg.exe means that somebody, or a script, typed it.
TargetObject = HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU\NoAutoUpdate ~ HKLM\System\CurrentControlSet\Control\SecurityProviders\WDigest\UseLogonCredential | Which setting. ! It is an old one that makes Windows keep passwords in memory as plain text.
Details = DWORD (0x00000000) ~ DWORD (0x00000001) | The new value. ! 1 turns it on. The next person to sign in will leave their password behind.
User = NT AUTHORITY\SYSTEM ~ LAB\sam-admin | Who. ! An admin's own account did it, outside any policy.
then: The event does not say what the value was before. Defender's DeviceRegistryEvents does, in PreviousRegistryValueData.

### Which
A short list that is worth watching
...\CurrentVersion\Run and RunOnce | Starts a program at sign-in.
...\Services\ | Changes what a service runs.
...\Policies\Microsoft\Windows Defender | Turns protection down.
...\SecurityProviders\WDigest | Keeps passwords in plain text.
...\Control\Lsa | Loads code beside the passwords.
...\Terminal Server\fDenyTSConnections | Lets Remote Desktop in.
...\Image File Execution Options | Swaps one program for another.

### Check
- Find out what wrote it, then what started that. A policy, an installer and a person look quite different.
- Look up what the value does before you put it back. Then put it back.
- See whether other computers changed at the same time. All at once is a policy, and one alone is not.

### Commands
```powershell Two settings that should not be on. Nothing back means that they are not set
(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\WDigest' -ErrorAction SilentlyContinue).UseLogonCredential
(Get-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender' -ErrorAction SilentlyContinue).DisableAntiSpyware
```
```kql Security settings changed by a command, in Defender
DeviceRegistryEvents
| where Timestamp > ago(7d) and ActionType == "RegistryValueSet"
| where RegistryKey has_any ("WDigest", "Windows Defender", @"Control\Lsa", "Terminal Server")
| where InitiatingProcessFileName in~ ("reg.exe", "powershell.exe", "pwsh.exe", "cmd.exe")
| project Timestamp, DeviceName, InitiatingProcessAccountName, RegistryKey, RegistryValueName, PreviousRegistryValueData, RegistryValueData
```

### Normal
Policies refresh every 90 minutes or so, and write the same values again. Installers and updates write hundreds. Your management tool may well use reg.exe or PowerShell, so learn which account it runs as.

### Stop
- Turn on tamper protection in Defender. It then ignores changes that are made through the registry.
- Set the important values by policy, so that a change by hand is soon put back.

## tech-t1027
title: Obfuscation: making a command hard to read (T1027)
also: Obfuscated Files or Information, Encoded Command, Base64 Payload, obfuscated script, -enc
attack: T1027, T1027.010, T1140
links: evt-ps-4104, evt-4688, attack-powershell-abuse, attack-malicious-documents-and-macros, ref-windows-cmd-exe-and-batch-execution
source: MITRE ATT&CK, Obfuscated Files or Information | https://attack.mitre.org/techniques/T1027/
source: MITRE ATT&CK, Command Obfuscation | https://attack.mitre.org/techniques/T1027/010/
source: Microsoft, powershell.exe and its options | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_powershell_exe?view=powershell-5.1
source: Microsoft, script block logging | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_logging_windows

The code does the same thing, but it has been written so that people and scanners cannot see what. It may be encoded, cut into pieces, or padded with marks that Windows ignores.

It buys time. It also gives the game away, because honest people seldom go to that trouble.

### Inside
title: The same harmless command, four ways.
{1:Get-Date}
powershell {2:-enc} {3:RwBlAHQALQBEAGEAdABlAA==}
powershell -c "& ({4:'Get-'+'Da'+'te'})"
powershell -c "{5:`Get-`Date}"

1. As you would type it
It prints today's date. That is all that any of these do.

2. A short form
PowerShell takes -EncodedCommand cut down to nearly any length: -enc, -en, -e.

3. Base64
Not secret, just letters that stand for others. The A after nearly every letter is the sign of Windows text (UTF-16).

4. Cut up
A scanner that looks for "Get-Date" finds nothing. PowerShell puts it back together.

5. Marks that do nothing
PowerShell skips a backtick before most letters. The old command window does the same with ^.

### Check
- Look in event 4104 before you decode anything. PowerShell often writes the plain version there for you.
- Decode it with a tool that only turns it into text. Never take off the wrapping by running it.
- Expect layers. What comes out may be encoded too.

### Commands
```powershell Turn an encoded command back into text (this does not run it)
[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('RwBlAHQALQBEAGEAdABlAA=='))
```
```kql Encoded PowerShell, already decoded, in Defender
DeviceProcessEvents
| where Timestamp > ago(7d) and FileName in~ ("powershell.exe", "pwsh.exe")
| extend Encoded = extract(@"(?i)\s-e[a-z]*\s+[""']?([A-Za-z0-9+/=]{20,})", 1, ProcessCommandLine)
| where isnotempty(Encoded)
| extend Text = replace_regex(base64_decode_tostring(Encoded), @"\x00", "")
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, Text
```

### Normal
Management tools encode commands to get quotation marks through safely, and web developers shrink their JavaScript. Both look the same every day, and come from the same parent. A new one, started by a document or a browser, is another matter.

### Stop
- Turn on script block logging. It records the code as PowerShell runs it, after some of the wrapping has come off.
- Turn on the Defender rule that blocks obfuscated scripts, in audit mode first.

## tech-t1564
title: Hiding things: hidden files, streams and accounts (T1564)
also: Hide Artifacts, Alternate Data Streams, ADS, Hidden Files, NTFS Attributes, attrib +h
attack: T1564, T1564.001, T1564.002, T1564.003, T1564.004
links: sysmon-15, sysmon-11, art-mft, tech-t1136, attack-drive-by-download, reg-winlogon
source: MITRE ATT&CK, Hide Artifacts | https://attack.mitre.org/techniques/T1564/
source: MITRE ATT&CK, NTFS File Attributes | https://attack.mitre.org/techniques/T1564/004/
source: MITRE ATT&CK, Hidden Users | https://attack.mitre.org/techniques/T1564/002/
source: Microsoft, file streams | https://learn.microsoft.com/en-us/windows/win32/fileio/file-streams
source: Microsoft, Unblock-File and the mark on downloads | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/unblock-file

Windows can keep things out of sight, for good reasons. Files can be marked as hidden, a window can open off the screen, and a file can carry a second file inside it.

Somebody who wants to stay uses the same features. None of them hide anything from a person who knows to ask.

### Inside
title: One folder, asked three ways.
{1:PS C:\Users\Public> Get-ChildItem}
report.txt
{2:PS C:\Users\Public> Get-ChildItem -Force}
{3:-a-hs-}   desktop.ini
{4:-a-hs-}   svc.dat
-a----   report.txt
{5:PS C:\Users\Public> Get-Item report.txt -Stream *}
Stream            Length
{6::$DATA}              42
{7:Zone.Identifier}     97
{8:upd.js}           18211

1. The usual way
One file. Nothing seems to be wrong.

2. Show me everything
-Force includes what is hidden.

3. What the letters mean
h is hidden, and s is a system file. Windows marks its own desktop.ini this way.

4. This one is not Windows's own
The same marks, on a file that nobody can name.

5. What is inside this file?
A file on an NTFS disk can have more than one part. They are called streams.

6. The part you see
42 bytes. This is the size that Explorer shows.

7. The mark on a download
Browsers add it, and Windows reads it to warn you. It is meant to be here.

8. This is not
A script of 18 KB, inside a text file of 42 bytes.

### Which
Where else to look
A hidden account | Not on the sign-in screen, but listed by Get-LocalUser.
A hidden window | -WindowStyle Hidden, or start /min, in the command line.
A hidden task | Not in Task Scheduler, but in its registry key.
A folder left out of scans | In Defender's list of exclusions.

### Check
- Look for streams with any name other than Zone.Identifier, above all large ones.
- Look for downloads that have lost their mark. Something took it off, or they came inside another file.
- Compare a list made by Windows with one made from the raw disk ($MFT). A file in only one of them is hiding.

### Commands
```powershell Files with an unusual stream
Get-ChildItem C:\Users\Public, C:\ProgramData -Recurse -File -Force -ErrorAction SilentlyContinue |
  Get-Item -Stream * -ErrorAction SilentlyContinue |
  Where-Object { $_.Stream -notin ':$DATA', 'Zone.Identifier' } |
  Select-Object FileName, Stream, Length
```
```powershell What has Defender been told to skip? As an administrator
Get-MpPreference | Select-Object ExclusionPath, ExclusionProcess, ExclusionExtension
```

### Normal
Windows and Office hide plenty of small files of their own, such as desktop.ini, thumbs.db and the ones whose names start with ~$. A few programs use streams for notes, like Zone.Identifier. Hidden programs and scripts are the rare thing.

### Stop
- Set Explorer to show hidden files and the ends of file names, at least for the people who look into problems.
- Review the list of Defender exclusions each month, and give every line an owner.
