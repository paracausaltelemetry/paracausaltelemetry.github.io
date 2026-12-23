# Observer's attack pages

One file per group, one entry per page. `node scripts/build-attacks.mjs` turns them into `observer/data/shards/attacks.json` and the attack entries in `observer/data/catalog.json`.

- A file starts with `reviewed: YYYY-MM-DD`. A heading is the page's id without `attack-`.
- `attack`: MITRE ATT&CK numbers. `tools`: names people search for. When several pages name one, a star (`*Mimikatz`) marks the page a search for it opens. `events`: Observer pages for the records it leaves. `links`: other Observer pages it belongs with. `source`: label | address.
- Then: what it is, and why it matters.
- `### Steps` draws the walk-through. `who:` lists two to four places, as `key = name | what it is | icon` (the icons are in `scripts/lib/guide-visuals.mjs`). Each step is `from > to: a short label`, then a sentence or two, then what it leaves behind:
  - `log: place | which record`, its fields as `Name = value`, and ` ! why it matters` after a field that gives it away. `then:` adds a closing line. The heading reads "which record, on the place": add ` | in the cloud account` to say it another way.
  - or `quiet: why nothing is recorded`. `tries:` lists guesses to show.
- `### Check` (three), `### Normal`, `### Stop` (two or three), `### Find` as `label | value | platform | kind | note`.
- Every claim needs a source that has been opened, and every field the name its log really uses. No two pages share a sentence. Names, addresses and passwords are made up.
