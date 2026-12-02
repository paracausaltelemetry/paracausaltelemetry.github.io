---
tool: Login brute-forcing
slug: brute-forcing
kind: technique
stages: [pre-compromise]
group: cred-attacks
order: 10
targets: [windows, linux]
category: Guessing credentials against a live login
platforms: [network, web]
services: [http, https, ssh, ftp, rdp]
ports: [21, 22, 80, 443, 3389]
tags: [brute-force, dictionary, hybrid, credential-stuffing, password-policy, http-auth]
attack: [T1110.001, T1110.002, T1110.004]
summary: Turning a login you cannot bypass into one you can walk through, by guessing. Pick the right attack for what you know — pure brute force, a dictionary, a hybrid mangle, or replayed leaked pairs — tune the list to the policy so you waste no guesses, and point a cracker like Hydra or Medusa at the service.
references:
  - PortSwigger: authentication | https://portswigger.net/web-security/authentication
  - The Hacker Recipes: bruteforcing | https://www.thehacker.recipes/ad/movement/credentials/bruteforcing/guessing
---

## When to reach for it

A service wants credentials and you have none, or only a username — SSH, FTP, RDP, a database, HTTP basic auth or a web login form. Online guessing is slow, loud and risks account lockout, so it earns its place only after you have narrowed the candidates: a known user, a likely default, a policy you pulled, or words lifted off the target. Run it with [Hydra](/cpts/#tool-hydra) or [Medusa](/cpts/#tool-medusa); build the lists with [Wordlists and rules](/cpts/#tool-wordlists), [Username Anarchy](/cpts/#tool-username-anarchy) and [CUPP](/cpts/#tool-cupp).

## Choose the attack

- **Pure brute force** — every combination in a character set and length. Guaranteed eventually, impractical fast; keep it for tiny keyspaces (a 4-digit PIN, a short numeric code).
- **Dictionary** — a pre-built list of likely passwords. Fast and effective against weak, human-chosen passwords; only as good as the list's fit to the target.
- **Hybrid** — a dictionary with rules layered on (append a year, a `!`, capitalise, leet). Catches the predictable mutations users make under a change policy (`Summer2024` → `Summer2025!`).
- **Credential stuffing** — replay `user:pass` pairs leaked elsewhere, exploiting reuse. Pairs come from breach dumps or lists like rockyou; feed them with Hydra's `-C`.

## Filter a list to the policy

If you enumerated the password policy, strip everything that cannot satisfy it — a smaller, compliant list is a faster, quieter attack. Chain `grep` one rule at a time:

```bash
grep -E '^.{8,}$' darkweb2017-top10000.txt > p1.txt   # min length 8
grep -E '[A-Z]' p1.txt > p2.txt                        # an uppercase
grep -E '[a-z]' p2.txt > p3.txt                        # a lowercase
grep -E '[0-9]' p3.txt > policy.txt                    # a digit
# one pass, incl. "at least two specials from !@#$%^&*"
grep -E '^.{8,}$' list.txt | grep -E '[A-Z]' | grep -E '[a-z]' | grep -E '[0-9]' \
  | grep -E '([!@#$%^&*].*){2,}' > policy.txt
wc -l policy.txt
```

## Attacking web logins

**Basic HTTP auth** answers with `401` and a `WWW-Authenticate` header; the browser then sends `Authorization: Basic base64(user:pass)`. Brute it with Hydra's `http-get` module against the protected path.

**Login forms** POST the credentials as body parameters (`username=...&password=...`) to an endpoint. Before attacking, learn three things — the **path**, the **parameter names**, and a **success/failure signal** — by inspecting the form's HTML, watching the request in the browser's Network tab (F12), or intercepting it in Burp. Hydra's `http-post-form` then needs `path:params:condition`, where the condition is a failure string (`F=Invalid credentials`) or a success marker (`S=302`, `S=Dashboard`). Include any hidden/CSRF field in the params string too.

```bash
hydra -l basic-auth-user -P passwords.txt HOST http-get / -s 81
hydra -L users.txt -P passwords.txt -f HOST -s 5000 \
  http-post-form "/:username=^USER^&password=^PASS^:F=Invalid credentials"
```

## Scripting a custom endpoint

When a target exposes a bespoke check (an API that validates a code or PIN), a few lines beat any tool — loop the keyspace and watch the response. Pair with [bash scripting](/cpts/#tool-bash-scripting) or [cURL](/cpts/#tool-curl):

```bash
for pin in $(seq -w 0 9999); do
  curl -s "http://HOST/pin?pin=$pin" | grep -q flag && { echo "PIN: $pin"; break; }
done
```

## Notes

Lockout is the real hazard: count your attempts against the threshold you pulled, and prefer a one-password spray across many users over a per-user dictionary. Tune the list to the target (policy, scraped words, OSINT) before you tune the tool — fit beats size. A truly random password is not in any dictionary, so when guessing stalls, pivot to another vector rather than grinding. In scope and authorised only; any credential you recover is sensitive loot.
