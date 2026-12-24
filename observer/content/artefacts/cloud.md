# Cloud keys and tokens

reviewed: 2026-12-24

## cloud-cli-credential-caches-and-files
also: AWS credentials file, .aws/credentials, .azure, gcloud, application_default_credentials.json, access key
attack: T1552.001, T1078.004, T1528
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud, ref-cloud-saas-email-google-cloud-audit-logs, evt-4688
links: attack-cloud-access-key-theft, attack-cloud-account-takeover, artefact-aws-ec2-instance-profile-credentials, artefact-google-cloud-service-account-keys-and-workload-tokens
source: AWS, the settings and credentials files | https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-files.html
source: AWS, what the first letters of a key mean | https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html
source: Microsoft, how the Azure CLI keeps tokens | https://learn.microsoft.com/en-us/cli/azure/msal-based-azure-cli
source: Google, application default credentials | https://docs.cloud.google.com/docs/authentication/application-default-credentials

People who run cloud systems do it from the command line, on their own laptops. The tools remember who they are in small files in the home folder.

Those files do not care who reads them. A stealer that lands on one engineer's laptop looks for them first, as a single key can open the company's whole cloud.

### Inside
title: The file ~/.aws/credentials. These are AWS's own example keys.
{1:[default]}
aws_access_key_id = {2:AKIA}IOSFODNN7EXAMPLE
aws_secret_access_key = {3:wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY}
{4:[prod-admin]}
aws_access_key_id = {5:ASIA}IOSFODNN7EXAMPLE
aws_session_token = {6:IQoJb3JpZ2luX2IQoJb3...}

1. A profile
The one that is used if you do not name another.

2. A key that stays
AKIA means that it works until somebody cancels it. Many are years old.

3. The secret half
With the line above, this is all that anybody needs.

4. Another profile
The names tell a thief which one to try first.

5. A key for a short time
ASIA means that it runs out by itself, within hours as a rule.

6. The third part
Keys of the short kind do not work without this.

### Opened
log: AWS CloudTrail | in the cloud account
eventName = DescribeInstances ~ GetCallerIdentity
userIdentity.userName = a.khan
userAgent = aws-cli/2.17.0 md/Botocore#2.17.0 os/windows#10 ~ Boto3/1.34 md/Botocore#1.34 os/linux#5.15 ! The owner has a Windows laptop. This was Linux.
sourceIPAddress = 203.0.113.20 ~ 198.51.100.91
then: Nothing on the laptop tells you that the file was read. The cloud's log is where you will see it.

### Check
- Cancel the key at once, then look at what it did in every region, and not only in yours.
- Look for new users, new keys and new roles that were made with it.
- Clean the laptop. Whatever read this file has read the browser's as well.

### Normal
The same person, the same tools, the same few regions, in working hours.

### Stop
- Sign in through the company, with "aws sso login" and the like, so that no key is left lying about.
- Use a second check for people, and roles for programs.
- List all keys older than ninety days, and remove those that nobody misses.

### Find
AWS | ~/.aws/credentials, and ~/.aws/sso/cache/ | Any | path | The second holds short sign-ins as JSON.
Azure | ~/.azure/ | Any | path | On Windows the token file is encrypted. On Linux and macOS it is plain.
Google Cloud | ~/.config/gcloud/ | Linux | path | On Windows, %APPDATA%\gcloud. Look at application_default_credentials.json.
How old is a key? | aws iam list-access-keys --user-name a.khan | Any | command | Then aws iam get-access-key-last-used.

## aws-ec2-instance-profile-credentials
also: AWS instance role credentials, EC2 role credentials, IMDS credentials, InstanceCredentialExfiltration
attack: T1552.005, T1078.004
events: ref-network-telemetry-zeek
links: attack-instance-metadata-credential-theft, service-aws-ec2-instance-metadata-service, attack-cloud-role-privilege-escalation
source: AWS, the keys that a server is given | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-metadata-security-credentials.html
source: AWS, GuardDuty's findings about identities | https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html
source: AWS, cutting off a role's sessions | https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html

A server in AWS can be given a role, and AWS puts fresh keys for that role on the server several times a day. Nobody has to store a password.

But the keys also work somewhere else. A thief who gets them out has a few hours to use them from home, and can come back for new ones as long as the hole is open.

### Inside
title: What the server is told when it asks for its keys. Long values are cut short.
{
  "Code" : "Success",
  "LastUpdated" : "2026-12-24T09:10:02Z",
  "AccessKeyId" : {1:"ASIAIOSFODNN7EXAMPLE"},
  "SecretAccessKey" : {2:"wJalrXUtnFEMI..."},
  "Token" : {3:"IQoJb3JpZ2lu..."},
  "Expiration" : {4:"2026-12-24T15:34:51Z"}
}

1. The key's name
It appears in CloudTrail, so you can search for exactly this one.

2. The secret half
Used to sign each request. It is never sent.

3. The session token
Has to be sent with every request that the first two sign.

4. When it stops
About six hours after it was made. New ones are ready before then.

### Opened
log: AWS CloudTrail | in the cloud account
userIdentity.accessKeyId = ASIAIOSFODNN7EXAMPLE
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/shop-web/i-0abc1234567890def
sourceIPAddress = 192.0.2.44 ~ 203.0.113.99 ! The end of the name is the server's number. This address does not belong to that server.
eventName = PutObject ~ ListUsers
then: GuardDuty has a finding for this: InstanceCredentialExfiltration.

### Check
- Compare the address in the log with the server's own, inside and outside.
- Cut off the role's open sessions. Changing the role's rights works at once as well.
- Find the hole that gave the keys away, often a website that fetches addresses for its visitors.

### Normal
The same few calls, from one address, all day and night.

### Stop
- Insist on version 2 of the metadata service.
- Give each kind of server its own role, with only the rights it uses.
- Add a rule that the role may only be used from your own network.

### Find
Which role does it have? | aws sts get-caller-identity | Any | command | Run it on the server.
Cut off old sessions | IAM, Roles, the role, Revoke sessions | Cloud | setting | Everything that was handed out before this moment stops working.
Servers and their roles | aws ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,IamInstanceProfile.Arn]" | Any | command | Look for one role on many kinds of server.

## azure-managed-identity-access-tokens
also: Azure MSI token, managed identity token, system-assigned identity, IDENTITY_ENDPOINT
attack: T1552.005, T1528, T1550.001
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud
links: attack-instance-metadata-credential-theft, service-azure-instance-metadata-service, attack-workload-identity-abuse
source: Microsoft, managed identities | https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview
source: Microsoft, common questions about them | https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/managed-identities-faq
source: Microsoft, what is in an access token | https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference
source: Microsoft, the managed identity sign-in table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/aadmanagedidentitysigninlogs

A managed identity is an account for a server or an app in Azure, with no password that a person could lose. The program asks for a token and shows it to the service it needs.

The token itself is the weak spot. It works for hours, from anywhere, and it cannot be called back, so taking a role away may not help until it has run out.

### Inside
title: What a token for a storage account says, once it has been read.
{
  "aud": {1:"https://storage.azure.com"},
  "iss": "https://sts.windows.net/8c1d.../",
  "oid": {2:"4f6e2a10-0000-4000-8000-00000000001a"},
  "xms_mirid": {3:"/subscriptions/.../virtualMachines/vm-shop-01"},
  "exp": {4:1798126490}
}

1. What it is for
Only this service will accept it. A token for "management.azure.com" would control the cloud itself.

2. Which identity
The number of the account, as it is shown in Entra.

3. Which server
The full path of the machine that it was made for. This tells you where the leak is.

4. When it runs out
Seconds since 1970: here, 24 December 2026 at 15:34.

### Opened
log: Storage log | in the cloud account
AuthenticationType = OAuth
RequesterObjectId = 4f6e2a10-0000-4000-8000-00000000001a
CallerIpAddress = 10.0.8.3:50112 ~ 198.51.100.91:40233 ! The server lives in your own network. This address does not.
OperationName = GetBlob ~ ListContainers
then: The sign-in log shows that a token was made. The log of each service shows who used it.

### Check
- Look for the same identity at an address outside Azure, or outside your own network.
- List the roles of the identity, on every level: group, subscription, single service.
- If you must stop it now, block the address or close the service's public access. The token cannot be cancelled.

### Normal
One new token for each service, about once a day for each server, as Azure keeps them and gives out the same one again.

### Stop
- Give roles on the one thing that is needed, never on the whole subscription.
- Allow storage and vaults to be reached from your own network only.
- Watch for a web app that can be made to show its settings, as the address for tokens is in there.

### Find
On a server | http://169.254.169.254/metadata/identity/oauth2/token | Any | path | Only from the server itself, with the header Metadata: true.
In an app or function | IDENTITY_ENDPOINT and IDENTITY_HEADER | Cloud | setting | Two settings that together give a token.
Sign-ins | AADManagedIdentitySignInLogs | Cloud | log | Has to be sent to Log Analytics first.
Its roles | az role assignment list --assignee <object id> --all | Any | command | Read each scope in the answer.

## google-cloud-service-account-keys-and-workload-tokens
also: GCP service account key, Google workload token, JSON key, workload identity federation
attack: T1552.001, T1552.005, T1098.001
events: ref-cloud-saas-email-google-cloud-audit-logs
links: attack-cloud-access-key-theft, service-google-cloud-metadata-server, attack-workload-identity-abuse
source: Google, making and deleting keys | https://docs.cloud.google.com/iam/docs/keys-create-delete
source: Google, looking after keys | https://docs.cloud.google.com/iam/docs/best-practices-for-managing-service-account-keys
source: Google, changing them | https://docs.cloud.google.com/iam/docs/key-rotation
source: Google, doing without keys | https://docs.cloud.google.com/iam/docs/workload-identity-federation

Programs in Google Cloud use accounts of their own. Inside Google they get short tokens, and nobody sees a password. Outside, many people download a key file and copy it to wherever the program runs.

The file works from anywhere, and does not run out unless you say so. It is found in code, in emails and on old laptops, and it carries the name of the account it opens.

### Inside
title: A key file. The key is cut short.
{
  "type": {1:"service_account"},
  "project_id": {2:"example-project"},
  "private_key_id": {3:"3f9c1e7ab2d4..."},
  "private_key": {4:"-----BEGIN PRIVATE KEY-----\nMIIEvQ..."},
  "client_email": {5:"deploy@example-project.iam.gserviceaccount.com"}
}

1. What it is
Scanners search for this pair of words.

2. Which project
A thief knows straight away where to go.

3. The key's number
It is shown in the audit log, so you can see what was done with this file and no other.

4. The key
Whoever has it can ask for tokens as this account.

5. The account
Its name often says what it can do.

### Opened
log: Google Cloud audit log | in the cloud account
protoPayload.authenticationInfo.principalEmail = deploy@example-project.iam.gserviceaccount.com
protoPayload.authenticationInfo.serviceAccountKeyName = (empty) ~ //iam.googleapis.com/projects/example-project/serviceAccounts/deploy@.../keys/3f9c1e7ab2d4 ! A key file was used. If you have moved to short tokens, this line should be empty.
protoPayload.requestMetadata.callerIp = 192.0.2.44 ~ 198.51.100.91

### Check
- Turn off the key, not the account, and see what stops working. You can turn it on again.
- Search the audit log for the number of the key, over the last ninety days.
- Look for keys that were added to other accounts by this one.

### Normal
Few keys, or none. An account with several has usually been forgotten.

### Stop
- Use workload identity federation for programs that run elsewhere, and attached accounts for those inside.
- Turn on the organisation rule that forbids new key files.
- If you must have one, change it every ninety days, and never send it by email.

### Find
All keys of an account | gcloud iam service-accounts keys list --iam-account deploy@example-project.iam.gserviceaccount.com | Any | command | "USER_MANAGED" ones were downloaded by a person.
Turn one off | gcloud iam service-accounts keys disable <key id> --iam-account <account> | Any | command | Quicker to undo than deleting it.
Where a program looks | GOOGLE_APPLICATION_CREDENTIALS | Any | setting | Holds the path to the file.

## application-access-and-refresh-tokens
also: OAuth token, bearer token, refresh token, JWT, access token, primary refresh token
attack: T1528, T1550.001
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, ref-cloud-saas-email-saas-audit-and-session-investigation
links: attack-application-token-theft, attack-oauth-consent-phishing, attack-mfa-method-registration-abuse, service-oauth-2-and-openid-connect
source: Microsoft, what is in an access token | https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference
source: Microsoft, refresh tokens | https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens
source: RFC 6750, bearer tokens | https://www.rfc-editor.org/rfc/rfc6750
source: RFC 9700, using OAuth safely | https://www.rfc-editor.org/rfc/rfc9700
source: Adam Chester, where Office keeps its tokens | https://blog.xpnsec.com/wam-bam/

When you let an app read your calendar, it does not get your password. It gets two tokens: one that works for about an hour, and one that fetches the next.

The standard calls them bearer tokens, since they work for the bearer, whoever that is. The second one matters more to a thief. At Microsoft it can last for ninety days, and it renews itself each time.

### Inside
title: What an access token says, once it has been read.
{
  "aud": {1:"https://graph.microsoft.com"},
  "appid": {2:"d3590ed6-52b3-4102-aeff-aad2292ab01c"},
  "upn": {3:"j.smith@corp.example"},
  "scp": {4:"Mail.Read Files.ReadWrite.All"},
  "ipaddr": {5:"203.0.113.20"},
  "exp": {6:1798110130}
}

1. Who will accept it
Microsoft Graph, the front door to mail, files and people.

2. Which app
A number for each app. This one is Microsoft Office.

3. Who it speaks for
The app may do these things as this person.

4. What it may do
Read the mail, and read and change all files. Not every app needs both.

5. Where it was asked for
If it is later used from another address, compare the two.

6. When it stops
Seconds since 1970. After this the app shows its refresh token and gets another.

### Opened
log: Graph activity log | in the cloud account
UserId = 7e2d0000-0000-4000-8000-00000000004b
AppId = d3590ed6-52b3-4102-aeff-aad2292ab01c
UserAgent = Microsoft Office/16.0 ~ python-requests/2.32 ! The number says Office. The program says that it is a script.
IPAddress = 203.0.113.20 ~ 198.51.100.200

### Check
- Cancel that person's sessions, and then change the password. The access token may still work for an hour.
- List the apps that they have agreed to, and remove the ones that nobody can explain.
- Look for new inbox rules, new sign-in methods and new devices.

### Normal
A new access token every hour or so for each app, in the background, from the places where that person works.

### Stop
- Ask for a managed device before mail and files can be opened.
- Let only administrators agree to new apps.
- Turn on token protection and continuous access evaluation, where your licence has them.

### Find
Teams, Outlook and others on Windows | %LOCALAPPDATA%\Microsoft\TokenBroker\Cache\ | Windows | path | Locked with DPAPI.
Cancel all sessions | Revoke-MgUserSignInSession -UserId j.smith@corp.example | Any | command | From the Microsoft Graph tools for PowerShell.
New tokens without a person | AADNonInteractiveUserSignInLogs | Cloud | log | Each use of a refresh token is a line in here.

## saml-oidc-signing-keys-and-federation-certificates
also: token-signing certificate, golden SAML, JWKS, AD FS, federation metadata, signing key
attack: T1606.002, T1552.004
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, ref-windows-windows-event-logs-and-audit-policy
links: attack-golden-saml, attack-jwt-forgery-and-algorithm-confusion, service-active-directory-federation-services, service-saml-federation
source: MITRE ATT&CK, SAML Tokens | https://attack.mitre.org/techniques/T1606/002/
source: Microsoft, the certificates of AD FS | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/operations/configure-ts-td-certs-ad-fs
source: Microsoft, replacing them in a hurry | https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-emergency-ad-fs-certificate-rotation
source: Microsoft, how a signing key was used in 2023 | https://www.microsoft.com/en-us/msrc/blog/2023/09/results-of-major-technical-investigations-for-storm-0558-key-acquisition
source: RFC 7517, how keys are published | https://www.rfc-editor.org/rfc/rfc7517

With single sign-on, one system vouches for you to all of the others. It signs a note that says who you are, and they check the signature and let you in.

The key that makes the signature is therefore a key to everything. In 2023 a group used one of Microsoft's own to read other people's mail. Passwords and second checks play no part, since nobody signs in.

### Inside
title: The public half of a key, as an OpenID provider shows it to the world. Cut short.
{
  "keys": [ {
    "kid": {1:"2026-03-a"},
    "use": {2:"sig"},
    "alg": {3:"RS256"},
    "n":   {4:"xjlR3Yt0..."},
    "e":   "AQAB"
  } ]
}

1. The key's name
Each signed note says which key was used. A name that is not in this list should be refused.

2. What it is for
Signatures.

3. How it signs
Your programs should accept this one way, and no other that a visitor suggests.

4. The public number
Anybody may have it. It checks signatures, and cannot make them. If you ever see a "d" beside it, that is the private half, and you have a serious problem.

### Opened
log: Sign-in log | in the cloud account
UserPrincipalName = a.khan@corp.example ~ global.admin@corp.example
TokenIssuerType = ADFederationServices
IPAddress = 203.0.113.20 ~ 198.51.100.17
then: Now look for the same sign-in on your own AD FS server. If it is not there, the note was made somewhere else.

### Check
- Match sign-ins in the cloud with those on your own server. One without a partner is a forgery.
- Look for anybody who read the AD FS settings or its key container in Active Directory.
- Replace the signing certificate twice, one straight after the other. Once leaves the old one working.

### Normal
AD FS makes itself a new certificate once a year. Large providers change keys every few weeks, and publish the next one early.

### Stop
- Keep the key in a hardware module, or let Entra ID do the signing so that you have none to lose.
- Guard AD FS servers like domain controllers.
- Make each program check who signed, for whom, and until when.

### Find
On AD FS | Get-AdfsCertificate -CertificateType Token-Signing | Windows | command | Shows its fingerprint and when it ends.
What the cloud trusts | Get-MgDomainFederationConfiguration -DomainId corp.example | Any | command | The certificate should be the same as the one above. Look for a second.
Published keys | https://login.corp.example/.well-known/openid-configuration | Any | path | The line jwks_uri says where the keys are.
