---
tool: Manual protocol sessions
slug: manual-protocols
kind: technique
stages: [pre-compromise]
group: service-enum
order: 60
targets: [windows, linux]
category: Driving text protocols by hand (telnet, nc, openssl)
platforms: [linux, network]
services: [smtp, pop3, imap, ftp]
ports: [21, 25, 110, 143, 465, 587, 993, 995]
tags: [telnet, netcat, openssl, smtp, pop3, imap, ftp, banner-grabbing, protocol, 503]
attack: [T1046, T1595.002, T1087]
summary: The right order of commands when you speak SMTP, POP3, IMAP or FTP by hand — so you read the banner, confirm a user or read an inbox without tripping a 503 "bad sequence of commands". The text protocols you can type at a prompt, and the reply codes that tell you what the server wants next.
references:
  - RFC 5321 (SMTP) | https://www.rfc-editor.org/rfc/rfc5321
  - RFC 1939 (POP3) | https://www.rfc-editor.org/rfc/rfc1939
  - RFC 3501 (IMAP) | https://www.rfc-editor.org/rfc/rfc3501
  - RFC 959 (FTP) | https://www.rfc-editor.org/rfc/rfc959
---

## When to reach for it

A text protocol and no client to hand, or you just want to see exactly what the server says — grab a banner, confirm a user exists, send one authenticated email, pull one message. The catch is that these protocols are stateful: the verbs must come in order, and a `503` ("bad sequence of commands") means you skipped a step.

## How to connect

Plaintext ports take `telnet`/`nc`; the TLS ports (465, 993, 995) need `openssl` so the bytes are encrypted — then you speak the same verbs:

```bash
telnet HOST 25                              # or: nc -nv HOST 25
openssl s_client -connect HOST:993 -quiet   # TLS ports: 465 (smtps), 993 (imaps), 995 (pop3s)
```

## Reading the replies

Every line starts with a status. Learn these and the server tells you what it wants next:

- **SMTP / FTP** are numeric: `2xx` done, `3xx` send more (go ahead), `4xx` temporary fail (retry later), `5xx` permanent fail. The ones you hit most: `503` commands out of order, `530` must authenticate first, `550` no such user / mailbox.
- **POP3** answers `+OK` or `-ERR`.
- **IMAP** is tagged: your `a1 ...` comes back `a1 OK` / `a1 NO` / `a1 BAD`, and lines starting `*` are untagged data (the actual results).

## SMTP (25 / 587 / 465)

```text
EHLO me                  # greet; lists extensions (AUTH, STARTTLS, SIZE). HELO for the plain version
MAIL FROM:<bob@DOMAIN>   # the envelope sender -> 250
RCPT TO:<ann@DOMAIN>     # a recipient; repeat for more. MUST come after MAIL FROM
DATA                     # only after at least one RCPT -> 354 "go ahead"
Subject: Hi

the body goes here
.                        # a single dot on its own line ends the message -> 250
QUIT
```

The order is **EHLO → (AUTH) → MAIL FROM → RCPT TO → DATA → `.`**. `RCPT TO` before `MAIL FROM`, or `DATA` before a `RCPT`, is what returns `503`. To send as a real user (not an open relay), authenticate straight after EHLO:

```text
EHLO me
AUTH LOGIN               # -> 334, send base64(username) -> 334, send base64(password) -> 235 ok
```

The username-enumeration verbs `VRFY` / `EXPN` / `RCPT TO` are in [smtp-user-enum](/cpts/#tool-smtp-user-enum); authenticated sending the easy way is `swaks --auth` in [attacking common services](/cpts/#tool-attacking-services).

## POP3 (110 / 995) — read a mailbox, no folders

```text
USER bob                 # +OK
PASS Password123         # +OK  — only valid immediately after USER
STAT                     # +OK <count> <total-size>
LIST                     # the message numbers and sizes
RETR 1                   # the full text of message 1
DELE 1                   # (optional) mark message 1 for deletion
QUIT                     # commits any DELE and logs out
```

`STAT` / `LIST` / `RETR` before a successful `PASS` returns `-ERR`: you must authenticate first.

## IMAP (143 / 993) — read a mailbox with folders

Every command needs a unique tag (here `a1`, `a2`, …) that the reply echoes back:

```text
a1 LOGIN bob Password123
a2 LIST "" "*"           # list every folder
a3 SELECT INBOX          # you must SELECT a folder before fetching from it
a4 FETCH 1 BODY[]        # full message 1 (FETCH 1 BODY[HEADER] for just the headers)
a5 LOGOUT
```

## FTP (21) — control channel vs data channel

Logging in is simple; the catch is that any **listing or transfer** needs a second *data* connection, opened first with `PASV` (the server names a port you connect to) or `PORT`:

```text
USER bob                 # 331 need password
PASS Password123         # 230 logged in
TYPE I                   # binary mode, for file transfers
PASV                     # 227 Entering Passive Mode (...,p1,p2) -> connect a 2nd socket to that port
LIST                     # directory listing — arrives on the data socket
RETR file.txt            # download — same data socket
QUIT
```

Driving the data socket by hand over `nc` is fiddly; for real transfers use the `ftp` / `lftp` client (see [attacking common services](/cpts/#tool-attacking-services)). By hand is for understanding the exchange and quick checks.

## Not these — use a client

SMB, RDP, LDAP, MSSQL, MySQL and WinRM are **binary** protocols: you cannot type them at a prompt. Reach for their clients instead — [smbclient](/cpts/#tool-smb-client-tools), [xfreerdp](/cpts/#tool-xfreerdp), [ldapsearch](/cpts/#tool-ldapsearch), [database-attacks](/cpts/#tool-database-attacks), [evil-winrm](/cpts/#tool-evil-winrm).

## Notes

Talking to a service by hand still writes to its logs — a connection, a login, a sent mail — so stay in scope and note what you did. The banner and reply codes you record are findings in their own right (software, version, which auth and extensions are offered). On the TLS ports, start the session with `openssl s_client` rather than `telnet`, then type exactly the same verbs.
