# Observer's pages

`attacks`, `services`, `artefacts` and `fundamentals`: one file per group, one entry per page. `node scripts/build-observer-pages.mjs` turns them into `observer/data/shards/` and `observer/data/catalog.json`. `ports.md` has its own builder and explains itself.

- A file starts with `reviewed: YYYY-MM-DD`. A heading is the page's id without `attack-`, `service-`, `artefact-` or `fundamentals-`.
- `attack`: MITRE ATT&CK numbers. `ports`: a service's ports. `also`: other names people search for. `tools`: names people search for. When several pages name one, a star (`*Mimikatz`) marks the page a search for it opens. `events`: Observer pages for the records it leaves. `links`: other Observer pages it belongs with. `source`: label | address.
- Then: what it is, and why it matters.
- `### Steps` draws the walk-through of an attack, or of an ordinary connection to a service. `who:` lists two to four places, as `key = name | what it is | icon` (the icons are in `scripts/lib/guide-visuals.mjs`). Each step is `from > to: a short label`, then a sentence or two, then what it leaves behind:
  - `log: place | which record`, its fields as `Name = value`, and ` ! why it matters` after a field that gives it away. `then:` adds a closing line. The heading reads "which record, on the place": add ` | in the cloud account` to say it another way.
  - or `quiet: why nothing is recorded`. `tries:` lists guesses to show.
- On a service or an artefact, `Name = usual ~ odd ! why` gives a field two sides, and the page a switch between them. `quiet:` can have two sides as well.
- `### Inside` (artefacts) is a sample of the file: `title:`, then its lines with each part marked as `{1:text}`, then a note for each part: `1. Its name` and a sentence or two on the next line. Cut long secrets short, and say so.
- `### Opened` (artefacts) is the record left when somebody reads it: `log: which record | on which place`, its fields, and `then:`.
- `### Check` (three), `### Normal`, `### Stop` (two or three), `### Find` as `label | value | platform | kind | note`.
- `fundamentals`: one file per journey, its own page first, then its chapters in order. The chapters nobody has rewritten yet keep their old text.
  - Each step of the journey page ends with `page: the chapter it leads to`. That order gives every chapter its place, and its Back and Next.
  - A step of a chapter can end with `see: where to see it for yourself`, in place of `log:` or `quiet:`.
  - `### Inside` is optional, and comes first on the page when it is written before `### Steps`.
  - `### Check` is three things to try. `### Wrong` has three or four lines of `what you see | what causes it`. `### Find` is optional. There is no `### Normal` or `### Stop`.
- Every claim needs a source that has been opened, and every field the name its log really uses. No two pages share a sentence. Names, addresses and passwords are made up.
