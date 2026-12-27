# Kerberos and NTLM, on domain controllers

reviewed: 2026-12-27

## evt-4768
title: 4768: A Kerberos authentication ticket (TGT) was requested
ids: 4768, 4772
on: windows, identity
also: TGT request, AS-REQ, authentication ticket, AS-REP roasting, asreproast, pre-authentication, A Kerberos authentication ticket request failed, TGT requested, Kerberos TGT request
category: authentication, kerberos
attack: T1558.004, T1078
ms: 4768, 4772
links: evt-4769, evt-4771, evt-4624, attack-as-rep-roasting, attack-golden-ticket, attack-overpass-the-hash

A domain account asked for the ticket it needs before anything else. It happens when somebody signs in, and again every few hours.

It is the domain's own list of sign-ins, all in one place, with the address each came from. 4624 is spread over every computer.

### Record
log: Security log, event 4768 | on the domain controller
TargetUserName = r.lopez ~ srv-backup | Who asked. ! A service account with a setting that lets anybody ask for its ticket.
IpAddress = ::ffff:10.0.4.31 ~ ::ffff:10.0.4.57 | Where from. ::ffff: is only the newer way of writing an ordinary address. ! Not the server where this account works.
PreAuthType = 2 ~ 0 | How they proved who they are. 2 is a password. ! 0 means that no proof was asked for, so the ticket can be taken away and cracked.
TicketEncryptionType = 0x12 ~ 0x17 | How the ticket is locked. 0x11 and 0x12 are AES. ! RC4, the quickest to crack.
Status = 0x0 | 0x0 is success. The common failures are in the list below.
CertIssuerName = - | Who issued the certificate, if one was used instead of a password.

### Logged
Security | Kerberos Authentication Service

### Values
What Status can say
0x0 | The ticket was given.
0x6 | There is no such account. Many of these from one address is somebody guessing names.
0x12 | The account is disabled, expired or locked.
0x17 | The password has expired.
0x18 | The password was wrong. That is written as 4771 and not here.

### Check
- Search for PreAuthType 0. Turn pre-authentication back on for each account that it finds.
- Count failures with 0x6 for each address, to find somebody trying a list of names.
- If CertIssuerName is filled in, ask whether that person really uses a certificate or a smart card.

### Normal
Thousands an hour. Names that end in $ are computers. 4772 has a number and a description, but Windows never writes it: a failure is a 4768 with a Status.

### Queries
```powershell Accounts that were not asked for proof (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4768; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; Proof=$p[PreAuthType]; Status=$p[Status]; From=$p[IpAddress] }
  } | Where-Object { $_.Proof -eq '0' -and $_.Status -eq 0 } | Group-Object User, From | Select-Object Count, Name
```
```kql Microsoft Sentinel, one address asking about many names that do not exist
SecurityEvent
| where EventID == 4768 and Status == "0x6"
| summarize Names = dcount(TargetUserName), Examples = make_set(TargetUserName, 10) by IpAddress, bin(TimeGenerated, 1h)
| where Names >= 10
```

## evt-4769
title: 4769: A Kerberos service ticket was requested
ids: 4769, 4773
on: windows, identity
also: service ticket, TGS-REQ, Kerberoasting, SPN, service principal name, A Kerberos service ticket request failed
category: authentication, kerberos
attack: T1558.003
ms: 4769, 4773
links: evt-4768, evt-kdc-201, evt-4662, attack-kerberoasting, attack-silver-ticket
source: Microsoft, guidance on Kerberoasting | https://www.microsoft.com/en-us/security/blog/2024/10/11/microsofts-guidance-to-help-mitigate-kerberoasting/

An account asked for a ticket to use one particular service, such as a file server or a database.

Any user may ask for any ticket, and each is locked with the service account's password. Somebody who collects tickets can guess those passwords at home, where nobody can see. This is the only sign of it.

### Record
log: Security log, event 4769 | on the domain controller
TargetUserName = r.lopez@CORP.EXAMPLE ~ j.smith@CORP.EXAMPLE | Who asked. ! They asked for forty different services in one minute.
ServiceName = FS01$ ~ srv-backup | Whose ticket it is. A name that ends in $ is a computer. ! An account that a person made, with a password that a person chose.
TicketEncryptionType = 0x12 ~ 0x17 | How the ticket is locked. 0x11 and 0x12 are AES. ! RC4, the quickest to crack.
IpAddress = ::ffff:10.0.4.31 ~ ::ffff:10.0.4.57 | Where from. ! The computer to look at next.
Status = 0x0 | 0x0 is success. 0x20 only means that an old ticket ran out.

### Logged
Security | Kerberos Service Ticket Operations

### Check
- Count the different ServiceName values for each user in a few minutes. That number matters more than any single ticket.
- Leave out names that end in $, and krbtgt. What is left are the accounts worth cracking.
- For a service account that was asked for, change its password to a long random one.

### Normal
The busiest event on a domain controller. Scanners and monitoring tools ask for many services all day. Do not rely on RC4 alone: since the updates of April 2026 most tickets are AES, and a weak password still falls. Windows never writes 4773.

### Queries
```powershell Who asked for the most service accounts, last hour (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769; StartTime=(Get-Date).AddHours(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; Service=$p[ServiceName]; From=$p[IpAddress] }
  } |
  Where-Object { $_.Service -notlike '*$' -and $_.Service -ne 'krbtgt' } |
  Group-Object User, From |
  Select-Object Name, @{n='Services';e={($_.Group.Service | Sort-Object -Unique).Count}} |
  Sort-Object Services -Descending
```
```kql Microsoft Sentinel, one user and many service accounts
SecurityEvent
| where EventID == 4769 and Status == "0x0"
| where ServiceName !endswith "$" and ServiceName != "krbtgt"
| summarize Services = dcount(ServiceName), Names = make_set(ServiceName, 20) by TargetUserName, IpAddress, bin(TimeGenerated, 10m)
| where Services >= 10
```

## evt-4770
title: 4770: A Kerberos service ticket was renewed
ids: 4770
on: windows, identity
also: ticket renewal, renewed ticket, TGS renewal
category: authentication, kerberos
attack: T1558
ms: 4770
links: evt-4768, evt-4769, attack-pass-the-ticket, attack-golden-ticket

A ticket was about to run out, and its owner asked for more time without giving the password again.

A stolen ticket can be kept alive in the same way. It is rarely the first sign of anything, but it can show how long somebody kept a ticket going.

### Record
log: Security log, event 4770 | on the domain controller
TargetUserName = WS-0412$@CORP.EXAMPLE ~ adm.wong@CORP.EXAMPLE | Whose ticket it is. ! A person. Their computer usually asks for a new one instead.
ServiceName = krbtgt | krbtgt is the main ticket, the one that all the others come from.
IpAddress = ::ffff:10.0.4.31 ~ ::ffff:10.0.4.57 | Where from. ! Not where this person signed in.
TicketEncryptionType = 0x12 | How the ticket is locked. 0x12 is AES.

### Logged
Security | Kerberos Service Ticket Operations

### Check
- Find the 4768 that began it, and compare the two addresses.
- If they differ, treat the ticket as stolen: change the password, and sign the account out everywhere.
- If there is no 4768 at all within the ticket's lifetime, the ticket may have been forged.

### Normal
Mostly computers and services that run day and night. Many teams do not collect it.

### Queries
```powershell People whose tickets were renewed, and from where (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4770; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; From=$p[IpAddress] }
  } | Where-Object User -notlike '*$@*' | Group-Object User, From | Select-Object Count, Name
```

## evt-4771
title: 4771: Kerberos pre-authentication failed
ids: 4771
on: windows, identity
also: Kerberos failure, wrong password on a domain account, 0x18, password spraying, Kerberos brute force, Kerberos pre-auth failed
category: authentication, kerberos
attack: T1110.001, T1110.003
ms: 4771
links: evt-4768, evt-4625, evt-4776, evt-4740, attack-password-spraying, attack-brute-force-and-password-guessing

Somebody gave the wrong password for a domain account, and the domain controller refused them a ticket.

Tools that guess by asking the domain controller directly leave no 4625 anywhere. This is where they show.

### Record
log: Security log, event 4771 | on the domain controller
TargetUserName = r.lopez ~ m.chen | Whose password was tried. ! One of two hundred names in the same ten minutes.
Status = 0x18 ~ 0x18 | Why it failed. 0x18 is a wrong password. ! Two hundred names, one wrong password each.
IpAddress = ::ffff:10.0.4.31 ~ ::ffff:10.0.4.57 | Where from. ! The same PC for all two hundred.
PreAuthType = 2 | 2 is a password. 15 to 17 is a smart card or a certificate.

### Logged
Security | Kerberos Authentication Service
Turn on failures as well as successes.

### Check
- Group by IpAddress and count the names. One name is somebody who forgot, and many names is spraying.
- Look for a 4768 with Status 0x0 from the same address. That account's password was guessed.
- Collect 4776 too. Guessing by NTLM is written there instead.

### Normal
A few for each person on a Monday, and after a password change, from phones and forgotten sessions.

### Queries
```powershell Names tried from each address, last 24 hours (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4771; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; Status=$p[Status]; From=$p[IpAddress] }
  } |
  Where-Object Status -eq 0x18 | Group-Object From |
  Select-Object Name, Count, @{n='Names';e={($_.Group.User | Sort-Object -Unique).Count}} |
  Sort-Object Names -Descending
```
```kql Microsoft Sentinel, one address and many names
SecurityEvent
| where EventID == 4771 and Status == "0x18"
| summarize Names = dcount(TargetUserName), Failures = count() by IpAddress, bin(TimeGenerated, 1h)
| where Names >= 10
```

## evt-4776
title: 4776: A password was checked with NTLM
ids: 4776, 4777
on: windows, identity
also: The computer attempted to validate the credentials for an account, credential validation, NTLM authentication, NTLM logon, The domain controller failed to validate the credentials for an account
category: authentication
attack: T1110.003, T1550.002
ms: 4776, 4777
links: evt-4771, evt-4625, evt-ntlm-8004, attack-pass-the-hash, attack-password-spraying, attack-ntlm-relay

A password was checked with NTLM, the older method. For a domain account it is written on the domain controller, and for a local account on the computer itself.

It shows guessing that Kerberos events miss, and it shows who still relies on NTLM.

### Record
log: Security log, event 4776 | on the computer that checked the password
TargetUserName = r.lopez ~ administrator | The name that was given. ! Everyone's first guess.
Workstation = WS-0412 ~ KALI | The name of the computer that it came from. The sender chooses it. ! Not one of yours. Some tools leave their own name here.
Status = 0x0 ~ 0xc000006a | 0x0 is success. 0xC000006A is a wrong password and 0xC0000064 is no such name. ! A wrong password, for the fiftieth time.
PackageName = MICROSOFT_AUTHENTICATION_PACKAGE_V1_0 | Always this.

### Logged
Security | Credential Validation
Turn on failures as well on domain controllers.

### Check
- There is no address here. To find it, search 4624 and 4625 for the same name and second.
- Count the names for each Workstation, as you would with 4771.
- A local account checked on many servers in a row is one stolen password being tried everywhere.

### Normal
Plenty. Anything reached by its address and not its name uses NTLM, as do old printers and scanners. Windows never writes 4777.

### Queries
```powershell Failures by name and computer, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4776; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[TargetUserName]; From=$p[Workstation]; Status=$p[Status] }
  } | Where-Object Status -ne 0 | Group-Object From, User | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one computer and many names
SecurityEvent
| where EventID == 4776 and Status != "0x0"
| summarize Names = dcount(TargetAccount), Failures = count() by Workstation, bin(TimeGenerated, 1h)
| where Names >= 10
```

## evt-ntlm-8004
title: NTLM 8001 to 8004: Who still uses NTLM
ids: 8001, 8002, 8003, 8004, 8005, 8006, 4001, 4002, 4003, 4004
on: windows, identity
also: Audit NTLM authentication to this domain controller, NTLM auditing, restrict NTLM, NTLM server blocked audit, NTLM client blocked audit, disable NTLM
category: authentication
attack: T1550.002, T1557.001
links: evt-4776, evt-4624, attack-ntlm-relay, attack-pass-the-hash
source: Microsoft, turning off NTLM | https://techcommunity.microsoft.com/blog/coreinfrastructureandsecurityblog/active-directory-hardening-series---part-8-%E2%80%93-disabling-ntlm/4485782
source: Microsoft, NTLM records in Windows 11 24H2 and Server 2025 | https://support.microsoft.com/en-us/topic/overview-of-ntlm-auditing-enhancements-in-windows-11-version-24h2-and-windows-server-2025-b7ead732-6fc5-46a3-a943-27a4571d9e7b

A sign-in used NTLM. These records say which user, which computer and which server, and they are written before you block anything.

4776 names the user and where they came from, but not the server they went to. 8004 has all three, so it is how you find out what would break if NTLM were turned off.

### Record
log: NTLM log, event 8004 | on the domain controller
SChannelName = FS01 ~ DC02 | The server that asked for the password to be checked. ! Another domain controller. NTLM sent there may have been relayed.
UserName = r.lopez ~ WS-0412$ | Who. ! A computer. Computers seldom use NTLM unless they were tricked into it.
WorkstationName = SCAN-02 ~ WS-0412 | Where they came from, by its own account. ! Look here for the program that made it connect.
SChannelType = 2 | The kind of link between the server and the domain controller.

### Logged
Microsoft-Windows-NTLM/Operational | Microsoft-Windows-Security-Netlogon
Off by default. In group policy, set "Restrict NTLM: Audit NTLM authentication in this domain" to Enable all on domain controllers, and "Restrict NTLM: Outgoing NTLM traffic to remote servers" to Audit all on the rest.

### Values
What each number means
8001 | This computer used NTLM to reach another. It names the program and the target.
8002 | Something reached this computer with a local account.
8003 | Something reached this server with a domain account.
8004 | The domain controller checked it.
4001 to 4004 | The same four, once NTLM is blocked rather than watched.
4020 to 4033 | Fuller records in Windows 11 24H2 and Server 2025, on without a policy. They give the version of NTLM and the reason it was used.

### Check
- List the servers in SChannelName, and find out for each why it was not Kerberos. An address instead of a name is the usual answer.
- On a computer that stands out, read 8001 to get the program.
- Look for names that end in $. That is the mark of a computer being made to sign in to somebody.

### Normal
More than most people expect. Watch for several weeks before you block, so that monthly jobs have had their turn.

### Queries
```powershell Servers that still rely on NTLM (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-NTLM/Operational'; Id=8004} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Server=$p[SChannelName]; User=$p[UserName]; From=$p[WorkstationName] }
  } | Group-Object Server, User, From | Sort-Object Count -Descending | Select-Object Count, Name
```

## evt-kdc-201
title: KDCSVC 201 to 209: Kerberos tickets that still need RC4
ids: 201, 202, 203, 204, 205, 206, 207, 208, 209
on: windows, identity
also: Kdcsvc, RC4 Kerberos, CVE-2026-20833, DefaultDomainSupportedEncTypes, msds-SupportedEncryptionTypes, RC4 deprecation, Key Distribution Center blocked cipher usage
category: authentication, kerberos
attack: T1558.003
links: evt-4769, evt-4768, attack-kerberoasting
source: Microsoft, RC4 and Kerberos in 2026 | https://support.microsoft.com/kb/5073381

A service or a computer asked for a ticket locked with RC4, the old and weak way. The domain controller warned about it, or refused.

Windows updates have been turning RC4 off through 2026. If an old application stopped working after one, this record says which, and why.

### Record
log: System log, event 203 | on the domain controller
Service Name = srv-backup | The account that the ticket was for. Its settings need changing.
Client Address = ::ffff:10.0.4.90 | Who was asking.
Advertized Etypes = RC4-HMAC-NT | What the client can manage. This one knows nothing better than RC4.
then: This log does not name its fields. These are the labels in the text.

### Logged
System | Kdcsvc
On by default, on domain controllers with the updates of January 2026 or later.

### Values
What each number means
201, 203 | The client only knows RC4. 201 warns and 203 refuses.
202, 204 | The service account has no AES key yet. 202 warns and 204 refuses.
205 | An administrator has set the domain to allow RC4. It is written each time that the service starts.
206, 208 | The service accepts only AES, and the client cannot do it.
207, 209 | The service accepts only AES, and its account has no AES key.

### Check
- For 202 and 204, change the service account's password. That makes the AES keys.
- For 201 and 203, update the client. If you cannot, allow RC4 on that one service account and no wider.
- Write down each exception, with a date to remove it. Every one is an account that is easier to crack.

### Normal
A healthy domain has none, or 205 alone if somebody chose that. Old scanners, storage boxes and Java programs are the usual names.

### Queries
```powershell Each one, with its full text (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Kdcsvc'; Id=201,202,203,204,205,206,207,208,209} |
  Select-Object TimeCreated, Id, Message | Format-List
```

## evt-5827
title: Netlogon 5827 to 5831: Weak connections from a computer account
ids: 5827, 5828, 5829, 5830, 5831
on: windows, identity
also: Zerologon, CVE-2020-1472, vulnerable Netlogon secure channel connection, NETLOGON
category: authentication
attack: T1210
links: evt-4741, evt-4723, attack-dcsync
source: Microsoft, Netlogon changes for CVE-2020-1472 | https://support.microsoft.com/en-us/topic/how-to-manage-the-changes-in-netlogon-secure-channel-connections-associated-with-cve-2020-1472-f7e8cc17-0309-1d6a-304e-5ba73cd1a11e

A computer connected to a domain controller in the old, unprotected way that the Zerologon attack depends on. The domain controller refused it, or was told to allow it.

Zerologon lets anybody on the network become the domain controller, with no password. An updated domain controller refuses the connection and leaves this behind.

### Record
log: System log, event 5827 | on the domain controller
Machine SamAccountName = NAS-03$ ~ DC01$ | The computer account that was used. ! The domain controller itself, which would never connect like this.
Machine Operating System = - ~ - | What it says it runs. ! Nothing, from an account that belongs to a Windows server.
Account Type = Domain Member | What kind of account it is.
then: This log does not name its fields. These are the labels in the text.

### Logged
System | NETLOGON
On by default, on domain controllers with the updates of August 2020 or later.

### Values
What each number means
5827 | Refused, from a computer.
5828 | Refused, from a trusted domain.
5829 | Allowed, before the change was made compulsory in February 2021.
5830, 5831 | Allowed, because a group policy makes an exception for this account.

### Check
- If the account belongs to a domain controller, treat it as an attack. Look for 4742 on that account, changed by ANONYMOUS LOGON.
- If it is a storage box or an old Linux server, update it.
- Search for 5830 and 5831, and remove the exceptions behind them. Each leaves the domain open to the attack.

### Normal
None, on a network where everything is up to date.

### Queries
```powershell Each one, with its full text (as administrator, on a domain controller)
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='NETLOGON'; Id=5827,5828,5829,5830,5831} |
  Select-Object TimeCreated, Id, Message | Format-List
```
```kql Microsoft Sentinel, if you collect the System log
Event
| where EventLog == "System" and Source == "NETLOGON"
| where EventID in (5827, 5828, 5829, 5830, 5831)
| project TimeGenerated, Computer, EventID, RenderedDescription
```
