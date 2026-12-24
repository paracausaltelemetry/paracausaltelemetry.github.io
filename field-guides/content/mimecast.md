# Mimecast

Visual reference for Mimecast email security on cases: where it sits in mail flow, what each protection layer does, how URL rewriting works, how to trace a message and its clicks, and how to pull a bad message back out. Addresses, domains and IDs below are placeholders.

## The mental model

MX records point at Mimecast, so every inbound message passes its gateway policies before it reaches Microsoft 365 or Exchange. Targeted Threat Protection (TTP) keeps protecting after delivery: links are rewritten and checked on click, and attachments are sandboxed.

```layers
Internet :: Sender[external]{mail}, Attacker[external]{alert}
Mimecast :: Spam and virus checks[security]{shield}, Impersonation[security]{user}, Attachments[security]{log}
Mailboxes :: Mailbox[app]{mail}, User[user]{laptop}
Afterwards :: Threat Remediation[mgmt]{alert}, URL Protect[security]{globe}
Sender -> Spam and virus checks: MX
Attacker -> Spam and virus checks: MX
Spam and virus checks -> Impersonation
Impersonation -> Attachments
Attachments -> Mailbox: delivered
Mailbox -> User
User -> URL Protect: clicks
Threat Remediation -> Mailbox: removes
```

Some customers have the newer version that connects to Microsoft 365 through its API instead of sitting in front of it. Then the MX records don't point at Mimecast, and there is no gateway message tracking.

```terms
Secure Email Gateway :: Mimecast as your MX: inbound and outbound mail passes its policies.
URL Protect (TTP) :: Rewrites links in mail and checks the destination each time someone clicks.
Attachment Protect (TTP) :: Sandboxes attachments, or delivers a safe converted copy while the original is checked.
Impersonation Protect (TTP) :: Scores mail for lookalike domains, display-name spoofing and other BEC signs.
Internal Email Protect :: Scans internal and outbound mail, to catch a compromised account sending phish.
Held / hold for review :: Messages a policy stopped. Admins (and sometimes users) release or reject them.
Message tracking :: Search one message's route: received, processed, held, rejected, delivered.
Threat Remediation :: Removes a delivered message from every mailbox it reached, and can restore it.
```

## A rewritten link

```anatomy
https://url.uk.m.mimecastprotect.com :: URL Protect: uk is the region, m is the gateway product (a is the API one)
/s/ :: 
AbCdEfGhIjK :: ID for this link
?domain=example-login.com :: destination domain, only if the policy shows it
```

Links made before 2024 look like `https://protect-eu.mimecast.com/s/…`. Search for both when you go back that far.

**Read:** the rewritten link never holds the full destination. To see it safely, add a `+` to the end of the link and open that: Mimecast shows the original URL without visiting it. The TTP URL logs show it too, with everyone who clicked.

### What happens on click

```sequence
User[user]{laptop} -> URL Protect[security]{globe}: Click the rewritten link
URL Protect -> URL Protect: Scan the destination now (not at delivery)
URL Protect --> User: Bad: block page. Not sure: warning page
URL Protect --> User: Clean: redirect to the real URL
note: Every click is logged with user, URL, time and verdict in the TTP URL logs
```

## Investigation flow

```flow
Report[user]{alert} --> Track it[app]{log} --> Who clicked?[security]{globe} --> Remove it[mgmt]{mail} --> Block sender[security]{firewall}
```

| Step | Ask |
| --- | --- |
| Message tracking | Who sent it, to whom, and what happened: delivered, held, rejected? Search by sender, subject or message ID |
| Other recipients | Search the same sender, subject or attachment hash across the whole organisation |
| TTP URL logs | Did anyone click? When, from which IP, and was it allowed? |
| TTP attachment logs | Was the attachment sandboxed? Malicious or clean? |
| Impersonation logs | Which BEC signs fired: new domain, similar domain, display name? |
| Endpoint | For anyone who clicked or opened: what ran next on their device? |

## Log types (API and SIEM)

| Log | Holds |
| --- | --- |
| Receipt | Connection and acceptance at the gateway: sender IP, envelope, rejection reasons |
| Process | Policy decisions: held, bounced, actions taken |
| Delivery | Hand-off to the mailbox server, and its result |
| TTP URL | Every click on a rewritten link, with verdict |
| TTP Attachment | Sandbox results |
| TTP Impersonation | BEC detections and their hit reasons |
| Audit | Admin actions: policy changes, releases, permitted senders |

`aggregateId` ties together the events that belong to the same message, so use it to follow one message across these logs.

**Watch for:** in the audit log, new permitted senders or bypass policies, and admins releasing held messages that were held for malware or impersonation.

## Containment

| Goal | How |
| --- | --- |
| Pull a delivered phish | Threat Remediation: search by sender, subject or attachment hash (SHA-256), then remove. The API also takes a message ID |
| Stop more arriving | Blocked senders policy for the address or domain |
| Stop clicks working | Add the URL or domain to the managed URL block list |
| Contain a compromised user | Reset password, revoke sessions (Entra), check their outbound mail in Internal Email Protect |

## Hunting in SecOps

### Mimecast deliveries from a sender

```udm
metadata.vendor_name = "Mimecast" nocase
network.email.from = /@lookalike-domain\.example$/ nocase
```

### Clicks allowed on rewritten links

```udm
metadata.vendor_name = "Mimecast" nocase
target.url != ""
security_result.action = "ALLOW"
$user = principal.user.email_addresses
match:
  $user
outcome:
  $clicks = count(metadata.id)
  $urls = array_distinct(target.url)
```

**Tune:** Mimecast log types map to different UDM event types (email vs URL clicks). Check one event of each in the UDM viewer first.
