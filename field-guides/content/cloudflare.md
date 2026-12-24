# Cloudflare

Visual reference for Cloudflare on cases: how requests reach an origin through Cloudflare, the security layers (DDoS, WAF, bots, rate limiting), Zero Trust (Access, Gateway, Tunnel), the Logpush datasets and fields, reading a Ray ID, investigations for web attacks and account takeover of the Cloudflare account itself, and how attackers abuse Cloudflare services. Domains, IPs and IDs below are placeholders.

## The mental model

With the proxy on (the orange cloud), DNS for a hostname points at Cloudflare. Every request hits the nearest Cloudflare data centre, passes the security layers in order, and only then goes to your origin, from Cloudflare's IPs. Zero Trust uses the same network the other way round: users' traffic goes out through Gateway, and private apps are reached through Tunnel.

```layers
Clients :: Visitor[user]{laptop}, Attacker or bot[external]{alert}
Cloudflare :: DDoS protection[security]{shield}, Your rules[security]{firewall}, Managed rules[security]{radar}
Yours :: Logs[mgmt]{log}, Origin or tunnel[compute]{server}
Visitor -> DDoS protection
Attacker or bot -> DDoS protection
DDoS protection -> Your rules
Your rules -> Managed rules
Managed rules -> Origin or tunnel: allowed requests
Your rules -> Logs: every request
```

### Which check runs first

A request that is blocked early never reaches the later checks, so this order explains many "why didn't the WAF see it?" questions.

```flow
DDoS[security]{shield} --> Custom rules[security]{firewall} --> Rate limits[security]{radar} --> Managed rules[security]{shield} --> Bots, Access[security]{lock}
```

```terms
Proxied (orange cloud) :: DNS answers with Cloudflare's IPs and traffic goes through the edge. Grey cloud is DNS only: no protection, and the origin IP is public.
Zone :: A domain in a Cloudflare account. Most settings and logs are per zone.
WAF managed rules :: Cloudflare's and OWASP rule sets for common attacks.
WAF attack score :: 1 to 99, and lower is worse: 1 to 20 is an attack, 21 to 50 a likely attack. The numbers need Enterprise. Business gets only the four classes, from `attack` to `clean`.
Custom rules :: Your own expressions on request fields, with an action: block, managed challenge, JS challenge, log, skip.
Rate limiting rules :: Count requests per characteristic (IP, header, cookie) over a period and act above a threshold.
Bot score :: 1 to 99, and below 30 is usually automated. Bot Management (Enterprise) exposes it to rules and logs.
Ray ID :: The ID of a request through Cloudflare. Shown on block pages; the pivot for any "I was blocked" report. Now and then two requests share one, so check the time and host too.
Access :: Zero Trust access to apps: identity and device checks before the request reaches the app.
Gateway :: Secure web gateway and DNS filtering for users with the Cloudflare One Client (it used to be called WARP) or with their DNS pointed at it.
Tunnel (cloudflared) :: An outbound-only connector, so an origin needs no inbound ports open.
Logpush :: Ships log datasets to storage or a SIEM. Enterprise for most datasets.
```

## Reading a Ray ID

```anatomy
8d1e2f3a4b5c6d7e :: request ID
-LHR :: data centre that served it (airport code)
```

**Read:** search `RayID` in Logpush `http_requests` or `firewall_events` (or Security Events in the dashboard) to see exactly which rule acted and why. Leave off the airport code: that part is only in the `cf-ray` header, and the logs keep the data centre in `EdgeColoCode`. Security Events can be a sample, so a missing Ray ID there proves nothing.

## Logpush datasets

| Dataset | Holds |
| --- | --- |
| `http_requests` | Every request: client, host, path, status, cache, WAF and bot scores, security action |
| `firewall_events` | Every security action: rule, source (managed WAF, custom, rate limit, bot), action |
| `dns_logs` | Queries to Cloudflare authoritative DNS |
| `audit_logs_v2`, `audit_logs` | Account changes: who changed DNS, rules, users and API tokens, from where. Version 2 is the newer one, with different field names |
| `access_requests` | Zero Trust Access decisions per user and app |
| `gateway_dns`, `gateway_http`, `gateway_network` | Gateway filtering decisions for your users |
| `workers_trace_events` | Worker invocations and exceptions |

### http_requests fields

| Field | Use |
| --- | --- |
| `ClientIP`, `ClientCountry`, `ClientASN` | Who |
| `ClientRequestHost`, `ClientRequestMethod`, `ClientRequestURI` | What they asked for |
| `ClientRequestUserAgent` | Tool or browser |
| `EdgeResponseStatus`, `OriginResponseStatus` | What Cloudflare returned, and what the origin returned. 0 means no answer from the origin: usually blocked or served from cache, though a Worker can also cause it |
| `SecurityAction`, `SecurityRuleID`, `SecuritySources` | Which security product acted, and the rule |
| `WAFAttackScore`, `WAFSQLiAttackScore`, `WAFXSSAttackScore`, `WAFRCEAttackScore` | How attack-like the request looked. 0 means it was stopped before it was scored |
| `BotScore`, `BotScoreSrc`, `JA4` | How automated it looked, what decided that, and a fingerprint of the client's TLS that stays the same when the IP changes |
| `LeakedCredentialCheckResult` | Whether the password in a login has leaked before, such as `username_and_password_leaked` |
| `CacheCacheStatus` | `hit`, `miss`, `dynamic`, `bypass` |
| `RayID`, `EdgeStartTimestamp` | Pivot and time |

### firewall_events actions

| Action | Means |
| --- | --- |
| `block` | Request refused |
| `managedchallenge` / `jschallenge` / `challenge` | Visitor was given a challenge. Passing it is a second event, such as `managedchallengenoninteractivesolved` or `challengesolved`. Nothing after it means they never passed |
| `log` | Matched, only logged |
| `bypass` | Matched a rule that skips other security features (an exception) |
| `allow` | Allowed by an IP access rule or similar |

**Read:** rules and logs spell these differently. A rule says `managed_challenge` and `skip`, and the log says `managedchallenge` and `bypass`.

## Investigation: a web attack

```flow
Alert[security]{alert} --> Blocked[app]{log} --> Got through[mgmt]{radar} --> Origin logs[compute]{server} --> New rule[security]{shield}
```

| Ask | Where |
| --- | --- |
| Which IPs, ASNs and paths? | `http_requests` grouped by `ClientIP`, `ClientASN`, `ClientRequestURI` |
| Was it blocked? | `firewall_events` for the same IPs and paths |
| What reached the origin? | `OriginResponseStatus` not 0, or the origin's own access log for the same time |
| Low WAF scores that were allowed? | `WAFAttackScore` from 1 to 20 with no security action: candidates for a custom rule |
| Is the origin reachable directly? | Attackers who find the origin IP bypass Cloudflare entirely: see below |

**Watch for:** an origin that accepts connections from anywhere. Allow only Cloudflare's IP ranges (or use Tunnel and Authenticated Origin Pulls), or the WAF can be skipped by going straight to the origin.

## Investigation: the Cloudflare account itself

The account controls DNS for the whole domain. Taking it over means rerouting mail, websites and certificate issuance.

| Signal | Where |
| --- | --- |
| DNS record changes nobody planned (MX, A records, new subdomains) | Audit log, by `ResourceType`, with who in `ActorEmail` and the old and new values |
| New API tokens, or the Global API Key viewed or rolled | Audit log |
| New account members or changed roles | Audit log |
| WAF rules, Access policies or Gateway rules disabled or loosened | Audit log |
| Logins from new IPs; 2FA disabled | Audit log: `ActorIP` (version 1) or `ActorIPAddress` (version 2) |

**Read:** the dashboard keeps the audit log for 18 months, on every plan, so it is there even if nobody set up Logpush.

**Read:** prefer scoped API tokens to the Global API Key, which can do anything the user can and which Cloudflare now calls legacy. Treat a leaked one as a full account compromise.

## How attackers abuse Cloudflare

| Abuse | What it looks like |
| --- | --- |
| Phishing on `workers.dev` and `pages.dev` | Free hosting with a trusted domain and valid TLS. Proxies and email filters can't block the whole domain |
| Quick tunnels (`trycloudflare.com`) | A free tunnel that needs no account. Malware campaigns serve payloads or C2 through random subdomains of `trycloudflare.com`, and the name changes every time |
| `cloudflared` on a compromised host | A persistent tunnel out of the network for remote access, needing no inbound ports |
| Cloudflare in front of attacker infrastructure | The real server is hidden; IP blocks hit Cloudflare's shared IPs. Block by domain instead |

**Watch for:** two different things. A look-up of `*.trycloudflare.com` means the device is **fetching from** somebody's tunnel. A look-up of `*.argotunnel.com`, or traffic out on port 7844, means the device is **running** `cloudflared` itself, even if the file has been renamed.

## Containment

| Goal | How |
| --- | --- |
| Block an attacker | Custom rule on IP, ASN, country, path or user agent (block or managed challenge) |
| Slow credential stuffing | Rate limiting rule on the login path, keyed on IP or a header; leaked credentials detection where available |
| Survive a flood | Under Attack mode for the zone, or a managed challenge on the targeted path |
| Lock the account | Remove unknown members, roll the Global API Key, revoke API tokens, force 2FA, check DNS against a known-good export |
| Revoke a user's Zero Trust sessions | Access: revoke the user's sessions; Gateway: block the device |

## Queries

### Top blocked sources (Splunk, Logpush firewall_events)

```spl
index=cloudflare sourcetype="cloudflare:json" Action=block
| stats count, values(ClientRequestPath) as paths,
    values(Source) as sources by ClientIP, ClientASNDescription
| sort - count
| head 20
```

### Attack-like requests that reached the origin (Splunk, http_requests)

```spl
index=cloudflare sourcetype="cloudflare:json"
  WAFAttackScore>0 WAFAttackScore<=20 OriginResponseStatus>0
| table _time, ClientIP, ClientRequestHost, ClientRequestURI,
    WAFAttackScore, OriginResponseStatus, SecurityAction, RayID
```

### Tunnels used or run by endpoints (Defender Advanced Hunting)

```kql
DeviceNetworkEvents
| where Timestamp > ago(30d)
| where RemoteUrl has_any ("trycloudflare.com", "argotunnel.com")
    or RemotePort == 7844
| summarize count(), urls = make_set(RemoteUrl, 10)
    by DeviceName, InitiatingProcessFileName
```

### cloudflared running (SecOps)

```udm
metadata.event_type = "PROCESS_LAUNCH"
target.process.file.full_path = /cloudflared(\.exe)?$/ nocase
```

**Tune:** Logpush fields arrive as JSON; how your SIEM names the sourcetype or table depends on how the push is set up. Check one event first.
