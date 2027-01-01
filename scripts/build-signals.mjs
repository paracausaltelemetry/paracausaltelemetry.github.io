import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLES } from "../signals/make.js";
import { ANSWERS, ASKS, MARKS, STATIONS, onScale } from "../signals/stations.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Invisible signals (/signals/): what everything without a wire is saying, who can hear it,
 * and who can join in. A dial to slide from a door badge to a satellite, what you give away
 * on the way to work, a GPS receiver that can be jammed or faked, and a reader for messages
 * from aircraft, ships, Bluetooth and Wi-Fi. signals/stations.js, carry.js, gps.js, make.js
 * and read.js hold the rules and the words: none of them has a page, so the tests can check
 * them. signals-page.js draws. This writes signals/index.html and signals/index.json, the
 * Ctrl+K entries. Run `node scripts/build-signals.mjs`; CI runs it with --check and fails if
 * the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "sg11"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["dial", "The dial"], ["carry", "What you give away"], ["gps", "Jammed or faked"], ["read", "Read one"]];
const FIRST = STATIONS[0];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="sg-view" data-view="${id}" aria-labelledby="sg-title-${id}" hidden>
            <h2 class="visually-hidden" id="sg-title-${id}">${title}</h2>
            ${inside}
          </section>`;

const VIEWS = [
  view("dial", "The dial", `<div class="sg-read"><p data-part="hz">125 kHz</p><p>One wave is <b data-part="wave">2.4 km</b> long</p></div>
            <div class="sg-dial">
              <div class="sg-names" data-part="names" aria-hidden="true"></div>
              <div class="sg-screen" data-part="screen" role="slider" tabindex="0" aria-label="Radio dial. Arrow keys go from one stop to the next" aria-valuemin="1" aria-valuemax="${STATIONS.length}" aria-valuenow="1" aria-valuetext="${esc(FIRST.name)}">
                <canvas data-part="canvas" aria-hidden="true"></canvas>
                <p class="sg-nothing" data-part="hidden" hidden>It is here, far below the noise</p>
              </div>
              <i aria-hidden="true"></i>
            </div>
            <div class="sg-scale" data-part="scale" aria-hidden="true">${MARKS.map(([name, hz]) => `<span style="left:${(onScale(hz) * 100).toFixed(2)}%">${name}</span>`).join("")}<b data-part="mark"></b></div>
            <p class="sg-moves"><button type="button" data-part="back">Back</button><button type="button" data-part="next">Next</button><span data-part="count"></span><span class="sg-hint">Drag the dial to tune it</span><button type="button" data-part="hold">Hold still</button></p>
            <div class="sg-stop">
              <div class="sg-about-it">
                <div aria-live="polite"><h3 data-part="name">${esc(FIRST.name)}</h3><p data-part="what">${esc(FIRST.what)}</p></div>
                <dl class="sg-facts"><div><dt>Where it is</dt><dd data-part="wide"></dd></div><div><dt>How far it goes</dt><dd data-part="reach"></dd></div></dl>
                <h4>What is in the air</h4>
                <ul class="sg-says" data-part="says"></ul>
              </div>
              <div>
                <h3 class="visually-hidden">What a stranger can do</h3>
                <dl class="sg-asks" data-part="asks"></dl>
              </div>
            </div>`),
  view("carry", "What you give away", `<div class="sg-acts">
              <div><h3>What do you have on you?</h3><div data-part="things" role="group" aria-label="What you have on you"></div></div>
              <div><h3>What kind of listener?</h3><div data-part="ears" role="group" aria-label="What kind of listener"></div></div>
            </div>
            <div class="sg-walk">
              <p class="sg-end" data-part="sum" role="status"></p>
              <div class="sg-places"><div>At the station<span>8:40</span></div><div>By the office<span>9:15</span></div></div>
              <ul class="sg-rows" data-part="rows"></ul>
            </div>`),
  view("gps", "Jammed or faked", `<div class="sg-states" data-part="states" role="group" aria-label="What is happening to GPS"></div>
            <div class="sg-set">
              <p data-part="about"></p>
              <div class="sg-slider" data-part="slider" hidden><label for="sg-slide"><span data-part="asks"></span><b data-part="told"></b></label><input type="range" id="sg-slide" data-part="slide" min="0" max="8" step="1" value="0"></div>
            </div>
            <div class="sg-gps">
              <div>
                <canvas class="sg-map" data-part="map" role="img" aria-label="A made-up town, with your parked car and where GPS says that it is"></canvas>
                <div class="sg-fix" role="status"><p class="sg-end" data-part="verdict"><span data-part="title"></span></p><p data-part="words"></p></div>
              </div>
              <div>
                <ul class="sg-hills" data-part="hills" aria-label="What the receiver hears from each satellite"></ul>
                <div class="sg-tells"><h3>What could tell you</h3><dl data-part="signs"></dl></div>
              </div>
              <p class="sg-point">This is a real receiver, though a small one. It runs in your browser, on the codes that GPS satellites really send, at the strength they really arrive. The one in your phone uses more satellites and more tricks, so a jammer has to come closer, but it loses its place in the same way.</p>
            </div>`),
  view("read", "Read one", `<div class="sg-pick">
              <div class="sg-field"><label for="sg-which">Message</label><select id="sg-which" data-part="which">${Object.entries(EXAMPLES).map(([id, [name]]) => `<option value="${id}">${esc(name)}</option>`).join("")}<option value="own">Your own</option></select></div>
              <button type="button" class="sg-button" data-part="paste">Paste your own</button>
            </div>
            <div class="sg-own" data-part="own" hidden><label for="sg-typed">From an aircraft (ADS-B), a ship (AIS), Bluetooth or Wi-Fi. It stays in this browser</label><textarea id="sg-typed" data-part="typed" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <p class="sg-note" data-part="note" role="status" hidden></p>
            <div class="sg-open" data-part="reading">
              <h3 data-part="what">A message</h3>
              <p class="sg-text" data-part="text"></p>
              <div class="sg-two">
                <div><h3>What it says</h3><ul class="sg-parts sg-notes" data-part="parts"></ul></div>
                <div><h3>Worth noticing</h3><ul class="sg-notes" data-part="notes"></ul></div>
              </div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const answer = (one) => `<i class="is-${one}">${ANSWERS[one]}</i>`;
const ALL = STATIONS.map((one) => [`<a href="/signals/#dial-${one.id}">${esc(one.name)}</a>`, ...Object.keys(ASKS).map((ask) => answer(one[ask][0])), esc(one.stops)]);
const DO = [
  ["Turn off 2G on your phone", "It is the way in for fake masts.", "Android: in the settings for your SIM. iPhone: Lockdown Mode does it."],
  ["Take your name off things", "Headphones, a phone's hotspot and a home network all call their names out.", "Give each one a plain name."],
  ["Try the handle", "Somebody may have drowned out the key, so the car never heard it.", "Watch the lights, then pull the handle. At home, keep a keyless key in a pouch that blocks radio."],
  ["Replace old door badges", "A 125 kHz badge can be copied in a moment.", "Cards and readers that prove they hold a key, such as DESFire. Turn the old kind off afterwards, as a reader that takes both goes on taking it."],
  ["Move work Wi-Fi to WPA3", "A made-up goodbye no longer throws people off.", "Where older devices cannot, turn on protected management frames as far as they allow."],
  ["Encrypt before the dish, the mast and the pager", "Nobody else will do it for you, and you will not be told.", "Ask each supplier in writing what is encrypted, and from where to where."],
  ["Never trust one clock or one map", "Phone networks, banks and power companies take the time from GPS.", `A second source of time that does not come from space. See ${observer("service-ntp", "NTP")}.`]
];
const WATCH = [
  ["Two networks with your name on, and one of them is new", "Somebody may be running a fake one.", `${observer("attack-evil-twin", "Evil twin")} and ${observer("attack-rogue-access-point", "rogue access point")}`],
  ["Everybody drops off the Wi-Fi at once, again and again", "Made-up goodbyes, or a jammer.", observer("attack-wi-fi-deauthentication", "Wi-Fi deauthentication")],
  ["A laptop that remembers a network it should never have joined", "It will join it again by itself.", observer("artefact-wi-fi-profiles", "Wi-Fi profiles")],
  ["Clocks that jump, or places that no van could reach in the time", "GPS is being jammed or faked nearby.", `${observer("service-ntp", "NTP")}, and <a href="/space-desk/#gps">twenty ships at an airport</a>`]
];
const GOV = "https://www.gov.uk/government", MODES = "https://mode-s.org/1090mhz/content/ads-b", APPLE = "https://support.apple.com/en-gb";
const SOURCES = [
  ["Old door badges (ICT)", "https://ict.co/blog/the-125khz-proximity-card-dilemma"], ["Copying a badge (Krebs on Security)", "https://krebsonsecurity.com/2014/08/how-secure-is-your-security-badge/"], ["Passing a newer badge on", "https://eprint.iacr.org/2023/450"], ["NFC, and how far it goes", "https://nfc-forum.org/learn/nfc-technology/"], ["Bank cards (EMVCo)", "https://www.emvco.com/knowledge-hub/what-is-emv-chip/"], ["Chips in passports", "https://ar5iv.labs.arxiv.org/html/0801.3930"],
  ["Hospital pagers (TechCrunch, 2019)", "https://techcrunch.com/2019/10/30/nhs-pagers-medical-health-data/"], ["Transplant details by pager (2026)", "https://www.computing.co.uk/news/2026/security/nhs-admits-patient-data-breach-via-pager"], ["Where UK pagers are on the dial", "https://www.legislation.gov.uk/uksi/2003/1902/schedule/11/part/1/2003-07-25"],
  ["How AIS works (US Coast Guard)", "https://www.navcen.uscg.gov/how-ais-works"], ["AIS messages, field by field", "https://gpsd.gitlab.io/gpsd/AIVDM.html"], ["Ships on the web (IMO)", "https://www.imo.org/en/OurWork/Safety/Pages/AIS.aspx"], ["Ships that were not there", "https://globalfishingwatch.org/data/analysis-reveals-false-vessel-tracks/"], ["What is wrong with AIS (Trend Micro)", "https://www.trendmicro.com/vinfo/us/security/news/cybercrime-and-digital-threats/a-security-evaluation-of-ais"],
  ["TETRA:BURST (Midnight Blue)", "https://www.midnightblue.nl/tetraburst"], ["TETRA, end to end (2025)", "https://www.midnightblue.nl/research/2tetra2burst"],
  ["Tyres that can be followed (2010)", "https://www.usenix.org/conference/usenixsecurity10/security-and-privacy-vulnerabilities-car-wireless-networks-tire-pressure"], ["Copying a car key (2016)", "https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/garcia"], ["Passing a keyless key on (2010)", "https://eprint.iacr.org/2010/332"], ["Bands that car keys use (rtl_433)", "https://github.com/merbanan/rtl_433"], ["Keys that measure distance (FiRa)", "https://www.firaconsortium.org/discover/how-uwb-works"], ["Which bands those use (Car Connectivity Consortium, PDF)", "https://carconnectivity.org/wp-content/uploads/2022/12/CCC-UWB-Spectrum-Regulatory-Position_v2025-R2.pdf"], ["Fooling one (Ghost Peak, 2022)", "https://www.usenix.org/conference/usenixsecurity22/presentation/leu"], ["Pouches for car keys (Lichfield council)", "https://www.lichfielddc.gov.uk/community/stop-car-theft-resources/2"],
  ["Fake masts that send texts (Google)", "https://security.googleblog.com/2024/08/keeping-your-android-device-safe-from.html"], ["Turning 2G off (Android)", "https://source.android.com/docs/security/features/cellular-security/disable-2g"], ["Lockdown Mode (Apple)", `${APPLE}/105120`], ["Your number on 4G and 5G", "https://ar5iv.labs.arxiv.org/html/1811.02293"],
  ["ADS-B, in and out (FAA)", "https://www.faa.gov/air_traffic/technology/equipadsb/capabilities/ins_outs"], ["Messages from aircraft (mode-s.org)", `${MODES}/1-basics.html`], ["An aircraft's place, in two halves", `${MODES}/3-airborne-position.html`], ["How safe ADS-B is", "https://arxiv.org/abs/1307.3664"],
  ["The codes that GPS sends (ESA)", "https://gssc.esa.int/navipedia/index.php/GPS_Signal_Plan"], ["How a receiver matches them (ESA)", "https://gssc.esa.int/navipedia/index.php/Correlators"], ["Who takes the time from GPS (GPS.gov)", "https://archive.gps.gov/applications/timing/"], ["GPS jamming and the law (GPS.gov)", "https://archive.gps.gov/spectrum/jamming/"], ["A van and an airport (Volpe)", "https://www.volpe.dot.gov/news/small-jammers-present-big-problems-gps"], ["Small jammers (Septentrio)", "https://www.septentrio.com/en/insights/chirp-jammer-gps-hit-and-run"], ["Stronger ones (Keysight, PDF)", "https://www.keysight.com/content/dam/keysight/en/doc/gate/white-papers/GNSS-Jamming.pdf"], ["Jamming and faking near aircraft (EASA)", "https://www.easa.europa.eu/en/domains/air-operations/global-navigation-satellite-system-outages-and-alterations"], ["Signed messages from Galileo", "https://www.euspa.europa.eu/newsroom-events/news/testing-operations-galileo-osnma-service-now-available-users"],
  ["Bluetooth: how it changes its address", "https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-54/out/en/host/generic-access-profile.html"], ["Bluetooth bands and channels", "https://www.bluetooth.com/learn-about-bluetooth/tech-overview/"], ["Headphones followed round Oslo (2021)", "https://www.codastory.com/authoritarian-tech/bluetooth-tracking/"], ["Tags that say they are away (IETF)", "https://datatracker.ietf.org/doc/html/draft-ietf-dult-accessory-protocol"], ["If a tag is following you (Apple)", `${APPLE}/119874`], ["How Find My stays private (Apple)", "https://support.apple.com/guide/security/find-my-security-sec6cbc80fd0/web"],
  ["Made-up Wi-Fi addresses (Apple)", `${APPLE}/102509`], ["Made-up Wi-Fi addresses (Android)", "https://source.android.com/docs/core/connect/wifi-mac-randomization-behavior"], ["Made-up Wi-Fi addresses (Windows)", "https://support.microsoft.com/en-us/windows/how-to-use-random-hardware-addresses-in-windows-ac58de34-35fc-31ff-c650-823fc48eb1bc"], ["WPA3 and signed goodbyes (Wi-Fi Alliance)", "https://www.wi-fi.org/discover-wi-fi/security"],
  ["Satellites in the clear (San Diego, 2025)", "https://satcom.sysnet.ucsd.edu/"], ["War films on a children's channel (2024)", "https://www.swissinfo.ch/eng/russian-spoofing-sends-war-scenes-to-kids-channel-in-europe/79942178"], ["Satellite bands (ESA)", "https://www.esa.int/Applications/Connectivity_and_Secure_Communications/Satellite_frequency_bands"],
  ["Listening to other people's messages (UK law)", "https://www.legislation.gov.uk/ukpga/2006/36/section/48"], ["Jamming (UK law)", "https://www.legislation.gov.uk/ukpga/2006/36/section/68"], ["Jammers (Ofcom)", "https://www.ofcom.org.uk/spectrum/radio-equipment/radio-spectrum-and-the-law"], ["Tools for stealing cars (UK, 2026)", `${GOV}/publications/crime-and-policing-act-2026-factsheets/crime-and-policing-act-2026-serious-crime-factsheet`]
];

const url = `${SITE}/signals/`;
const description = "Slide a radio dial from a door badge to a satellite and see what each signal gives away, who can follow it or fake it, and what jamming does to GPS.";
const heading = "Invisible signals: what your phone, car and badge give away";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Invisible signals", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows) => `<table class="sg-table"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one, k) => `<td${one.startsWith("<i ") ? ` data-head="${heads[k + 1]}"` : ""}>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${heading} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${heading}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />
    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="/signals/signals.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#signals">Skip to the signals</a>
    <div class="page-shell">
      ${renderHeader({ label: "Invisible signals", current: "" })}
      <main class="sg-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Invisible signals</span></nav>
        <div class="sg" id="signals">
          <header class="sg-intro">
            <h1>Invisible signals<span class="signal-stop">.</span></h1>
            <p>Everything without a wire is talking. Slide through the air around you, and see what is said, who can hear it, and who else can join in.</p>
          </header>
          <nav class="sg-tabs" aria-label="Invisible signals">${TABS.map(([id, name]) => `<a href="/signals/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="sg-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="sg-about" aria-labelledby="sg-all">
          <h2 id="sg-all">What can a stranger do?</h2>
          ${table(["Signal", "Read it", "Follow you by it", "Fake it", "What helps"], ALL)}
        </section>
        <section class="sg-about" aria-labelledby="sg-do">
          <h2 id="sg-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="sg-about" aria-labelledby="sg-watch">
          <h2 id="sg-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="sg-about" aria-labelledby="sg-law">
          <h2 id="sg-law">Listening, jamming and the law</h2>
          <p>In the UK it is a crime to use a radio to find out what is in a message that is not for you, or to pass it on. Using a jammer is a crime too, and so is faking a signal so that it gets in the way of the real one. A law passed in April 2026 adds up to five years in prison for having a device made for stealing cars. Many other countries have laws like these. Look, but keep to what is meant for everybody.</p>
        </section>
        <section class="sg-about" aria-labelledby="sg-private">
          <h2 id="sg-private">Nothing here listens, and nothing is sent</h2>
          <p>This page cannot hear any radio. The dial is drawn from how each signal behaves, and time runs at its own speed for each one. The aircraft, ships, addresses and names are made up. The messages are built the way the real ones are, checks and all, and what you paste is read in this browser and never put in the page's address.</p>
          <details class="sg-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/signals/signals-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Invisible signals", detail, href: `/signals/${id ? `#${id}` : ""}`, terms });
const TERMS = {
  badge: ["rfid", "125 khz", "hid prox", "proximity card", "badge cloning", "access card"], cards: ["nfc", "contactless", "13.56 mhz", "mifare", "desfire", "e-passport", "contactless card"], pagers: ["pager", "pocsag", "flex", "nhs pagers"], ships: ["ais", "ship tracking", "marine traffic", "mmsi", "162 mhz"],
  tetra: ["tetra", "airwave", "police radio", "tetra burst", "tea1"], keys: ["car key", "key fob", "keyless car", "keyless entry", "relay theft", "rolling code", "tpms", "tyre pressure", "433 mhz"], phones: ["imsi catcher", "stingray", "fake base station", "sms blaster", "2g", "imsi", "suci", "cell site simulator"], aircraft: ["ads-b", "adsb", "1090 mhz", "flight tracking", "mode s", "transponder"],
  gps: ["gps", "gnss", "satnav", "galileo", "osnma"], bluetooth: ["bluetooth", "ble", "bluetooth low energy", "airtag", "bluetooth tracking"], wifi: ["wifi", "wi-fi", "wlan", "wpa2", "wpa3", "beacon", "802.11", "ssid"], uwb: ["uwb", "ultra-wideband", "digital key", "car key"], satellites: ["satcom", "vsat", "ku band", "satellite tv", "satellite eavesdropping"]
};
const entries = [
  entry("Invisible signals", "A radio dial from a door badge to a satellite, and what each stop gives away", "", ["invisible signals", "radio", "wireless", "radio spectrum", "spectrum", "rf", "sdr", "software defined radio", "sigint", "frequency"]),
  ...STATIONS.map((one) => entry(`${one.name}, on the dial`, one.wide, `dial-${one.id}`, TERMS[one.id])),
  entry("What you give away on the way to work", "What two listeners hear, and whether they can tell it was you", "carry", ["mac address randomisation", "random mac address", "wireless tracking", "device tracking", "privacy", "headphones", "tag in my bag"]),
  entry("GPS jamming, tried out", "A real receiver, and a jammer that comes closer", "gps-jammed", ["gps jamming", "gps jammer", "jamming", "jammer", "signal to noise", "gnss interference"]),
  entry("GPS spoofing, tried out", "How a fake signal takes over and leads you away", "gps-faked", ["gps spoofing", "spoofing gps", "fake gps", "gnss spoofing", "meaconing"]),
  entry("ADS-B decoder", "Paste an aircraft's message and see what it says", "read-place", ["ads-b decoder", "mode s decoder", "decode ads-b", "cpr", "icao address"]),
  entry("AIS decoder", "Paste a ship's message and see what it says", "read-ship", ["ais decoder", "aivdm", "decode ais", "nmea"]),
  entry("Bluetooth and Wi-Fi frame reader", "Paste a hello, a beacon or a goodbye", "read-network", ["beacon frame", "deauth frame", "ble advertisement", "advertising packet", "802.11 frame", "decode beacon"])
];

let stale = false;
for (const [file, content] of [["signals/index.html", page], ["signals/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-signals.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Invisible signals: ${STATIONS.length} stops on the dial, ${Object.keys(EXAMPLES).length} messages to read${CHECK ? ", up to date" : ""}`);
