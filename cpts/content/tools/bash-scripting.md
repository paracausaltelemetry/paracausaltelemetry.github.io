---
tool: Bash scripting
slug: bash-scripting
kind: technique
stages: [misc]
group: payloads
order: 30
targets: [windows, linux]
category: Automating the repetitive parts of an engagement
platforms: [linux]
services: []
ports: []
tags: [bash, scripting, automation, loops, parsing, one-liners]
attack: [T1059.004]
summary: The glue that turns a manual check into a loop. Sweep a subnet, hammer a wordlist, carve tool output, or stand in for a scanner that is not installed — a few lines of bash do by hand what a dedicated tool would, and shape the output of the ones you have.
references:
  - GNU Bash manual | https://www.gnu.org/software/bash/manual/bash.html
  - HackTricks: useful Linux commands | https://hacktricks.wiki/en/linux-hardening/linux-basics/useful-linux-commands.html
---

## When to reach for it

Any time you would otherwise repeat yourself: checking 254 hosts, trying every file in a list, reshaping `nmap`/`ffuf` output into a clean target list, or improvising a sweep on a stripped box with no tools. Bash is on every Linux host and most footholds, so a loop you write in ten seconds often beats hunting for the "right" utility.

## Essentials

```bash
#!/bin/bash
target="$1"                     # first argument; always quote expansions
ports=(21 22 80 443 445)        # array
for p in "${ports[@]}"; do
  echo "checking $p"
done

if [ -z "$target" ]; then       # -z empty, -n non-empty, -f file, -d dir
  echo "usage: $0 <host>"; exit 1
fi

name=$(whoami)                  # command substitution
count=$((3 + 4))               # arithmetic
```

Quote every variable (`"$x"`), use `$(...)` not backticks, and check `$?` (the last exit code) when a step must succeed before the next.

## Loop over hosts, ports and wordlists

```bash
# Ping sweep a /24 (background each ping so it is quick)
for i in $(seq 1 254); do ping -c1 -W1 10.10.10.$i | grep "bytes from" & done

# TCP connect check with no scanner installed (bash /dev/tcp)
for p in $(seq 1 1024); do (echo >/dev/tcp/TARGET/$p) 2>/dev/null && echo "$p open"; done

# Try each line of a list against a command
while read -r word; do
  curl -s -o /dev/null -w "%{http_code} $word\n" "http://TARGET/$word"
done < wordlist.txt
```

## Carve and reshape tool output

```bash
# Pull just the live IPs out of an nmap grepable scan
grep "Up" scan.gnmap | cut -d' ' -f2 | sort -u > live.txt

# Extract the open-port numbers for one host
awk '/open/{print $1}' host.nmap | cut -d/ -f1 | paste -sd,

# De-duplicate and count usernames harvested from output
grep -oE '[a-z]+@corp' loot.txt | sort | uniq -c | sort -rn
```

`grep` (find), `cut`/`awk` (carve columns), `sort -u`/`uniq` (dedupe) and `tr` (translate) are the four that turn noisy output into the next tool's input.

## Handy one-liners

```bash
# Build a numeric wordlist (ids, PINs) to feed a fuzzer
for i in $(seq 1 1000); do echo "$i"; done > ids.txt

# base64-decode a column of captured blobs
while read -r b; do echo "$b" | base64 -d; echo; done < blobs.txt

# Re-run a command until it succeeds (e.g. waiting on a reverse shell)
until nc -z TARGET 4444; do sleep 2; done; echo "port up"
```

## Notes

Keep scripts in scope and non-destructive — a loop that writes or deletes runs as fast as one that reads. Backgrounding with `&` (and `wait` at the end) turns a slow serial sweep into a fast parallel one, but flooding a target with threads is a quick way to cause a denial of service, so pace it. For fetching the files these loops reference, pair this with [curl](/cpts/#tool-curl) and [wget](/cpts/#tool-wget); for moving them onto a host, see [File transfer](/cpts/#tool-file-transfer). `bash -x script.sh` traces each line when something misbehaves.
