# Azure cloud infrastructure

Visual reference for Azure terms and mechanics on cases: tenants and subscriptions, Entra identities and tokens, RBAC, storage keys and SAS tokens, managed identities, Functions, and the logs that show it all. Every ID, key and name below is a placeholder.

## The mental model

Two planes to keep apart: **Entra ID** decides who you are (one tenant), and **Azure RBAC** decides what you can do to resources (role assignments at a scope that inherit downwards).

```flow
Tenant[security]{entra/entra-id} --> Mgmt group[mgmt]{azure/management-group} --> Subscription[mgmt]{azure/subscription} --> Resource group[mgmt] --> Resource[compute]
```

```terms
Tenant :: One Entra ID directory: users, groups, apps. Identified by a GUID (`tid`) and a domain.
Management group :: Groups subscriptions for policy and RBAC at scale.
Subscription :: The billing and resource boundary. Most IR scoping is per subscription.
Resource group :: A folder for resources that share a lifecycle.
Control plane / data plane :: Control plane (ARM) manages resources and lands in the Activity log. Data plane (blob reads, Key Vault secret gets) needs diagnostic logs.
Azure RBAC role :: Owner, Contributor, Reader, User Access Administrator, or a custom role, assigned at a scope.
Entra role :: A directory role: Global Administrator, Privileged Role Administrator, Application Administrator. Separate from Azure RBAC.
Service principal :: An app's identity in a tenant. What actually signs in for automation.
Managed identity :: A service principal Azure manages for a resource. No secret to leak; tokens come from IMDS.
Key Vault :: Secrets, keys and certificates. Access by RBAC or vault access policy.
```

### Who talks to what

```layers
Identities :: Users[user]{azure/users}, Service principals[app]{azure/enterprise-app}, Managed identities[compute]{azure/managed-identity}
Identity plane :: Entra ID[security]{entra/entra-id}
Control plane :: Azure Resource Manager[mgmt]{app}
Data plane :: Storage[storage]{azure/storage-account}, Virtual machines[compute]{azure/virtual-machine}, Key Vault[security]{azure/key-vault}
Users -> Entra ID: sign in
Service principals -> Entra ID: secret or certificate
Managed identities -> Entra ID: IMDS token
Entra ID -> Azure Resource Manager: token
Azure Resource Manager -> Storage
Azure Resource Manager -> Virtual machines
Azure Resource Manager -> Key Vault
```

**Read:** Entra logs show the sign-in, the Activity log shows the control plane call, and only resource logs show the data plane (a blob read, a secret get).

### Azure RBAC: who can do what, where

A role assignment joins three things: a **security principal**, a **role definition** (a list of allowed actions) and a **scope**. It's inherited by everything below that scope.

```figure
src: microsoft/rbac-role-assignment.webp
alt: Microsoft's diagram of an Azure role assignment: a security principal (user, group, service principal or managed identity), a role definition such as Contributor with its Actions and NotActions, and a scope in the management group, subscription and resource group hierarchy.
caption: The anatomy of a role assignment. In the Activity log, each one is a `Microsoft.Authorization/roleAssignments/write`.
credit: Microsoft Learn, what is Azure RBAC
source: https://learn.microsoft.com/en-us/azure/role-based-access-control/overview
licence: CC BY 4.0
```

```figure
src: microsoft/rbac-evaluation-logic.webp
alt: Microsoft's flowchart of how Azure RBAC decides: retrieve the assignments that apply, evaluate deny assignments and block on an explicit deny, then evaluate role assignments, check the request matches the principal, action and scope, and check any conditions before allowing access.
caption: Deny assignments win before any role is considered, so even an Owner can be blocked. Conditions (ABAC) can narrow a match further.
credit: Microsoft Learn, what is Azure RBAC
source: https://learn.microsoft.com/en-us/azure/role-based-access-control/overview
licence: CC BY 4.0
```

**Watch for:** `Microsoft.Authorization/elevateAccess/action`. A Global Administrator just made themselves User Access Administrator over every subscription in the tenant. It belongs to the tenant, so no single subscription's log shows it. Look in the Activity log's directory activity, or in Entra's audit logs, which now record it too (in preview).

## Identifiers

### Resource ID anatomy

```anatomy
/subscriptions/ :: scope type
1b2c3d4e-0000-0000-0000-00000000abcd :: subscription ID
/resourceGroups/ :: scope type
rg-prod :: resource group
/providers/ :: resource provider follows
Microsoft.Storage/storageAccounts :: provider and type
/ :: separator
mystorageaccount :: resource name
```

**Read:** the provider and type tell you what an Activity log operation touched. `Microsoft.Authorization/roleAssignments` is a permission change.

### Access token (JWT) anatomy

```anatomy
eyJ0eXAiOiJKV1Qi… :: header: algorithm, key ID
.
eyJhdWQiOiJodHRw… :: payload: the claims
.
Rk9P… :: signature
```

| Claim | Means |
| --- | --- |
| `aud` | The API the token is for (`https://management.azure.com`, Graph, a vault) |
| `iss` | Issuer, containing the tenant ID |
| `tid` / `oid` | Tenant ID / object ID of the user or service principal |
| `upn` / `appid` | User principal name / app (client) ID used to sign in (`azp` in version 2.0 tokens) |
| `scp` / `roles` | Delegated scopes / application roles |
| `amr` | How they authenticated: `pwd`, `mfa`, `rsa`… |
| `iat` / `exp` | Issued / expires (Unix seconds, usually 60 to 90 minutes apart) |

**Read:** decode a token locally (it's base64url), never with an online decoder.

## Storage accounts

```terms
Storage account :: One namespace for blobs, files, queues and tables: `mystorageaccount.blob.core.windows.net`.
Account keys :: Two keys (`key1`, `key2`) with **full** access to everything. `listKeys` hands them out.
SAS :: Shared access signature. A signed URL token granting limited rights until an expiry.
Account / service SAS :: Signed with an account key. Revoke by rotating that key.
User delegation SAS :: Signed with Entra credentials. Rotating the account keys doesn't touch it: revoke the user delegation keys instead.
Stored access policy :: A named policy a service SAS can point at. Deleting it kills those SAS tokens.
Anonymous access :: Public reads need two settings: the account allows it (new accounts don't), and the container turns it on.
```

### SAS token anatomy

```figure
src: microsoft/sas-storage-uri.svg
alt: Microsoft's diagram of a SAS URI: the storage resource URI, a question mark delimiter, and the SAS token made of query parameters such as sv, sr, sig and sp.
caption: Everything after the `?` is the token. Whoever holds the whole URL has the access it grants.
credit: Microsoft Learn, shared access signatures
source: https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview
licence: CC BY 4.0
```


```anatomy
https://mystorageaccount.blob.core.windows.net/exports/q3.csv :: account, container, blob
?sv=2022-11-02 :: storage service version
&ss=b :: services: b blob, f file, q queue, t table
&srt=sco :: resource types: service, container, object
&sp=rwdlac :: permissions: read, write, delete, list, add, create
&st=2026-10-25T09:00:00Z :: valid from
&se=2027-10-25T09:00:00Z :: expiry (a year is a red flag)
&spr=https :: protocol
&sig=Xk3e… :: HMAC signature
```

**Read:** `ss` and `srt` mean an account SAS (signed with a key). `skoid` / `sktid` fields mean a user delegation SAS.

## Managed identities and IMDS

```sequence
Process[compute]{azure/virtual-machine} -> IMDS[security]: GET /metadata/identity/oauth2/token?resource=… (Metadata: true)
IMDS -> Entra ID[security]{entra/entra-id}: Token for this VM's managed identity
Entra ID --> IMDS: Access token
IMDS --> Process: Access token (JWT)
Process -> Azure API[storage]{azure/storage-account}: Call with Bearer token
note: Anything running on the VM can do this, including an attacker
```

```figure
src: microsoft/managed-identity-vm-data-flow.webp
alt: Microsoft's numbered diagram of a system-assigned managed identity on a VM: Azure Resource Manager creates the service principal in Entra ID and configures IMDS, access is granted with Azure RBAC, then code on the VM requests a token from IMDS, IMDS gets it from Entra ID, and the code calls the target resource.
caption: The whole lifecycle, from enabling the identity (steps 1–4) to code using it (5–7). Steps 5–7 are what an attacker on the VM repeats.
credit: Microsoft Learn, how managed identities work with Azure VMs
source: https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/how-managed-identities-work-vm
licence: MIT
```

```terms
System-assigned :: Tied to one resource and deleted with it.
User-assigned :: A standalone identity attached to several resources.
IMDS :: `169.254.169.254`. Needs the `Metadata: true` header, which blocks simple SSRF.
App Service and Functions :: No IMDS here. Code asks the local address in `IDENTITY_ENDPOINT` and sends the value of `IDENTITY_HEADER` as the `X-IDENTITY-HEADER` header.
Token lifetime :: Azure keeps each token for about 24 hours and you can't force a new one, so a change to the identity's groups or app roles can take hours to show.
Sign-in logs :: Managed identity sign-ins have their own Entra log category.
```

## Functions and automation

```flow
HTTP or timer[app] --runs--> Function app[compute]{azure/function-app} --managed identity--> Key Vault / Storage[storage]{azure/storage-account}
Queue or blob event[app] --runs--> Function app[compute]{azure/function-app} --telemetry--> Application Insights[mgmt]{azure/monitor}
```

```terms
Function key :: `?code=` in the URL. `authLevel` decides whether a key is needed: anonymous, function or admin.
Host / master key :: Works for every function in the app. The master key (`_master`) also reaches the admin API, which can deploy and run code.
App settings :: Environment variables, often with connection strings and secrets.
Kudu / SCM site :: The app's `scm` address, such as `<app>.scm.azurewebsites.net`: a deployment console with file access and a shell.
Automation runbook :: Scheduled PowerShell or Python running as an identity. Classic persistence.
VM Run Command / extensions :: Run a script on a VM as SYSTEM or root, straight from the control plane.
```

## Logging map

```flow
ARM operations[user] --> Activity log[mgmt]{azure/activity-log} --> Log Analytics / Event Hub[data]{azure/log-analytics}
Sign-ins[user] --> Entra logs[security]{entra/entra-id} --> Sentinel / SIEM[external]{azure/sentinel}
```

```bars
Activity log :: 90 :: days
Entra sign-in and audit (P1 / P2) :: 30 :: days
Entra sign-in and audit (free) :: 7 :: days
```

| Question | Log |
| --- | --- |
| Who changed a resource or role assignment? | Activity log (90 days in the portal) |
| Who signed in, from where, with MFA? | Entra sign-in logs (interactive, non-interactive, service principal, managed identity) |
| Who changed users, groups, apps or consents? | Entra audit logs |
| Who read a blob or a secret? | Resource logs: `StorageBlobLogs`, Key Vault `AuditEvent` (diagnostic settings needed) |
| Which addresses did a machine talk to? | Virtual network flow logs. The older NSG flow logs can no longer be created and stop on 30 September 2027 |
| What did Defender see? | Defender for Cloud alerts |

| Activity log field | Use |
| --- | --- |
| `operationName` | `Microsoft.Storage/storageAccounts/listKeys/action` |
| `caller` | UPN or the object ID of a service principal |
| `callerIpAddress` | Source IP |
| `resourceId` | What was touched |
| `status` | Started, Succeeded, Failed |
| `claims` | Token details: `appid`, `amr`, `ipaddr` |

**Read:** Sentinel's `AzureActivity` table renames these: `OperationNameValue`, `Caller`, `CallerIpAddress` and `ActivityStatusValue`. The operation often arrives in capitals, so compare it with `=~`, not `==`.

## High-signal operations

| Operation | Why |
| --- | --- |
| `Microsoft.Authorization/roleAssignments/write` | Privilege granted. Check role and scope |
| `Microsoft.Authorization/elevateAccess/action` | Global Administrator took User Access Administrator over every subscription |
| `Microsoft.Storage/storageAccounts/listKeys/action` | Full storage access handed out |
| `Microsoft.Compute/virtualMachines/runCommand/action`, `…/runCommands/write` | Code run on a VM, as a one-off or as a saved command |
| `Microsoft.Compute/virtualMachines/extensions/write` | Custom Script Extension: code run on a VM |
| `Microsoft.Compute/disks/beginGetAccess/action`, `Microsoft.Compute/snapshots/beginGetAccess/action` | Disk or snapshot exported with a SAS URL: data theft |
| `Microsoft.Web/sites/config/list/action` | App settings and publishing credentials read |
| `Microsoft.Web/sites/host/listkeys/action` | Function app keys read, the master key included |
| `Microsoft.Automation/automationAccounts/runbooks/write` | Persistence |
| `Microsoft.Insights/diagnosticSettings/delete` | Logging cut |
| `Microsoft.KeyVault/vaults/accessPolicies/write` | Vault access granted |
| Entra: "Add service principal credentials" | Backdoor secret on an app |
| Entra: "Add member to role" | Directory role granted |
| Entra: "Consent to application" | OAuth app given access to data |

## Containment

### Remove a role assignment

```bash
az role assignment delete --role Owner \
  --assignee 00000000-0000-0000-0000-00000000beef \
  --scope /subscriptions/1b2c3d4e-0000-0000-0000-00000000abcd
```

### Rotate storage account keys (kills account and service SAS)

```bash
az storage account keys renew --account-name mystorageaccount --resource-group rg-prod --key key1
az storage account keys renew --account-name mystorageaccount --resource-group rg-prod --key key2
```

### Kill user delegation SAS tokens

```bash
az storage account revoke-delegation-keys --name mystorageaccount --resource-group rg-prod
```

### Revoke a user's sessions and refresh tokens

```bash
az rest --method POST \
  --url https://graph.microsoft.com/v1.0/users/j.smith@example.com/revokeSignInSessions
```

### Preserve a VM disk

```bash
az snapshot create --resource-group rg-ir --name ir-1234-vm1-os \
  --source /subscriptions/…/disks/vm1-osdisk
```

**Tune:** take the snapshot before you stop or isolate the VM.

**Watch for:** an NSG that denies all traffic only stops **new** connections. A session the attacker already has open carries on. Once you have your evidence, end that session on the machine or stop the VM.

## Hunting in Sentinel

### Permission changes, and who made them

```kql
AzureActivity
| where TimeGenerated > ago(7d)
| where OperationNameValue =~ "Microsoft.Authorization/roleAssignments/write"
| where ActivityStatusValue in~ ("Success", "Succeeded")
| project TimeGenerated, Caller, CallerIpAddress, _ResourceId
```

### A Global Administrator took over the subscriptions

```kql
AuditLogs
| where TimeGenerated > ago(30d)
| where OperationName has "User Access Administrator"
| extend Actor = tostring(InitiatedBy.user.userPrincipalName)
| project TimeGenerated, Actor, OperationName, Result
```

## Hunting in SecOps

### Role assignments

```udm
metadata.log_type = "AZURE_ACTIVITY"
metadata.product_event_type = /roleAssignments\/write/ nocase
```

### Storage keys listed

```udm
metadata.log_type = "AZURE_ACTIVITY"
metadata.product_event_type = /listKeys\/action/ nocase
```

**Tune:** check the log type and field mapping for your Azure feed in the UDM viewer first.
