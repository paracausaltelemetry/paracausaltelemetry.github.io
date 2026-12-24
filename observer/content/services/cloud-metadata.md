# Cloud metadata

reviewed: 2026-12-24

## aws-ec2-instance-metadata-service
ports: 80
also: IMDS, IMDSv2, AWS IMDS, 169.254.169.254, instance profile
attack: T1552.005, T1078.004
events: ref-network-telemetry-zeek
links: attack-instance-metadata-credential-theft, attack-server-side-request-forgery, artefact-aws-ec2-instance-profile-credentials
source: AWS, using the metadata service | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html
source: AWS, reading it | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instancedata-data-retrieval.html
source: AWS, moving to version 2 | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-metadata-transition-to-version-2.html

Every server in Amazon's cloud can ask 169.254.169.254 about itself: its name, its region, and a set of temporary keys for whatever it is allowed to do.

Anything on the server can ask, a website with a hole in it too. Version 1 hands over the keys for one simple web request, which is how several large thefts began.

### Steps
who: app = Program on the server | needs a key | app
who: md = 169.254.169.254 | answers only this server | cloud
who: aws = AWS | accepts the key | cloud

app > md: "May I have a token?"
Version 2 starts with a PUT request, which most tricked websites cannot send.
quiet: No log on the server or in CloudTrail shows this. ~ A program that skips this step is using version 1. The MetadataNoToken figure in CloudWatch counts each time that happens.

app > md: "And the keys for my role?"
They last a few hours, and are replaced before they run out.
quiet: Still nothing, as the question never leaves the machine. ~ If a website asked on a stranger's behalf, its own access log is the only witness. Search it for 169.254.

app > aws: Use the keys
From here on, each request has a name on it: the role, and the server.
log: aws | AWS CloudTrail | in the cloud account
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/shop-web/i-0abc1234567890def
eventName = GetObject ~ GetCallerIdentity ! "Who am I?" Programs know. Thieves ask.
sourceIPAddress = 192.0.2.44 ~ 198.51.100.91 ! Not the server's address. The keys have been taken somewhere else.

### Check
- For each server's role, look for requests from an address that is not the server's.
- Watch MetadataNoToken until it has been at nought for a week, then turn off version 1.
- Look at what each role may do. A web server rarely needs to list every bucket.

### Normal
Quiet questions every few minutes from the cloud's own tools, and new keys several times a day.

### Stop
- Insist on version 2 for every server, old ones too.
- Keep the hop limit at 1, so that containers cannot reach it, unless they must.
- Give servers that need no keys no role at all.

### Find
Which servers still allow version 1 | aws ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]" | Any | command | "optional" means that version 1 still works.
Insist on version 2 | aws ec2 modify-instance-metadata-options --instance-id i-0abc1234567890def --http-tokens required | Any | command | Check that nothing depends on version 1 first.
In CloudTrail | userIdentity.sessionContext.ec2RoleDelivery | Cloud | log | 1.0 or 2.0: which version the keys came from.

## azure-instance-metadata-service
ports: 80
also: Azure IMDS, managed identity, 169.254.169.254
attack: T1552.005, T1078.004
events: ref-cloud-saas-email-azure-logging-and-defender-for-cloud
links: attack-instance-metadata-credential-theft, attack-workload-identity-abuse, artefact-azure-managed-identity-access-tokens
source: Microsoft, the metadata service | https://learn.microsoft.com/en-us/azure/virtual-machines/instance-metadata-service
source: Microsoft, getting a token | https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/how-to-use-vm-token
source: Microsoft, the managed identity sign-in table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/aadmanagedidentitysigninlogs

A server in Azure can be given an identity of its own, with no password to look after. It collects a token for that identity from an address that only it can reach.

That is much better than a password in a file. But anybody who can run one command on the server can collect the same token, and use it from anywhere until it runs out.

### Steps
who: app = Program on the server | wants to read a vault | app
who: md = 169.254.169.254 | inside Azure | cloud
who: kv = Key Vault | checks the token | lock

app > md: "A token for Key Vault, please"
The request must carry the header "Metadata: true". A tricked website usually cannot add it.
quiet: The server keeps no record of this. ~ Look for curl or PowerShell with 169.254.169.254 on the command line, in your record of programs started.

md > app: "Here it is"
The token is good for hours, and says which service it is for.
log: md | AADManagedIdentitySignInLogs table | in the cloud account
ServicePrincipalName = vm-shop-01
ResourceDisplayName = Azure Key Vault ~ Windows Azure Service Management API ! A web server is asking to manage the cloud itself.
ResultType = 0

app > kv: "The database password, please"
Key Vault sees the identity, and the address the request came from.
log: kv | Key Vault log | in the cloud account
OperationName = SecretGet ~ SecretList ! Programs fetch one secret by name. Listing them all is looking round.
CallerIPAddress = 10.0.8.3 ~ 198.51.100.91 ! The token has left the server.

### Check
- For each identity, list which services it asked for in the last month. New ones stand out.
- Compare the address in the Key Vault log with the server's own.
- Look at the roles given to each identity. Contributor on a whole subscription is far too much.

### Normal
One sign-in for each service every several hours, as tokens are kept and used again.

### Stop
- Give each identity only the role it needs, on only the thing it needs.
- Let the vault be reached from your own network only.
- Take identities away from servers that no longer use them.

### Find
Try it | curl -s -H Metadata:true --noproxy '*' 'http://169.254.169.254/metadata/instance?api-version=2025-04-07' | Linux | command | On the server itself. It shows no secrets.
Which identity a server has | az vm identity show -g shop-rg -n vm-shop-01 | Any | command | Use your own group and server name.
What it may do | az role assignment list --assignee <id> --all | Any | command | Take the id from the command above.

## google-cloud-metadata-server
ports: 80
also: GCE metadata, metadata.google.internal, 169.254.169.254, default service account
attack: T1552.005, T1078.004
events: ref-cloud-saas-email-google-cloud-audit-logs
links: attack-instance-metadata-credential-theft, artefact-google-cloud-service-account-keys-and-workload-tokens, attack-cloud-role-privilege-escalation
source: Google, the metadata server | https://docs.cloud.google.com/compute/docs/metadata/overview
source: Google, asking it questions | https://docs.cloud.google.com/compute/docs/metadata/querying-metadata
source: Google, service accounts on servers | https://docs.cloud.google.com/compute/docs/access/service-accounts

Google's servers ask metadata.google.internal who they are and what to run when they start. It also gives out tokens for the server's own account.

Start-up scripts and settings are kept here as well, and people put passwords in them. Many older projects gave each server an account that can change nearly everything.

### Steps
who: app = Program on the server | wants to read a file | app
who: md = Metadata server | answers only this server | cloud
who: gc = Google Cloud | accepts the token | bucket

app > md: "What was I told to run at start-up?"
Each question needs the header "Metadata-Flavor: Google".
quiet: There is no log of these questions. ~ Anybody on the server can read the start-up script, with any password in it.

app > md: "A token for my account"
It lasts about an hour. The permissions of the account decide what it opens.
quiet: Not logged either. ~ The first trace appears in the next step, so that is the one to watch.

app > gc: "Give me reports/may.csv"
The audit log names the account and the address, for the kinds of request that you asked it to keep.
log: gc | Google Cloud audit log | in the cloud account
protoPayload.authenticationInfo.principalEmail = shop-web@example-project.iam.gserviceaccount.com
protoPayload.methodName = storage.objects.get ~ google.iam.admin.v1.CreateServiceAccountKey ! Making a key that never runs out, to come back with later.
protoPayload.requestMetadata.callerIp = 192.0.2.44 ~ 198.51.100.91

### Check
- Find servers that still use the default account, whose address ends in -compute@developer.gserviceaccount.com.
- Read the start-up scripts and settings of each server, and take any passwords out.
- Look for new keys made by an account that belongs to a server.

### Normal
Servers renewing their tokens about once an hour, and always calling from their own addresses.

### Stop
- Give each server its own account with a small role, not the default one.
- Turn on the log for reading data, wherever the data matters. It is off at first for most services.
- Keep secrets in Secret Manager, and never in a start-up script.

### Find
What a server was told | gcloud compute instances describe shop-01 --zone europe-west2-a | Any | command | Look under metadata and serviceAccounts.
Settings shared by all | gcloud compute project-info describe | Any | command | Every server in the project can read these.
Ask it yourself | curl -s -H 'Metadata-Flavor: Google' 'http://metadata.google.internal/computeMetadata/v1/?recursive=true' | Linux | command | On the server itself. The answer holds everything, so do not paste it anywhere.
