# Cloud, containers and build systems

reviewed: 2026-12-27

## cloud-saas-email-azure-logging-and-defender-for-cloud
also: Azure activity log, AzureActivity, Azure resource logs, diagnostic settings, SecurityAlert
tools: *Microsoft Defender for Cloud
links: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, attack-cloud-role-privilege-escalation, attack-cloud-audit-log-tampering, attack-cloud-iam-policy-abuse, artefact-azure-managed-identity-access-tokens
source: Microsoft, the activity log | https://learn.microsoft.com/en-us/azure/azure-monitor/fundamentals/activity-log
source: Microsoft, what each kind of entry holds | https://learn.microsoft.com/en-us/azure/azure-monitor/fundamentals/activity-log-schema
source: Microsoft, the columns of AzureActivity | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/azureactivity
source: Microsoft, resource logs | https://learn.microsoft.com/en-us/azure/azure-monitor/logs/resource-logs
source: Microsoft, Defender for Cloud alerts | https://learn.microsoft.com/en-us/azure/defender-for-cloud/alerts-overview
source: Microsoft, the az command for it | https://learn.microsoft.com/en-us/cli/azure/monitor/activity-log

Azure's activity log records each change to what you own there: a server made, a firewall opened, a person given more power. It is on from the first day, and Microsoft keeps it for 90 days.

It covers changes and not use. Who read a file or a secret is in a second kind, the resource logs, and those stay off until you turn them on. Defender for Cloud reads what it can and raises alerts.

### Record
log: AzureActivity | in Log Analytics
Caller = build@corp.example ~ sam@corp.example | Who asked. A person has an email address, and a program has a long ID. ! Sam works in sales.
CallerIpAddress = 198.51.100.20 ~ 203.0.113.52 | Where they asked from. ! Not one of the company's addresses.
OperationNameValue = MICROSOFT.STORAGE/STORAGEACCOUNTS/WRITE ~ MICROSOFT.AUTHORIZATION/ROLEASSIGNMENTS/WRITE | What was done: who makes the thing, the thing, and the verb. ! This one gives somebody power over part of Azure.
ActivityStatusValue = Success | How it went. One change often has two lines, a start and a finish.
CategoryValue = Administrative | Which kind of entry. Changes are Administrative.
ResourceGroup = SHOP-WEB | The folder that holds the thing that was changed.
CorrelationId = 6f1c2b7e-3d41-4f0a-9b58-1c0de4a7f210 | The same on every line that belongs to one request.
then: A request that Azure turned down because of who asked is not written here at all. An empty log does not mean that nobody tried.

### Which
Where to look
AzureActivity | Changes to what you own, in Azure's own words.
SecurityAlert | What Defender for Cloud thinks is wrong.
AzureDiagnostics, or a table of its own | Resource logs, such as each secret read from a Key Vault.
SigninLogs | Who signed in. It belongs to Entra ID and not to Azure.

### Check
- Look for "write" on role assignments, and ask the person named whether they did it.
- Look for "delete" on diagnostic settings. That turns a log off.
- Put the times next to the sign-in log. The change and the sign-in should come from the same address.

### Commands
```kql Power given to somebody in the last week
AzureActivity
| where TimeGenerated > ago(7d)
| where OperationNameValue =~ "Microsoft.Authorization/roleAssignments/write"
| where ActivityStatusValue == "Success"
| project TimeGenerated, Caller, CallerIpAddress, ResourceGroup, CorrelationId
```
```kql Logging turned off
AzureActivity
| where OperationNameValue =~ "Microsoft.Insights/diagnosticSettings/delete"
| project TimeGenerated, Caller, CallerIpAddress, ActivityStatusValue
```
```bash One person's changes, without Log Analytics
az monitor activity-log list --caller sam@corp.example --offset 7d --max-events 200
```

### Mistakes
- Waiting too long. After 90 days the entries are gone, unless you sent them somewhere else.
- Looking in one subscription. Each has its own activity log.
- Expecting reads. Listing or opening something leaves nothing in this log.

### Stop
- Add a diagnostic setting that sends the activity log to Log Analytics or to storage, so that it outlives the 90 days.
- Turn on resource logs for whatever holds secrets or customers' data, beginning with Key Vault and storage.

## cloud-saas-email-google-cloud-audit-logs
also: GCP audit logs, Admin Activity, Data Access logs, protoPayload, Cloud Logging, CreateServiceAccountKey, SetIamPolicy
tools: *Google Cloud Logging, gcloud logging
links: artefact-google-cloud-service-account-keys-and-workload-tokens, attack-cloud-iam-policy-abuse, attack-cloud-access-key-theft, attack-cloud-audit-log-tampering, service-google-cloud-metadata-server
source: Google, the four audit logs | https://docs.cloud.google.com/logging/docs/audit
source: Google, reading an entry | https://docs.cloud.google.com/logging/docs/audit/understanding-audit-logs
source: Google, the fields of AuditLog | https://docs.cloud.google.com/logging/docs/reference/audit/auditlog/rest/Shared.Types/AuditLog
source: Google, turning on Data Access logs | https://docs.cloud.google.com/logging/docs/audit/configure-data-access
source: Google, how long logs are kept | https://docs.cloud.google.com/logging/quotas
source: Google, what IAM records | https://docs.cloud.google.com/iam/docs/audit-logging
source: Google, the gcloud command | https://docs.cloud.google.com/sdk/gcloud/reference/logging/read
source: Google, looking after service account keys | https://docs.cloud.google.com/iam/docs/best-practices-for-managing-service-account-keys

Google Cloud writes four audit logs. Admin Activity holds every change, and nobody can turn it off. Data Access holds who read what, and for nearly everything it is off until you ask for it.

An entry cannot be altered after it has been written, not even by an administrator. That makes these logs a good place to begin when you no longer know whom to trust.

### Record
log: Admin Activity log entry | in Cloud Logging
protoPayload.methodName = google.iam.admin.v1.CreateServiceAccount ~ google.iam.admin.v1.CreateServiceAccountKey | What was done. ! A key is a password in a file. Whoever has it can be that account from anywhere.
protoPayload.serviceName = iam.googleapis.com | Which part of Google Cloud.
protoPayload.resourceName = projects/corp-shop ~ projects/-/serviceAccounts/104587213390025518217 | What it was done to. ! The account that now has another key.
protoPayload.authenticationInfo.principalEmail = terraform@corp-shop.iam.gserviceaccount.com ~ jo@corp.example | Who asked. ! Here these changes are made by a program, and never by hand.
protoPayload.requestMetadata.callerIp = 198.51.100.20 ~ 203.0.113.52 | Where they asked from. ! Nobody at the company has used this address before.
protoPayload.requestMetadata.callerSuppliedUserAgent = Terraform/1.13.4 ~ gcloud/540.0.0 | What they used. The caller fills this in, so it can be false. ! Somebody typed a command.
protoPayload.authorizationInfo.granted = true | Whether they were allowed to.
then: When the caller itself used a key, authenticationInfo.serviceAccountKeyName says which one.

### Which
The four logs
Admin Activity | Changes. Always on, and kept for 400 days.
Data Access | Reads. Off except for BigQuery, and kept for 30 days unless you say otherwise.
System Event | Changes that Google made by itself, such as moving a server.
Policy Denied | Requests that a security policy refused.

### Check
- Search for SetIamPolicy, which changes who may do what.
- Search for CreateServiceAccountKey, and ask where each new file went.
- See whether Data Access is on for what matters. If it is off, you cannot say what was read.

### Commands
```bash New service account keys in the last month
gcloud logging read \
  'logName:"cloudaudit.googleapis.com%2Factivity" AND protoPayload.methodName="google.iam.admin.v1.CreateServiceAccountKey"' \
  --freshness=30d --project=corp-shop \
  --format="table(timestamp, protoPayload.authenticationInfo.principalEmail, protoPayload.requestMetadata.callerIp)"
```
```bash Everything one account changed
gcloud logging read \
  'logName:"cloudaudit.googleapis.com%2Factivity" AND protoPayload.authenticationInfo.principalEmail="jo@corp.example"' \
  --freshness=7d --project=corp-shop --limit=50
```

### Mistakes
- Forgetting "--freshness". Without it, gcloud only looks at the last day.
- Searching one project. A thief may have made a new one, so search the whole organisation.
- Taking callerIp as a place. For a request from inside Google Cloud it may be a private address, or hidden.

### Stop
- Turn on Data Access logs for storage, secrets and databases, and expect to pay for the space they take.
- Send every project's logs to one place that few people can open.
- Give programs a way to sign in without a key file, and set a policy that refuses new keys.

## cloud-saas-email-microsoft-365-and-entra-telemetry
also: Entra sign-in logs, Azure AD sign-in logs, SigninLogs, OfficeActivity, Unified Audit Log, device code sign-in
tools: Microsoft Purview, *Entra ID
links: attack-adversary-in-the-middle-phishing-and-cookie-theft, attack-mfa-fatigue, attack-business-email-compromise, attack-oauth-consent-phishing, attack-conditional-access-policy-tampering, ref-cloud-saas-email-saas-audit-and-session-investigation
source: Microsoft, sign-in logs | https://learn.microsoft.com/en-us/entra/identity/monitoring-health/concept-sign-ins
source: Microsoft, the columns of SigninLogs | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs
source: Microsoft, sign-ins that nobody sees | https://learn.microsoft.com/en-us/entra/identity/monitoring-health/concept-noninteractive-sign-ins
source: Microsoft, the columns of OfficeActivity | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/officeactivity
source: Microsoft, the columns of AuditLogs | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/auditlogs
source: Microsoft, how long Entra keeps logs | https://learn.microsoft.com/en-us/entra/identity/monitoring-health/reference-reports-data-retention
source: Microsoft, how long Purview keeps logs | https://learn.microsoft.com/en-us/purview/audit-solutions-overview
source: Microsoft, signing in with a device code | https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-authentication-flows

Two systems keep these records. Entra ID writes down each sign-in, and each change to accounts and rules. Microsoft 365 writes down what people then do with mail, files and Teams.

You nearly always need both. The first says how somebody got in, and the second says what they read, sent or changed once they were there.

### Record
log: SigninLogs | in Entra ID
UserPrincipalName = jo@corp.example | Which account.
AppDisplayName = Office 365 Exchange Online ~ Microsoft Authentication Broker | What they signed in to. ! Jo has never used this one.
IPAddress = 198.51.100.20 ~ 203.0.113.52 | Where from. ! Not an address that Jo has used before.
Location = GB ~ NL | The country of that address. ! Jo was in the office that day.
ResultType = 0 | 0 means that it worked. Any other number is a reason why it did not.
AuthenticationProtocol = none ~ deviceCode | How they signed in, when it was not the ordinary way. ! Meant for televisions and meeting rooms. Thieves send people a code and ask them to type it in.
AuthenticationRequirement = multiFactorAuthentication | What was asked for. It does not promise that the right person answered.
ConditionalAccessStatus = success ~ notApplied | Whether one of your sign-in rules was used. ! None of your rules covered this sign-in.
ClientAppUsed = Browser ~ Mobile Apps and Desktop clients | The kind of program. ! It does not fit how Jo works.
DeviceDetail.isCompliant = true ~ false | Whether it was a computer that the company looks after. ! It was somebody else's.
then: Next, look for the same SessionId in the sign-ins that nobody sees. They show how long it was used, and where.

### Which
Where to look
SigninLogs | Sign-ins that a person took part in.
AADNonInteractiveUserSignInLogs | Sign-ins that an app made for a person later, with no question asked.
AuditLogs | Changes: new accounts, new second factors, new apps, new rules.
OfficeActivity | Mail, files and Teams.
Purview audit search | The same Microsoft 365 events and more, without Sentinel.

### Check
- Compare the sign-in with the last month of the same account: country, address, device and app.
- Look at AuditLogs just after it. A new second factor or a new app is how somebody stays.
- Look at the mailbox next. A new inbox rule that hides or forwards mail is the usual sign of fraud.

### Commands
```kql Sign-ins with a device code that worked
SigninLogs
| where TimeGenerated > ago(14d)
| where AuthenticationProtocol == "deviceCode" and ResultType == "0"
| project TimeGenerated, UserPrincipalName, AppDisplayName, IPAddress, Location
```
```kql New inbox rules
OfficeActivity
| where TimeGenerated > ago(14d)
| where Operation in ("New-InboxRule", "Set-InboxRule")
| project TimeGenerated, UserId, ClientIP, Operation, Parameters
```
```kql Where one session was used
union SigninLogs, AADNonInteractiveUserSignInLogs
| where SessionId == "PASTE-THE-SESSION-ID"
| summarize First = min(TimeGenerated), Last = max(TimeGenerated) by IPAddress, AppDisplayName
```

### Normal
Phones and laptops make many quiet sign-ins a day. An address may change when somebody travels, uses a VPN or moves from Wi-Fi to a mobile network.

### Stop
- Send the logs to Sentinel or to storage. Entra keeps them for 7 days on the free plan and 30 on the paid ones.
- Block device code sign-in for everybody who does not need it.
- Check that Purview auditing is on. It keeps most records for 180 days.

## cloud-saas-email-saas-audit-and-session-investigation
also: SaaS audit log, stolen session, single sign-on investigation, revoke sessions, session token
tools: GitHub audit log
attack: T1078.004, T1550.001
links: ref-cloud-saas-email-microsoft-365-and-entra-telemetry, attack-session-hijacking, attack-application-token-theft, attack-adversary-in-the-middle-phishing-and-cookie-theft, artefact-application-access-and-refresh-tokens, service-saml-federation
source: Microsoft, taking away a person's access | https://learn.microsoft.com/en-us/entra/identity/users/users-revoke-access
source: Microsoft, the columns of SigninLogs | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs
source: GitHub, what its audit log records | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization
source: GitHub, reviewing the audit log | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization
source: GitHub, finding what one token did | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/identifying-audit-log-events-performed-by-an-access-token

A company may use a hundred web apps, for code, sales, chat and pay. People sign in once, at one service, and it vouches for them to all the others. Each app then keeps its own log, if you pay for it.

So one story is spread over two logs. The sign-in service knows who came in and how. After that only the app knows what they did, and a stolen token never goes near the sign-in service.

### Steps
who: jo = Jo's laptop | where the work is done | laptop
who: idp = Sign-in service | here, Entra ID | key
who: app = The web app | here, GitHub | cloud

jo > idp: Sign in once
A password and a second factor, in the morning.
log: idp | SigninLogs | in Entra ID
UserPrincipalName = jo@corp.example
AppDisplayName = GitHub
IPAddress = 198.51.100.20
ResultType = 0
then: This is the only place that shows how Jo proved who they were.

idp > app: "This is Jo"
The app believes the sign-in service and starts a session of its own.
log: app | Audit log | in GitHub
action = org.sso_response
actor = jo-corp
org = corp
then: Two sessions exist from now on, one at each end. Ending one does not have to end the other.

jo > app: Copy some code
From here on, the sign-in service sees nothing. Anybody who holds Jo's token can do this, from any computer.
log: app | Audit log | in GitHub
action = git.clone
actor = jo-corp
repo = corp/website ~ corp/payroll ! Jo has never opened this one.
programmatic_access_type = SSH key ~ Personal access token ! Jo works with a key. This is a token that was made for a script last year.
user_agent = git/2.51.0 ~ python-requests/2.32.5 ! A program, and not the one that Jo uses.
then: It says Jo either way, because the token is theirs. GitHub leaves this action out of its web page, so ask the API for it or have the log sent to you.

### Check
- List the apps this person can reach, then ask each one's log about the same hours.
- Look for work in an app with no sign-in before it. That points to a stolen session or token.
- Search by token as well as by name. In GitHub, hashed_token finds everything that one token did.

### Commands
```kql Which apps this person signed in to
SigninLogs
| where TimeGenerated > ago(14d)
| where UserPrincipalName =~ "jo@corp.example" and ResultType == "0"
| summarize Last = max(TimeGenerated), Addresses = make_set(IPAddress) by AppDisplayName
```
```text What one person did, in GitHub's own audit log search
actor:jo-corp created:>=2026-11-20
```

### Mistakes
- Changing the password and stopping there. The app may go on trusting the session it gave out.
- Taking the name in the log as proof of the person. It only says whose session or token was used.
- Finding out during an incident that the app's log costs extra, or goes back only a few weeks.

### Stop
- End the session in both places: at the sign-in service, and in the app. Then take away tokens and keys that the person made there.
- Have each important app send its log to you, and write down how far back each one goes.
- Ask GitHub to show addresses in its audit log. An owner of the enterprise has to turn that on.

## containers-devsecops-ci-cd-pipeline-telemetry
also: GitHub Actions logs, build pipeline logs, workflow run, self-hosted runner, secrets_passed
tools: GitHub Actions
links: attack-ci-cd-secret-leakage, attack-supply-chain-compromise, attack-workload-identity-abuse, artefact-ci-cd-runner-and-pipeline-secrets, attack-poisoned-container-images
source: GitHub, what its audit log records | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization
source: GitHub, reviewing the audit log | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization
source: GitHub, using Actions safely | https://docs.github.com/en/actions/reference/security/secure-use
source: GitHub, signing in to a cloud without a stored key | https://docs.github.com/en/actions/concepts/security/openid-connect

A build pipeline takes code, tests it and puts it live, with nobody watching. To do that it holds the keys to your cloud, your packages and your customers' software.

It also runs whatever its instructions say, and those are a file next to the code. Somebody who can change that file can use every key it is given. The log below is GitHub's, and other build systems keep much the same facts.

### Record
log: Audit log, workflows.prepared_workflow_job | in GitHub
actor = jo-corp | Whose action set it off.
repo = corp/website | Which project.
job_name = deploy ~ test | Which part of the pipeline. ! This part should only try the code out.
job_workflow_ref = corp/website/.github/workflows/deploy.yml@refs/heads/main ~ corp/website/.github/workflows/test.yml@refs/heads/fix-typo | Which file of instructions, and from which branch. ! It came from a side branch, where nobody has reviewed it.
secrets_passed = DEPLOY_KEY ~ DEPLOY_KEY, PACKAGE_TOKEN, SIGNING_KEY | The names of the secrets it was given, and not their values. ! A test has no use for a signing key.
is_hosted_runner = true ~ false | Whether GitHub supplied a clean computer for the job. ! It ran on one of your own, which may keep what the last job left behind.
runner_name = GitHub Actions 14 ~ build-02 | The computer that did the work. ! Now that computer has to be checked too.
workflow_run_id = 11934720518 | The run. Use it to open the job's own output.
then: This record is not on GitHub's web page. Ask the API for it, export it, or have the log sent to you.

### Which
Other records to know
workflows.created_workflow_run | A run began. It gives the event, the branch and the commit.
repo.create_actions_secret | A new secret was stored.
org.register_self_hosted_runner | A computer was added to do the work.
protected_branch.policy_override | An administrator went round a rule about review.

### Check
- Read what changed in .github/workflows just before the odd run, and who approved it.
- Open the output of the run. Look for a step that nobody knows, or for text that was scrambled on purpose.
- Treat every secret in secrets_passed as stolen until you can show that it was not.

### Commands
```bash Who changed the pipeline's instructions
git log --since="30 days ago" --format="%h %an %ad %s" -- .github/workflows
```
```bash The latest runs of one project
gh run list --repo corp/website --limit 30
```
```bash Actions that are not tied to one exact version
grep -rnE "uses: .+@" .github/workflows | grep -vE "@[0-9a-f]{40}"
```

### Normal
Pipelines run all day, and bots start many of them. The same job in the same project gets the same secrets every time, which makes a change easy to see.

### Stop
- Tie each outside action to a full commit number. A version name can be moved to other code.
- Let the pipeline ask the cloud for a short-lived key each time, and store none.
- Ask for a review of any change to .github/workflows, using a CODEOWNERS file.

## containers-devsecops-kubernetes-audit-logging-and-rbac
also: K8s audit log, kube-apiserver audit, RBAC, ClusterRoleBinding, audit policy
tools: kubectl
links: service-kubernetes-api, attack-kubernetes-rbac-privilege-escalation, attack-kubernetes-secrets-theft, attack-kubernetes-service-account-token-theft, artefact-kubernetes-kubeconfig, artefact-kubernetes-service-account-tokens
source: Kubernetes, auditing | https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/
source: Kubernetes, the fields of an audit event | https://kubernetes.io/docs/reference/config-api/apiserver-audit.v1/
source: Kubernetes, the audit annotations | https://kubernetes.io/docs/reference/labels-annotations-taints/audit-annotations/
source: Kubernetes, RBAC | https://kubernetes.io/docs/reference/access-authn-authz/rbac/
source: Kubernetes, checking what somebody may do | https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/

Everything in a Kubernetes cluster is done by asking one server, the API server. Its audit log can write down each question: who asked, for what, and whether the answer was yes.

RBAC is the list of who may ask for what. Read the two together: the log says what an account did, and RBAC says what else it could have done. If you run the cluster yourself, there is no log until you set one up.

### Record
log: Audit event | on the API server
verb = get | What they wanted to do: get, list, create, delete and so on.
user.username = system:serviceaccount:shop:web | Who asked. This is a program: the account "web" in the namespace "shop".
objectRef.resource = configmaps ~ secrets | The kind of thing. ! The web shop reads its settings. It has no reason to read secrets.
objectRef.namespace = shop ~ payments | Which part of the cluster. ! Somebody else's part.
objectRef.name = web-settings ~ card-api-key | Which one. ! Now it has been read, so it has to be replaced.
sourceIPs = 10.1.4.7 ~ 203.0.113.52 | Where from. Only the last address in the list can be trusted. ! Outside the cluster. The account's token has been taken away and used elsewhere.
userAgent = web/1.4 ~ kubectl/v1.34.1 | What they used, in the caller's own words. ! That is a person at a keyboard, or somebody being careless.
responseStatus.code = 200 | 200 means that it worked. 403 means that it was refused.
annotations["authorization.k8s.io/reason"] = RBAC: allowed by RoleBinding "web/shop" of Role "web" to ServiceAccount "web/shop" ~ RBAC: allowed by ClusterRoleBinding "temp-fix" of ClusterRole "cluster-admin" to ServiceAccount "web/shop" | Which rule said yes. ! Somebody gave the web shop the whole cluster, as a quick fix.
then: At the level called Metadata you get all of this, and not what was sent or returned.

### Which
How much gets written down
None | Nothing.
Metadata | Who, what, when and the result. Right for secrets.
Request | The same, and what was sent.
RequestResponse | The same, and the answer. For a secret, that would put the secret in the log.

### Check
- Look for accounts that got a row of 403s and then a 200.
- Look for "create" on pods/exec, which is somebody opening a command line inside a container.
- Look for new RoleBindings and ClusterRoleBindings, and for any that name cluster-admin.

### Commands
```bash Who read secrets, counted
jq -r 'select(.objectRef.resource == "secrets" and (.verb == "get" or .verb == "list"))
  | [.user.username, .verb, .objectRef.namespace, .responseStatus.code] | @tsv' audit.log | sort | uniq -c | sort -rn
```
```bash What one account may do
kubectl auth can-i --list --as=system:serviceaccount:shop:web --namespace=shop
```
```bash Who has the whole cluster
kubectl get clusterrolebindings -o json |
  jq -r '.items[] | select(.roleRef.name == "cluster-admin") | [.metadata.name, (.subjects[]? | .kind + " " + .name)] | @tsv'
```

### Normal
The cluster talks to itself all the time. Most lines are its own parts, with names that begin with "system:", asking for the same things every few seconds.

### Stop
- Start the API server with an audit policy. In a cloud service, turn on its own setting for audit logs.
- Give each program its own account with only the verbs and things it needs, and never "*".
- Send the log out of the cluster, where somebody with cluster-admin cannot reach it.
