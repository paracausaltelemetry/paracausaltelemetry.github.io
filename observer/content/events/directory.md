# Changes to Active Directory

reviewed: 2026-12-27

## evt-5136
title: 5136: A directory service object was modified
ids: 5136
on: windows, identity
also: Active Directory object changed, AD attribute changed, msDS-KeyCredentialLink, directory service changes
category: account-management, persistence
attack: T1098, T1484.001
ms: 5136
links: evt-4662, evt-4624, attack-shadow-credentials, attack-kerberos-delegation-abuse, attack-group-policy-abuse, attack-adminsdholder-and-sdprop-persistence
source: Microsoft, Audit Directory Service Changes | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-directory-service-changes
source: Sigma, a key added to an account | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_susp_possible_shadow_credentials_added.yml
source: Sigma, a script added to a policy | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_susp_group_policy_startup_script_added_to_gpo.yml
source: The Hacker Recipes, targeted Kerberoasting | https://www.thehacker.recipes/ad/movement/dacl/targeted-kerberoasting

Somebody changed one setting on an object in Active Directory. The object can be a user, a group, a computer, a policy or the domain itself.

Several ways to take over a domain come down to one changed setting, and this record names it. It also says who changed it and what the new value is.

### Record
log: Security log, event 5136 | on the domain controller
SubjectUserName = adm.wong ~ j.smith | Who made the change. ! An ordinary user, who has no reason to.
ObjectDN = CN=r.lopez,OU=Staff,DC=corp,DC=example ~ CN=srv-backup,OU=Service,DC=corp,DC=example | The object that was changed. ! A service account with wide rights.
AttributeLDAPDisplayName = telephoneNumber ~ msDS-KeyCredentialLink | The setting, by its name in the directory. ! A key that signs in as this account, with no password.
AttributeValue = 01632 960120 ~ B:828:00020000200001... | The value that was added or deleted. ! The key itself, cut short here.
OperationType = %%14674 | %%14674 means a value was added. %%14675 means one was deleted.
then: Changing a value often leaves two records, one deleted and one added. Both carry the same OpCorrelationID.

### Logged
Security | Directory Service Changes
Written by domain controllers. The object also needs an auditing entry (a SACL) that covers the setting.

### Values
Settings worth an alert
msDS-KeyCredentialLink | Keys that can sign in as the account. Used for shadow credentials.
msDS-AllowedToActOnBehalfOfOtherIdentity | Who may act as other people on this computer. Used for delegation abuse.
servicePrincipalName | A service name. Added to a person's account, it lets their password be attacked with Kerberoasting.
gPCMachineExtensionNames, gPCUserExtensionNames | What a group policy is able to do. It changes when a script is added to one.
nTSecurityDescriptor | Who may do what to the object. Look twice when the object is AdminSDHolder.

### Check
- Compare the name with the few people and services that are meant to change this kind of object.
- Search for the same OpCorrelationID to see the old value, and anything else that was changed with it.
- Take SubjectLogonId to event 4624, to find where that person signed in from.

### Normal
This log is busy on a domain controller, as every edit to an audited account lands in it. The accounts of Entra Connect and AD FS may write msDS-KeyCredentialLink, so leave out those two by name.

### Queries
```powershell The settings above, last 7 days (as administrator, on a domain controller)
$watch = 'msDS-KeyCredentialLink', 'msDS-AllowedToActOnBehalfOfOtherIdentity',
  'servicePrincipalName', 'nTSecurityDescriptor',
  'gPCMachineExtensionNames', 'gPCUserExtensionNames'
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5136; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{
      Time=$_.TimeCreated; By=$p[SubjectUserName]; Object=$p[ObjectDN]
      Setting=$p[AttributeLDAPDisplayName]; Value=$p[AttributeValue]
    }
  } |
  Where-Object Setting -in $watch
```
```kql Microsoft Sentinel, new keys and delegation rights
SecurityEvent
| where EventID == 5136
| parse EventData with * 'SubjectUserName">' By '<'
    * 'ObjectDN">' Object '<'
    * 'AttributeLDAPDisplayName">' Setting '<'
    * 'OperationType">' Operation '<' *
| where Setting in ("msDS-KeyCredentialLink", "msDS-AllowedToActOnBehalfOfOtherIdentity")
| where Operation == "%%14674"
| project TimeGenerated, Computer, By, Object, Setting
```

## evt-5137
title: 5137 / 5141: A directory object was created or deleted
ids: 5137, 5138, 5139, 5141
on: windows, identity
also: A directory service object was created, A directory service object was deleted, A directory service object was moved, A directory service object was undeleted, rogue domain controller, DCShadow
category: account-management, persistence
attack: T1484.001, T1207
ms: 5137, 5138, 5139, 5141
links: evt-5136, evt-4928, evt-4662, attack-dcshadow, attack-group-policy-abuse
source: DCShadow, by its authors | https://www.dcshadow.com/

Something was added to Active Directory (5137) or removed from it (5141). It can be any kind of object: a policy, a printer, a site link or a server.

Users, groups and computers have events of their own. This one covers the rest, and some of the rest matter more: a group policy runs on every computer beneath it.

### Record
log: Security log, event 5137 | on the domain controller
SubjectUserName = adm.wong ~ j.smith | Who made it. ! Not somebody who looks after the directory.
ObjectClass = printQueue ~ server | What kind of thing it is. ! A server object says "I am a domain controller".
ObjectDN = CN=PRN-02,OU=Printers,DC=corp,DC=example ~ CN=WS-0412,CN=Servers,CN=London,CN=Sites,CN=Configuration,DC=corp,DC=example | Its full name, read from right to left. ! An ordinary PC, listed among the domain controllers.

### Logged
Security | Directory Service Changes
Written by domain controllers. The folder that holds the object needs an auditing entry (a SACL) for creating and deleting.

### Values
Kinds of object worth an alert
groupPolicyContainer | A group policy was made or deleted.
server, nTDSDSA | A domain controller appeared, or went. DCShadow makes both for a few seconds.
organizationalUnit | A whole branch. If it was deleted, everything under it went too.
serviceConnectionPoint | A service telling people where to find it. Seldom interesting.

### Check
- For groupPolicyContainer, open the policy and see what it does and which computers it reaches.
- For server or nTDSDSA, ask whether anybody set up or retired a domain controller that day.
- If the same object was created and then deleted within a minute, treat it as an attack.

### Normal
Printers, new sites and software that keeps its settings in the directory. 5138 is an object brought back from the recycle bin, and 5139 is one that was moved.

### Queries
```powershell What was made and deleted, last 7 days (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5137,5141; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; By=$p[SubjectUserName]; Kind=$p[ObjectClass]; Object=$p[ObjectDN] }
  }
```
```kql Microsoft Sentinel, policies and domain controllers
SecurityEvent
| where EventID in (5137, 5141)
| parse EventData with * 'SubjectUserName">' By '<' * 'ObjectDN">' Object '<' * 'ObjectClass">' Kind '<' *
| where Kind in ("groupPolicyContainer", "server", "nTDSDSA")
| project TimeGenerated, Computer, Activity, By, Kind, Object
```

## evt-4662
title: 4662: An operation was performed on an object
ids: 4662
on: windows, identity
also: directory access, DCSync, replication rights, DS-Replication-Get-Changes, 1131f6ad, LAPS password read, BloodHound, DCSync detection, DS object access, directory replication
category: credential-access, discovery
attack: T1003.006, T1087.002
ms: 4662
links: evt-5136, evt-4624, evt-4928, attack-dcsync, attack-adminsdholder-and-sdprop-persistence
source: MITRE ATT&CK, DCSync | https://attack.mitre.org/techniques/T1003/006/
source: Microsoft, the right to copy every change | https://learn.microsoft.com/en-us/windows/win32/adschema/r-ds-replication-get-changes-all

Somebody read or used something in Active Directory that is being watched. The object can be an account, a folder of accounts or the domain itself.

It is how DCSync is caught. In that attack an ordinary computer says that it is a domain controller, and asks for a copy of every password.

### Record
log: Security log, event 4662 | on the domain controller
SubjectUserName = DC02$ ~ adm.wong | Who asked. ! A person. Only domain controllers copy the directory from each other.
ObjectType = %{19195a5b-6da0-11d0-afd3-00c04fd930c9} | The kind of object. This number is the domain itself.
AccessMask = 0x100 | What was asked for. 0x100 is a special right, named by the number in Properties.
Properties = {1131f6ad-9c07-11d1-f79f-00c04fc2dcd2} | Which right. This one is DS-Replication-Get-Changes-All, which includes passwords.
SubjectLogonId = 0x5c1a2f ~ 0x9e02c1 | The session's number. ! Take this to 4624 for the address they came from.

### Logged
Security | Directory Service Access
Written by domain controllers. The object needs an auditing entry (a SACL). The domain itself has one from the start.

### Values
Numbers to look for in Properties
1131f6aa-9c07-11d1-f79f-00c04fc2dcd2 | Copy changes in the directory.
1131f6ad-9c07-11d1-f79f-00c04fc2dcd2 | Copy changes with passwords. DCSync needs it.
89e95b76-444d-4c62-991a-0facbeda640c | Copy changes that are filtered for a read-only domain controller.

### Check
- If SubjectUserName is not a domain controller, or the account of a sync tool that you know, treat it as DCSync.
- Take SubjectLogonId to 4624 on the same domain controller. The address there is the attacker's computer.
- If it was DCSync, every password in the domain is known. Plan for that, starting with krbtgt.

### Normal
Domain controllers do this to each other day and night, with names that end in $. The accounts of Entra Connect do it as well, and so do some backup and identity products. Leave those out by name.

### Queries
```powershell Passwords copied by anything but a computer account (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4662; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[SubjectUserName]; Session=$p[SubjectLogonId]; Rights=$p[Properties] }
  } | Where-Object { $_.Rights -match '1131f6ad' -and $_.User -notlike '*$' }
```
```kql Microsoft Sentinel, the same
SecurityEvent
| where EventID == 4662 and SubjectUserName !endswith "$"
| where Properties has "1131f6ad-9c07-11d1-f79f-00c04fc2dcd2"
| project TimeGenerated, Computer, SubjectAccount, SubjectLogonId
```

## evt-4928
title: 4928 / 4929: A domain controller started or stopped copying from another
ids: 4928, 4929, 4932, 4933
on: windows, identity
also: An Active Directory replica source naming context was established, An Active Directory replica source naming context was removed, replication partner, DCShadow
category: persistence, defense-evasion
attack: T1207
ms: 4928, 4929, 4932
links: evt-5137, evt-4662, attack-dcshadow, attack-dcsync
source: DCShadow, by its authors | https://www.dcshadow.com/

A domain controller took on a new partner to copy changes from (4928), or let one go (4929).

Partners change when servers are added or retired, and not on an ordinary day. DCShadow makes a false partner for a few seconds, to push in changes that nothing else records.

### Record
log: Security log, event 4928 | on the domain controller
SourceAddr = b1f6c0d2-….\_msdcs.corp.example ~ WS-0412.corp.example | The new partner's address. ! An ordinary PC.
NamingContext = DC=corp,DC=example | Which part of the directory is being copied.
StatusCode = 0 | 0 means that it worked.

### Logged
Security | Detailed Directory Service Replication, Directory Service Replication
The first setting gives 4928 and 4929. The second gives 4932 and 4933, the start and end of each copy, which are only useful when replication is broken.

### Check
- Compare SourceAddr with your list of domain controllers.
- If it is not on the list, take that computer off the network and look for 5137 with the class "server" at the same time.
- To find out what was pushed in, compare the directory with a backup. The changes themselves left no record.

### Normal
A handful whenever the domain controllers are changed or the links between offices are redrawn.

### Queries
```powershell Every partner that came or went (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4928,4929} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; Partner=$p[SourceAddr]; Part=$p[NamingContext] }
  }
```

## evt-4706
title: 4706 / 4707 / 4716: A trust with another domain changed
ids: 4706, 4707, 4716, 4865, 4866, 4867
on: windows, identity
also: A new trust was created to a domain, A trust to a domain was removed, Trusted domain information was modified, A trusted forest information entry was added, domain trust, forest trust
category: persistence, privilege
attack: T1484.002
ms: 4706, 4707, 4716, 4865
links: evt-4675, evt-4713, attack-domain-trust-abuse

Your domain began to trust another one (4706), stopped (4707), or changed the terms (4716).

People in a trusted domain can be let into yours. A trust that nobody planned is a door that somebody has built for later.

### Record
log: Security log, event 4706 | on the domain controller
SubjectUserName = adm.wong ~ srv-backup | Who made it. ! A service account.
DomainName = partner.example ~ lab01.example | The other domain. ! Nobody has heard of it.
TdoDirection = 1 ~ 3 | 1 they trust you, 2 you trust them, 3 both. ! Both ways, so their people can be let in here.
SidFilteringEnabled = %%1795 ~ %%1796 | Whether false identities are kept out: %%1795 is enabled and %%1796 is disabled. ! With this off, their administrators can pose as yours.

### Logged
Security | Authentication Policy Change
Written by domain controllers.

### Check
- Ask the people who look after the directory. Trusts are made a few times in the life of a company.
- List them all with the command below, and question each one.
- For a 4716 by ANONYMOUS LOGON, relax: that is the trust's own password being changed on schedule.

### Normal
Mergers, new test domains, and the monthly 4716.

### Queries
```powershell Every trust, and which way it runs
Get-ADTrust -Filter * | Select-Object Name, Direction, SIDFilteringQuarantined, SelectiveAuthentication
```
```kql Microsoft Sentinel, any change that a person made
SecurityEvent
| where EventID in (4706, 4707, 4716, 4865, 4866, 4867)
| where SubjectAccount !has "ANONYMOUS LOGON"
| project TimeGenerated, Computer, Activity, SubjectAccount
```

## evt-4713
title: 4713 / 4739: Password, lockout or Kerberos policy changed
ids: 4713, 4739
on: windows, identity
also: Kerberos policy was changed, Domain Policy was changed, password policy, lockout policy, MachineAccountQuota, ticket lifetime
category: persistence, defense-evasion
attack: T1484.001
ms: 4713, 4739
links: evt-4740, evt-5136, attack-group-policy-abuse, attack-password-spraying

The rules for everybody's password changed (4739), or the rules for how long a Kerberos ticket lasts (4713).

Turning the lockout off makes guessing safe, and a longer ticket keeps a thief inside for longer. Either is one quiet change that affects every account.

### Record
log: Security log, event 4739 | on the domain controller
SubjectUserName = DC01$ | Usually the domain controller itself, as it reads the rule from group policy. Look at 5136 for the person.
DomainPolicyChanged = Lockout Policy | Which set of rules it was.
LockoutThreshold = 10 ~ 0 | Wrong passwords allowed before an account is locked. ! 0 is no limit at all.
MinPasswordLength = - | A dash means that this one did not change.
MachineAccountQuota = - | How many computers an ordinary user may add to the domain.

### Logged
Security | Authentication Policy Change

### Check
- Find who edited the policy: look for 5136 on a group policy, in the minutes before.
- Compare each value that is not a dash with what your organisation agreed.
- If the lockout was turned off, look for 4771 and 4776 in the hours after it.

### Normal
A few in a year. A PC can write 4739 for its own local rules when it first joins a domain.

### Queries
```powershell The rules as they are now
Get-ADDefaultDomainPasswordPolicy |
  Select-Object LockoutThreshold, LockoutDuration, MinPasswordLength, MaxPasswordAge, ComplexityEnabled
```
```powershell What changed (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4739} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; What=$p[DomainPolicyChanged]; Lockout=$p[LockoutThreshold]; Length=$p[MinPasswordLength] }
  }
```

## evt-4704
title: 4704 / 4717: Somebody was given a user right
ids: 4704, 4705, 4717, 4718
also: A user right was assigned, A user right was removed, System security access was granted to an account, System security access was removed from an account, SeDebugPrivilege, SeServiceLogonRight, SeRemoteInteractiveLogonRight
category: privilege, persistence
attack: T1098
ms: 4704, 4705, 4717, 4718
links: evt-4672, evt-4728, evt-4673

An account was given a right on this computer. 4704 covers powers, such as reading any program's memory, and 4717 covers ways to sign in, such as Remote Desktop.

Rights do not come only from groups. Somebody can be given an administrator's power by itself, and nobody who checks the Administrators group will see it.

### Record
log: Security log, event 4704 | on the computer where the right applies
SubjectUserName = WS-0412$ ~ r.lopez | Who gave it. The computer's own name means that it came from group policy. ! A person, by hand.
TargetSid = S-1-5-32-544 ~ S-1-5-21-1004336348-1177238915-682003330-1604 | Who was given it. S-1-5-32-544 is Administrators. ! One ordinary user.
PrivilegeList = SeBackupPrivilege ~ SeDebugPrivilege | Which right. ! It opens every other program's memory, with the passwords inside.

### Logged
Security | Authorization Policy Change, Authentication Policy Change
The first setting gives 4704 and 4705, and the second 4717 and 4718.

### Values
Rights worth an alert
SeDebugPrivilege | Read and change any program.
SeBackupPrivilege, SeRestorePrivilege | Read or write any file.
SeTcbPrivilege | Act as Windows.
SeEnableDelegationPrivilege | On a domain controller, let accounts act for other people.
SeRemoteInteractiveLogonRight | Sign in by Remote Desktop.
SeServiceLogonRight | Run as a service.

### Check
- Turn TargetSid into a name with the command below.
- If a person gave it, ask them. Rights should come from group policy.
- Take it away again, and look at 4672 to see whether it was used.

### Normal
Installing a service that runs as its own account leaves a 4717 with SeServiceLogonRight. A new group policy leaves one of these for each account, on every computer.

### Queries
```powershell Rights given to accounts, with names (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4704} |
  ForEach-Object {
    $p = $_.Properties.Value
    $sid = [Security.Principal.SecurityIdentifier]"$($p[TargetSid])"
    $name = try { $sid.Translate([Security.Principal.NTAccount]) } catch { $sid }
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; To=$name; Right=$p[PrivilegeList] }
  }
```
```kql Microsoft Sentinel, given by a person
SecurityEvent
| where EventID == 4704 and SubjectUserName !endswith "$"
| project TimeGenerated, Computer, SubjectAccount, TargetSid, PrivilegeList
```

## evt-ldap-2889
title: LDAP 2886 to 2889, 3039: Unprotected directory sign-ins
ids: 2886, 2887, 2888, 2889, 3039, 3040, 3041, 3074, 3075
on: windows, identity
also: LDAP signing, LDAP channel binding, unsigned LDAP bind, simple bind, clear text LDAP, Directory Service log
category: authentication, network
attack: T1557.001, T1040
links: evt-4776, evt-ntlm-8004, attack-ntlm-relay, service-ldap
source: Microsoft, LDAP signing and channel binding | https://support.microsoft.com/en-us/topic/2020-2023-and-2024-ldap-channel-binding-and-ldap-signing-requirements-for-windows-kb4520412-ef185fb8-00f7-167d-744c-f299a66fc00a
source: Microsoft, turning on LDAP signing | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/enable-ldap-signing-in-windows-server

Something signed in to the directory over LDAP without protecting the conversation. 2887 is a daily count, and 2889 names the device and the account.

An unsigned sign-in can be passed on by somebody in the middle, who then acts as that person. A "simple bind" is worse, as the password itself crosses the network for anybody to read.

### Record
log: Directory Service log, event 2889 | on the domain controller
Client IP address = 10.0.4.90:51544 | The device.
Identity the client attempted to authenticate as = CORP\srv-scan ~ CORP\adm.wong | The account. ! An administrator's password, in the clear.
Binding Type = 0 ~ 1 | How it signed in: 0 is unsigned, and 1 is a simple bind with a readable password. ! The password was readable.
then: This log does not name its fields. These are the labels in the text.

### Logged
Directory Service | Microsoft-Windows-ActiveDirectory_DomainService
2886 and 2887 are on by default. For 2889, 3039, 3074 and 3075, set "16 LDAP Interface Events" to 2 under HKLM\SYSTEM\CurrentControlSet\Services\NTDS\Diagnostics on each domain controller.

### Values
What each number means
2886 | A daily reminder that signing is not compulsory here.
2887 | How many unprotected sign-ins there were in the last day.
2888 | How many were refused, once signing is compulsory.
2889 | One of them, with the device and the account.
3039 | A sign-in over TLS that failed the check on its channel (channel binding).
3074, 3075 | A sign-in over TLS that would fail it, if the check were compulsory.

### Check
- Read 2887. If the number is 0 for a month, make signing compulsory.
- If it is not, turn 2889 on for a day and make a list of devices.
- Fix the devices with Binding Type 1 first, and change the passwords that they used.

### Normal
Printers that scan to email, phone systems, old Java programs and door controllers. Each can usually be moved to LDAPS on port 636.

### Queries
```powershell The daily count, then the devices (on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=2886,2887,2888,2889} |
  Select-Object TimeCreated, Id, Message | Format-List
```

## evt-ldap-1644
title: LDAP 1644: A heavy search of the directory
ids: 1644
on: windows, identity
also: expensive LDAP query, LDAP reconnaissance, BloodHound, SharpHound, LDAP search logging
category: discovery
attack: T1087.002, T1069.002
links: evt-ldap-2889, evt-4662, service-ldap, service-active-directory-web-services
source: Microsoft, reading event 1644 | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/event1644reader-analyze-ldap-query-performance
source: Sigma, searches that attackers make | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/ldap/win_ldap_recon.yml

Somebody asked the directory a question that took a lot of work to answer. It keeps the question itself, and who asked it from where.

It is one of the few records of what somebody looked for in Active Directory. Attackers begin by asking for every administrator, every service account and every computer.

### Record
log: Directory Service log, event 1644 | on the domain controller
Client = 10.0.4.31:49822 ~ 10.0.4.57:50122 | Who asked, by address. ! An ordinary PC.
Filter = (&(objectClass=user)(mail=r.lopez@corp.example)) ~ (&(objectCategory=person)(servicePrincipalName=*)) | The question. ! "Which people's accounts run a service?" That is a shopping list for Kerberoasting.
Visited entries = 3 ~ 48210 | How many objects it had to read. ! All of them.
Returned entries = 1 ~ 14 | How many it gave back. ! Fourteen accounts to attack.
then: This log does not name its fields. These are the labels in the text.

### Logged
Directory Service | Microsoft-Windows-ActiveDirectory_DomainService
Off by default. Set "15 Field Engineering" to 5 under HKLM\SYSTEM\CurrentControlSet\Services\NTDS\Diagnostics. Only heavy searches are kept, unless you lower the limits, and that makes a very large log.

### Check
- Read the filter in plain words. Ask yourself who would want that answer.
- Look at what the same address did in the next hour, above all 4769.
- Turn it off again once you have what you need, as it slows a busy domain controller.

### Normal
Badly written programs that read the whole directory every few minutes, from the same server and with the same question.

### Queries
```powershell Every heavy search, with its full text (on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=1644} |
  Select-Object TimeCreated, Message | Format-List
```

## evt-esent-325
title: ESENT 325 / 326 / 327: A database was made, opened or closed
ids: 325, 326, 327, 216
on: windows, identity
also: ntdsutil, ntds.dit, database engine created a new database, database engine attached a database, IFM, install from media
category: credential-access
attack: T1003.003
links: evt-4688, attack-ntdsdit-theft, artefact-ntds-dit
source: Sigma, ntdsutil and the database log | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/application/esent/win_esent_ntdsutil_abuse.yml
source: Sigma, the directory copied to an odd place | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/application/esent/win_esent_ntdsutil_abuse_susp_location.yml

Windows has a small database engine, used by many programs, and it notes each file that it makes (325), opens (326) and closes (327).

One of those files is ntds.dit, which holds every password in the domain. If a second copy is made with Windows' own tools, the path is written here, on a log that few intruders think of clearing.

### Record
log: Application log, event 325 | on the domain controller
Process = lsass ~ ntdsutil | The program. ! The tool that makes copies of the directory.
Database = C:\Windows\NTDS\ntds.dit ~ C:\Windows\Temp\pro\Active Directory\ntds.dit | The file. ! A new ntds.dit, in a temporary folder.
then: This log does not name its fields. These are parts of its sentence.

### Logged
Application | ESENT
On by default.

### Check
- Search for ntds.dit in this log, and compare each path with C:\Windows\NTDS.
- For any other path, find the 4688 that ran ntdsutil, and who ran it.
- If nobody was building a domain controller, treat every password in the domain as stolen.

### Normal
Hundreds on any computer, for mail, search and updates. Only the ones on a domain controller that name ntds.dit are worth reading. Backups may open a copy at the same time each night.

### Queries
```powershell Every mention of the directory's file (on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='ESENT'; Id=216,325,326,327} |
  Where-Object Message -match 'ntds\.dit' | Select-Object TimeCreated, Id, Message | Format-List
```
```kql Microsoft Sentinel, if you collect the Application log
Event
| where EventLog == "Application" and Source == "ESENT"
| where EventID in (216, 325, 326, 327) and RenderedDescription has "ntds.dit"
| project TimeGenerated, Computer, EventID, RenderedDescription
```
