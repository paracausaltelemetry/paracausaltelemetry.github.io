# Microsoft 365 unified audit log

Visual reference for the Microsoft 365 unified audit log (UAL) on business email compromise and data theft cases: where it comes from, how long it lasts, how to search it, the operations that matter for inbox rules, forwarding, mailbox access, file sharing and app consent, and how a BEC case reads end to end. Users, IPs and IDs below are placeholders.

## The mental model

Every Microsoft 365 workload writes audit records into one log: Exchange, SharePoint and OneDrive, Entra ID, Teams and more. You search it in the Purview portal, with PowerShell or through the Graph API, and Sentinel and Defender pick most of it up as `OfficeActivity` and `CloudAppEvents`.

```layers
Workloads :: Exchange[app]{mail}, SharePoint[storage]{bucket}, Entra ID[security]{entra/entra-id}, Teams[app]{user}
Audit :: Unified audit log[data]{log}
Read it with :: Purview[mgmt]{app}, PowerShell[mgmt]{function}, Graph API[mgmt]{globe}, Sentinel, Defender[data]{azure/sentinel}
Exchange -> Unified audit log
SharePoint -> Unified audit log
Entra ID -> Unified audit log
Teams -> Unified audit log
Unified audit log -> Purview
Unified audit log -> PowerShell
Unified audit log -> Graph API
Unified audit log -> Sentinel
Unified audit log -> Defender
```

### How long records last

```bars
Audit (Standard) :: 180 :: days
Audit (Premium) :: 365 :: days
```

**Read:** Premium's year covers Exchange, SharePoint, OneDrive and Entra records, and only for users who have the licence (E5 or an add-on). A 10-year add-on exists. Exchange, SharePoint, OneDrive and Teams records usually arrive 60 to 90 minutes after the event. Other services can take longer, and Microsoft promises no time, so a fresh incident may not be fully there yet.

```terms
Record type / workload :: Which service wrote it: `ExchangeAdmin`, `ExchangeItem`, `SharePointFileOperation`, `AzureActiveDirectory`…
Operation :: What happened: `New-InboxRule`, `FileDownloaded`, `MailItemsAccessed`. The field you filter on most.
UserId :: Who did it (a UPN, or a service principal for apps).
ClientIP :: Where from. Can be IPv6, and may include a port.
AuditData :: The full record as JSON. Everything specific to the operation is in here.
Mailbox audit :: Exchange's own per-mailbox auditing (owner, delegate, admin actions). On by default, and feeds the UAL.
MailItemsAccessed :: Which messages were read or synced, and by which app. The answer to "what did the attacker read?" On by default for users with an E3 or E5 licence.
SessionId :: Joins records from one sign-in session together, so you can tell the attacker from the user when both are active. In some records it's `AADSessionId`, inside `AppAccessContext`.
```

## Searching it

```powershell
Connect-ExchangeOnline
$when = @{ StartDate = '2026-10-01'; EndDate = '2026-10-27'; ResultSize = 5000 }

# Everything one user did, a page at a time
Search-UnifiedAuditLog @when -UserIds j.smith@example.com `
  -SessionId case1 -SessionCommand ReturnLargeSet

# Every inbox rule made or changed
Search-UnifiedAuditLog @when -Operations New-InboxRule,Set-InboxRule,UpdateInboxRules

# Everything from one address
Search-UnifiedAuditLog @when -IPAddresses 203.0.113.50
```

| Tip | Why |
| --- | --- |
| Run with the same `-SessionId` and `ReturnLargeSet` until it returns nothing | One call returns at most 5,000 records; this pages through up to 50,000. The ID is any name you choose, not a sign-in session |
| Add `-HighCompleteness` when it has to be everything | Without it the search is faster but can miss records |
| Convert each record's `AuditData` with `ConvertFrom-Json` | The useful fields are inside it |
| Narrow by user, operation or IP before widening the time range | Large searches time out |
| Use Purview Audit search for big exports | It runs as a background job and exports to CSV |

## The operations that matter

### Mail and mailbox

| Operation | Means |
| --- | --- |
| `New-InboxRule`, `Set-InboxRule` | Inbox rule created or changed from Outlook on the web or PowerShell |
| `UpdateInboxRules` | Inbox rule created or changed from the Outlook desktop client |
| `Set-Mailbox` with `ForwardingSmtpAddress` | Mailbox forwarding to an external address |
| `Add-MailboxPermission` | Someone given full access to a mailbox |
| `Add-RecipientPermission` | Someone given Send As |
| `MailItemsAccessed` | Messages read (`Bind`) or synced to a mail client (`Sync`), with the app ID |
| `Send`, `SendAs`, `SendOnBehalf` | Messages sent |
| `SoftDelete`, `HardDelete`, `MoveToDeletedItems` | Messages deleted |
| `New-TransportRule` | Organisation-wide mail flow rule (admin). Attackers with admin rights use them to forward or hide mail |

**Read:** a `Sync` record names a folder, not messages. Treat everything in that folder as taken. A `Bind` record names each message, and gathers up to two minutes of reading into one record.

### Files

| Operation | Means |
| --- | --- |
| `FileAccessed`, `FileDownloaded` | Opened / downloaded |
| `FileSyncDownloadedFull` | Synced down by the OneDrive client: bulk theft looks like this |
| `FileUploaded`, `FileModified`, `FileDeleted` | Changes |
| `SharingSet`, `SharingInvitationCreated` | Shared with someone in the directory / with somebody outside it |
| `AddedToSecureLink` | Someone added to a "specific people" link |
| `AnonymousLinkCreated`, `AnonymousLinkUsed` | "Anyone with the link" shares, and their use |
| `SearchQueryPerformed` | Searches in SharePoint (when enabled): what was the attacker looking for? |

### Identity and apps

| Operation | Means |
| --- | --- |
| `UserLoggedIn`, `UserLoginFailed` | Sign-ins (Entra sign-in logs have more detail) |
| `Consent to application.` | A user or admin granted an app access |
| `Add delegated permission grant.` | The app's delegated permissions |
| `Add app role assignment to service principal.` | Application permissions (admin consent) |
| `Add service principal credentials.` | A new secret or certificate on an app: a persistence favourite |
| `Add member to role.` | Someone got an admin role |
| `Reset user password.`, `Update user.` | Password and account changes (MFA method changes show in `Update user.` details) |

## A BEC case, end to end

```sequence
Attacker[external]{alert} -> User[user]{laptop}: Phishing link to a copy of the sign-in page
User -> Attacker: Password and MFA, session cookie stolen
Attacker -> Exchange Online[app]{mail}: UserLoggedIn from a new IP, then MailItemsAccessed
Attacker -> Exchange Online: New-InboxRule: hide "invoice" and "payment"
Attacker -> Exchange Online: Send: new bank details, in a real thread
Attacker -> Exchange Online: Send: phish to the user's contacts
note: Every step after the sign-in is in this log. Read the sign-in itself in Entra's logs
```

How the stolen sign-in itself shows up is in the [Entra ID sign-in logs field guide](/field-guides/entra-signins/). Teams events and the external help desk phishing pattern are in the [Slack and Teams field guide](/field-guides/slack-teams/); the Google equivalent of this log is in the [Google Workspace field guide](/field-guides/google-workspace/).

### What a malicious inbox rule looks like

```record
title: The AuditData of one New-InboxRule record, shortened.
{
  "CreationTime": "2026-10-14T09:41:07",
  "Operation": "[[New-InboxRule]]",
  "UserId": "j.smith@example.com",
  "ClientIP": "[[203.0.113.50:49812]]",
  "ResultStatus": "True",
  "Parameters": [
    { "Name": "Name", "Value": "[[.]]" },
    { "Name": "SubjectOrBodyContainsWords", "Value": "[[invoice;payment;bank]]" },
    { "Name": "MoveToFolder", "Value": "[[RSS Feeds]]" },
    { "Name": "MarkAsRead", "Value": "[[True]]" },
    { "Name": "StopProcessingRules", "Value": "[[True]]" }
  ]
}
---
Operation :: Made in Outlook on the web or with PowerShell. The desktop client writes `UpdateInboxRules` instead.
Address :: Can carry a port on the end, so cut that off before you compare it with the sign-in's address.
Name :: Often a single character, or a copy of a real rule's name, so it doesn't catch the eye.
Words :: The rule waits for conversations about money.
Folder :: RSS Feeds, Archive and Conversation History are folders nobody opens.
Read already :: The message is marked as read, so no unread count gives it away.
Stop there :: The user's own rules don't get a chance to move it back.
```

**Read:** also look for `DeleteMessage`, `ForwardTo` and `RedirectTo` in the same list.

### Scoping questions

| Ask | Look at |
| --- | --- |
| When did the attacker first get in? | Entra sign-in logs and `UserLoggedIn` from IPs and user agents the user never uses |
| What did they read? | `MailItemsAccessed` from the attacker's `SessionId` or IP |
| What did they change? | Inbox rules, forwarding, mailbox permissions, MFA methods, app consents |
| What did they send? | `Send` records, then message trace for recipients |
| What did they take? | `FileDownloaded`, `FileSyncDownloadedFull`, sharing and anonymous links |
| Did they persist? | New MFA methods, app consents, service principal credentials, new devices |

## Containment

| Goal | How |
| --- | --- |
| Throw the attacker out | Reset the password **and** revoke sessions (`Revoke-MgUserSignInSession`), then check the MFA methods. A reset alone leaves some sessions alive |
| Undo their changes | Remove malicious inbox rules, forwarding, mailbox permissions, MFA methods and app consents |
| Stop the phish they sent | Search and purge the messages; warn the recipients |
| Stop it happening again | Phishing-resistant MFA, token protection, block external forwarding by default |

## Queries

### Inbox rules created or changed (Sentinel)

```kql
OfficeActivity
| where TimeGenerated > ago(30d)
| where Operation in ("New-InboxRule", "Set-InboxRule", "UpdateInboxRules")
| extend Address = iff(isempty(ClientIP), Client_IPAddress, ClientIP)
| project TimeGenerated, UserId, Address, Operation, Parameters, OperationProperties
```

**Read:** `Parameters` holds the rule for the two cmdlets. A rule made in desktop Outlook has it in `OperationProperties`.

### Forwarding to external addresses (Defender Advanced Hunting)

```kql
CloudAppEvents
| where Timestamp > ago(30d)
| where ActionType in ("Set-Mailbox", "New-InboxRule", "Set-InboxRule")
| where RawEventData has_any ("ForwardingSmtpAddress", "ForwardTo", "RedirectTo")
| project Timestamp, AccountDisplayName, IPAddress, ActionType, RawEventData
```

### Bulk downloads by one user (Splunk)

```spl
index=o365 sourcetype="o365:management:activity" earliest=-7d
    Operation IN ("FileDownloaded", "FileSyncDownloadedFull")
| stats count, dc(ObjectId) as files, values(ClientIP) as ips by UserId
| where files > 200
| sort - files
```

### Inbox rules (SecOps)

```udm
metadata.log_type = "OFFICE_365"
metadata.product_event_type = /^(New-InboxRule|Set-InboxRule|UpdateInboxRules)$/
```

**Tune:** open one event in the UDM viewer first. The rule's details sit in different fields for each operation.
