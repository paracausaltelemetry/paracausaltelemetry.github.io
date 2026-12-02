---
tool: CUPP
slug: cupp
stages: [misc]
group: cracking
order: 30
targets: [windows, linux]
category: Profiling a person into a password list
platforms: [linux]
services: []
ports: []
tags: [wordlists, password-profiling, osint, brute-force, mangling]
attack: [T1589.001, T1110.001]
summary: The Common User Passwords Profiler turns what you know about a person — names, dates, pets, hobbies — into a tailored password list, mutating each fact with capitalisation, years, special characters and leet. Far likelier to hold someone's real password than any off-the-shelf dictionary.
references:
  - CUPP on GitHub | https://github.com/Mebus/cupp
  - The Hacker Recipes: bruteforcing | https://www.thehacker.recipes/ad/movement/credentials/bruteforcing/guessing
---

## When to reach for it

You are targeting a specific individual and have OSINT on them — birthday, partner, pet, employer, interests. Generic lists cast too wide a net; CUPP builds candidates from the person's own life, which is where human-chosen passwords come from. It is the password counterpart to [Username Anarchy](/cpts/#tool-username-anarchy), and feeds [Hydra](/cpts/#tool-hydra)/[Medusa](/cpts/#tool-medusa).

## Key flags

- `-i`: interactive — CUPP prompts for the target's details and builds the list.
- `-w profile.txt`: improve/extend an existing wordlist.
- `-l`: download the bundled common/default wordlists.
- `-a`: pull default-credential lists from the Alecto DB.

## Commands

Gather intel first, then run interactively and answer the prompts (name, nickname, birthdate, partner, pet, company, keywords; it offers to append specials, numbers and leet):

```bash
sudo apt install cupp -y
cupp -i
# → saves e.g. jane.txt (tens of thousands of candidates)
```

Then trim to the target's password policy before attacking (min 6, upper, lower, digit, two specials):

```bash
grep -E '^.{6,}$' jane.txt | grep -E '[A-Z]' | grep -E '[a-z]' | grep -E '[0-9]' \
  | grep -E '([!@#$%^&*].*){2,}' > jane-filtered.txt
```

## Workflow

1. Build a profile from OSINT — social media, company bios, public records, news.
2. Run `cupp -i` and feed in every detail; blanks are fine, more detail means a better list.
3. Filter the output to the enumerated policy (above) to cut it down sharply.
4. Pair with a [Username Anarchy](/cpts/#tool-username-anarchy) username list.
5. Run both through [Hydra](/cpts/#tool-brute-forcing) against the login, lockout-aware.

## Notes

CUPP's output is only as good as the intelligence behind it — thin OSINT yields a weak list. The raw list runs large (tens of thousands of words), so policy-filtering it first is the difference between a focused spray and an account-locking flood. The personal data you collect and the list it produces are sensitive; handle them as engagement loot and use only in scope. See [Wordlists and rules](/cpts/#tool-wordlists) for rule-based mangling of the result.
