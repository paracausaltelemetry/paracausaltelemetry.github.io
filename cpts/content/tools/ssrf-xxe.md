---
tool: SSRF and XXE
slug: ssrf-xxe
kind: technique
stages: [pre-compromise]
group: web
order: 85
targets: [windows, linux]
category: Injection beyond the shell
platforms: [web]
services: [http, https]
ports: [80, 443, 8080, 8443]
tags: [web, ssrf, xxe, injection, payloads, cloud-metadata]
attack: [T1190]
summary: The server-side cousins of XSS: make the application fetch a URL you cannot reach yourself, or read files and hit internal hosts through an XML parser that resolves external entities. The payloads to confirm each and turn it into impact.
references:
  - PortSwigger: SSRF | https://portswigger.net/web-security/ssrf
  - PayloadsAllTheThings | https://github.com/swisskyrepo/PayloadsAllTheThings
---

For running script in a victim's browser, see the dedicated [Cross-Site Scripting (XSS)](/cpts/#tool-xss) note; this one covers the two server-side injection flaws that often sit beside it.

## Server-side request forgery (SSRF)

The server fetches a URL you control. Reach internal services, cloud metadata, or scan the internal range by changing a `url=` / `image=` parameter:

```text
http://TARGET/fetch?url=http://127.0.0.1:8080/admin
http://TARGET/fetch?url=http://169.254.169.254/latest/meta-data/
```

Bypass naive filters with `http://127.1`, a decimal IP, `localhost.`, or an open-redirect on an allowed host. Blind SSRF: point it at your listener to prove the fetch, then enumerate ports by timing.

## XML external entity (XXE)

An XML parser that resolves external entities reads local files and makes requests. Declare an entity and reference it in a returned field:

```xml
<?xml version="1.0"?>
<!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]>
<r>&x;</r>
```

No output reflected back? Use a blind out-of-band entity that fetches a DTD from your server and exfiltrates the file contents over HTTP.

## Notes

These confirmations touch internal hosts and local files, so keep probes benign (a read of a non-sensitive file, a callback to your own listener) until impact is agreed, and record the parameter and payload for the report. Point callbacks only at infrastructure you control. In-scope and authorised use only; anything read or captured is sensitive loot to handle with the engagement data.
