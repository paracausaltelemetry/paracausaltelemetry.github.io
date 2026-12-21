# Scripts

Inventory of every script in this directory: what it does, how it runs, and whether it is safe to re-run. See also the repo-root `CLAUDE.md` for generated-file rules.

## Builders (CI-wired, safe to re-run)

CI runs these with `--check` and fails if committed output is stale. Run them (without `--check`) after editing their source content.

| Script | Purpose |
|---|---|
| `build-threat-actors.mjs` | Threat-actor dossier HTML from `threat-actors/content/*.json`. |
| `build-links.mjs` | Links page (`links/index.html`: the OSINT, Red Teaming and Other collections) and its Ctrl+K palette entries (`links/index.json`) from `links/links.json`. Validates collections, categories, URLs, access levels and lookup templates. |
| `update-profiles.mjs` | TryHackMe and Hack The Box profile cards in the Writeups hero, from `data/profiles.json`. `--fetch` refreshes the JSON from the public profiles (run daily by `.github/workflows/profiles.yml`); `--check` in CI. |
| `build-field-guides.mjs` | Field guides hub (`field-guides/index.html`), one page per guide, the Ctrl+K entries (`field-guides/index.json`, one per guide and per section) and the homepage cards between the `field-guides:` markers, from `field-guides/content/guides.json` and `<slug>.md`. Checks that in-page links match a heading. Visual blocks (`sequence`, `flow`, `layers` architecture maps, `bars` charts, `decide` decision flows, `figure` official vendor diagrams from `field-guides/media/` (credited, licences in that folder's README), `anatomy` and `terms` fences, drawn by `lib/guide-visuals.mjs`, with an icon set for diagram boxes, plus official vendor architecture icons from `field-guides/icons/` as `{aws/lambda}`; sources and terms in that folder's README). Highlights `udm`, `yaral` and `sigma` blocks at build time, and adds a "Queries" language switch (UDM, KQL, SPL, Sigma; handled by `field-guides/guide-page.js`) to guides written in more than one. Per-guide `icons` and `references` in `guides.json` drive the card and header icon strips and the Official references panel and per-guide provider themes (`theme` in `guides.json`, colours in `field-guides/field-guides.css`). |
| `build-talks.mjs` | The Talks hub (`talks/index.html`) and talk pages (`talks/<slug>/index.html`) from `talks/content/<slug>.json` and the slide data. Validates that every slide image and the PDF exist. |
| `build-cpts.mjs` | The single CPTS tool-grid page (`cpts/index.html`): tool tiles grouped into three stages (Pre Compromise, Post Compromise Elevation, Miscellaneous), with a search that doubles as a port filter and a target-OS tag per tile. Also its Ctrl+K entries (`cpts/index.json`: arsenal + one per stage + one per tool) and the homepage stage cards between the `cpts:` markers. Source is `cpts/content/stages.json` (the three stages) + `cpts/content/tools/<slug>.md` (frontmatter `stages:` places the tool, `targets:` tags its OS). Validates each note's stage and target values. |
| `build-breakpoint.mjs` | Breakpoint, the coding game: the game page (`breakpoint/index.html`), the field manual (`breakpoint/manual/index.html`), one level file per track (`breakpoint/levels/<track>.json`, with every case's expected output worked out by running the level's reference solution through the game's own engine), the Ctrl+K entries (`breakpoint/index.json`) and the homepage track cards between the `breakpoint:` markers. Source is `breakpoint/content/levels/<track>.md` (format documented in `lib/breakpoint-levels.mjs`) and `breakpoint/content/manual.md`. Fails if a solution does not pass its own checks or a level's `read:` names a missing manual section. `node tests/breakpoint/run.mjs` also checks every starter fails. |
| `build-content-index.mjs` | Writeups index, `feed.xml`, `sitemap.xml`. Pulls the writeups themselves from the `CTF-Writeups` repo. Also runs on a 6-hour cron (`content-index.yml`). |
| `sync-public-shell.mjs` | Restamps the shared header/footer across the hand-written public pages. |

## Verifiers (CI-wired, read-only)

| Script | Purpose |
|---|---|
| `check-page-weight.mjs` | Advisory static-payload budgets for key routes (non-blocking CI job). |
| `check-field-guides.mjs` | Field guide review: lists guides whose `verified` date is over 180 days old (or due within a month) and checks every `references` link. Writes a Markdown report; the weekly `field-guide-review.yml` workflow opens or updates a `field-guide-review` issue when a guide is due or a link is broken. |

## Shared libraries (`lib/`)

`site-shell.mjs` — nav/footer/brand mark markup, imported by the builders. Not run directly.

`breakpoint-levels.mjs` — parses Breakpoint's level markdown and solves each level with `breakpoint/engine/check.js`; used by `build-breakpoint.mjs` and `tests/breakpoint/run.mjs`.

## Release tooling

| Script | Purpose |
|---|---|
| `cache-bust.ps1` | Stamps `?v=<git short SHA>` tokens across HTML. **Release-only** — running it mid-change corrupts hand-authored non-SHA tokens. See `CLAUDE.md`. |

## One-off asset generators (Python/Pillow, run manually, output committed)

| Script | Output |
|---|---|
| `build-og-card.py` | The one site-wide social preview card (`src/social-preview.png`): the homepage hero, the dither field behind the "Paracausal Telemetry." title. Every page's `og:image` points at it (`lib/share-image.mjs` hashes it into the URL). |
| `build-heatmap-photos.py` | Operation Heatmap photo pack (`activity/footprint/photos/*.jpg` + zip). Keeps each photo's EXIF byte-for-byte. Needs Windows fonts. |
| `build-webfonts.py` | Self-hosted subset webfonts (`src/fonts/`, referenced from `styles.css`). |
| `build-observer-wordmark-font.py` | Observer wordmark font (referenced from `observer/observer.css`). |
| `fetch-writeup-meta.py` | Room/machine details for writeup info cards (`writeups/meta/`), from each writeup's `url`: Hack The Box via its v4 API (`HTB_APP_TOKEN`); TryHackMe over plain HTTP, which its bot protection usually refuses from CI, so refresh TryHackMe locally with `--browser` (an ordinary headless browser session, no masking) and commit. Refreshes after 7 days; never fatal. `--probe machine:<Name>` prints one HTB parse without saving (the *Check Hack The Box token* workflow runs it). Run between two passes of `build-content-index.mjs` (the content-index workflow does). |
| `refresh-thm-meta.ps1` | Windows scheduled task (hourly, while logged on) that pushes new TryHackMe details from this PC. Under `%USERPROFILE%\.paracausal-meta-refresh` it keeps `bin\` (copies of itself and `fetch-writeup-meta.py`, taken by `-Register`) and `repo\` (a clone reset to main each run, used only as data, so nothing that lands on main runs locally). Runs the fetch with `--browser` and pushes any new `writeups/meta/thm/` files to main, which starts the content-index workflow. Re-run `-Register` from a reviewed checkout after either script changes. Pushes with a fine-grained token saved by `-SetToken` (DPAPI), else the GitHub CLI login. Log: `refresh.log` beside the clone. |
| `fetch-writeup-images.py` | Copies the images writeups embed onto the site as WebP, beside each page (the CSP only allows same-origin images), from `writeups/meta/writeup-images.json`, which `build-content-index.mjs` writes. Only missing files are fetched; a WebP that already fits is copied as-is. Run by the content-index workflow after the page pass; never fatal. |
| `fetch-thm-profile.py` | Saves the public TryHackMe profile JSON for the profile chips: plain HTTP, or `--browser` locally (ordinary session, no masking). Then `node scripts/update-profiles.mjs --fetch --thm-file <file>` and commit. |
| `build-talk-slides.py` | A talk's slide images (1600/800/320px WebP), per-slide text (`slides.json`) and a lighter download PDF, from the exported deck: `python scripts/build-talk-slides.py deck.pdf <slug>`, then run `build-talks.mjs`. Needs PyMuPDF and Pillow. |
