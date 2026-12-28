# Where Windows keeps its secrets, and who controls it

reviewed: 2026-12-23

## lsass-credential-dumping
was: tech-t1003, cred-lsass
attack: T1003.001
tools: *Mimikatz, ProcDump, Lsassy
events: sysmon-10, evt-4688, def-1116, def-1121, evt-4703, evt-3077
links: artefact-lsass-memory, artefact-cached-domain-credentials, artefact-windows-credential-manager-and-vault, attack-pass-the-hash, attack-pass-the-ticket
source: MITRE ATT&CK, LSASS Memory | https://attack.mitre.org/techniques/T1003/001/
source: Microsoft, extra protection for LSA | https://learn.microsoft.com/en-us/windows-server/security/credentials-protection-and-management/configuring-additional-lsa-protection
source: Microsoft, Credential Guard | https://learn.microsoft.com/en-us/windows/security/identity-protection/credential-guard/
source: Sigma, suspicious access to LSASS | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_access/proc_access_win_lsass_susp_access_flag.yml
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon

A Windows program called LSASS keeps the secrets of everyone who is signed in, so that they need not type their password again. The attacker reads its memory.

It turns control of one computer into the accounts of everybody who is signed in to it. If an administrator connected to that laptop this morning and only closed the window, their hash may still be there.

### Steps
who: me = Attacker | administrator here | laptop
who: ls = LSASS | holds the secrets | lock
who: next = Next server | trusts those accounts | server

me > ls: Open its memory
A program asks Windows for permission to read inside LSASS.
log: ls | Sysmon log, event 10 | on the laptop
SourceImage = C:\Users\Public\up.exe ! Not a Windows or security program.
TargetImage = C:\Windows\System32\lsass.exe
GrantedAccess = 0x1010 ! Includes the right to read memory.

ls > me: Save a copy to a file
Some attackers use Windows's own tools, so that no strange program is needed.
log: me | Security log, event 4688 | on the computer under attack
New Process Name = C:\Windows\System32\rundll32.exe
Process Command Line = rundll32.exe C:\Windows\System32\comsvcs.dll, MiniDump 712 C:\Temp\a.dmp full ! 712 is the number of the LSASS process.

me > me: Pull the secrets out elsewhere
The copy can be read on the attacker's own computer, where no antivirus is watching.
quiet: It is just a file being read. Look for the copy leaving the laptop.

me > next: Sign in as somebody else
Hashes and tickets work as they are.
quiet: Each use has its own signs. See pass the hash and pass the ticket.

### Check
- For each program that opened LSASS, ask who made it, where it lives and whether you installed it.
- List everybody who signed in to that computer since it was last restarted. Those accounts are the ones at risk.
- Search for .dmp files, and for comsvcs.dll on a command line.

### Normal
Antivirus, monitoring tools and Windows Error Reporting open LSASS too. They are signed, live in Program Files or System32, and do it on every computer.

### Stop
- Turn on LSA protection and Credential Guard. Newer Windows 11 computers in a company often have both already, so check.
- Turn on the attack surface reduction rule that blocks stealing credentials from LSASS.
- Use separate accounts for looking after laptops and looking after servers.

### Find
Who opened LSASS | Sysmon log, event 10 | Windows | log | Filter on a TargetImage ending in lsass.exe.
Is LSA protection on? | HKLM\SYSTEM\CurrentControlSet\Control\Lsa\RunAsPPL | Windows | registry | 1 or 2 means on.

## sam-and-lsa-secrets-dumping
attack: T1003.002, T1003.004
tools: Impacket secretsdump, Mimikatz, NetExec
events: evt-4688, sysmon-1, sysmon-9, evt-4663
links: artefact-sam-hive, artefact-security-hive-and-lsa-secrets, artefact-system-hive-and-boot-key-material, attack-pass-the-hash
source: MITRE ATT&CK, Security Account Manager | https://attack.mitre.org/techniques/T1003/002/
source: MITRE ATT&CK, LSA Secrets | https://attack.mitre.org/techniques/T1003/004/
source: Microsoft, event 4688 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4688
source: Microsoft, Windows LAPS | https://learn.microsoft.com/en-us/windows-server/identity/laps/laps-overview

Windows keeps the computer's own accounts, and the passwords of its services, in three parts of the registry. The attacker saves copies and opens them somewhere else.

It gives them the local administrator's hash and sometimes a service account's password in plain text. If other computers share that password, they fall as well.

### Steps
who: me = Attacker | administrator here | laptop
who: reg = Registry | SAM, SECURITY, SYSTEM | db
who: out = Attacker's computer | opens the copies | server

me > reg: Save three copies
Windows locks these files while it runs, but it will export them for an administrator.
log: me | Security log, event 4688 | on the computer under attack
New Process Name = C:\Windows\System32\reg.exe
Process Command Line = reg save HKLM\SAM C:\Temp\s.hiv ! The same again for HKLM\SECURITY and HKLM\SYSTEM.
Account Name = adm.wong
then: The command line only appears if you have turned it on.

me > out: Carry them off
Three small files, often zipped together.
quiet: A copy over a file share makes event 5145 if detailed file share auditing is on. Otherwise there is nothing.

out > out: Open them
SYSTEM holds the key, SAM holds local accounts, and SECURITY holds service passwords.
quiet: This happens on another computer, offline.

### Check
- Search for "reg save" and "reg export" with SAM, SECURITY or SYSTEM.
- Look in Temp folders and ProgramData for new files with random names, made just after the command ran.
- Work out which services on that computer sign in with a domain account. Change those passwords first.

### Normal
Backup software copies the registry each night, and does it with its own program under its own account. A person typing "reg save" is rare.

### Stop
- Give every computer a different local administrator password, using Windows LAPS.
- Run services as managed accounts, not as people or domain admins.
- Limit who is an administrator. Without that, these parts of the registry cannot be read.

### Find
Commands that were run | Security log, event 4688 | Windows | log | Turn on "Include command line in process creation events".
The files themselves | C:\Windows\System32\config | Windows | path | SAM, SECURITY and SYSTEM. Shadow copies hold older ones.

## ntdsdit-theft
attack: T1003.003
tools: ntdsutil, vssadmin, Impacket secretsdump
events: evt-4688, sysmon-1, sysmon-9, evt-esent-325
links: artefact-ntds-dit, artefact-system-hive-and-boot-key-material, attack-dcsync, attack-golden-ticket
source: MITRE ATT&CK, NTDS | https://attack.mitre.org/techniques/T1003/003/
source: Microsoft, how Volt Typhoon did it | https://www.microsoft.com/en-us/security/blog/2023/05/24/volt-typhoon-targets-us-critical-infrastructure-with-living-off-the-land-techniques/
source: Sigma, ntdsutil and the database log | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/application/esent/win_esent_ntdsutil_abuse.yml

One file on each domain controller, NTDS.dit, holds every account in the company with its password hash. The attacker makes a copy and takes it away.

Once the file is gone, so is every password. They can be cracked at leisure, and krbtgt's hash is in there too.

### Steps
who: me = Attacker | on the domain controller | user
who: dc = Domain controller | holds NTDS.dit | key
who: out = Attacker's computer | cracks at leisure | server

me > dc: Make "installation media"
Windows can export the database so that a new domain controller is quicker to build. It is a normal tool, used for the wrong reason.
log: dc | Security log, event 4688
New Process Name = C:\Windows\System32\ntdsutil.exe
Process Command Line = ntdsutil "ac i ntds" "ifm" "create full C:\Windows\Temp\pro" q q ! A full copy of the directory, in a Temp folder.
Account Name = adm.wong

dc > dc: The database is copied
Windows takes a snapshot, copies the file and tidies up.
log: dc | Application log, ESENT event 325
then: Event 325 says a new database was made, and gives its path. An ntds.dit anywhere other than C:\Windows\NTDS is the sign.

dc > out: Carry it away
The file is often large, so it is zipped first and sent slowly.
quiet: Domain controllers send little to anywhere unusual. A firewall log or network monitoring is where this shows.

### Check
- Search for ntdsutil, vssadmin and diskshadow on domain controllers. Each run should match a job you know about.
- Search every server for a file called ntds.dit outside its own folder.
- If a copy was made, plan to reset every password, and krbtgt's twice.

### Normal
Backup software takes snapshots of domain controllers every night. It uses its own program, at the same time, and the copy goes to the backup store.

### Stop
- Let only a few named people sign in to domain controllers, from computers kept for that job.
- Guard backups and virtual machine images as closely as the live server. A copy of the disk is a copy of the file.

### Find
Database messages | Application log, source ESENT | Windows | log | Events 325, 326 and 327 name the file that was made, opened and closed.
The database | C:\Windows\NTDS\ntds.dit | Windows | path | Useless without the SYSTEM hive, so look for both being taken.

## group-policy-abuse
attack: T1484.001
tools: BloodHound, SharpGPOAbuse
events: evt-4698, evt-5136, evt-5137, evt-4713
links: artefact-group-policy-preferences-cpassword, service-ldap, service-smb, attack-scheduled-task-persistence
source: MITRE ATT&CK, Group Policy Modification | https://attack.mitre.org/techniques/T1484/001/
source: Sigma, a script added to a policy | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_susp_group_policy_startup_script_added_to_gpo.yml
source: Microsoft, how often policy refreshes | https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-admx-grouppolicy
source: Microsoft, passwords in old policies | https://support.microsoft.com/en-us/topic/ms14-025-vulnerability-in-group-policy-preferences-could-allow-elevation-of-privilege-may-13-2014-60734e15-af79-26ca-ea53-8cd617073c30

Group Policy sends settings to every computer in the company. Anyone who can edit a policy can send a program instead, and every computer will run it.

It is a delivery service that already reaches everywhere and runs with full rights. Ransomware groups use it to start on thousands of computers at once.

### Steps
who: me = Attacker | may edit one policy | laptop
who: dc = Domain controller | keeps the policies | key
who: pcs = Every computer | does as it is told | building

me > dc: Edit "Desktop wallpaper"
An old policy that nobody thinks about, with too many people allowed to change it.
log: dc | Security log, event 5136
Account Name = j.smith ! Not one of the people who look after policies.
Class = groupPolicyContainer
LDAP Display Name = gPCMachineExtensionNames ! The policy has learned to do something new.

me > dc: Add a scheduled task
The task is a small file in the shared policy folder.
log: dc | Security log, event 5145
Share Name = \\*\SYSVOL
Relative Target Name = corp.example\Policies\{6A1F...}\Machine\Preferences\ScheduledTasks\ScheduledTasks.xml ! A task, in a wallpaper policy.
Account Name = j.smith

dc > pcs: Within two hours, everywhere
Each computer checks for new policy every 90 minutes, plus up to half an hour.
log: pcs | Security log, event 4698 | on each computer
Task Name = \Update Helper ! The same new task on every computer.
Account Name = LAPTOP-07$

### Check
- Read the policy's settings now, and compare them with the last backup.
- See which computers the policy is linked to. That is the list of what may be affected.
- Remove the task from the computers as well. Undoing the policy may leave it behind.

### Normal
Policies change most weeks in a large company. Real changes are made by a few people, in working hours, with a ticket.

### Stop
- Check who may edit each policy, above all the ones linked to domain controllers.
- Back up policies every night, and raise an alert when one changes.
- Delete old policies that hold passwords. Microsoft published the key years ago, so anyone can read them.

### Find
Policy files | \\corp.example\SYSVOL\corp.example\Policies | Windows | path | Sort by date changed.
Who may edit a policy | Get-GPPermission -Name "Desktop wallpaper" -All | Windows | command | GpoEditDeleteModifySecurity is full control.

## skeleton-key
attack: T1556.001
tools: Mimikatz
events: sysmon-10, evt-4768, evt-7045, evt-4794
links: artefact-lsass-memory, attack-lsass-credential-dumping, service-kerberos
source: MITRE ATT&CK, Domain Controller Authentication | https://attack.mitre.org/techniques/T1556/001/
source: The Hacker Recipes, Skeleton Key | https://www.thehacker.recipes/ad/persistence/skeleton-key
source: Microsoft, Defender for Identity alerts | https://learn.microsoft.com/en-us/defender-for-identity/alerts-mdi-classic
source: Microsoft, extra protection for LSA | https://learn.microsoft.com/en-us/windows-server/security/credentials-protection-and-management/configuring-additional-lsa-protection

The attacker changes the sign-in code in a domain controller's memory so that it accepts one extra password for every account. Real passwords go on working.

Nobody is locked out and no account is changed. The attacker can be anyone in the company by typing the same word.

### Steps
who: me = Attacker | already Domain Admin | laptop
who: dc = Domain controller | checks passwords | key
who: fs = File server | asks the domain | server

me > dc: Change LSASS while it runs
A tool rewrites part of the program that checks passwords. Nothing on the disk is altered.
log: dc | Sysmon log, event 10
SourceImage = C:\Windows\Temp\m64.exe ! Nothing in Temp should open LSASS on a domain controller.
TargetImage = C:\Windows\System32\lsass.exe
GrantedAccess = 0x1438 ! Includes the right to write, not only to read.
then: If LSA protection is on, a driver has to be loaded first. That makes event 7045.

me > dc: I am the finance director
The name is real, and the password is the attacker's own master word.
log: dc | Security log, event 4768
Account Name = f.director
Ticket Encryption Type = 0x17 ! It only works with RC4, so a domain on AES suddenly shows RC4 again.
Client Address = ::ffff:10.0.4.23

me > fs: Open the finance folder
Every record says it was the director.
quiet: The server's records are the same as for a real visit. Only the time and the address can tell you.

### Check
- Look for a jump in RC4 sign-in tickets from one domain controller.
- Compare what opened LSASS on each domain controller. They should all look alike.
- Restart the affected server once you have a copy of its memory. The change does not survive a restart.

### Normal
Security software on a domain controller opens LSASS, but its program is signed and it is on all of them.

### Stop
- Turn on LSA protection on every domain controller, locked in the firmware.
- Turn off RC4. The known version of this attack depends on it.

### Find
What touched LSASS | Sysmon log, event 10 | Windows | log | On domain controllers, the list should be very short.
Drivers added | System log, event 7045 | Windows | log | Look for Service Type "kernel mode driver" with an odd name.

## golden-saml
attack: T1606.002
tools: ADFSDump, ADFSpoof, AADInternals
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, evt-adfs-1200
links: service-active-directory-federation-services, service-saml-federation, artefact-saml-oidc-signing-keys-and-federation-certificates, attack-golden-ticket
source: MITRE ATT&CK, SAML Tokens | https://attack.mitre.org/techniques/T1606/002/
source: Microsoft, how it was used in 2020 | https://www.microsoft.com/en-us/security/blog/2020/12/28/using-microsoft-365-defender-to-coordinate-protection-against-solorigate/
source: Microsoft, AD FS event numbers | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/troubleshooting/ad-fs-tshoot-logging
source: Microsoft, sign-in properties | https://learn.microsoft.com/en-us/graph/api/resources/signin?view=graph-rest-beta

Many companies run a server that signs a note saying "this is Jo, let them in", and cloud services believe it. With that server's signing key, the attacker writes the notes themselves.

They can be anyone, in every cloud service that trusts the key, with the second factor already marked as done. It was used in the SolarWinds attacks of 2020.

### Steps
who: fs = Sign-in server | AD FS, holds the key | key
who: me = Attacker | makes the notes | laptop
who: app = Cloud services | trust the key | cloud

me > fs: Take the signing key
The attacker is already an administrator on this server, and reads the key out of its database.
quiet: AD FS has no event for its key being copied. The server's own logs may show the sign-in and the tool that was run.

me > me: Write a note
"This is the global administrator, second factor passed." Signed with the real key.
quiet: It is made offline, so there is nothing to see.

me > app: Present the note
The signature is right, so the cloud lets them in.
log: app | Sign-in log | in Entra ID
UserPrincipalName = global.admin@corp.example
TokenIssuerType = ADFederationServices ! It claims to come from your own server.
IPAddress = 198.51.100.17
then: Your own server has no matching event 1200, "a token was issued". A sign-in it never made is the proof.

### Check
- For every cloud sign-in that came through AD FS, find event 1200 at the same second. Any without one is suspect.
- Look at who signed in to the AD FS server itself, and what they ran.
- Replace the signing certificate twice in a row. Once is not enough, because the old one stays trusted.

### Normal
Clocks that disagree and missing AD FS logs both look like forged sign-ins. Check the clock and the log source first.

### Stop
- Move sign-in to Entra ID directly and retire AD FS. Without the server, there is no key to steal.
- Until then, protect it like a domain controller, and keep its key in a hardware security module.

### Find
Notes your server signed | Security log, source AD FS Auditing | Windows | log | Event 1200 is a token issued. Event 1202 is a person checked.
Signing certificates | Get-AdfsCertificate -CertificateType Token-Signing | Windows | command | Check the dates, and whether anybody else could read it.
