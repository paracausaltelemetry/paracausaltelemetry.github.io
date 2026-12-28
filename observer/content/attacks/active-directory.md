# Windows domains: hashes, tickets, replication and policy

reviewed: 2026-12-23

## pass-the-hash
attack: T1550.002
tools: Mimikatz, Impacket, NetExec
events: evt-4624, evt-4776, evt-4672, evt-ntlm-8004
links: artefact-lsass-memory, artefact-sam-hive, attack-lsass-credential-dumping, attack-overpass-the-hash, service-smb
source: MITRE ATT&CK, Pass the Hash | https://attack.mitre.org/techniques/T1550/002/
source: Sigma, pass the hash rule | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/account_management/win_security_pass_the_hash_2.yml
source: Microsoft, event 4624 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624
source: Microsoft, Windows LAPS | https://learn.microsoft.com/en-us/windows-server/identity/laps/laps-overview

Windows does not store your password. It stores a scrambled version, a hash, and an older sign-in method called NTLM accepts proof made from the hash alone. So a stolen hash is as good as the password.

There is nothing to crack. When every computer shares one local administrator password, a hash from one laptop opens all of them.

### Steps
who: a = First laptop | already taken over | laptop
who: b = Second laptop | same admin password | laptop
who: dc = Domain controller | checks domain accounts | key

a > a: Copy a hash from memory or disk
The attacker needs administrator rights on this one computer to do it.
quiet: The theft has its own signs. See LSASS credential dumping and SAM dumping.

a > b: Sign in with the hash
The tool answers the other computer's challenge using the hash. No password is typed anywhere.
log: b | Security log, event 4624
Logon Type = 3
Account Name = Administrator
Account Domain = LAPTOP-22 ! The computer's own name, so this is a local account.
Source Network Address = 10.0.4.23 ! Another laptop. Laptops have little reason to sign in to each other.
Logon Process = NtLmSsp ! NTLM, not Kerberos.
Key Length = 0

b > b: Full rights straight away
Windows notes when a login arrives with administrator powers.
log: b | Security log, event 4672
Account Name = Administrator
Privileges = SeDebugPrivilege, SeBackupPrivilege ...
then: Seen together with the login above, one second apart.

a > dc: Domain accounts are checked here
If the hash belonged to a domain account, the second laptop asks the domain controller about it.
log: dc | Security log, event 4776
Logon Account = adm.wong
Source Workstation = LAPTOP-07
Error Code = 0x0

### Check
- List NTLM logins of type 3 between two workstations. That short list is the best place to begin.
- See whether one account signed in to many computers within minutes.
- Find the first computer in the chain. That is where the hash was stolen.

### Normal
NTLM is still used for old file shares, printers and anything reached by address instead of name. Those go to servers, and repeat every day.

### Stop
- Use Windows LAPS, which gives each computer its own local administrator password and keeps changing it.
- Block local accounts from signing in over the network, and block workstation to workstation file sharing.
- Keep domain administrators off ordinary computers, so their hashes are never there to steal.

### Find
Logins over the network | Security log, event 4624 | Windows | log | On the computer that was reached, not the one it came from.
Is the local admin limit in place? | HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\LocalAccountTokenFilterPolicy | Windows | registry | It should be 0 or missing. 1 lets every local administrator in remotely.

## overpass-the-hash
attack: T1550.002
tools: Rubeus, Mimikatz
events: evt-4768, evt-4624, evt-4648
links: attack-pass-the-hash, attack-pass-the-ticket, service-kerberos
source: MITRE ATT&CK, Pass the Hash | https://attack.mitre.org/techniques/T1550/002/
source: Rubeus, asktgt | https://github.com/GhostPack/Rubeus#asktgt
source: Sigma, overpass the hash rule | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/account_management/win_security_overpass_the_hash.yml
source: Microsoft, Protected Users group | https://learn.microsoft.com/en-us/windows-server/security/credentials-protection-and-management/protected-users-security-group

The attacker has a stolen hash but swaps it for a proper Kerberos ticket first. After that, they look like any other user of the domain.

It gets round networks that have turned off NTLM or watch it closely. One slightly odd ticket request is followed by perfectly normal ones.

### Steps
who: pc = Laptop | the attacker is on it | laptop
who: dc = Domain controller | hands out tickets | key
who: fs = File server | takes tickets | server

pc > pc: Start a program as somebody else
Mimikatz opens a new session that uses the stolen hash for anything on the network.
log: pc | Security log, event 4624
Logon Type = 9 ! "New credentials": one name here, another on the network.
Logon Process = seclogo
Authentication Package = Negotiate
Network Account Name = adm.wong ! The name it will use elsewhere.
then: Rubeus can do the same without making this event.

pc > dc: Swap the hash for a ticket
The request is locked with a key taken straight from the hash.
log: dc | Security log, event 4768
Account Name = adm.wong
Client Address = ::ffff:10.0.4.23 ! A laptop adm.wong has never used.
Ticket Encryption Type = 0x17 ! RC4, because the stolen hash is an RC4 key. Windows itself asks for AES.

pc > fs: Use it like anyone else
Every step after this is ordinary Kerberos.
log: fs | Security log, event 4624
Logon Type = 3
Account Name = adm.wong
Logon Process = Kerberos
Source Network Address = 10.0.4.23

### Check
- Look for sign-in tickets using 0x17 for people whose tickets are normally 0x12.
- Match type 9 logins to a program somebody meant to run as another user.
- Compare the client address with the computers that person really uses.

### Normal
Administrators use "runas /netonly", which also makes a type 9 login. Ask them. The ticket that follows will use AES.

### Stop
- Turn off RC4 for Kerberos, so that an old-style hash cannot be swapped.
- Put administrators in the Protected Users group, which refuses NTLM and RC4 for them.
- Turn on Credential Guard, so hashes are harder to take in the first place.

### Find
Requests for a sign-in ticket | Security log, event 4768 | Windows | log | Group by account and encryption type.
Accounts with extra protection | Get-ADGroupMember "Protected Users" | Windows | command | Administrators belong here. Service accounts do not.

## pass-the-ticket
attack: T1550.003
tools: Rubeus, Mimikatz
events: evt-4769, evt-4768, evt-4624, evt-4770, evt-4649
links: artefact-kerberos-ticket-cache, artefact-lsass-memory, attack-golden-ticket, service-kerberos
source: MITRE ATT&CK, Pass the Ticket | https://attack.mitre.org/techniques/T1550/003/
source: Rubeus, dump and ptt | https://github.com/GhostPack/Rubeus
source: Microsoft, event 4769 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769

Kerberos tickets sit in a computer's memory while someone is signed in. The attacker copies one and loads it on another computer, where it works as if that person were there.

The ticket is real, made by the domain itself. By default it works for ten hours, and can be renewed for a week, whatever happens to the password meanwhile.

### Steps
who: ts = Shared server | adm.wong is signed in | server
who: me = Attacker's laptop | on the same network | laptop
who: dc = Domain controller | hands out tickets | key

ts > ts: Copy the tickets in memory
With administrator rights, a tool can list and save the tickets of everybody who is signed in.
quiet: Windows does not record it. An endpoint tool may see something reading LSASS.

ts > me: Carry the ticket away
It is a short block of text or a small .kirbi file.
quiet: It looks like any small file or a few lines pasted into a window.

me > dc: A ticket for the file server, please
The stolen ticket is shown as proof, and it is accepted because it is genuine.
log: dc | Security log, event 4769
Account Name = adm.wong@CORP.EXAMPLE
Service Name = FS01$
Client Address = ::ffff:10.0.4.99 ! This address never asked for adm.wong's sign-in ticket.
then: Compare it with event 4768. The sign-in ticket went to 10.0.4.40, the shared server.

### Check
- For one person, compare the address in 4768 with the addresses in 4769. They should be the same.
- Find out who else was signed in to the computer the ticket came from. Their tickets went too.
- Sign the person out everywhere and reset the password. A sign-in ticket already copied may still work until it runs out.

### Normal
Laptops change address between desk, Wi-Fi and VPN, and that breaks the match. A change of address with a change of computer name is what you want.

### Stop
- Do not sign in to shared or ordinary computers with an administrator account.
- Sign out when finished. Closing the remote desktop window leaves the tickets behind.
- Put administrators in Protected Users, which cuts a ticket's life to four hours.

### Find
Service tickets | Security log, event 4769 | Windows | log | Join it to 4768 on the account name.
Tickets on this computer | klist sessions | Windows | command | Shows who is signed in. "klist" alone lists your own tickets.

## golden-ticket
was: tech-t1558-001
attack: T1558.001
tools: Mimikatz, *Impacket ticketer, Rubeus
events: evt-4769, evt-4768, evt-4624, evt-4765, evt-4770, evt-4627
links: attack-silver-ticket, attack-dcsync, artefact-ntds-dit, service-kerberos
source: MITRE ATT&CK, Golden Ticket | https://attack.mitre.org/techniques/T1558/001/
source: Microsoft, resetting the krbtgt password | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/forest-recovery-guide/ad-forest-recovery-reset-the-krbtgt-password
source: Microsoft, Defender for Identity alerts | https://learn.microsoft.com/en-us/defender-for-identity/alerts-mdi-classic
source: Microsoft, event 4769 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769

One hidden account, krbtgt, holds the key that signs every sign-in ticket in the domain. With that key an attacker prints their own tickets, for any person and any group.

It is the master key. The attacker can be an administrator whenever they like, and resetting everyone's password changes nothing.

### Steps
who: me = Attacker | took krbtgt's hash | laptop
who: dc = Domain controller | trusts its own key | key
who: fs = File server | takes tickets | server

me > me: Print a ticket
It says "administrator, member of Domain Admins", and lasts for as long as the attacker writes on it.
quiet: It is made on the attacker's computer. The domain takes no part.

me > dc: I have a ticket, now I need FS01
The domain controller checks the signature, finds its own key, and says yes.
log: dc | Security log, event 4769
Account Name = administrator@CORP.EXAMPLE
Service Name = FS01$
Client Address = ::ffff:10.0.4.23
Ticket Encryption Type = 0x17 ! A clue only if your domain is all AES. A careful forger uses AES too.
then: The real clue is what is missing. There is no event 4768 where this person asked for a sign-in ticket.

me > fs: Open the files
The server sees a Domain Admin.
log: fs | Security log, event 4624
Logon Type = 3
Account Name = administrator
Logon Process = Kerberos
Source Network Address = 10.0.4.23

### Check
- Look for 4769 requests by an account and address with no 4768 in the ten hours before. Collect from every domain controller, or you will see false gaps.
- Look for account names that do not exist, or were deleted. Forged tickets do not have to be tidy.
- Ask how they got the krbtgt key. It means a domain controller, or a copy of one, was reached.

### Normal
Gaps between 4768 and 4769 also come from a missing log source. Check that every domain controller is sending before you raise the alarm.

### Stop
- If you suspect it, reset the krbtgt password twice, at least ten hours apart. The second reset is what kills the old key.
- Change it regularly anyway, with the same gap.
- Protect domain controllers and their backups as one thing. Either holds the key.

### Find
When was the key last changed? | Get-ADUser krbtgt -Properties PasswordLastSet | Windows | command | Many domains have not touched it since the day they were built.
Ticket requests | Security log, events 4768 and 4769 | Windows | log | You need both, from every domain controller.

## silver-ticket
attack: T1558.002
tools: Mimikatz, Impacket ticketer
events: evt-4624, evt-4769, evt-4672
links: attack-golden-ticket, attack-kerberoasting, service-kerberos
source: MITRE ATT&CK, Silver Ticket | https://attack.mitre.org/techniques/T1558/002/
source: ADSecurity, how silver tickets work | https://adsecurity.org/?p=2011

A forged ticket for one service only. The attacker has that service's own password or hash, so they can write a ticket for it without asking the domain at all.

The domain controller never hears about it. If you only watch domain controllers, you will not see it.

### Steps
who: me = Attacker | knows svc_sql's hash | laptop
who: sql = SQL server | runs as svc_sql | db
who: dc = Domain controller | left out of it | key

me > me: Write a ticket for SQL
It is locked with svc_sql's key, and claims to be from the finance director.
quiet: Nothing leaves the attacker's computer.

me > sql: Here is my ticket
The server opens it with its own key. It opens, so it must be real.
log: sql | Security log, event 4624
Logon Type = 3
Account Name = f.director ! Never used this database before.
Logon Process = Kerberos
Source Network Address = 10.0.4.23

sql > dc: No question is asked
Most services do not check with the domain that the groups in the ticket are true.
quiet: This is the clue. The domain controllers have no event 4769 for f.director and this server.

### Check
- Take Kerberos logins on your most important servers, and check each one has a matching 4769 on a domain controller.
- Look at which accounts suddenly have special rights on that server (event 4672).
- Reset the password of the service account, or of the computer account if the ticket was for the computer itself.

### Normal
A ticket fetched this morning is used all day, so the 4769 can be up to ten hours older than the login.

### Stop
- Give service accounts long random passwords, or use managed accounts that change their own.
- Give each service only the rights it needs, so a forged ticket opens one small door.

### Find
Logins on the server | Security log, event 4624 | Windows | log | Collect it from the servers themselves.
Age of computer passwords | Get-ADComputer -Filter * -Properties PasswordLastSet | Windows | command | These change every 30 days by default. A much older one deserves a question.

## dcsync
attack: T1003.006
tools: Mimikatz, *Impacket secretsdump
events: evt-4662, evt-4624, evt-4782, evt-4928, evt-5827
links: attack-golden-ticket, attack-dcshadow, attack-ntdsdit-theft, artefact-ntds-dit
source: MITRE ATT&CK, DCSync | https://attack.mitre.org/techniques/T1003/006/
source: ADSecurity, DCSync and how to spot it | https://adsecurity.org/?p=1729
source: Microsoft, the replication right | https://learn.microsoft.com/en-us/windows/win32/adschema/r-ds-replication-get-changes-all
source: Microsoft, event 4662 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4662

Domain controllers keep each other up to date by copying accounts, passwords included. The attacker pretends to be one and asks for a copy.

No file is stolen and nothing is installed on the domain controller. One request can bring back every password hash in the company, krbtgt's too.

### Steps
who: me = Attacker | has a powerful account | laptop
who: dc = Domain controller | answers its peers | key

me > dc: I am a domain controller too
The attacker connects with an account that has the right to copy the directory, such as a Domain Admin.
log: dc | Security log, event 4624
Logon Type = 3
Account Name = adm.wong
Source Network Address = 10.0.4.23 ! A laptop.

me > dc: Please send me the passwords
It uses the same call that real domain controllers use all day long.
log: dc | Security log, event 4662
Account Name = adm.wong ! It should be a computer name ending in $, and only a domain controller's.
Object Server = DS
Access Mask = 0x100
Properties = {1131f6ad-9c07-11d1-f79f-00c04fc2dcd2} ! The right to copy secrets, "Get Changes All".
then: This needs Audit Directory Service Access. On the network, look for the same call going to a domain controller from anything that is not one.

dc > me: Every hash you asked for
The attacker can take one account or the lot.
quiet: The reply is not logged. How much was taken depends on the attacker, so assume all of it.

### Check
- Search 4662 for that long number, and drop the names of your real domain controllers. Whatever is left needs an answer.
- See who holds the right to copy the directory. It is easy to give away by accident.
- If it happened, treat every password in the domain as known, starting with krbtgt.

### Normal
Real domain controllers do it all day. So does the server that copies accounts to Entra ID, using its own account whose name starts with MSOL_.

### Stop
- Take the copying rights away from every account that is not a domain controller or that sync account.
- Only let domain controllers talk replication to each other, using the firewall.

### Find
Copy requests | Security log, event 4662 | Windows | log | Domain controllers only.
Who may copy the directory? | (Get-Acl "AD:DC=corp,DC=example").Access | Windows | command | Needs the ActiveDirectory module. Look for ObjectType 1131f6ad and 1131f6aa.

## dcshadow
attack: T1207
tools: Mimikatz
events: evt-4662, evt-4741, evt-5137, evt-4928
links: attack-dcsync, attack-adminsdholder-and-sdprop-persistence, service-ldap
source: DCShadow, by its authors | https://www.dcshadow.com/
source: MITRE ATT&CK, Rogue Domain Controller | https://attack.mitre.org/techniques/T1207/
source: Microsoft, event 4742 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4742
source: Microsoft, event 5137 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5137

The attacker turns an ordinary computer into a fake domain controller for a minute, slips changes into the directory, and removes it again.

The changes arrive the way one domain controller updates another, so the usual "account changed" events are never written. The attacker already has full control, and uses this to hide what they do with it.

### Steps
who: me = Attacker's laptop | plays domain controller | laptop
who: dc = Real domain controller | takes the changes | key

me > dc: Give this laptop a second name
Domain controllers have a special service name. The laptop's account is given one.
log: dc | Security log, event 4742
Account Name = adm.wong
Service Principal Names = GC/LAPTOP-07.corp.example/corp.example ! GC/ belongs to domain controllers, not laptops.

me > dc: List it as a domain controller
Two entries are added to the part of the directory that lists them.
log: dc | Security log, event 5137
Account Name = adm.wong
DN = CN=LAPTOP-07,CN=Servers,CN=London,CN=Sites,CN=Configuration,DC=corp,DC=example ! A laptop in the list of servers.
Class = server

me > dc: Push the change across
For example, a backdoor group added to an ordinary user.
quiet: It arrives as replication. No event 4738 or 5136 describes it, which is the point of the attack.

me > dc: Take the entries out again
A minute later the laptop is a laptop.
log: dc | Security log, event 5141
DN = CN=LAPTOP-07,CN=Servers,CN=London,CN=Sites,CN=Configuration,DC=corp,DC=example ! Created and deleted within minutes.
Class = server

### Check
- Search 5137 and 5141 for the class "server". New domain controllers are rare, and removing one within the hour is stranger still.
- Compare the directory with last night's backup to see what was slipped in.
- Treat it as a full takeover of the domain. This cannot be done without the highest rights.

### Normal
Building a real domain controller makes the same first two events. It is planned, has a proper name, and stays.

### Stop
- Guard the few accounts that can add domain controllers. There is no setting that blocks this for someone who has them.
- Turn on Audit Directory Service Changes, and make sure the sites part of the directory is covered.

### Find
Entries added and removed | Security log, events 5137 and 5141 | Windows | log | They depend on the auditing set on the Configuration partition.
Your real domain controllers | Get-ADDomainController -Filter * | Windows | command | Keep a list, so that a new name stands out.

## adminsdholder-and-sdprop-persistence
attack: T1098
tools: PowerView
events: evt-4728, evt-5136, evt-4662, evt-4780
links: attack-dcshadow, attack-group-policy-abuse, service-ldap
source: Microsoft, protected accounts and AdminSDHolder | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/appendix-c--protected-accounts-and-groups-in-active-directory
source: Ultimate Windows Security, event 4780 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4780
source: Microsoft, event 5136 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5136
source: MITRE ATT&CK, Account Manipulation | https://attack.mitre.org/techniques/T1098/

Windows keeps one template that says who may change administrator accounts, and copies it over all of them every hour. The attacker edits the template.

If you find and undo the attacker's access to an admin group, Windows itself puts it back within the hour.

### Steps
who: me = Attacker | has admin for now | laptop
who: tpl = AdminSDHolder | the template | shield
who: adm = Domain Admins | gets the copy | tower

me > tpl: Add my quiet account to the list
The template now says that k.temp may change any administrator account.
log: tpl | Security log, event 5136 | on a domain controller
Account Name = adm.wong
DN = CN=AdminSDHolder,CN=System,DC=corp,DC=example ! Almost nobody has a reason to touch this.
LDAP Display Name = nTSecurityDescriptor ! The list of who may do what.

tpl > adm: Copied over, every 60 minutes
A built-in job called SDProp makes every protected account and group match the template.
log: adm | Security log, event 4780 | on a domain controller
then: It is written only when something had to be changed. One for many admin accounts at once means the template moved.

me > adm: Months later, let myself in
The quiet account has no special group, so it was never on anyone's list. It can still add itself.
log: adm | Security log, event 4728 | on a domain controller
Account Name = k.temp ! An ordinary user, adding a member to Domain Admins.
Group Name = Domain Admins

### Check
- Read the template's permission list, and ask about every name that is not a built-in admin group.
- Search 5136 for AdminSDHolder, as far back as your logs go.
- Clean the template first and the groups second. The other way round undoes itself.

### Normal
Installing Exchange or some identity tools can change it once. After that it should stay as it is for years.

### Stop
- Save a copy of the template's permissions and compare it every day.
- Keep Domain Admins nearly empty, and give people those rights only while they need them.

### Find
The template's permissions | (Get-Acl "AD:CN=AdminSDHolder,CN=System,DC=corp,DC=example").Access | Windows | command | Compare it with the same command on a clean lab domain.
Accounts it covers | Get-ADObject -LDAPFilter "(adminCount=1)" | Windows | command | Some of these left the admin groups long ago and still carry the mark.

## domain-trust-abuse
attack: T1482, T1134.005
tools: *BloodHound, Mimikatz, Nltest
events: evt-4769, evt-4688, evt-4624, evt-4765, evt-4706, evt-4675
links: attack-golden-ticket, service-global-catalog, service-ldap, service-kerberos
source: MITRE ATT&CK, SID-History Injection | https://attack.mitre.org/techniques/T1134/005/
source: MITRE ATT&CK, Domain Trust Discovery | https://attack.mitre.org/techniques/T1482/
source: Microsoft, SID filtering | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc755321(v=ws.10)
source: Microsoft, event 4765 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4765

Two domains can agree to accept each other's users. An attacker who controls the smaller one uses that agreement to walk into the bigger one.

A branch office or a company bought last year is often run less carefully. Inside one forest, control of any domain can become control of all of them.

### Steps
who: me = Attacker | runs the branch domain | laptop
who: kid = Branch domain | child.corp.example | key
who: hq = Head office domain | corp.example | building

me > kid: Who do you trust?
Windows has a tool for this built in.
log: kid | Security log, event 4688
New Process Name = C:\Windows\System32\nltest.exe
Process Command Line = nltest /domain_trusts /all_trusts ! Admins run it rarely. Attackers run it early.
Account Name = b.novak

me > me: Print a ticket with an extra badge
With the branch's signing key, the ticket says "also a member of head office's Enterprise Admins".
quiet: It is made offline. The extra badge travels in a field called SID history, meant for people who move between domains.

me > hq: Hello from the branch
Head office accepts the branch's signature, and reads the badge as true.
log: hq | Security log, event 4769
Account Name = administrator@CHILD.CORP.EXAMPLE ! An account from the other side of the trust.
Service Name = HQ-DC01$ ! A domain controller. Branch users have no business there.
Client Address = ::ffff:10.20.0.15

### Check
- Draw the trusts, and ask whether each is still needed. Old ones outlive the project they were made for.
- Look for accounts from another domain signing in to your domain controllers.
- Search for event 4765, which is written when SID history is added to an account properly.

### Normal
Company mergers use SID history honestly, for a few months, on many ordinary users. It is not used for administrators.

### Stop
- Keep SID filtering on for trusts with other forests. It throws the extra badge away.
- Treat every domain in a forest as equally important. Only a separate forest is a real wall.
- Remove trusts nobody uses.

### Find
Trusts in place | Get-ADTrust -Filter * | Windows | command | Look at Direction, IntraForest and SIDFilteringQuarantined.
Accounts carrying SID history | Get-ADUser -Filter 'SIDHistory -like "*"' -Properties SIDHistory | Windows | command | Expect none once a move is finished.

## kerberos-delegation-abuse
attack: T1558
tools: Rubeus, Impacket getST
events: evt-4769, evt-4624, evt-5136, evt-4738, evt-4741
links: attack-ntlm-relay, attack-shadow-credentials, service-kerberos, service-ldap
source: The Hacker Recipes, resource-based delegation | https://www.thehacker.recipes/ad/movement/kerberos/delegations/rbcd
source: The Hacker Recipes, unconstrained delegation | https://www.thehacker.recipes/ad/movement/kerberos/delegations/unconstrained
source: Microsoft, constrained delegation | https://learn.microsoft.com/en-us/windows-server/security/kerberos/kerberos-constrained-delegation-overview
source: Microsoft, event 4769 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769
source: Microsoft, event 5136 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5136

Delegation lets one server act for a user when it talks to another, as a website does with its database. The attacker adds themselves to the list of who may act for others.

If they can edit one computer's entry in the directory, they can sign in to that computer as an administrator. No password of its owner is needed.

### Steps
who: me = Attacker | may edit WEB01's entry | laptop
who: dc = Domain controller | keeps the entries | key
who: web = WEB01 | the target | server

me > dc: Add a new computer called DESK99
By default any user may add up to ten computers to a domain. This one is not real, but its password is known.
log: dc | Security log, event 4741
Account Name = j.smith ! An ordinary user, not the team that builds computers.
SAM Account Name = DESK99$

me > dc: Let DESK99 act for users on WEB01
One setting on WEB01's entry says who may speak for others.
log: dc | Security log, event 5136
Account Name = j.smith
DN = CN=WEB01,OU=Servers,DC=corp,DC=example
LDAP Display Name = msDS-AllowedToActOnBehalfOfOtherIdentity ! Hardly ever set by hand.

me > dc: A ticket to WEB01, for the administrator
DESK99 asks on the administrator's behalf, and the domain controller finds that it is allowed.
log: dc | Security log, event 4769
Service Name = WEB01$
Client Address = ::ffff:10.0.4.23
Transited Services = DESK99$@CORP.EXAMPLE ! Filled in only when one account acts for another.

me > web: Sign in as administrator
The real administrator knows nothing about it.
log: web | Security log, event 4624
Logon Type = 3
Account Name = administrator
Source Network Address = 10.0.4.23

### Check
- Search 4769 for anything in Transited Services, and compare it with the servers that are meant to do this.
- Look for computers added by people who do not build computers.
- List every entry with delegation set, and ask its owner why.

### Normal
Web front ends, SharePoint and some SQL servers use delegation every day. Always the same servers, always to the same places.

### Stop
- Set the number of computers a user may add to zero.
- Mark administrators "sensitive and cannot be delegated", and put them in Protected Users.
- Remove unconstrained delegation. It lets a server keep a copy of every visitor's ticket.

### Find
Entries that let others act | Get-ADComputer -Filter * -Properties PrincipalsAllowedToDelegateToAccount | Windows | command | Most should be empty.
Servers trusted with everyone's tickets | Get-ADComputer -Filter 'TrustedForDelegation -eq $true' | Windows | command | Domain controllers are expected. Anything else is a risk.

## ad-cs-certificate-abuse
attack: T1649
tools: *Certipy, Certify
events: evt-4768, evt-4886, evt-4898, evt-4876, evt-5058
links: service-active-directory-certificate-services, artefact-ad-cs-ca-private-keys-and-certificates, attack-ntlm-relay, attack-shadow-credentials
source: Certipy, the escalation paths | https://github.com/ly4k/Certipy/wiki/06-%E2%80%90-Privilege-Escalation
source: Microsoft, certificate findings to fix | https://learn.microsoft.com/en-us/defender-for-identity/security-posture-assessments/certificates
source: MITRE ATT&CK, Steal or Forge Authentication Certificates | https://attack.mitre.org/techniques/T1649/
source: Ultimate Windows Security, event 4887 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4887

The company's certificate server can issue certificates that work like a password. If one of its forms lets you fill in the name yourself, you can ask for one in the administrator's name.

One badly set form turns any user into a Domain Admin in a few minutes. The certificate can last a year or more, and a password change does not cancel it.

### Steps
who: me = Attacker | signed in as j.smith | laptop
who: ca = Certificate server | issues certificates | tower
who: dc = Domain controller | accepts certificates | key

me > dc: Which certificate forms are there?
Forms are called templates. Tools list them and mark the weak ones.
quiet: It is an ordinary directory search, and those are not logged by default.

me > ca: One certificate, name: administrator
This form lets the person asking supply the name. Nobody checks it.
log: ca | Security log, event 4887
Requester = CORP\j.smith ! Asked by j.smith, for somebody else.
Attributes = CertificateTemplate:OldWebLogin
then: The name inside the certificate may not be in this event. Open the request on the server and compare it with the requester.

me > dc: Sign in with the certificate
The domain controller trusts anything the certificate server has signed.
log: dc | Security log, event 4768
Account Name = administrator
Client Address = ::ffff:10.0.4.23 ! j.smith's laptop.
Certificate Issuer Name = CORP-CA ! Filled in only when a certificate was used.
Certificate Thumbprint = 5F3A91C0 ... 77DE

### Check
- For every certificate issued, compare the requester with the name on it. They should match.
- Search 4768 for administrators signing in by certificate when they have never had one.
- Revoke the certificate. Resetting the password is not enough.

### Normal
Smart cards and Wi-Fi certificates make thousands of these. People ask in their own name, or a computer asks in its own.

### Stop
- Fix the forms: no name supplied by the requester, and only the groups that need a form may use it.
- Turn off web enrolment, or require Extended Protection on it.
- Run a checking tool such as Certipy yourself, before somebody else does.

### Find
Certificates issued | Security log, event 4887 | Windows | log | On the certificate server. Turn on its auditing first.
Weak forms | certipy find -vulnerable -u j.smith@corp.example | Any | command | Only against a domain you are allowed to test.
Requests with their names | certsrv.msc, Issued Certificates | Windows | store | Shows the requester beside the name on the certificate.

## shadow-credentials
attack: T1098
tools: Certipy, Whisker, pyWhisker
events: evt-4768, evt-5136
links: service-active-directory-certificate-services, service-kerberos, service-ldap, attack-ad-cs-certificate-abuse
source: SpecterOps, Shadow Credentials | https://posts.specterops.io/shadow-credentials-abusing-key-trust-account-mapping-for-takeover-8ee1a53566ab
source: Sigma, a key added to an account | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_susp_possible_shadow_credentials_added.yml
source: Microsoft, event 5136 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5136

Windows Hello lets an account sign in with a key instead of a password. The attacker adds their own key to someone else's account.

The password is not changed, so the owner notices nothing. The extra key works beside it until somebody removes it.

### Steps
who: me = Attacker | may edit the account | laptop
who: dc = Domain controller | keeps the accounts | key
who: srv = Server | what they wanted | server

me > dc: Add my key to srv-backup
The attacker found that their account is allowed to write to this one.
log: dc | Security log, event 5136
Account Name = j.smith ! A person, writing a key to an account that is not theirs.
DN = CN=srv-backup,OU=Service,DC=corp,DC=example
LDAP Display Name = msDS-KeyCredentialLink ! Where the keys are kept.
then: User accounts are not covered by default auditing. You have to add it for this attribute.

me > dc: Sign in with that key
The key fits, so a sign-in ticket is handed over.
log: dc | Security log, event 4768
Account Name = srv-backup
Client Address = ::ffff:10.0.4.23
Certificate Thumbprint = 0D215B7E ... 9A40 ! This account has never used a certificate or key before.

dc > me: The old password hash, too
A side effect of this kind of sign-in lets the attacker work out the account's hash.
quiet: It takes one more ticket request, which looks like any other.

me > srv: Use the account as normal
From here it is an ordinary login by srv-backup.
quiet: The server logs a normal event 4624. Only the address may look wrong.

### Check
- List accounts that have a key and do not use Windows Hello. Service accounts should have none.
- Look at who wrote the key. A person's own device or the Entra sync account is fine.
- Remove the key, then ask how the attacker was able to write to that account.

### Normal
Windows Hello for Business writes a key when somebody sets up a new laptop. The sync account writes it, for the same person.

### Stop
- Tidy up who may edit which accounts. BloodHound draws the paths that nobody meant to leave.
- If you do not use Windows Hello, any key at all is an alarm. Set one up.

### Find
Accounts with a key | Get-ADObject -LDAPFilter "(msDS-KeyCredentialLink=*)" | Windows | command | Compare it with the people who really use Windows Hello.
Keys being added | Security log, event 5136 | Windows | log | Needs Audit Directory Service Changes, and auditing on user objects.

## ntlm-relay
attack: T1557.001
tools: Impacket ntlmrelayx, Coercer
events: evt-4768, evt-4624, evt-4776, evt-ldap-2889, evt-ntlm-8004
links: attack-llmnr-nbt-ns-poisoning, attack-ad-cs-certificate-abuse, service-smb, service-ldap
source: MITRE ATT&CK, Poisoning and SMB Relay | https://attack.mitre.org/techniques/T1557/001/
source: Microsoft, relay to certificate services | https://support.microsoft.com/en-us/topic/kb5005413-mitigating-ntlm-relay-attacks-on-active-directory-certificate-services-ad-cs-3612b773-4043-4aa9-b23d-b87910cd3429
source: Microsoft, where SMB signing is required | https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing
source: Sigma, PetitPotam ticket request | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_petitpotam_susp_tgt_request.yml

The attacker persuades a computer to sign in to them, and passes the conversation on, live, to a different server. That server thinks it is talking to the first computer.

Nothing is cracked and no password is learned. Passing on a domain controller's own login to the certificate server can hand over the whole domain.

### Steps
who: dc = Domain controller | tricked into calling | key
who: me = Attacker | passes messages on | laptop
who: ca = Certificate server | has a web page | tower

me > dc: Please connect to my computer
An old Windows feature makes the domain controller call back to any address it is given.
quiet: The request goes over a named pipe and is not written down by default.

dc > me: Hello, I am DC01
It signs in with NTLM, which does not check who is really at the other end.
quiet: The domain controller keeps no record of signing in to somebody else, unless you audit outgoing NTLM.

me > ca: Hello, I am DC01
Each message is passed on as it arrives. The web page believes it and issues a certificate.
log: ca | Security log, event 4887
Requester = CORP\DC01$ ! A domain controller, asking for a certificate you did not plan.

me > dc: Sign in as DC01
With that certificate the attacker is a domain controller, and can copy every password.
log: dc | Security log, event 4768
Account Name = DC01$
Client Address = ::ffff:10.0.4.23 ! Not DC01's own address.
Certificate Thumbprint = 91BB02FE ... 1C05

### Check
- Look for a computer account signing in from an address that is not its own. This is the best single sign.
- See which computers still accept unsigned SMB and LDAP, because those are where it can be passed on to.
- If a domain controller was passed on, treat it as a stolen domain.

### Normal
Load balancers and proxies can make a login seem to come from the wrong address. They are few, and always the same.

### Stop
- Require SMB signing. Windows 11 24H2 does so already for Pro, Enterprise and Education, and older versions need the setting.
- Turn on Extended Protection for the certificate web pages, or remove them.
- Turn off LLMNR and NetBIOS name lookups, and use NTLM as little as you can.

### Find
Is signing required here? | Get-SmbServerConfiguration | Windows | command | Look at RequireSecuritySignature.
Outgoing NTLM | Microsoft-Windows-NTLM/Operational | Windows | log | Turn on NTLM auditing in Group Policy first.
