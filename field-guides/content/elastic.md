# Elastic Security

Visual reference for Elastic Security on cases: how Elastic Agent, Fleet, Elasticsearch and Kibana fit, data stream names and where each source lands, the Elastic Common Schema, the four query languages (and which KQL is which), ES|QL and EQL cheat sheets, alert triage, and Elastic Defend response actions. Hosts, users and IDs below are placeholders.

## The mental model

**Elastic Agent** runs on hosts and collectors, with one or more **integrations** (Windows, System, Elastic Defend, O365, Okta) set in an agent policy that **Fleet** manages. Each integration writes to its own **data streams** in **Elasticsearch**. **Kibana** sits on top: Discover for searching, the Security app for detection rules, alerts, timelines and cases.

```layers
Sources :: Hosts with the agent[compute]{laptop}, Cloud and SaaS APIs[external]{cloud}, Firewalls[network]{firewall}
Ingest :: Integrations[app]{function}, Fleet[mgmt]{app}
Elasticsearch :: Data streams (ECS)[data]{db}, Alerts index[security]{alert}
Kibana :: Discover and ES|QL[app]{radar}, Security app[security]{shield}
Hosts with the agent -> Integrations
Cloud and SaaS APIs -> Integrations
Firewalls -> Integrations
Fleet -> Integrations: policy
Integrations -> Data streams (ECS)
Data streams (ECS) -> Discover and ES|QL
Data streams (ECS) -> Alerts index: detection rules
Alerts index -> Security app
```

```terms
Elastic Agent :: One agent per host that runs integrations. Managed by Fleet, or standalone with a local policy file.
Integration :: A packaged collector, ingest pipeline, mappings and dashboards for one source (System, Windows, Okta, Palo Alto).
Elastic Defend :: The EDR integration: process, file, network and registry events, malware and behaviour protection, response actions.
Data stream :: Where events land, named type-dataset-namespace (`logs-system.security-default`). Backed by rolling hidden indices.
ECS :: Elastic Common Schema. One set of field names for every source: `host.name`, `user.name`, `source.ip`, `process.command_line`.
Data view :: A Kibana pattern over indices or data streams (`logs-*`) that Discover and rules search.
Detection rule :: Runs on a schedule and writes alerts. Types: custom query, EQL, ES|QL, threshold, new terms, indicator match, machine learning.
Prebuilt rules :: Elastic's own rule set, installed and updated from the Security app. Tune with exceptions rather than editing them.
Timeline :: A workspace for an investigation: events and alerts pinned together, with notes, saved with the case.
Case :: The ticket inside Kibana, with alerts attached. Can push to Jira, ServiceNow and others.
```

## Reading a data stream name

```anatomy
logs :: type: logs, metrics, traces
-windows.sysmon_operational :: dataset: integration and stream
-default :: namespace: your split (per customer, site or environment)
```

**Read:** in an MSSP stack the namespace is often the customer. Search `logs-*-customer1` to stay inside one tenant.

## Where the data lands

| Source | Data stream pattern |
| --- | --- |
| Elastic Defend process events | `logs-endpoint.events.process-*` |
| Elastic Defend network, file, registry | `logs-endpoint.events.network-*`, `.file-*`, `.registry-*` |
| Elastic Defend alerts | `logs-endpoint.alerts-*` |
| Windows Security log | `logs-system.security-*` |
| Windows System log | `logs-system.system-*` |
| Sysmon | `logs-windows.sysmon_operational-*` |
| PowerShell script blocks | `logs-windows.powershell_operational-*` |
| Linux auth | `logs-system.auth-*` |
| Microsoft 365 audit | `logs-o365.audit-*` |
| Entra ID sign-ins | `logs-azure.signinlogs-*` |
| Okta | `logs-okta.system-*` |
| AWS CloudTrail | `logs-aws.cloudtrail-*` |
| Security alerts | `.alerts-security.alerts-*` |

## ECS fields you'll use most

| Field | Holds |
| --- | --- |
| `event.category`, `event.type` | What kind of event: `process` / `start`, `authentication` / `start`, `network` / `connection` |
| `event.action`, `event.code` | The source's own name or ID for it (`logged-in`, `4625`) |
| `event.outcome` | `success`, `failure`, `unknown` |
| `host.name`, `host.id` | The machine |
| `user.name`, `user.domain` | Who |
| `process.name`, `process.command_line`, `process.executable` | What ran |
| `process.parent.name`, `process.parent.command_line` | What started it |
| `process.entity_id` | A unique ID for one process; the key for the process tree |
| `source.ip`, `destination.ip`, `destination.port` | Network ends |
| `file.path`, `file.hash.sha256` | Files |
| `related.ip`, `related.user`, `related.hosts` | Every IP, user or host in the event, whichever field: the quickest pivot |

### Reading one event

Click the parts:

```record
title: Word starts PowerShell. One Elastic Defend event, shortened.
@timestamp:                    [[2026-12-08T09:14:22.418Z]]
data_stream.dataset:           [[endpoint.events.process]]
event.category / event.type:   [[process / start]]
host.name:                     wks-0142
user.name:                     j.smith
process.name:                  [[powershell.exe]]
process.command_line:          powershell -w hidden -enc SQBFAFgA...
process.parent.name:           [[winword.exe]]
process.entity_id:             [[ZGVtbzEtNzgxNi0x...]]
related.user:                  [[j.smith]]
---
When it happened :: The time on the host. `event.ingested` is when it reached Elastic: a big gap between the two means the host was offline or the feed is slow.
Where it came from :: The middle of the data stream's name. Search `logs-endpoint.events.process-*` and you get only this kind of event.
What kind of event :: The words are the same for every source, so this pair finds process starts from Defend, Sysmon and Linux alike.
What ran :: The name alone. `process.executable` has the full path, which is what gives away a renamed or misplaced copy.
What started it :: Word has no everyday reason to start PowerShell. `process.parent.command_line` names the document.
The key to the tree :: One ID for this one process, never used again. Analyzer and the kill command both work with it. A process ID can be reused.
Every user in the event :: Filled with each user the event mentions, in whichever role. Search here first when you don't know which field to use.
```

## Four query languages

| Language | Where | Looks like |
| --- | --- | --- |
| KQL (Kibana Query Language) | Search bars in Discover, dashboards, query rules | `process.name : "cmd.exe" and not user.name : "svc_*"` |
| Lucene | The older search bar syntax, still in some rules | `process.name:cmd.exe AND NOT user.name:svc_*` |
| EQL | Event correlation: sequences of events on the same host or process | `sequence by host.id [process where ...] [network where ...]` |
| ES\|QL | Piped queries with aggregation, in Discover and as a rule type | `FROM logs-* \| WHERE ... \| STATS ...` |

**Watch for:** Kibana's KQL is a filter syntax and has nothing to do with Microsoft's KQL (Kusto). A Sentinel query pasted into Kibana won't run. The [Query translator](/field-guides/query-translator/) has the same hunts in ES|QL and Kusto side by side.

## ES|QL cheat sheet

```flow
FROM data stream[data]{db} --> WHERE[app]{function} --> EVAL[app]{function} --> STATS ... BY[mgmt]{radar} --> SORT / LIMIT[mgmt]{log}
```

| Command | Does |
| --- | --- |
| `FROM logs-endpoint.events.process-*` | Choose data streams or indices (comma-separated, wildcards) |
| `WHERE event.code == "4625"` | Filter; `==`, `!=`, `IN (…)`, `LIKE "*x*"`, `RLIKE "re"`, `IS NULL` |
| `EVAL day = DATE_TRUNC(1 day, @timestamp)` | Add or change a column |
| `STATS c = COUNT(*), u = COUNT_DISTINCT(user.name) BY source.ip` | Aggregate |
| `KEEP @timestamp, host.name, process.command_line` | Choose columns (`DROP` removes them) |
| `SORT c DESC` / `LIMIT 100` | Order and cap. You get 1,000 rows unless you set `LIMIT`, and never more than 10,000 |
| `DISSECT message "%{a} %{b}"` / `GROK` | Pull fields out of a string at query time |
| `ENRICH policy ON field` / `LOOKUP JOIN index ON field` | Add columns from an enrich policy or a lookup index (asset lists, threat intel) |
| `MV_EXPAND related.ip` | One row per value of a multi-valued field |

**Tune:** `==`, `IN`, `LIKE` and `RLIKE` all care about case. Wrap the field in `TO_LOWER()` when the case varies, and compare with lower-case values. The row cap applies to what you see, not to what `STATS` counts, so aggregate rather than scrolling.

## EQL sequences

EQL finds events in order, joined on a field, within a time window. It's how Elastic's prebuilt rules catch "this, then that".

```eql
sequence by host.id with maxspan=1m
  [process where event.type == "start" and process.name : ("winword.exe", "excel.exe")]
  [process where event.type == "start" and process.name : ("powershell.exe", "cmd.exe")]
  [network where process.name : "powershell.exe" and destination.port in (80, 443)]
```

| Part | Means |
| --- | --- |
| `sequence by host.id` | Every event in the sequence shares this value |
| `with maxspan=1m` | The whole sequence fits in a minute |
| `[process where …]` | One step: an event category and a condition |
| `:` | Case-insensitive match, wildcards allowed |
| `until [...]` | Stop the sequence if this event happens first |

## Alert triage

```sequence
Analyst[user]{user} -> Alerts[security]{alert}: Opens the flyout, then the Analyzer
Analyst -> Timeline[app]{log}: Adds events
Analyst -> Response[security]{shield}: Isolates the host
Analyst -> Case[mgmt]{app}: Adds alerts
note: The case is last, so the next person sees what you saw
```

| Panel | Use |
| --- | --- |
| Alert flyout | Rule, reason, host and user risk, prevalence of the file or process, related alerts by session, ancestry and source event |
| Analyzer | The process tree from the alert's `process.entity_id`, with network and file events on each node |
| Session View | Linux sessions, command by command, laid out like a terminal. Needs **Collect session data** turned on in the Defend policy |
| Timeline | Free search plus pinned events and notes; save it to the case |
| Entity analytics | Host and user risk scores from recent alerts |

**Read:** acknowledge alerts you're working and close with a reason (duplicate, false positive, true positive, benign positive). A rule whose alerts you always close is a rule to tune with an exception, not to ignore.

## Response actions (Elastic Defend)

| Command | Does |
| --- | --- |
| `isolate` / `release` | Cut the host off the network, except from Elastic and any exceptions you set |
| `processes` | List running processes |
| `kill-process --pid 4120` / `suspend-process` | Stop or pause a process. `--entityId` is safer than `--pid`, which can be reused |
| `get-file --path "C:\Users\Public\a.exe"` | Pull a file back as a zip (password `elastic`). 100 MB at most, except on Serverless |
| `memory-dump` | Copy a process's memory, or all of it. Windows and Linux |
| `execute --command "ipconfig /all"` | Run a shell command and collect the output. It gives up after four hours unless you set `--timeout` |
| `upload --file` | Send a file (a script or tool) to the host |
| `scan --path` | Run a malware scan on a file or folder |

**Watch for:** what you can run depends on the subscription (or the Serverless tier) and on your own role, and the host needs Elastic Defend. CrowdStrike, SentinelOne and Microsoft Defender hosts can take some of these commands too, if they're connected. Check before you promise a containment step. A command sent to a host that's offline waits for two weeks, then expires.

## Queries

### Failed logons by source (ES|QL)

```esql
FROM logs-system.security-*
| WHERE @timestamp > NOW() - 1 day AND event.code == "4625"
| STATS failures = COUNT(*), users = COUNT_DISTINCT(user.name) BY source.ip
| WHERE failures > 20
| SORT failures DESC
```

### First time a process was seen in the estate (ES|QL)

```esql
FROM logs-endpoint.events.process-*
| WHERE @timestamp > NOW() - 30 days AND event.type == "start"
| STATS first_seen = MIN(@timestamp), hosts = COUNT_DISTINCT(host.id) BY process.executable
| WHERE first_seen > NOW() - 1 day
| SORT hosts DESC
```

### Alerts by rule this week (ES|QL)

```esql
FROM .alerts-security.alerts-*
| WHERE @timestamp > NOW() - 7 days
| STATS alerts = COUNT(*), hosts = COUNT_DISTINCT(host.name)
  BY kibana.alert.rule.name, kibana.alert.severity
| SORT alerts DESC
```

### LSASS read by a known tool (EQL)

```eql
process where event.type == "start" and process.name : ("procdump*.exe", "rundll32.exe")
  and process.command_line : ("*lsass*", "*comsvcs*MiniDump*")
```

**Read:** this only sees the two best-known tools. Something that opens LSASS from its own code leaves no telling command line, so keep Elastic's prebuilt credential access rules on as well.

**Tune:** integrations differ in which ECS fields they fill. Open one event in Discover and check before you rely on a field.
