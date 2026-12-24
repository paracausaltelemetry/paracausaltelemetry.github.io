# Google Workspace audit logs

Visual reference for Google Workspace on cases: where audit events live and how long, the log applications that matter (login, admin, token, Drive, SAML, user accounts), the Reports API, account takeover, OAuth consent and Drive exfiltration investigations, and containment from the Admin console. Users, domains and IDs below are placeholders.

## The mental model

Every Workspace service writes **activity events**, grouped by **application** (login, admin, drive, token and so on). Admins read them in the Admin console under **Reporting > Audit and investigation**, or with the **Security investigation tool** on the larger editions. Your SIEM gets them from the **Reports API**, or from an export to **BigQuery**.

```layers
Users and apps :: User[user]{laptop}, OAuth app[external]{app}, Admin[mgmt]{user}
Workspace :: Google sign-in[security]{key}, Gmail and Drive[app]{mail}, Admin console[mgmt]{app}
Audit :: Activity events[data]{log}, Alert center[security]{alert}
Out :: Reports API[app]{function}, BigQuery export[data]{db}
User -> Google sign-in
OAuth app -> Gmail and Drive: token
Admin -> Admin console
Google sign-in -> Activity events
Gmail and Drive -> Activity events
Admin console -> Activity events
Activity events -> Alert center
Activity events -> Reports API: SIEM
Activity events -> BigQuery export
```

```terms
Application :: The log an event belongs to: `login`, `admin`, `token`, `drive`, `saml`, `user_accounts`, `groups`, `mobile`, `takeout`, `gmail`, `meet`, `chat`.
Event name :: What happened, inside the application: `login_failure`, `authorize`, `change_document_visibility`.
Parameters :: Name and value pairs on each event: the IP, the document, the OAuth scopes, the old and new setting.
Actor :: Who did it, by email and profile ID. For admin events, the admin.
Audit and investigation :: The Admin console's log search, one page per application.
Security investigation tool :: Search across applications, and act (sign out, reset, delete mail) from the results. Needs Enterprise Standard or Plus, Education Standard or Plus, Frontline, Enterprise Essentials Plus or Cloud Identity Premium.
Alert center :: Google's own alerts: suspicious logins, government-backed attacks, leaked passwords, phishing reclassified, device compromised.
Reports API :: `admin.googleapis.com/admin/reports/v1/activity/...`: how SIEM connectors read events.
BigQuery export :: Activity and Gmail log events copied to your own BigQuery dataset, kept as long as you like. Most of the same editions have it.
```

**Read:** the Admin console and the Reports API keep most log events for six months, and the older Email log search only 30 days. Events can arrive minutes to hours late. Check Google's data retention and lag times page before you call a gap evidence.

## Log applications

| Application | Key events |
| --- | --- |
| `login` | `login_success`, `login_failure`, `login_challenge`, `logout`, `suspicious_login`, `gov_attack_warning` |
| `user_accounts` | `password_edit`, `2sv_enroll`, `2sv_disable`, `recovery_email_edit`, `recovery_phone_edit`, and `email_forwarding_out_of_domain` (mail now forwarded outside) |
| `admin` | Users created, deleted or suspended; admin roles granted (`ASSIGN_ROLE`, `GRANT_ADMIN_PRIVILEGE`); passwords reset by an admin (`CHANGE_PASSWORD`); domain-wide delegation granted (`AUTHORIZE_API_CLIENT_ACCESS`); Gmail routing and security settings changed |
| `token` | `authorize` and `revoke` for OAuth apps, with the app name, client ID and scopes |
| `drive` | `view`, `download`, `copy`, `delete`, `change_user_access`, `change_document_visibility` (shared with a link or public) |
| `saml` | Sign-ins to SAML apps with Google as the identity provider |
| `groups` | Members added, group settings changed (a group opened to external posting) |
| `mobile` | Devices registered, compromised device alerts, remote wipes |
| `takeout` | `STARTED_USER_TAKEOUT`, `COMPLETED_USER_TAKEOUT`, `DOWNLOADED_USER_TAKEOUT`: a copy of the whole account, made and collected |

### Reading one event

```record
title: Somebody lets an app read all their mail. A token event, shortened.
{
  "id": { "time": "2026-10-21T08:15:02Z", "applicationName": "[[token]]" },
  "actor": { "email": "[[jsmith@example.com]]" },
  "ipAddress": "[[203.0.113.50]]",
  "events": [ {
    "name": "[[authorize]]",
    "parameters": [
      { "name": "app_name", "value": "[[Mail Backup Pro]]" },
      { "name": "client_id", "value": "[[111111111111-example.apps.googleusercontent.com]]" },
      { "name": "scope", "multiValue": [ "[[https://mail.google.com/]]" ] }
    ]
  } ]
}
---
Application :: Which log this is. The same event name can mean different things in different logs.
Actor :: The person who clicked Allow.
Address :: Where they were when they clicked. In a phishing case it's usually their real address, so it won't look odd.
Event :: `authorize` is the grant. `revoke` is it being taken away.
App name :: Chosen by whoever made the app. It can say anything.
Client ID :: The part that can't be faked. Block this, and search for everyone else who granted it.
Scope :: Full access to Gmail: read, send and delete.
```

## Reports API

```text
GET https://admin.googleapis.com/admin/reports/v1/activity
    /users/all/applications/login?eventName=login_failure&startTime=2026-10-20T00:00:00Z
    /users/jsmith@example.com/applications/token
    /users/all/applications/admin?eventName=ASSIGN_ROLE
```

| Parameter | Use |
| --- | --- |
| `users/all` or `users/<email>` | Everyone, or one user |
| `eventName` | One event |
| `startTime`, `endTime` | RFC 3339 times |
| `filters` | Parameter conditions: `filters=doc_type==document` |
| `actorIpAddress` | Everything from one IP |

**Read:** the API needs an admin with the Reports privilege, or a service account with domain-wide delegation and the `admin.reports.audit.readonly` scope.

## Investigation: account takeover

```sequence
Attacker[external]{globe} -> Google sign-in[security]{key}: A phished password
Google sign-in -> Google sign-in: May log suspicious_login
Attacker -> Account[app]{user}: Own recovery phone, 2SV off
Attacker -> Gmail[app]{mail}: Forwards and reads mail
Attacker -> OAuth app[external]{app}: Given the mailbox
note: Stolen session cookies skip the password and 2SV entirely
```

| Ask | Where |
| --- | --- |
| Which IPs signed in, and were any new? | `login` events for the user: `login_success`, `login_challenge`, `suspicious_login` |
| Did they change recovery or 2SV? | `user_accounts`: `recovery_email_edit`, `recovery_phone_edit`, `2sv_disable` |
| Did they connect an app? | `token` events with `authorize` |
| Did they forward mail out? | `user_accounts`: `email_forwarding_out_of_domain` |
| Did they add filters? | The user's Gmail settings: check them directly |
| What did they read or download? | `drive` events by the user and IP; Gmail log search for sent mail |

## Investigation: OAuth consent phishing

| Signal | What to look at |
| --- | --- |
| `authorize` for an app nobody has heard of | `app_name`, `client_id` and the `scope` values |
| Broad scopes | `https://mail.google.com/`, `gmail.readonly`, `drive`, `drive.readonly` |
| Many users granting the same client ID in a short window | A campaign: group `token` events by `client_id` |
| Grants straight after a phishing email | The email's link pointing at `accounts.google.com/o/oauth2` |

**Read:** a password change ends grants that include Gmail scopes, and only those. An app with Drive or Calendar access carries on. Revoke the token and block the client ID either way.

## Investigation: Drive exfiltration

| Signal | Where |
| --- | --- |
| Downloads far above the user's normal | `drive` `download` events grouped by user and day |
| Files made public or shared to personal addresses | `change_document_visibility` (to `people_with_link` or `public_on_the_web`), `change_user_access` with a visibility of `shared_externally` |
| The whole account copied | `takeout` events (an admin setting can turn Takeout off per org unit) |
| Someone let into a shared drive | `drive`: `shared_drive_membership_change` |

## Containment

| Goal | How (Admin console) |
| --- | --- |
| End sessions | User > Security > Sign-in cookies > Reset. Signs them out of browsers and mobile devices, but not out of desktop apps such as Drive for desktop |
| Lock the account | Reset password and require change, or Suspend the user |
| Remove attacker recovery | User > Security: remove recovery email and phone the user didn't set; revoke app passwords |
| Revoke an app | User > Security > Connected applications, or the `token` API; then Security > API controls > App access control: Blocked |
| Undo delegation | Security > API controls > Domain-wide delegation: delete clients you didn't add |
| Stop sharing | Drive sharing settings for the org unit; change ownership or visibility of the affected files |

## Queries

### Failed logins by IP (SecOps)

```udm
metadata.log_type = "WORKSPACE_ACTIVITY"
metadata.product_event_type = "login_failure"
$ip = principal.ip
match:
  $ip
outcome:
  $users = count_distinct(target.user.email_addresses)
  $failures = count(metadata.id)
order:
  $users desc
```

### OAuth grants with mail scopes (Splunk, Google Workspace add-on)

```spl
index=gws sourcetype="gws:reports:token" "events{}.name"=authorize "https://mail.google.com/"
| rex "\"name\":\s*\"app_name\",\s*\"value\":\s*\"(?<app>[^\"]+)\""
| stats dc(actor.email) as people, values(actor.email) as users by app
| sort - people
```

### Files made public (Elastic)

```esql
FROM logs-google_workspace.drive-*
| WHERE @timestamp > NOW() - 7 days
  AND event.action == "change_document_visibility"
  AND google_workspace.drive.visibility IN ("people_with_link", "public_on_the_web")
| KEEP @timestamp, user.email, source.ip, file.name, google_workspace.drive.visibility
| SORT @timestamp DESC
```

**Tune:** each connector names fields its own way (raw `events{}.parameters{}` in Splunk, ECS plus `google_workspace.*` in Elastic, UDM in SecOps, where a login's user is the `target`). Check one event first.
