# Palo Alto Networks firewalls

Visual reference for PAN-OS on cases: how a session flows through the firewall, what zones, App-ID and security profiles mean, how to read traffic and threat logs, the CLI checks responders run, and the edge attacks to watch for. IPs, users and rule names below are placeholders.

## The mental model

Policy is written between **zones**, matches on **application** (App-ID) rather than port, can match on **users** (User-ID), and allowed traffic is inspected by **security profiles** (Content-ID). Panorama manages fleets, and logs go to Panorama, Strata Logging Service or a SIEM.

```layers
Networks :: Trust zone[network]{switch}, DMZ[network]{server}, Internet[external]{globe}
Firewall :: Security policy[security]{firewall}, App-ID and User-ID[app]{app}, Content-ID[security]{shield}
Management :: Panorama[mgmt]{app}, Strata Logging[data]{db}, SIEM[mgmt]{log}
Trust zone -> Security policy
DMZ -> Security policy
Internet -> Security policy
Security policy -> App-ID and User-ID
App-ID and User-ID -> Content-ID
Panorama -> Security policy: rules
Content-ID -> Strata Logging: logs
Strata Logging -> SIEM
```

```terms
Zone :: A group of interfaces with the same trust level (`trust`, `untrust`, `dmz`). Rules are written from zone to zone.
Security rule :: Source and destination zones, addresses, users, applications, service, action. Evaluated top down, first match wins.
App-ID :: Identifies the application from the traffic itself (`ssl`, `ms-rdp`, `teamviewer`), whatever the port.
User-ID :: Maps IPs to usernames (from AD, GlobalProtect, captive portal) so logs and rules show people.
Content-ID / security profiles :: Antivirus, anti-spyware, vulnerability protection, URL filtering, file blocking and WildFire, attached to allow rules.
WildFire :: Cloud sandbox for unknown files. Verdicts: benign, grayware, phishing, malicious.
External dynamic list (EDL) :: A URL, domain or IP list the firewall pulls from a URL. The fast way to block indicators.
Panorama :: Central management: device groups (policy) and templates (network config).
GlobalProtect :: The VPN: portal (config) and gateway (tunnel). Internet-facing, and a frequent target.
Decryption :: TLS inspection. Without it, Content-ID only sees the TLS handshake (SNI and certificate).
```

## How a packet is handled

The first packet takes the long way round and makes a session. Everything after it in the same session takes the short way.

```flow
First packet[network]{router} --> Zones[network]{globe} --> NAT lookup[network]{router} --> Rule[security]{firewall} --> Session[app]{switch}
Later ones[network]{router} --> App-ID[app]{app} --> Rule again[security]{firewall} --> Content-ID[security]{shield} --> NAT, out[network]{globe}
```

**Read:** the NAT rule is looked up early but the addresses are only changed on the way out. That is why security rules match the **pre-NAT IP** but the **post-NAT zone**. A rule for a DMZ server published to the internet names the server's public IP, with the DMZ as the destination zone.

**Read:** the rule is checked twice. The application isn't known on the first packet, so the firewall lets the connection start, works out what it is, and then checks the rules again. A few packets getting through before a block is normal.

### Session end, as the logs show it

```sequence
Client[user]{laptop} -> Firewall[security]{firewall}: SYN to 203.0.113.7:443
Firewall -> Firewall: Rule "allow-web" matches. App-ID then settles on "ssl"
Firewall -> Server[external]{cloud}: Allowed, from the firewall's own public IP
Server --> Client: Data, inspected by the attached profiles
Firewall -> Firewall: Session ends: one traffic log with bytes, rule and end reason
note: A threat found mid-session adds a threat log with the same session ID
```

## Traffic log

Sent as syslog, a traffic log is one long line of values with commas between them and no names. The order never changes, so the position tells you what each value is.

```record
title: One traffic log, shortened. A connection that was allowed, then stopped.
1,2026/12/08 09:14:22,012345678901,[[TRAFFIC,end]],...,
[[10.10.4.22,203.0.113.7]],[[198.51.100.2,203.0.113.7]],
[[allow-web]],[[example\j.smith]],,[[ssl]],vsys1,[[trust,untrust]],...,
[[51122]],1,51515,443,20817,443,...,tcp,[[allow]],
[[5320,2110,3210]],24,2026/12/08 09:14:01,19,...,[[threat]],...
---
Type and subtype :: `TRAFFIC` with `start`, `end`, `drop` or `deny`. The `end` log is the one with the final byte counts.
Source and destination :: The addresses as the client sent them, before any NAT.
After NAT :: The addresses once translated. The outside world saw 198.51.100.2, so that is what to look for in somebody else's logs.
Rule :: The security rule that matched, by name.
User :: The person User-ID ties to that address. Empty means nobody is mapped, not that nobody was there.
Application :: What App-ID decided the traffic was, whatever the port.
Zones :: From, then to.
Session ID :: The threat log for the same connection carries the same number. Numbers are used again later, so match the time as well.
Action :: What the rule said. It doesn't mean the connection finished happily: read the end reason too.
Bytes :: Total, sent, received. "Sent" is from the client to the server.
End reason :: Why it stopped. `allow` with `threat` means the rule allowed it, then a security profile cut it off.
```

| Field | Use |
| --- | --- |
| `src`, `dst`, `natsrc`, `natdst` | Real and translated addresses |
| `from`, `to` | Source and destination zones |
| `rule` | Which security rule matched |
| `srcuser` | User-ID username, if mapped |
| `app` | App-ID application (`ssl`, `web-browsing`, `unknown-tcp`). `incomplete` means the TCP handshake never finished, or no data followed it |
| `action` | `allow`, `deny`, `drop`, `reset-client`, `reset-server`, `reset-both` |
| `session_end_reason` | `tcp-fin` (closed normally), `tcp-rst-from-client`, `tcp-rst-from-server`, `aged-out` (went quiet), `policy-deny`, `threat`, or a `decrypt-` reason |
| `bytes_sent`, `bytes_received` | Volume, from the client's point of view |
| `category` | URL category, when URL filtering ran |
| `sessionid` | Joins traffic and threat logs for one session, close together in time |

**Watch for:** `app` of `unknown-tcp` or `unknown-udp` leaving the network. Custom tunnels and C2 often show up that way.

**Watch for:** `action` of `allow` with `session_end_reason` of `threat`. A search for blocked traffic misses these, because the rule allowed them and a security profile did the blocking.

## Threat log

| Subtype | Means |
| --- | --- |
| `vulnerability` | Exploit attempt matched an IPS signature |
| `spyware` | C2 or spyware signature (anti-spyware profile) |
| `virus` | Antivirus signature on a file in transit |
| `wildfire-virus` | Stopped by a signature that came from WildFire |
| `ml-virus` | Stopped on the firewall by its own machine learning model |
| `wildfire` | WildFire's verdict on a file that was sent for checking. It can arrive after the file was delivered, so it isn't a block |
| `url` | URL filtering hit (shown in the URL log) |
| `file` / `data` | File blocking / data filtering |
| `scan` / `flood` / `packet` | Zone protection: scanning, DoS and malformed packets |

### Threat name anatomy

```anatomy
Apache Log4j Remote Code Execution Vulnerability :: signature name
( :: 
91991 :: threat ID
) :: 
```

**Read:** the threat ID is the stable pivot. Look it up in Palo Alto's Threat Vault to see what the signature matches. The number hints at the kind: 10000 to 29999 is spyware and 30000 to 44999 is exploits, though newer signatures, like this one, use higher numbers.

## Responder CLI

```text
show session all filter source 10.10.4.22
show session id 123456
show user ip-user-mapping ip 10.10.4.22
test security-policy-match from trust to untrust source 10.10.4.22
  destination 203.0.113.7 destination-port 443 protocol 6 application ssl
show log threat direction equal backward
show log traffic src in 10.10.4.22
```

| Command | Answers |
| --- | --- |
| `show session all filter …` | What is this host connected to right now? |
| `show user ip-user-mapping ip …` | Who is on this IP? |
| `test security-policy-match …` | Which rule would allow or block this exact flow? (One command: type it on one line) |
| `show log …` | Recent logs on the box, when the SIEM is behind. `direction equal backward` puts the newest first |

## Edge attacks to watch for

| Signal | Why |
| --- | --- |
| CVE-2024-3400 in GlobalProtect | Commands run as root with no login, used before there was a patch. Patch fast and hunt for implants |
| CVE-2026-0257 in GlobalProtect | A VPN connection with no valid login. CISA links it to ransomware |
| CVE-2026-0300 in the User-ID Authentication Portal (Captive Portal) | Code run as root by anyone who can reach the portal |
| CVE-2024-0012 with CVE-2024-9474, and CVE-2025-0108, in the management page | Past the login with no password, then up to root. Only firewalls whose management page can be reached are exposed |
| Bursts of GlobalProtect auth failures from many IPs | Password spraying the VPN |
| Admin logins from a new IP, or outside hours | Account takeover of the management plane |
| Config log: new rule with `any` source and `any` application | Backdoor rule |
| Config log: security profiles removed from an allow rule | Inspection quietly switched off |
| Management interface reachable from the internet | Shouldn't be. Restrict it to a management network |

Every numbered flaw here is on CISA's list of flaws under attack, and new ones keep arriving. Check your version against Palo Alto's advisories, not only against this table.

## Containment

| Goal | How |
| --- | --- |
| Block indicators everywhere | Add them to an EDL the deny rule references |
| Isolate a host | Tag its IP into a dynamic address group used by a block rule |
| Stop a user | User-ID based deny rule, or end their GlobalProtect session |
| Keep evidence | Export logs and the running config before you change anything |

## Hunting in SecOps

### Denied traffic from one host

```udm
metadata.vendor_name = "Palo Alto Networks" nocase
principal.ip = "10.10.4.22"
security_result.action = "BLOCK"
```

### Threat log hits by signature

```udm
metadata.vendor_name = "Palo Alto Networks" nocase
security_result.threat_name != ""
$threat = security_result.threat_name
match:
  $threat
outcome:
  $hits = count(metadata.id)
  $hosts = count_distinct(principal.ip)
order:
  $hits desc
```

**Tune:** PAN-OS syslog and CEF parse differently. Check where your feed puts the rule and threat name in the UDM viewer first.
