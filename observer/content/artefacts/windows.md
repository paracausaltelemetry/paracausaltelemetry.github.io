# Windows

reviewed: 2026-12-24

## sam-hive
also: Security Account Manager, SAM file, local account hashes, NTLM hash, secretsdump
attack: T1003.002, T1550.002
events: evt-4688, sysmon-1
links: attack-sam-and-lsa-secrets-dumping, attack-pass-the-hash, artefact-system-hive-and-boot-key-material, artefact-security-hive-and-lsa-secrets
source: MITRE ATT&CK, Security Account Manager | https://attack.mitre.org/techniques/T1003/002/
source: Microsoft, how passwords are stored | https://learn.microsoft.com/en-us/windows-server/security/kerberos/passwords-technical-overview
source: Impacket, what a dump tool reads | https://github.com/fortra/impacket/blob/master/impacket/examples/secretsdump.py
source: Microsoft, Windows LAPS | https://learn.microsoft.com/en-us/windows-server/identity/laps/laps-overview

Every Windows computer has a few accounts of its own, apart from the company's. Their scrambled passwords live in this file.

Windows lets you sign in to other machines with the scramble itself, so a thief does not even have to guess the password. If every laptop was set up with the same local administrator password, one file opens them all.

### Inside
title: What a thief's tool prints from the file, for one account. The long part is cut short here.
{1:Administrator}:{2:500}:{3:aad3b435b514...}:{4:9f1c07d3be42...}:::

1. The account
Only accounts that belong to this one computer. People who sign in with a company account are not here.

2. Its number
500 is always the built-in administrator, whatever it has been renamed to. 501 is the guest, and accounts that you make start at 1000.

3. The very old scramble
Windows stopped keeping this kind long ago. A value that begins with aad3b435 means that there is nothing here.

4. The scramble that counts
Called the NT hash. It has no random letters mixed in, so two accounts with the same password have the same value, on every computer in the world.

### Opened
log: Security log, event 4688 | on the computer
New Process Name = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\reg.exe
Process Command Line = svchost.exe -k netsvcs ~ reg save HKLM\SAM C:\Users\Public\a.tmp ! A copy of the file is being made. Nobody needs that in ordinary work.
Account Name = LAPTOP-07$ ~ j.smith
then: Windows keeps the file locked while it runs, so thieves ask the registry for a copy, or take one from a shadow copy.

### Check
- Search for "reg save" and for copies of files called SAM, SYSTEM and SECURITY. Thieves need two of the three.
- Find out where the local administrator signed in next. Look for sign-ins from this machine's address.
- See how many other computers share that password, and change it on all of them.

### Normal
Only Windows itself opens the file, and it does so all the time. Backup programs copy it as part of the whole disk.

### Stop
- Turn on Windows LAPS. Every computer then has a different administrator password, and it changes by itself.
- Do not let local accounts sign in over the network.
- Encrypt disks with BitLocker, so that the file cannot be read by starting from a USB stick.

### Find
The file | %SystemRoot%\System32\config\SAM | Windows | path | Locked while Windows is running.
The same thing in the registry | HKLM\SAM | Windows | registry | Looks empty, even to an administrator. Only SYSTEM can see inside.
Local accounts | Get-LocalUser \| Select-Object Name, Enabled, PasswordLastSet | Windows | command | Look for ones that nobody remembers making.

## system-hive-and-boot-key-material
also: SYSTEM hive, boot key, SysKey, bootkey
attack: T1003.002, T1003.003, T1003.004
events: evt-4688, sysmon-1
links: artefact-sam-hive, artefact-security-hive-and-lsa-secrets, artefact-ntds-dit, attack-sam-and-lsa-secrets-dumping
source: Impacket, how the boot key is put together | https://github.com/fortra/impacket/blob/master/impacket/examples/secretsdump.py
source: Microsoft, the files behind the registry | https://learn.microsoft.com/en-us/windows/win32/sysinfo/registry-hives
source: Sigma, copying these files from a backup | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_creation/proc_creation_win_wbadmin_dump_sensitive_files.yml

This part of the registry holds the computer's settings: its name, its drivers and its services. Hidden among them is the boot key, which unlocks the password files.

The SAM, the SECURITY file and the database of a domain controller are all encrypted, and this is where the key to all three begins. A thief who takes one of them nearly always takes this as well.

### Inside
title: The key is split over four places. The values here are made up.
HKLM\SYSTEM\CurrentControlSet\Control\Lsa
  {1:JD}      class: {2:8f3a11c4}
  Skew1   class: 02be77d9
  GBG     class: c14e905b
  Data    class: 6a0d3ef8
{3:boot key = the sixteen bytes above, in a shuffled order}

1. Four small registry keys
They look like nothing in particular. That was the idea.

2. The class name
A label that nearly every registry key leaves empty. The usual registry editor does not show it, and a quarter of the boot key is written in each.

3. Put together
The bytes are shuffled in a fixed order that has been public for many years. It hides the key, but does not protect it.

### Opened
log: Security log, event 4688 | on the computer
New Process Name = C:\Windows\System32\services.exe ~ C:\Windows\System32\cmd.exe
Process Command Line = C:\Windows\system32\services.exe ~ cmd /c reg save HKLM\SYSTEM C:\Windows\Temp\y.tmp ! By itself it might be an engineer. Next to a copy of the SAM, it is not.
Account Name = WS-0412$ ~ adm.wong

### Check
- Look for the partner. If SYSTEM was copied, find out which of the password files went with it.
- Look in C:\Windows\Temp, C:\Users\Public and C:\PerfLogs for files of 10 megabytes or more with odd names.
- On a domain controller, treat it as the loss of every password in the company until you know better.

### Normal
Windows reads it at every start. Support engineers export small pieces of it, hardly ever the whole.

### Stop
- Keep administrator rights away from everyday accounts, as nobody else can copy it.
- Use your security tool's rule against programs that save these files, if it has one.

### Find
The file | %SystemRoot%\System32\config\SYSTEM | Windows | path | Like the SAM, it cannot simply be copied while Windows runs.
Old copies | %SystemRoot%\System32\config\RegBack | Windows | path | Newer versions of Windows leave these files empty.
Shadow copies | vssadmin list shadows | Windows | command | Each one holds this file too, and is not locked.

## security-hive-and-lsa-secrets
also: LSA secrets, SECURITY hive, $MACHINE.ACC, DPAPI_SYSTEM, service account password
attack: T1003.004
events: evt-4688, evt-4624
links: attack-sam-and-lsa-secrets-dumping, artefact-cached-domain-credentials, artefact-sam-hive, artefact-dpapi-master-keys-and-credential-blobs
source: MITRE ATT&CK, LSA Secrets | https://attack.mitre.org/techniques/T1003/004/
source: Microsoft, where Windows keeps credentials | https://learn.microsoft.com/en-us/windows-server/security/windows-authentication/credentials-processes-in-windows-authentication
source: Impacket, the names of the secrets | https://github.com/fortra/impacket/blob/master/impacket/examples/secretsdump.py

Some services have to sign in when nobody is there. Windows keeps their passwords here, so that it can type them in for itself.

These are real passwords and not scrambles, because Windows has to be able to use them. If somebody once set a backup service to run as a domain administrator, the keys to the company are on that server.

### Inside
title: The names of the secrets on one server.
HKLM\SECURITY\Policy\Secrets
  {1:_SC_BackupAgent}
  {2:$MACHINE.ACC}
  {3:DPAPI_SYSTEM}
  {4:NL$KM}
  {5:DefaultPassword}

1. A service's password
After _SC_ comes the name of the service. The account it uses is written in the service's own settings.

2. The computer's own password
Computers have accounts in the domain too. With this, a thief can speak as the machine.

3. The key for the computer's own secrets
It opens whatever Windows itself has locked away with DPAPI, such as saved Wi-Fi passwords.

4. The key for cached sign-ins
The scrambles of the last few people who signed in are encrypted with this.

5. Automatic sign-in
If the computer signs somebody in by itself when it starts, this is that person's password.

### Opened
log: Security log, event 4688 | on the server
New Process Name = C:\Program Files\BackupAgent\agent.exe ~ C:\Windows\System32\reg.exe
Process Command Line = agent.exe --service ~ reg save HKLM\SECURITY C:\PerfLogs\z ! There is no everyday reason to save this part of the registry.
Account Name = svc_backup ~ helpdesk3
then: Watch the service account next. A sign-in by it from a new computer means that the password has been read.

### Check
- List the services that run as a named account, and see how powerful each account is.
- Look for sign-ins by those accounts from anywhere but their own servers.
- Find out whether automatic sign-in is switched on, as that account is lost too.

### Normal
Windows reads one secret each time that a service starts. No person ever needs to open them.

### Stop
- Use managed service accounts, whose long passwords are changed by the domain.
- Never run a service as a domain administrator.
- Turn off automatic sign-in on anything that matters.

### Find
The file | %SystemRoot%\System32\config\SECURITY | Windows | path | Useless without the SYSTEM file beside it.
In the registry | HKLM\SECURITY\Policy\Secrets | Windows | registry | Only the SYSTEM account may look.
Services with an account of their own | Get-CimInstance Win32_Service \| Select-Object Name, StartName | Windows | command | Skip LocalSystem and the names that begin with NT AUTHORITY.

## cached-domain-credentials
also: DCC2, MSCash2, mscache, cached logons, offline sign-in
attack: T1003.005
events: evt-4688, evt-4624
links: artefact-security-hive-and-lsa-secrets, attack-brute-force-and-password-guessing, attack-sam-and-lsa-secrets-dumping
source: MITRE ATT&CK, Cached Domain Credentials | https://attack.mitre.org/techniques/T1003/005/
source: Microsoft, how many are kept | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/interactive-logon-number-of-previous-logons-to-cache-in-case-domain-controller-is-not-available
source: hashcat, what one looks like | https://hashcat.net/wiki/doku.php?id=example_hashes

You can sign in to a work laptop on a train, with no company network in sight. That works because Windows remembers the last few people who signed in.

What it keeps is a slow scramble of each password. It cannot be used to sign in anywhere, but it can be guessed at, and a stolen laptop may hold the scramble of the administrator who fixed it last spring.

### Inside
title: One remembered person, as a guessing tool wants to see it. The last part is cut short.
{1:$DCC2$}{2:10240}#{3:j.smith}#{4:5c1b83e0d2f7...}

1. The kind of scramble
Version 2, used since Windows Vista. The first version was much faster to guess.

2. How often it was repeated
Each guess has to be scrambled this many times, so guessing takes thousands of times longer than with an ordinary Windows password.

3. The person's name
It is mixed in with the password, so two people with the same password get different results.

4. The result
A long password is safe here. "Summer2026!" is not, however slow the scramble is.

### Opened
log: Security log, event 4688 | on the laptop
New Process Name = C:\Windows\System32\lsass.exe ~ C:\Windows\System32\reg.exe
Process Command Line = C:\Windows\system32\lsass.exe ~ reg save HKLM\SECURITY C:\Temp\sec ! The remembered sign-ins are inside this copy.
Account Name = LAPTOP-22$ ~ j.smith

### Check
- Find out who has signed in to that machine, administrators above all, and change those passwords.
- Check whether the disk was encrypted, if the laptop was stolen.
- Watch for the first use of those accounts from a place where they have never been.

### Normal
A new entry replaces the oldest when somebody new signs in. Windows keeps ten unless you change the number.

### Stop
- Lower the number: one or two on laptops, and none on servers that always have a network.
- Put administrators in the Protected Users group, as their sign-ins are then not remembered.
- Ask for long passwords. Nothing else helps once the file has gone.

### Find
In the registry | HKLM\SECURITY\Cache | Windows | registry | NL$1, NL$2 and so on. Only SYSTEM can read them.
How many are kept | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon\CachedLogonsCount | Windows | registry | 0 turns it off, and 50 is the most.

## lsass-memory
also: lsass.exe, lsass dump, minidump, Mimikatz sekurlsa
attack: T1003.001
events: sysmon-10, evt-4688, evt-4673
links: attack-lsass-credential-dumping, attack-pass-the-hash, attack-pass-the-ticket, artefact-kerberos-ticket-cache
source: MITRE ATT&CK, LSASS Memory | https://attack.mitre.org/techniques/T1003/001/
source: Microsoft, Credential Guard | https://learn.microsoft.com/en-us/windows/security/identity-protection/credential-guard/
source: Microsoft, protecting LSASS | https://learn.microsoft.com/en-us/windows-server/security/credentials-protection-and-management/configuring-additional-lsa-protection

LSASS is the program that signs you in to Windows. It keeps what it needs in memory, so that you do not have to type your password for every file share.

Everybody who is signed in to the computer is in there at once: you, the service accounts, and the administrator who connected an hour ago. A copy of that memory is a copy of them all.

### Inside
title: What a thief's tool finds for one person who is signed in. Long values are cut short.
User Name    : {1:adm.wong}
Logon Type   : {2:RemoteInteractive}
Logon Server : DC01
  msv      NTLM     : {3:9f1c07d3be42...}
  wdigest  Password : {4:(null)}
  kerberos ticket   : {5:krbtgt/CORP.EXAMPLE}

1. Who was signed in
Here, a domain administrator. They left yesterday, but only closed the window and never signed out.

2. How they came in
RemoteInteractive is Remote Desktop. A connection to a file share would have left nothing useful behind.

3. The scramble of the password
It works as a password for much of Windows. With Credential Guard switched on, it is not here.

4. The password itself
Older versions of Windows kept it in plain text. New ones do not, unless somebody turns that back on, which thieves do.

5. The ticket
It proves to every other server that this is adm.wong, until it runs out some hours later.

### Opened
log: Sysmon log, event 10 | on the computer
SourceImage = C:\Program Files\Windows Defender\MsMpEng.exe ~ C:\Users\Public\update.exe ! Security tools look inside LSASS every day. A program from a shared folder should not.
TargetImage = C:\Windows\system32\lsass.exe
GrantedAccess = 0x1000 ~ 0x1fffff ! Every right there is. 0x1000 only asks for simple facts.
then: Sysmon needs a rule for this. If the copy was written to disk, event 11 has the name of the file.

### Check
- List everybody who was signed in at that moment, and count all of them as stolen.
- Look for a file ending in .dmp, or for a large new file with an innocent name.
- See where those accounts turned up in the following hour.

### Normal
Security products, and Windows itself, open LSASS all the time and ask for little. Learn their names, then look at the rest.

### Stop
- Turn on Credential Guard and LSA protection. New installations of Windows 11 often have both.
- Never sign in to an ordinary computer with a domain administrator's account.
- Sign out of Remote Desktop. Closing the window is not enough.

### Find
Is LSA protection on? | HKLM\SYSTEM\CurrentControlSet\Control\Lsa\RunAsPPL | Windows | registry | 1 or 2 means yes.
Are plain passwords kept? | HKLM\SYSTEM\CurrentControlSet\Control\SecurityProviders\WDigest\UseLogonCredential | Windows | registry | 1 is a warning sign. Somebody put it there.
Who is signed in | query user | Windows | command | "Disc" means that they closed the window and are still in memory.

## ntds-dit
also: ntds, nttds.dit, Active Directory database, domain controller hashes, krbtgt
attack: T1003.003, T1003.006, T1558.001
events: evt-4688, ref-windows-windows-event-logs-and-audit-policy, evt-esent-325
links: attack-ntdsdit-theft, attack-dcsync, attack-golden-ticket, artefact-system-hive-and-boot-key-material, artefact-system-state-and-directory-backups
source: MITRE ATT&CK, NTDS | https://attack.mitre.org/techniques/T1003/003/
source: Impacket, what a dump tool reads | https://github.com/fortra/impacket/blob/master/impacket/examples/secretsdump.py
source: Sigma, event 325 on a domain controller | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/application/esent/win_esent_ntdsutil_abuse_susp_location.yml

This is the whole of Active Directory in one file. It sits on each domain controller, and knows every person, computer and group in the company.

It also has the scrambled password of each of them. One of these belongs to an account called krbtgt, and with that a thief can make tickets for anybody, for as long as they like.

### Inside
title: Three lines of what a thief's tool prints from the file. Long values are cut short.
corp.example\{1:Administrator}:{2:500}:aad3b435...:{3:7d20c1f4e6b8...}:::
corp.example\{4:krbtgt}:502:aad3b435...:b51e9a03c7d2...:::
corp.example\{5:FS01$}:1107:aad3b435...:2c98f0a6d1b7...:::

1. The first administrator
Made on the day that the domain was. Its password is often the oldest one in the company.

2. The account's number
Put after the domain's own number, it makes the account's full identity.

3. The scramble
The same kind as on any Windows computer. The tool can print old ones too, if the domain remembers earlier passwords.

4. The ticket maker
Nobody signs in with it. Every ticket in the domain is sealed with this password, so it has to be changed twice after a theft.

5. A computer
Names that end in a dollar sign are machines. Their passwords are long and random, so nobody guesses them, but a thief can use the scramble as it is.

### Opened
log: Application log, source ESENT | on the domain controller
Event ID = 326 ~ 325 ! A new database was created. On a domain controller that should make you stop what you are doing.
database = C:\Windows\NTDS\ntds.dit ~ C:\Windows\Temp\pro\Active Directory\ntds.dit ! The same file name, in a folder for rubbish.
then: Event 326 only says that a database was opened, as it is at each start.

### Check
- Ask whether anybody planned a new domain controller or a backup at that time.
- Look for the file's name anywhere outside C:\Windows\NTDS, compressed files too.
- Look for large transfers from the domain controller. The file is often several gigabytes.

### Normal
The directory service holds the file open from start to stop. Backup software copies it at night through a shadow copy, with an account made for that.

### Stop
- Let as few people as you can sign in to domain controllers, and only from a computer kept for that work.
- Guard backups and virtual disks of domain controllers like the servers themselves.
- Practise changing the krbtgt password twice, before you ever need to.

### Find
The file | %SystemRoot%\NTDS\ntds.dit | Windows | path | Could be on another drive. The registry value below says where.
Where it is | HKLM\SYSTEM\CurrentControlSet\Services\NTDS\Parameters\DSA Database file | Windows | registry | On domain controllers only.
How old is the ticket maker's password? | Get-ADUser krbtgt -Properties PasswordLastSet | Windows | command | Needs the Active Directory tools.

## kerberos-ticket-cache
also: ccache, TGT, krb5cc, klist, kirbi
attack: T1550.003, T1558, T1558.005
events: evt-4768, evt-4769, sysmon-10
links: attack-pass-the-ticket, attack-golden-ticket, service-kerberos, artefact-lsass-memory
source: Microsoft, klist | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/klist
source: MIT, where tickets are kept | https://web.mit.edu/kerberos/krb5-latest/doc/basic/ccache_def.html
source: MITRE ATT&CK, Ccache Files | https://attack.mitre.org/techniques/T1558/005/

When you sign in to a company network you get a ticket, good for the rest of the day. It is shown at each door, so that you do not have to give your password again.

A ticket works for whoever holds it. Copied to another computer it opens the same doors, and no password is ever typed that anybody could notice.

### Inside
title: What klist shows on a Windows computer, for one ticket.
Client: {1:j.smith @ CORP.EXAMPLE}
Server: {2:krbtgt/CORP.EXAMPLE @ CORP.EXAMPLE}
KerbTicket Encryption Type: {3:AES-256-CTS-HMAC-SHA1-96}
Ticket Flags 0x40e10000 -> {4:forwardable renewable initial}
End Time:   {5:12/24/2026 18:02:11 (local)}
Renew Time: {6:12/31/2026 8:02:11 (local)}

1. Whose ticket it is
Whoever holds it is this person, as far as every server is concerned.

2. What it is for
krbtgt means that it is the main ticket, which can be swapped for others. A ticket for one server would say something like cifs/fs01.

3. How it is sealed
AES is what you want to see. RC4 is old and weak, and rare enough today to be worth a question.

4. What may be done with it
Forwardable means that another server can be allowed to use it on your behalf.

5. When it runs out
Usually ten hours after you sign in. A ticket that lasts for years was not made by your domain.

6. How long it can be made new
Until then, a computer can ask for a fresh one without the password.

### Opened
log: Audit log, a watched file | on a Linux server that is joined to the domain
name = /tmp/krb5cc_1001
exe = /usr/sbin/sshd ~ /usr/bin/cp ! The sign-in service writes the file. Copying it is something else.
auid = j.smith ~ deploy ! Not the owner. Only root, or a thief who is root, can read somebody else's.
key = tickets
then: On Windows the tickets are in memory, so watch who opens LSASS.

### Check
- Look at the domain controller for event 4769 from an address where that person is not signed in.
- Look for tickets that last longer than your rules allow.
- On shared Linux servers, see who can become root. They can use everybody's tickets.

### Normal
A main ticket in the morning, and a new smaller one for each server that you use. They vanish when you sign out.

### Stop
- Turn on Credential Guard, which keeps the main ticket out of reach on Windows.
- On Linux, keep tickets in the kernel's keyring and not in /tmp.
- Give administrators shorter tickets, by adding them to the Protected Users group.

### Find
Your own tickets | klist | Any | command | The same word on Windows, Linux and macOS.
On Linux | /tmp/krb5cc_<user number> | Linux | path | Unless KRB5CCNAME or /etc/krb5.conf says something else.
Throw them away | klist purge | Windows | command | On Linux, kdestroy.

## dpapi-master-keys-and-credential-blobs
also: DPAPI, master key, CryptProtectData, Protect folder, credential blob
attack: T1555, T1555.003, T1555.004
events: ref-windows-windows-event-logs-and-audit-policy, sysmon-1, evt-dpapi-16385
links: artefact-browser-password-databases, artefact-windows-credential-manager-and-vault, attack-browser-credential-and-session-theft
source: Microsoft, CryptProtectData | https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata
source: Microsoft, the domain's backup key | https://learn.microsoft.com/en-us/windows/win32/seccng/cng-dpapi-backup-keys-on-ad-domain-controllers
source: Google, finding browser theft in Windows logs | https://security.googleblog.com/2024/04/detecting-browser-data-theft-using.html
source: Microsoft, event 4693 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4693

Programs often need to hide something, such as a saved password. Windows offers to lock it for them with a key that belongs to you, and unlocks it whenever you are signed in.

It does not ask which program wants to know. Anything that runs as you can say "unlock this", so a bad program that you started by mistake can read what your browser and your mail program have saved.

### Inside
title: The folder where one person's keys are kept, and how a locked secret begins.
C:\Users\j.smith\AppData\Roaming\Microsoft\Protect\{1:S-1-5-21-...-1104}\
  {2:7c1e4b90-52d3-4f6a-9b1e-2f0c8a7d6e55}
  {3:Preferred}
A secret that was locked with it begins:
  {4:01 00 00 00 D0 8C 9D DF 01 15 D1 11 8C 7A 00 C0 4F C2 97 EB}

1. Whose keys they are
Your account's number. The folder moves with you if your profile does.

2. A master key
Locked with your password. Windows makes a new one every three months or so, and keeps the old ones, because old secrets still need them.

3. Which one is in use
A small file that names the newest key, and says when it should be replaced.

4. How to recognise a locked secret
Each one starts with these same bytes. Searching a disk for them finds every secret of this kind.

### Opened
log: DPAPI log, event 16385 | on the computer
OperationType = SPCryptUnprotect
DataDescription = Google Chrome
CallerProcessID = 4120 (chrome.exe) ~ 9914 (invoice_viewer.exe) ! Chrome's secret was unlocked by something that is not Chrome. The log gives only the number, so match it with event 4688.
then: You have to switch this log on first. Its place is under "Where to look".

### Check
- Turn the number of the process into a name, and ask whether it belongs with that secret.
- On a domain controller, look for anybody who read the backup key. It unlocks everyone's secrets, for ever.
- Find out what else that person had saved, and count it as stolen.

### Normal
Browsers, mail programs and Windows itself unlock their own secrets, over and over, all day.

### Stop
- Keep unknown programs from starting. Once one runs as you, this lock is open to it.
- Protect domain controllers above all, since the backup key cannot simply be changed.
- Keep important passwords in a password manager that asks before it opens.

### Find
A person's keys | %APPDATA%\Microsoft\Protect\<SID>\ | Windows | path | Hidden files. Use dir /a.
The computer's own keys | %SystemRoot%\System32\Microsoft\Protect\S-1-5-18\ | Windows | path | For services and other secrets of the machine.
The log | Microsoft-Windows-Crypto-DPAPI/Debug | Windows | log | Turn it on with wevtutil or the Event Viewer.

## windows-credential-manager-and-vault
also: Credential Manager, Windows Vault, cmdkey, saved passwords, vaultcmd
attack: T1555.004
events: evt-4688, ref-windows-windows-event-logs-and-audit-policy, evt-5379, evt-5376
links: artefact-dpapi-master-keys-and-credential-blobs, artefact-saved-rdp-credentials, attack-browser-credential-and-session-theft
source: MITRE ATT&CK, Windows Credential Manager | https://attack.mitre.org/techniques/T1555/004/
source: Microsoft, cmdkey | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmdkey
source: Randy Franklin Smith, event 5379 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=5379

When Windows asks "Remember my credentials?" and you say yes, this is where they go: passwords for file shares, Remote Desktop, websites and some programs.

Any program that you run can ask for most of them, without a prompt. A thief does not even need to see the password. They can start a program with it, straight from the store.

### Inside
title: What the list looks like, for two entries.
Target: {1:Domain:target=TERMSRV/fs01.corp.example}
Type: {2:Domain Password}
User: {3:CORP\adm.wong}
Target: {4:LegacyGeneric:target=git:https://github.com}
Type: {5:Generic}
User: j-smith

1. What it is for
TERMSRV means Remote Desktop, followed by the name of the computer.

2. A Windows sign-in
Windows uses it by itself, and does not hand the password to programs that ask.

3. Whose it is
An administrator's password has been saved on an ordinary desk. This is the find that thieves hope for.

4. A program's own entry
Here, Git keeps its token. Many tools do the same, each with a name of its own.

5. The open kind
A program that runs as you can read the password out of a generic entry in plain text.

### Opened
log: Security log, event 5379 | on the computer
Account Name = j.smith
Read Operation = Read Credential ~ Enumerate Credentials ! Programs ask for the one they need. This one asked for the whole list.
then: Busy computers write this event very often. Look for the program that asked, by matching the time with event 4688.

### Check
- Search for "cmdkey /list", "vaultcmd" and "runas /savecred" in the record of programs started.
- Look through the list on that computer, and change each password in it.
- Ask how an administrator's password came to be saved there.

### Normal
Office, OneDrive, Git and Remote Desktop read their own entries many times a day.

### Stop
- Turn on the policy that stops Windows from saving passwords for network sign-ins.
- Clear out old entries when you clean a computer, or when somebody changes jobs.

### Find
The list | cmdkey /list | Windows | command | Shows names, never passwords.
The files | %LOCALAPPDATA%\Microsoft\Credentials\ and %APPDATA%\Microsoft\Credentials\ | Windows | path | Locked with DPAPI.
The web side | %LOCALAPPDATA%\Microsoft\Vault\ | Windows | path | Files end in .vcrd, and the key is in Policy.vpol beside them.
Stop saving | HKLM\SYSTEM\CurrentControlSet\Control\Lsa\DisableDomainCreds | Windows | registry | 1 means that Windows will not save them.

## saved-rdp-credentials
also: RDP password, .rdp file, Default.rdp, TERMSRV, mstsc
attack: T1555.004, T1552.001, T1021.001
events: rdp-1149, evt-4648, evt-4688
links: attack-rdp-abuse-and-session-hijacking, artefact-windows-credential-manager-and-vault, service-rdp
source: Microsoft, the settings in an .rdp file | https://learn.microsoft.com/en-us/azure/virtual-desktop/rdp-properties
source: Microsoft, mstsc | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/mstsc
source: Microsoft, Remote Credential Guard | https://learn.microsoft.com/en-us/windows/security/identity-protection/remote-credential-guard

Remote Desktop can remember a computer, a name and a password, so that a double click takes you there. The settings go into a small file, and the password into Windows' own store.

For a thief this is a map with the keys attached. The files say which servers matter to this person, and a saved password means that nothing stands in the way.

### Inside
title: A shortcut that somebody left on their desktop.
{1:full address:s:fs01.corp.example}
{2:username:s:CORP\adm.wong}
{3:gatewayhostname:s:rds.corp.example}
{4:drivestoredirect:s:*}
{5:prompt for credentials:i:0}

1. Where it goes
A name, or an address with a port. The letter between the colons says whether text or a number follows.

2. Who signs in
Even with no password, this tells a thief whose password to look for.

3. The way in from outside
A gateway takes Remote Desktop over the web. Its address is worth knowing if you are planning a break-in.

4. Which disks are shared
A star shares all of your disks with the far computer. If that one is bad, it can read and change your files.

5. Whether it asks
0 means "use the saved password, if there is one".

### Opened
log: Security log, event 4648 | on the computer it starts from
Account Name = j.smith
Account Whose Credentials Were Used = j.smith ~ adm.wong ! Somebody at this desk used another person's password.
Target Server Name = fs01.corp.example

### Check
- Search desktops, downloads and shared folders for files ending in .rdp.
- Look at the list of recent servers on that computer, and check each one for a sign-in.
- Find out whether the password was saved, or typed.

### Normal
Support staff have a folder full of these files. Finding one on a salesperson's laptop is less usual.

### Stop
- Turn on "Do not allow passwords to be saved" for Remote Desktop.
- Use Remote Credential Guard, so that no password reaches the far computer.
- Be wary of .rdp files that arrive by email. Opening one can hand over your disks.

### Find
The last one used | %USERPROFILE%\Documents\Default.rdp | Windows | path | A hidden file.
Recent servers | HKCU\Software\Microsoft\Terminal Server Client\Servers | Windows | registry | One key for each, with the last name used.
Saved passwords | cmdkey /list:TERMSRV/* | Windows | command | Shows which servers have one.

## group-policy-preferences-cpassword
also: GPP, cpassword, Groups.xml, SYSVOL password, MS14-025
attack: T1552.006
events: evt-5140, ref-windows-windows-event-logs-and-audit-policy
links: attack-group-policy-abuse, artefact-unattended-installation-and-sysprep-files, service-smb
source: Microsoft, MS14-025 | https://support.microsoft.com/en-us/topic/ms14-025-vulnerability-in-group-policy-preferences-could-allow-elevation-of-privilege-may-13-2014-60734e15-af79-26ca-ea53-8cd617073c30
source: Microsoft, the key it published | https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-gppref/2c15cbf0-f086-4c74-8b70-1f2fa45dd4be
source: MITRE ATT&CK, Group Policy Preferences | https://attack.mitre.org/techniques/T1552/006/
source: Microsoft, events for shared files | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5145

Administrators once used Group Policy to set the same local password on every computer. It was saved in a file that all of those computers, and so all of their users, could read.

The password in it is encrypted, but with one key for the whole world, and Microsoft printed that key in its own documentation. An update in 2014 stopped new ones, and left the old files where they were.

### Inside
title: Part of an old file called Groups.xml. The long value is cut short.
<User name="{1:LocalAdmin}" {2:changed="2012-03-14 09:12:40"}>
  <Properties {3:action="U"} {4:cpassword="j1Uyj3Vx8TY9..."}
    {5:userName="LocalAdmin"} />
</User>

1. The setting's name
What the administrator saw in the list.

2. When it was made
Old dates are the rule. The danger is that the password may still be in use.

3. What it does
U is for update: set this password on an account that is already there. C makes a new account.

4. The password
Any free tool turns this back into plain text in a second. There is nothing to guess.

5. The account
It exists, with that password, on every computer that the policy reached.

### Opened
log: Security log, event 5145 | on the domain controller
Account Name = WS-0412$ ~ j.smith ! Computers read their policies. People have no need to open these files.
Share Name = \\*\SYSVOL
Relative Target Name = corp.example\Policies\{31B2F340-016D-11D2-945F-00C04FB984F9}\gpt.ini ~ corp.example\Policies\{8A1C6E52-7B3D-4F10-9E2A-5D4C3B2A1F00}\Machine\Preferences\Groups\Groups.xml ! One after another, for every policy, within a second or two.
then: This kind of auditing is noisy, and off at first. A trap is quieter: put a false password in such a file, and raise an alarm when somebody tries it.

### Check
- Search the whole SYSVOL folder for the word cpassword. It takes a minute.
- Find each account that is named there, and change its password on all computers.
- Look for sign-ins with that account in the last month.

### Normal
Every computer reads its own policies about every ninety minutes. Files with a cpassword in them are never normal today.

### Stop
- Delete the old files. The update did not do that for you.
- Use Windows LAPS for local administrator passwords.

### Find
Where they are | \\<domain>\SYSVOL\<domain>\Policies\ | Windows | path | Look below Machine\Preferences and User\Preferences.
Search for it | findstr /S /I /M cpassword \\corp.example\SYSVOL\corp.example\Policies\*.xml | Windows | command | No answer is the right answer.
Which files can hold one | Groups.xml, Services.xml, ScheduledTasks.xml, DataSources.xml, Drives.xml, Printers.xml | Windows | file | Six kinds of setting could have a password.

## unattended-installation-and-sysprep-files
also: unattend.xml, autounattend.xml, sysprep.inf, answer file, MDT, Panther
attack: T1552.001
events: evt-4688, sysmon-1
links: artefact-group-policy-preferences-cpassword, attack-pass-the-hash, artefact-vm-snapshots-and-disk-images
source: Microsoft, where Setup looks for answers | https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/windows-setup-automation-overview
source: Microsoft, hiding passwords in an answer file | https://learn.microsoft.com/en-us/windows-hardware/customize/desktop/wsim/hide-sensitive-data-in-an-answer-file
source: MITRE ATT&CK, Credentials In Files | https://attack.mitre.org/techniques/T1552/001/

To set up a hundred computers without sitting at each one, you write the answers down beforehand. Windows reads them from a file while it installs, and keeps a copy.

Those answers often include the local administrator's password, and the account that joins computers to the domain. The file can sit on every machine for years after the day it was needed.

### Inside
title: Part of an answer file that was left behind.
<AutoLogon>
  <Password>
    <Value>{1:UwB1AG0AbQBlAHIAMgAwADIANgAhAFAAYQBzAHMAdwBvAHIAZAA=}</Value>
    <PlainText>{2:false}</PlainText>
  </Password>
  <Username>{3:Administrator}</Username>
  <LogonCount>{4:1}</LogonCount>
</AutoLogon>

1. The password
It looks encrypted, and is only written another way. Undo it, and it says "Summer2026!Password": the password, with the word Password stuck on the end.

2. "False"
This only says that it was written the other way. It does not mean that it is safe.

3. The account
Very often the same on every computer that was set up from this file.

4. How many times
Windows signs in by itself this often, to finish the job. The account stays afterwards.

### Opened
log: Security log, event 4688 | on the computer
New Process Name = C:\Windows\System32\Sysprep\sysprep.exe ~ C:\Windows\System32\findstr.exe
Process Command Line = sysprep.exe /generalize /oobe /shutdown ~ findstr /si password *.xml *.ini *.txt ! Somebody is searching this computer for passwords, and this file is what they will find.
Account Name = deploy ~ j.smith

### Check
- Open the file on one of your computers today, and see whether the password is there and still works.
- Find out how many machines were made from the same image.
- Look on the servers that install Windows. The master copies are there, open to many people.

### Normal
Setup writes the file once, on the first day. After that nothing has a reason to open it.

### Stop
- Delete the answer files as the last step of each installation.
- Let Windows LAPS set a new local password as soon as the computer joins the domain.
- Give the joining account the right to add computers, and no other.

### Find
Left by Setup | %SystemRoot%\Panther\unattend.xml | Windows | path | Also in Panther\Unattend.
Left by Sysprep | %SystemRoot%\System32\Sysprep\unattend.xml | Windows | path | And sysprep.inf, on very old systems.
At the top of a disk | C:\unattend.xml or autounattend.xml | Windows | path | Common on images made by hand, and on USB sticks.

## system-state-and-directory-backups
also: system state backup, wbadmin, domain controller backup, IFM
attack: T1003.003, T1003.002, T1552.001
events: evt-4688, ref-windows-windows-event-logs-and-audit-policy
links: artefact-ntds-dit, attack-ntdsdit-theft, attack-inhibit-system-recovery, artefact-vm-snapshots-and-disk-images
source: Microsoft, backing up a domain controller | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/forest-recovery-guide/ad-forest-recovery-backing-up-system-state
source: Microsoft, wbadmin | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/wbadmin-start-systemstatebackup
source: Sigma, taking secrets out of a backup | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_creation/proc_creation_win_wbadmin_dump_sensitive_files.yml
source: MITRE ATT&CK, NTDS | https://attack.mitre.org/techniques/T1003/003/

A system state backup is what you need to bring back a dead Windows server: its registry, its start-up files and, on a domain controller, the whole directory.

So it holds every password scramble in the company, on a disk that is guarded far less well than the server was. Nobody has to break in to the domain controller if last night's copy is on a file share.

### Inside
title: What is in the backup folder of a domain controller.
WindowsImageBackup\{1:DC01}\{2:Backup 2026-12-23 210004}\
  {3:5f1c2a88-0000-0000-0000-100000000000.vhdx}
  {4:BackupSpecs.xml}
Inside the disk file:
  {5:Windows\NTDS\ntds.dit}
  {6:Windows\System32\config\SYSTEM}

1. Which server
The name gives it away. DC01 is where a thief would look first.

2. When it was made
An old copy is still useful to a thief, as many passwords do not change for years.

3. The disk itself
An ordinary virtual disk. Windows opens it with a double click.

4. What was backed up
A list for the restore program, that anybody can read.

5. The directory
Every account, with its scramble.

6. The key
The part of the registry that unlocks the file above. Both are always in the same backup.

### Opened
log: Security log, event 5145 | on the file server
Account Name = DC01$ ~ svc_print ! The domain controller writes its own backup. A printer account has no business here.
Share Name = \\*\Backups
Relative Target Name = WindowsImageBackup\DC01\Backup 2026-12-23 210004\5f1c2a88-0000-0000-0000-100000000000.vhdx
then: You need detailed file share auditing on the server that keeps the backups. Turn it on there, if nowhere else.

### Check
- List who can read the folder, group by group. It is nearly always more people than you think.
- Look for a copy that was made on another day, or to another place, than the plan says.
- If one was taken, treat it like the theft of the live directory.

### Normal
One job, at the same hour each night, written by the server itself or by the backup program's account.

### Stop
- Encrypt backups, and keep the key somewhere else.
- Let only the backup system's own administrators reach them, and make those accounts separate from the domain's.
- Keep one copy that nobody can change or delete, for the day that ransomware comes.

### Find
Which backups there are | wbadmin get versions | Windows | command | Run it on the server that was backed up.
Its own log | Microsoft-Windows-Backup | Windows | log | Shows when each backup began and ended.
A copy meant for a new domain controller | A folder with "Active Directory" and "registry" side by side | Windows | path | Made by ntdsutil. Delete it when the job is done.

## ad-cs-ca-private-keys-and-certificates
also: CA private key, golden certificate, CAPI, HSM, .p12, certificate authority backup
attack: T1649, T1552.004
events: evt-4688, evt-4768, ref-windows-windows-event-logs-and-audit-policy, evt-4876, evt-5058
links: attack-ad-cs-certificate-abuse, service-active-directory-certificate-services, artefact-code-signing-certificates-and-private-keys
source: SpecterOps, Certified Pre-Owned | https://posts.specterops.io/certified-pre-owned-d95910965cd2
source: Microsoft, moving a certificate authority | https://learn.microsoft.com/en-us/troubleshoot/windows-server/certificates-and-public-key-infrastructure-pki/move-certification-authority-to-another-server
source: Microsoft, the events of a certificate authority | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-certification-services
source: Microsoft, event 5058 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5058
source: MITRE ATT&CK, certificates | https://attack.mitre.org/techniques/T1649/

A company's certificate authority signs the electronic passports that people and computers show each other. It does so with one private key.

Whoever has that key can make a passport for anybody, at home, without the authority ever knowing. Changing passwords does not help, and the forged ones are good for as long as the authority's own certificate is.

### Inside
title: What is in a backup of the authority.
{1:CORP-CA.p12}
DataBase\{2:CORP-CA.edb}
And the certificate says:
  Subject: {3:CN=CORP-CA, DC=corp, DC=example}
  Valid to: {4:6 March 2034}
  Key: {5:RSA 4096, software provider}

1. The certificate and its private key
One file, with a password on it. If the password is weak, this small file is the whole authority.

2. The list of what was signed
Forged certificates are never in it, which is one way to tell them from real ones.

3. Who signs
Each computer in the domain trusts this name without asking.

4. How long it lasts
Forgeries can last until this day. Ten or twenty years is common.

5. Where the key is kept
"Software" means on the server's own disk, where an administrator can copy it. A hardware module would never let it out.

### Opened
log: Security log, event 5058 | on the certificate authority
Account Name = CA01$ ~ adm.wong ! The service uses the key as the computer. Here a person did.
Key Name = CORP-CA
Operation = Read persisted key from file.
then: Event 4876 says that a backup was started. Few companies plan more than one or two of those a year.

### Check
- Look for "certutil -backupKey" and "certutil -exportPFX" in the record of programs started.
- Compare a certificate that somebody used to sign in with the authority's own list. If its number is not there, it was forged.
- Search file servers for .p12 and .pfx files with the authority's name.

### Normal
The service uses its key each time that it signs something. The key is copied once when the authority is built, and perhaps at a renewal.

### Stop
- Keep the key in a hardware module, where it can be used and never copied.
- Treat this server like a domain controller, with the same few administrators.
- Know how to replace the authority. After a theft, there is no smaller remedy.

### Find
The key on disk | %ProgramData%\Microsoft\Crypto\Keys\ | Windows | path | Older ones are in Crypto\RSA\MachineKeys.
Which provider holds it | certutil -getreg CA\CSP\Provider | Windows | command | "Microsoft Software" means that it can be copied.
The list of what was signed | certutil -view -restrict "Disposition=20" -out "RequestID,RequesterName,SerialNumber" csv | Windows | command | 20 means issued.
