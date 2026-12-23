# Cloud accounts

reviewed: 2026-12-23

## cloud-account-takeover
attack: T1078.004
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud, ref-cloud-saas-email-google-cloud-audit-logs
links: attack-cloud-access-key-theft, attack-cloud-iam-policy-abuse, attack-phishing, attack-cryptojacking
source: AWS, sign-ins to the console | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-aws-console-sign-in-events.html
source: MITRE ATT&CK, Cloud Accounts | https://attack.mitre.org/techniques/T1078/004/
source: AWS, good practice for identities | https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html

Your servers, files and backups in the cloud are all run from one web page. If the attacker signs in to that page as you, they run them instead.

There is no building to break into and no network to cross. One password, on one account that is allowed to do everything, can be enough to lose the lot.

### Steps
who: me = Attacker | has a phished password | laptop
who: con = Cloud console | the page that runs it all | cloud
who: res = Servers, files and backups | everything you have there | server

me > con: Sign in as the administrator
The password is right, and nothing else was asked for.
log: con | AWS CloudTrail | in the cloud
eventName = ConsoleLogin
userIdentity.arn = arn:aws:iam::111122223333:user/adm.wong
sourceIPAddress = 203.0.113.200 ! Not your office, and not that person's home.
additionalEventData.MFAUsed = No ! No second factor. This should never be No for an administrator.
responseElements.ConsoleLogin = Success

me > con: Make a second way in
A new user, or a new key for an old one, still works after the password is changed.
log: con | AWS CloudTrail | in the cloud
eventName = CreateUser
requestParameters.userName = support-svc ! A dull name, made minutes after a strange sign-in.
sourceIPAddress = 203.0.113.200

con > res: Look at everything
They list the servers, storage and databases in every region.
log: res | AWS CloudTrail | in the cloud
eventName = DescribeInstances
awsRegion = ap-east-1 ! You have nothing in this part of the world. People do not check, but scripts do.
errorCode = Client.UnauthorizedOperation ! A run of refusals, across many services, is someone feeling their way.

### Check
- Write down everything that identity did since the strange sign-in, and look for new users, keys and roles first.
- End its sessions as well as changing the password. An open session goes on working.
- Look at the bill. New servers in a far-off region show up there too.

### Normal
Administrators sign in from home and while travelling. They use a second factor each time, and work in the regions you use.

### Stop
- Require a second factor for every person. Use a security key for administrators.
- Let people sign in through your company's own sign-in, not with separate cloud users.
- Lock the root account away, with its own second factor, and set an alert for its use.

### Find
Sign-ins to AWS | CloudTrail, where eventName is ConsoleLogin | AWS | log | Keep the ones where MFAUsed is No.
Sign-ins to Azure | SigninLogs, where AppDisplayName is Azure Portal | Azure | log | In Entra ID.
Sign-ins to Google Cloud | The login audit log in the Google Workspace admin console | Google Cloud | log | Google keeps sign-ins there, not in Cloud Logging.

## cloud-access-key-theft
attack: T1552.001, T1552.005
tools: TruffleHog, AWS CLI
links: artefact-cloud-cli-credential-caches-and-files, attack-api-key-exposure-and-abuse, attack-cloud-iam-policy-abuse, attack-instance-metadata-credential-theft
source: AWS, access keys | https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html
source: AWS, who made the request | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-user-identity.html
source: AWS, asking "who am I?" | https://docs.aws.amazon.com/STS/latest/APIReference/API_GetCallerIdentity.html
source: AWS GuardDuty, findings about identities | https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html

A cloud access key is a username and password for programs. In AWS, it is two pieces of text in a small file on somebody's laptop. Copy the file, and you have the account.

A long-lived key works from anywhere, at any hour, until somebody cancels it. Some have been in use for years.

### Steps
who: pc = Programmer's laptop | keeps a key in a file | laptop
who: me = Attacker | has the file | laptop
who: aws = AWS | sees a valid key | cloud

pc > me: One small file
Malware collects it, or it was put into public code by mistake.
quiet: On the laptop, it is just a file being read. An endpoint tool may flag a strange program that opens the .aws folder.

me > aws: "Who am I?"
Nearly everyone's first command. It works for every key, whatever it is allowed to do.
log: aws | AWS CloudTrail | in the cloud
eventName = GetCallerIdentity
userIdentity.accessKeyId = AKIAIOSFODNN7EXAMPLE ! AKIA means a long-lived key. ASIA means a short-lived one.
userIdentity.userName = build-bot
sourceIPAddress = 198.51.100.91 ! The build server is the only place this key should come from.
userAgent = aws-cli/2.17.0 md/Botocore#2.17.0 os/linux#6.8.11-amd64 ! Typed by hand. The build server uses a program of its own.

me > aws: "What have you got?"
A series of List and Describe questions, across every service.
log: aws | AWS CloudTrail | in the cloud
eventName = ListBuckets
errorCode = AccessDenied ! Refused. Then the next one, and the next. The build server knows what it may do, and never asks for more.

### Check
- Turn the key off first. Turning off can be undone, while deleting cannot.
- List every action by that key, by address, and look for new users, roles and servers.
- Find out how it got out, or the next one will go the same way.

### Normal
A key belongs to one program. It comes from the same few addresses and does the same few things, thousands of times over.

### Stop
- Get rid of long-lived keys. People can sign in through single sign-on, and servers and builds can use roles.
- Where a key must stay, limit it to your own addresses and to the actions it needs.
- Look for unused keys each month, and delete them.

### Find
The file | ~/.aws/credentials | Any | path | On Windows, %USERPROFILE%\.aws\credentials. For Azure, look in ~/.azure, and for Google, in ~/.config/gcloud.
When was it last used? | aws iam get-access-key-last-used --access-key-id AKIA... | AWS | command | Gives the date, service and region.
Every key you have | aws iam generate-credential-report | AWS | command | Then get-credential-report. It gives the age of each key.

## cloud-iam-policy-abuse
attack: T1098.003, T1098.001
tools: *Pacu, ScoutSuite
links: attack-cloud-role-privilege-escalation, attack-cloud-account-takeover, attack-workload-identity-abuse
source: AWS, recording changes to identities | https://docs.aws.amazon.com/IAM/latest/UserGuide/cloudtrail-integration.html
source: Pacu, a testing tool | https://github.com/RhinoSecurityLabs/pacu
source: MITRE ATT&CK, Additional Cloud Roles | https://attack.mitre.org/techniques/T1098/003/
source: Azure, the history of role changes | https://learn.microsoft.com/en-us/azure/role-based-access-control/change-history-report
source: Google Cloud, audit logs for identities | https://cloud.google.com/iam/docs/audit-logging

In the cloud, a written policy says who may do what. The attacker, who already has some rights, edits a policy to give themselves more, or to let an outside account in.

It is a change to a page of text. No program is installed anywhere, and it can go unnoticed for months, because hardly anybody rereads old policies.

### Steps
who: me = Attacker | using build-bot's key | laptop
who: iam = The rules | who may do what | lock
who: out = Attacker's own account | in the same cloud | cloud

me > iam: "What am I allowed to do?"
The tool Pacu reads all of the rules and picks out the weak ones.
log: iam | AWS CloudTrail | in the cloud
eventName = GetAccountAuthorizationDetails ! Asks for every user, role and policy at once.
userIdentity.userName = build-bot ! A build server has no use for that.

me > iam: Give me everything
One line attaches the policy that allows all actions.
log: iam | AWS CloudTrail | in the cloud
eventName = AttachUserPolicy
requestParameters.policyArn = arn:aws:iam::aws:policy/AdministratorAccess ! The strongest one there is.
requestParameters.userName = build-bot

me > iam: And let my own account in
They change a role so that an outside account may use it. No key of yours is needed after that.
log: iam | AWS CloudTrail | in the cloud
eventName = UpdateAssumeRolePolicy
requestParameters.roleName = OrgBackupRole
requestParameters.policyDocument = {"Principal":{"AWS":"arn:aws:iam::999988887777:root"}...} ! Not one of your account numbers.

out > iam: Come back next month
The outside account takes on the role.
log: iam | AWS CloudTrail | in the cloud
eventName = AssumeRole
userIdentity.accountId = 999988887777 ! A stranger's account.

### Check
- List every change to a user, role or policy in the time you are looking at. There are usually few.
- Look at each role that an outside account may use, and ask what that account is.
- Put the rules back from your code, if you keep them there, instead of by hand.

### Normal
Policies change when teams set things up. The change comes from your deployment tool, and there is a matching change in your code.

### Stop
- Give programs only what they need. Nothing outside your deployment tool should be able to change policies.
- Set a limit above the accounts, such as an AWS service control policy, which even an administrator cannot pass.
- Alert on the dozen or so event names that change rights.

### Find
Changes in AWS | CloudTrail, names beginning Attach, Put, Create or Update, from iam.amazonaws.com | AWS | log | These are all recorded in us-east-1.
Changes in Azure | Microsoft.Authorization/roleAssignments/write, in the activity log | Azure | log | Kept for 90 days unless you send it on.
Changes in Google Cloud | SetIamPolicy, in the Admin Activity log | Google Cloud | log | Always on, and it cannot be turned off.
Who is let in from outside? | AWS IAM Access Analyzer | AWS | command | Lists the roles, buckets and keys that others can use.

## cloud-role-privilege-escalation
attack: T1548.005, T1078.004
links: attack-cloud-iam-policy-abuse, attack-serverless-function-abuse, attack-workload-identity-abuse
source: AWS, passing a role to a service | https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
source: AWS, who made the request | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-user-identity.html
source: Pacu, its list of modules | https://github.com/RhinoSecurityLabs/pacu/wiki/Module-Details
source: MITRE ATT&CK, Temporary Elevated Cloud Access | https://attack.mitre.org/techniques/T1548/005/

The attacker has a weak identity. It cannot do much, but it may start a server and choose which role that server has. So they start one with a strong role, and use it to do what they could not.

Each right looks harmless by itself. Put two together and they lead to the top, and no policy was changed on the way.

### Steps
who: me = Attacker | a weak identity | laptop
who: svc = A new server | started by them | server
who: adm = Strong role | may do anything | key

me > svc: Start a server, with the strong role
Two rights are needed, one to start servers and one to hand over a role (iam:PassRole).
log: svc | AWS CloudTrail | in the cloud
eventName = RunInstances
userIdentity.userName = dev-intern
requestParameters.iamInstanceProfile.name = OrgAdminRole ! An intern's server, with an administrator's role.
then: There is no event called PassRole. You have to look for the role inside other events, like this one.

svc > adm: "I am this server. My keys, please"
The cloud gives the server short-lived keys for its role.
quiet: This is asked and answered inside the server, so CloudTrail has nothing for it.

me > adm: Use the keys
Now they act as the strong role.
log: adm | AWS CloudTrail | in the cloud
eventName = CreateAccessKey
userIdentity.type = AssumedRole
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/OrgAdminRole/i-0a1b2c3d4e5f67890 ! The last part is a server's number. Servers do not make access keys.

### Check
- Follow the chain backwards. The number at the end of the name is the server, and RunInstances says who started it.
- Look at which roles that person's identity is allowed to hand over.
- Stop the server rather than deleting it, so that you can examine the disk.

### Normal
Deployment tools start servers with roles all day long, by the same identity, with roles meant for servers.

### Stop
- List by name the roles each identity may hand over. Never allow "all of them".
- Give strong roles a rule about who may use them, so a server cannot.
- Let a tool draw the paths for you, as they are hard to see by reading.

### Find
Roles handed over | CloudTrail, where requestParameters contains iamInstanceProfile or role | AWS | log | Look at RunInstances, CreateFunction and CreateStack.
Your own paths to the top | pacu, module iam__privesc_scan | AWS | command | Run it on your own account, with permission.
Who may hand over roles? | Search your policies for iam:PassRole beside "Resource": "*" | AWS | command | In Azure, the right to look for is roleAssignments/write.

## instance-metadata-credential-theft
attack: T1552.005
links: service-aws-ec2-instance-metadata-service, service-azure-instance-metadata-service, service-google-cloud-metadata-server, artefact-aws-ec2-instance-profile-credentials, attack-server-side-request-forgery
source: AWS, the metadata service | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html
source: Krebs on Security, the Capital One break-in | https://krebsonsecurity.com/2019/08/what-we-can-learn-from-the-capital-one-hack/
source: AWS GuardDuty, findings about identities | https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html
source: Azure, the metadata service | https://learn.microsoft.com/en-us/azure/virtual-machines/instance-metadata-service

Every cloud server can ask a special address, 169.254.169.254, about itself. One of the answers is a set of keys for its role. An attacker who can make the server ask gets the keys.

Those keys then work from the attacker's own computer. This is how data on about 100 million people was taken from Capital One in 2019, through a badly set up web firewall.

### Steps
who: me = Attacker | outside | laptop
who: web = Web server | fetches addresses for people | globe
who: md = Metadata service | 169.254.169.254 | key
who: s3 = Your storage | trusts the role | bucket

me > web: "Fetch this address for me"
The address is the special one, and the end of it asks for keys.
log: web | nginx access log | on the web server
request = GET /preview?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/ HTTP/1.1 ! There is never a good reason for this in a web log.
status = 200

web > md: Ask, as itself
The older version of the service answers anybody on the server, with no questions asked.
quiet: The cloud does not log these questions. A metric called MetadataNoToken counts those made the old way.

md > me: Here are your keys
They come back through the web page. They last for some hours.
quiet: It is all one ordinary web page, as far as the network can tell.

me > s3: Copy everything
The attacker uses the keys from home.
log: s3 | AWS CloudTrail | in the cloud
eventName = ListBuckets
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/WebServerRole/i-0a1b2c3d4e5f67890 ! The name of your web server
sourceIPAddress = 203.0.113.18 ! coming from an address that is not yours.
then: GuardDuty calls this InstanceCredentialExfiltration.OutsideAWS.

### Check
- Find every action by that role from an address that is not the server's own.
- Cancel the role's current sessions. Restarting the server does not cancel keys already given out.
- Mend the web page as well, or they will simply ask again.

### Normal
The cloud's own programs on the server use this address every few minutes. The keys that they get are used from the server itself.

### Stop
- Require the newer version, IMDSv2, on every server. It needs a special first request that most tricked websites cannot make.
- Set the hop limit to 1, so that containers on the server cannot reach it.
- Give the web server's role very little. It should not be able to list all of your storage.

### Find
Servers that still allow the old way | aws ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]" | AWS | command | You want "required", not "optional".
In Azure and Google Cloud | 169.254.169.254, with the header Metadata: true or Metadata-Flavor: Google | Any | socket | Both refuse requests without the header.

## workload-identity-abuse
attack: T1078.004, T1528
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-instance-metadata-credential-theft, attack-ci-cd-secret-leakage, artefact-azure-managed-identity-access-tokens, artefact-google-cloud-service-account-keys-and-workload-tokens
source: GitHub, signing in to AWS without a key | https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
source: AWS, who made the request | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-user-identity.html
source: MITRE ATT&CK, Steal Application Access Token | https://attack.mitre.org/techniques/T1528/

Programs can sign in to the cloud with no password, by showing a short-lived note from a system that the cloud trusts, such as GitHub. If the rule about who is trusted is too loose, the attacker's program can show a note as well.

It is a good system, and safer than keys. But one careless "*" in the rule can let any project on GitHub in, not only yours.

### Steps
who: me = Attacker | has a project on GitHub | laptop
who: gh = GitHub | writes the notes | building
who: sts = Cloud sign-in | reads the notes | lock
who: res = Your cloud | what the role can reach | cloud

me > gh: Run my build
GitHub gives each build a signed note, saying which project it belongs to.
quiet: It is the attacker's own project. You have no view of it.

gh > sts: "This is a build from stranger/tools"
Your rule was meant to say "only our project". It says "anything from GitHub".
log: sts | AWS CloudTrail | in the cloud
eventName = AssumeRoleWithWebIdentity
userIdentity.type = WebIdentityUser
userIdentity.userName = repo:stranger/tools:ref:refs/heads/main ! Not your project. This one line tells you everything.
requestParameters.roleArn = arn:aws:iam::111122223333:role/DeployRole

sts > res: Let them in
The build can now do what your deployments do.
log: res | AWS CloudTrail | in the cloud
eventName = UpdateFunctionCode20150331v2
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/DeployRole/x ! Your deployments give their sessions a proper name.
sourceIPAddress = 20.55.14.8 ! One of GitHub's machines, as always. The address will not help you here.

### Check
- List every userName that has ever used the role. Any project that is not yours is an intruder.
- Look for branches of your own project that should not be able to deploy.
- Correct the rule first, then end the sessions that are open.

### Normal
Your own builds do this at every release, from one project and usually one branch.

### Stop
- Name the project and the branch in the rule. For GitHub, that is the "sub" condition.
- Use one role for each job, with only the rights that the job needs.
- Test the rule from another project, and make sure that it is refused.

### Find
Who used it? | CloudTrail, where eventName is AssumeRoleWithWebIdentity | AWS | log | Group by userIdentity.userName.
Rules that are too loose | aws iam list-roles, then look for token.actions.githubusercontent.com | AWS | command | Each one should have a condition on "sub", without a star on its own.
In Azure | Federated credentials, on each app registration and managed identity | Azure | store | Read the "subject" field.

## ci-cd-secret-leakage
attack: T1552, T1195.002
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: artefact-ci-cd-runner-and-pipeline-secrets, attack-supply-chain-compromise, attack-workload-identity-abuse, artefact-package-registry-credentials
source: GitHub, using Actions safely | https://docs.github.com/en/actions/reference/security/secure-use
source: GitHub, the tj-actions advisory | https://github.com/advisories/GHSA-mrrh-fwg8-r2c3
source: OWASP, build pipeline security | https://cheatsheetseries.owasp.org/cheatsheets/CI_CD_Security_Cheat_Sheet.html
source: GitHub, audit log events | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization

A build system tests your code and puts it live. To do that, it holds the keys to your servers. The attacker gets the build to print or send those keys.

In March 2025, someone changed a popular building block called tj-actions/changed-files, so that builds wrote their secrets into their own logs. For public projects, anybody could read them.

### Steps
who: act = A borrowed building block | used by many projects | app
who: bld = Your build | holds the keys | server
who: lg = Build log | sometimes public | log
who: me = Attacker | reads the log | laptop

act > bld: A new version, under the old name
Your build says "use version 45". The attacker moved that label to their own code.
quiet: Nothing in your project has changed. The label looks the same as yesterday.

bld > lg: Print the secrets, in code
Build systems hide secrets in the log, but only when they are written plainly. In code, they get through.
log: lg | Build log | in your build system
line = SW1GM2N5STZJa... ! A long piece of coded text, in a step that normally prints a list of files.

me > lg: Read it
If the project is public, so is the log.
quiet: Reading a public page is not recorded.

me > bld: Use the keys
They sign in to your cloud or publish a package as you. That is where you will see them.
log: bld | GitHub audit log | on GitHub
action = workflows.completed_workflow_run ! A build you did not expect. Compare each one with a change to the code.
actor = build-bot
then: GitHub gives this one through its API only. The web page of the audit log does not show it.

### Check
- Replace every secret the build could reach, not only the ones you can see in the log.
- Go through the logs since the block was last known to be good, and delete those with secrets in them.
- Look for the use of those keys from new addresses, in your cloud and your package site.

### Normal
Building blocks print all sorts of things, and new versions change the wording. Long coded text in the log is not usual.

### Stop
- Fix each building block to an exact version, by its long number (the commit SHA), and not by a label that can be moved.
- Give each build only the secrets it needs, and use short-lived sign-ins in place of keys.
- Do not let builds started by strangers' changes see any secrets.

### Find
Blocks that can change under you | grep -rnE "uses: .+@(v[0-9]|main|master)" .github/workflows | Any | command | Each of these is a label, not a fixed version.
Secrets in old logs | gh run view --log, with the run's number, into gitleaks | Any | command | Then look for coded text too.
Risky triggers | Search the workflows for pull_request_target | Any | command | It gives a stranger's change access to your secrets, if you are not careful.

## secrets-manager-theft
attack: T1555.006
links: service-hashicorp-vault, artefact-vault-tokens-and-response-wrapping-tokens, attack-cloud-access-key-theft, attack-kubernetes-secrets-theft
source: AWS, Secrets Manager in CloudTrail | https://docs.aws.amazon.com/secretsmanager/latest/userguide/cloudtrail_log_entries.html
source: AWS, looking after secrets | https://docs.aws.amazon.com/secretsmanager/latest/userguide/best-practices.html
source: Azure, Key Vault logging | https://learn.microsoft.com/en-us/azure/key-vault/general/logging
source: MITRE ATT&CK, Cloud Secrets Management Stores | https://attack.mitre.org/techniques/T1555/006/

A secrets manager is a safe in the cloud, where programs fetch their passwords. The attacker takes over an identity that may open the safe, and empties it.

It is the right place for passwords, which also makes it the best place to look for them. One identity with too many rights can take every one in a minute.

### Steps
who: me = Attacker | using a server's role | laptop
who: sm = Secrets manager | the safe | lock
who: db = Database | opened by a secret | db

me > sm: "What is in here?"
The names alone are helpful: prod/payments/db, for example.
log: sm | AWS CloudTrail | in the cloud
eventName = ListSecrets ! Programs know which secret they want. They do not ask for the list.
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/ReportsRole/i-0a1b2c3d4e5f67890

me > sm: Open them all
One request for each, or up to twenty at a time.
log: sm | AWS CloudTrail | in the cloud
eventName = GetSecretValue
requestParameters.secretId = prod/payments/db ! The reports server has nothing to do with payments.
sourceIPAddress = 203.0.113.18
then: The secret itself is never written in the log. Dozens of these in a minute, with different names, is somebody emptying the safe.

me > db: Sign in with what they found
Now they have a real password for a real system.
quiet: Look at the database's own sign-ins, for that account from a new address.

### Check
- List the secrets that were read, and change each one, beginning with the most harmful.
- Compare the list with what that identity usually reads.
- Look at the systems that those secrets open, from the minute they were read.

### Normal
Each program reads its own one or two secrets, when it starts or every hour. A deployment may read several at once.

### Stop
- Let each identity read its own secrets by name, and nothing else. Do not allow the list.
- Change secrets by machine, every month or more often, so that a stolen one soon goes stale.
- Put a false secret in the safe that nothing uses, and sound the alarm if it is ever read.

### Find
Secrets read in AWS | CloudTrail, where eventName is GetSecretValue or BatchGetSecretValue | AWS | log | Count the different names for each identity.
Secrets read in Azure | SecretGet and SecretList, in the Key Vault AuditEvent log | Azure | log | You must turn this log on for each vault.
Secrets read in Vault | The audit device's log file | Linux | log | HashiCorp Vault. It is off until you add an audit device.

## exposed-object-storage
attack: T1530
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud
links: attack-public-cloud-snapshot-sharing, artefact-database-backups-and-dumps, attack-cloud-iam-policy-abuse
source: AWS, blocking public access | https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html
source: AWS, S3 in CloudTrail | https://docs.aws.amazon.com/AmazonS3/latest/userguide/cloudtrail-logging-s3-info.html
source: AWS, the S3 access log | https://docs.aws.amazon.com/AmazonS3/latest/userguide/LogFormat.html
source: MITRE ATT&CK, Data from Cloud Storage | https://attack.mitre.org/techniques/T1530/

Files in the cloud are kept in "buckets". One wrong setting makes a bucket open to the whole internet, and anyone who guesses the name can copy what is inside.

Nothing is hacked, and nobody signs in. People run programs that try likely names all day long, so an open bucket is soon found.

### Steps
who: you = Somebody in a hurry | wants a link to work | user
who: s3 = Bucket | corp-backups | bucket
who: me = Stranger | guesses names | laptop

you > s3: Make it public, for now
It is meant to be for ten minutes.
log: s3 | AWS CloudTrail | in the cloud
eventName = PutBucketPolicy
requestParameters.bucketName = corp-backups
requestParameters.bucketPolicy = {"Effect":"Allow","Principal":"*","Action":"s3:GetObject"...} ! A star as the principal means everybody on Earth.
then: Look for DeleteBucketPublicAccessBlock just before it. That takes off the safety catch.

me > s3: "What is in corp-backups?"
A tool tries names such as company-backup and company-dev, thousands a minute.
log: s3 | S3 server access log | in the cloud
Requester = - ! A dash means that nobody signed in.
Remote IP = 203.0.113.18
Operation = REST.GET.BUCKET ! They asked for the list of files.
HTTP status = 200

me > s3: Copy it
Each file is one ordinary download.
log: s3 | S3 server access log | in the cloud
Requester = -
Operation = REST.GET.OBJECT
Key = 2026/customers.sql.gz ! This is what they took.
Bytes Sent = 418220113
then: This log is off until you turn it on. Without it, you may never know what was taken.

### Check
- Close it first. Then work out how long it was open, from the changes to its policy.
- List what was downloaded by people who did not sign in. If you kept no log, assume all of it.
- Look for passwords and keys among the files, and change them.

### Normal
Websites keep pictures and downloads in public buckets on purpose. Those hold nothing else, and are named for what they are.

### Stop
- Turn on "Block Public Access" for the whole account, so that no single bucket can be opened by mistake.
- Keep things that are meant to be public in an account of their own.
- Turn on access logs for buckets that hold anything private.

### Find
Is the account protected? | aws s3control get-public-access-block --account-id 111122223333 | AWS | command | All four settings should be true.
Is one bucket public? | aws s3api get-bucket-policy-status --bucket corp-backups | AWS | command | IsPublic should be false.
In Azure | "Allow Blob anonymous access", on each storage account | Azure | store | It should be disabled.

## public-cloud-snapshot-sharing
attack: T1537, T1578.001
links: artefact-vm-snapshots-and-disk-images, attack-exposed-object-storage, attack-cloud-account-takeover
source: AWS, sharing snapshots | https://docs.aws.amazon.com/ebs/latest/userguide/ebs-modifying-snapshot-permissions.html
source: AWS, blocking public snapshots | https://docs.aws.amazon.com/ebs/latest/userguide/block-public-access-snapshots.html
source: MITRE ATT&CK, Transfer Data to Cloud Account | https://attack.mitre.org/techniques/T1537/

A snapshot is a copy of a server's whole disk, made for backup. The attacker makes one and shares it with their own cloud account. The disk is now theirs to read, at leisure.

No data crosses your network, so there is nothing for a firewall to see. The cloud moves it from one customer to another, just as it was built to do.

### Steps
who: me = Attacker | using a stolen key | laptop
who: vol = Disk of your database server | 500 GB | db
who: out = Attacker's own account | in the same cloud | cloud

me > vol: Make a copy of the disk
The server carries on running, and notices nothing.
log: vol | AWS CloudTrail | in the cloud
eventName = CreateSnapshot
userIdentity.userName = build-bot ! Your backups are made by the backup service, not by this.
requestParameters.volumeId = vol-0f9e8d7c6b5a43210

me > out: Share it with my account
One setting names who may use the copy. It can also say "everybody".
log: vol | AWS CloudTrail | in your own cloud account
eventName = ModifySnapshotAttribute ! The line to set an alert on.
requestParameters.snapshotId = snap-0123456789abcdef0
requestParameters.createVolumePermission.add.items = userId 999988887777 ! Not one of yours. "group all" would mean public.

out > out: Attach it to a server and read it
They now have every file, the database and any keys that were on the disk.
quiet: This is in the attacker's account. You will not see it, and taking the share away does not take back a copy they have made.

### Check
- Look up the account number. It may be a supplier, or a mistake, or nobody that you know.
- Treat everything on that disk as copied, and change the passwords and keys on it.
- Look for more: other disks, database snapshots (RDS) and machine images (AMI) can be shared in the same way.

### Normal
Companies with several accounts share snapshots between them. Keep a list of your account numbers, and compare.

### Stop
- Turn on "Block public access" for snapshots, in every region.
- Encrypt disks with your own key. A copy cannot then be opened, unless the key is shared too.
- Take the right to share snapshots away from everything but your backup system.

### Find
Shared with whom? | aws ec2 describe-snapshot-attribute --attribute createVolumePermission --snapshot-id snap-... | AWS | command | Check each one that you did not expect.
Public ones of yours | aws ec2 describe-snapshots --owner-ids self --restorable-by-user-ids all | AWS | command | The answer should be empty.
Other kinds | ModifyDBSnapshotAttribute and ModifyImageAttribute, in CloudTrail | AWS | log | For databases and for machine images.

## cloud-audit-log-tampering
attack: T1685.002
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud, ref-cloud-saas-email-google-cloud-audit-logs
links: attack-log-clearing-and-defence-impairment, attack-cloud-account-takeover
source: AWS, looking after CloudTrail | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/best-practices-security.html
source: AWS, deleting a trail | https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html
source: MITRE ATT&CK, Disable or Modify Cloud Log | https://attack.mitre.org/techniques/T1685/002/

The cloud keeps a diary of who did what. The attacker stops it, narrows it, or deletes the pages, so that what they do next is not written down.

Without the diary, you cannot say what was taken, or even that somebody was there. Happily, switching it off is itself an entry, and nearly always a true alarm.

### Steps
who: me = Attacker | has an administrator's key | laptop
who: ct = The diary | AWS CloudTrail | log
who: s3 = Where old pages are kept | a storage bucket | bucket

me > ct: Stop writing
One command, and the diary is closed.
log: ct | AWS CloudTrail | in the cloud
eventName = StopLogging ! Alert on this, and wake somebody up.
requestParameters.name = org-trail
userIdentity.arn = arn:aws:iam::111122223333:user/adm.wong

me > ct: Or, more quietly, write less
The diary stays open, but no longer covers the part that they are interested in.
log: ct | AWS CloudTrail | in the cloud
eventName = PutEventSelectors ! It now says "none" for the storage they are about to copy.
requestParameters.trailName = org-trail

me > s3: Tear out the old pages
The files are kept in ordinary storage, and can be deleted like any others.
log: s3 | AWS CloudTrail | in the cloud
eventName = DeleteObjects
requestParameters.bucketName = org-trail-logs ! Nothing should ever delete from here except the clock.
then: Only if you record actions on files in that bucket. Turn that on for this one, even if for no other.

ct > ct: The last 90 days are still there
AWS keeps its own list of the main actions, which nobody can switch off.
quiet: Look in "Event history". It holds no storage downloads, and covers one region at a time.

### Check
- Turn it on again, then find what else that identity did in the hour before.
- Read Event history, and any other log that has a different owner: the network, the servers, the bill.
- Note the gap, with its start and end. You will need it for the report.

### Normal
Trails change once or twice a year, when somebody reorganises them. It is planned, and somebody can tell you why.

### Stop
- Send every account's diary to one separate account, which nobody uses for anything else.
- Forbid turning it off with a rule above the accounts, and lock the files so they cannot be deleted (S3 Object Lock).
- Turn on file validation, which shows if any page has been changed.

### Find
Attempts on the diary in AWS | StopLogging, DeleteTrail, UpdateTrail and PutEventSelectors | AWS | log | Events from cloudtrail.amazonaws.com.
In Azure | Microsoft.Insights/diagnosticSettings/delete, in the activity log | Azure | log | It stops logs being sent on. The activity log itself cannot be switched off.
In Google Cloud | google.logging.v2.ConfigServiceV2.DeleteSink and UpdateSink | Google Cloud | log | In the Admin Activity log, which is always on.

## serverless-function-abuse
attack: T1648
links: attack-cloud-role-privilege-escalation, attack-cloud-iam-policy-abuse, attack-secrets-manager-theft
source: AWS, Lambda in CloudTrail | https://docs.aws.amazon.com/lambda/latest/dg/logging-using-cloudtrail.html
source: AWS, settings for a function | https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html
source: AWS, what a function is allowed to do | https://docs.aws.amazon.com/lambda/latest/dg/lambda-permissions.html
source: MITRE ATT&CK, Serverless Execution | https://attack.mitre.org/techniques/T1648/

A cloud function is a small program that runs when something happens, with no server for you to look after. The attacker changes its code, or adds one of their own, and the cloud runs it for them.

There is no computer to put antivirus on. The function also has a role, and can do whatever that role may do, each time it runs.

### Steps
who: me = Attacker | with a stolen key | laptop
who: fn = Cloud function | runs on each order | function
who: out = Attacker's server | receives the copy | server

me > fn: Read its settings
People leave database passwords in a function's settings.
log: fn | AWS CloudTrail | in the cloud
eventName = GetFunction20150331v2 ! It also gives a link to download the code.
userIdentity.userName = build-bot
requestParameters.functionName = process-order

me > fn: Replace the code
The new code does the same job, and sends a copy of each order elsewhere.
log: fn | AWS CloudTrail | in the cloud
eventName = UpdateFunctionCode20150331v2
sourceIPAddress = 203.0.113.18 ! Your code is put live by the build system, not from here.
requestParameters.functionName = process-order

fn > out: Send each order, as it comes
It works perfectly, so nobody complains.
log: fn | The function's own log | in the cloud
Duration = 912.40 ms ! It used to take about 90. It is now waiting for a server on the internet.
Max Memory Used = 74 MB

### Check
- Compare the code that is running with the code in your repository. The two should be the same.
- Look for new functions, new versions, and new things that set them off, such as timers.
- Change every password in the function's settings.

### Normal
Functions are updated by each release, sometimes many times a day. The identity and the address are always those of the build system.

### Stop
- Let only the build system change functions, and sign the code.
- Keep passwords in a secrets manager, not in the settings.
- Give each function its own role, with only the few rights that it needs.

### Find
Changes to functions | CloudTrail, events from lambda.amazonaws.com beginning Create, Update or Add | AWS | log | The names have a date on the end, so search for the beginning.
Is it still our code? | aws lambda get-function-configuration --function-name process-order --query CodeSha256 | AWS | command | Compare it with the value from your build.
Open to everybody? | aws lambda get-policy --function-name process-order | AWS | command | Look for "Principal": "*".

## cryptojacking
attack: T1496.001
tools: XMRig
events: ref-linux-linux-process-utilities-ps-top-and-lsof
links: attack-cloud-account-takeover, attack-container-runtime-socket-abuse, attack-poisoned-container-images, service-docker-engine-api
source: Microsoft, cryptojacking in the cloud | https://www.microsoft.com/en-us/security/blog/2023/07/25/cryptojacking-understanding-and-defending-against-cloud-compute-resource-abuse/
source: AWS GuardDuty, findings about servers | https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-ec2.html
source: MITRE ATT&CK, Compute Hijacking | https://attack.mitre.org/techniques/T1496/001/

Making digital coins takes a great deal of electricity and computing. The attacker uses your computers for it, and leaves you with the bill.

Nothing is stolen or broken, so people treat it as a nuisance. But someone got in to put it there, and the next visitor through the same hole may want more than coins.

### Steps
who: me = Attacker | with a stolen login | laptop
who: cld = Your cloud account | has a credit card behind it | cloud
who: vm = New servers | the biggest there are | server
who: pool = Mining pool | shares out the work | globe

me > cld: Start fifty large servers
They pick machines with graphics cards, in every region that will allow it.
log: cld | AWS CloudTrail | in the cloud
eventName = RunInstances
awsRegion = sa-east-1 ! A region you do not use.
requestParameters.instanceType = g5.48xlarge ! Among the most expensive on the list.
requestParameters.instancesSet.items.maxCount = 50

vm > pool: Ask for work
The mining program connects to a pool, and stays connected.
log: vm | Zeek dns.log | on your network
query = pool.miner.example ! Many real pools have "pool", "xmr" or the name of a coin in the address.
qtype_name = A
then: GuardDuty raises CryptoCurrency:EC2/BitcoinTool.B!DNS for this.

vm > vm: Run flat out, day and night
On a server you already had, everything else slows down.
log: vm | systemd journal | on a server you already had
SYSLOG_IDENTIFIER = CRON
MESSAGE = (www-data) CMD (/tmp/.X11/kworker --threads=8) ! It is named after a part of Linux, but it lives in a hidden folder in /tmp.

### Check
- Find how they got in: a stolen key, an open Docker port, or a hole in a website. Deleting the miner is not enough.
- Look in every region, not only the ones you use.
- Tell your cloud provider quickly. They may reduce the bill.

### Normal
Video work, machine learning and big tests also use whole machines for hours. Somebody asked for those, and they end.

### Stop
- Turn off regions that you do not use, and set limits on large machines.
- Set an alert on spending, for each day and not only for each month.
- Block known mining pools in your DNS filter.

### Find
What is using the processor? | top, or ps aux --sort=-%cpu | Linux | command | Be suspicious if top itself behaves oddly, as some miners hide from it.
Is it really part of Linux? | ls -l /proc/<pid>/exe | Linux | command | Real kernel threads have no file behind them.
New servers, everywhere | CloudTrail, where eventName is RunInstances, by region | AWS | log | In Azure, look for virtualMachines/write.
