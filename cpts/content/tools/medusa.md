---
tool: Medusa
slug: medusa
stages: [pre-compromise]
group: cred-attacks
order: 30
targets: [windows, linux]
category: Credential attacks
platforms: [linux, network]
services: [ssh, ftp, http, https, rdp, smb, mysql, imap, pop3, telnet, vnc]
ports: [21, 22, 80, 443, 445, 143, 110, 23, 3389, 3306, 5900]
tags: [brute-force, password-spray, credentials, authentication, parallel]
attack: [T1110.001, T1110.003]
summary: A fast, massively parallel, modular login brute-forcer — the main alternative to Hydra. Same job (guess credentials against a live service), different flags; reach for it when Hydra's module misbehaves against a given service, or when you prefer its host/thread handling.
references:
  - Medusa on GitHub | https://github.com/jmk-foofus/medusa
  - Medusa wiki | https://github.com/jmk-foofus/medusa/wiki
---

## When to reach for it

The same situations as [Hydra](/cpts/#tool-hydra) — a login-bearing service and a narrowed set of candidates — when you want a second opinion or a module that behaves better for the target protocol. Medusa parallelises across hosts as well as logins, so it shines at testing one credential across many targets.

## Key flags

- `-h HOST` / `-H hosts.txt`: a single target, or a file of them.
- `-u user` / `-U users.txt`: a username, or a file.
- `-p pass` / `-P passwords.txt`: a password, or a file.
- `-M module`: the service module (`ssh`, `ftp`, `http`, `rdp`, `mysql`, `web-form`…).
- `-m "OPTION"`: module-specific options (form path and params, HTTP method).
- `-t N`: parallel login attempts; `-T N`: parallel hosts.
- `-f` / `-F`: stop on first success for the current host (`-f`) or any host (`-F`).
- `-n PORT`: non-default port; `-e ns`: also try empty password (`n`) and login-as-password (`s`).
- `-v 4`: verbosity (up to 6).

## Commands

SSH and FTP against a known user on a non-default port:

```bash
medusa -h HOST -u sshuser -P 2023-200_most_used_passwords.txt -M ssh -t 3
medusa -h HOST -n 2121 -u ftpuser -P passwords.txt -M ftp -t 5
```

One password across many hosts (where Medusa is strongest), and a defaults check:

```bash
medusa -H hosts.txt -u admin -p 'Welcome1' -M ssh -T 10 -F
medusa -h HOST -U users.txt -e ns -M ssh        # empty + username-as-password
```

Basic auth, and a web login form via the web-form module:

```bash
medusa -H web_servers.txt -U users.txt -P passwords.txt -M http -m GET
medusa -M web-form -h HOST -U users.txt -P passwords.txt \
  -m FORM:"username=^USER^&password=^PASS^:F=Invalid"
```

## Workflow

1. Confirm the service, port and any lockout policy — the same discipline as any online guess.
2. Narrow the lists (defaults, policy-filtered, OSINT) before running — see [Login brute-forcing](/cpts/#tool-brute-forcing).
3. For a form, capture the real request first to get the path, params and a failure string.
4. Start with low `-t`; raise only if the target tolerates it and lockout is not a risk.
5. Record the valid pair and move to the service it unlocks.

## Notes

Medusa and [Hydra](/cpts/#tool-hydra) overlap heavily; keep both installed and switch when one stalls on a protocol. Parallelism (`-t`/`-T`) speeds things up but also raises detection and lockout risk — pace it against the policy you pulled. Online guessing stays slow and noisy: if you already hold hashes, crack them offline with [hashcat](/cpts/#tool-hashcat) instead. Authorised, in-scope use only.
