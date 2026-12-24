# AWS cloud infrastructure

A visual reference for the parts of AWS you meet on cases: who made the call, with which credentials, against which service, and where it was logged. Every account ID, key, name and IP below is a placeholder.

## The mental model

Everything in AWS is an API call. An identity signs a request, IAM decides allow or deny, the service acts, and CloudTrail records it.

```flow
Identity[user] --signs request--> IAM[security]{aws/iam} --allow/deny--> Service API[compute] --records--> CloudTrail[mgmt]{aws/cloudtrail}
```

```terms
Account :: The security and billing boundary, identified by a 12-digit ID. Most IR scoping starts here.
Organization / OU :: Accounts grouped under a management account. Policies set on an OU apply to every account under it.
Region / AZ :: A geographic region (`eu-west-2`) made of isolated Availability Zones. Most services, and their logs, are per region.
Principal :: Whoever makes the request: root, an IAM user, an assumed role, or an AWS service.
IAM user :: A long-lived identity with a password and/or access keys (`AKIA…`). The most common leaked credential.
IAM role :: An identity with no keys of its own. You assume it and get temporary credentials (`ASIA…`).
Policy :: JSON that allows or denies actions on resources. Identity-based (attached to users and roles) or resource-based (on a bucket, key or function).
SCP :: Service control policy. The most the users and roles in an account can do, its root user included. It grants nothing, and does not touch the management account or service-linked roles.
RCP :: Resource control policy. The same idea for resources: the most that anyone, from any account, can do to your buckets, keys or secrets.
STS :: Security Token Service. Issues temporary credentials, for example when a role is assumed.
CloudTrail :: The API audit log: who called what, from where, and whether it worked.
```

### How accounts are organised

```layers
Organisation :: Management account[mgmt]{aws/organizations}, SCPs[security]{shield}
OUs :: Security OU[security]{shield}, Workloads OU[app]{app}, Sandbox OU[app]{app}
Accounts{aws/account} :: Security tools[security]{aws/security-hub}, Log archive[storage]{log}, Production[compute]{server}, Development[compute]{server}
Management account -> Security OU
Management account -> Workloads OU
Management account -> Sandbox OU
SCPs --> Workloads OU: guardrails
SCPs --> Sandbox OU
Security OU -> Log archive
Security OU -> Security tools
Workloads OU -> Production
Workloads OU -> Development
Production -> Log archive: logs
```

**Read:** an organisation trail sends every account's CloudTrail to the log archive account, where the admins of the other accounts can't delete it. Ask for that account first in an investigation.

## Identifiers

### ARN anatomy: a role

```anatomy
arn :: always "arn"
:
aws :: partition (aws, aws-cn, aws-us-gov)
:
iam :: service
:
 :: region (empty: IAM is global)
:
123456789012 :: account ID
:
role/DeployRole :: resource type / name
```

### ARN anatomy: a role session (what CloudTrail shows)

```anatomy
arn:aws:
sts :: service is sts, not iam
::
123456789012 :: account
:
assumed-role :: the identity is a role session
/
DeployRole :: role that was assumed
/
alice@example.com :: session name, set by whoever assumed it
```

**Read:** the session name is the pivot. For federated users it is usually their username or email, for EC2 it is the instance ID (`i-0abc…`), and for Lambda it is the function name.

### Key and ID prefixes

| Prefix | What it is | Lifetime |
| --- | --- | --- |
| `AKIA` | Access key ID for an IAM user (or root) | Until deleted |
| `ASIA` | Temporary access key ID from STS | 15 min to 36 h |
| `AROA` | Role unique ID (shows as `principalId`) | Permanent |
| `AIDA` | IAM user unique ID | Permanent |
| `AIPA` | EC2 instance profile ID | Permanent |
| `AGPA` | Group ID | Permanent |
| `ANPA` | Managed policy ID | Permanent |

**Read:** an `ASIA` key only works with its session token. Something issued it: an `AssumeRole*`, `GetSessionToken` or `GetFederationToken` call, or somebody signing in to the console or with `aws login`.

## Identity and STS

### AssumeRole

```sequence
Caller[user] -> STS[security]{aws/sts}: AssumeRole(RoleArn, RoleSessionName)
STS -> IAM[security]{aws/iam}: Is the caller allowed? Does the role trust them?
IAM --> STS: Allow
STS --> Caller: ASIA key, secret, session token, expiry
Caller -> Service[compute]: API call signed with the temporary credentials
note: CloudTrail logs the AssumeRole, and the ASIA key ID ties the later calls to it
```

```terms
Trust policy :: The role's resource policy: who is allowed to assume it. Changed with `UpdateAssumeRolePolicy`, a classic backdoor.
Session duration :: 1 h by default, 15 min minimum, up to the role's maximum (12 h).
Role chaining :: Assuming a role from a role session. Capped at 1 h.
External ID :: A value a third party must send when it assumes your role, so nobody else can trick it into using yours (the confused deputy problem). AWS does not treat it as a secret.
`AssumeRoleWithSAML` / `WithWebIdentity` :: Federation from an IdP (Okta, Entra ID) or OIDC (GitHub Actions, EKS). What happens inside an EKS cluster is in the [Kubernetes field guide](/field-guides/kubernetes/).
`GetSessionToken` / `GetFederationToken` :: Temporary credentials made from an IAM user's key, the first usually to add MFA. 12 h by default, 36 h at most, and they outlive the key they came from.
`GetCallerIdentity` :: "Who am I?" Needs no permission and can't be denied, so it is often the first call made with a stolen key.
```

### How long temporary credentials live

```bars
Made from an IAM user's key :: 36 :: hours
AssumeRole, role maximum :: 12 :: hours
AssumeRole default :: 1 :: hour
Role chaining :: 1 :: hour
```

### How AWS decides: policy evaluation

The order AWS documents for a request inside one account.

```decide
start :: Request arrives: denied unless something allows it
Explicit Deny in any applicable policy? :: yes :: Denied
Organization's RCPs and SCPs allow it? :: no :: Denied
Resource policy allows this exact user or session? :: yes :: Allowed
Identity policy (or a resource policy) allows it? :: no :: Denied
Permissions boundary allows it? :: no :: Denied
Session policy allows it? :: no :: Denied
end :: Allowed
```

**Read:** a call from another account needs an allow on **both** sides: the caller's identity policy and the resource's policy. A resource policy that names a role, rather than one session, still has to get past the boundary and the session policy. Role trust policies and KMS key policies must always allow the caller themselves.

### Who was it really? `userIdentity.type`

| Type | Means | Look at |
| --- | --- | --- |
| `Root` | The account root user | Should be almost never. Alert on any use |
| `IAMUser` | Long-lived user credentials | `userName`, `accessKeyId` (`AKIA`) |
| `AssumedRole` | A role session | `arn` session name, `sessionContext.sessionIssuer.arn` |
| `FederatedUser` | `GetFederationToken` session | `sessionContext.sessionIssuer` |
| `SAMLUser`, `WebIdentityUser` | Somebody from an identity provider, at the moment they assume a role | `userName`, `identityProvider` |
| `AWSAccount` | A caller from another account | `accountId` |
| `AWSService` | A service acting for you | `invokedBy` |
| `IdentityCenterUser` | IAM Identity Center (SSO) user | `onBehalfOf.userId` |

### Trace an ASIA key back to who got it

```bash
# management events made with the key: one Region at a time, last 90 days
aws cloudtrail lookup-events --region eu-west-2 \
  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=ASIAEXAMPLEKEY123456
```

**Watch for:** object reads and other data events are never in this list. Search the trail's own logs for those, and repeat the command in every Region you use.

**Then:** search the trail's logs for the `AssumeRole` event whose `responseElements.credentials.accessKeyId` is that key. Its `userIdentity` is who assumed the role, and `sourceIPAddress` is where from.

## S3

```terms
Bucket :: A container for objects. Its name is in every URL: `bucket.s3.eu-west-2.amazonaws.com`. Most names are shared by all of AWS, so once you delete a bucket somebody else can take its name.
Object / key :: A file and its full name. "Folders" are only key prefixes (`exports/2026/`).
Bucket policy :: A resource policy on the bucket. `"Principal": "*"` means anyone.
Block Public Access :: Account- and bucket-level switches that override public policies and ACLs. On by default for new buckets since April 2023.
ACLs / Object Ownership :: Legacy per-object grants. Off for new buckets ("bucket owner enforced") since April 2023.
Versioning :: Keeps old versions after overwrite or delete. Your undo button after ransomware, unless the old versions were deleted too.
Data events :: Object-level calls (`GetObject`, `PutObject`). **Not logged by CloudTrail unless enabled.**
Server access logs :: S3's own request log, delivered to another bucket. Best effort and often hours late, but with no charge per event.
```

### How a presigned URL works

```sequence
Signer[user] -> Signer: Sign GET bucket/key with own credentials (no call to AWS)
Signer --> Recipient[external]: URL with X-Amz-Credential, Expires and Signature
Recipient -> S3[storage]{aws/s3}: GET the URL (no AWS account needed)
S3 -> IAM[security]{aws/iam}: Is the signer allowed GetObject right now?
IAM --> S3: Allow
S3 --> Recipient: The object
note: With data events on, it is logged as the signer, with AuthenticationMethod QueryString
```

### Presigned URL anatomy

```anatomy
https://amzn-s3-demo-bucket.s3.eu-west-2.amazonaws.com/ :: bucket and region
q3/payroll.xlsx :: object key
?X-Amz-Algorithm=AWS4-HMAC-SHA256 :: SigV4
&X-Amz-Credential=AKIAEXAMPLE/20261025/eu-west-2/s3/aws4_request :: signer's key ID, date, region
&X-Amz-Date=20261025T101500Z :: signed at
&X-Amz-Expires=604800 :: seconds valid: 7 days at most, 12 hours if made in the console
&X-Amz-Security-Token=… :: only for temporary (ASIA) signers
&X-Amz-SignedHeaders=host :: headers the signature covers
&X-Amz-Signature=5f2b… :: signature over all of the above
```

**Read:** whoever has the URL has the object until it expires. It dies sooner if the key that signed it is deactivated or deleted, or if that key was temporary and runs out, whatever `X-Amz-Expires` says.

### Investigate a presigned URL

| Question | Answer |
| --- | --- |
| Who created it? | The key in `X-Amz-Credential`. Signing makes no API call, so there's no "create" event |
| Who used it? | CloudTrail data event or access log: `additionalEventData.AuthenticationMethod = QueryString`, plus `sourceIPAddress` |
| Can I kill one URL? | Not on its own. Deactivate the signer's key, revoke the role's sessions, or deny that object in the bucket policy |
| Stop them for good? | Deny `s3:authType` = `REST-QUERY-STRING` in the bucket policy. To allow only short-lived ones, deny a high `s3:signatureAge` (milliseconds) |

### Exposure and tampering calls

| eventName | Why it matters |
| --- | --- |
| `PutBucketPolicy` | Check for `"Principal": "*"` or an unknown account ID |
| `DeleteBucketPolicy`, `PutBucketAcl` | Access changed |
| `PutBucketPublicAccessBlock`, `DeleteBucketPublicAccessBlock` | The guard against public access switched off. For the whole account it is `PutAccountPublicAccessBlock` |
| `PutBucketReplication` | Copies every new object to another (possibly external) bucket |
| `PutBucketVersioning` (Suspended), `PutBucketLifecycle` | Prepares for destruction: no undo, automatic deletion |
| `PutBucketEncryption` | Can allow SSE-C again, which new buckets refuse since April 2026 |
| `CopyObject`, `PutObject` with SSE-C | Objects re-encrypted with a key only the attacker has: ransomware. Data events only |

**Read:** these are the names in the log. The API calls it `PutPublicAccessBlock`, but CloudTrail writes `PutBucketPublicAccessBlock`, so a search for the first finds nothing.

## Lambda

```layers
Invocation :: Trigger[app]{aws/eventbridge}, Function URL[network]{aws/api-gateway}
Function :: Lambda function[compute]{aws/lambda}, Execution role[security]{aws/iam-role}
Outputs :: CloudWatch Logs[mgmt]{aws/cloudwatch-logs}, Other services[storage]{aws/s3}
Trigger -> Lambda function: event
Function URL -> Lambda function: HTTPS
Lambda function -> Execution role: runs as
Lambda function -> CloudWatch Logs: logs
Execution role -> Other services: API calls as the role
```

```terms
Function :: Your code plus its configuration: runtime, handler, memory and timeout (30 minutes at most for most functions).
Execution role :: The role the function runs as. Its `ASIA` credentials sit in the function's environment variables.
Trigger / event source :: What invokes it: API Gateway, S3 events, EventBridge schedules, SQS.
Resource policy :: Who may invoke the function. `AddPermission` changes it.
Function URL :: A direct HTTPS endpoint. With `AuthType NONE` and a resource policy that allows everyone, anyone on the internet can call it.
Layer :: Shared code mounted into functions. A quiet place to plant a backdoor.
Environment variables :: Config, and too often secrets. Anyone allowed `GetFunction` or `GetFunctionConfiguration` can read them.
```

### Lambda calls in CloudTrail

| eventName | Watch for |
| --- | --- |
| `CreateFunction20150331` | New function with a privileged role |
| `UpdateFunctionCode20150331v2` | Code swapped: backdoor or credential stealer |
| `UpdateFunctionConfiguration20150331v2` | New env vars, layers or role |
| `AddPermission20150331v2` | Invocation opened to another account or `*` |
| `CreateFunctionUrlConfig`, `UpdateFunctionUrlConfig` | Public endpoint: check for `authType` `NONE` |
| `CreateEventSourceMapping20150331` | Persistence via a queue or stream |

**Read:** most of these names end in a date, so search by how they start. CloudTrail leaves out the new code and the environment variables, so fetch the function itself to see what changed. `Invoke` is a data event. Calls the function makes show `AssumedRole`, with the function's name as the session name.

## EC2 and the metadata service

### IMDSv2: how an instance gets its role credentials

```sequence
Process[compute]{aws/ec2-instance} -> IMDS[security]: PUT /latest/api/token (TTL header)
IMDS --> Process: Session token
Process -> IMDS: GET /latest/meta-data/iam/security-credentials/AppRole (with token)
IMDS --> Process: ASIA key, secret, session token
note: IMDSv1 skips the token step, so a single SSRF GET can steal the keys
```

```terms
IMDS :: The instance metadata service at `169.254.169.254` (or `fd00:ec2::254`), reachable only from the instance.
IMDSv1 / v2 :: v1 answers plain GETs, which SSRF can reach. v2 needs a PUT for a token first. Enforce v2.
Hop limit :: How many network hops the token's reply survives. `1` keeps it from containers. It starts at `2` on images set to require IMDSv2.
Instance profile :: The wrapper that attaches a role to an instance (`AIPA…`).
User data :: A script run at the first boot, as root. An attacker can stop the instance, change it with `ModifyInstanceAttribute` and have it run at every boot.
```

**Watch for:** GuardDuty `UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS`, meaning an instance's role keys were used from outside AWS. `InsideAWS` means from another AWS account.

## Logging map

```flow
API calls and sign-ins[user] --recorded by--> CloudTrail[mgmt]{aws/cloudtrail} --trail--> S3 bucket[storage]{aws/s3} --> SIEM[external]
Network traffic[network] --recorded by--> VPC Flow Logs[network]{aws/vpc-flow-logs} --delivered to--> S3 bucket[storage]{aws/s3} --> SIEM[external]
AWS's own copy of both[mgmt]{log} --watched by--> GuardDuty[security]{aws/guardduty} --findings--> Security Hub[security]{aws/security-hub} --> SIEM[external]
```

**Read:** GuardDuty has its own feed of CloudTrail events, flow logs and DNS queries. It works in an account that never turned those logs on, and an attacker who stops the trail does not blind it.

| Question | Log |
| --- | --- |
| Who changed what in the account? | CloudTrail management events (event history keeps 90 days with no trail) |
| Who read or wrote an object? | CloudTrail S3 data events, or S3 server access logs |
| What talked to what on the network? | VPC Flow Logs |
| What did the function print or error? | CloudWatch Logs `/aws/lambda/<function>` |
| What looked malicious? | GuardDuty findings |
| What did a resource look like on a date? | AWS Config |

### GuardDuty finding anatomy

```anatomy
UnauthorizedAccess :: threat purpose
:
IAMUser :: resource type
/
InstanceCredentialExfiltration :: threat family
.
OutsideAWS :: detection mechanism
```

**Read:** some end with `!` and a detail, such as `CryptoCurrency:EC2/BitcoinTool.B!DNS`: the clue was a DNS query.

### Read a CloudTrail record

```record
title: Somebody opens a bucket to the world. The marked parts tell the story.
{
  "userIdentity": {
    "type": "[[AssumedRole]]",
    "arn": "arn:aws:sts::123456789012:assumed-role/DeployRole/[[alice@example.com]]",
    "accessKeyId": "[[ASIAEXAMPLEKEY123456]]",
    "sessionContext": {
      "attributes": { "creationDate": "[[2026-12-12T02:58:10Z]]", "mfaAuthenticated": "false" }
    }
  },
  "eventTime": "2026-12-12T03:12:44Z",
  "eventSource": "s3.amazonaws.com",
  "eventName": "[[PutBucketPolicy]]",
  "awsRegion": "eu-west-2",
  "sourceIPAddress": "[[203.0.113.50]]",
  "userAgent": "[[[aws-cli/2.32.6]]]",
  "requestParameters": {
    "bucketName": "amzn-s3-demo-bucket",
    "bucketPolicy": { "Statement": [{ "Effect": "Allow", "Principal": "[[*]]", "Action": "s3:GetObject" }] }
  },
  "responseElements": [[null]]
}
---
What kind of caller :: A role session, so the name of a person is not in "type". It is in the ARN below.
Who it was :: The session name, after the last slash. For single sign-on it is usually the person's email address.
Which credentials :: ASIA means temporary. Search for this key to find everything else done in the same session, and the AssumeRole call that issued it.
When the session began :: Fourteen minutes before the change. Ask what else happened in between.
What they did :: Replaced the bucket's policy. Together with eventSource, this is the action to look up.
Where from :: The caller's address. Compare it with where this person normally works. A service name here means AWS made the call for you.
With what :: The command line. If this person only ever uses the console, that is a warning on its own. Callers can fake it.
The damage :: A Principal of * means everyone. With s3:GetObject, anyone who knows an object's name can now download it.
Did it work :: Yes. There is no errorCode in the record, so it succeeded. An empty response is normal for this call.
```

### CloudTrail record fields

| Field | Use |
| --- | --- |
| `eventSource` / `eventName` | Service and action: `s3.amazonaws.com` / `PutBucketPolicy` |
| `userIdentity` | Who (see the types table above) |
| `sourceIPAddress` | Caller's IP, a service name such as `lambda.amazonaws.com`, or `AWS Internal` |
| `userAgent` | CLI, SDK, console or tooling (`Boto3`, `aws-cli`, `S3 Browser`) |
| `errorCode` | Missing if the call worked. A burst of `AccessDenied` (`Client.UnauthorizedOperation` for EC2) means somebody is trying doors |
| `requestParameters` / `responseElements` | What was asked for and what came back |
| `recipientAccountId` | The account the event belongs to |
| `readOnly` | `false` means something changed |

## High-signal API calls

| eventName | Why |
| --- | --- |
| `GetCallerIdentity` | Often the first call with a stolen key |
| `ConsoleLogin` (no MFA, new country) | Account takeover |
| `AuthorizeOAuth2Access`, `CreateOAuth2Token` from two different addresses | `aws login` approved for another computer: phishing, or somebody using `--remote` |
| `GetSessionToken`, `GetFederationToken` | Sessions that outlive the key |
| `CreateAccessKey`, `CreateLoginProfile`, `CreateUser` | Persistence |
| `AttachUserPolicy`, `PutUserPolicy`, `AttachRolePolicy` | Privilege escalation |
| `UpdateAssumeRolePolicy` | Backdoored trust: an outside account can now assume the role |
| `StopLogging`, `DeleteTrail`, `UpdateTrail`, `PutEventSelectors` | Defence evasion: less is logged |
| `DeleteDetector`, `UpdateDetector`, `DisableSecurityHub`, `DisableSecurityHubV2` | Defence evasion: GuardDuty or Security Hub off |
| `GetSecretValue`, `GetParameter` (with decryption) | Credential access |
| `ScheduleKeyDeletion`, `DisableKey` | Destruction: data under that KMS key becomes unreadable. A deletion waits 7 to 30 days, so `CancelKeyDeletion` can still save it |
| `RunInstances` in an unused region | Crypto mining |
| `ListBuckets`, `DescribeInstances`, many `AccessDenied` | Discovery |

**Tune:** search every Region. A console sign-in is logged in the Region that handled it, which can be one you never use, such as `us-east-2` or `eu-north-1`.

## Containment

### Leaked access key (AKIA)

```bash
aws iam update-access-key --user-name svc-backup \
  --access-key-id AKIAEXAMPLEKEY123456 --status Inactive
# sessions already made from the key keep working, so block the user as well
aws iam attach-user-policy --user-name svc-backup \
  --policy-arn arn:aws:iam::aws:policy/AWSDenyAll
```

**Read:** a deactivated key can't make new calls, but temporary sessions made from it last up to 36 hours. The deny on the user stops those too.

**Then:** look for keys, users, login profiles and roles the attacker made with it before you rotate.

### Stolen role session (ASIA)

```bash
# the policy that "Revoke active sessions" in the console adds. Use the time now, in UTC
cat > revoke.json <<'EOF'
{ "Version": "2012-10-17",
  "Statement": [{ "Effect": "Deny", "Action": "*", "Resource": "*",
    "Condition": { "DateLessThan": { "aws:TokenIssueTime": "2026-12-24T12:00:00Z" } } }] }
EOF
aws iam put-role-policy --role-name AppRole \
  --policy-name AWSRevokeOlderSessions --policy-document file://revoke.json
```

**Watch for:** this blocks everybody's older sessions, so the real workload also stops until it gets new credentials. Roles made by IAM Identity Center can't be edited: revoke the user's session there instead.

### Compromised instance

```bash
# 1. snapshot every volume while it is still running
aws ec2 create-snapshots --instance-specification InstanceId=i-0abc123 \
  --description "IR case 1234"
# 2. swap to a security group that has no rules
aws ec2 modify-instance-attribute --instance-id i-0abc123 --groups sg-0isolate
```

**Watch for:** a new security group does not cut connections that are already open. They carry on until they time out. To stop them at once, block the traffic in the subnet's network ACL.

**Then:** revoke the instance role's sessions, as above. Keys copied from the metadata service work from anywhere. Capture memory before you stop the instance, because stopping loses it.

### Public bucket

```bash
aws s3api put-public-access-block --bucket amzn-s3-demo-bucket \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

### Malicious function

```bash
# throttle to zero: nothing runs, and the code stays for analysis
aws lambda put-function-concurrency --function-name report-sync \
  --reserved-concurrent-executions 0
```

## Hunting in SecOps

### Calls made with one key

```udm
raw = "ASIAEXAMPLEKEY123456"
```

**Then:** choose AWS CloudTrail in the Log Sources menu. A raw search finds the key wherever the parser put it.

### Defence evasion

```udm
metadata.log_type = "AWS_CLOUDTRAIL"
(metadata.product_event_type = /^(StopLogging|DeleteTrail|UpdateTrail|PutEventSelectors)$/ or
 metadata.product_event_type = /^(DeleteDetector|DisableSecurityHub(V2)?)$/ or
 metadata.product_event_type = /^(Put|Delete)(Bucket|Account)PublicAccessBlock$/ or
 metadata.product_event_type = "PutBucketReplication")
```

**Tune:** a `Put…PublicAccessBlock` is often somebody making a bucket safer. The bad ones set a value to `false`.

### Lambda code changes

```udm
metadata.log_type = "AWS_CLOUDTRAIL"
metadata.product_event_type = /^(UpdateFunction|AddPermission|CreateFunctionUrlConfig)/
```

**Tune:** field mappings depend on the CloudTrail parser version. Check one event in the UDM viewer before trusting a field.
