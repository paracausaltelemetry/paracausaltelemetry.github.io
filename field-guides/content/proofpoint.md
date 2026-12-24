# Proofpoint

Visual reference for Proofpoint email security on cases: the gateway and Targeted Attack Protection, how URL Defense rewrites links, the four TAP event types, how to trace a campaign and its clicks, and how TRAP pulls messages back. Addresses, domains and IDs below are placeholders.

## The mental model

Proofpoint Email Protection is the gateway (often Proofpoint on Demand, PoD). Targeted Attack Protection (TAP) adds URL Defense and Attachment Defense, and reports every threat delivered, blocked, clicked or stopped. TRAP, or its cloud version, Cloud Threat Response, pulls delivered threats back out of mailboxes.

```layers
Internet :: Sender[external]{mail}, Attacker[external]{alert}
Proofpoint :: TAP dashboard[mgmt]{radar}, Email Protection[security]{shield}, Attachments[security]{log}, URL Defense[security]{globe}
Mailboxes :: TRAP[mgmt]{alert}, Mailbox[app]{mail}, User[user]{laptop}
Sender -> Email Protection: MX
Attacker -> Email Protection: MX
Email Protection -> Attachments
Attachments -> Mailbox: delivered
Mailbox -> User
User -> URL Defense: clicks
Email Protection -> TAP dashboard
TAP dashboard -> TRAP: bad after all
TRAP -> Mailbox: pulls back
```

```terms
Email Protection (PPS / PoD) :: The gateway: spam, virus, policy, impostor classification. Proofpoint on Demand is the hosted version.
TAP :: Targeted Attack Protection: URL Defense, Attachment Defense, and the dashboard and SIEM API that report threats.
URL Defense :: Rewrites URLs to `urldefense.com` and checks them at click time.
Attachment Defense :: Sandboxes attachments before or after delivery.
Threat ID :: A stable ID for one threat (a URL or attachment) in TAP. Pivot on it to find every message carrying it.
Classification :: `malware`, `phish`, `spam`, `impostor` (BEC) or `toad` (a message that gets people to phone the attacker).
VAP :: Very Attacked People: the users TAP sees targeted most. Watch their accounts harder.
TRAP :: Threat Response Auto-Pull: removes delivered messages that are later found malicious, and follows forwards. It runs on your own servers. Cloud Threat Response does the same job from Proofpoint's cloud.
Smart Search :: Message trace in the Email Protection console.
```

## A rewritten link

```anatomy
https://urldefense.com/v3/ :: URL Defense, version 3 format
__https://example-login.com/reset__ :: original URL, between double underscores
; :: 
!!AbCd!EfGhIj$ :: encoded characters and tracking tokens
```

**Read:** in v3 links the original URL is readable between the `__` markers. Some characters are swapped for a `*` and kept in the part after the `;`, so decode it on the TAP dashboard's Tools page (or with the URL Decoder API) before searching on the exact URL.

**Read:** older v2 links look like `https://urldefense.proofpoint.com/v2/url?u=https-3A__example-2Dlogin.com_reset&…`. In those, `-3A` stands for `:`, `-2D` for `-`, and `_` for `/`.

### What happens on click

```sequence
User[user]{laptop} -> URL Defense[security]{globe}: Click the rewritten link
URL Defense -> URL Defense: Check the destination now
URL Defense --> User: Malicious: block page (a click blocked event)
URL Defense --> User: Clean or unknown: redirect (a click permitted event)
note: A click permitted on a URL later rated malicious is your most urgent TAP event
```

## TAP events

```record
title: One click event from the TAP SIEM API, under clicksPermitted
{
  "clickTime": "[[2026-12-08T09:14:22.000Z]]",
  "clickIP": "[[203.0.113.50]]",
  "recipient": "[[j.smith@example.com]]",
  "sender": "billing@example.net",
  "url": "[[https://example-login.com/reset]]",
  "classification": "[[phish]]",
  "threatStatus": "[[active]]",
  "threatID": "[[4be1f0c29d7a...]]",
  "messageID": "[[<20261208091022.1a2b@mail.example.net>]]",
  "GUID": "[[0c1d2e3f-4a5b-4c6d-8e7f-001122334455]]",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)..."
}
---
Click time :: When they clicked, in UTC. The event can reach your SIEM much later, because the link may only be judged bad after the click. Search on this, not on the time it arrived.
Click IP :: The public address. For somebody in the office, that is the firewall's address. An address you don't know can be a phone, or a scanner, so ask before you panic.
Recipient :: Whose link it was. If the message was forwarded, somebody else may have clicked it.
URL :: The real address, already decoded.
Classification :: `malware`, `phish` or `spam` for a click. Messages can also be `impostor`, or `toad` for a scam that asks you to ring a number.
Status :: `active`, `cleared` or `falsepositive`. The API leaves false positives out unless it is asked for them.
Threat ID :: The same for every message and click that carries this threat. Your best pivot.
Message ID :: From the message's own headers. Use it to find the message in the mailbox. It isn't guaranteed to be unique.
GUID :: Proofpoint's own ID for the message, and always unique. Use it in Proofpoint.
```

| Event (SIEM API) | Means |
| --- | --- |
| `messagesDelivered` | A message with a threat reached a mailbox |
| `messagesBlocked` | A message with a threat was stopped |
| `clicksPermitted` | Someone clicked a threat URL and was let through |
| `clicksBlocked` | Someone clicked and was stopped |

**Read:** the API gives an hour of events at most per request, and only from the last seven days. If your collector was down for longer than that, the gap can't be filled from it.

## Investigation flow

```flow
TAP alert[security]{alert} --> Same threatID[app]{log} --> Who clicked?[security]{globe} --> Pull it[mgmt]{mail} --> Check them[user]{laptop}
```

| Step | Ask |
| --- | --- |
| threatID | Which messages and recipients carry this threat? Were any delivered? |
| Clicks | Any `clicksPermitted`? Which users, from which IPs and devices? |
| Smart Search | Same sender, subject or envelope across the organisation, including ones TAP didn't flag |
| TRAP | Pulled automatically? If not, pull manually, including forwarded copies |
| Endpoint | For anyone who clicked or opened: what ran next? |
| Identity | If it was a credential phish: sign-ins after `clickTime` from new IPs, MFA changes, inbox rules |

## Containment

| Goal | How |
| --- | --- |
| Pull delivered messages | TRAP or Cloud Threat Response (automatic, or by hand) |
| Stop more arriving | Block the sender or domain in an Email Protection policy |
| Stop clicks working | Block the URL or domain in URL Defense |
| Contain a compromised user | Reset password, revoke sessions, remove malicious inbox rules |

## Hunting in SecOps

### Permitted clicks

```udm
metadata.vendor_name = "Proofpoint" nocase
target.url != ""
security_result.action = "ALLOW"
$user = principal.user.email_addresses
match:
  $user
outcome:
  $clicks = count(metadata.id)
  $urls = array_distinct(target.url)
order:
  $clicks desc
```

### Delivered threats by classification

```udm
metadata.vendor_name = "Proofpoint" nocase
metadata.event_type = "EMAIL_TRANSACTION"
$class = security_result.category_details
match:
  $class
outcome:
  $messages = count(metadata.id)
```

**Tune:** TAP and the Email Protection message logs arrive as separate feeds in SecOps. Check one event of each in the UDM viewer first.
