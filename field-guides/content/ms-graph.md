# Microsoft Graph

Visual reference for Microsoft Graph on cases: what it is, how apps get tokens, delegated versus application permissions, consent, which permissions are dangerous, the calls responders use, and the logs that show Graph abuse. Tenant, app and user IDs below are placeholders.

## The mental model

Graph is one API (`graph.microsoft.com`) in front of most of Microsoft 365. Anything that holds a Graph token with the right permission can read mail, files, users and logs, without ever touching Outlook or the admin portals.

```flow
App or script[app] --gets token--> Entra ID[security]{entra/entra-id} --access token--> Microsoft Graph[compute]
Microsoft Graph[compute] --> Exchange / SharePoint / Teams / Entra / Intune[storage]
```

```terms
App registration :: The app's definition in its home tenant: client ID (`appId`), redirect URIs, secrets and certificates.
Enterprise application / service principal :: The app's instance in a tenant: what gets consented and signs in.
Delegated permission :: The app acts **as a signed-in user**, limited to what that user can reach. Appears as `scp` in the token.
Application permission :: The app acts **as itself**, with no user, across the whole tenant. Appears as `roles`.
Consent :: A user or admin agreeing to give an app permissions. Admin consent covers the whole tenant.
Client secret / certificate :: The app's credentials. Whoever holds them can get tokens as the app.
Scope :: A permission name: `Mail.Read`, `Files.Read.All`, `User.Read`.
`.default` :: "All permissions already granted to this app": how app-only tokens are requested.
```

### What sits behind Graph

```layers
Callers :: Admin scripts[app]{function}, Company apps[app]{azure/app-registration}, Attacker's app[external]{alert}
API :: Microsoft Graph[compute]{globe}
Services :: Exchange[storage]{mail}, SharePoint[storage]{db}, Entra ID[security]{entra/entra-id}, Teams[app]{app}, Intune[mgmt]{azure/intune}
Admin scripts -> Microsoft Graph: app-only
Company apps -> Microsoft Graph: delegated
Attacker's app -> Microsoft Graph: consented
Microsoft Graph -> Exchange
Microsoft Graph -> SharePoint
Microsoft Graph -> Entra ID
Microsoft Graph -> Teams
Microsoft Graph -> Intune
```

## How apps get a token

### Delegated (auth code)

```sequence
User[user] -> App[app]: Sign in
App --> User: Redirect to login.microsoftonline.com
User -> Entra ID[security]{entra/entra-id}: Authenticate, consent to scopes
Entra ID --> App: Auth code, exchanged for access and refresh tokens
App -> Graph[compute]: GET /me/messages (Bearer token, scp=Mail.Read)
note: A web app that has its own secret keeps its refresh token when the password changes
```

**Read:** whether a password change helps depends on the app. A phone or desktop app that signed in with the password loses its refresh token. A web app with its own secret doesn't, and neither does a passkey sign-in. Revoking sessions covers them all.

```figure
src: microsoft/oauth-auth-code-flow.svg
alt: Microsoft's sequence diagram of the OAuth 2.0 authorization code flow between a native app, the Microsoft identity platform's authorize and token endpoints, and a web API, including the refresh token loop.
caption: The full flow as Microsoft documents it, including where the refresh token is redeemed for new access tokens without the user.
credit: Microsoft Learn, OAuth 2.0 authorization code flow
source: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow
licence: MIT
```

### Application (client credentials)

```sequence
App[app] -> Entra ID[security]{entra/entra-id}: Client ID + secret or certificate, scope .default
Entra ID --> App: Access token (roles=Mail.Read)
App -> Graph[compute]: GET /users/{id}/messages for any mailbox
note: No user and no MFA: the secret is everything
```

```figure
src: microsoft/oauth-client-credentials-flow.svg
alt: Microsoft's sequence diagram of the client credentials flow: an admin grants permissions through the admin consent endpoint, the web server requests a token with its client secret from the token endpoint, then calls the web API with it.
caption: Admin consent happens once; after that the app gets tokens with its secret alone, with no user in the loop.
credit: Microsoft Learn, OAuth 2.0 client credentials flow
source: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-client-creds-grant-flow
licence: MIT
```

## Tokens and URLs

### Graph token claims

| Claim | Means |
| --- | --- |
| `aud` | `https://graph.microsoft.com` (or `00000003-0000-0000-c000-000000000000`) |
| `tid` | Tenant ID |
| `appid` | Client ID of the app that got the token |
| `oid` / `upn` | The user (delegated) or the service principal (app-only) |
| `scp` | Delegated scopes, space-separated |
| `roles` | Application permissions |
| `amr` | Authentication methods (delegated only) |
| `exp` | Expiry: usually 60 to 90 minutes, or up to 28 hours for apps that support continuous access evaluation |

**Read:** `scp` means delegated, `roles` means app-only. That one claim tells you whether to chase a user or an app.

### Graph URL anatomy

```anatomy
https://graph.microsoft.com :: endpoint
/
v1.0 :: version: v1.0, or beta (preview)
/users/j.smith@example.com :: resource
/mailFolders/inbox/messageRules :: navigation path
?$select=displayName,actions :: OData query options
```

## Dangerous permissions

| Permission (application) | Lets the app |
| --- | --- |
| `Mail.Read` / `Mail.ReadWrite` | Read or change every mailbox |
| `Mail.Send` | Send as anyone |
| `Files.Read.All` / `Sites.Read.All` | Read every OneDrive and SharePoint file |
| `User.ReadWrite.All`, `Directory.ReadWrite.All` | Change users and the directory |
| `UserAuthenticationMethod.ReadWrite.All` | Change how anyone signs in, such as the phone number their code goes to |
| `Application.ReadWrite.All` | Add secrets to **any** app, including more privileged ones |
| `AppRoleAssignment.ReadWrite.All` | Grant itself any application permission |
| `RoleManagement.ReadWrite.Directory` | Make anyone a Global Administrator |

**Read:** the last three are tenant takeover. Any app holding one needs an owner, a reason and monitoring. An app that only needs a few mailboxes can be limited to them with Exchange's RBAC for Applications, and to a few sites with `Sites.Selected`.

## Attack patterns

### Illicit consent grant

```sequence
Attacker[external] --> User[user]: Phishing link to a real Microsoft consent page
User -> Entra ID[security]{entra/entra-id}: Accept "Mail.Read, offline_access" for an attacker's app
Entra ID --> Attacker: Tokens for the user's mailbox
Attacker -> Graph[compute]: Read mail, create rules, for as long as the refresh token lives
note: No password was stolen, so a reset doesn't help. Remove the grant
```

```figure
src: microsoft/grant-admin-consent.webp
alt: The API permissions page of an app registration in the Entra admin centre, showing configured Microsoft Graph permissions Group.Read.All and User.Read and the "Grant admin consent" button.
caption: Where a tenant-wide grant happens: **API permissions › Grant admin consent**. Check this page, and the app's Enterprise application, for any app in a consent investigation.
credit: Microsoft Learn, types of consent
source: https://learn.microsoft.com/en-us/entra/identity-platform/consent-types-developer
licence: MIT
```

### Backdooring an app

```flow
Stolen admin[user] --new secret--> Trusted app[app]{azure/app-registration} --signs in--> Graph[compute] --> Every mailbox[storage]
```

**Watch for:** Entra audit "Update application – Certificates and secrets management" or "Add service principal credentials" on an app nobody touched in months.

### Device code phishing

The device code flow lets a device with no browser sign in by showing a code that the user types at `microsoft.com/devicelogin`. Attackers start the flow themselves and send the code to the victim.

```figure
src: microsoft/oauth-device-code-flow.svg
alt: Microsoft's sequence diagram of the device authorization grant: the client requests a device code and user code, shows the user code and verification URI, polls the token endpoint while the user authenticates in a browser, then receives access, refresh and ID tokens.
caption: The legitimate flow. Note who polls the token endpoint: whoever started the flow gets the tokens, not the person who typed the code.
credit: Microsoft Learn, OAuth 2.0 device authorization grant
source: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code
licence: MIT
```

```sequence
Attacker[external] -> Entra ID[security]{entra/entra-id}: Start device code flow with a Microsoft client ID
Entra ID --> Attacker: user_code, valid for 15 minutes
Attacker --> Victim[user]: "Enter this code at microsoft.com/devicelogin"
Victim -> Entra ID: Real Microsoft page, real MFA
Attacker -> Entra ID: Polls /token
Entra ID --> Attacker: Access and refresh tokens for the victim
note: The sign-in log shows the victim's own MFA. Only the protocol gives it away
```

```kql
union SigninLogs, AADNonInteractiveUserSignInLogs
| where TimeGenerated > ago(14d)
| where AuthenticationProtocol == "deviceCode"
    or OriginalTransferMethod == "deviceCodeFlow"
| project TimeGenerated, UserPrincipalName, AppDisplayName, IPAddress,
    Location, ResultType, AuthenticationProtocol, UserAgent
| order by TimeGenerated desc
```

**Read:** `OriginalTransferMethod` stays with the session. It catches the attacker's later token refreshes, which no longer say `deviceCode`.

**Tune:** block the flow with a Conditional Access policy on **Authentication flows › Device code flow**, excluding only the devices that need it (meeting room systems, some CLIs).

## Responder calls

Each path goes after `https://graph.microsoft.com/v1.0`.

### A user's inbox rules (BEC)

```http
GET /users/j.smith@example.com/mailFolders/inbox/messageRules
```

### A user's MFA methods

```http
GET /users/j.smith@example.com/authentication/methods
```

### Recent sign-ins for a user

```http
GET /auditLogs/signIns?$filter=userPrincipalName eq 'j.smith@example.com'&$top=50
```

### Delegated grants an app holds

```http
GET /oauth2PermissionGrants?$filter=clientId eq '11111111-2222-3333-4444-555555555555'
```

### Application permissions an app holds

```http
GET /servicePrincipals/11111111-2222-3333-4444-555555555555/appRoleAssignments
```

**Read:** both of those take the **object ID** of the service principal (the Enterprise application), not the app ID. Using the wrong one is the usual reason for an empty answer.

### An app's secrets and certificates

```http
GET /applications(appId='66666666-7777-8888-9999-000000000000')
    ?$select=displayName,passwordCredentials,keyCredentials
```

### Revoke a user's sessions and refresh tokens

```http
POST /users/j.smith@example.com/revokeSignInSessions
```

| Call | Least permission |
| --- | --- |
| Inbox rules | `MailboxSettings.Read` |
| MFA methods | `UserAuthenticationMethod.Read.All` |
| Sign-ins | `AuditLog.Read.All`, and an Entra ID P1 or P2 licence |
| Delegated grants | `DelegatedPermissionGrant.Read.All` |
| App permissions and secrets | `Application.Read.All` |
| Revoke sessions | `User.RevokeSessions.All` |

**Tune:** for inbox rules, use the permission as an application permission on your own responder app. Signed in as yourself, even as an admin, Graph only gives you your own mailbox settings.

## Logs that show Graph use

```flow
Graph request[app] --> MicrosoftGraphActivityLogs[mgmt] --> Log Analytics / Sentinel[data]{azure/sentinel}
Consent and app changes[user] --> Entra audit logs[security]{entra/entra-id}
Mailbox access[storage] --> Unified audit log[mgmt]
```

| Question | Log |
| --- | --- |
| Which app called which Graph URL, from where? | `MicrosoftGraphActivityLogs` (diagnostic setting needed) |
| Who consented to what? | Entra audit: "Consent to application" |
| Who added a secret or permission to an app? | Entra audit: "Add service principal credentials", "Add app role assignment to service principal" |
| Which app read which mail? | Unified audit log `MailItemsAccessed` (`ClientAppId`) |
| Which app signed in? | Entra service principal sign-in logs |

### KQL: apps reading mail through Graph

```kql
MicrosoftGraphActivityLogs
| where TimeGenerated > ago(7d)
| where RequestUri has "/messages" or RequestUri has "/mailFolders"
| extend Mailbox = extract(@"/users/([^/?]+)", 1, RequestUri)
| summarize Calls = count(), Mailboxes = dcountif(Mailbox, isnotempty(Mailbox)),
    SignedInUsers = dcountif(UserId, isnotempty(UserId)),
    Ips = make_set(IPAddress, 10) by AppId
| order by Calls desc
```

**Read:** an app acting as itself has no signed-in user. Its reach shows in `Mailboxes`, which comes from the web address of each call.

### KQL: consent grants

```kql
AuditLogs
| where OperationName == "Consent to application"
| extend Actor = tostring(InitiatedBy.user.userPrincipalName)
| extend App = tostring(TargetResources[0].displayName)
| project TimeGenerated, Actor, App, Result
```

## Containment

| Situation | Do |
| --- | --- |
| Malicious consent | Remove the `oauth2PermissionGrant`, disable the service principal, then revoke the user's sessions |
| Backdoored app | Remove the added credentials, rotate the rest, review its permissions |
| Stolen user tokens | `revokeSignInSessions`, then reset password and MFA |
| Risky permission held by an unused app | Remove the app role assignment, or delete the app |

**Tune:** stop users granting consent to unverified publishers (Entra › Enterprise apps › Consent and permissions).

### When revocation takes effect

Revoking sessions kills refresh tokens at once, but an access token already issued normally lives until it expires (about an hour). Continuous access evaluation (CAE) closes that gap for apps that support it.

```figure
src: microsoft/cae-user-revocation-flow.webp
alt: Microsoft's diagram of continuous access evaluation: a CAE-capable client gets a refresh token and access token from the identity provider, the identity provider sends events to the resource provider, and the resource provider rejects the client's access token.
caption: With CAE, Exchange, SharePoint and Teams hear about critical events from Entra ID and reject the token within minutes, not when it runs out.
credit: Microsoft Learn, continuous access evaluation
source: https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-continuous-access-evaluation
licence: MIT
```

| Event that triggers CAE | Effect |
| --- | --- |
| User disabled or deleted | Tokens rejected, usually within minutes and by 15 at the latest |
| Password changed or reset | The same |
| MFA turned on for the user | The same |
| Admin revokes refresh tokens (`revokeSignInSessions`) | The same |
| High user risk from ID Protection | The same |
| Sign-in moves to a blocked location | Tokens rejected at once |
| Clients or resources without CAE | Access token keeps working until it expires |
