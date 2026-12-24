# Cisco ASA and Firepower Threat Defense

Visual reference for Cisco firewalls on cases: ASA and Firepower Threat Defense (FTD) side by side, how a packet is handled, reading ASA syslog message IDs and FTD connection and intrusion events, the CLI checks responders run, VPN investigations, and the edge attacks that keep targeting these devices. IPs, users and object names below are placeholders.

## The mental model

**ASA** is the classic stateful firewall and remote access VPN (AnyConnect, now Cisco Secure Client), configured by CLI or ASDM. **FTD** runs the ASA data plane plus Snort for application control, URL filtering and intrusion prevention, managed by the Firewall Management Center (FMC) or the on-box Firewall Device Manager (FDM).

```layers
Users :: Remote users[user]{laptop}, Internal network[network]{switch}
Firewall :: VPN headend[network]{lock}, ASA data plane[network]{firewall}, Snort (FTD only)[security]{shield}
Management and logs :: ASDM / CLI[mgmt]{app}, Syslog to SIEM[data]{log}, FMC / FDM and events[mgmt]{db}
Remote users -> VPN headend: Secure Client
Internal network -> ASA data plane
VPN headend -> ASA data plane
ASA data plane -> Snort (FTD only)
ASA data plane -> Syslog to SIEM
Snort (FTD only) -> FMC / FDM and events
```

```terms
Security level / nameif :: ASA interfaces have a name and a level (0 to 100). Traffic from higher to lower is allowed by default; everything else needs an ACL.
Access list (ACL) :: Ordered permit and deny rules, applied to an interface (`access-group`). Hit counts show in `show access-list`.
NAT :: Object NAT and twice NAT. Since ASA 8.3, ACLs use the **real** (untranslated) IP.
Connection (conn) :: One stateful flow. Each gets an ID that appears in its build and teardown messages.
Secure Client (AnyConnect) :: The remote access VPN client. Sessions use SSL/DTLS or IKEv2.
Tunnel group / group policy :: VPN connection profile (which authentication) and the settings applied to the user.
Access control policy (FTD) :: Rules matching zones, networks, users, applications and URLs, with intrusion and file policies attached.
Prefilter (FTD) :: Fast decisions before Snort: block, or fastpath traffic that doesn't need inspection.
Security Intelligence (FTD) :: IP, URL and DNS block lists applied before access control.
```

## How a packet is handled

A packet that belongs to a connection the firewall already knows skips the rules and goes straight to inspection. A new one goes through all of it.

```flow
New packet[network]{router} --> Undo NAT[network]{router} --> Access rules[security]{firewall} --> Inspection[security]{shield} --> NAT, out[network]{globe}
```

**Read:** `packet-tracer` walks a made-up packet through these steps and shows which ACL, NAT rule and route it hits. It's the quickest answer to "would this have been allowed?"

## ASA syslog

```record
title: Four ASA messages from one VPN session, in order.
%ASA-[[6]]-[[113004]]: AAA user authentication Successful : server = 10.10.1.5 : user = j.smith
%ASA-4-[[722051]]: Group <Staff> User <j.smith> IP <[[203.0.113.50]]>
  IPv4 Address <[[10.20.30.5]]> IPv6 address <::> assigned to session
%ASA-6-302013: Built [[inbound]] TCP connection [[51122]] for outside:10.20.30.5/50211
  (10.20.30.5/50211)(LOCAL\j.smith) to inside:10.10.4.22/3389 (10.10.4.22/3389) (j.smith)
%ASA-4-[[113019]]: Group = Staff, Username = j.smith, IP = 203.0.113.50, Session disconnected.
  Session Type: SSL, Duration: 1h:12m:40s, Bytes xmt: 48213345, Bytes rcv: 2210934,
  Reason: [[User Requested]]
---
Severity :: From 0 (emergencies) to 7 (debugging). It says how much the firewall minds, not how much you should.
Message ID :: The part to filter on. The ID always means the same thing, whatever the text around it says. FTD sends the same IDs with `%FTD` in front.
Address assigned :: The most useful message in a VPN case: it ties a person to both their addresses.
Public address :: Where they really connected from.
Inside address :: What they look like to every server and log inside your network from now on.
Direction :: `inbound` means the connection came from the less trusted side. VPN users come in through `outside`, so this is normal for them.
Connection ID :: The teardown message, 302014, carries the same number, with how long it lasted and how many bytes went through.
Disconnected :: The end of the session. After this, the inside address can be given to somebody else.
Reason :: Why it ended. `User Requested` is a person clicking disconnect. `Idle Timeout` and `Administrator Reset` are the other common ones.
```

### Message IDs worth knowing

| ID | Means |
| --- | --- |
| `302013` / `302014` | TCP connection built / torn down (teardown has duration and bytes) |
| `302015` / `302016` | UDP connection built / torn down |
| `106023` | Denied by an access list |
| `106100` | ACL hit with `log` enabled (permit or deny) |
| `106001` / `106015` | Inbound TCP denied / TCP without a connection |
| `305011` / `305012` | Dynamic NAT translation built / torn down |
| `113004` / `113005` | AAA authentication succeeded / rejected. The name shows as `*****` when the account isn't known: see below |
| `113015` | Local database authentication rejected |
| `113019` | VPN session disconnected, with duration, bytes and reason |
| `722022` / `722023` | Secure Client TCP or UDP connection established / terminated |
| `722051` | VPN address assigned to a user (who had which inside IP) |
| `716001` / `716002` | Clientless WebVPN session started / ended |
| `605004` / `605005` | Management login denied / permitted (SSH, ASDM, console) |
| `611101` / `611102` | Admin user authentication succeeded / failed |
| `111008` / `111010` | A user ran a command / made a configuration change |

**Read:** to answer "who was 10.20.30.5 on the VPN at 14:00?", find the last `722051` that assigned that address before 14:00, then check that no `113019` ended the session before then.

**Watch for:** the ASA hides the name in a failed login when it doesn't know the account, in case somebody typed their password there. To see which names a spray is trying, set `no logging hide username`, and remember that real passwords can then end up in the log.

## FTD events

| Event | Syslog ID | Holds |
| --- | --- | --- |
| Connection start / end | `430002` / `430003` | Rule matched, action, application, URL, user, bytes, initiator and responder |
| Intrusion | `430001` | Snort signature (GID:SID), classification, priority, blocked or not |
| File / malware | `430004` / `430005` | File type, SHA-256, disposition (malware, clean, unknown), action |
| Security Intelligence | in connection events | `SecIntMatchingIP`, `URLSICategory`, `DNSSICategory` |

**Watch for:** FTD still sends classic ASA message IDs for the data plane (VPN, NAT, management) alongside the `4300xx` events. You usually need both.

## Responder CLI

```text
show version
show conn address 10.10.4.22
show vpn-sessiondb anyconnect filter name j.smith
show vpn-sessiondb detail anyconnect sort inactivity
packet-tracer input inside tcp 10.10.4.22 51515 203.0.113.7 443
show access-list | include hitcnt=[1-9]
show logging | include 113005
capture CAP interface outside match ip host 203.0.113.50 any
```

| Command | Answers |
| --- | --- |
| `show version` | Software version: compare with advisories first |
| `show conn address …` | What is this host connected to right now? |
| `show vpn-sessiondb anyconnect …` | Who's on the VPN, from which public IP, with which inside IP |
| `packet-tracer …` | Which NAT, ACL and route a flow hits. Add `detailed` for the full rule entries |
| `show access-list` | Rule hit counts: which rules are actually used |
| `capture` | A packet capture on the box (download it from `https://<asa>/admin/capture/CAP/pcap`) |

## VPN investigations

```decide
start :: Suspicious VPN session for a user
Came from a new country or a hosting provider? :: yes :: Treat as compromised: log off, disable, reset
Many 113005 or 113015 failures just before? :: yes :: Guessed password: log off, reset, block the source
Reached servers they never use? :: yes :: Lateral movement: scope with 302013 and EDR
end :: Confirm with the user out of band
```

| Signal | Where |
| --- | --- |
| Bursts of `113005` / `113015` from many IPs, few attempts each | Password spraying against the VPN (large campaigns hit ASA in 2024) |
| Logins with default or test account names (`admin`, `cisco`, `test`, `guest`) | Spraying, or an old account still enabled |
| A VPN session with no MFA where MFA is expected | Wrong tunnel group or a fallback profile |
| One account with sessions from two countries at once | Shared or stolen credentials |

## Edge attacks to watch for

| Campaign or flaw | Why |
| --- | --- |
| ArcaneDoor (CVE-2024-20353, CVE-2024-20359) | State-backed spying in 2024. Line Dancer lived in memory, and Line Runner used the second flaw to survive a reboot |
| CVE-2025-20333 with CVE-2025-20362 | The same people in 2025: code run through the VPN web server with no login. On older ASA 5500-X models with no Secure Boot, the RayInitiator bootkit survived reboots and upgrades and loaded an implant called LINE VIPER |
| CVE-2026-131524 | Code run on ASA or FTD with no login. Added to CISA's list on 16 December 2026 |
| CVE-2026-20131 and CVE-2026-20316 in FMC | A way into the management centre with no valid login. Both are linked to ransomware. Whoever has FMC has every firewall it manages |
| CVE-2023-20269 | VPN password guessing against connection profiles that shouldn't take logins. Used by ransomware groups |
| Config change log: new local admin, new ACL permitting `any` from outside | Takeover of the management plane |
| Management (ASDM, SSH) reachable from the internet | Shouldn't be. Restrict to a management network |
| Version older than the latest advisory | Follow Cisco's forensic guidance before patching or rebooting, so evidence isn't lost |

## Containment

| Goal | How |
| --- | --- |
| Block a source now | `shun 203.0.113.50` (temporary, cleared on reboot), then an ACL or FMC Security Intelligence entry |
| Kick a VPN user | `vpn-sessiondb logoff name j.smith noconfirm`, then disable the account |
| Block indicators across FTDs | Security Intelligence feed or list in FMC |
| Keep evidence | `show tech-support`, the running config and logs off the box before upgrading or rebooting |

## Queries

### VPN authentication failures by source (Splunk)

```spl
index=network sourcetype="cisco:asa" message_id IN (113005, 113015)
| stats count, dc(user) as users by src_ip
| where count > 20
| sort - count
```

### Who had an inside VPN address (Splunk)

```spl
index=network sourcetype="cisco:asa" message_id=722051
  assigned_ip="10.20.30.5"
| table _time, user, src_ip, assigned_ip
```

### ACL denies from one host (SecOps)

```udm
metadata.vendor_name = "Cisco" nocase
metadata.product_name = /ASA|Firepower/ nocase
principal.ip = "10.10.4.22"
security_result.action = "BLOCK"
```

**Tune:** field names such as `message_id` and `assigned_ip` come from the Splunk add-on for Cisco ASA. Other collectors name them differently; check one event first.
