# Certificate authority, AD FS and RADIUS

reviewed: 2026-12-27

## evt-4886
title: 4886 / 4887 / 4888: A certificate was asked for, issued or refused
ids: 4886, 4887, 4888, 4868, 4869
on: windows, identity
also: Certificate Services received a certificate request, Certificate Services approved a certificate request and issued a certificate, Certificate Services denied a certificate request, AD CS, ESC1, certificate abuse
category: credential-access, privilege
attack: T1649
links: evt-4898, evt-4768, evt-4876, attack-ad-cs-certificate-abuse, service-active-directory-certificate-services
source: Randy Franklin Smith, event 4887 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4887
source: Splunk, attacks on certificate services | https://www.splunk.com/en_us/blog/security/breaking-the-chain-defending-against-certificate-services-abuse.html
source: SpecterOps, Certified Pre-Owned | https://specterops.io/blog/2021/06/17/certified-pre-owned/

Somebody asked your certificate authority for a certificate (4886), and it was issued (4887) or refused (4888).

A certificate can sign in as a person for a year or more, whatever happens to their password. If a badly set template lets people choose the name on it, anybody can get one that says "administrator".

### Record
log: Security log, event 4887 | on the certificate authority
Requester = CORP\r.lopez ~ CORP\j.smith | Who asked. ! An ordinary user.
CertificateTemplate = User ~ WebServer-Legacy | The template, which sets what the certificate may be used for. ! An old one that lets the person who asks fill in the name.
SubjectAlternativeName = Other Name: Principal Name=r.lopez@corp.example ~ Other Name: Principal Name=adm.wong@corp.example | Who the certificate says it is. ! Somebody else, and an administrator.
SerialNumber = 5f0000002b8c… | Its number. You need this to withdraw it.
RequestId = 43 | Matches the 4886 that asked for it.

### Logged
Security | Certification Services
Then turn auditing on in the certificate authority itself: in its Properties, on the Auditing tab, tick "Issue and manage certificate requests". Older servers leave out the template, the name and the serial number.

### Check
- Compare Requester with SubjectAlternativeName. They should be the same person.
- If they are not, withdraw the certificate by its serial number, then sign the account out and reset it.
- Look for a 4768 with CertIssuerName filled in for the name on the certificate. That is it being used.

### Normal
Computers renew their own in bulk, with names that end in $. Web server certificates do carry names that differ from the person who asked.

### Queries
```powershell Certificates that name somebody other than the person who asked (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4887} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{
      Time=$_.TimeCreated; By=$p[Requester]; Template=$p[CertificateTemplate]
      For=$p[SubjectAlternativeName]; Serial=$p[SerialNumber]
    }
  } |
  Where-Object { $_.For -and $_.For -notmatch [regex]::Escape($_.By.Split('\')[-1].TrimEnd('$')) }
```

## evt-4898
title: 4898 / 4899 / 4900: A certificate template was loaded or changed
ids: 4898, 4899, 4900, 4882, 4885, 4890
on: windows, identity
also: Certificate Services loaded a template, A Certificate Services template was updated, Certificate Services template security was updated, The security permissions for Certificate Services changed, ESC4, ENROLLEE_SUPPLIES_SUBJECT
category: persistence, privilege
attack: T1649, T1484
links: evt-4886, evt-5136, attack-ad-cs-certificate-abuse
source: Randy Franklin Smith, event 4898 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=4898
source: PKI Solutions, turning on certificate authority auditing | https://www.pkisolutions.com/enabling-active-directory-certificate-services-adcs-advanced-audit/
source: Sigma, a template that lets people choose the name | https://github.com/SigmaHQ/sigma/blob/master/rules/windows/builtin/security/win_security_adcs_certificate_template_configuration_vulnerability.yml

The certificate authority read a template (4898), or noticed that its settings (4899) or its permissions (4900) had changed.

A template says who may have a certificate and what it can do. Changing one setting for a minute, asking for a certificate and changing it back is a known way to become an administrator.

### Record
log: Security log, event 4899 | on the certificate authority
TemplateInternalName = WebServer-2024 ~ User-VPN | Which template. ! One that lets people sign in.
OldTemplateContent = msPKI-Certificate-Name-Flag = 0x82000000 | How it was. This value means that the name is filled in from the directory.
NewTemplateContent = msPKI-Certificate-Name-Flag = 0x82000000 ~ msPKI-Certificate-Name-Flag = 0x1 CT_FLAG_ENROLLEE_SUPPLIES_SUBJECT | How it is now. ! The person who asks now chooses the name.
TemplateDSObjectFQDN = CN=User-VPN,CN=Certificate Templates,… | Where it is kept in the directory. Search 5136 for this, to see who changed it.

### Logged
Security | Certification Services
It also has to be switched on in the certificate authority, with the command below. The authority only notices a change when it next loads the template, so 4899 can come later than the change.

### Check
- Compare the old and new content. Look for ENROLLEE_SUPPLIES_SUBJECT, and for a new purpose such as Client Authentication.
- Find who did it in 5136, on a domain controller.
- List every certificate that was issued from that template between the change and the change back.

### Normal
4898 for every template, each time that the service starts. The other two belong to planned work.

### Queries
```powershell Switch it on, then restart the service (as administrator, on the certificate authority)
certutil -setreg policy\EditFlags +EDITF_AUDITCERTTEMPLATELOAD
Restart-Service certsvc
```
```powershell Templates that let people choose the name (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4898,4899} |
  Where-Object Message -match 'ENROLLEE_SUPPLIES_SUBJECT' | Select-Object TimeCreated, Id, Message | Format-List
```

## evt-4876
title: 4876: A backup of the certificate authority was started
ids: 4876, 4877
on: windows, identity
also: Certificate Services backup started, Certificate Services backup completed, CA key theft, golden certificate
category: credential-access
attack: T1649, T1552.004
links: evt-5058, evt-4886, artefact-ad-cs-ca-private-keys-and-certificates, attack-ad-cs-certificate-abuse
source: Splunk, attacks on certificate services | https://www.splunk.com/en_us/blog/security/breaking-the-chain-defending-against-certificate-services-abuse.html

Somebody began to back up the certificate authority. 4877 is the end of it.

A backup can include the authority's private key. Whoever holds that can make a certificate for anybody at home, and it will be believed until the authority itself is replaced.

### Record
log: Security log, event 4876 | on the certificate authority
SubjectUserName = srv-backup ~ adm.wong | Who started it. ! A person, by hand.
SubjectLogonId = 0x1d2f04 ~ 0x7b90ee | The session's number. ! Take this to 4624.
BackupType = 1 | What kind of backup it was.

### Logged
Security | Certification Services
Then tick "Back up and restore the CA database" on the Auditing tab in the certificate authority's Properties.

### Check
- Compare the time and the account with your backup schedule.
- Look for 5058 or 5059 with the authority's name in KeyName, in the same minute. That is the private key.
- If the key has gone, plan to replace the authority. Withdrawing single certificates is not enough.

### Normal
The same service account, at the same hour. A company makes one of these backups a night at the most.

### Queries
```powershell Every backup, and who started it (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4876} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ Time=$_.TimeCreated; By=$p[SubjectUserName]; Session=$p[SubjectLogonId] }
  }
```

## evt-adfs-1200
title: AD FS 1200 to 1207: Sign-ins through your own sign-in server
ids: 1200, 1201, 1202, 1203, 1204, 1205, 1206, 1207
on: windows, identity
also: AD FS Auditing, federation, The Federation Service validated a new credential, The Federation Service issued a valid token, application token success, golden SAML
category: authentication
attack: T1606.002, T1110.003
links: evt-4771, attack-golden-saml, attack-password-spraying, service-active-directory-federation-services
source: Microsoft, AD FS events and logging | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/troubleshooting/ad-fs-tshoot-logging
source: Microsoft, what AD FS audits | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/technical-reference/auditing-enhancements-to-ad-fs-in-windows-server
source: A script that reads these records, with their field names | https://exchangepoint365.wordpress.com/2021/04/08/report-basic-authentication-signins-in-adfs/

AD FS lets people use their work password on websites such as Microsoft 365. These records say whose password was checked, and which site was then told to let them in.

A sign-in that a website accepted, with no 1200 here to match, was signed with a stolen key. That is golden SAML.

### Record
log: Security log, event 1203 | on the AD FS server
AuditResult = Failure | Whether it worked. 1202 is the same event for a success.
UserId = corp\r.lopez ~ corp\m.chen | Who. ! One of two hundred names from the same address.
IpAddress = 198.51.100.23 ~ 203.0.113.44 | Where from. A proxy may be listed beside it. ! One address for all of them.
UserAgentString = Mozilla/5.0 (Windows NT 10.0; Win64; x64) … ~ python-requests/2.32 | The browser, by its own account. ! A script.
then: The details are XML inside one long text field.

### Logged
Security | AD FS Auditing
Off by default. Turn on Audit Application Generated for success and failure, then tick success and failure audits in the Federation Service's properties.

### Values
What each number means
1200, 1201 | A site was given a token, or it failed.
1202, 1203 | A password was right, or it was wrong.
1204, 1205 | A password was changed, or that failed.
1206, 1207 | Somebody signed out, or that failed.

### Check
- Group 1203 by address, and count the names.
- Look for a 1202 from an address that had many failures.
- If you suspect a stolen signing key, compare the sign-ins at the website with 1200, one by one.

### Normal
Steady traffic all day, and a burst of 1203 on the morning after passwords expire. An address shared by a whole office will have many names, most of them successful.

### Queries
```powershell Wrong passwords, last 24 hours (as administrator, on the AD FS server)
Get-WinEvent -FilterHashtable @{LogName='Security'; ProviderName='AD FS Auditing'; Id=1203; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    [pscustomobject]@{
      User = [regex]::Match($_.Message, '<UserId>(.*?)</UserId>').Groups[1].Value
      From = [regex]::Match($_.Message, '<IpAddress>(.*?)</IpAddress>').Groups[1].Value
    }
  } | Group-Object From | Sort-Object Count -Descending | Select-Object Count, Name
```

## evt-6272
title: 6272 / 6273: Let in, or refused, by Network Policy Server
ids: 6272, 6273, 6274, 6275, 6276, 6277, 6278, 6279, 6280
on: windows, network
also: Network Policy Server granted access to a user, Network Policy Server denied access to a user, NPS, RADIUS, 802.1X, VPN sign-in, Wi-Fi sign-in, Network Policy Server locked the user account
category: authentication, network
attack: T1133, T1110
links: evt-4776, service-radius, attack-vpn-account-abuse, attack-evil-twin
source: Microsoft, Audit Network Policy Server | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/audit-network-policy-server
source: Microsoft, NPS reason codes | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/dd197464(v=ws.10)
source: Randy Franklin Smith, event 6273 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=6273

Somebody tried to join the Wi-Fi, the VPN or a network socket, and Microsoft's RADIUS server let them in (6272) or refused (6273).

It is the front door's own list. It has the person, the device in their hands and the door that they used.

### Record
log: Security log, event 6273 | on the Network Policy Server
SubjectUserName = r.lopez ~ administrator | Who. ! Nobody uses this name for the VPN.
CallingStationID = 02-00-5E-10-00-31 ~ 203.0.113.44 | The device in their hands: its hardware address on Wi-Fi, or its internet address on a VPN. ! Not from this country.
ClientName = AP-Floor2 ~ VPN-Gateway | The door: an access point, a switch or a VPN. ! The one that faces the internet.
NetworkPolicyName = Staff Wi-Fi ~ - | Which of your rules it matched. ! None.
ReasonCode = 16 ~ 16 | Why. 16 is a wrong name or password. ! The three-hundredth today.

### Logged
Security | Network Policy Server

### Values
What each number means
6272 | Let in.
6273 | Refused.
6274, 6275 | The request was thrown away, because it was malformed or came from an unknown device.
6276 to 6278 | From a health check on the device, which newer servers have dropped.
6279, 6280 | The account was locked out of remote access, or unlocked.

### Check
- Group 6273 by CallingStationID, and count the names for each.
- Look for a person let in by two doors at once, or by the VPN from two countries.
- For 6274, compare the address with your list of access points. Somebody may have set up their own.

### Normal
Phones sign in again every time that they wake. After a password change, a phone that still has the old one will fail for days.

### Queries
```powershell Refusals by device and name, last 24 hours (as administrator)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=6273; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $p = $_.Properties.Value
    [pscustomobject]@{ User=$p[SubjectUserName]; Device=$p[CallingStationID]; Door=$p[ClientName]; Why=$p[ReasonCode] }
  } | Group-Object Device, User, Door, Why | Sort-Object Count -Descending | Select-Object Count, Name
```
```kql Microsoft Sentinel, one device and many names
SecurityEvent
| where EventID == 6273
| summarize Names = dcount(SubjectUserName), Failures = count() by CallingStationID, ClientName, bin(TimeGenerated, 1h)
| where Names >= 5
```
