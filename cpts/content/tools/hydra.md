---
tool: Hydra
slug: hydra
stages: [pre-compromise]
group: cred-attacks
order: 20
targets: [windows, linux]
category: Credential attacks
platforms: [linux, network]
services: [ssh, ftp, http, https, rdp, smb, mysql, mssql, postgres]
ports: [21, 22, 80, 443, 445, 1433, 3306, 3389, 5432]
tags: [brute-force, password-spray, credentials, authentication]
attack: [T1110.001, T1110.003]
summary: Online password guessing against a live service: SSH, FTP, RDP, web login forms and many more. Use it for a targeted spray with a short, sensible list, not a blind dictionary run.
references:
  - THC-Hydra README | https://github.com/vanhauser-thc/thc-hydra
  - SecLists password lists | https://github.com/danielmiessler/SecLists/tree/master/Passwords
---

## When to reach for it

You have a login-bearing service and either a username, a short user list, or a likely-weak default, and want to test credentials against it. Keep lists small and targeted: online guessing is slow and locks accounts. For how it fits the wider attack (choosing the attack type, filtering to policy, web-auth mechanics), see [Login brute-forcing](/cpts/#tool-brute-forcing).

## Key flags

- `-l user` / `-L users.txt`: a single username, or a file of them.
- `-p pass` / `-P passwords.txt`: a single password, or a file of them.
- `-M targets.txt`: attack many hosts at once (one per line).
- `-s PORT`: non-standard port.
- `-t 4`: parallel tasks (keep low to avoid lockouts and false negatives).
- `-f`: stop after the first valid pair for a host.
- `-V`: verbose: show each attempt.
- `-e nsr`: also try no password (`n`), login as password (`s`), reversed (`r`).
- `-x MIN:MAX:CHARSET`: generate passwords instead of a list (e.g. `6:8:a-zA-Z0-9`) — pure brute force, slow; tiny keyspaces only.

## Commands

SSH with a known user and a password list:

```bash
hydra -l admin -P /usr/share/seclists/Passwords/Common-Credentials/10-million-password-list-top-100.txt \
  -t 4 -f ssh://HOST
```

A password spray: one password across many users (quieter, avoids lockouts):

```bash
hydra -L users.txt -p 'Winter2026!' -t 4 ssh://HOST
```

HTTP basic auth (the `401` / `WWW-Authenticate` kind) with a known user, on a non-default port:

```bash
hydra -l basic-auth-user -P passwords.txt HOST http-get / -s 81
```

HTTP POST login form (the `^USER^`/`^PASS^` markers and a failure string):

```bash
hydra -L users.txt -P passwords.txt HOST \
  http-post-form "/login:username=^USER^&password=^PASS^:Invalid credentials"
```

Pure brute force over a charset, and many hosts at once:

```bash
hydra -l administrator -x 6:8:a-zA-Z0-9 HOST rdp     # generate, don't list
hydra -l root -p toor -M targets.txt ssh             # one pair across every host
```

Other services take the same shape, just swap the module:

```bash
hydra -l admin -P passwords.txt ftp://HOST
hydra -L users.txt -p 'Welcome1' rdp://HOST        # keep -t low; RDP dislikes parallelism
hydra -L users.txt -p 'Welcome1' smb://HOST        # falls back to Metasploit smb_login for SMBv3
hydra -L users.txt -P passwords.txt mysql://HOST
```

Credential stuffing: replay `user:pass` pairs leaked elsewhere with `-C` (one pair per line, instead of separate `-L`/`-P`):

```bash
hydra -C user_pass.txt ssh://HOST
```

## Workflow

1. Confirm the service and any lockout policy: a spray that locks every account fails the engagement goal.
2. Build a short, relevant list (defaults, season+year, company name) rather than a giant dictionary.
3. For web forms, log in once with a wrong password to capture the exact request and the failure string.
4. Run with low threads (`-t 4`) and `-f` to stop on success.
5. Record which pair worked and feed it into the next stage.

## Notes

Online brute force is loud and slow, and account lockout is a real risk: prefer a one-password spray over a per-user dictionary. If you already have hashes, move offline (a hash cracker) instead. Always keep attempts within the rules of engagement.
