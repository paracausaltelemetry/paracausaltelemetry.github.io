# Accounts and groups

reviewed: 2026-12-27

## evt-4720
title: 4720: A user account was created
ids: 4720
also: user account created, new user, account creation, rogue account, backdoor account, net user add, new account
category: account-management, persistence
attack: T1136
ms: 4720
links: evt-4722, evt-4728, evt-4738, evt-4624
source: MITRE ATT&CK, Create Account | https://attack.mitre.org/techniques/T1136/

A new user account was made, on this computer or in the domain.

An account of their own gives an intruder a way back in after the stolen password has been changed. New accounts are easy to count, so an unexpected one stands out.

### Record
log: Security log, event 4720 | on the domain controller, or on the PC for a local account
SubjectUserName = adm.wong ~ srv-backup | Who created it. ! A service account does not create people.
TargetUserName = m.chen ~ svc_update1 | The new account. ! Named to look like part of Windows.
TargetDomainName = CORP ~ FS01 | The domain, or the name of one computer if the account is local. ! A local account, on one server only.
UserAccountControl = %%2080 %%2082 %%2084 | The switches it was made with: here disabled, no password needed yet, ordinary account.
then: Expect company in the same second: 4724 for its first password, 4722 when it is enabled, and 4738 for its settings.

### Logged
Security | User Account Management

### Check
- Match the new name with a request from HR or the helpdesk.
- Look for 4732 or 4728 a moment later, which would put the new account in a group.
- Take SubjectLogonId to event 4624, to see which computer the creator was working from.

### Normal
New starters arrive in office hours, from the same few administrators or an HR system. Local accounts are rare, so read every one of those.

### Queries
```powershell Accounts created in the last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4720; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; New=$p[TargetUserName]; Where=$p[TargetDomainName]; By=$p[SubjectUserName] }
  }
```
```kql Microsoft Sentinel, created and put in a group within an hour
let made = SecurityEvent | where EventID == 4720 | project Made = TimeGenerated, MemberSid = TargetSid, NewAccount = TargetAccount;
SecurityEvent
| where EventID in (4728, 4732, 4756)
| join kind=inner made on MemberSid
| where TimeGenerated between (Made .. 1h)
| project TimeGenerated, NewAccount, Group = TargetUserName, SubjectAccount
```

## evt-4722
title: 4722 / 4725 / 4726: A user account was enabled, disabled or deleted
ids: 4722, 4725, 4726
also: account enabled, account disabled, account deleted, reactivated account, dormant account, net user active
category: account-management
attack: T1098, T1531
ms: 4722, 4725, 4726
links: evt-4720, evt-4738, evt-4624, attack-wiper-and-destructive-malware
source: MITRE ATT&CK, Account Access Removal | https://attack.mitre.org/techniques/T1531/

An account was switched on (4722), switched off (4725) or removed for good (4726).

An old account that comes back to life is a quiet way in, because its name is already familiar. The other two matter in bulk: attackers disable or delete accounts to lock a company out while they do their damage.

### Record
log: Security log, event 4722 | on the domain controller, or on the PC for a local account
TargetUserName = m.chen ~ Guest | The account that was switched. ! Built in, and meant to stay off.
TargetDomainName = CORP ~ FS01 | Where the account lives: the domain, or a single computer. ! Local to a file server.
TargetSid = S-1-5-21-1004336348-1177238915-682003330-1612 ~ S-1-5-21-1004336348-1177238915-682003330-501 | Its fixed number, which survives a change of name. ! A number that ends in 501 is always Guest, and 500 the first administrator.
SubjectUserName = adm.wong ~ j.smith | Who did it. ! Not somebody who looks after accounts.

### Logged
Security | User Account Management
For computer accounts the same numbers appear on domain controllers only.

### Check
- For 4722, find out how long the account had been off, and why.
- Search for 4624 with the same account name, to see whether it has been used since.
- For 4725 or 4726, count them. Dozens in a few minutes, from one account, is an emergency.

### Normal
Leavers are disabled, then deleted some weeks later. New accounts are enabled seconds after they are made.

### Queries
```powershell Accounts switched on in the last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4722; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$p[TargetUserName]; Where=$p[TargetDomainName]; By=$p[SubjectUserName] }
  }
```
```kql Microsoft Sentinel, many accounts disabled or deleted at once
SecurityEvent
| where EventID in (4725, 4726)
| summarize Accounts = dcount(TargetSid), Names = make_set(TargetUserName, 50) by SubjectAccount, bin(TimeGenerated, 15m)
| where Accounts >= 10
```

## evt-4723
title: 4723 / 4724: A password was changed or reset
ids: 4723, 4724
also: An attempt was made to change an account's password, An attempt was made to reset an account's password, password reset, password change, net user password
category: account-management
attack: T1098
ms: 4723, 4724
links: evt-4738, evt-4771, evt-4776, evt-4624

With 4723, somebody typed the old password and chose a new one. With 4724, somebody set a new password for another account without knowing the old one.

A reset hands the account to whoever did it. The owner is locked out until they ask for help, and often blames themselves.

### Record
log: Security log, event 4724 | on the domain controller, or on the PC for a local account
SubjectUserName = helpdesk01 ~ j.smith | Who set the new password. ! An ordinary user, with rights nobody knew about.
TargetUserName = r.lopez ~ adm.wong | Whose password it was. ! An administrator.
TargetDomainName = CORP | The domain, or one computer for a local account.
then: Both numbers cover attempts as well. Look at the keyword: Audit Success means it worked, Audit Failure that the new password broke the rules.

### Logged
Security | User Account Management
Turn on failures as well on domain controllers.

### Check
- Ask the owner, by phone or in person, whether they asked for a reset.
- See whether the account signed in soon afterwards from a computer it does not normally use.
- For a reset by a user, find out who gave them the right to do it.

### Normal
With 4723 the two names are the same person. With 4724 they differ, and the first is the helpdesk or a self-service tool. A wrong old password for a domain account is not here: it shows as 4771 or 4776.

### Queries
```powershell Resets of somebody else's password, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4724; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$p[TargetUserName]; By=$p[SubjectUserName]; Result=$_.KeywordsDisplayNames[0] }
  } | Where-Object { $_.Account -ne $_.By }
```

## evt-4738
title: 4738: A user account was changed
ids: 4738
also: user account changed, userAccountControl changed, DONT_REQ_PREAUTH, password never expires, password not required
category: account-management
attack: T1098, T1558.004
ms: 4738
links: evt-5136, evt-4720, evt-4781, attack-as-rep-roasting, attack-kerberos-delegation-abuse

One or more settings of a user account were changed. The record lists the new values, and shows a dash for everything that stayed the same.

A few of these settings weaken an account without touching its password. The owner sees no difference.

### Record
log: Security log, event 4738 | on the domain controller, or on the PC for a local account
SubjectUserName = adm.wong ~ j.smith | Who made the change. ! Has no reason to edit accounts.
TargetUserName = m.chen ~ srv-backup | The account that was changed. ! Used by a service, with a password that seldom changes.
UserAccountControl = %%2089 ~ %%2096 | Which switch moved. The codes are in the list below. ! Its password can now be attacked without signing in.
PasswordLastSet = - | A date here means that the password was set too.
AllowedToDelegateTo = - | Services it may reach on behalf of other people.
SidHistory = - | Old identities that it also counts as.

### Logged
Security | User Account Management

### Values
Codes worth an alert
%%2096 | "Don't Require Preauth" switched on. Opens the account to AS-REP roasting.
%%2093, %%2098 | Trusted for delegation. The account may act as other people.
%%2091 | "Encrypted Text Password Allowed" switched on. Its next password is stored in a form that can be read back.
%%2082 | "Password Not Required" switched on.
%%2089 | "Don't Expire Password" switched on. Common for services, odd for a person.

### Check
- Look up the code, and ask whoever made the change what it was for.
- If every value is a dash, something changed that this event cannot show. Event 5136 may have it.
- For %%2096, change the password as well as the switch: somebody may already have what they need to crack it.

### Normal
It follows almost every new account, reset and unlock, so there are a lot of them. For local accounts the unchanged settings are filled in too, which makes the real change hard to spot.

### Queries
```powershell Accounts whose switches were weakened, last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4738; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$p[TargetUserName]; By=$p[SubjectUserName]; Switch=$p[UserAccountControl] }
  } | Where-Object Switch -match '2082|2091|2093|2096|2098'
```
```kql Microsoft Sentinel, sign-in made weaker
SecurityEvent
| where EventID == 4738
| where UserAccountControl has_any ("%%2082", "%%2091", "%%2093", "%%2096", "%%2098")
| project TimeGenerated, Computer, SubjectAccount, TargetAccount, UserAccountControl
```

## evt-4781
title: 4781: The name of an account was changed
ids: 4781
also: account renamed, sAMAccountName changed, sAMAccountName spoofing, noPac, CVE-2021-42278
category: account-management, defense-evasion
attack: T1098
ms: 4781
links: evt-4741, evt-4738, evt-4768
source: Microsoft, KB5008102 | https://support.microsoft.com/en-us/topic/kb5008102-active-directory-security-accounts-manager-hardening-changes-cve-2021-42278-5975b463-4c95-45e1-831a-d120004e258e

The sign-in name of a user or a computer was changed. The account itself, its rights and its fixed number stay the same.

In 2021 it turned out that an ordinary user could rename a computer account to match a domain controller, and be treated as one (CVE-2021-42278). An update stopped that, and this event is how to look for it.

### Record
log: Security log, event 4781 | on the domain controller
OldTargetUserName = l.jones ~ LAPTOP-07$ | The name before. ! A computer. Their names always end in $.
NewTargetUserName = l.baker ~ DC01 | The name after. ! A domain controller's name, without the $.
SubjectUserName = adm.wong ~ j.smith | Who changed it. ! An ordinary user.
TargetSid = S-1-5-21-1004336348-1177238915-682003330-1718 | The fixed number. Search for this to follow the account through both names.

### Logged
Security | User Account Management
Computer accounts are recorded on domain controllers only.

### Check
- If a name lost its $, treat it as an attack, and look for 4768 with the new name straight after.
- Search by TargetSid, as a search by name misses half of what the account did.
- For the built-in administrator, check that the rename was part of a planned change.

### Normal
People marry, and computers are given to somebody else. Renaming a computer in Windows gives a new name that still ends in $.

### Queries
```powershell Accounts that were renamed, last 30 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4781; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Old=$p[OldTargetUserName]; New=$p[NewTargetUserName]; By=$p[SubjectUserName] }
  }
```
```kql Microsoft Sentinel, a computer name that lost its $
SecurityEvent
| where EventID == 4781
| parse EventData with * 'OldTargetUserName">' Old '<' * 'NewTargetUserName">' New '<' *
| where Old endswith "$" and New !endswith "$"
| project TimeGenerated, Computer, SubjectAccount, Old, New
```

## evt-4740
title: 4740: A user account was locked out
ids: 4740
also: account lockout, locked out, too many failures, lockout source, caller computer name, account locked
category: authentication, account-management
attack: T1110
ms: 4740
links: evt-4625, evt-4771, evt-4776, evt-4767, attack-password-spraying, attack-brute-force-and-password-guessing
source: Microsoft, account lockout threshold | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/account-lockout-threshold

Too many wrong passwords were typed for one account, so Windows locked it.

It names the computer that the wrong passwords came from, which is the quickest way to the cause. One lockout is usually a forgotten password. Many at once can be somebody guessing, or somebody locking people out on purpose.

### Record
log: Security log, event 4740 | on the domain controller
TargetUserName = r.lopez ~ adm.wong | The account that was locked. ! An administrator, who would know the password.
TargetDomainName = LAPTOP-07 ~ WS-0412 | The computer the wrong passwords came from. Event Viewer calls it "Caller Computer Name". ! Somebody else's computer.
SubjectUserName = DC01$ | The computer that did the locking. It is always one of your own.

### Logged
Security | User Account Management
It is only written if the domain has a lockout threshold.

### Check
- Go to the computer that is named, and look at its 4625 records for the time before.
- If the computer name is empty or unknown, look in 4776 and 4771 on the same domain controller.
- For one account that keeps locking, look for an old password saved on a phone, a mapped drive, a service or a scheduled task.

### Normal
Mondays, the end of a holiday, and the hour after everybody had to choose a new password.

### Queries
```powershell Lockouts and where they came from, last 24 hours (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$p[TargetUserName]; From=$p[TargetDomainName] }
  } | Group-Object From | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, many accounts locked from one computer
SecurityEvent
| where EventID == 4740
| summarize Accounts = dcount(TargetUserName), Names = make_set(TargetUserName, 50) by From = TargetDomainName, bin(TimeGenerated, 1h)
| where Accounts >= 5
```

## evt-4767
title: 4767: A user account was unlocked
ids: 4767
also: account unlocked, unlock account, lockout cleared, Unlock-ADAccount
category: account-management
attack: T1098
ms: 4767
links: evt-4740, evt-4723, evt-4625

Somebody unlocked an account that had been locked for too many wrong passwords.

On its own it is routine. It matters when the same account is locked, unlocked and locked again, because the guessing has simply been allowed to go on.

### Record
log: Security log, event 4767 | on the domain controller, or on the PC for a local account
TargetUserName = r.lopez ~ adm.wong | The account that was unlocked. ! An administrator, for the third time today.
SubjectUserName = helpdesk01 ~ adm.wong | Who unlocked it. ! The same account, so somebody is already signed in with it elsewhere.
TargetDomainName = CORP | Where the account lives. A computer's name here means a local account.

### Logged
Security | User Account Management

### Check
- Find the 4740 before it, and see which computer caused the lockout.
- Count how often this account has been unlocked in the past week.
- Check that the helpdesk confirmed who was asking before they pressed the button.

### Normal
One unlock follows one lockout, a few minutes later. An account that unlocks by itself when its waiting time is over does not leave this record.

### Queries
```powershell Accounts unlocked most often, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4767; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object { $p = $_.Properties.Value; $p[TargetUserName] } |
  Group-Object | Sort-Object Count -Descending | Select-Object Count, Name
```

## evt-4728
title: 4728 / 4732 / 4756: A member was added to a security group
ids: 4728, 4732, 4756
also: A member was added to a security-enabled global group, A member was added to a security-enabled local group, A member was added to a security-enabled universal group, group membership change, added to Administrators, added to Domain Admins, net localgroup administrators add, privileged group, privileged group add
category: account-management, privilege
attack: T1098.007
ms: 4732
links: evt-4729, evt-4720, evt-4672, evt-4799, attack-adminsdholder-and-sdprop-persistence
source: Microsoft, Audit Security Group Management | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-security-group-management
source: Microsoft, security identifiers | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/understand-security-identifiers

Somebody was added to a group. The number says which kind: 4728 for a global group, 4732 for a local one and 4756 for a universal one. Everything else in the three is the same.

Groups are how Windows hands out rights. One line in the right group turns an ordinary account into an administrator.

### Record
log: Security log, event 4732 | on the computer that holds the group
TargetUserName = Print Operators ~ Administrators | The group. ! They can now do anything there.
TargetSid = S-1-5-32-550 ~ S-1-5-32-544 | The group's fixed number, the same on every Windows. ! Administrators, whatever the group is called.
MemberSid = S-1-5-21-1004336348-1177238915-682003330-1612 | Who was added, as a number.
MemberName = CN=m.chen,OU=Staff,DC=corp,DC=example ~ - | Who was added, by name. ! Only a number was recorded, which is usual for a local account.
SubjectUserName = adm.wong ~ j.smith | Who added them. ! Already has more rights than they should.

### Logged
Security | Security Group Management
Domain groups are recorded on the domain controller, local groups on each computer.

### Values
Groups worth an alert
S-1-5-32-544 | Administrators, on this computer or on the domain controllers.
Numbers that end in -512 | Domain Admins.
Numbers that end in -519 | Enterprise Admins.
Numbers that end in -518 | Schema Admins.
S-1-5-32-551 | Backup Operators, who can copy any file.

### Check
- Find the request that approved it. With these groups there should always be one.
- Look back for a 4720 that created the new member.
- Look ahead for 4729, 4733 or 4757: added and removed again within minutes hides a short visit.

### Normal
Small groups change often as people move between teams. The ones in the list above should change a few times a year.

### Queries
```powershell Additions to Administrators on this computer (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4732} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Added=$p[MemberSid]; Group=[string]$p[TargetSid]; By=$p[SubjectUserName] }
  } | Where-Object Group -eq 'S-1-5-32-544'
```
```kql Microsoft Sentinel, additions to the groups above
SecurityEvent
| where EventID in (4728, 4732, 4756)
| where TargetSid in ("S-1-5-32-544", "S-1-5-32-551") or TargetSid matches regex "-(512|518|519)$"
| project TimeGenerated, Computer, SubjectAccount, MemberName, MemberSid, Group = TargetUserName
```

## evt-4729
title: 4729 / 4733 / 4757: A member was removed from a security group
ids: 4729, 4733, 4757
also: A member was removed from a security-enabled global group, A member was removed from a security-enabled local group, A member was removed from a security-enabled universal group, removed from group, removed from Domain Admins
category: account-management
attack: T1098.007, T1531
ms: 4733
links: evt-4728, evt-4722, evt-4727

Somebody was taken out of a group: 4729 for a global group, 4733 for a local one and 4757 for a universal one.

It is the second half of a short visit, when an intruder adds an account, uses its rights and tidies up. It can also be an attack in itself, if the people who would respond lose their own rights first.

### Record
log: Security log, event 4733 | on the computer that holds the group
TargetUserName = Remote Desktop Users ~ Administrators | The group. ! Full control of the computer.
MemberSid = S-1-5-21-1004336348-1177238915-682003330-1612 ~ S-1-5-21-1004336348-1177238915-682003330-1744 | Who was removed. ! Added to the same group nine minutes earlier.
SubjectUserName = adm.wong ~ j.smith | Who removed them. ! The same account that did the adding.
TargetSid = S-1-5-32-555 ~ S-1-5-32-544 | The group's fixed number. ! Administrators.

### Logged
Security | Security Group Management

### Check
- Search for the matching 4728, 4732 or 4756, and work out how long the member was in.
- Read what that account did between the two records, starting with 4624 and 4688.
- If one of your own administrators was removed, ring them.

### Normal
People leave or change jobs. A 4735 with nothing in it often comes just before, and means nothing.

### Queries
```powershell Added and removed again on this computer (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4732,4733} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; Member=$p[MemberSid]; Group=$p[TargetUserName]; By=$p[SubjectUserName] }
  } | Sort-Object Member, Group, Time
```

## evt-4727
title: 4727 / 4731 / 4754: A security group was created, changed or deleted
ids: 4727, 4730, 4731, 4734, 4735, 4737, 4754, 4755, 4758, 4764
also: A security-enabled global group was created, A security-enabled local group was created, A security-enabled universal group was created, A security-enabled local group was deleted, A security-enabled local group was changed, A group's type was changed, group created, group deleted, group changed
category: account-management
attack: T1098
ms: 4731, 4735, 4764
links: evt-4728, evt-4729, evt-4781, evt-5136
source: Microsoft, Audit Security Group Management | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-security-group-management

A group itself was made, edited or removed, as opposed to somebody joining or leaving it. The ten numbers are one event in different versions, listed below.

They are background to the events that matter more. A new group with a dull name can still be the start of something, if it is then given rights.

### Record
log: Security log, event 4731 | on the computer that holds the group
TargetUserName = Finance-Read ~ WinUpdateSvc | The group's name. ! Does not follow the company's way of naming groups.
TargetDomainName = CORP ~ FS01 | Where it was made. ! On a single server, and not in the domain.
SubjectUserName = adm.wong ~ j.smith | Who made it. ! Not an administrator of this server.
SidHistory = - | An older identity the group also counts as. Empty, unless it was moved from another domain.

### Logged
Security | Security Group Management

### Values
What each number means
4727, 4731, 4754 | Created: global, local, universal.
4737, 4735, 4755 | Changed: global, local, universal.
4730, 4734, 4758 | Deleted: global, local, universal.
4764 | The kind of group was changed, for example from global to universal.

### Check
- Compare the name with your naming rules.
- See who was put in the group, and which folders or servers it was then given.
- For a deleted group, ask what relied on it. People may be about to lose access.

### Normal
Installing a server role, a database or a backup product often makes a local group or two.

### Queries
```powershell Local groups made on this computer (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4731} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Group=$p[TargetUserName]; Where=$p[TargetDomainName]; By=$p[SubjectUserName] }
  }
```

## evt-4799
title: 4798 / 4799: Local group membership was enumerated
ids: 4798, 4799
also: A security-enabled local group membership was enumerated, A user's local group membership was enumerated, local administrators listed, net localgroup, SharpHound
category: account-management
attack: T1069.001
ms: 4799, 4798
links: evt-4688, evt-4624, evt-4728, service-smb
source: Microsoft, security identifiers | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/understand-security-identifiers
source: Elastic, privileged local groups listed | https://www.elastic.co/docs/reference/security/prebuilt-rules/rules/windows/discovery_privileged_localgroup_membership
source: SpecterOps, what SharpHound collects | https://bloodhound.specterops.io/collect-data/ce-collection/sharphound
source: MITRE ATT&CK, Local Groups | https://attack.mitre.org/techniques/T1069/001/

A program asked who belongs to a group on this computer (4799), or which groups a user belongs to (4798).

Intruders ask this early on, to learn whose password would make them an administrator. Windows asks it too, so one record means little. What counts is which program asked, and on how many computers.

### Record
log: Security log, event 4799 | on the computer that was asked
SubjectUserName = WS-0412$ ~ j.smith | Who asked. A name that ends in $ is the computer itself. ! A person, not the computer.
CallerProcessName = C:\Windows\System32\VSSVC.exe ~ C:\Users\j.smith\Downloads\check.exe | The program that asked. ! It was run from a download folder.
CallerProcessId = 0x9c4 ~ 0x1f3c | That program's number. Event 4688 calls it NewProcessId. ! Use it to find who started the program.
TargetUserName = Administrators | The group that was listed. In 4798, this is the user.
TargetSid = S-1-5-32-544 | The group's fixed number, as in the list below.

### Logged
Security | Security Group Management, User Account Management
The first setting gives 4799 and the second 4798. Windows 10, Server 2016 and later.

### Values
Groups worth watching
S-1-5-32-544 | Administrators, who can do anything on this computer.
S-1-5-32-551 | Backup Operators. They can copy every file, whatever its permissions say.
S-1-5-32-555 | Remote Desktop Users. They can sign in from another computer.
S-1-5-32-580 | Remote Management Users. They can reach the computer over WinRM.

### Check
- Read the program's path. One outside the Windows and Program Files folders needs explaining.
- Count the computers. One account listing Administrators on many of them within minutes is a sweep.
- Find the program in event 4688, then see what started it and what it ran next.

### Normal
The backup service (VSSVC.exe), Windows Search, installers and svchost.exe all ask, mostly under the computer's own name. So does an administrator who opens Computer Management.

### Queries
```powershell Programs outside the Windows folder that asked, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4799; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Group=$p[TargetUserName]; By=$p[SubjectUserName]; Program=$p[CallerProcessName] }
  } |
  Where-Object Program -notlike 'C:\Windows\*' |
  Group-Object Group, By, Program |
  Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one account asking many computers
SecurityEvent
| where EventID == 4799 and TargetSid == "S-1-5-32-544"
| where SubjectUserName !endswith "$"
| summarize Computers = dcount(Computer), Programs = make_set(CallerProcessName)
    by SubjectUserName, bin(TimeGenerated, 1h)
| where Computers >= 10
| sort by Computers desc
```

## evt-4741
title: 4741 / 4742 / 4743: A computer account was created, changed or deleted
ids: 4741, 4742, 4743
on: windows, identity
also: A computer account was created, A computer account was changed, A computer account was deleted, new computer account, machine account, MachineAccountQuota, Zerologon, DCShadow
category: account-management, persistence
attack: T1136.002, T1207
ms: 4741, 4742, 4743
links: evt-4781, evt-5136, evt-5827, attack-kerberos-delegation-abuse, attack-dcshadow
source: Microsoft, who may add computers | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/default-workstation-numbers-join-domain
source: Splunk, finding Zerologon | https://www.splunk.com/en_us/blog/security/detecting-cve-2020-1472-using-splunk-attack-range.html
source: DCShadow, by its authors | https://www.dcshadow.com/

A computer joined the domain (4741), its account was edited (4742) or it was removed (4743).

A computer account is an account like any other, with a name and a password. Unless somebody has changed it, any user may add up to ten, and several attacks begin by doing just that.

### Record
log: Security log, event 4741 | on the domain controller
SubjectUserName = adm.wong ~ j.smith | Who added it. ! An ordinary user.
TargetUserName = WS-0588$ ~ DESKTOP-Q7R2$ | The new computer. ! Nobody has heard of it.
DnsHostName = ws-0588.corp.example ~ - | Its full name. ! Empty, so no real computer may stand behind it.
ServicePrincipalNames = HOST/WS-0588 ~ - | The services it offers. ! None, where a real PC lists a few.
PrimaryGroupId = 515 | 515 is an ordinary computer. 516 and 521 are domain controllers.

### Logged
Security | Computer Account Management
Written by domain controllers only.

### Check
- Find the computer itself. If nobody can, disable the account.
- For 4742, look at who made the change. A computer edits its own account, but ANONYMOUS LOGON changing a domain controller is a sign of Zerologon.
- For 4742 with new service names, read them: a PC that offers a domain controller's services points to DCShadow.

### Normal
New PCs come from the people who build them, or from a joining service. Each computer changes its own password about once a month, which leaves a 4742.

### Queries
```powershell Computers added in the last 30 days (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4741; StartTime=(Get-Date).AddDays(-30)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Computer=$p[TargetUserName]; Name=$p[DnsHostName]; By=$p[SubjectUserName] }
  }
```
```kql Microsoft Sentinel, computers changed by nobody in particular
SecurityEvent
| where EventID == 4742
| where SubjectUserName =~ "ANONYMOUS LOGON"
| project TimeGenerated, Computer, TargetAccount, PasswordLastSet
```

## evt-4765
title: 4765 / 4766: SID History was added to an account
ids: 4765, 4766
on: windows, identity
also: An attempt to add SID History to an account failed, SID History injection, sIDHistory
category: account-management, persistence
attack: T1134.005
ms: 4765, 4766
links: evt-4675, evt-4738, attack-domain-trust-abuse, attack-golden-ticket
source: MITRE ATT&CK, SID-History Injection | https://attack.mitre.org/techniques/T1134/005/

An account was given an old identity to carry beside its own (4765), or somebody tried and failed (4766).

SID History exists so that people keep their access when they move between domains. An account that carries an administrator's identity has an administrator's rights, and no group lists it.

### Record
log: Security log, event 4765 | on the domain controller
TargetUserName = m.chen ~ j.smith | The account that was given the extra identity. ! Not somebody who has just been moved.
SourceUserName = m.chen ~ Administrator | Whose identity it was. ! The first administrator of a domain.
SourceSid = S-1-5-21-1202660629-789336058-1343024091-2231 ~ S-1-5-21-1004336348-1177238915-682003330-500 | That identity as a number. ! It ends in 500, and belongs to this very domain.
SubjectUserName = adm.wong ~ adm.wong | Who did it. ! Ask whether they know anything about it.

### Logged
Security | User Account Management

### Check
- Ask whether anybody is moving accounts from another domain. If not, treat it as an attack.
- Compare the first part of SourceSid with your own domain's number. An old identity should come from somewhere else.
- List every account that has one now, with the command below. This event only covers the proper way of adding one.

### Normal
None, outside a planned migration.

### Queries
```powershell Every account with an extra identity (needs the ActiveDirectory module)
Get-ADObject -LDAPFilter '(sIDHistory=*)' -Properties sIDHistory, whenChanged |
  Select-Object Name, ObjectClass, whenChanged, sIDHistory
```
```kql Microsoft Sentinel, any attempt
SecurityEvent
| where EventID in (4765, 4766)
| project TimeGenerated, Computer, SubjectAccount, TargetAccount, EventData
```

## evt-4780
title: 4780: The ACL was set on accounts which are members of administrators groups
ids: 4780
on: windows, identity
also: AdminSDHolder, SDProp, protected accounts, permissions reset on administrators
category: account-management, persistence
attack: T1098
ms: 4780
links: evt-5136, evt-4728, attack-adminsdholder-and-sdprop-persistence
source: Ultimate Windows Security, event 4780 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4780
source: Microsoft, protected accounts and AdminSDHolder | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/appendix-c--protected-accounts-and-groups-in-active-directory

Windows found that the permissions on an administrator's account did not match the template, AdminSDHolder, and put them back.

It means that one of the two had been changed. Either somebody loosened the permissions of an administrator, or they edited the template and Windows is now spreading their work.

### Record
log: Security log, event 4780 | on the domain controller with the PDC emulator role
TargetUserName = m.chen ~ Domain Admins | The account or group that was put right. ! One of many, all in the same minute.
TargetDomainName = DC=corp,DC=example | The domain.
SubjectUserName = ANONYMOUS LOGON | Windows itself. It does not tell you who made the change.

### Logged
Security | User Account Management
The check runs every 60 minutes, on one domain controller.

### Check
- One account: somebody may have just joined a protected group. Look for 4728, 4732 or 4756 in the hour before.
- Many at once: the template has been edited. Find the 5136 that names AdminSDHolder.
- Read the template's permissions, and compare them with a copy from before.

### Normal
One record, within the hour, for each person who becomes an administrator.

### Queries
```powershell Who may do what to the template (needs the ActiveDirectory module)
$template = "AD:\CN=AdminSDHolder,CN=System,$((Get-ADDomain).DistinguishedName)"
(Get-Acl $template).Access | Select-Object IdentityReference, ActiveDirectoryRights, AccessControlType
```
```kql Microsoft Sentinel, many accounts put right at once
SecurityEvent
| where EventID == 4780
| summarize Accounts = dcount(TargetUserName) by Computer, bin(TimeGenerated, 1h)
| where Accounts > 5
```

## evt-4782
title: 4782: The password hash of an account was accessed
ids: 4782
on: windows, identity
also: The password hash an account was accessed, password migration, ADMT, Active Directory Migration Tool
category: credential-access, account-management
attack: T1003
ms: 4782
links: evt-4662, evt-4765, attack-dcsync

The scrambled form of somebody's password was read, so that it could be copied to another domain.

Microsoft's migration tool is the only thing that is known to cause it. That makes it a rare event with a short list of explanations.

### Record
log: Security log, event 4782 | on the domain controller
TargetUserName = m.chen ~ adm.wong | Whose password it was. ! An administrator, who is not being moved.
SubjectUserName = DC01$ ~ adm.wong | Who read it. Usually the computer itself. ! A person's account.
TargetDomainName = CORP | The account's domain.

### Logged
Security | Other Account Management Events
Written by domain controllers only.

### Check
- Ask whether a migration is under way today.
- If it is, compare the names with the list of people being moved.
- If it is not, change the passwords of every account that is named.

### Normal
A burst of them while accounts are moved to another domain, and otherwise silence. Theft by DCSync does not leave this event: look at 4662 for that.

### Queries
```powershell Any at all (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4782} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$p[TargetUserName]; By=$p[SubjectUserName] }
  }
```

## evt-4794
title: 4794: An attempt was made to set the Directory Services Restore Mode administrator password
ids: 4794
on: windows, identity
also: DSRM password, DSRM backdoor, DsrmAdminLogonBehavior, ntdsutil set dsrm password
category: account-management, persistence
attack: T1098
ms: 4794
links: evt-4657, evt-4624, attack-skeleton-key, attack-pass-the-hash
source: ADSecurity, the DSRM account | https://adsecurity.org/?p=1785

Somebody set the password of a domain controller's own emergency administrator, the account that is used to repair the directory.

Hardly anybody knows this account is there. With one registry setting it can sign in over the network, and it keeps working when every password in the domain has been changed.

### Record
log: Security log, event 4794 | on the domain controller
SubjectUserName = adm.wong ~ adm.wong | Who set it. ! Ring them. They may not know.
Workstation = DC01 ~ WS-0412 | Where the request came from. ! Not from the domain controller itself.
Status = 0x0 | 0x0 means that it worked.

### Logged
Security | User Account Management

### Check
- Ask whoever is named. Microsoft's advice is to raise an alarm for every one of these.
- Read the DsrmAdminLogonBehavior setting. A 2 lets this account sign in at any time, and it should not be there.
- Set a new password yourself if nobody can explain the change.

### Normal
A few times in the life of a domain controller. If you change this password on a schedule, it follows that schedule.

### Queries
```powershell May this account sign in while the directory is running? (on a domain controller)
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa' -Name DsrmAdminLogonBehavior -ErrorAction SilentlyContinue |
  Select-Object DsrmAdminLogonBehavior
```
```powershell Every change of its password (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4794} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; From=$p[Workstation]; Result=$p[Status] }
  }
```
