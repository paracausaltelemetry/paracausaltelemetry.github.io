# Scripts

Each script documents its own options at the top of the file.

## Builders

Run after editing the source. CI runs them with `--check`.

- `build-threat-actors.mjs`: threat actor dossiers
- `build-links.mjs`: Links page
- `build-field-guides.mjs`: field guides
- `build-talks.mjs`: Talks hub and talk pages
- `build-cpts.mjs`: CPTS page and homepage stage cards
- `build-breakpoint.mjs`: Breakpoint game, manual, levels and ports bingo (then run `node tests/breakpoint/run.mjs`)
- `build-ports.mjs`: Observer's port pages, from `observer/content/ports.md` (then run `build-observer-index.mjs` and `build-internet-weather.mjs`)
- `build-observer-pages.mjs`: Observer's attack, service, artefact, tool and log pages, from `observer/content/` (then run `build-ports.mjs` and `build-observer-index.mjs`)
- `build-observer-events.mjs`: Observer's Windows and Sysmon event pages, from `observer/content/events/` (then run `build-observer-pages.mjs`, `build-ports.mjs` and `build-observer-index.mjs`)
- `build-event-fields.ps1`: the real field names of each Windows event, read from Windows into `observer/content/events/fields.json` (Windows only, run by hand after adding an event)
- `build-observer-index.mjs`: what Ctrl+K searches of Observer (after changing `observer/data/catalog.json`)
- `build-outbreaks.mjs`: Outbreaks, the malware museum (then run `node tests/outbreaks/run.mjs`)
- `build-bitboard.mjs`: Bitboard, the longest match and five converters (then run `node tests/bitboard/run.mjs`)
- `build-packets.mjs`: Packets, an essay on what the length of a page gives away, and two tools (then run `node tests/packets/run.mjs`)
- `build-certificates.mjs`: Certificates, an essay on who still accepts a cancelled one, and a certificate reader (then run `node tests/certificates/run.mjs`)
- `build-quantum.mjs`: Quantum, an essay on what trying every answer at once can and cannot do (then run `node tests/quantum/run.mjs`)
- `build-linux.mjs`: Inside Linux, one small server opened up (then run `node tests/linux/run.mjs`)
- `build-windows.mjs`: Inside Windows, one office computer opened up (then run `node tests/windows/run.mjs`)
- `build-signing-in.mjs`: Signing in, what each way sends and what a thief gets (then run `node tests/signing-in/run.mjs`)
- `build-signals.mjs`: Invisible signals, what everything without a wire is saying (then run `node tests/signals/run.mjs`)
- `build-vms-and-containers.mjs`: VMs and containers, what keeps two apps apart on one computer (then run `node tests/vms-and-containers/run.mjs`)
- `build-active-directory.mjs`: Active Directory, who controls what in a company (then run `node tests/active-directory/run.mjs`)
- `build-dns.mjs`: DNS, who can answer for a name (then run `node tests/dns/run.mjs`)
- `measure-dns.mjs`: measures the names on the DNS page again (by hand, then read its text through)
- `build-cloud.mjs`: the cloud, what a star in a policy lets in (then run `node tests/cloud/run.mjs`)
- `measure-cloud.py <folder>`: counts again what Amazon's own policies allow (by hand, then read the page's text through)
- `measure-keys.mjs`: asks 113 well-known sites again how they agree a key, for Quantum (by hand, then read the page's text through)
- `measure-lengths.py <folder>`: weighs every page on nhs.uk again for Packets, with `measure-line.mjs` for what shows on the line (by hand, then read the page's text through)
- `measure-revoked.py <folder>`: opens every cancelled test certificate again with six programs for Certificates (by hand, on Windows, then read the page's text through)
- `measure-routes.py <folder>`: counts every route on the internet again for Bitboard (by hand, then read the page's text through)
- `build-web-pages.mjs`: how a web page works, from its files to what a stranger's script could reach (then run `node tests/web-pages/run.mjs`)
- `build-space-desk.mjs`: Space desk, the live satellites (then run `node tests/space-desk/run.mjs`)
- `build-internet-weather.mjs`: Internet weather, the live map (then run `node tests/internet-weather/run.mjs`)
- `build-watchfloor.mjs`: which pages mention each CVE, for Watchfloor (after changing a writeup, guide or dossier)
- `build-content-index.mjs`: writeups, `feed.xml` and `sitemap.xml` (also every 6 hours). Summaries and attack paths come from `writeups/meta/notes.json`
- `update-profiles.mjs`: profile cards on the Writeups page (`--fetch` runs daily)
- `sync-public-shell.mjs`: header and footer on hand-written pages

## Outside data

- `fetch-watchfloor.mjs [folder] [--scores]`: Watchfloor's lists (every three hours, by `watchfloor.yml`)
- `fetch-space-desk.mjs <folder>`: Space desk's satellites (twice a day, by `space-desk.yml`), and with `--owners` who owns them (once a week). Asks CelesTrak once and never retries: do not run it in a loop.
- `fetch-internet-weather.mjs <folder>`: outages, attacks, hijacks and scans (every hour, by `internet-weather.yml`). Needs a Cloudflare Radar key in `RADAR_TOKEN`

## Checks

- `check-page-weight.mjs`: page size budgets (advisory)
- `check-links.mjs`: reads the link checker's report, so dead links fail and busy sites only warn
- `check-field-guides.mjs`: guides due a review and broken references (weekly)

## Release only

- `cache-bust.ps1`: stamps `?v=` tokens. Never run it mid-change.

## Run by hand, commit the output

- `build-og-card.py`: social preview card
- `build-hero-signal.py`: homepage emblem
- `build-webfonts.py`, `build-observer-wordmark-font.py`: fonts
- `build-heatmap-photos.py`: Operation Heatmap photos
- `build-flags.py <folder of SVGs>`: Space desk's flags
- `build-land.mjs <geojson>`: the land on Space desk's globe
- `build-launcher-town.mjs`: the made-up street map on the launcher's Operation Heatmap tile
- `build-weather-map.mjs <geojson>`: the countries on Internet weather's map
- `build-talk-slides.py`: slide images and PDF from a deck
- `fetch-writeup-meta.py`: room and machine details (`--browser` for TryHackMe)
- `fetch-writeup-images.py`: writeup images as WebP
- `fetch-thm-profile.py`: TryHackMe profile JSON
- `refresh-thm-meta.ps1`: hourly Windows task that pushes TryHackMe details. Re-run `-Register` after changing it or `fetch-writeup-meta.py`.
