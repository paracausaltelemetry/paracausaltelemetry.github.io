# Fortinet FortiGate

Visual reference for FortiOS on cases: how policies, VDOMs and security profiles fit together, how to read FortiGate's key=value logs, the debug commands responders run, and the edge attacks that keep hitting FortiGate VPNs. IPs, users and policy IDs below are placeholders.

## The mental model

Firewall policies are written between **interfaces or zones** and read from the top of the list down: the first that matches wins. Allowed traffic is then inspected by **security profiles**. FortiManager manages fleets, FortiAnalyzer stores and correlates logs, and FortiClient EMS manages endpoints.

```layers
Networks :: LAN[network]{switch}, DMZ[network]{server}, Remote users[user]{laptop}
FortiGate :: VDOM[network]{router}, Firewall policy[security]{firewall}, Security profiles[security]{shield}, VPN[network]{lock}
Fabric :: FortiManager[mgmt]{app}, FortiAnalyzer[data]{db}, FortiClient EMS[mgmt]{laptop}, SIEM[mgmt]{log}
LAN -> Firewall policy
DMZ -> Firewall policy
Remote users -> VPN: IPsec
VPN -> Firewall policy
Firewall policy -> Security profiles
VDOM -> Firewall policy
Firewall policy -> FortiAnalyzer: logs
FortiManager -> VDOM: policy
FortiAnalyzer -> SIEM: syslog
```

```terms
VDOM :: Virtual domain: an independent firewall inside one FortiGate, with its own interfaces, policies and logs (`vd=` in logs).
Firewall policy :: Incoming and outgoing interface, source, destination, service, schedule, action. The first match from the top of the list wins. The `policyid` in the logs is only a label given when the policy was made: policy 40 can sit above policy 3.
Security profiles :: Antivirus, IPS, web filter, application control, DNS filter, attached to a policy. Logged as UTM subtypes.
SSL inspection :: Certificate inspection (SNI only) or deep inspection (full decryption). Without deep inspection, profiles can't see inside TLS.
SSL VPN / IPsec dial-up :: Remote access. FortiOS 7.6.3 took SSL VPN tunnel mode out: remote users need IPsec instead, and the old settings aren't carried over by the upgrade. What was SSL VPN web mode is now called Agentless VPN.
FortiAnalyzer :: Log store and reporting, with event correlation.
FortiManager :: Central policy and config for many FortiGates.
Security Fabric :: FortiGates, switches, APs, EMS and FortiAnalyzer sharing telemetry and automation.
```

## How a packet is handled

Two halves: first the FortiGate decides, then it inspects and sends.

```flow
Packet in[network]{router} --> Session[app]{switch} --> DNAT[network]{router} --> Route[network]{globe} --> Policy[security]{firewall}
Allowed[security]{firewall} --> Profiles[security]{shield} --> SNAT[network]{router} --> Packet out[network]{globe}
```

**Read:** DNAT changes the destination and SNAT the source. The route is found before the policy is checked, so the outgoing interface (and the policy that matches) depends on the route. `diagnose debug flow` shows each of these steps for one connection.

## Reading a log line

FortiGate logs are key=value pairs. Every line has a type, a subtype and a `logid`.

```record
title: A forward traffic log, shortened. One web connection leaving the network.
date=2026-12-08 time=09:14:22 devname="FG-EDGE" [[logid="0000000013"]]
[[type="traffic" subtype="forward"]] level="notice" [[vd="root"]]
[[srcip=10.10.4.22]] srcport=51515 [[srcintf="lan"]]
dstip=203.0.113.7 dstport=443 dstintf="wan1" proto=6
[[action="close"]] [[policyid=7]] service="HTTPS"
[[trandisp="snat" transip=198.51.100.2]] duration=19
[[sentbyte=2110 rcvdbyte=3210]] [[utmaction="block"]]
---
Log ID :: Two digits for the type, two for the subtype, six for the message. This one is the end of a forwarded connection.
Type and subtype :: The best things to filter on.
VDOM :: Which virtual firewall inside the box it went through.
Source :: The inside address, before NAT.
Interfaces :: In through `lan`, out through `wan1`. Policies are written between these.
Action :: How the session ended, not only whether it was allowed. `close` means it was allowed and closed normally.
Policy :: The policy that matched, by its label. `0` is the deny at the bottom of every list.
NAT :: `snat` means the source was changed. The outside world saw 198.51.100.2.
Bytes :: Sent is from the client, received is from the server.
UTM action :: What a security profile did. The policy allowed this connection, then a profile blocked something in it. There is a `utm` log to go with it.
```

### logid anatomy

```anatomy
00 :: type: 00 traffic, 01 event, 02 and up are the security profiles
00 :: subtype: 00 forward
000013 :: message ID
```

**Read:** `logid="0000000013"` is a forward traffic log, the one you'll see most. For anything else, filter on `type`, `subtype` and `logdesc` rather than memorising IDs.

### Traffic log fields

| Field | Use |
| --- | --- |
| `srcip`, `dstip`, `srcport`, `dstport` | The flow |
| `srcintf`, `dstintf` | Incoming and outgoing interfaces |
| `policyid` | Which policy matched (`0` is the implicit deny) |
| `action` | Allowed: `accept`, `close`, `timeout`, `client-rst`, `server-rst`, and `start` when the log is made as the session opens. Not allowed: `deny`. `ip-conn` is a connection that failed |
| `service`, `app`, `appcat` | Port-based service and application control results |
| `sentbyte`, `rcvdbyte` | Volume |
| `utmaction` | What a security profile did (`block`, `allow`, `passthrough`) |
| `user`, `group` | Firewall or VPN user, if authenticated |
| `vd`, `devname` | Which VDOM and which FortiGate |

### Log types worth filtering on

| type / subtype | Means |
| --- | --- |
| `traffic` / `forward` | Traffic through the firewall |
| `traffic` / `local` | Traffic to the FortiGate itself (admin, VPN) |
| `event` / `system` | Admin logins, config changes, reboots |
| `event` / `vpn` | IPsec and SSL VPN tunnels and logins |
| `utm` / `ips` | IPS signature hits |
| `utm` / `virus` | Antivirus detections |
| `utm` / `webfilter` | Web filter decisions |
| `utm` / `app-ctrl` | Application control |

## Responder CLI

```text
get system status

diagnose sys session filter clear
diagnose sys session filter src 10.10.4.22
diagnose sys session list

get vpn ssl monitor

diagnose debug reset
diagnose debug flow filter clear
diagnose debug flow filter addr 10.10.4.22
diagnose debug flow show function-name enable
diagnose debug flow trace start 20
diagnose debug enable
```

| Command | Answers |
| --- | --- |
| `get system status` | Firmware version: check it against advisories first |
| `diagnose sys session filter …` then `list` | What is this host connected to right now? |
| `get vpn ssl monitor` | Who is connected to SSL VPN, from where? (Not from 7.6.3 on for tunnels) |
| `diagnose debug flow …` | Which route, NAT and policy one connection hits |
| `diagnose debug reset` | Stops every debug. `diagnose debug disable` only hides the output: the debug carries on behind it |

**Watch for:** never run `diagnose sys session clear` with no filter set. It ends every session on the firewall, not only the one you were looking at.

## Edge attacks to watch for

FortiGate VPNs have been a favourite initial access route for years.

| Signal | Why |
| --- | --- |
| SSL VPN flaws (CVE-2018-13379, CVE-2022-42475, CVE-2024-21762) | Stolen passwords, and code run on the firewall with no login |
| CVE-2024-55591 and CVE-2025-24472 | Super-admin rights with no login, used by ransomware groups. The admin login in the log has `ui="jsconsole"` with odd addresses such as 1.1.1.1 or 127.0.0.1 |
| CVE-2025-59718 and CVE-2026-24858 | Admin login through FortiCloud single sign-on, by people who shouldn't have it. Turn that login off if you don't use it |
| Many SSL VPN login failures (`action="ssl-login-fail"`) from many IPs | Password spraying. `remip` is where it came from |
| Admin login from an unusual IP, or a new local admin with a random name | Management-plane takeover. Look for `cfgpath="system.admin"` with `action="Add"` |
| Config change adding an allow policy from WAN | Backdoor |
| Files still readable after patching | In 2025 Fortinet found attackers had left a symbolic link behind on firewalls with SSL VPN turned on, so they could still read files after the patch. CVE-2025-68686 is a way round the fix for it |
| Firmware older than the latest advisory | Assume compromise was possible and hunt |

## Containment

| Goal | How |
| --- | --- |
| Block indicators | Add them to an external threat feed (IP or domain list) used by a deny policy |
| Isolate a host | Quarantine it in the Security Fabric, or a deny policy on its address |
| Kick a VPN user | End the session and disable the account |
| Keep evidence | Back up the config and pull logs from FortiAnalyzer before changes |

## Hunting in SecOps

### Denies from one host

```udm
metadata.vendor_name = "Fortinet" nocase
principal.ip = "10.10.4.22"
security_result.action = "BLOCK"
```

### SSL VPN login failures by source

```udm
metadata.vendor_name = "Fortinet" nocase
metadata.event_type = "USER_LOGIN"
security_result.action = "BLOCK"
$source = principal.ip
match:
  $source
outcome:
  $failures = count(metadata.id)
  $users = count_distinct(target.user.userid)
order:
  $failures desc
```

**Tune:** FortiGate syslog parsing differs between feeds. Check one event in the UDM viewer first, and confirm how failed VPN logins map.
