---
tool: DNS enumeration
slug: dns-enum
kind: technique
stages: [pre-compromise]
group: service-enum
order: 45
targets: [windows, linux]
category: Records, subdomains and zone transfers
platforms: [linux, network]
services: [dns]
ports: [53]
tags: [enumeration, dns, zone transfer, subdomains, records, subfinder, takeover, subdomain-takeover]
attack: [T1590.002, T1596, T1046, T1584.001]
summary: Pulling structure out of DNS: resolve the standard records, try a zone transfer that hands you the whole zone at once, and enumerate subdomains passively and by brute force. A misconfigured DNS server leaking its zone — or a dangling CNAME you can re-register — is one of the fastest wins in external enumeration.
references:
  - dig man page | https://linux.die.net/man/1/dig
  - dnsenum | https://github.com/fwaeytens/dnsenum
---

## When to reach for it

Port 53 is open, or you have a domain name and want its hosts. Start with the obvious records, then attempt a zone transfer (AXFR) — if the server allows it, you get every record without guessing. If it refuses, fall back to subdomain brute forcing.

## Key flags

- `dig @HOST DOMAIN <type>`: query a specific server for a record type.
- `axfr`: the zone-transfer "record type" — dumps the whole zone if allowed.
- `-t`: record type for `host`/`dnsenum` (`A`, `MX`, `NS`, `TXT`, `SRV`).
- `--enum`: dnsenum's all-in-one mode (records, transfer, brute force).
- `-f wordlist`: subdomain list for brute forcing.

## Commands

Zone transfer — the whole zone in one request if misconfigured:

```bash
dig @HOST DOMAIN axfr
```

The common record types:

```bash
dig @HOST DOMAIN any
dig @HOST MX DOMAIN
dig @HOST TXT DOMAIN
```

Automated sweep (records + AXFR + subdomain brute force):

```bash
dnsenum --enum DOMAIN --dnsserver HOST \
  -f /usr/share/seclists/Discovery/DNS/subdomains-top1million-5000.txt
```

AD service records (locate DCs and services):

```bash
dig @HOST SRV _ldap._tcp.dc._msdcs.DOMAIN
```

## Subdomain enumeration

When AXFR is refused, enumerate subdomains — passively from OSINT sources first (no packets to the target), then brute force. `subfinder` scrapes crt.sh, DNSdumpster and friends; `sublist3r`/`subbrute` brute-force against a wordlist and let you point at your own resolvers for internal, air-gapped targets:

```bash
subfinder -d DOMAIN -all -silent              # passive, OSINT sources
gobuster dns -d DOMAIN -w subdomains-5000.txt # brute force a wordlist
host sub.DOMAIN                               # resolve a hit; follow the CNAME
```

## Subdomain takeover

A subdomain whose `CNAME` points at a third-party service (S3, GitHub Pages, Azure, Heroku…) that has been deprovisioned is a takeover candidate: the record still resolves, but the target returns `NoSuchBucket` / `404 / there isn't a GitHub Pages site here`. Re-register that same bucket or page name with the provider and the subdomain is yours — served under the company's trusted name, ideal for phishing. Match the fingerprint against [can-i-take-over-xyz](https://github.com/EdOverflow/can-i-take-over-xyz) to confirm the service is vulnerable before claiming it.

```bash
host support.DOMAIN   # -> support.DOMAIN is an alias for <name>.s3.amazonaws.com
curl -s https://support.DOMAIN | grep -i -e nosuchbucket -e "no such" -e "not found"
```

## Workflow

1. Query `NS` to find the authoritative servers for the domain.
2. Try `axfr` against each one — a success dumps the lot.
3. If AXFR is refused, brute-force subdomains with `dnsenum` or `gobuster dns`.
4. In an AD environment, query `_msdcs` SRV records to locate domain controllers.
5. Resolve every discovered host and feed new IPs back into the port scan.

## Notes

AXFR should be restricted to secondary name servers; when it is not, it is a free map of the network. Internal AD DNS is especially rich — SRV records point straight at domain controllers, Kerberos and LDAP. `fierce` and `gobuster dns` cover the brute-force side; `dig` is the precise instrument when you want one record from one server. A subdomain takeover is a real, reportable finding — register the dangling target only with authorisation and in scope, and never leave a claimed takeover live. On a local network, DNS cache poisoning (redirecting a name to your host) is a MITM attack run with `ettercap`/`bettercap`; for the AD name-resolution version see [Responder](/cpts/#tool-responder) and [mitm6](/cpts/#tool-mitm6).
