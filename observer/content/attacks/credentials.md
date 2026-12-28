# Passwords, logins and identity

reviewed: 2026-12-23

## kerberoasting
was: tech-t1558-003
attack: T1558.003
tools: *Rubeus, Impacket GetUserSPNs
events: evt-4769, evt-4624, evt-kdc-201
links: service-kerberos, attack-as-rep-roasting, attack-silver-ticket
source: MITRE ATT&CK, Kerberoasting | https://attack.mitre.org/techniques/T1558/003/
source: Microsoft, guidance on Kerberoasting | https://www.microsoft.com/en-us/security/blog/2024/10/11/microsofts-guidance-to-help-mitigate-kerberoasting/
source: Microsoft, RC4 and Kerberos in 2026 | https://support.microsoft.com/kb/5073381
source: Microsoft, event 4769 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769
source: ADSecurity, a decoy service account | https://adsecurity.org/?p=3513

An attacker with any login asks the domain for a ticket to a service, then cracks that ticket on their own computer to learn the service account's password.

It takes one ordinary login and free tools. Service accounts often have old, weak passwords and more rights than a person does, so one cracked ticket can open a lot of doors.

### Steps
who: me = Attacker | signed in as j.smith | laptop
who: dc = Domain controller | hands out tickets | key
who: sql = SQL server | runs as svc_sql | server

me > dc: Which accounts run services?
Any signed-in user may ask the directory this. The answer lists every account that has a service name (SPN).
quiet: The Security log does not record directory searches by default. An identity tool such as Defender for Identity can spot them.

me > dc: A ticket for svc_sql, please
This is an everyday request. The domain controller does not ask whether j.smith has any business with that service.
log: dc | Security log, event 4769
Account Name = j.smith@CORP.EXAMPLE
Service Name = svc_sql ! A user account, not a computer. Computer names end in $.
Client Address = ::ffff:10.0.4.23
Ticket Encryption Type = 0x17 ! RC4, the quickest to crack. 0x11 and 0x12 are AES.
then: One of these is normal. Many of them, for different services within minutes, is the giveaway.

dc > me: Here is your ticket
Part of the ticket is locked with a key made from svc_sql's password. That is all the attacker needs.
quiet: The reply belongs to the same event. Nothing new is written down.

me > me: Guess the password, offline
The attacker tries passwords on their own computer until one of them opens the ticket.
quiet: There are no failed logins and no lockouts, because the guesses never touch your network.
tries: Password1, Summer2025, Welcome123, SqlServer!, Company2019

me > sql: Sign in as svc_sql
The password is the real one, so the login simply works.
log: sql | Security log, event 4624
Logon Type = 3
Account Name = svc_sql
Source Network Address = 10.0.4.23 ! A laptop. This account should only come from its own servers.
then: To the server, this looks like any other login. The address is what gives it away.

### Check
- Count how many different services each account asks for in event 4769. More than a handful within ten minutes deserves a look.
- Look at the encryption type. RC4 (0x17) should be rare on a domain with the April 2026 updates, but AES tickets can be cracked too.
- Follow the service accounts that were asked for. Look for a login from a computer they never use.

### Normal
Scanners, management tools and busy servers ask for many tickets all day, and some old equipment still needs RC4. Learn which accounts do this, then look at the rest.

### Stop
- Use group managed service accounts. Windows gives them a random password of 120 characters and changes it for you.
- Where you cannot, set a random password of 25 characters or more.
- Set up a decoy: an account with a service name that nothing uses. Any request for its ticket is an alarm.

### Find
Requests for tickets | Security log, event 4769 | Windows | log | On every domain controller. It needs Audit Kerberos Service Ticket Operations turned on.
Accounts that can be roasted | Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties ServicePrincipalName, PasswordLastSet | Windows | command | Start with the oldest passwords.

## as-rep-roasting
attack: T1558.004
tools: Rubeus, Impacket GetNPUsers
events: evt-4768, evt-4624, evt-4738
links: service-kerberos, attack-kerberoasting
source: MITRE ATT&CK, AS-REP Roasting | https://attack.mitre.org/techniques/T1558/004/
source: Microsoft, event 4768 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4768
source: Rubeus, asreproast | https://github.com/GhostPack/Rubeus#asreproast

Some accounts have a safety check switched off, called Kerberos pre-authentication. For those, anyone can ask the domain for a reply locked with the account's password, then guess that password at home.

The attacker needs no password to begin with, only the account's name. One old setting, often left over from a forgotten system, is enough.

### Steps
who: me = Attacker | no password yet | laptop
who: dc = Domain controller | hands out tickets | key
who: app = File server | where svc_scan works | server

me > dc: Hello, I am svc_scan
A normal account must first prove it knows its password. This one has been told not to bother.
log: dc | Security log, event 4768
Account Name = svc_scan
Client Address = ::ffff:10.0.4.31
Ticket Encryption Type = 0x17 ! RC4. Attack tools ask for it because it is quick to crack.
Pre-Authentication Type = 0 ! Zero means no proof was asked for.
then: Every sign-in by this account looks like this, so look at the address and the encryption too.

dc > me: Here is your sign-in ticket
Part of the reply is locked with a key made from svc_scan's password.
quiet: The answer is covered by the event above.

me > me: Guess the password at home
Each guess is tested against the locked part of the reply, as fast as the attacker's computer allows.
quiet: The domain never sees the guesses, so nothing fails and nothing locks.
tries: Scanner1, Backup2019, Printer!, Office2020

me > app: Sign in as svc_scan
The right password was found, so the server lets them in.
log: app | Security log, event 4624
Logon Type = 3
Account Name = svc_scan
Source Network Address = 10.0.4.31 ! The same address that asked for the ticket.

### Check
- List every account with pre-authentication switched off. There should be none, or a handful you can explain.
- Search event 4768 for Pre-Authentication Type 0, and note which addresses are asking.
- For each account that was asked for, look at what it signed in to over the next few days.

### Normal
A few old systems, mostly on Unix, cannot do pre-authentication. They always ask from the same address, for the same account.

### Stop
- Turn pre-authentication back on. In the account's options, untick "Do not require Kerberos preauthentication".
- If one account truly needs it off, give it a long random password and very few rights.

### Find
Accounts at risk | Get-ADUser -Filter 'DoesNotRequirePreAuth -eq $true' -Properties DoesNotRequirePreAuth, PasswordLastSet | Windows | command | Run this first. It is the whole list of targets.
Sign-in ticket requests | Security log, event 4768 | Windows | log | Kept by each domain controller, so collect from all of them.

## brute-force-and-password-guessing
was: tech-t1110, tech-t1110-001
attack: T1110.001
tools: Hydra, NetExec
events: evt-4625, evt-4740, evt-4624, evt-4771
links: attack-password-spraying, attack-credential-stuffing, service-rdp, service-ssh
source: MITRE ATT&CK, Password Guessing | https://attack.mitre.org/techniques/T1110/001/
source: Microsoft, event 4625 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625
source: NCSC, password advice | https://www.ncsc.gov.uk/collection/passwords/updating-your-approach

The attacker picks one account and tries password after password until one works.

It is noisy but needs no skill. It works on remote desktop, SSH, VPNs and web logins left open to the internet, above all where nothing slows the guessing down.

### Steps
who: me = Attacker | on the internet | laptop
who: srv = Server | remote desktop is open | server

me > srv: Is remote desktop open?
A quick look shows a sign-in screen that anyone in the world can reach.
quiet: The Security log only starts once someone tries to sign in. The firewall may have kept the connection.

me > srv: Guess, and guess again
A tool works through a list of common passwords for one account, hundreds a minute.
log: srv | Security log, event 4625
Account Name = administrator
Failure Reason = Unknown user name or bad password.
Sub Status = 0xC000006A ! The name is right and the password is wrong. 0xC0000064 means the name does not exist.
Logon Type = 3 ! Remote desktop with Network Level Authentication shows as 3, not 10.
Source Network Address = 203.0.113.77
then: One of these is a typing mistake. Five hundred is a tool.
tries: 123456, Password1, Admin2024, Welcome1, Qwerty123

srv > srv: The account may lock
If a lockout rule is set, the account closes for a while. That stops the attacker, and the owner too.
log: srv | Security log, event 4740
Account Name = administrator
Caller Computer Name = KALI ! The name the attacker's computer gave.

me > srv: One of them works
The login that follows hundreds of failures is the one that matters.
log: srv | Security log, event 4624
Account Name = administrator
Logon Type = 10
Source Network Address = 203.0.113.77 ! The address that was failing a minute ago.

### Check
- Group failures by address and by account. Many tries at one account is guessing.
- Look for a success from the same address after the failures. If there is one, treat the account as taken.
- Read the Sub Status. A run of 0xC0000064 means they are still hunting for real names.

### Normal
A phone or a scheduled job with an old password can fail thousands of times a day. It comes from inside, always for the same person, and never succeeds.

### Stop
- Take remote desktop and SSH off the internet. Put them behind a VPN that asks for a second factor.
- Slow down repeated failures. The NCSC prefers a growing delay to a hard lockout, as lockouts shut out real people.
- Ban common passwords, and turn on multi-factor authentication wherever a login can be reached from outside.

### Find
Failed logins | Security log, event 4625 | Windows | log | On the computer that was tried, not the domain controller.
Failed logins | /var/log/auth.log | Linux | log | Debian and Ubuntu. Red Hat uses /var/log/secure.
Lockout rules | net accounts /domain | Windows | command | Shows how many failures lock an account, and for how long.

## password-spraying
was: tech-t1110-003
attack: T1110.003
tools: *NetExec, Kerbrute
events: evt-4771, evt-4768, evt-4625, evt-4740, evt-4776, evt-adfs-1200, evt-sql-18456
links: attack-brute-force-and-password-guessing, service-kerberos, service-ldap
source: MITRE ATT&CK, Password Spraying | https://attack.mitre.org/techniques/T1110/003/
source: Microsoft, event 4771 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4771
source: Microsoft, password spray playbook | https://learn.microsoft.com/en-us/security/operations/incident-response-playbook-password-spray
source: Microsoft, banned passwords | https://learn.microsoft.com/en-us/entra/identity/authentication/concept-password-ban-bad

Instead of many passwords on one account, the attacker tries one common password on every account, then waits before trying the next.

Each person sees a single failure, so nothing locks. In a company of a thousand people, somebody is usually using the season and the year.

### Steps
who: me = Attacker | has a list of names | laptop
who: dc = Domain controller | checks passwords | key
who: vpn = VPN | the way in | shield

me > me: Make a list of names
Names come from the website and social media, and one leaked email shows how addresses are built.
quiet: All of this happens on public sites.

me > dc: Try "Winter2026!" on everyone
One guess each, for every name on the list, then a pause of an hour.
log: dc | Security log, event 4771
Account Name = a.khan
Client Address = ::ffff:10.0.4.60 ! The same address for every name.
Failure Code = 0x18 ! Wrong password. 0x12 would be a locked or disabled account.
Pre-Authentication Type = 2
then: One line per person, all within a minute or two. Over NTLM or a web login you would see event 4625 or a failed cloud sign-in instead.
tries: Winter2026!, December2026, Welcome1!

dc > me: r.lopez, come in
Out of a thousand people, one was using that password.
log: dc | Security log, event 4768
Account Name = r.lopez ! The first success from an address that has just failed for everybody else.
Client Address = ::ffff:10.0.4.60
Result Code = 0x0

me > vpn: Sign in as r.lopez
Now it is an ordinary login by a real member of staff.
quiet: Your VPN's own log has it. What it records depends on the make.

### Check
- Count different accounts per address, not failures per account. Twenty names from one address in ten minutes is a spray.
- Find anyone who signed in from that address afterwards, and reset them first.
- Look back over weeks. A careful attacker tries one password a day.

### Normal
A shared office address or a VPN gateway fails for many people on a Monday morning. Those failures are spread out, and most people get in on the second try.

### Stop
- Turn on multi-factor authentication, so a guessed password is not enough.
- Block season, year and company-name passwords with a banned list. Entra Password Protection can do this for your own domain too.

### Find
Wrong passwords over Kerberos | Security log, event 4771 | Windows | log | Domain controllers only. Turn on failure auditing for the Kerberos Authentication Service.
Cloud sign-ins | SigninLogs | Entra ID | log | ResultType 50126 is a wrong name or password.

## credential-stuffing
was: tech-t1110-004
attack: T1110.004
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-password-spraying, attack-brute-force-and-password-guessing, service-oauth-2-and-openid-connect
source: MITRE ATT&CK, Credential Stuffing | https://attack.mitre.org/techniques/T1110/004/
source: OWASP, Credential Stuffing Prevention | https://cheatsheetseries.owasp.org/cheatsheets/Credential_Stuffing_Prevention_Cheat_Sheet.html
source: Microsoft, sign-in error codes | https://learn.microsoft.com/en-us/entra/identity-platform/reference-error-codes

A shop or a game leaks its users' passwords. Attackers take that list and try each name and password, once, on other sites.

People use the same password in many places. Nothing is guessed here, so the password rules on your own site do not help.

### Steps
who: leak = Another site | leaked its passwords | db
who: bot = Attacker's bots | hundreds of addresses | cloud
who: login = Your login | staff use it | lock

leak > bot: A list of names and passwords
Lists of millions are sold, swapped or simply posted.
quiet: It happened to somebody else. Services such as Have I Been Pwned can tell you which addresses are in known leaks.

bot > login: Try each pair once
Requests are spread over many addresses, often home connections, so that no single one looks busy.
log: login | Sign-in log | in Entra ID
UserPrincipalName = m.ortiz@corp.example
ResultType = 50126 ! Wrong name or password. 50034 means there is no such account.
IPAddress = 198.51.100.23
UserAgent = python-requests/2.32 ! A script. Careful attackers copy a real browser.
then: Many names you have never had (50034) is the mark of a list made elsewhere.

bot > login: One pair fits
This person used the same password on both sites. Success comes on the first try.
log: login | Sign-in log | in Entra ID
UserPrincipalName = s.patel@corp.example
ResultType = 0
AuthenticationRequirement = singleFactorAuthentication ! Nothing else was asked for.

bot > bot: Sell it, or use it
Working logins are collected and sold, sometimes weeks before anyone uses them.
quiet: The account goes quiet. The next sign-in may come from a different country.

### Check
- Look at failures across the whole site, not per address. A jump in failures with almost no repeats is the sign.
- Compare 50034 with 50126. Lots of unknown names means the list is not yours.
- Reset every account that got in during the burst, even if nothing else happened.

### Normal
A new app release or an expired password causes a burst of failures too. Those are real names, they try more than once, and their browsers match.

### Stop
- Ask for a second factor. OWASP calls it by far the best defence against this.
- Check new passwords against known leaks, and refuse the ones on the list.
- Give staff a password manager, so that using a different password everywhere costs them nothing.

### Find
Cloud sign-ins | SigninLogs | Entra ID | log | Group by ResultType, then by hour.
Your own web login | Web server access log | Any | log | Count requests to the login page, and the share that succeed.

## phishing
attack: T1566, T1566.002
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-spearphishing, attack-adversary-in-the-middle-phishing-and-cookie-theft, attack-business-email-compromise, service-smtp
source: MITRE ATT&CK, Phishing | https://attack.mitre.org/techniques/T1566/
source: NCSC, phishing defences | https://www.ncsc.gov.uk/guidance/phishing
source: Microsoft, email events | https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-emailevents-table
source: Microsoft, link clicks | https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-urlclickevents-table
source: Microsoft, phishing playbook | https://learn.microsoft.com/en-us/security/operations/incident-response-playbook-phishing

A message pretends to be from someone you trust and asks you to click, sign in or open something. The same message goes to thousands of people.

It goes round every technical defence by asking a person for help. A few clicks in a thousand are enough, and the first often comes within minutes.

### Steps
who: me = Attacker | sends the same mail to all | mail
who: box = Mailbox | r.lopez at work | user
who: fake = Fake sign-in page | looks like the real one | globe
who: real = Real account | email and files | cloud

me > box: "Your password expires today"
The message copies a brand people know, and puts them in a hurry.
log: box | EmailEvents table | in Defender XDR
SenderFromAddress = it-support@corp-helpdesk.example ! Close to the real name, but not it.
RecipientEmailAddress = r.lopez@corp.example
Subject = Your password expires today
DeliveryAction = Delivered
UrlCount = 1
then: Search for the same subject and sender to see who else got it.

box > fake: Click the link
The page is a copy of the company's sign-in screen.
log: box | UrlClickEvents table | in Defender XDR
AccountUpn = r.lopez@corp.example
Url = https://corp-login.example/expired
ActionType = ClickAllowed ! The filter let it through. ClickBlocked means it did not.

fake > me: Type the password
Whatever is typed is sent to the attacker, and the page then forwards to the real site, so it feels like a small glitch.
quiet: This happens on a site you do not run. Your web proxy sees the visit but not what was typed.

me > real: Sign in with it
If the password is all it takes, the account now belongs to the attacker as well.
log: real | Sign-in log | in Entra ID
UserPrincipalName = r.lopez@corp.example
IPAddress = 198.51.100.140 ! A new address, minutes after the click.
ResultType = 0

### Check
- Find everyone who received it, then everyone who clicked. Those are two lists, and the second needs calling.
- For each click, look at that person's sign-ins over the next hour.
- Take the message out of every mailbox, and block the site for the rest.

### Normal
Newsletters, surveys and parcel notices also come from odd-looking senders with long links. A real one does not lead to a page asking for your work password.

### Stop
- Use sign-in methods that cannot be typed into a fake page, such as passkeys or security keys.
- Make reporting easy, thank people for it, and never punish a click. Early reports are how you find the rest.
- Set up SPF, DKIM and DMARC, so nobody can send as your exact domain.

### Find
Who received it | EmailEvents | Microsoft 365 | log | Defender for Office 365, in advanced hunting.
Who clicked | UrlClickEvents | Microsoft 365 | log | Only holds clicks that Safe Links checked.
The message itself | The email's full headers | Any | store | Read the Authentication-Results line for SPF, DKIM and DMARC.

## spearphishing
attack: T1566.001, T1566.002
events: sysmon-1, sysmon-3
links: attack-phishing, attack-malicious-documents-and-macros, attack-business-email-compromise
source: MITRE ATT&CK, Spearphishing Attachment | https://attack.mitre.org/techniques/T1566/001/
source: Microsoft, email events | https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-emailevents-table
source: Microsoft, macros from the internet are blocked | https://learn.microsoft.com/en-us/microsoft-365-apps/security/internet-macros-blocked
source: Microsoft, attack surface reduction rules | https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference

Phishing written for one person. The attacker has read about you, and the message fits your job, your colleagues and what you are working on this week.

There is no mass mailing for a filter to notice, and the usual warning signs, such as bad spelling or a stranger's name, are missing.

### Steps
who: me = Attacker | has done some reading | laptop
who: box = Finance manager | expects an invoice | mail
who: pc = Their laptop | opens the file | laptop
who: c2 = Attacker's server | waits for a call | server

me > me: Learn about the target
Job adverts, company news and social media say who pays suppliers, and which ones.
quiet: Reading public pages leaves nothing on your side.

me > box: "Invoice 4471, as we discussed"
The message names a real supplier. Sometimes it comes from that supplier's own mailbox, taken over earlier.
log: box | EmailEvents table | in Defender XDR
SenderFromAddress = accounts@supplier-uk.example ! The real supplier is supplier.example.
RecipientEmailAddress = j.lee@corp.example
AttachmentCount = 1
then: Only one person received it, so counting copies will not find it.

box > pc: Open the invoice
The file asks to be allowed to run something, "to show the content".
log: pc | Sysmon log, event 1
Image = C:\Windows\System32\mshta.exe ! Runs web pages as programs. An invoice has no use for it.
ParentImage = C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE ! Word started it.
User = CORP\j.lee

pc > c2: Report for duty
A small program calls out, and the attacker now has a foothold on that laptop.
log: pc | Sysmon log, event 3
Image = C:\Windows\System32\mshta.exe
DestinationIp = 203.0.113.19
DestinationPort = 443

### Check
- Compare the sender's domain letter by letter with the one you usually deal with.
- Look for Office, a PDF reader or an archive tool starting another program just after the message was opened.
- Ask who else in that person's team, or at that supplier, has had something similar.

### Normal
Real suppliers do change addresses and send odd files. Ring them on a number you already had, not the one in the message.

### Stop
- Keep Office's block on macros from the internet switched on, and do not let people work round it.
- Turn on the attack surface reduction rules that stop Office starting other programs.
- Mark mail from outside clearly, and agree a second way to confirm anything about money.

### Find
Programs started by Office | Sysmon log, event 1 | Windows | log | ParentImage ends in WINWORD.EXE, EXCEL.EXE or OUTLOOK.EXE.
Files people opened from mail | %LOCALAPPDATA%\Microsoft\Windows\INetCache\Content.Outlook | Windows | path | Where classic Outlook puts attachments that are opened straight from a message.

## adversary-in-the-middle-phishing-and-cookie-theft
attack: T1557, T1539, T1566.002
tools: Evilginx, Modlishka
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, ref-cloud-saas-email-saas-audit-and-session-investigation
links: attack-phishing, attack-session-hijacking, artefact-browser-cookies-and-session-stores
source: Microsoft, from cookie theft to email fraud | https://www.microsoft.com/en-us/security/blog/2022/07/12/from-cookie-theft-to-bec-attackers-use-aitm-phishing-sites-as-entry-point-to-further-financial-fraud/
source: MITRE ATT&CK, Steal Web Session Cookie | https://attack.mitre.org/techniques/T1539/
source: Microsoft, sign-in log columns | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs
source: Microsoft, authentication strengths | https://learn.microsoft.com/en-us/entra/identity/authentication/concept-authentication-strengths

The fake page is not a copy. It passes everything to the real site and back, so the victim truly signs in, second factor and all, while the attacker keeps the cookie that proves it.

It beats most kinds of multi-factor authentication. Codes, texts and app prompts are all passed along, and the stolen cookie works without any of them.

### Steps
who: you = r.lopez | clicks a link | user
who: mid = Attacker's site | sits in between | server
who: real = Microsoft 365 | the real sign-in | cloud

you > mid: Open the sign-in page
It looks right because it is the real page, relayed line by line. Only the address is wrong.
quiet: Your proxy may have the site's name. Entra ID has seen nothing yet.

mid > real: Password and code, passed on
The victim types a password and approves the prompt. Both go straight through to the real site.
log: real | Sign-in log | in Entra ID
UserPrincipalName = r.lopez@corp.example
IPAddress = 203.0.113.88 ! The attacker's server, not the office. Often a hosting company.
AuthenticationRequirement = multiFactorAuthentication ! It was asked for, and passed.
ResultType = 0

real > mid: Signed in, here is a cookie
The cookie says "this browser has already proved who it is". The attacker's site keeps it.
quiet: Handing out a cookie is part of the same sign-in.

mid > real: Open the mailbox
The cookie is loaded into the attacker's own browser. No password, no prompt.
log: real | OfficeActivity table | in Microsoft 365
Operation = New-InboxRule ! A rule that hides replies is often the first thing they make.
UserId = r.lopez@corp.example
ClientIP = 203.0.113.88

### Check
- Look for a successful sign-in from an address that person has never used, just after they clicked a link.
- Take the SessionId from that sign-in and look for everything else done with it.
- Revoke the sessions as well as changing the password. A new password alone may leave the cookie working.

### Normal
People do sign in from hotels, trains and mobile networks. A hosting company's address is much harder to explain than another town's.

### Stop
- Require phishing-resistant sign-in: passkeys, security keys or certificates. They are tied to the real site's address, so a relay gets nothing.
- Only accept sign-ins from managed devices for email and files.
- Shorten how long a session lasts on devices you do not manage.

### Find
Cloud sign-ins | SigninLogs | Entra ID | log | Compare IPAddress, UserAgent and SessionId with that person's usual ones.
Mailbox rules | Get-InboxRule -Mailbox r.lopez@corp.example | Microsoft 365 | command | Look for rules that delete, move or mark as read.

## session-hijacking
attack: T1539, T1550.004, T1185
events: ref-cloud-saas-email-saas-audit-and-session-investigation
links: attack-session-fixation, attack-cross-site-scripting, attack-browser-credential-and-session-theft, artefact-browser-cookies-and-session-stores
source: MITRE ATT&CK, Web Session Cookie | https://attack.mitre.org/techniques/T1550/004/
source: OWASP, Session Management | https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
source: nginx, the access log | https://nginx.org/en/docs/http/ngx_http_log_module.html
source: Microsoft, token protection | https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-token-protection

After you sign in, a website gives your browser a session cookie so it need not ask again. Whoever holds that cookie is you, as far as the site can tell.

Stealing it skips the password and the second factor together. It keeps working until the session ends, which on some sites is months.

### Steps
who: you = Your browser | signed in | laptop
who: site = Website | trusts the cookie | globe
who: me = Attacker | wants the cookie | server

you > site: Sign in properly
Password, second factor, all correct. The site answers with a cookie holding a long random number.
log: site | Access log | on the website
remote_addr = 192.0.2.14
request = POST /login HTTP/1.1
status = 302
http_user_agent = Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/145.0

you > me: The cookie leaks
Malware on the laptop, a bad browser extension or a flaw in the website can all copy it out.
quiet: The website cannot see this. The laptop's own security tool might.

me > site: The same cookie, somewhere else
The site sees a valid cookie and opens the account.
log: site | Access log | on the website
remote_addr = 198.51.100.9 ! A second address, in the same session.
request = GET /account/settings HTTP/1.1
status = 200
http_user_agent = Mozilla/5.0 (X11; Linux x86_64) Chrome/142.0 ! It was Firefox on Windows five minutes ago.
then: A plain access log does not name the session. Log a hash of the session number, or you cannot join these two lines up.

### Check
- Look for one session used by two browsers or two countries at the same time.
- See what was changed: email address, password, payment details, new access keys.
- End the session on the server. Signing out in one browser may not close it for the other.

### Normal
A phone moves between Wi-Fi and mobile data all day, so its address changes. Its browser does not turn into a different one.

### Stop
- Mark cookies HttpOnly, Secure and SameSite, so scripts cannot read them and they never travel unencrypted.
- Give each session a time limit, and ask again before anything important.
- Where you can, tie the session to the device. Entra ID calls this token protection.

### Find
Web requests | /var/log/nginx/access.log | Linux | log | Add a hashed session number to the log format.
Open sessions | The application's session store | Any | store | Often Redis or a database table. This is where you end one.

## browser-credential-and-session-theft
attack: T1555.003, T1539
tools: Lumma, RedLine
events: evt-4688, sysmon-1, evt-dpapi-16385
links: artefact-browser-cookies-and-session-stores, artefact-browser-password-databases, artefact-dpapi-master-keys-and-credential-blobs, attack-session-hijacking
source: MITRE ATT&CK, Credentials from Web Browsers | https://attack.mitre.org/techniques/T1555/003/
source: Google, spotting browser data theft in event logs | https://security.googleblog.com/2024/04/detecting-browser-data-theft-using.html
source: Google, app-bound encryption in Chrome | https://security.googleblog.com/2024/07/improving-security-of-chrome-cookies-on.html

A small program, called an infostealer, copies the passwords and cookies saved in your browser and sends them away. It is often over in under a minute.

One bad download hands over every site that person uses, work and home, together with sessions that are already signed in.

### Steps
who: pc = Laptop | someone ran a "free" tool | laptop
who: store = Browser's files | passwords and cookies | db
who: me = Attacker | collects the results | server

pc > pc: Run the download
It came from an advert, a fake update or a cracked program.
log: pc | Security log, event 4688
New Process Name = C:\Users\j.smith\Downloads\setup-free.exe ! Run from Downloads.
Creator Process Name = C:\Windows\explorer.exe
Account Name = j.smith

pc > store: Copy the browser's files
The files belong to j.smith, and so does the program, so Windows allows it.
quiet: Ordinary file reading is not logged. An endpoint tool can watch for programs other than the browser touching these files.

pc > pc: Unlock them
Windows holds the key and gives it to any program run by that person.
log: pc | DPAPI log, event 16385
OperationType = SPCryptUnprotect
DataDescription = Google Chrome ! This key belongs to Chrome.
CallerProcessID = 7312 ! Match it to event 4688. It should be the browser.
then: This log is off by default. Since version 127, Chrome also ties cookies to itself, so newer stealers must work harder and make more noise.

pc > me: Send it all, and vanish
A single upload carries passwords, cookies and often files from the desktop.
quiet: Your proxy or firewall may show one upload to a new site. The program often deletes itself.

### Check
- Find out what was run, and when. Everything in that browser from that moment is lost.
- End that person's sessions everywhere first, then change passwords. The cookies are the quicker way in.
- Look for sign-ins with their accounts from new places over the next weeks.

### Normal
Password managers, backup tools and a second browser importing bookmarks also open these files. They are signed programs, installed in the usual place.

### Stop
- Do not let people install software from anywhere they like.
- Turn off saving passwords in the browser, and give people a password manager.
- Keep work accounts off home computers. Many stolen work logins come from one.

### Find
Chrome's saved passwords | %LOCALAPPDATA%\Google\Chrome\User Data\Default\Login Data | Windows | path | A small database. Edge keeps the same file under Microsoft\Edge.
Chrome's cookies | %LOCALAPPDATA%\Google\Chrome\User Data\Default\Network\Cookies | Windows | path | Any program here other than the browser is suspect.
Who unlocked them | Microsoft-Windows-Crypto-DPAPI/Debug | Windows | log | Turn it on first. Google's article shows how.

## business-email-compromise
attack: T1114.003, T1564.008, T1534, T1657
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-phishing, attack-adversary-in-the-middle-phishing-and-cookie-theft, artefact-pst-ost-and-mbox-email-stores, service-smtp
source: FBI IC3, business email compromise | https://www.ic3.gov/CrimeInfo/BEC
source: Microsoft, suspicious inbox rules | https://learn.microsoft.com/en-us/defender-xdr/alert-grading-playbook-inbox-manipulation-rules
source: Microsoft, which messages were read | https://learn.microsoft.com/en-us/purview/audit-log-investigate-accounts
source: MITRE ATT&CK, Email Forwarding Rule | https://attack.mitre.org/techniques/T1114/003/
source: Microsoft, forwarding outside | https://learn.microsoft.com/en-us/defender-office-365/outbound-spam-policies-external-email-forwarding

The attacker gets into a real mailbox, reads quietly, and waits for a payment. Then they step into the conversation and ask for the money to go to a different account.

There is no malware and often no odd link. The message comes from the right person, in the right thread, on the right day.

### Steps
who: me = Attacker | has one password | laptop
who: box = r.lopez's mailbox | deals with suppliers | mail
who: pay = Customer | owes 48,000 | user

me > box: Sign in and read
They look for words such as invoice, payment and bank details, sometimes for weeks.
log: box | OfficeActivity table | in Microsoft 365
Operation = MailItemsAccessed
UserId = r.lopez@corp.example
Client_IPAddress = 198.51.100.61 ! Not where r.lopez works.

me > box: Hide the replies
A rule moves the customer's messages out of sight, so r.lopez does not see the second conversation.
log: box | OfficeActivity table | in Microsoft 365
Operation = New-InboxRule
Parameters = From: customer.example, MoveToFolder: RSS Feeds, MarkAsRead: True ! Nobody reads the RSS folder.
ClientIP = 198.51.100.61

me > pay: "Our bank details have changed"
It is sent as a reply in the real thread, with the real signature.
log: box | OfficeActivity table | in Microsoft 365
Operation = Send
UserId = r.lopez@corp.example
then: Attackers often delete it from Sent Items straight afterwards, which is logged as well.

pay > me: The money goes
Everything looks right, so the customer pays. It moves on within hours.
quiet: No log of yours shows it. You find out when the real invoice is chased.

### Check
- List that mailbox's rules and forwarding, including ones made months ago.
- Use MailItemsAccessed to see which messages were opened, so you know whom to warn.
- If money has moved, ring the bank at once. The first day matters most.

### Normal
People make plenty of rules, and assistants open their manager's mail. Rules that delete, hide or forward outside the company deserve a question.

### Stop
- Confirm any change of bank details by phone, on a number you already had. This one habit stops most of it.
- Block automatic forwarding to addresses outside the company.
- Ask for a second factor on every mailbox, and turn off old sign-in methods that cannot do it.

### Find
Mailbox activity | OfficeActivity | Microsoft 365 | log | The same records are in Purview's audit search.
Rules, including hidden ones | Get-InboxRule -Mailbox r.lopez@corp.example -IncludeHidden | Microsoft 365 | command | Some rules do not show in Outlook.
Forwarding set on the mailbox | Get-Mailbox -Filter "ForwardingSmtpAddress -ne `$null" | Microsoft 365 | command | This is separate from inbox rules, so check both.

## mfa-fatigue
attack: T1621
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-mfa-method-registration-abuse, attack-adversary-in-the-middle-phishing-and-cookie-theft
source: MITRE ATT&CK, MFA Request Generation | https://attack.mitre.org/techniques/T1621/
source: Microsoft, number matching | https://learn.microsoft.com/en-us/entra/identity/authentication/how-to-mfa-number-match
source: Microsoft, sign-in error codes | https://learn.microsoft.com/en-us/entra/identity-platform/reference-error-codes

The attacker already has the password. They sign in again and again, sending prompt after prompt to the victim's phone, until one is approved to make it stop.

It turns the second factor into a test of patience. Some attackers ring up as well, saying they are from IT and that the prompts will stop if you accept.

### Steps
who: me = Attacker | knows the password | laptop
who: idp = Sign-in service | sends the prompts | shield
who: ph = Their phone | keeps buzzing | phone

me > idp: Sign in, over and over
The password is right each time, so each try sends a prompt.
log: idp | Sign-in log | in Entra ID
UserPrincipalName = a.khan@corp.example
ResultType = 50074 ! The password was right. The second factor was not passed.
IPAddress = 203.0.113.140
then: Any of these is worth a call. It means somebody else has the password.

idp > ph: "Approve sign-in?"
It is 1am and the phone has buzzed thirty times.
quiet: The prompts are not logged one by one on your side, but the failed sign-ins above are.

ph > idp: Approve, to make it stop
In an app that only shows Approve and Deny, one tap is all it takes.
log: idp | Sign-in log | in Entra ID
UserPrincipalName = a.khan@corp.example
ResultType = 0 ! Success, straight after a run of 50074.
AuthenticationRequirement = multiFactorAuthentication
MfaDetail = Mobile app notification

me > idp: Add my own phone
Next time, the prompt will come to the attacker.
log: idp | Audit log | in Entra ID
OperationName = User registered security info ! At 1am, by someone who already had a method.
InitiatedBy = a.khan@corp.example

### Check
- Count 50074 per person per hour. More than a few is an attack or a broken app.
- Ask them, by phone, whether they were signing in. Do not use email, as the attacker may be reading it.
- Change the password first. It is already known, whatever happened to the prompts.

### Normal
Someone with a new phone, or an app that signs in by itself, can miss several prompts. It stops when they notice, and comes from their usual address.

### Stop
- Use number matching, so the person must type a number shown on the screen. Microsoft Authenticator always does this now, but check any other app you use.
- Better still, move to passkeys or security keys, which send no prompts.
- Teach one rule: if you did not start it, press deny and tell someone.

### Find
Cloud sign-ins | SigninLogs | Entra ID | log | Filter on ResultType 50074, then look for a 0.
Fraud reports | AuditLogs | Entra ID | log | People can report a prompt from the app, if you have turned that on.

## mfa-method-registration-abuse
attack: T1098.005
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-mfa-fatigue, attack-conditional-access-policy-tampering, service-oauth-2-and-openid-connect
source: MITRE ATT&CK, Device Registration | https://attack.mitre.org/techniques/T1098/005/
source: Microsoft, protect security info registration | https://learn.microsoft.com/en-us/entra/identity/conditional-access/policy-all-users-security-info-registration
source: Microsoft, audit activities | https://learn.microsoft.com/en-us/entra/identity/monitoring-health/reference-audit-activities

The attacker adds their own phone or key to someone else's account, so that from now on they can pass the second factor by themselves.

It turns one lucky sign-in into lasting access. Changing the password does not remove the extra phone.

### Steps
who: me = Attacker | signed in once | laptop
who: idp = Sign-in service | holds the methods | shield
who: mail = Email and files | what they came for | cloud

me > idp: Get in once
A stolen cookie will do, or a new starter's account that has never set up a second factor.
log: idp | Sign-in log | in Entra ID
UserPrincipalName = new.starter@corp.example
AuthenticationRequirement = singleFactorAuthentication ! Nothing was set up, so only the password was needed.
IPAddress = 198.51.100.77

me > idp: Add a phone
The security info page lets people manage their own methods, and it believes this is the owner.
log: idp | Audit log | in Entra ID
OperationName = User registered security info
InitiatedBy = new.starter@corp.example
TargetResources = new.starter@corp.example
Result = success
then: "Admin registered security info" is the same thing done by a helpdesk account. Check that the request was real.

me > mail: Come back whenever you like
Each later sign-in is complete, with a second factor that truly belongs to the attacker.
log: idp | Sign-in log | in Entra ID
AuthenticationRequirement = multiFactorAuthentication ! Passed, on the attacker's phone.
ResultType = 0
then: From here on the sign-ins look healthy. The registration was the moment to catch it.

### Check
- Look for a new method added within an hour of a sign-in from a new place.
- List the person's methods with them, and ask which phone each one is.
- After removing the extra one, end all sessions and change the password.

### Normal
New starters and new phones make these events every day. They come from the office or a known device, usually in working hours.

### Stop
- Protect the registration page itself: allow it only from a trusted place, a managed device, or with a temporary access pass.
- Tell people by email and text when a method is added to their account.

### Find
Changes to sign-in methods | AuditLogs | Entra ID | log | Filter OperationName on "registered security info".
Someone's methods today | Get-MgUserAuthenticationMethod -UserId new.starter@corp.example | Entra ID | command | Part of the Microsoft Graph PowerShell tools.

## conditional-access-policy-tampering
attack: T1556.009
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-mfa-method-registration-abuse, attack-cloud-account-takeover, service-oauth-2-and-openid-connect
source: MITRE ATT&CK, Conditional Access Policies | https://attack.mitre.org/techniques/T1556/009/
source: Microsoft, reading policy changes | https://learn.microsoft.com/en-us/entra/identity/conditional-access/troubleshoot-policy-changes-audit-log
source: Microsoft, audit activities | https://learn.microsoft.com/en-us/entra/identity/monitoring-health/reference-audit-activities

Conditional access is the set of rules that decides who may sign in, from where, and with what proof. An attacker with admin rights adds an exception for themselves.

One small edit can switch off the second factor for a single account while everyone else still sees it. Nobody is locked out, so nobody complains.

### Steps
who: me = Attacker | has an admin's session | laptop
who: rules = Access rules | who needs what | shield
who: apps = Company apps | email, files, admin | cloud

me > rules: Read the rules
Rules, groups and exceptions show which door is already half open.
quiet: Looking at settings is not written to the audit log.

me > rules: Exclude one account
The rule still says "require a second factor for all users". The exception is one line further down.
log: rules | Audit log | in Entra ID
OperationName = Update Conditional Access policy
InitiatedBy = helpdesk.admin@corp.example ! Do they normally edit policies?
TargetResources = Require MFA for all users
Result = success
then: Open modifiedProperties inside TargetResources. It holds the old and the new rule, so you can see exactly what changed.

me > apps: Sign in with only a password
The excluded account now walks straight past.
log: apps | Sign-in log | in Entra ID
UserPrincipalName = svc.sync@corp.example
AuthenticationRequirement = singleFactorAuthentication ! This account was asked for two last week.
ConditionalAccessStatus = notApplied

### Check
- Compare the old and new values, and write down who asked for the change.
- List every excluded user and group in every rule. Ask why each is there.
- Look at what else that admin did in the same session, before and after.

### Normal
Rules do change, for new apps and emergency accounts. A real change has a ticket and is made by the few people whose job it is.

### Stop
- Let as few people as possible edit these rules, and only for an hour at a time when they need to.
- Raise an alert on every change. There should be few enough to read each one.
- Keep a copy of the rules outside the system, and compare the two each night.

### Find
Changes to the rules | AuditLogs | Entra ID | log | Watch for Add, Update and Delete Conditional Access policy.
The rules today | Get-MgIdentityConditionalAccessPolicy | Entra ID | command | Save the output each week, so you can see what moved.

## oauth-consent-phishing
attack: T1528, T1566.002, T1671
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-application-token-theft, attack-phishing, service-oauth-2-and-openid-connect
source: Microsoft, protect against consent phishing | https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/protect-against-consent-phishing
source: Microsoft, app consent playbook | https://learn.microsoft.com/en-us/security/operations/incident-response-playbook-app-consent
source: MITRE ATT&CK, Steal Application Access Token | https://attack.mitre.org/techniques/T1528/
source: Microsoft, Graph activity log | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/microsoftgraphactivitylogs

A link leads to a real sign-in page that asks "Allow this app to read your mail?". The app belongs to the attacker, and pressing Accept gives it a key.

No password is stolen and the address in the browser is genuine. The app keeps its access after a password change, and it never meets a second factor.

### Steps
who: you = m.ortiz | gets a shared file link | user
who: idp = Microsoft sign-in | the real one | shield
who: app = Attacker's app | called "File Viewer" | app
who: mail = Mailbox | what the app wants | mail

you > idp: Open the shared file
The link goes to the genuine sign-in page, where the app asks for permission.
quiet: The page is real, so filters that look for fake ones see nothing wrong.

you > idp: Accept
One click lets the app read mail and stay signed in.
log: idp | Audit log | in Entra ID
OperationName = Consent to application
InitiatedBy = m.ortiz@corp.example
TargetResources = File Viewer ! A name chosen to be forgettable. Look for a missing verified publisher.
Result = success

app > idp: Swap that for a token
The app's own server collects its key. The person's browser has nothing more to do with it.
quiet: It shows as a sign-in by the app, away from the ordinary list of people's sign-ins.

app > mail: Read everything
The app asks for the mail through Microsoft's own interface, as an app is meant to.
log: mail | Graph activity log | in Microsoft 365
AppId = 5c1f0e2a-0000-4000-8000-000000000071 ! The same app that was just accepted.
RequestUri = https://graph.microsoft.com/v1.0/me/messages?$top=100
Scopes = Mail.Read offline_access ! "offline_access" lets it come back later without asking.
IPAddress = 203.0.113.33

### Check
- List who else accepted the same app. There is rarely only one.
- Read the permissions it was given. Mail, files and offline_access together deserve suspicion.
- Remove the app and its permissions. Resetting the password does not do it.

### Normal
People connect calendars, survey tools and meeting apps all the time. Those come from verified publishers, ask for little, and many colleagues use them.

### Stop
- Stop people approving apps by themselves, or limit them to verified publishers and low-risk permissions.
- Give them a quick way to ask an admin instead, or they will find a way round.

### Find
Approvals | AuditLogs | Entra ID | log | Filter OperationName on "Consent to application".
Permissions in force | Get-MgOauth2PermissionGrant -All | Entra ID | command | ConsentType "AllPrincipals" means an admin accepted for everybody.

## application-token-theft
attack: T1528, T1550.001
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: artefact-application-access-and-refresh-tokens, artefact-azure-managed-identity-access-tokens, attack-oauth-consent-phishing, attack-session-hijacking
source: MITRE ATT&CK, Steal Application Access Token | https://attack.mitre.org/techniques/T1528/
source: Microsoft, token theft playbook | https://learn.microsoft.com/en-us/security/operations/token-theft-playbook
source: Microsoft, Graph activity log | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/microsoftgraphactivitylogs
source: Microsoft, continuous access evaluation | https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-continuous-access-evaluation

Apps and scripts carry tokens: strings that say "I am allowed in". The attacker finds one in a file, a log or a program's memory and uses it as it is.

A token already carries the approval, so no password or second factor is needed. Tokens that can renew themselves can last for months.

### Steps
who: dev = Developer's laptop | a token is in a file | laptop
who: me = Attacker | copies it | user
who: api = Cloud service | trusts the token | cloud

me > dev: Look in the usual files
Command line tools keep tokens in the user's own folder so that people need not sign in every time.
quiet: Reading a file leaves nothing behind unless you audit that folder.

me > api: Use the token
The request carries the token and nothing else. The service checks the signature and says yes.
log: api | Graph activity log | in Microsoft 365
UserId = 7e2d0000-0000-4000-8000-00000000004b
UserAgent = curl/8.11 ! This token was issued to a desktop app.
IPAddress = 198.51.100.200 ! Not where the token was issued.
RequestUri = https://graph.microsoft.com/v1.0/users
ResponseStatusCode = 200
then: SignInActivityId ties this request back to the sign-in that made the token. Compare the two addresses.

me > api: Renew it before it runs out
A refresh token can be swapped for new access tokens again and again.
quiet: Renewals sit in the non-interactive sign-in list, which many people never open.

### Check
- Join each request to its sign-in by token, and look for ones whose address or program does not match.
- Work out what the token could reach, not what it was seen doing.
- Revoke the refresh tokens. Access tokens already handed out may work until they expire.

### Normal
Servers and cloud functions use tokens all day, from hosting addresses, with plain user agents. Their addresses and habits rarely change.

### Stop
- Keep tokens out of code, logs and chat. Give servers a managed identity instead of a file.
- Make tokens short-lived, and use services that can cancel one within minutes.
- Bind sign-in tokens to the device where that is on offer.

### Find
Requests made with tokens | MicrosoftGraphActivityLogs | Entra ID | log | Must be switched on in diagnostic settings.
Silent renewals | AADNonInteractiveUserSignInLogs | Entra ID | log | Far busier than the ordinary sign-in list.
Azure tools on a laptop | %USERPROFILE%\.azure | Windows | path | Tokens from the Azure command line, protected on Windows but a plain file on Linux.
