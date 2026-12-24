# On people's computers

reviewed: 2026-12-24

## browser-cookies-and-session-stores
also: cookies, session cookie, Cookies database, infostealer, app-bound encryption
attack: T1539, T1550.004
events: ref-windows-windows-event-logs-and-audit-policy, evt-4688
links: attack-browser-credential-and-session-theft, attack-session-hijacking, attack-adversary-in-the-middle-phishing-and-cookie-theft, artefact-browser-password-databases
source: Chromium, the cookie database | https://github.com/chromium/chromium/blob/main/net/extras/sqlite/sqlite_persistent_cookie_store.cc
source: Google, tying cookies to the browser | https://security.googleblog.com/2024/07/improving-security-of-chrome-cookies-on.html
source: Google, tying a session to the device | https://developer.chrome.com/docs/web-platform/device-bound-session-credentials
source: MITRE ATT&CK, Steal Web Session Cookie | https://attack.mitre.org/techniques/T1539/

When you sign in to a website, it gives your browser a cookie, a sort of wristband. As long as you show it, nobody asks for your password or your phone again.

A thief who copies the wristband is let in as you. That is why today's thieves want cookies more than passwords: the second check on your phone was done long ago, by you.

### Inside
title: One row of the browser's cookie file. The long value is cut short.
host_key: {1:.mail.example}
name: {2:session_id}
encrypted_value: {3:v20 9b 1c 77 e0...}
expires_utc: {4:23 January 2027}
is_secure: {5:1}   is_httponly: {5:1}

1. Which website
The dot at the front means that every address below mail.example gets this cookie as well.

2. What it is called
The website chose the name. Words like session, auth or token are the ones that thieves look for.

3. The wristband itself
It is encrypted. A value that begins with v20 is tied to Chrome itself on Windows, and v10 is the older kind, which any program of yours can open.

4. When it runs out
Until then it can be used, unless you sign out or the website ends the session.

5. Two safety marks
Send it only over an encrypted connection, and hide it from scripts on the page. They do nothing against somebody who has the file.

### Opened
log: Security log, event 4663 | on the computer
Object Name = C:\Users\j.smith\AppData\Local\Google\Chrome\User Data\Default\Network\Cookies
Process Name = C:\Program Files\Google\Chrome\Application\chrome.exe ~ C:\Users\j.smith\Downloads\setup-free.exe ! Only the browser has any use for this file.
Accesses = ReadData (or ListDirectory)
then: Windows writes this only if you put an audit rule on the file. Many security tools watch it for you.

### Check
- End every session of that person, on each important service. A new password alone may leave the thief signed in.
- Look for the same session from a second place, with another browser.
- Find the program that read the file, and how it got there. Free downloads and false updates are the usual answer.

### Normal
The browser has the file open all day. Backup and virus scanners read it now and then.

### Stop
- Keep unknown programs from running. That is worth more than any setting in the browser.
- Ask for sign-in again before anything important, such as adding a new phone.
- Use services that tie a session to one device, where you have the choice.

### Find
Chrome on Windows | %LOCALAPPDATA%\Google\Chrome\User Data\<profile>\Network\Cookies | Windows | path | Edge is the same, below Microsoft\Edge.
Chrome on macOS | ~/Library/Application Support/Google/Chrome/<profile>/Cookies | Any | path | The key is in the Keychain.
Firefox | cookies.sqlite, in the profile folder | Any | file | Not encrypted.

## browser-password-databases
also: Login Data, logins.json, key4.db, saved passwords, password stealer
attack: T1555.003
events: ref-windows-windows-event-logs-and-audit-policy, evt-4688
links: attack-browser-credential-and-session-theft, artefact-browser-cookies-and-session-stores, artefact-dpapi-master-keys-and-credential-blobs, artefact-password-manager-vaults
source: Chromium, the password database | https://github.com/chromium/chromium/blob/main/components/password_manager/core/browser/password_store/login_database.cc
source: Sigma, the browser files that thieves read | https://github.com/SigmaHQ/sigma/blob/master/rules-threat-hunting/windows/file/file_access/file_access_win_browsers_credential.yml
source: firefox_decrypt, what the primary password does | https://github.com/unode/firefox_decrypt
source: Google, finding browser theft in Windows logs | https://security.googleblog.com/2024/04/detecting-browser-data-theft-using.html
source: MITRE ATT&CK, Credentials from Web Browsers | https://attack.mitre.org/techniques/T1555/003/

"Save password?" asks the browser, and most people say yes. All of the answers go into one small database in your own folder.

It is encrypted, but your computer can open it whenever you are signed in, and so can a program that runs as you. A stealer takes the lot in a few seconds, work passwords and private ones together.

### Inside
title: One row of the file called Login Data. The long value is cut short.
origin_url: {1:https://portal.corp.example/login}
username_value: {2:j.smith}
password_value: {3:v10 4e 0a d3 51...}
times_used: {4:212}
date_last_used: {5:23 December 2026}

1. Which page
Not encrypted. The list of addresses shows a thief where you work, and where you bank.

2. The name
Also in the clear.

3. The password
This is the only part that is locked, and the key lies in the same profile, locked with your Windows account.

4. How often it was used
A high number means that this one matters.

5. When it was last used
A recent date tells a thief that the password still works.

### Opened
log: DPAPI log, event 16385 | on the computer
OperationType = SPCryptUnprotect
DataDescription = Google Chrome
CallerProcessID = 5188 (chrome.exe) ~ 7312 (setup-free.exe) ! Another program has asked for the key to the saved passwords. The name comes from event 4688.
then: Firefox does not use DPAPI. There, watch who reads logins.json and key4.db.

### Check
- Make a list of the addresses that were saved, as each of these passwords has to be changed.
- Do that from a clean computer. The thief may still be on this one.
- Look for sign-ins to those services since that day, private accounts included.

### Normal
The browser unlocks its key when it starts, and reads the file when you open a page with a saved password.

### Stop
- Give people a password manager, and turn off saving in the browser.
- Set a primary password in Firefox. Without one, the file can be opened by anybody who has it.
- Use passkeys where you can. There is nothing to copy out of a database.

### Find
Chrome on Windows | %LOCALAPPDATA%\Google\Chrome\User Data\<profile>\Login Data | Windows | path | Edge and Brave have the same file, in folders of their own.
Its key | %LOCALAPPDATA%\Google\Chrome\User Data\Local State | Windows | path | Look for encrypted_key.
Firefox | logins.json and key4.db, in the profile folder | Any | file | Both are needed.
Turn off saving | PasswordManagerEnabled = false | Any | setting | A policy for Chrome and Edge.

## password-manager-vaults
also: KeePass, kdbx, Bitwarden, LastPass, 1Password, master password
attack: T1555.005
events: evt-4688, sysmon-1
links: artefact-browser-password-databases, attack-credential-stuffing, attack-secrets-manager-theft
source: MITRE ATT&CK, Password Managers | https://attack.mitre.org/techniques/T1555/005/
source: KeePass, how it is protected | https://keepass.info/help/base/security.html
source: Bitwarden, what is stored where | https://bitwarden.com/help/data-storage/
source: Krebs on Security, after the LastPass theft | https://krebsonsecurity.com/2023/09/experts-fear-crooks-are-cracking-keys-stolen-in-lastpass-breach/

A password manager keeps all of your passwords in one locked box, called a vault. You remember one long password, and it remembers the rest.

It is still the best advice there is. But a stolen vault can be guessed at for years, as people found after the theft from LastPass in 2022. How safe it is depends on that one password, and on how slow each guess is.

### Inside
title: The start of a KeePass file, in words.
Signature: {1:KeePass 2, version 4}
Cipher: {2:AES-256}
Key derivation: {3:Argon2d, 64 MB, 2 rounds}
Key file: {4:not recorded}
Contents: {5:encrypted}

1. What it is
Any thief can recognise the file by its first bytes, whatever it is called.

2. The lock
Nobody breaks this. They guess the password instead.

3. How slow a guess is
Argon2 needs time and memory for each try. Old vaults may use fewer rounds than you would choose today, so look at this setting.

4. A second key
You can add a small file that is needed as well. The vault does not say whether you did.

5. Everything else
Names, addresses and notes are locked in too. Some other products have left website addresses in the clear.

### Opened
log: Sysmon log, event 1 | on the computer
Image = C:\Program Files\KeePass Password Safe 2\KeePass.exe ~ C:\Windows\System32\robocopy.exe
CommandLine = "C:\Program Files\KeePass Password Safe 2\KeePass.exe" ~ robocopy C:\Users T:\out *.kdbx /s ! Every vault on this computer is being gathered up.
User = CORP\j.smith
then: Once the vault is unlocked it can also be read from memory. No file is copied, and nothing is logged.

### Check
- Ask how long the main password is, and whether it was used anywhere else.
- Change what matters most first: email, bank, administrator accounts.
- Look for the vault in shared folders and old emails, where people leave copies.

### Normal
The program opens its vault in the morning and locks it when you walk away. The file changes when you add something.

### Stop
- Use four or more random words as the main password, and nowhere else.
- Have it lock itself after a few minutes, and turn on a second check for vaults that are kept online.
- Raise the number of rounds in an old vault.

### Find
KeePass | Files ending in .kdbx | Any | file | Wherever the owner put them, often Documents or OneDrive.
Bitwarden on Windows | %APPDATA%\Bitwarden\ | Windows | path | An encrypted copy of what is on the server.
Browser extensions | %LOCALAPPDATA%\Google\Chrome\User Data\<profile>\Local Extension Settings\ | Windows | path | One folder for each extension, named by its code.

## macos-keychain
also: Keychain Access, login.keychain-db, security command, Atomic Stealer, AMOS
attack: T1555.001
events: ref-linux-auditd-and-linux-auditing
links: artefact-browser-password-databases, attack-launchagent-and-launchdaemon-persistence, artefact-password-manager-vaults
source: Apple, how the keychain is protected | https://support.apple.com/guide/security/keychain-data-protection-secb0694df1a/web
source: Apple, the keychain on a Mac | https://support.apple.com/guide/keychain-access/what-is-keychain-access-kyca1083/mac
source: Apple, the security command | https://keith.github.io/xcode-man-pages/security.1.html
source: MITRE ATT&CK, Keychain | https://attack.mitre.org/techniques/T1555/001/

A Mac keeps passwords, keys and certificates in its keychain. Safari, Chrome, Mail and the Wi-Fi menu all use it, so that you do not have to remember anything.

It opens with your Mac password. Malware knows that, and simply asks you: a window appears, says that a program needs your password to go on, and most people type it in.

### Inside
title: What the security command shows for one entry.
class: {1:"genp"}
attributes:
  "acct" = {2:"Chrome"}
  "svce" = {3:"Chrome Safe Storage"}
  "mdat" = {4:"20261103091412Z"}
password: {5:(asks you first)}

1. What kind
genp is a general password for a program, and inet is a password for a website or a server.

2. The account
Shown to anybody who can read the file.

3. What it belongs to
This one is worth noting. It is the key to every password and cookie that Chrome has saved.

4. When it changed
Year, month, day and time, in world time.

5. The secret
The Mac asks for your permission before a new program can have it. Once you press "Always Allow", it does not ask again.

### Opened
log: Your security tool, programs started | on the Mac
Process = /Applications/Google Chrome.app/Contents/MacOS/Google Chrome ~ /usr/bin/security
Command line = Google Chrome ~ security find-generic-password -ws "Chrome Safe Storage" ! Chrome never fetches its key this way. A thief's script does.
Parent = /sbin/launchd ~ /bin/zsh
then: A Mac keeps no easy record of this by itself, so it takes a tool that watches programs.

### Check
- Look for a false password window. "osascript" with "hidden answer" in its command line is how one is made.
- Look for a copy of login.keychain-db in /tmp or in a zip file.
- Change the Mac password and everything in the keychain, after cleaning the Mac or from another one.

### Normal
Programs that you know ask for their own entries. A question from macOS names the program and the entry that it wants.

### Stop
- Install programs from the App Store or from makers you know, and never by pasting a line into Terminal.
- Turn on FileVault, so that a stolen Mac gives nothing away.
- Be suspicious of any window that wants your password when you did not just do something.

### Find
Yours | ~/Library/Keychains/login.keychain-db | Any | path | On a Mac. A second one, for iCloud, is in a folder with a long name.
The Mac's own | /Library/Keychains/System.keychain | Any | path | Wi-Fi passwords and certificates for everybody on this Mac.
See the names | security dump-keychain | Any | command | Without -d it shows no passwords.

## wi-fi-profiles
also: WLAN profile, netsh wlan, PSK, NetworkManager, wireless password
attack: T1552.001, T1669
events: evt-4688, sysmon-1
links: attack-evil-twin, attack-rogue-access-point, service-radius
source: Microsoft, the profile's parts | https://learn.microsoft.com/en-us/windows/win32/nativewifi/wlan-profileschema-sharedkey-security-element
source: Microsoft, netsh wlan | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netsh-wlan
source: NetworkManager, its files | https://networkmanager.dev/docs/api/latest/nm-settings-keyfile.html
source: Sigma, reading saved Wi-Fi passwords | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_creation/proc_creation_win_netsh_wifi_credential_harvesting.yml

Your computer remembers each Wi-Fi network that you have joined, with its password, so that it can join again by itself.

If the office has one password for everybody, it is on every laptop, and one stolen laptop gives it away. A thief in the car park can then join your network as if they worked there. The names also show where the owner has been.

### Inside
title: One saved network on Windows, as it looks when it is exported.
<name>{1:CORP-WIFI}</name>
<connectionMode>{2:auto}</connectionMode>
<authentication>{3:WPA2PSK}</authentication>
<protected>{4:true}</protected>
<keyMaterial>{5:01000000D08C9DDF0115D111...}</keyMaterial>

1. The network's name
Anybody can set up a network with the same name. That is how a false one catches you.

2. How it joins
"auto" means that your computer joins as soon as it hears the name.

3. How it checks
PSK means one password for everybody. In a company you would rather see WPA2 or WPA3 with no PSK, where each person signs in.

4. Is the password locked?
True means that it is encrypted. If somebody exported it with key=clear, this says false.

5. The password
Locked with the computer's own key, so any program that runs as SYSTEM can read it.

### Opened
log: Security log, event 4688 | on the computer
New Process Name = C:\Windows\System32\svchost.exe ~ C:\Windows\System32\netsh.exe
Process Command Line = svchost.exe -k LocalSystemNetworkRestricted -p -s WlanSvc ~ netsh wlan show profile name="CORP-WIFI" key=clear ! It asks for the password in plain text.
Account Name = LAPTOP-22$ ~ j.smith

### Check
- See whether it went through one network or all of them. A list of every saved password, one after another, is a script.
- Look for exported files whose names begin with Wi-Fi- and end in .xml.
- If the shared password may be out, change it, and look for unknown devices on that network.

### Normal
Windows reads a profile each time that it joins. People look up a password now and then, to tell it to a guest.

### Stop
- Let each person or device sign in to the company's Wi-Fi with their own certificate.
- Keep guests on a network that leads nowhere but the internet.

### Find
On Windows | %ProgramData%\Microsoft\Wlansvc\Profiles\Interfaces\ | Windows | path | One folder for each Wi-Fi card.
On Linux | /etc/NetworkManager/system-connections/ | Linux | path | Plain text, for root only.
All the names | netsh wlan show profiles | Windows | command | Shows where this laptop has been.

## vpn-profiles-client-certificates-and-recovery-material
also: VPN profile, .ovpn, client certificate, VPN recovery code, wg0.conf, backup codes
attack: T1552.001, T1552.004, T1133
events: evt-4688, sysmon-1
links: attack-vpn-account-abuse, service-openvpn, service-wireguard, service-ike-ipsec
source: OpenVPN 2.6, its manual | https://build.openvpn.net/man/openvpn-2.6/openvpn.8.html
source: WireGuard, its settings | https://man7.org/linux/man-pages/man8/wg.8.html
source: MITRE ATT&CK, External Remote Services | https://attack.mitre.org/techniques/T1133/

A VPN profile is a small file that says how to reach your company from outside, and proves that you may. People receive it by email, save it, and forget it.

Some profiles need nothing else: whoever has the file is inside. Recovery codes, which let you in when you lose your phone, are often in the same folder, and they get past the second check as well.

### Inside
title: A profile for OpenVPN. Keys are cut short.
{1:remote vpn.corp.example 1194 udp}
{2:auth-user-pass}
<ca>
-----BEGIN CERTIFICATE-----
</ca>
<key>
{3:-----BEGIN PRIVATE KEY-----}
MIIEvQIBADANBgkq...
</key>
{4:verify-x509-name vpn.corp.example name}

1. Where to knock
The address, the port, and how to talk to it.

2. Is a password needed too?
This line means yes. If it is missing, the file is enough by itself. If a file name follows, the password is saved in that file.

3. The private key
Here is the part that must not be copied. If it says ENCRYPTED, you need a password to use it.

4. Which server to trust
Without a check of this kind, somebody could pretend to be your company's VPN.

### Opened
log: OpenVPN log | on the VPN server
message = 203.0.113.20:51820 [j.smith] Peer Connection Initiated with [AF_INET]203.0.113.20:51820 ~ 198.51.100.77:40233 [j.smith] Peer Connection Initiated with [AF_INET]198.51.100.77:40233 ! The same name, from a country where j.smith is not.
then: Nobody can see the file being copied. This, the first use of it, is what you get.

### Check
- Compare the place and the time of each sign-in with where that person really was.
- Look for one name that is connected twice at once.
- Search mailboxes and shared folders for .ovpn files and for "recovery codes".

### Normal
One connection for each person and working day, from home or a hotel, with the same program every time.

### Stop
- Ask for a password and a second check as well as the file.
- Give every person and device a certificate of its own, so that you can cancel one without troubling the others.
- Keep recovery codes in a password manager, or on paper in a locked drawer.

### Find
OpenVPN on Windows | %USERPROFILE%\OpenVPN\config\ | Windows | path | Or below C:\Program Files\OpenVPN.
WireGuard on Linux | /etc/wireguard/ | Linux | path | The private key is in the file, in plain text.
Built-in VPN on Windows | %APPDATA%\Microsoft\Network\Connections\Pbk\rasphone.pbk | Windows | path | Addresses, but no passwords.
Mobile VPN on Linux | /etc/NetworkManager/system-connections/ | Linux | path | Shares its folder with the Wi-Fi networks.

## pst-ost-and-mbox-email-stores
also: PST, OST, MBOX, mailbox archive, Outlook data file, email export
attack: T1114.001, T1560.001
events: evt-4688, sysmon-1, ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-business-email-compromise, attack-data-exfiltration, service-imap
source: MITRE ATT&CK, Local Email Collection | https://attack.mitre.org/techniques/T1114/001/
source: Microsoft, where Outlook keeps its files | https://support.microsoft.com/en-us/office/find-and-transfer-outlook-data-files-from-one-computer-to-another-0996ece3-57c6-49bc-977b-0d1892e2aacc
source: Microsoft, how a PST hides its text | https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-pst/5faf4800-645d-49d1-9457-2ac40eb467bd
source: RFC 4155, the mbox format | https://www.rfc-editor.org/rfc/rfc4155

Outlook, Thunderbird and other mail programs can keep years of email in one big file. An OST is a copy of what is on the server, a PST is an archive that somebody made, and an mbox is the plain text cousin.

Such a file needs no sign-in and leaves no trace on the mail server. It holds contracts, travel plans, and passwords that somebody once sent "just this once".

### Inside
title: The beginning of one message in an mbox file.
{1:From a.khan@corp.example Mon Mar 02 09:14:07 2026}
From: Aisha Khan <a.khan@corp.example>
To: {2:j.smith@corp.example}
Subject: {3:New VPN password}
{4:Hi, it is Winter-Boat-41 until Friday.}

1. Where a message starts
A line that begins with "From" and a space. That is all that divides one message from the next.

2. Who got it
Thieves use these names to write to people in the voice of somebody they know.

3. What it is about
Searching for "password", "invoice" or "bank" takes a second.

4. The text
Plain, for anybody. A PST looks scrambled, but with a fixed table that is printed in Microsoft's own documents, and its password protects nothing.

### Opened
log: Security log, event 4688 | on the computer
New Process Name = C:\Program Files\Microsoft Office\root\Office16\OUTLOOK.EXE ~ C:\ProgramData\7z.exe
Process Command Line = "OUTLOOK.EXE" ~ 7z.exe a -v500m C:\ProgramData\d.7z C:\Users\*\AppData\Local\Microsoft\Outlook\*.ost ! Everybody's mail on this computer, packed in pieces that are easy to send.
Account Name = j.smith ~ svc_scan

### Check
- Look for large archive files that were made around that time, and for what left the network afterwards.
- Ask the owner what was in there, as customers or partners may have to be told.
- In Microsoft 365, look for exports made on the server. No file on a laptop is involved in those.

### Normal
Outlook keeps its own file open all day. Making a PST is rare, and is usually done for a leaver or a lawyer.

### Stop
- Turn off the making of PST files, and use the archive on the server.
- Encrypt laptops.
- Never send a password by email. Then it cannot be found there five years later.

### Find
Outlook's copy | %LOCALAPPDATA%\Microsoft\Outlook\*.ost | Windows | path | Made again from the server, if it is deleted.
Archives | %USERPROFILE%\Documents\Outlook Files\*.pst | Windows | path | Old ones end up on file servers and USB disks.
Thunderbird | ~/.thunderbird/<profile>/Mail/ | Linux | path | Files with no ending, such as "Inbox". On Windows, below %APPDATA%\Thunderbird\Profiles.

## shell-history
also: bash_history, zsh_history, PSReadLine, ConsoleHost_history.txt, command history
attack: T1552.003, T1070.003
events: evt-ps-4104, ref-linux-auditd-and-linux-auditing
links: attack-log-clearing-and-defence-impairment, attack-ssh-abuse, artefact-ssh-private-keys, artefact-environment-files-and-application-configuration-secrets
source: MITRE ATT&CK, Shell History | https://attack.mitre.org/techniques/T1552/003/
source: GNU, how bash remembers | https://www.gnu.org/software/bash/manual/html_node/Bash-History-Facilities.html
source: Microsoft, PSReadLine | https://learn.microsoft.com/en-us/powershell/module/psreadline/about/about_psreadline
source: MITRE ATT&CK, Clear Command History | https://attack.mitre.org/techniques/T1070/003/

The command line remembers what you typed, so that you can press the up arrow and use it again. The list is saved in a plain text file.

People type passwords there, by mistake or in a hurry. For you it is the other way round as well: an intruder's own commands may be in it, in order, if they forgot to wipe it.

### Inside
title: A few lines from one administrator's file.
{1:#1772442847}
cd /srv/shop
{2:mysql -u root -pWinter-Boat-41}
{3:ssh deploy@10.0.9.7}
{4:export AWS_SECRET_ACCESS_KEY=wJalr...}
{5: history -c}

1. When
Seconds since 1970, so this is 2 March 2026. Bash writes it only if HISTTIMEFORMAT is set, and without it you know the order but not the time.

2. A password on the line
There is no space after -p, and what follows is the password. It was also visible in the list of running programs.

3. The next server
A thief reads this as a list of places to go.

4. A key
Typed once, kept for ever.

5. Wiping it
Somebody cleared the list. If this is in the file, the wiping did not work.

### Opened
log: Audit log, a watched file | on the server
name = /root/.bash_history
exe = /usr/bin/bash ~ /usr/bin/grep ! Bash writes its own file when you leave. Searching it is what thieves do.
auid = a.khan ~ www-data
key = history

### Check
- Copy the file before you do anything else, as your own work on the machine will add to it.
- Look for a file that is empty, or that is a link to /dev/null. On a server in use that is odd.
- Change every password and key that you find in there.

### Normal
Files of a few hundred or thousand lines, dull and full of spelling mistakes.

### Stop
- Let programs ask for the password, or read it from a file that only you can open.
- Type a space first, if HISTCONTROL is set to ignore such lines.
- Do not use this as your record. Turn on auditing, which the user cannot wipe.

### Find
Linux | ~/.bash_history or ~/.zsh_history | Linux | path | Written when the shell closes, so the latest commands may be missing.
Windows | %APPDATA%\Microsoft\Windows\PowerShell\PSReadLine\ConsoleHost_history.txt | Windows | path | Written after each command. Lines with words like "password" are left out, but not all secrets have such a word beside them.
Other programs | ~/.mysql_history, ~/.psql_history, ~/.python_history | Linux | path | Each remembers in a file of its own.
