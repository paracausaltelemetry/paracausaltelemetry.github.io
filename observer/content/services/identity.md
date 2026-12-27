# Identity

reviewed: 2026-12-24

## kerberos
ports: 88, 464
also: TGT, TGS, KDC, krbtgt, ticket granting ticket, SPN, service principal name, klist
attack: T1558, T1558.003, T1558.004, T1550.003
events: evt-4768, evt-4769, evt-4771
links: attack-kerberoasting, attack-as-rep-roasting, attack-golden-ticket, attack-silver-ticket, artefact-kerberos-ticket-cache
source: RFC 4120, Kerberos | https://www.rfc-editor.org/rfc/rfc4120
source: Microsoft, Kerberos authentication | https://learn.microsoft.com/en-us/windows-server/security/kerberos/kerberos-authentication-overview
source: Microsoft, finding and ending the use of RC4 | https://learn.microsoft.com/en-us/windows-server/security/kerberos/detect-remediate-rc4-kerberos
source: Microsoft, event 4769 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769
source: Microsoft, group managed service accounts | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-managed-service-accounts/group-managed-service-accounts/group-managed-service-accounts-overview

Kerberos is how computers in a Windows domain sign in to each other. You prove who you are once, then show tickets in place of your password.

Every shared folder, printer and internal website can depend on it. The tickets are locked with keys made from passwords, so a weak password behind one of them can be guessed from the ticket alone.

### Steps
who: you = Your computer | knows your password | laptop
who: dc = Domain controller | keeps everybody's keys | key
who: app = File server | file01 | server

you > dc: "I am j.smith. A ticket, please"
Your computer locks the time with a key made from your password. The password itself never leaves.
log: dc | Security log, event 4768 | on the domain controller
Account Name = j.smith
Client Address = ::ffff:10.0.4.12
Pre-Authentication Type = 2 ~ 0 ! No proof was asked for. This account has the check turned off, so anybody can ask for its ticket.
Ticket Encryption Type = 0x12 ~ 0x17 ! RC4, an old and weak lock. Modern computers ask for AES, which is 0x12.

you > dc: "And one for the file server"
You show the first ticket and get a second, which only the file server can open.
log: dc | Security log, event 4769 | on the domain controller
Account Name = j.smith@CORP.EXAMPLE
Service Name = FILE01$ ~ svc_sql ! An account with a password that a person chose. Its ticket can be taken away and guessed at.
Ticket Encryption Type = 0x12 ~ 0x17 ! Tools ask for this one, as it is the quickest to guess.
then: One of these is ordinary. Forty in a minute, all for different service accounts, is somebody collecting them.

you > app: "Here is my ticket"
The file server opens it with its own key and lets you in. It does not have to ask anybody.
log: app | Security log, event 4624 | on the file server
Logon Type = 3
Account Name = j.smith ~ Administrator ! No domain controller gave out a ticket for this. Somebody made their own.
Authentication Package = Kerberos

### Check
- Search event 4769 for 0x17, and ask the owner of each service why it still needs RC4.
- Run setspn to list the service accounts, and look at how old each password is.
- When a sign-in looks wrong, look for its 4768 and 4769 on every domain controller, not only on one.

### Normal
A burst of tickets each morning, then a new one whenever somebody opens something. Computer accounts, whose names end in $, ask more often than people do.

### Stop
- Let Windows look after the passwords of service accounts, using group managed service accounts.
- Turn off RC4 once nothing needs it.
- Keep every clock within five minutes of the others, or tickets are refused.

### Find
Tickets on this computer | klist | Windows | command | Shows what each ticket is for, and how it is locked.
Accounts that run services | setspn -Q */* | Windows | command | Anybody in the domain can run this, which is why tools do.
Its settings on Linux | /etc/krb5.conf | Linux | path | Names the domain, and who hands out its tickets.
Its key on Linux | /etc/krb5.keytab | Linux | path | Works like a saved password. Only root should be able to read it.

## ldap
ports: 389, 636
also: LDAPS, Active Directory, directory service, OpenLDAP, LDAP signing
attack: T1087.002, T1018, T1482
events: ref-network-telemetry-zeek, evt-4662, evt-ldap-2889, evt-ldap-1644
links: attack-port-scanning-and-service-discovery, attack-ntlm-relay, service-global-catalog
source: RFC 4511, LDAP | https://www.rfc-editor.org/rfc/rfc4511
source: RFC 4513, signing in to LDAP | https://www.rfc-editor.org/rfc/rfc4513
source: Microsoft, LDAP signing | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/ldap-signing
source: Microsoft, finding unsigned sign-ins | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/enable-ldap-signing-in-windows-server
source: Zeek, the LDAP logs | https://docs.zeek.org/en/master/scripts/base/protocols/ldap/main.zeek.html

LDAP is how programs look things up in a company's directory: who works here, which groups they are in, which computers exist.

In a Windows domain that directory is Active Directory, and anybody with an account may read most of it. An attacker uses it as a map. Whoever can write to it can give themselves more rights.

### Steps
who: app = Printer | looks up email addresses | gear
who: dc = Domain controller | holds the directory | db

app > dc: "I am svc_scan, here is my password"
This is called a bind. The simple kind sends the password as it is, so it needs encryption around it.
log: dc | Zeek ldap.log | on your network
id.resp_p = 389
opcode = bind SASL ~ bind simple ! The password crossed the network in plain text. Anybody listening has it now.
result = success

app > dc: "Find j.smith"
A search says where to start, how deep to go, and what to match.
log: dc | Zeek ldap_search.log | on your network
base_object = DC=corp,DC=example
filter = (sAMAccountName=j.smith) ~ (objectClass=*) ! "Everything you have." A printer looks for one person at a time.
result_count = 1 ~ 18442 ! The whole directory has just been copied.

dc > app: "Here is what I have"
The answer can hold group names, last sign-in times and notes that somebody typed in years ago.
quiet: Windows does not write down what was read. ~ Windows still writes nothing by itself. A decoy account with auditing on it leaves event 4662 when it is read, and no honest program ever reads it.

### Check
- Look for event 2889 in the Directory Service log. It names each device that signs in without protection, once you have turned that logging on.
- Read the description field of every account. Passwords are often left there.
- Find out which programs search for everything. Backup and inventory tools do, and a laptop should not.

### Normal
Constant small lookups from every computer, mail server and door system. A few known servers make large searches on a timetable.

### Stop
- Ask for signing on every domain controller. Windows Server 2025 does so in a new domain, and older versions do not.
- Move simple sign-ins to port 636, or to StartTLS, so that the password is encrypted.
- Give each device an account of its own that can only read what it needs.

### Find
The directory on Windows | %SystemRoot%\NTDS\ntds.dit | Windows | path | The database itself. It holds every password hash in the domain.
Unprotected sign-ins | Directory Service log, events 2887 and 2889 | Windows | log | 2887 is a daily count, and 2889 names the device and the account.
The settings on Linux | /etc/ldap/slapd.d/ or /etc/openldap/slapd.d/ | Linux | path | For OpenLDAP. Who may read what is written in here.

## global-catalog
ports: 3268, 3269
also: GC, forest search
attack: T1087.002, T1482
events: ref-network-telemetry-zeek
links: service-ldap, attack-port-scanning-and-service-discovery, attack-domain-trust-abuse
source: Microsoft, global catalog | https://learn.microsoft.com/en-us/windows/win32/ad/global-catalog
source: Microsoft, where to place them | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/planning-global-catalog-server-placement
source: Microsoft, service and port list | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements
source: Zeek, the LDAP logs | https://docs.zeek.org/en/master/scripts/base/protocols/ldap/main.zeek.html

The global catalog is a short index of everything in a group of Windows domains, called a forest. It knows each person and computer, but only a few facts about each.

It saves asking every domain in turn. For an attacker the saving is the same: one search on this port covers companies, countries and test systems that share the forest.

### Steps
who: you = Mail program | needs an address | laptop
who: gc = Global catalog | a domain controller | db
who: far = Another domain | same forest | server

you > gc: Where is the global catalog?
Domain computers find it by asking DNS for a name that begins with _gc.
log: gc | Zeek dns.log | on your network
query = _gc._tcp.corp.example
qtype_name = SRV

you > gc: "Find Lopez, anywhere"
It is ordinary LDAP, on a port of its own.
log: gc | Zeek ldap_search.log | on your network
id.resp_p = 3268
filter = (sn=Lopez) ~ (servicePrincipalName=*) ! A list of every service account in every domain, which is a shopping list for Kerberoasting.
result_count = 3 ~ 1290 ! Far more than a person can use.

you > far: "Tell me the rest"
The index has only the common facts. For anything else you go to the domain that owns the account.
log: far | Zeek ldap.log | on your network
id.resp_p = 389
opcode = bind SASL
id.orig_h = 10.0.4.12 ~ 10.0.7.30 ! One desk computer, now signing in to a domain it has never used before.

### Check
- List the computers that use 3268 in a normal week. Mail servers and domain controllers should make up most of it.
- See whether one address went to several domains within a few minutes of a large search.
- Ask whether each domain in the forest should still be there. A forgotten test domain is an easy way in.

### Normal
Mail systems, address books and sign-ins that need group membership from other domains. In a company with only one domain, every domain controller usually does this job.

### Stop
- Let only the networks that need it reach 3268 and 3269.
- Give risky or bought-in systems a forest of their own, because a domain is not a wall.

### Find
Which servers do it | nltest /dsgetdc:corp.example /GC | Windows | command | Finds the nearest one.
All of them | Get-ADForest, then GlobalCatalogs | Windows | command | Needs the Active Directory module for PowerShell.

## active-directory-web-services
ports: 9389
also: ADWS, Get-ADUser, SOAPHound, SoaPy
attack: T1087.002, T1018
events: ref-network-telemetry-zeek, ref-windows-powershell-for-defenders, evt-ldap-1644
links: service-ldap, attack-port-scanning-and-service-discovery, attack-kerberos-delegation-abuse
source: Microsoft, service and port list | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements
source: IBM X-Force, searching a domain through ADWS | https://www.ibm.com/think/x-force/stealthy-enumeration-of-active-directory-environments-through-adws
source: Microsoft, finding heavy searches with event 1644 | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/event1644reader-analyze-ldap-query-performance

This is a second door to Active Directory, made for administrators. PowerShell commands such as Get-ADUser go through it, and so does the Administrative Center.

It is on by default on every domain controller. Your request goes to a program on the server, which asks the directory for you, so tools that only watch LDAP miss the person behind it.

### Steps
who: you = Administrator | runs Get-ADUser | laptop
who: web = ADWS | on the domain controller | app
who: dc = The directory | same server | db

you > web: "Get-ADUser j.smith"
The question travels as an encrypted web message.
log: web | Zeek conn.log | on your network
id.orig_h = 10.0.9.5 ~ 10.0.4.12 ! An ordinary desk computer. Only administrators have the tools that use this port.
id.resp_p = 9389
resp_bytes = 6120 ~ 48211930 ! Forty-eight megabytes is not one user. It is all of them.

web > dc: Ask the directory
ADWS turns it into an LDAP search, and runs it with your rights.
log: dc | Directory Service log, event 1644 | on the domain controller
Client = 127.0.0.1:50122
Filter = (sAMAccountName=j.smith) ~ (objectClass=*) ! Everything, in one go.
then: The address is the server's own, so match the time with the connection on port 9389. This event is off until you turn it on.

web > you: "Here is the answer"
It comes back over the same connection, and PowerShell turns it into a table.
quiet: Nothing more is recorded. ~ Nothing more is recorded, though the same door can also write. Look for changes to accounts at the same time.

### Check
- Make a list of who connects to 9389. It should be short, and you should know every name on it.
- If the computer asking runs Linux, treat it as an attack until somebody explains it.
- Match a large answer with any new or changed account in the hour that follows.

### Normal
A few administrators and one or two scheduled scripts, always from the same machines. Most computers never touch it.

### Stop
- Let only administrators' computers reach port 9389, using the firewall on each domain controller.
- Put auditing on a decoy account, as ADWS reads leave the same trace on it as any other.

### Find
The service | Get-Service ADWS | Windows | command | It should be running on domain controllers and nowhere else.
Its settings | %SystemRoot%\ADWS\Microsoft.ActiveDirectory.WebServices.exe.config | Windows | path | The limits on how much one request may ask for.

## active-directory-certificate-services
ports: 80, 135, 443, 445, 49152-65535
also: AD CS, ADCS, PKI, certificate authority, enrolment, ESC1, ESC8
attack: T1649, T1557.001
events: evt-4768, evt-4769, evt-4886
links: attack-ad-cs-certificate-abuse, attack-ntlm-relay, artefact-ad-cs-ca-private-keys-and-certificates, attack-shadow-credentials
source: Microsoft, certificate services | https://learn.microsoft.com/en-us/windows-server/identity/ad-cs/active-directory-certificate-services-overview
source: Microsoft, auditing certificate services | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-certification-services
source: Microsoft, event 4768 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4768
source: Event 4887, a certificate was issued | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4887
source: MITRE ATT&CK, stolen or forged certificates | https://attack.mitre.org/techniques/T1649/

This is a company's own office for digital identity cards. It signs certificates for websites, Wi-Fi, encrypted mail, and for people signing in.

A certificate can be used in place of a password, and goes on working after the password is changed. If the office gives out cards too freely, an ordinary user can collect one with an administrator's name on it.

### Steps
who: you = Your computer | wants a certificate | laptop
who: ca = Certificate authority | signs the requests | key
who: dc = Domain controller | trusts what it signs | server

you > ca: "Please sign one for me"
You pick a form, called a template. It says who may ask, and what the certificate is good for.
log: ca | Security log, event 4886 | on the certificate server
Requester = CORP\j.smith
Attributes = CertificateTemplate:User ~ CertificateTemplate:VPN SAN:upn=administrator ! The person asking has written in somebody else's name.

ca > you: "Signed"
If the template allows it, no person looks at the request first.
log: ca | Security log, event 4887 | on the certificate server
Requester = CORP\j.smith ~ CORP\DC01$ ! A domain controller's own account. It was probably tricked into asking, and the attacker has the result.
Request ID = 4117

you > dc: "Let me in with this"
Kerberos accepts the certificate in place of a password.
log: dc | Security log, event 4768 | on the domain controller
Account Name = j.smith ~ administrator ! Not the person who asked for a certificate a minute ago.
Certificate Issuer Name = CORP-CA
Pre-Authentication Type = 16

### Check
- Compare who asked for each certificate with the name inside it. They should match.
- List the templates where the person asking may choose the name, and where sign-in is allowed. That pair is the usual mistake.
- After an account is taken over, revoke its certificates as well as changing the password.

### Normal
Computers renew their own certificates by themselves, a few at a time. New laptops cause small bursts, and administrators' certificates are rare.

### Stop
- Turn off web enrolment, or make it use HTTPS with extended protection, as relay attacks go through it.
- Ask for a manager's approval on every template that lets people choose a name.
- Guard this server like a domain controller, because it can make any identity.

### Find
Every template | certutil -template | Windows | command | Shows what each one allows.
Issued certificates | certutil -view -restrict "Disposition=20" | Windows | command | Run it on the certificate server. 20 means issued.
Requests and answers | Security log, events 4886 to 4888 | Windows | log | Turn on "Audit Certification Services", and auditing on the CA itself.

## active-directory-federation-services
ports: 443
also: AD FS, ADFS, single sign-on, WS-Federation, claims
attack: T1606.002, T1556.007
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, evt-adfs-1200
links: attack-golden-saml, service-saml-federation, artefact-saml-oidc-signing-keys-and-federation-certificates, attack-domain-trust-abuse
source: Microsoft, AD FS overview | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/ad-fs-overview
source: Microsoft, securing AD FS | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/deployment/best-practices-securing-ad-fs
source: Microsoft, what AD FS audits | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/technical-reference/auditing-enhancements-to-ad-fs-in-windows-server
source: Microsoft, the AD FS sign-in table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/adfssigninlogs

AD FS lets people use their company password for websites that are run by somebody else, without giving that password to the website.

It signs a note that says who you are, and the website believes the signature. Whoever steals the signing key can write a note for anyone, with no password and no second factor.

### Steps
who: you = Your browser | not signed in yet | laptop
who: fs = AD FS | your company's server | key
who: app = Website | trusts AD FS | cloud

app > you: "Go and ask your company"
The website sends your browser to your company's sign-in page.
quiet: The website may note a visitor who is not signed in. AD FS has not seen you yet. ~ An attacker who has the signing key skips this step and the next one.

you > fs: "I am r.lopez, this is my password"
AD FS checks it with a domain controller, and may ask for a second factor.
log: fs | ADFSSignInLogs table | in Microsoft Sentinel
UserPrincipalName = r.lopez@corp.example
IPAddress = 203.0.113.20 ~ 198.51.100.77 ! One address, trying many people. Look for it on the failures too.
ResultType = 0
UserAgent = Mozilla/5.0 (Windows NT 10.0; Win64; x64) ~ python-requests/2.32 ! A script, not a browser.

fs > app: "This is r.lopez", signed
Your browser carries the note back to the website.
log: app | Sign-in log | in Entra ID
UserPrincipalName = r.lopez@corp.example ~ global.admin@corp.example ! If your own server has no event 1200 for this person at this time, it never signed the note.
TokenIssuerType = ADFederationServices

### Check
- For each cloud sign-in that says it came from AD FS, look for event 1200, "a token was issued", on your own server.
- See who can sign in to the AD FS servers. The list should be as short as the one for domain controllers.
- Look for new trusted websites, and for changes to the rules that fill in the note.

### Normal
Most sign-ins in the morning, from your own offices. Signing certificates renew themselves about once a year.

### Stop
- Keep the signing key in a hardware module, so that it cannot be copied.
- Put a Web Application Proxy in front, and never the AD FS server itself on the internet.
- Consider letting the cloud do the sign-in, so that there is no key of your own to steal.

### Find
Its audit events | Security log, source "AD FS Auditing" | Windows | log | 1200 is a token issued, 1202 a good password, and 1203 a wrong one.
Its problems | Applications and Services Logs, AD FS, Admin | Windows | log | On by default.
The signing certificate | Get-AdfsCertificate -CertificateType Token-Signing | Windows | command | Write down its thumbprint, so that you notice a change.
Who trusts it | Get-AdfsRelyingPartyTrust | Windows | command | Every website that believes its notes.

## oauth-2-and-openid-connect
ports: 443
also: OAuth, OIDC, access token, refresh token, PKCE, device code, consent
attack: T1528, T1550.001, T1566.002
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, ref-cloud-saas-email-saas-audit-and-session-investigation
links: attack-oauth-consent-phishing, attack-application-token-theft, artefact-application-access-and-refresh-tokens
source: RFC 6749, OAuth 2.0 | https://www.rfc-editor.org/rfc/rfc6749
source: RFC 9700, using OAuth safely | https://www.rfc-editor.org/rfc/rfc9700
source: OpenID Connect | https://openid.net/specs/openid-connect-core-1_0.html
source: Microsoft, the sign-in table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs
source: Microsoft, device code sign-in | https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-authentication-flows

OAuth lets you give an app some of your access without giving it your password. OpenID Connect adds "and this is who you are", which is how "Sign in with ..." buttons work.

The app is handed a token, and whoever holds that token is you, as far as the service can tell. Many attacks no longer steal passwords. They steal tokens, or talk people into giving them away.

### Steps
who: you = Your browser | you, signed in | laptop
who: idp = Identity provider | asks for the password | key
who: app = The app | wants to read your calendar | app

app > you: "Ask them if I may"
The app sends you to the identity provider, with a list of what it wants.
quiet: The app and the provider have not spoken to each other yet. ~ Read the list on the page. An app nobody has heard of, asking to read all of your mail, is the attack.

you > idp: "Yes, it may"
You sign in on the provider's own page, so the app never sees the password.
log: idp | Sign-in log | in Entra ID
UserPrincipalName = r.lopez@corp.example
AppDisplayName = Team Calendar ~ Mail Backup Pro ! Not on your list of approved apps.
AuthenticationProtocol = oAuth2 ~ deviceCode ! Somebody typed in a short code. If it came by email or chat, the app is on the attacker's computer.
IPAddress = 203.0.113.20 ~ 198.51.100.40 ! Not where this person works.

idp > app: A one-time code, then a token
The app swaps the code for a token that lasts about an hour, and often one that can fetch more.
quiet: The swap goes straight from the app to the provider, and shows up only as part of the sign-in. ~ The second token can keep working for weeks, even after the password is changed.

### Check
- List the apps that people have agreed to, and what each may do. Remove any that nobody uses.
- Search the sign-ins for device codes. Few companies need them at all.
- When an account is taken over, cancel its tokens and its apps, as a new password does not.

### Normal
Dozens of quiet sign-ins a day for each person, as apps renew their tokens. New apps appear now and then, usually with a project behind them.

### Stop
- Let only administrators approve an app that wants company data.
- Block device code sign-in, except for the few devices that need it.
- In your own apps, match the return address exactly and use PKCE.

### Find
Agreements | Entra ID audit log, "Consent to application" | Cloud | log | Shows who agreed, to which app.
Approved apps | Entra admin center, Enterprise applications | Cloud | setting | Open an app, then Permissions.
What a server offers | /.well-known/openid-configuration | Any | path | A public page that lists its addresses and keys.

## saml-federation
ports: 443
also: SAML, SAML 2.0, assertion, IdP, service provider, XML signature wrapping
attack: T1606.002, T1550.001
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-golden-saml, service-active-directory-federation-services, artefact-saml-oidc-signing-keys-and-federation-certificates
source: OASIS, how SAML works | https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html
source: OWASP, SAML security | https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html
source: Microsoft, SAML in Entra ID | https://learn.microsoft.com/en-us/entra/identity-platform/single-sign-on-saml-protocol
source: Microsoft, the sign-in table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs

SAML lets one sign-in open many websites. Your company signs a short XML letter that says who you are, and your browser delivers it.

The website has only that letter to go on. If it does not check the signature with care, or the signing key leaks, anyone can write one.

### Steps
who: you = Your browser | carries the letter | laptop
who: idp = Identity provider | writes and signs it | key
who: app = Website | reads and checks it | app

app > you: "Bring me a letter"
The request has a number, so that the website can recognise the answer.
quiet: Few websites log this part. ~ An answer that nobody asked for has no such number. Many websites accept it anyway.

you > idp: "Please write me one"
You sign in here, unless you did so earlier today.
log: idp | Sign-in log | in Entra ID
UserPrincipalName = r.lopez@corp.example
AppDisplayName = Expenses
AuthenticationProtocol = saml20
ConditionalAccessStatus = success ~ notApplied ! None of your rules covered this website, so no second factor was asked for.

you > app: "Here it is"
The website checks the signature, the time and whom it is for, then starts a session.
log: app | Your application's own log | on the website
user = r.lopez@corp.example ~ admin@corp.example ! There is no sign-in for this person at the identity provider. The letter was forged or altered.
InResponseTo = id6c1c178c166d ~ (empty) ! Nobody asked for this letter.

### Check
- Match each sign-in on the website with one at the identity provider. A lone one is the warning sign.
- See when the signing certificate runs out, and who can export its key.
- Ask the maker of each website whether it checks the whole letter, or only finds a signature somewhere inside.

### Normal
One sign-in at the identity provider, then one letter for each website that is opened. The letters are good for a few minutes only.

### Stop
- Keep the library that reads the letters up to date. Most known holes were in the reading, not in SAML.
- Refuse letters that were not asked for, and any that have been used before.
- Replace the signing key at once if anybody could have copied it.

### Find
The letter itself | Browser developer tools, Network, "SAMLResponse" | Any | setting | It is base64. Decode it on your own computer, as it is as good as a password while it lasts.
The provider's details | Federation metadata XML | Any | file | Names its address and its public certificate.

## radius
ports: 1645, 1646, 1812, 1813
also: NPS, FreeRADIUS, 802.1X, AAA, Blast-RADIUS, Wi-Fi sign-in
attack: T1110, T1557, T1133
events: ref-windows-windows-event-logs-and-audit-policy, ref-network-telemetry-zeek, evt-6272
links: attack-evil-twin, attack-vpn-account-abuse, service-tacacs-plus
source: RFC 2865, RADIUS | https://www.rfc-editor.org/rfc/rfc2865
source: Blast-RADIUS, forging an answer | https://www.blastradius.fail/
source: Microsoft, events 6272 and 6273 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-network-policy-server
source: Randy Franklin Smith, what event 6272 holds | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=6272
source: Zeek, the RADIUS log | https://docs.zeek.org/en/master/scripts/base/protocols/radius/main.zeek.html

RADIUS is how Wi-Fi, VPNs and switches ask a central server, "may this person come in?" The device at the door does not have to know any passwords.

One server answers for every door. The messages rely on a shared secret and on MD5, which is old and weak, so on an open network an answer can be forged: "no" becomes "yes".

### Steps
who: you = Your laptop | wants the Wi-Fi | laptop
who: ap = Access point | the door | radar
who: srv = RADIUS server | decides | server

you > ap: "I am j.smith"
Your laptop speaks to the access point, and to nobody else yet.
quiet: The access point may keep a line of its own. The server has heard nothing. ~ If the access point belongs to somebody else, your laptop has just told them its name.

ap > srv: "May j.smith come in?"
The request goes over UDP, with the password hidden by the shared secret.
log: srv | Zeek radius.log | on your network
username = j.smith ~ administrator ! Nobody uses this name for the Wi-Fi.
mac = 52:54:00:3c:9f:12
result = success ~ failed ! One is a typing mistake. Hundreds are guesses.

srv > ap: "Yes, on the staff network"
The answer can also say which network to join, and for how long.
log: srv | Security log, event 6272 | on the RADIUS server
Account Name = CORP\j.smith
Calling Station Identifier = 52-54-00-3C-9F-12 ~ 02-1A-7E-40-11-C5 ! A device that this person has never used.
Client Friendly Name = AP-Floor2 ~ VPN-Gateway ! Allowed in by the VPN, while the same person is on the office Wi-Fi.

### Check
- Group the refusals, event 6273, by device and by name. One device with many names is guessing.
- Look for a person who is let in at two places at once.
- Ask who knows the shared secret, and whether every device has the same one.

### Normal
Phones and laptops sign in again each time they wake or change floors, so one person makes many entries. Refusals peak after passwords change.

### Stop
- Use certificates for Wi-Fi in place of passwords.
- Make both ends insist on the Message-Authenticator field, or run RADIUS inside TLS or IPsec.
- Give each device a long secret of its own.

### Find
On Windows | Security log, events 6272 and 6273 | Windows | log | Let in, and refused. The Network Policy Server writes them.
On Linux | /var/log/freeradius/radius.log | Linux | path | The usual place on Debian and Ubuntu.
The devices it trusts | /etc/freeradius/3.0/clients.conf | Linux | path | Holds the shared secrets in plain text.

## tacacs-plus
ports: 49
also: TACACS, AAA, Cisco, command accounting
attack: T1078, T1556.004, T1602.002
events: ref-network-telemetry-zeek
links: service-radius, attack-snmp-abuse, artefact-network-device-configuration-backups
source: RFC 8907, TACACS+ | https://www.rfc-editor.org/rfc/rfc8907
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

TACACS+ decides who may sign in to routers and switches, and can check and record every command they type.

It is the best record you have of who changed the network. It scrambles its messages with a shared secret, and its own standard says that this is too weak to rely on.

### Steps
who: you = Engineer | signs in with SSH | laptop
who: sw = Switch | asks first | switch
who: srv = TACACS+ server | knows who may do what | server

you > sw: "I am a.khan"
The switch does not decide for itself.
quiet: The switch may write a line of its own. ~ If the sign-in worked with a local account, the server never hears of it. That is how a thief stays off this record.

sw > srv: "Is that a.khan's password?"
It asks over TCP, and hides the message with the shared secret.
log: srv | Zeek conn.log | on your network
id.orig_h = 10.0.0.21 ~ 10.0.4.12 ! A desk computer. Only network equipment should talk to this server.
id.resp_p = 49

sw > srv: "They typed this"
Each command is sent as it is run.
log: srv | Command record | on the TACACS+ server
user = a.khan
service = shell
priv-lvl = 15
cmd = show interface status ~ copy running-config tftp://198.51.100.9/c ! The whole configuration, passwords included, is being sent out of the building.

### Check
- Read the commands typed outside working hours, and any that change users, logging or access lists.
- Look for a device that has stopped sending commands. Somebody may have turned the record off.
- Compare sign-ins on the switch with those on the server. The difference is the local accounts.

### Normal
A handful of engineers, and a backup job that runs the same few commands each night. Changes line up with tickets.

### Stop
- Keep it on a management network that ordinary computers cannot reach.
- Keep one local account for emergencies, with a long password, and raise an alarm when it is used.
- Send the command record to another server, so that it cannot be edited here.

### Find
On a Cisco device | show running-config, then find "aaa" | Network | command | Shows which server is asked, and what happens when it does not answer.
The record | The accounting file set in the server's configuration | Linux | file | Its place depends on which server you run.
