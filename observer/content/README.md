# Observer's pages

`attacks`, `services`, `artefacts` and `references` (tools and logs): one file per group, one entry per page. `node scripts/build-observer-pages.mjs` turns them into `observer/data/shards/` and `observer/data/catalog.json`. `ports.md` has its own builder and explains itself.

- A file starts with `reviewed: YYYY-MM-DD`. A heading is the page's id without `attack-`, `service-` or `artefact-`.
- A new page also needs `title`, `on` (its platforms, such as `linux`) and `category` (one that Observer already has), and the counts in `tests/observer/run.mjs` go up. The pages without a `title:` keep the one in the catalogue.
- `attack`: MITRE ATT&CK numbers. `ports`: a service's ports. `also`: other names people search for. `tools`: names people search for. When several pages name one, a star (`*Mimikatz`) marks the page a search for it opens. `events`: Observer pages for the records it leaves. `links`: other Observer pages it belongs with. `source`: label | address.
- Then: what it is, and why it matters.
- `### Steps` draws the walk-through of an attack, or of an ordinary connection to a service. `who:` lists two to four places, as `key = name | what it is | icon` (the icons are in `scripts/lib/guide-visuals.mjs`). Each step is `from > to: a short label`, then a sentence or two, then what it leaves behind:
  - `log: place | which record`, its fields as `Name = value`, and ` ! why it matters` after a field that gives it away. `then:` adds a closing line. The heading reads "which record, on the place": add ` | in the cloud account` to say it another way.
  - or `quiet: why nothing is recorded`. `tries:` lists guesses to show.
- On a service or an artefact, `Name = usual ~ odd ! why` gives a field two sides, and the page a switch between them. `quiet:` can have two sides as well.
- `### Inside` (artefacts) is a sample of the file: `title:`, then `columns: yes` if it is a table that must not wrap, then its lines with each part marked as `{1:text}`, then a note for each part: `1. Its name` and a sentence or two on the next line. Cut long secrets short, and say so.
- `### Opened` (artefacts) is the record left when somebody reads it: `log: which record | on which place`, its fields, and `then:`.
- `### Check` (three), `### Normal`, `### Stop` (two or three), `### Find` as `label | value | platform | kind | note`.
- Every claim needs a source that has been opened, and every field the name its log really uses. No two pages share a sentence. Names, addresses and passwords are made up.

## Tools and logs

`references`, with the same first lines, checks and rules as above. The page's id starts with `ref-`, unless the heading is a whole id: `art-` (a trace), `reg-` (a registry key), `persist-` (a way to stay) or `tech-` (a technique with no attack page of its own).

- Each page shows one of three things to read: `### Inside`, for what a tool prints, a rule or a command line; `### Record`, for a log with named fields, written as an event's record is (below) and with the same switch; or `### Steps`, when the story is spread over more than one log.
- `### Commands`: fenced blocks that start with `bash`, `powershell`, `kql` or `text` and a label.
- `### Which` (optional): a heading, then `name | what it is for`.
- `title:` without `on:` gives an existing page a plainer title.
- `was: old-id, other-old-id` folds old pages into this one, here or on an attack page. The old addresses then open it, and the old ATT&CK numbers find it.
- `### Check` (three), then `### Normal` or `### Mistakes` (a list), whichever helps more. `### Stop` and `### Find` are optional.

## Events

`events`: one file per group of logs, one entry per Windows or Sysmon event. `node scripts/build-observer-events.mjs` turns them into `observer/data/shards/operational.json` and `observer/data/catalog.json`.

- A heading is the page's id: `evt-4688`, `rdp-1149`, `def-1116`, `sysmon-1`. One page can cover several numbers, listed in `ids`.
- `on`: `windows`, `identity` or `network`. `also`: other names people search for, the event's own title included. `attack` and `links` as above. `ms`: numbers with a page in Microsoft's list of Security events. `source`: any other source.
- `### Record` shows the event field by field. `log: which record | on which computer`, then `Name = normal ~ suspicious | what it means ! why the second one stands out`. Leave out the `~` and the `!` when both sides are the same. `then:` adds a closing line, and has to be there when the event has no fields.
- `### Logged`: `Security | audit setting`, and the builder says whether it is on by default. Any other log is `log | provider`, with how to turn it on below.
- `### Values` (optional): a heading, then `value | what it means`.
- `### Check` (three), `### Normal`, and `### Queries`, each a fenced block that starts with `powershell`, `kql` or `xml` and a label. Write `$p[SubjectUserName]` and the builder puts in the field's place.
- Field names are checked against `events/fields.json`, which `scripts/build-event-fields.ps1` reads from Windows. Run it after adding an event. Events from programs that are not part of Windows are added there by hand, from a real record.
- Plain lookup pages only: no characters and no storylines. No two pages share a sentence.
