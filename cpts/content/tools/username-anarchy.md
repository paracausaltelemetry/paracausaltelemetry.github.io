---
tool: Username Anarchy
slug: username-anarchy
stages: [misc]
group: cracking
order: 40
targets: [windows, linux]
category: Generating username candidates from names
platforms: [linux]
services: []
ports: []
tags: [usernames, wordlists, osint, brute-force, enumeration]
attack: [T1589.002, T1110.001]
summary: Turns a real name into every username convention an organisation might use. Give it "Jane Smith" and it emits jane, jsmith, smithj, j.smith, janes, and dozens more — the username half of a login attack, where guessing the account name matters as much as the password.
references:
  - Username Anarchy on GitHub | https://github.com/urbanadventurer/username-anarchy
  - SecLists usernames | https://github.com/danielmiessler/SecLists/tree/master/Usernames
---

## When to reach for it

You know who you are targeting (from OSINT, a company directory, LinkedIn) but not their login name, and a generic 10-million-username list is unlikely to contain it. Username Anarchy builds the realistic conventions a given person's account might follow, so your [Hydra](/cpts/#tool-hydra)/[Medusa](/cpts/#tool-medusa) run tries plausible names, not noise. See [Login brute-forcing](/cpts/#tool-brute-forcing) for how it fits the wider attack.

## Key flags

- `firstname lastname`: generate from a single name on the command line.
- `-i names.txt`: read a file of "First Last" lines (one person per line).
- `-l`: list the available format plugins and an example of each.
- `--list-formats` / `-f format`: show, or restrict to, specific conventions.
- `> users.txt`: it prints to stdout — redirect to a file.

## Commands

Install, then generate for one person or a whole list of names:

```bash
sudo apt install ruby -y
git clone https://github.com/urbanadventurer/username-anarchy.git && cd username-anarchy
./username-anarchy Jane Smith > jane_smith_usernames.txt
./username-anarchy -i names.txt > users.txt
```

See which conventions it knows (to match a format you have observed):

```bash
./username-anarchy -l
```

## Workflow

1. Gather real names from OSINT or a directory into `names.txt` ("First Last" per line).
2. If you have seen one real account (e.g. `j.smith`), note the convention and lean on it.
3. Generate the candidate list and, where you can, trim to the observed convention.
4. Feed the list to [Hydra](/cpts/#tool-hydra)/[Medusa](/cpts/#tool-brute-forcing) as the `-L`/`-U` username file.
5. Pair with [CUPP](/cpts/#tool-cupp) for a matching, target-tuned password list.

## Notes

Guessing the username right is half the battle — many sprays fail only because the account name was wrong. Trim to the convention the organisation actually uses when you can see it (a leaked email, a visible account), which cuts the list sharply and reduces lockout-triggering misses. Names harvested for this are OSINT, not secrets, but keep the activity in scope and authorised.
