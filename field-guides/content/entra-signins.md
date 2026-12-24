# Entra ID sign-in logs

Visual reference for Microsoft Entra ID sign-in logs on cases: the four sign-in log types, the fields that matter, error codes and which "failures" are normal interrupts, Conditional Access results, tokens and sessions, and how adversary-in-the-middle phishing, token theft, device code phishing, password spray and MFA fatigue show up. Users, IPs and IDs below are placeholders. For what an attacker did after signing in, see the [Microsoft 365 unified audit log field guide](/field-guides/m365-audit/).

## The mental model

Every token Entra issues is a sign-in event. A person typing a password is an **interactive** sign-in; an app quietly refreshing a token is **non-interactive**, and those are usually far more numerous. Apps signing in as themselves are **service principal** sign-ins.

```layers
Who signs in :: User[user]{user}, Apps[app]{entra/workload-id}, Azure resources[compute]{azure/managed-identity}
Entra ID :: Sign-in and MFA[security]{entra/entra-id}, Conditional Access[security]{lock}, ID Protection[security]{azure/entra-id-protection}
Sign-in logs :: Interactive[data]{log}, Non-interactive[data]{log}, App[data]{log}, Managed identity[data]{log}
User -> Sign-in and MFA
Apps -> Sign-in and MFA
Azure resources -> Sign-in and MFA
Sign-in and MFA -> Conditional Access
ID Protection -> Conditional Access: risk
Sign-in and MFA -> Interactive
Sign-in and MFA -> Non-interactive
Sign-in and MFA -> App
Sign-in and MFA -> Managed identity
```

| Log | Sentinel table | Holds |
| --- | --- | --- |
| Interactive user sign-ins | `SigninLogs` | A user entered something: password, MFA, passkey |
| Non-interactive user sign-ins | `AADNonInteractiveUserSignInLogs` | Token refreshes and SSO done by a client for the user |
| Service principal sign-ins | `AADServicePrincipalSignInLogs` | Apps signing in with their own secret or certificate |
| Managed identity sign-ins | `AADManagedIdentitySignInLogs` | Azure resources signing in with a managed identity |

**Read:** Defender Advanced Hunting keeps the user sign-ins in one table, `EntraIdSignInEvents`. It replaced `AADSignInEventsBeta` in October 2026, so older queries need the new name.

### How long they last

```bars
Entra admin center (P1 / P2) :: 30 :: days
Entra admin center (free) :: 7 :: days
Sentinel / Log Analytics :: 90 :: days
```

**Read:** export sign-in logs to Log Analytics, a storage account or a SIEM as soon as a tenant is onboarded. 30 days is often less than an incident needs. Sentinel's retention is whatever the workspace is set to, and the first 90 days cost nothing extra.

## The fields that matter

```record
title: A stolen session in SigninLogs, cut down to the fields that tell the story.
UserPrincipalName:          j.smith@example.com
AppDisplayName:             [[OfficeHome]]
IPAddress:                  [[203.0.113.50]]
AutonomousSystemNumber:     [[64500]]
UserAgent:                  [[axios/1.7.9]]
ResultType:                 [[0]]
AuthenticationRequirement:  [[multiFactorAuthentication]]
AuthenticationDetails:      [{"authenticationMethod":"Previously satisfied","succeeded":true}]
ConditionalAccessStatus:    [[notApplied]]
DeviceDetail:               {"deviceId":[[""]],"operatingSystem":"Windows10"}
SessionId:                  [[0061c7f0-1111-2222-3333-444455556666]]
---
App :: The Office home page. Phishing kits often land here first, because it opens the way to everything else.
Address :: An address this user has never signed in from.
Network :: The network that owns the address. A hosting company here, for somebody who works from home, is a warning by itself.
User agent :: A script library, not a browser. Nobody types their password into axios.
Result :: 0 means the sign-in worked.
Requirement :: MFA was needed and counts as done, because the stolen cookie already carries it. "MFA succeeded" doesn't clear a sign-in.
Conditional Access :: No policy applied, so nothing was there to stop it.
Device :: No device ID: Entra doesn't know this machine.
Session :: The thread to pull. Search every sign-in log for this ID to see where the session was used next.
```

| Field | Use |
| --- | --- |
| `UserPrincipalName`, `UserId` | Who |
| `AppDisplayName`, `AppId` | Which app asked for the token (Outlook, OfficeHome, Azure CLI…) |
| `ResourceDisplayName` | What the token is for (Exchange Online, Microsoft Graph…) |
| `IPAddress`, `Location`, `AutonomousSystemNumber` | Where from. A hosting provider ASN for a normal user is a red flag |
| `UserAgent` | Browser or tool. `axios`, `python-requests` and headless browsers stand out |
| `ResultType`, `ResultDescription` | `0` is success; anything else is an error code (below) |
| `ClientAppUsed` | `Browser`, `Mobile Apps and Desktop clients`, or a legacy protocol (`IMAP4`, `POP3`, `Authenticated SMTP`, `Exchange ActiveSync`, `Other clients`) |
| `AuthenticationRequirement` | `singleFactorAuthentication` or `multiFactorAuthentication` |
| `AuthenticationDetails` | Which methods were used, and whether MFA was satisfied by a claim in the token |
| `ConditionalAccessStatus`, `ConditionalAccessPolicies` | Overall CA result, and each policy's result |
| `DeviceDetail` | Device ID, OS, browser, `isCompliant`, `isManaged`, `trustType` |
| `RiskLevelDuringSignIn`, `RiskEventTypes_V2` | Identity Protection's view of this sign-in |
| `AuthenticationProtocol` | `deviceCode`, `ropc` and others: unusual flows used in phishing |
| `OriginalTransferMethod` | `deviceCodeFlow` when the session began with a device code, even on later token refreshes |
| `IncomingTokenType` | What was presented: `primaryRefreshToken`, `refreshToken`, `none`… |
| `SessionId` | Ties sign-ins from one session together. The same session from two places is token theft |
| `CorrelationId`, `UniqueTokenIdentifier` | Ties together the steps of one sign-in, and identifies one issued token |

## Error codes

| `ResultType` | Means | Normal? |
| --- | --- | --- |
| `0` | Success | |
| `50126` | Wrong username or password | In bulk across users: spray |
| `50034` | User doesn't exist in the tenant | In bulk: username enumeration |
| `50053` | Account locked (Smart Lockout), or sign-in from a known malicious IP | Investigate |
| `50057` | Account disabled | Disabled accounts being tried are worth a look |
| `50055` | Password expired | |
| `50074` | MFA needed and not passed yet: the user is being prompted | Interrupt, normal |
| `50076` | MFA required because of location, app or CA | Interrupt, normal |
| `50079` | User must register for MFA | Investigate if the account is old: an attacker may be about to register their own method |
| `50140` | "Stay signed in?" prompt | Interrupt, normal |
| `500121` | Strong authentication failed: MFA denied, timed out or wrong | Repeated then a success: MFA fatigue |
| `53003` | Blocked by Conditional Access | Read which policy |
| `53000` | Device doesn't meet a CA device requirement | |
| `50158` | Sent to another page first (terms of use, or a third-party MFA provider) | Interrupt |
| `530036` | Refresh token refused because it came from a blocked flow, such as device code | Investigate who started it |
| `65001` | Nobody has consented to this app yet | Can be a consent phishing attempt |
| `90094` / `90095` | The app needs an admin's consent / the user was offered the request form | Can be a consent phishing attempt |
| `70043` / `70044` | Refresh token / session older than the sign-in frequency allows | Normal |

**Read:** a stream of "failures" from one user's own devices is usually interrupts (`50074`, `50140`) and expired sessions. Filter those out before you count failures.

## Conditional Access results

```decide
start :: The password or passkey was right
Does any enabled policy match? :: no :: notApplied: no control at all
Did a control fail? :: yes :: failure: 53003 or 53000
Was MFA already done in this session? :: yes :: success, with no new prompt
end :: success: every control was met
```

| Policy result | Means |
| --- | --- |
| `success` | The policy applied and its controls were met |
| `failure` | The policy applied and blocked the sign-in |
| `notApplied` | The policy's conditions didn't match |
| `notEnabled` | Policy is off |
| `reportOnlySuccess` / `reportOnlyFailure` / `reportOnlyNotApplied` / `reportOnlyInterrupted` | Report-only: what would have happened |

**Watch for:** a successful sign-in where every policy shows `notApplied`. Either the app or location is excluded, or there's a gap the attacker found.

## Tokens and sessions

```sequence
User[user]{laptop} -> Entra ID[security]{entra/entra-id}: Password + MFA (interactive sign-in)
Entra ID --> User: Access token (about 1 hour) + refresh token
User -> Entra ID: Refresh token, every hour (non-interactive sign-ins)
Entra ID --> User: New access token, same SessionId
note: A stolen refresh token or session cookie works from anywhere, MFA included
```

**Watch for:** the address on a non-interactive sign-in can mislead. For web apps that keep their own secret, Entra shows the address the token was first given to, not where the refresh came from.

| Term | Means |
| --- | --- |
| Access token | Short-lived (around 60 to 90 minutes). Revoking sessions doesn't kill ones already issued unless the app supports continuous access evaluation |
| Refresh token | Long-lived, used to get new access tokens without the user. What token theft goes after |
| Primary refresh token (PRT) | The device-level token on Entra-joined or registered Windows, macOS and mobile devices |
| Continuous access evaluation (CAE) | Lets Exchange, SharePoint and Teams reject tokens within about 15 minutes of a revoke, and at once for a blocked location. In return, their access tokens last up to 28 hours |
| Token protection | Ties sign-in tokens to the device, so a stolen one doesn't work elsewhere. Covers Exchange, SharePoint and Teams in desktop and mobile apps, but not most browsers |

## Attacks and how they show up

### Adversary-in-the-middle phishing

```sequence
Attacker[external]{alert} -> User[user]{laptop}: Phishing link to a proxy page that looks like the Microsoft sign-in
User -> Proxy[external]{globe}: Password and MFA
Proxy -> Entra ID[security]{entra/entra-id}: Relays them: interactive sign-in from the proxy's IP, MFA satisfied
Entra ID --> Proxy: Session cookie, kept by the attacker
Attacker -> Entra ID: Uses the cookie: non-interactive sign-ins from another IP, same SessionId
note: ID Protection may raise "Attacker in the Middle" or "Anomalous token" (P2 licence)
```

| Sign | Field |
| --- | --- |
| Successful MFA sign-in from a hosting provider or VPN ASN | `AutonomousSystemNumber`, `IPAddress` |
| App is OfficeHome or similar web portal, user agent unusual for this user | `AppDisplayName`, `UserAgent` |
| Same `SessionId` from two IPs or countries within minutes | `SessionId` across interactive and non-interactive logs |
| A new MFA method or inbox rule shortly after | `AuditLogs`, unified audit log |

### Other patterns

| Attack | Shows up as |
| --- | --- |
| Password spray | `50126` for many users from one IP or a small set of IPs, a few attempts each, often against legacy protocols |
| MFA fatigue | Many `500121` for one user, then a `0` |
| Device code phishing | `AuthenticationProtocol` of `deviceCode`, then `OriginalTransferMethod` of `deviceCodeFlow`, for a user who never uses it |
| Legacy auth abuse | `ClientAppUsed` of `IMAP4`, `POP3`, `Authenticated SMTP` or `Other clients`: no MFA possible |
| Token replay | Non-interactive sign-ins from a new IP, ASN or country with no interactive sign-in there |
| Consent phishing | `65001` / `90095`, then "Consent to application." in `AuditLogs` |
| Service principal abuse | `AADServicePrincipalSignInLogs` from new IPs, or a new credential on the app in `AuditLogs` |

## Containment

| Goal | How |
| --- | --- |
| Throw the attacker out | Revoke sessions (`Revoke-MgUserSignInSession`) and reset the password. Access tokens already issued work for up to an hour more, or about 15 minutes in apps with CAE |
| Mark the account | "Confirm user compromised" in Identity Protection, so risk policies act on it |
| Remove their foothold | Delete MFA methods and devices they registered; remove app consents and inbox rules |
| Block the source | Named location for the IP ranges, with a block policy. Named locations can't hold an ASN, and the attacker will move |
| Stop it happening again | Phishing-resistant MFA (passkeys, Windows Hello), token protection, block legacy auth and device code flow where not needed |

## Queries

### Password spray (Sentinel)

```kql
SigninLogs
| where TimeGenerated > ago(1d)
| where ResultType in ("50126", "50053")
| summarize attempts = count(), users = dcount(UserPrincipalName),
    apps = make_set(AppDisplayName, 5) by IPAddress, AutonomousSystemNumber
| where users > 10
| sort by users desc
```

### MFA fatigue: denials then success

```kql
SigninLogs
| where TimeGenerated > ago(1d)
| summarize denials = countif(ResultType == "500121"),
    firstDenial = minif(TimeGenerated, ResultType == "500121"),
    lastSuccess = maxif(TimeGenerated, ResultType == "0") by UserPrincipalName
| where denials >= 5 and lastSuccess > firstDenial
```

### One session, several IPs

```kql
let typed = SigninLogs
| extend Country = tostring(LocationDetails.countryOrRegion);
let silent = AADNonInteractiveUserSignInLogs
| extend Country = tostring(parse_json(LocationDetails).countryOrRegion);
union typed, silent
| where TimeGenerated > ago(7d)
| where ResultType == "0" and isnotempty(SessionId)
| summarize ips = make_set(IPAddress, 10), countries = make_set(Country, 5),
    networks = dcount(AutonomousSystemNumber) by UserPrincipalName, SessionId
| where networks > 1
```

**Read:** the two tables keep the location in different types (an object in one, text in the other), so each is read before they are joined.

### Device code sign-ins

```kql
union SigninLogs, AADNonInteractiveUserSignInLogs
| where TimeGenerated > ago(30d)
| where AuthenticationProtocol == "deviceCode"
    or OriginalTransferMethod == "deviceCodeFlow"
| project TimeGenerated, UserPrincipalName, AppDisplayName, IPAddress,
    Location, ResultType, AuthenticationProtocol, UserAgent
```

### Legacy authentication

```kql
SigninLogs
| where TimeGenerated > ago(7d)
| where isnotempty(ClientAppUsed)
| where ClientAppUsed !in ("Browser", "Mobile Apps and Desktop clients")
| summarize attempts = count(), successes = countif(ResultType == "0")
    by UserPrincipalName, ClientAppUsed, IPAddress
```

### Spray in SecOps

```udm
metadata.log_type = "AZURE_AD"
metadata.event_type = "USER_LOGIN"
security_result.action = "BLOCK"
$ip = principal.ip
match:
  $ip
outcome:
  $failures = count(metadata.id)
  $users = count_distinct(target.user.email_addresses)
order:
  $users desc
```

**Tune:** open one failed sign-in in the UDM viewer first and check it's marked `BLOCK`. Non-interactive sign-ins don't always reach SecOps or Splunk either: check the feed includes them before concluding token replay didn't happen.
