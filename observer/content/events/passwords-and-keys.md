# Stored passwords and keys

reviewed: 2026-12-27

## evt-5379
title: 5379 / 5381: Saved passwords were read
ids: 5379, 5380, 5381, 5382
also: Credential Manager credentials were read, Vault credentials were read, Vault Find Credential, Windows Vault, saved passwords
category: credential-access
attack: T1555.004
links: evt-5376, evt-dpapi-16385, artefact-windows-credential-manager-and-vault
source: Randy Franklin Smith, event 5379 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=5379
source: MITRE ATT&CK, Windows Credential Manager | https://attack.mitre.org/techniques/T1555/004/

A program read what a person has saved in Credential Manager (5379), or in the newer store beside it that Windows calls the vault (5381, 5382).

People save passwords for servers, websites and Remote Desktop there. A program running as them can read the lot, without asking.

### Record
log: Security log, event 5379 | on the person's computer
SubjectUserName = r.lopez ~ r.lopez | Whose passwords they are. ! Look at which program it was, not at the person.
TargetName = MicrosoftAccount:target=SSO_POP_Device ~ * | Which entry was asked for. ! All of them at once.
CountOfCredentialsReturned = 1 ~ 14 | How many were handed over. ! Everything they had saved.
ReadOperation = %%8099 ~ %%8100 | How it read them: %%8099 is one entry, and %%8100 is the whole list. ! The whole list.
ClientProcessId = 1184 ~ 7312 | The program, by its number. ! A script that began a second before. Find it in 4688.

### Logged
Security | User Account Management
Windows 10, Server 2019 and later.

### Check
- Find the program: match ClientProcessId with NewProcessId in 4688 on that computer, near that time.
- Count the entries that were handed over. One is a program fetching its own, and all of them is a collector.
- If it was a collector, change every password in the person's list and not only the Windows one.

### Normal
Dozens an hour on any PC. Outlook, Teams, OneDrive and Windows itself read their own entries all day. It is worth reading only beside something else that is odd.

### Queries
```powershell Large reads, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5379; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[SubjectUserName]; Count=$p[CountOfCredentialsReturned]; Process=$p[ClientProcessId] }
  } | Where-Object Count -ge 5
```

## evt-5376
title: 5376 / 5377: Saved passwords were backed up or restored
ids: 5376, 5377
also: Credential Manager credentials were backed up, Credential Manager credentials were restored from a backup, crd file
category: credential-access
attack: T1555.004
ms: 5376, 5377
links: evt-5379, artefact-windows-credential-manager-and-vault

Somebody saved everything in Credential Manager to a file (5376), or loaded such a file (5377).

The file holds all of that person's saved passwords, behind one password that whoever made it chose. Hardly anybody ever uses this, so it is worth a look every time.

### Record
log: Security log, event 5376 | on the person's computer
SubjectUserName = r.lopez | Whose passwords they are.
BackupFileName = C:\Users\r.lopez\Documents\passwords.crd ~ \\10.0.4.57\c$\t\1.crd | Where the file went. ! Another person's computer.
ClientProcessId = 5120 | The program, by its number.

### Logged
Security | User Account Management

### Check
- Ask the person. They may be moving to a new computer.
- Find the file, and delete it once it has been used.
- If they know nothing about it, change every password that was saved there.

### Normal
Almost never seen. Few people know that Windows can do this, and work computers are usually replaced another way.

### Queries
```powershell Every backup and restore (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5376,5377} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; User=$p[SubjectUserName]; File=$p[BackupFileName] }
  }
```
```kql Microsoft Sentinel, every one
SecurityEvent
| where EventID in (5376, 5377)
| project TimeGenerated, Computer, SubjectAccount, Activity
```

## evt-dpapi-16385
title: DPAPI 16385: A program unlocked protected data
ids: 16385
also: DPAPIDefInformationEvent, DPAPI, browser password theft, cookie theft, CryptUnprotectData, 4693, 4695
category: credential-access
attack: T1555.003
links: evt-5379, evt-4688, attack-browser-credential-and-session-theft, artefact-dpapi-master-keys-and-credential-blobs
source: Google, finding theft from browsers | https://security.googleblog.com/2024/04/detecting-browser-data-theft-using.html

A program used DPAPI, the part of Windows that locks and unlocks secrets for a user. Browsers rely on it for saved passwords and cookies.

DPAPI unlocks for any program that the person runs, and has no idea whether it should. This names the program, so you can tell the browser from a thief.

### Record
log: DPAPI debug log, event 16385 | on the person's computer
OperationType = SPCryptUnprotect | Unlocking. SPCryptProtect is locking.
DataDescription = Google Chrome | What the secret belongs to, if its owner gave it a name.
CallerProcessID = 6240 ~ 7312 | Who asked, by its number. ! In 4688 this number is not chrome.exe.
ReturnValue = 0 | 0 means that it worked.

### Logged
Microsoft-Windows-Crypto-DPAPI/Debug | Microsoft-Windows-Crypto-DPAPI
Off by default. Turn the log on with the command below, and process creation (4688) with it, or you will have a number and no name.

### Check
- Match CallerProcessID with 4688 or Sysmon 1. For "Google Chrome" it should be chrome.exe, started from Program Files.
- If it was anything else, sign the person out of every website and then change their passwords.
- Look at the seconds after it for a file being made, or a connection going out.

### Normal
Constant, from the browser itself and from Windows. Other browsers and password managers read Chrome's data when somebody asks them to import it.

### Queries
```powershell Turn the log on (as administrator)
wevtutil set-log Microsoft-Windows-Crypto-DPAPI/Debug /enabled:true /quiet:true
```
```powershell Who unlocked browser data (as administrator)
Get-WinEvent -LogName 'Microsoft-Windows-Crypto-DPAPI/Debug' -Oldest -FilterXPath '*[System[EventID=16385]]' |
  ForEach-Object {
    $x = ([xml]$_.ToXml()).Event.EventData.Data
    $v = @{}; $x | ForEach-Object { $v[$_.Name] = $_.'#text' }
    [pscustomobject]@{ Time=$_.TimeCreated; What=$v.DataDescription; Doing=$v.OperationType; Process=$v.CallerProcessID }
  } | Where-Object { $_.What -match 'Chrome|Edge|Brave' -and $_.Doing -eq 'SPCryptUnprotect' }
```

## evt-5058
title: 5058 / 5059 / 5061: A private key was used, copied or deleted
ids: 5058, 5059, 5061
also: Key file operation, Key migration operation, Cryptographic operation, private key export, certificate theft, machine key
category: credential-access
attack: T1552.004, T1649
ms: 5058, 5059, 5061
links: evt-4886, evt-4876, attack-ad-cs-certificate-abuse, artefact-ad-cs-ca-private-keys-and-certificates

Something touched a private key that Windows looks after: read its file (5058), exported or imported it (5059), or used it to sign or unlock (5061).

A certificate's private key proves who you are for as long as the certificate lasts, whatever happens to the password. On a certificate authority or a sign-in server, one stolen key can open everything.

### Record
log: Security log, event 5058 | on the computer with the key
SubjectUserName = SYSTEM ~ adm.wong | Who. ! A person. This key is only ever used by a service.
KeyName = CORP-Issuing-CA | Which key. This one belongs to the certificate authority, and speaks for the whole organisation.
KeyType = %%2499 | The computer's own key (%%2499), or a user's (%%2500).
KeyFilePath = C:\ProgramData\Microsoft\Crypto\Keys\8f1c_… | Where the key is kept.
Operation = %%2458 ~ %%2458 | %%2458 is reading the file, %%2459 writing it and %%2457 deleting it. ! Read outside working hours.

### Logged
Security | Other System Events, System Integrity
The first setting gives 5058 and 5059, and the second 5061. Only keys in Microsoft's software and smart card stores are covered.

### Check
- Compare KeyName with the certificates that matter: the certificate authority, the sign-in server and the VPN.
- For a person, find out which program they ran at that second.
- If an important key was copied, replace the certificate and withdraw the old one. Changing passwords does not help.

### Normal
Very many. Windows opens its own keys whenever it starts a secure connection, and browsers do the same. Watch the names of a few important keys and leave the rest.

### Queries
```powershell People who touched a computer's keys, last 7 days (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=5058; StartTime=(Get-Date).AddDays(-7)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; User=$p[SubjectUserName]; Key=$p[KeyName]; Type=$p[KeyType]; File=$p[KeyFilePath] }
  } | Where-Object { $_.Type -eq '%%2499' -and $_.User -notlike '*$' -and $_.User -ne 'SYSTEM' }
```
