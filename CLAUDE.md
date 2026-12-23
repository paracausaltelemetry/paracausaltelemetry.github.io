# CLAUDE.md

Guidance for AI assistants (and humans) working on this repo. Read this before editing anything.

## What this repo is

Static site for paracausaltelemetry.com on GitHub Pages. **Build-free by design**: native ES modules and hand-written CSS. No bundler, framework, build step or npm runtime dependencies. One-off assets come from Python scripts and their committed output ships.

- **Writeups are the point of the site.** Before adding a page, ask whether it can be a homepage section.
- **Navbar has five items only**: Home, Writeups, CPTS, Links, Talks (`scripts/lib/site-shell.mjs`).
- **CPTS** (`/cpts/`): one searchable page of tool tiles in three stages (`cpts/content/stages.json`), tagged by target OS. The search also takes a port. No left rail, playbooks, maps, coverage index or scenario router: use the tool grid instead.
- **Links** (`/links/`): one page, three collections, linkable by hash (`/links/#red-team`).
- **Talks** (`/talks/`): hub plus a page per talk.
- **Launcher** (homepage `#launch`): one panel for Breakpoint's tracks, ports bingo, Operation Heatmap, Outbreaks, Space desk, Watchfloor and Observer, with progress read from their own `localStorage` keys. The list has two groups, Games and activities, then Utilities. New games, exercises and tools go here (`scripts/lib/launcher.mjs`), in the right group, not in their own homepage section.
- **Observer** and **threat actors**: reached from the homepage. Threat actors have no hub page: `threat-actors/index.html` is a hand-written `noindex` redirect to the homepage section, there so GitHub Pages does not serve `index.json` at that address.
- **Watchfloor** (`/watchfloor/`): CISA's exploited list, new critical CVEs, threat report headlines and a look-up for any CVE. Reached from the launcher and Ctrl+K. `model.js` holds the rules and has no page or network, so the page, the fetcher and the tests share it. `watchfloor.yml` runs `scripts/fetch-watchfloor.mjs` every three hours and force-pushes the result to the `watchfloor-data` branch, which only ever holds one commit. The page reads that branch, then falls back to the copy in `watchfloor/data/`. Everything from outside is set as text, never as HTML. Reports keep the headline and link only.
- **Wall screen** (`/watchfloor/wall/`, `noindex`): Watchfloor for a second monitor, one view at a time. Every flaw on CISA's list is one square, and the squares fly into each view's chart. `wall-model.js` says what to show and where the squares go (no page), `squares.js` draws them, `../shared.js` loads the lists for both pages. Red means the reader's own stack and nothing else. It runs for weeks: keep it light at rest, and check memory after changing `squares.js`. A stack can be given after the `#`, which is never sent anywhere.
- **Outbreaks** (`/outbreaks/`): a malware museum. Twelve famous infections, each redrawn on a canvas screen, set off by the visitor, then stopped the way it was really stopped. Stories and sources are in `content/exhibits.json`, the rules in `model.js` (no page), the drawings in `exhibits.js`, and the 16-colour screen and its font in `pixels.js`. Every claim needs a source. Never add real malware code, ransom wording, payment or server addresses, or the WannaCry kill switch address: draw it from scratch. Scan `outbreaks/` with Defender before publishing.
- **Space desk** (`/space-desk/`): every working satellite on a live dotted globe, the high ring, or the reader's own sky, and twelve satellites with a security story. `orbit.js` is the maths and `desk-model.js` the groups, words and live lines (no page in either), `globe.js` draws, and stories and sources are in `content/stories.json`. Every claim needs a source. The orbits are CelesTrak's: `space-desk.yml` asks for the orbits twice a day and the owners once a week, and force-pushes the list to the `space-desk-data` branch (one commit). Follow their usage policy: never fetch within two hours, never retry, and look into any answer that is not a 200. The page reads that branch, then the copy in `space-desk/data/`. Names come from outside, so set them as text. The city is guessed from the clock's time zone and stays in the browser. Coral means the picked satellite and nothing else. `owners.js` turns the catalogue's owner codes into a name and flags, and corrects the few it has wrong: a company gets the flag of the country it is run from, so check sales and moves before changing one. The refresh job warns about a code it does not know.
- **Field guides** (`/field-guides/`): reached from the homepage, footer and Ctrl+K.
- **Breakpoint** (`/breakpoint/`): coding game reached from the homepage and Ctrl+K. Code runs in our own interpreters (`breakpoint/engine/`) in a worker, with no eval and no network. Never write expected outputs by hand: the builder gets them from the reference solution. Act 1 is for complete beginners: one new idea per level, with a `## learn` worked example that never gives the level's answer. Mark an example ```` ```python run ```` in a level or the manual and the builder runs it and adds its output. If a level needs a missing language feature, extend the engine and add a script to `tests/breakpoint/fixtures/` with its output recorded from the real language. Bug hunts (`levels/hunts.md`) mix languages (`lang:` per level) and stay unlocked: the buggy starter must pass the example and fail a hidden case. Investigations (`levels/cases.md`) take `lang: any`, so each step needs a starter and a solution in all three languages, and `carry:` passes its output to the later steps. Warm-ups (`levels/warmups.md`) are short puzzles, open from the start, with a `lang:` and a `kind:` per level: `predict` (type what it prints) and `order` (put the lines in order) take only a solution, `fill` is an ordinary level with `____` in its starter. The Playground (`#play`) runs any script and is never graded. Today's level, streaks, milestones and reviews are worked out in `study.js` from the saved progress. Tabs share one save: `mergeSaved` (`study.js`) takes in what another tab saved before every write, so a new part of the save keyed by level belongs in its `KEYED` list. The Test input tab runs the player's own input against the reference solution (`engine/lab.js`): if a level's test code gives the answer away, add `tail: secret`. Step records each line through `engine/trace.js`, with one describer per language (`python-trace.js`, `bash-trace.js`, `powershell-trace.js`): describe values there, never with `repr()` or `toStr()`, which can run the player's code. `explain.js` turns error messages into plain words from the message and the player's code only: add a pattern there, and a mistake to `MISTAKES` in `tests/breakpoint/run.mjs`. Suggestions come from `complete.js`: only list words the engines have, as the tests run every one. Mistakes marked as the player types come from `readThrough` (`engine/check.js`), which reads a script without running it, and `worthMarking` (`study.js`) says when to show one. `tests/breakpoint/syntax.json` holds broken scripts with the real languages' messages. A JavaScript error inside an engine is a gap (`isBug` in `engine/common.js`): give the command a proper message. In an example, `stdin="a,b"` types two lines and `line="a,b"` types one. On a wide screen the brief, editor and output must fit the window, and a result must never land off screen. Ports bingo (`/breakpoint/bingo/`) has its rules in `bingo.js`, with no page: a card is dealt from a seed, so a date gives everyone the same card. Its ports and clues are in `content/bingo.json`: each clue must fit one port only, and each port must be in Observer. Malware levels use invented, inert samples and reserved addresses only (`.example`, `203.0.113.0/24`): scan `breakpoint/` with Defender before publishing.
- No projects, design or credentials page, no entry splash and no links to subdomains.

Live routes: `/`, `/writeups/` (+ articles), `/cpts/`, `/links/` (`/osint/` redirects to it), `/observer/`, `/watchfloor/` (+ `/watchfloor/wall/`), `/outbreaks/`, `/space-desk/`, `/breakpoint/` (+ `/breakpoint/manual/`, `/breakpoint/bingo/`), `/field-guides/` (+ guides), `/threat-actors/<slug>/`, `/talks/` (+ `/talks/<slug>/`), `404.html`. `/activity/` is live but `noindex`, with its own `?v=heatmapNN` tokens.

## Writing style

- UK English. Short, plain sentences.
- No em dashes. Use a comma, colon, full stop or brackets.
- Commit messages and PR titles are the next version number only (`V4.22`). No descriptions.
- Page intros are one or two short sentences. READMEs are short bullet lists.

## Generated files: never hand-edit these

Parts of the deployed tree are generated from source content by scripts in `scripts/`. Edit the **source content and templates**, then re-run the builder. CI runs the builders in `--check` mode and fails if committed output is stale.

| Generated output | Source | Builder |
|---|---|---|
| `threat-actors/<slug>/index.html` (dossiers only, there is no hub page) | `threat-actors/content/*.json` + templates | `scripts/build-threat-actors.mjs` |
| `links/index.html`, `links/index.json` (Ctrl+K entries) | `links/links.json` (collections, categories, links) | `scripts/build-links.mjs` |
| `cpts/index.html` (the single tool-grid page), `cpts/index.json` (Ctrl+K entries: arsenal + one per stage + one per tool), the stage cards between the `cpts:` markers in `index.html` | `cpts/content/stages.json` (the three stages) + `cpts/content/tools/<slug>.md` (frontmatter + commands/flags; `stages:` places the tool in one stage, `targets:` tags its tile's OS) | `scripts/build-cpts.mjs` |
| `breakpoint/index.html`, `breakpoint/manual/index.html`, `breakpoint/bingo/index.html`, `breakpoint/bingo/ports.json`, `breakpoint/levels/<track>.json` (levels with expected outputs), `breakpoint/index.json` (Ctrl+K entries, every level included), `breakpoint/find.json` (what the level search looks through), `breakpoint/launcher.json` and the launcher between the `launcher:` markers in `index.html` (`scripts/lib/launcher.mjs`; Heatmap totals are counted from `activity/quiz.js`) | `breakpoint/content/levels/<track>.md` (levels: brief, files, starter, reference solution, hints, cases) + `breakpoint/content/manual.md` + `breakpoint/content/bingo.json` | `scripts/build-breakpoint.mjs` (then `node tests/breakpoint/run.mjs`) |
| `observer/index.json` (Ctrl+K entries, one per Observer reference) | `observer/data/catalog.json` | `scripts/build-observer-index.mjs` |
| `outbreaks/index.html`, `outbreaks/index.json` (Ctrl+K entries, one per exhibit) | `outbreaks/content/exhibits.json` + the exhibit list in `outbreaks/exhibits.js`. The launcher counts them too, so run `build-breakpoint.mjs` after adding one | `scripts/build-outbreaks.mjs` (then `node tests/outbreaks/run.mjs`) |
| `space-desk/index.html`, `space-desk/index.json` (Ctrl+K entries, one per story) | `space-desk/content/stories.json` + `space-desk/content/places.json` | `scripts/build-space-desk.mjs` (then `node tests/space-desk/run.mjs`) |
| `space-desk/data/satellites.json` (the copy the page falls back to) and the `space-desk-data` branch | CelesTrak's active satellites and their owners | `scripts/fetch-space-desk.mjs` (`space-desk.yml`: the branch twice a day, the copy on the 1st) |
| `space-desk/flags/*.webp` | the 4x3 SVGs of flag-icons (MIT) that `space-desk/owners.js` names | `scripts/build-flags.py` (one-off, run by hand) |
| `space-desk/land.json` | Natural Earth's 1:110m land outline (public domain) | `scripts/build-land.mjs` (one-off, run by hand) |
| `watchfloor/on-site.json` (which pages mention each CVE) | writeups, field guides, threat actors, CPTS tools | `scripts/build-watchfloor.mjs` (also run by the content-index workflow) |
| `watchfloor/data/*.json` (the copy the page falls back to) and the `watchfloor-data` branch | CISA KEV, NVD, EPSS and ten report feeds | `scripts/fetch-watchfloor.mjs` (`watchfloor.yml`: the branch every three hours, the copy on Mondays) |
| Profile cards block in `writeups/index.html` (between the `profiles:` markers) | `data/profiles.json` | `scripts/update-profiles.mjs` (`--fetch` in the daily `profiles.yml` workflow) |
| `field-guides/index.html`, `field-guides/<slug>/index.html`, `field-guides/index.json` (Ctrl+K entries), the cards between the `field-guides:` markers in `index.html` | `field-guides/content/guides.json` + `field-guides/content/<slug>.md` | `scripts/build-field-guides.mjs` |
| `src/social-preview.png` (the one social preview card, used for `og:image` and `twitter:image` on every page; there are no per-page cards) | the homepage hero: the dither field behind the "Paracausal Telemetry." title | `scripts/build-og-card.py` (one-off, run by hand). Builders hash it into the URL via `scripts/lib/share-image.mjs`; re-run them after changing it |
| `talks/index.html` (hub), `talks/<slug>/index.html`, `talks/index.json` (Ctrl+K entries) | `talks/content/<slug>.json` + `talks/<slug>/slides.json` | `scripts/build-talks.mjs` |
| `talks/<slug>/slides/*.webp`, `slides.json`, `<slug>.pdf` | the exported PDF deck | `scripts/build-talk-slides.py` (one-off, run by hand) |
| `writeups/**/index.html`, `writeups/index.json` | the `CTF-Writeups` GitHub repo (+ `writeups/meta/` for info cards) | `scripts/build-content-index.mjs` |
| `writeups/meta/{thm,htb}/*.json` + icons | TryHackMe / Hack The Box, from each writeup's `url` | `scripts/fetch-writeup-meta.py` (run by the content-index workflow; HTB needs the `HTB_APP_TOKEN` secret) |
| `writeups/**/<image>.webp` (images a writeup embeds, beside its page; the CSP only allows same-origin images) | the images beside each writeup in `CTF-Writeups`, listed in `writeups/meta/writeup-images.json` by `build-content-index.mjs` | `scripts/fetch-writeup-images.py` (run by the content-index workflow) |
| `sitemap.xml` (live, indexable pages only; when a hand-listed page really changes, update its date in `STATIC_LASTMOD_OVERRIDES`), `feed.xml` | writeups + threat actors + field guides | `scripts/build-content-index.mjs` (also runs on a 6h cron) |
| `src/hero-signal/emblem.svg` (the ASCII emblem that flickers over the homepage hero's dither now and then, in dark mode, while the title and buttons cut out; `js/hero-signal.js` inlines it, `hero-signal.css` colours and animates it) | the emblem shape in the script itself | `scripts/build-hero-signal.py` (one-off, run by hand; needs Pillow) |
| header/footer in hand-written pages | `scripts/lib/site-shell.mjs` | `scripts/sync-public-shell.mjs` |

See `scripts/README.md` for the full script inventory.

## Cache-busting (`?v=` tokens)

- Every stylesheet/module reference carries a `?v=` token. The base token (e.g. `276fa973`) is a git short SHA stamped by `scripts/cache-bust.ps1`.
- **`cache-bust.ps1` is a release-only step.** Never run it mid-change: it rewrites tokens wholesale and corrupts hand-authored non-SHA tokens (e.g. `?v=276fa973-lean`), desyncing generated HTML from builders.
- When you change a CSS/JS file during a feature branch, bump its token **by hand**. For generated pages, bump it in the builder template and regenerate.

## Content Security Policy

- The CSP is served as a real HTTP header by a Cloudflare transform rule, **not** a `<meta>` tag. The inline theme script is allowed via a `sha256-...` hash in `script-src`.
- **If you change the inline theme script in any way, you must recompute its SHA-256 hash** and update the Cloudflare rule's CSP value. A mismatch blocks theming site-wide.
- To add a CSP source (e.g. a new `connect-src` origin), edit the Cloudflare rule, not HTML. See `docs/security-headers.md` for the live header values (CSP, HSTS, `nosniff`, Referrer- and Permissions-Policy, all live since the rule was recreated for this domain) and the current hash.

## Identity

This site publishes no personal contact details, email addresses, or public profile links (LinkedIn, GitHub, TryHackMe, Hack The Box), with one deliberate exception: the two platform profile cards in the Writeups hero link to the owner's TryHackMe and Hack The Box profiles (generated by `scripts/update-profiles.mjs`, refreshed daily by `.github/workflows/profiles.yml`). `scripts/build-content-index.mjs` still strips profile/badge links out of upstream writeup markdown on the way in; do not add profile links anywhere else. The site does not name its owner: the talk under `/talks/` is credited to Paracausal Telemetry, and its slides and PDF were redacted to match. Keep real names, employers and the university out of new content.

Guest writeups are the other exception. A writeup someone else wrote, hosted with their permission, names them in its front-matter (`author:`, `author_url:` for their GitHub profile, `source:` for the original), and the page opens with that credit (`js/writeup-credit.js`). Ethan Bauer's Hack The Box writeups (`HTB/ethan-bauer/` in `CTF-Writeups`) are credited this way at his request. Hack The Box forbids publishing writeups of active machines, so a guest HTB machine writeup only goes live once its saved machine details say it has retired (`isHeldGuestWriteup` in `build-content-index.mjs`).

## CI (`.github/workflows/quality.yml`)

Jobs on every push/PR: html-validate, site content (`sync-public-shell --check` + Observer tests), threat-actor content staleness + tests, browser and accessibility journeys (Playwright, includes a **24px minimum tap-target rule**), sitemap staleness, link check (lychee, honours `.lycheeignore`), and two **advisory (non-blocking)** jobs: a page-weight budget (`scripts/check-page-weight.mjs`) and a Lighthouse audit of key routes.

- Interactive controls must have ≥24×24px hit areas (draw smaller visuals with pseudo-elements).
- External links that 403/429 to bots go in `.lycheeignore`. Verify in a browser first; keep patterns narrow.
- If a `--check` job fails, you edited generated output or forgot to re-run a builder.

## Conventions

- Accessibility is CI-enforced; keep `aria-*` attributes and skip-links intact when templating.
- Scroll bars are styled once, in `styles.css`. Do not set `scrollbar-width` or `scrollbar-color` anywhere else, except `scrollbar-width: none` to hide a bar.
- Ctrl+K search ranks and corrects in `js/command-palette.js` (`searchEntries`). After changing it or an index, run `node tests/search/run.mjs`.
- Tests live in `tests/`; run the relevant `tests/**/run.mjs` after content changes.
