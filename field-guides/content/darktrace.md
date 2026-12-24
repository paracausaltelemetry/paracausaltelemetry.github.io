# Darktrace

Visual reference for Darktrace on cases: how it learns "normal", what a model breach and an AI Analyst incident are, how to read scores and model names, how to search the raw metadata, and what autonomous response did. Devices and IPs below are placeholders.

**Read:** Darktrace changes its names often, and its manual is behind a sign-in. A **model breach** is called a **model alert** in newer versions, and **RESPOND** (before that, **Antigena**) is now **Autonomous Response**. This page uses the older words where the product still shows them in model names and logs.

## The mental model

Darktrace watches traffic and SaaS activity, learns each device's pattern of life, and raises a model breach when behaviour departs from it. AI Analyst then stitches breaches into incidents, and Autonomous Response can act on its own.

```flow
Traffic[network]{sensor} --> Pattern of life[data]{radar} --> Model breach[security]{alert}
Model breach[security]{alert} --> AI Analyst[app]{radar} --> You[user]{user}
Model breach[security]{alert} --> Response[security]{shield} --> Device cut off[compute]{laptop}
```

```terms
Probe / vSensor :: Collects traffic: a physical probe on a SPAN or TAP, or a virtual sensor in a cloud or on a host.
Master :: The appliance or cloud instance that analyses everything and runs the Threat Visualizer UI.
Pattern of life :: The learned baseline per device, per user, per subnet, and for the whole network.
Device :: Anything with an IP or identity Darktrace tracks. Has a type, tags, and a credential history.
Model :: Detection logic: conditions plus thresholds, kept in folders. Can be edited or cloned.
Model breach :: One firing of a model for a device, with a breach score.
AI Analyst incident :: Related breaches investigated and summarised into incident events.
Autonomous Response (RESPOND, Antigena) :: Acts on its own: blocks connections, enforces the pattern of life, or quarantines a device.
Rarity :: How unusual a destination is for the whole network: "rare" means few devices have ever visited it.
Tags :: Labels on devices (`Admin`, `Server`, `Antigena All`) that models and response key off.
```

### Deployment

```layers
Collection :: Probe[network]{sensor}, vSensor[network]{sensor}, cSensor[compute]{laptop}, SaaS and cloud[external]{cloud}
Analysis :: Darktrace master[data]{radar}
Output :: Threat Visualizer[app]{app}, Response[security]{shield}, SIEM / SOAR[mgmt]{log}
Probe -> Darktrace master
vSensor -> Darktrace master
cSensor -> Darktrace master
SaaS and cloud -> Darktrace master
Darktrace master -> Threat Visualizer
Darktrace master -> Response
Darktrace master -> SIEM / SOAR
```

## Products

Darktrace now sells three products: **/ HYBRID NETWORK** (network, cloud and industrial), **/ EMAIL** and **/ SECURE AI**. Consoles, contracts and older pages still use the longer list.

| Name you may see | Watches |
| --- | --- |
| / NETWORK | On-premises and cloud network traffic |
| / EMAIL | Inbound and outbound email (Microsoft 365, Google Workspace) |
| / IDENTITY | SaaS and identity, such as Microsoft 365 and Okta |
| / CLOUD | Cloud accounts and what runs in them |
| / ENDPOINT | Devices away from the office, through the cSensor agent |
| / OT | Industrial networks |

## Reading a breach

### Model name anatomy

```anatomy
Anomalous Connection :: folder
 / 
Data Sent to Rare Domain :: behaviour
```

The folder says where the model is kept. Some names have a third part in the middle, such as `Antigena / Network / …`. In exported alerts the parts are joined with `::` instead, as in `Compromise::Agent Beacon to New Endpoint`, so search for the last part alone.

| Folder | Usually means |
| --- | --- |
| `Compromise` | Strong signs of infection: beaconing, C2, known-bad |
| `Anomalous Connection` | Unusual destinations, ports or volumes |
| `Anomalous File` | Unusual downloads or uploads (EXEs, scripts, archives) |
| `Anomalous Server Activity` | A server behaving out of character |
| `Device` | A device's own behaviour changed: new activity, scanning |
| `Unusual Activity` | Lower-confidence deviations |
| `User` | Credential and account behaviour |
| `Compliance` | Policy issues: cleartext passwords, remote access tools, Tor |
| `Antigena` | Autonomous Response fired |

### Scores

```terms
Breach score :: How strongly this one breach deviates, as a percentage. High doesn't always mean malicious.
Model priority :: How important the model's author thinks it is (0–5).
Incident score :: AI Analyst's confidence in an incident. Triage by this first.
Device score :: How much a device is currently breaching. A rising score means investigate the device, not one breach.
```

## Triage workflow

```flow
Incident[app]{radar} --> Breaches[security]{alert} --> Event log[mgmt]{log} --> Search[data]{db} --> PCAP[network]{sensor}
```

| Step | Ask |
| --- | --- |
| Incident | What does AI Analyst say happened? Which devices, which period? |
| Breaches | Which models fired, in what order? `Compromise` first |
| Device event log | What else did the device do around then? New destinations? |
| Advanced Search | Raw connections, DNS, HTTP, SMB and Kerberos for the device |
| Rarity / first seen | Has anything else on the network ever talked to this destination? |
| Response history | Did it block anything already? Is the device still restricted? |

## Advanced Search

Lucene-style queries over the parsed protocol metadata. `@type` picks the protocol log, and `@fields.*` the values.

```text
@type:conn AND @fields.source_ip:10.10.4.22 AND @fields.dest_port:445
```

```text
@type:dns AND @fields.query:*.example-cdn.top
```

```text
@type:http AND @fields.host:files.example.com AND @fields.method:POST
```

```text
@type:ssl AND @fields.server_name:*duckdns.org
```

```text
@type:smb AND @fields.source_ip:10.10.4.22 AND @fields.action:write
```

| `@type` | Has |
| --- | --- |
| `conn` | Every connection: IPs, ports, protocol, bytes, duration |
| `dns` | Queries and answers |
| `http` | Host, URI, method, user agent, status |
| `ssl` | SNI (`server_name`), certificate, JA3 |
| `smb`, `dcerpc` | File shares and remote procedure calls |
| `kerberos`, `ntlm` | Authentication, with usernames |

**Tune:** field names vary by version, and Darktrace doesn't publish them, so treat these searches as patterns. Open a result and click a field to filter on it rather than typing names from memory.

## Autonomous response

```sequence
Device[compute] -> Darktrace[data]: Unusual SMB writes to 40 servers
Darktrace -> Darktrace: Model breach for ransomware-like SMB
Darktrace -> Firewall / host[network]: Block matching connections
Darktrace --> Analyst[user]: Notification, and an entry in the action log
note: Actions expire after a set time unless confirmed or extended
```

| Action | Effect |
| --- | --- |
| Block matching connections | Stops this specific behaviour (destination and port) |
| Enforce pattern of life | Allows only what the device normally does |
| Quarantine device | Cuts all traffic to and from the device |
| Block connections to destination | Stops every device reaching a domain or IP |
| Human confirmation mode | Actions wait for an analyst to approve |

**Read:** check whether the response was in autonomous or human-confirmation mode for the device. Many "it should have blocked this" cases are that setting.

## Watch for

| Signal | Why |
| --- | --- |
| `Compromise / Beaconing Activity To External Rare` | Regular C2 check-ins |
| `Anomalous Connection / Data Sent to Rare Domain` | Possible exfiltration |
| `Anomalous File / EXE from Rare External Location` | A program downloaded from somewhere nobody visits |
| `Device / Network Scan`, `Device / Suspicious SMB Scanning Activity` | Lateral movement starting |
| `Device / Initial Attack Chain Activity` (older: `Initial Breach Chain`) | Several kinds of suspicious behaviour from one device in a short time. Look at these first |
| `Compliance / Remote Management Tool On Server` | AnyDesk-style tooling attackers love |
| A device going quiet after breaches | Isolated by someone, or the attacker moved on |
| Response actions on servers | Check business impact; they may need extending or lifting |

## Hunting in SecOps

### Darktrace model breaches by device

```udm
metadata.vendor_name = "Darktrace" nocase
$host = principal.hostname
match:
  $host
outcome:
  $breaches = count(metadata.id)
  $models = array_distinct(security_result.rule_name)
order:
  $breaches desc
```

**Tune:** check where your Darktrace feed puts the model name (`rule_name` or `summary`) in the UDM viewer first.
