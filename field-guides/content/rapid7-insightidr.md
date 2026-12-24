# Rapid7 InsightIDR

Rapid7's own pages now call InsightIDR **SIEM (InsightIDR)**, and InsightConnect **Automation (InsightConnect)**. This is a visual reference for it on cases: how the Insight Agent, Collector and cloud fit, how user and asset attribution works, the log sets, LEQL for Log Search, detection rule types (ABA, UBA, custom), investigations, deception, and containment with the agent and InsightConnect. Hosts, users and IPs below are placeholders.

## The mental model

Logs come in two ways: the **Insight Agent** on endpoints, and **event sources** (domain controllers, DHCP, firewalls, VPN, cloud apps) read by an on-premises **Collector** or pulled from cloud APIs. InsightIDR's cloud parses each event into a **log set**, then **attributes** it: which asset had that IP at that time (from DHCP and agent data), and which user was on that asset (from authentication). Detections and searches run on the attributed data.

```layers
Sources :: Endpoints[compute]{laptop}, DCs and DHCP[compute]{server}, Firewalls and VPN[network]{firewall}, Cloud services[external]{cloud}
Collection :: Insight Agent[app]{sensor}, Collector[app]{router}, Cloud APIs[app]{cloud}
InsightIDR :: Attribution[mgmt]{user}, Log sets[data]{log}, Detection rules[security]{radar}
Response :: Investigations[security]{alert}, InsightConnect[mgmt]{function}
Endpoints -> Insight Agent
DCs and DHCP -> Collector
Firewalls and VPN -> Collector
Cloud services -> Cloud APIs
Insight Agent -> Attribution
Collector -> Attribution
Cloud APIs -> Attribution
Attribution -> Log sets
Log sets -> Detection rules
Detection rules -> Investigations
Investigations -> InsightConnect: automation
```

```terms
Insight Agent :: The endpoint agent shared with InsightVM. Sends process starts, logons and endpoint events, and runs containment jobs.
Collector :: An on-premises server that receives syslog and polls event sources, then forwards to the cloud.
Event source :: One configured feed: a DC's security log, a DHCP server, a firewall, a cloud app.
Log set :: The parsed category events land in (Asset Authentication, Firewall Activity). Searches start from one or more log sets.
Attribution :: Linking an IP to an asset (DHCP, agent) and an asset to a user (logons). Wrong or missing DHCP data makes alerts land on the wrong person.
ABA :: Attacker Behaviour Analytics: Rapid7's detections for attacker techniques, mostly on endpoint and network data.
UBA :: User Behaviour Analytics: detections on user activity (new country, impossible travel, spoofed domain, privilege changes).
Detection rule actions :: What a rule does when it matches: Creates Investigations (with a priority), Creates Alert, Tracks Notable Events, Assess Activity (a seven-day trial that then switches itself off) or Off.
Investigation :: The case: alerts, evidence, assignee, status (Open, Investigating, Waiting, Closed) and a disposition.
Deception :: Honeypots, honey users, honey credentials and honey files. Any touch is a high-confidence alert.
```

## Log sets

| Log set | Holds |
| --- | --- |
| Asset Authentication | Logons to machines: user, source and destination asset, logon type, result |
| Ingress Authentication | Logons from outside: VPN, Microsoft 365, Okta, Entra ID |
| Active Directory Admin Activity | Account and group changes on domain controllers |
| Endpoint Activity | From the Insight Agent, as three logs: Process Start Events (name, path, command line, parent, hash), Local Service Creation and Netbios Poisoning |
| DNS Query | DNS lookups from DNS servers or the agent |
| Firewall Activity | Allowed and denied connections |
| Web Proxy Activity | URLs from proxies and secure web gateways |
| Cloud Service Activity / Admin Activity | SaaS and cloud provider logs |
| File Access Activity | File reads and changes on Windows file shares with the Insight Agent and auditing turned on |
| Raw Log | Sources sent in as raw data on purpose (custom logs, generic syslog), and logs whose format InsightIDR didn't recognise |
| Unparsed Data | Logs from a named source that weren't worth parsing. Only there if **Send Unparsed Data** is ticked on that source |

**Read:** if a log set is empty, the event source behind it is down or misparsed. Check Data Collection, then Raw Log and Unparsed Data, before you trust a search that finds nothing.

### Reading a process start

Click the parts:

```record
title: Excel starts PowerShell. One Process Start Event, shortened.
hostname:                    [[wks-0142.corp.example.com]]
process.name:                [[powershell.exe]]
process.exe_path:            C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
process.cmd_line:            [[powershell -w hidden -enc SQBFAFgA...]]
process.username:            [[j.smith]]
process.pid:                 [[7816]]
process.r7_id:               [[8c1f2e...]]
parent_process.name:         [[excel.exe]]
parent_process.cmd_line:     [["EXCEL.EXE" "C:\Users\j.smith\Downloads\invoice.xlsm"]]
---
Which machine :: The endpoint's own name for itself. Other log sets use `asset` or `destination_asset` for the same thing.
What ran :: Everything about the new process starts with `process.`, so this is `process.name` and not `name`.
What it was told to do :: `-w hidden` hides the window, `-enc` hands over base64. Decode it as UTF-16LE.
Whose account :: The user who started it. Attribution links this to a person, along with their other accounts.
Process ID :: Windows uses these again, so it is only good for a short stretch of time on one machine.
Rapid7's own ID :: Made by the agent and never reused. Search for it to follow this one process.
The parent :: Everything about the parent starts with `parent_process.`. Excel has no everyday reason to start PowerShell.
The document :: The parent's command line names the file somebody opened. That's your next thing to collect.
```

## LEQL for Log Search

```flow
Log sets, time[data]{log} --> where()[app]{function} --> groupby()[app]{function} --> calculate()[mgmt]{radar} --> sort / limit[mgmt]{log}
```

| Want | LEQL |
| --- | --- |
| Equals | `where(destination_account = "jsmith")` |
| Case-insensitive | `where(destination_account = NOCASE("JSmith"))` |
| One of several | `where(process.name IIN ["cmd.exe", "powershell.exe"])` |
| Contains | `where(process.cmd_line ICONTAINS "-enc")` |
| Starts with | `where(destination_asset STARTS-WITH "srv-")` |
| Starts with, or contains, one of several | `where(process.name ISTARTS-WITH-ANY ["7z", "rar"])`, `ICONTAINS-ANY [...]` |
| Regex | `where(process.cmd_line = /.*\s-e(c\|n\w*)?\s.*/i)` (put `.*` at both ends for a field; `where(/x/i)` searches the whole event) |
| Not | `where(result != "SUCCESS")` or `where(NOT ...)` |
| Count by group | `groupby(source_ip) calculate(count)` |
| Distinct count | `groupby(source_ip) calculate(unique:destination_account)` |
| Over time | `calculate(count) timeslice(1h)` |
| Top values | `groupby(destination_asset) limit(20)`. You get 40 groups unless you say otherwise |
| Sort | `sort(desc)` (on the calculated value) |
| Keep only big groups | `groupby(asset) calculate(unique:ip) having(unique:ip>=5)` |

**Watch for:** above 10,000 groups the numbers become estimates. Narrow the search when the exact count matters.

**Tune:** field names come from the parsed event, so they differ between log sets. Open one event in Log Search and click a field to add it to the query rather than typing it.

## Detections

| Type | Examples | Tune with |
| --- | --- | --- |
| ABA (attacker behaviour) | Suspicious PowerShell, credential dumping, persistence | Exceptions on the rule: user, asset, process, command line |
| UBA (user behaviour) | Ingress from a new country, impossible travel, privilege escalation | Rule priority and action; trusted networks and countries. Rapid7's docs also call these legacy detection rules |
| Custom detection rules | Your own LEQL `where()` on one event type, checked as events arrive, with an optional threshold (so many matches in so many minutes) | The query, its threshold and its exceptions |
| Basic detection rules | A pattern in a log, a log that went quiet, or a sudden change in volume | The pattern or the time window |
| Deception | Honeypot scanned, honey credential used | Rarely needed: nobody has a reason to touch them |

**Watch for:** a custom detection rule can't use `groupby()` or `calculate()`. A search that counts distinct users has to be run by hand, or saved to a dashboard.

```sequence
Detection rule[security]{radar} -> Investigation[security]{alert}: Creates, with priority
Analyst[user]{user} -> Investigation: Assigns, sets Investigating
Analyst -> Log Search[data]{log}: Pivots on user, asset, IP
Analyst -> Agent[compute]{laptop}: Quarantine or kill process
Analyst -> Investigation: Closes with a disposition
note: Comments and evidence stay on the investigation for the customer report
```

## Containment

| Goal | How |
| --- | --- |
| Isolate a host | Quarantine the asset (Insight Agent). Only Rapid7 and a few trusted services such as DNS and DHCP still get through. Unquarantine from the same place |
| Stop a process | Kill process from the investigation or the asset page (Insight Agent) |
| Collect evidence | Velociraptor (runs under the agent, and comes with the Ultimate packages), or an InsightConnect collection workflow |
| Disable a user | InsightConnect workflow to Active Directory, Entra ID or Okta: disable, reset password, revoke sessions |
| Block an indicator | InsightConnect workflow to the firewall, proxy or EDR; add it to a threat feed in InsightIDR |

**Watch for:** quarantine needs a healthy agent. A host whose agent stopped checking in won't receive the job, so check the asset's last seen time first. A host can also look offline for a while just after you quarantine it. That's expected.

## Queries

### Password spray: many users from one source (Ingress Authentication)

```leql
where(result != "SUCCESS")
groupby(source_ip)
calculate(unique:user)
sort(desc)
limit(20)
```

### Encoded PowerShell (Process Start Events)

```leql
where(process.name IIN ["powershell.exe", "pwsh.exe"]
  AND process.cmd_line = /.*\s-e(c|n\w*)?\s+[A-Za-z0-9+\/=]{40,}.*/i)
```

### Logons to many hosts from one account (Asset Authentication)

```leql
where(result = "SUCCESS" AND logon_type IIN ["NETWORK", "REMOTE_INTERACTIVE"])
groupby(destination_account)
calculate(unique:destination_asset)
sort(desc)
```

### Office starting a shell (Process Start Events)

```leql
where(parent_process.name IIN ["winword.exe", "excel.exe", "powerpnt.exe", "outlook.exe"]
  AND process.name IIN ["cmd.exe", "powershell.exe", "pwsh.exe", "wscript.exe", "mshta.exe"])
```

### Rare processes (Process Start Events)

```leql
groupby(process.exe_path)
calculate(unique:hostname)
sort(asc)
limit(50)
```

**Tune:** check the exact field names (`user` or `destination_account`, `hostname` or `asset`) on one event in your log set first: they differ between event sources.
