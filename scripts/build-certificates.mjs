import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DAY, LIMITS, count, did, line, unpack, x } from "../certificates/cancelled.js";
import { LIMITS as RULES, open, unpaste } from "../certificates/read.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Certificates (/certificates/): an essay on why a certificate cannot be taken back, round one live
 * figure, and then a certificate reader. measure-revoked.py opened 106 cancelled certificates with six
 * programs and compared 109 lists with Chrome's, into certificates/measured.json. cancelled.js counts
 * and places the lines, and read.js (with der.js) says what a certificate holds: none of them has a
 * page, so the tests can check them. certificates-page.js draws the figure and reader.js the reader.
 * This writes certificates/index.html and index.json, the Ctrl+K entries. Run
 * `node scripts/build-certificates.mjs`; CI runs it with --check and fails if the committed output is
 * stale.
 *
 * The text quotes its own counts, and `must` stops the build when the two no longer agree. After
 * measuring again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const FOLDER = "certificates", SITE = "https://paracausaltelemetry.com", PATH = `/${FOLDER}/`;
const V = "ct16"; // the page's scripts name it too
const file = unpack(JSON.parse(readFileSync(resolve(ROOT, FOLDER, "measured.json"), "utf8")));
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
const n = (many) => many.toLocaleString("en-GB");
// Words in the text that change the figure at the top.
const show = (words, { use, limit, one } = {}) => `<button type="button" class="lapse-see"${use ? ` data-with="${use}"` : ""}${limit === undefined ? "" : ` data-limit="${limit}"`}${one ? " data-one" : ""}>${words}</button>`;

/* ---------- what the text says, held against what was counted ---------- */
const must = (ok, what) => { if (!ok) throw new Error(`certificates: the text says something that the counts do not: ${what}`); };
const of = (program, limit) => count(file, program, limit), pair = (program) => { const { open: o, judged } = of(program); return `${o.length}/${judged}`; };
const chrome = of("chrome"), marks = (program, mark) => file.pages.filter((page) => did(file, page, program) === mark);
must(file.pages.length === 106 && file.asked === 110 && file.measured === "2027-01-01T20:30Z", "106 pages of 110, on 1 January 2027");
must(["chrome", "edge", "firefox", "curl", "python", "node"].map(pair).join(" ") === "76/83 88/93 23/102 1/96 93/93 104/104", `who opened what: ${["chrome", "edge", "firefox", "curl", "python", "node"].map(pair).join(" ")}`);
must(chrome.days === 6417 && of("chrome", 47).days === 1172 && of("chrome", LIMITS[4][0]).days === 91, "6,417 days, 1,172, 91");
const told = file.pages.filter((page) => page.note === "revoked"), keyed = file.pages.filter((page) => page.why === "key");
must(told.length === 5 && keyed.length === 2 && marks("chrome", "r").every((page) => page.note === "revoked" || page.why === "key") && chrome.refused.length === 7, "Chrome's seven: five told, two with a key");
must(marks("edge", "r").length === 5 && marks("edge", "r").every((page) => page.note === "revoked"), "Edge's five told");
const TENTH = Date.parse("2026-12-10T00:00Z"), since = file.pages.filter((page) => page.from >= TENTH), before = file.pages.filter((page) => page.from < TENTH), fox = (pages, mark) => pages.filter((page) => did(file, page, "firefox") === mark).length;
must(fox(before, "r") === 52 && fox(before, "o") === 0 && since.length === 50 && fox(since, "r") === 27 && fox(since, "o") === 23, "Firefox: 52 of the old, 27 and 23 of 50 new");
const slipped = marks("curl", "o")[0]; must(slipped.url === file.slip.url && slipped.note === "good" && new Date(slipped.off).toISOString().startsWith("2026-12-31T09:03") && file.slip.signed === "2026-12-31T00:00Z" && file.slip.until.startsWith("2027-01-06"), "the one that got past curl");
const sent = open(unpaste(readFileSync(resolve(ROOT, FOLDER, "slipped.pem"), "utf8"))[0]); must(sent.from.getTime() === slipped.from && Math.abs(sent.to - slipped.to) < 6e4, "the example is that one");
const { reasons, cancelled } = file.lists, reason = (id) => reasons.find(([one]) => one === id), rest = reasons.filter(([id]) => !["key", "withdrawn"].includes(id));
must(file.lists.count === 109 && cancelled === 336739 && reasons.reduce((sum, one) => sum + one[2], 0) === 12641 && file.chrome.numbers === 376177, "109 lists, 336,739, 12,641 and 376,177");
must(Math.round((reason("key")[2] / reason("key")[1]) * 100) === 77 && reason("")[1] === 50517 && reason("")[2] === 0 && rest.reduce((sum, one) => sum + one[1], 0) === 320298 && rest.reduce((sum, one) => sum + one[2], 0) === 1, "by reason");
const waits = file.pages.map((page) => (page.off - page.from) / DAY); must(waits.filter((days) => days <= 1).length > 53 && Math.max(...waits) < 14 && Math.min(...waits) >= 0, "cancelled soon after they were issued");
must(Math.round(file.chrome.bytes / 1e6) === 7 && Math.round(file.firefox.bytes / 1e6) === 7, "Chrome's list is as big as the main one in Firefox");
must(file.expired.asked === 110 && file.expired.opened === 0, "no program opened one that had run out");
const sites = file.sites.map(([name, from, to]) => ({ name, life: (Date.parse(to) - Date.parse(from)) / DAY, left: (Date.parse(to) - file.now) / DAY })), middle = [...sites].sort((a, b) => a.left - b.left)[(sites.length - 1) / 2];
must(sites.length === 113 && Math.round(middle.left) === 76, `113 sites, 76 days: ${middle.left}`);
must(RULES.map(([from, most]) => `${from} ${most}`).join() === "2020-09-01 398,2026-03-15 200,2027-03-15 100,2029-03-15 47", "the limits");

/* ---------- the drawings ---------- */
const lines = `<svg viewBox="0 0 1000 ${file.pages.length}" preserveAspectRatio="none" aria-hidden="true">${file.pages.map((page, i) => { const { from, past, ahead, now } = line(file, page); return `<g class="is-${did(file, page, "chrome")}"><rect x="${from}" y="${i}.1" width="${past.toFixed(1)}" height=".8"/><rect x="${now}" y="${i}.1" width="${ahead.toFixed(1)}" height=".8"/></g>`; }).join("")}</svg>`;
const MONTHS = [["2026-01-01", "Jan 2026"], ["2026-04-01", "April"], ["2026-07-01", "July"], ["2026-10-01", "October"], ["2027-01-01", ""], ["2027-04-01", "April"], ["2027-07-01", "July"]];
const axis = MONTHS.map(([date, words], i) => `<span style="left:${x(Date.parse(date)) / 10}%"${i % 2 ? ' class="is-extra"' : ""}>${words}</span>`).join("");

const NAMES = { key: "The key was compromised", withdrawn: "It should not have been issued", replaced: "Another one replaced it", "": "No reason given", closed: "No longer in use", changed: "The owner's details changed" };
const known = ["key", "withdrawn", "replaced", "", "closed", "changed"].map((id) => { const [, all, have] = reason(id), share = (have / all) * 100; return `<div><dt>${NAMES[id]}</dt><dd><i style="--share:${share.toFixed(1)}%"></i><span>${n(have)} of ${n(all)}</span></dd></div>`; }).join("\n              ");

// 113 well-known sites: a dot each, by how many days their certificate has left.
const strip = (() => {
  const wide = 720, foot = 150, right = 205, at = (days) => 12 + (days / right) * (wide - 24), stacks = new Map();
  const dots = sites.map((one) => { const bin = Math.floor(one.left / 4), high = stacks.get(bin) ?? 0; stacks.set(bin, high + 1); return `<circle cx="${at(bin * 4 + 2).toFixed(1)}" cy="${foot - 9 - high * 13}" r="5.4"><title>${one.name}: ${Math.round(one.left)} days</title></circle>`; }).join("");
  const mark = (days, words, more) => `<path class="is-limit" d="M${at(days).toFixed(1)} ${foot - 118}V${foot}"/><text x="${(at(days) + (days === 200 ? -6 : 6)).toFixed(1)}" y="${foot - 108}"${days === 200 ? ' text-anchor="end"' : ""}><tspan class="is-name">${words}</tspan><tspan class="is-extra"> ${more}</tspan></text>`;
  return `<svg viewBox="0 0 ${wide} ${foot + 66}" role="img" aria-label="How many days the certificates of 113 well-known sites have left. They run from ${Math.round(sites[0].left)} to ${Math.round(sites.at(-1).left)} days, and the middle one has ${Math.round(middle.left)}.">
              ${mark(47, "47", "from March 2029")}${mark(100, "100", "from March 2027")}${mark(200, "200", "today's limit")}
              <path class="is-grid" d="M0 ${foot}H${wide}"/>${dots}
              ${[0, 50, 100, 150, 200].map((days) => `<text x="${at(days).toFixed(1)}" y="${foot + 9}" class="is-under" text-anchor="${days ? "middle" : "start"}">${days}</text>`).join("")}<text x="${wide / 2}" y="${foot + 38}" class="is-under" text-anchor="middle">Days left on 1 January 2027</text>
            </svg>`;
})();

/* ---------- the page ---------- */
const title = "These certificates have been cancelled. Your browser may open them anyway.";
const description = "We opened 106 web pages whose certificates had been cancelled, with six programs. Chrome let us in to 76 of them. Why nobody can take a certificate back, and what the web is doing instead.";
const url = `${SITE}${PATH}`;
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Certificate revocation and the web's public key infrastructure", datePublished: file.measured.slice(0, 10), author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };
const choose = (id, label, options) => `<label class="visually-hidden" for="${id}">${label}</label><select id="${id}">${options.map(([value, words]) => `<option value="${value}">${words}</option>`).join("")}</select>`;
const WITH = [["chrome", "Chrome"], ["edge", "Edge"], ["firefox", "Firefox"], ["curl", "the curl in Windows"], ["python", "Python"], ["node", "Node.js"]];
const BR = "https://cabforum.org/working-groups/server/baseline-requirements/requirements/", LANGLEY = "https://www.imperialviolet.org/2012/02/05/crlsets.html", CRLITE = "https://hacks.mozilla.org/2025/08/crlite-fast-private-and-comprehensive-certificate-revocation-checking-in-firefox/";

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Certificates: why nobody can take one back | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${esc(title)}" />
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
    <link rel="stylesheet" href="${PATH}certificates.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#essay">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "Certificates", current: "" })}
      <main class="lapse">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Certificates</span></nav>
        <header class="lapse-head">
          <h1>${title}</h1>
          <div>
            <p>A certificate is how your browser knows that it has reached your bank and not somebody in between. It is a file, signed by an authority that the browser trusts, which says that a certain key belongs to a certain name. Keys get stolen, so a certificate can be cancelled. We opened 106 that had been, and Chrome let us in to 76.</p>
            <p class="lapse-when">Measured on 1 January 2027, on one Windows 11 computer, with each program as it comes. Every page here is a test page. All the authorities have to keep one, with a cancelled certificate on it, so that browsers can be checked. Nobody is in danger from any of them.</p>
          </div>
        </header>

        <section class="lapse-live" id="figure" aria-label="106 cancelled certificates, and who still accepts them">
          <div class="lapse-say" aria-live="polite">Open them with <span class="lapse-keep">${choose("with", "Which program to open them with", WITH)}</span> and it lets you in to <b id="crux">76 of the 83</b> that it got as far as judging. <span id="rest">Between them they have ${n(chrome.days)} days left to run.</span></div>
          <p class="lapse-how" id="how"></p>
          <div class="lapse-field">
            <div class="lapse-lines" id="lines" role="slider" tabindex="0" aria-label="The certificates, one line for each, soonest to run out first" aria-valuemin="1" aria-valuemax="${file.pages.length}" aria-valuenow="1" aria-valuetext="None picked">${lines}<i style="left:${x(file.now) / 10}%"></i></div>
            <div class="lapse-axis" aria-hidden="true">${axis}<b style="left:${x(file.now) / 10}%">1 January 2027</b></div>
          </div>
          <div class="lapse-under">
          <p class="lapse-told" id="told">Each line is a certificate, from the day it was issued to the day it runs out. Most were cancelled within a day of being issued, and all of them within a fortnight. Red is how long one would go on being let in. The faintest were turned away for some other reason, and are not counted. Point at one to see whose it is, or press it to keep it.</p>
          <div class="lapse-limit"><label for="limit">The longest that a certificate may last</label><input type="range" id="limit" min="0" max="${LIMITS.length - 1}" value="0" /><p id="much" aria-live="polite"></p></div>
          </div>
          <noscript><p>Changing the program and reading a certificate need JavaScript. The drawing shows what Chrome did, and the text and the charts are all here.</p></noscript>
        </section>

        <article class="lapse-text" id="essay">
          <h2 id="what">What cancelling changes</h2>
          <p>In the certificate itself, nothing. A site hands its certificate over at the start of every visit, and your browser checks the signature, the name and the dates, all of which it can do without asking anybody. Once the authority has signed the file, it is out in the world. Anybody who has copied the key that goes with it can go on handing it over, and it will go on looking exactly as it did on the day it was signed.</p>
          <p>All that the authority can do is tell people. It can put the certificate's number on a signed list that anybody may fetch, called a certificate revocation list or CRL. It can also answer when a program asks about one certificate, which is the Online Certificate Status Protocol, or OCSP. The ${link(BR, "rules that bind the authorities")} are strict about this: if a key has been compromised, they have 24 hours. The same rules have a heading for what the other side must do, "Revocation checking requirement for relying parties", and under it are two words: "No stipulation."</p>
          <p class="lapse-note">A note beneath does say that they should check. Revoking is the proper word for cancelling, a CA is a certificate authority, and relying parties are whoever is shown a certificate, which means you.</p>

          <h2 id="ask">Why not just ask?</h2>
          <p>That was the plan, and one of our six programs still keeps to it. ${show("The curl that comes with Windows", { use: "curl" })} asks the authority every time, and ${link("https://curl.se/docs/manpage.html#--ssl-revoke-best-effort", "gives up if there is no answer")}. Out of 96 cancelled certificates it let in one. Browsers used to ask as well. They stopped, because asking is slow, because it tells the authority which site you are about to visit (the reason that Let's Encrypt gave when it ${link("https://letsencrypt.org/2025/08/06/ocsp-service-has-reached-end-of-life/", "switched its answers off")} in 2025), and because it does not work.</p>
          <p>Consider who a cancelled certificate is any use to. A stolen key is worth nothing until you can also get between somebody and the site, on their Wi-Fi or at their provider, and pretend to be it. But whoever stands between you and the site can usually stand between you and the authority as well, and can simply drop the question. So a browser that carries on when it hears nothing is protected from everybody except the thief. Adam Langley, explaining in 2012 why Chrome would stop asking, said it was ${link(LANGLEY, `"like a seat-belt that snaps when you crash"`)}.</p>
          <p>A browser that stops when it hears nothing would be safe. It would also mean that when one authority's server fails, every site it vouches for goes dark, and that anybody who would like them all to go dark knows which server to attack.</p>
          <p>There is a clever way round both, called stapling: the site fetches the answer itself, signed and dated, and hands it over with the certificate. Five of our pages did that, and so gave themselves away, which is why Chrome and Edge refused them. But such an answer has to last for days, or nobody could keep up with signing them. ${show("One page", { use: "curl", one: true })} was cancelled at 09:03 on 31 December. A day and a half later it was still handing out a note, signed at midnight that morning, which said that all was well and would be until 6 January. That is the one that got past Windows. And these sites are honest. A thief would show you the old note for as long as it lasted, and after that would show you none.</p>

          <h2 id="list">Why not send everybody the list?</h2>
          <p>Because it is enormous. In 2025 ${link(CRLITE, "Mozilla counted")} about three thousand lists, 300 megabytes in all, which named four million certificates and changed all day long. Firefox now gets the whole of it, squeezed by some clever mathematics into a file of 7 megabytes, with a small one on top twice a day. ${show("It did far better than Chrome", { use: "firefox" })}. It refused every one of the 52 it judged that had been issued before 10 December, and 27 of the 50 issued since. The other 23 it let in. Its list can only speak for certificates that its makers have already come across in the public logs, and it seems they had not got to those.</p>
          <p>Chrome's answer is to choose. Its list is for emergencies, with some others besides, ${link("https://www.chromium.org/Home/chromium-security/crlsets/", "Google says")}, and how they are chosen is not public. It is not small, either. Our copy names 376,177 certificates, and takes up as much room as Firefox's main file, because nothing in it is squeezed. So we looked at which ones it has. The 109 lists that our test pages point to name 336,739 certificates, and Chrome's has 12,641 of those. Sort them by the reason that was given for cancelling, and the rule shows itself.</p>
          <figure class="lapse-wide">
            <dl class="lapse-known">
              ${known}
            </dl>
            <figcaption>How many of the certificates on those 109 lists are also on Chrome's, by the reason given for cancelling them.</figcaption>
          </figure>
          <p>That is a reasonable rule. Most certificates are cancelled because a new one has taken over, and refusing the old one helps nobody. Its weakness is that it believes the paperwork. Fifty thousand of these were cancelled with no reason given, which the rules allow, and not one of them is on Chrome's list. Mozilla suspects that some of those owners had a security problem that they did not care to mention. So if a key of yours gets out, "key compromise" is not a box to tick. It is the one thing you can say that Chrome will act on. Of our 106 test certificates, two had it as their reason, and they are the two that Chrome's list knew.</p>

          <h2 id="people">Why so few are cancelled at all</h2>
          <p>So far this supposes that somebody tries. In April 2014 the Heartbleed bug let anybody read the memory of a great many web servers, keys and all. Researchers went through the million busiest sites. Three weeks after the news, ${link("https://ssl-research.ccs.neu.edu/paper/imc14.pdf", "more than 87%")} of the certificates that it had exposed had not been cancelled. In 2020 Let's Encrypt found a mistake in its own checks, which by the rules meant cancelling three million certificates in five days. It ${link("https://community.letsencrypt.org/t/2020-02-29-caa-rechecking-bug/114591", "left more than a million alone")}, because the sites that used them would have broken. In 2024 DigiCert gave its customers a day's notice for ${link("https://bugzilla.mozilla.org/show_bug.cgi?id=1910805", "83,267 certificates")}. One went to court and got an order to stop it, others said that it could not be done, and the day became five.</p>
          <p>It is easy to call that carelessness, and some of it was. But look at who pays. If you cancel, your own site goes dark for certain, tonight. If you do not, there is a chance that somebody else is robbed, and you may never hear of it.</p>

          <h2 id="date">The one thing that everybody checks</h2>
          <p>Each authority also has to keep a page whose certificate has simply run out. We tried all 110 of those, with the same six programs. Not one program opened a single page.</p>
          <p>Browsers do not care more about dates than about theft. The difference is in how the news travels. A cancellation is a message. It is sent separately, it can be lost or held up, and when it does not arrive the silence looks exactly like good news. A date is inside the certificate, under the authority's signature, so it is delivered by the very person who would rather you did not know. Permission that has to be taken back needs somebody to be told. Permission that runs out needs nothing to happen at all.</p>
          <p>Ron Rivest, the R in RSA, ${link("https://people.csail.mit.edu/rivest/pubs/Riv98b.pdf", "argued this in 1998")}: do away with the lists, and let the proof that a certificate is still good be that it is a recent one. It has taken the web most of thirty years to come round. The longest that a certificate may last was 398 days until March 2026. It is 200 now, 100 from March 2027, and 47 from 2029, and the rules no longer ask for a certificate that lasts a week or less to be cancelled at all. ${show("Bring the limit down to 47 days", { use: "chrome", limit: 3 })} in the drawing at the top, or ${show("down to six", { use: "chrome", limit: 4 })}, and the red drains out of it, although Chrome knows no more than it did before.</p>
          <p>Real sites have further to go. We looked at the certificates of 113 that you will have heard of, on the same day.</p>
          <figure class="lapse-wide lapse-chart">
            ${strip}
            <figcaption>Each dot is a site. The middle one had 76 days left. Had its key been stolen that morning, and the certificate cancelled by lunch with no reason given, Chrome would most likely have gone on accepting it until the middle of March.</figcaption>
          </figure>

          <h2 id="cost">What a date costs</h2>
          <p>A date cannot tell whether anybody meant it. On 6 December 2018 a certificate buried in Ericsson's software ran out, and it ${link("https://www.ofcom.org.uk/siteassets/resources/documents/about-ofcom/bulletins/enforcement-bulletin/all-cases/cw_01235/decision-to-conclude-investigation---o2-network-outage", "hit all 25 million of O2's customers")} for almost 23 hours. In 2020 Microsoft ${link("https://www.theverge.com/2020/2/3/21120248/microsoft-teams-down-outage-certificate-issue-status", "forgot one")}, and Teams was down for nearly three. No person can renew every certificate they own every few weeks, so a program has to. That program can then get a certificate in your name at any hour of the night, which makes it the next thing worth stealing.</p>
          <p>It also moves a power. To cancel a certificate an authority has to do something, on the record, to a site that may take it to court, and then Chrome will usually take no notice. To let one lapse it need only do nothing, and on the day that it runs out every browser in the world obeys. In June 2026 GlobalSign ${link("https://news.risky.biz/risky-bulletin-sanctions-force-cas-to-revoke-tls-certs-in-iran-russia/", "cancelled the certificates of Russian customers")} because of American sanctions. Whatever you think of that, it was an act, and it could be seen. With certificates that last six days there would be nothing to cancel. The web is giving up a switch that hardly worked for one that always does, and it has not talked much about whose hand is on it.</p>

          <h2 id="do">If you run a site</h2>
          <p>Let a program renew your certificates, and go as short as you can while it is still your choice. Find out where all of them are, because the one that caught O2 was inside somebody else's software. If a key gets out, put a new certificate in place first, then cancel the old one, and say why.</p>

          <h2 class="lapse-part" id="read">Read a certificate</h2>
          <p>Anybody may look at a certificate, and most of what this page says is written inside. Here is the one that got past Windows. You can paste one of your own in its place.</p>
          <div class="lapse-wide lapse-tool" id="read-tool">
            <div class="lapse-say">Read <span class="lapse-keep">${choose("read-which", "Which certificate to read", [["slipped", "the one that got past Windows"], ["own", "one that I paste"]])}.</span></div>
            <div class="lapse-own" id="read-paste" hidden><label for="read-text">Paste it here. It is read in this browser, and is not sent anywhere.</label><textarea id="read-text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="-----BEGIN CERTIFICATE-----"></textarea></div>
            <p class="lapse-dim" id="read-note" role="status" hidden></p>
            <div id="read-out"></div>
          </div>

          <h2 id="left-out">What this leaves out</h2>
          <ul class="lapse-end lapse-wide">
            <li><b>Real thefts.</b> Nearly all of these were cancelled for dull reasons or for none, which is the kind that Chrome means to leave out. So 76 of 83 is how it treats an ordinary cancellation, and not a theft. In an emergency Google can also block a certificate, or a whole authority, for everybody, as ${link("https://security.googleblog.com/2011/08/update-on-attempted-man-in-middle.html", "it did with DigiNotar in 2011")}.</li>
            <li><b>Other programs.</b> These were ${file.programs.slice(0, -1).map(([, name]) => name.split(",")[0]).join(", ")} and ${file.programs.at(-1)[1]}. We did not try Safari, or anything on a phone. Edge's list had not been renewed for ten weeks when it arrived, and we do not know why.</li>
            <li><b>Refused for other reasons.</b> The programs do not all trust the same authorities. Where one turned a page away for that, or for a name that did not match, it is not counted for it or against it.</li>
            <li><b>Four pages.</b> ${link("https://wiki.mozilla.org/CA/Included_Certificates", "Mozilla's list of the authorities it trusts")} names 110 of these test pages. One could not be reached, and for three we could not confirm that the certificate had been cancelled.</li>
            <li><b>Time.</b> This was one evening. The lists change twice a day and the test pages are renewed, so yours may well give another answer. Every line in the drawing has a link, to try it.</li>
            <li><b>Who did it first.</b> ${link("https://www.ccs.neu.edu/home/cbw/static/pdf/liu-imc15.pdf", "Researchers tested 30 pairs of browser and system")} like this in 2015, and found that browsers often did not look at all, and that none on a phone did.</li>
            <li><b>Whose addresses they are.</b> Mozilla keeps its list in the ${link("https://www.ccadb.org/rootstores/usage", "Common CA Database")}, which is where the names and addresses of the test pages come from. What the programs did with them is ours. The ${link(`${PATH}licences.txt`, "licence")} is beside the data.</li>
          </ul>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}certificates-page.js?v=${V}"></script>
  </body>
</html>
`;
if (/[\u2013\u2014]/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) throw new Error("certificates: there is a dash in the text.");

const entry = (label, detail, id, terms) => ({ label, type: "Certificates", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Certificates", `${title} 106 of them, tried with six programs, and then a certificate reader`, "", ["certificates", "certificate", "pki", "public key infrastructure", "ssl certificate", "tls certificate", "x.509", "x509", "certificate authority", "ca"]),
  entry("Revoked certificates, and who still accepts them", "Chrome, Edge, Firefox, curl, Python and Node.js, each tried with 106", "figure", ["revoked certificate", "revocation", "certificate revocation", "err_cert_revoked", "cancelled certificate"]),
  entry("OCSP, and why browsers stopped asking", "The question that a thief can drop, and the note that goes stale", "ask", ["ocsp", "online certificate status protocol", "ocsp stapling", "stapling", "soft fail", "must-staple", "curl revocation"]),
  entry("CRLs, CRLSets and CRLite", "How Chrome and Firefox are told, and which cancellations Chrome knows", "list", ["crl", "certificate revocation list", "crlset", "crlite", "key compromise", "revocation reason"]),
  entry("How long a certificate may last", "398 days, then 200, 100 and 47, and what that is for", "date", ["certificate lifetime", "47 days", "47 day certificates", "200 days", "short-lived certificate", "expired certificate", "err_cert_date_invalid", "certificate validity period"]),
  entry("What an expired certificate can take down", "O2 in 2018, Teams in 2020, and who decides that one lapses", "cost", ["certificate outage", "expired certificate outage", "o2 outage", "certificate renewal", "acme"]),
  entry("Certificate decoder", "Paste a certificate or a CSR and see every field", "read-own", ["certificate decoder", "decode certificate", "certificate reader", "csr", "csr decoder", "decode csr", "pem", "der", "crt", "cer", "asn.1", "certificate fingerprint", "subject alternative name", "openssl"])
];

let stale = false;
for (const [name, content] of [["index.html", html], ["index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, FOLDER, name), old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${FOLDER}/${name}: run node scripts/build-certificates.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${FOLDER}/${name}`); }
}
if (stale) process.exit(1);
const words = html.match(/<article[\s\S]*<\/article>/)[0].replace(/<svg[\s\S]*?<\/svg>|<select[\s\S]*?<\/select>|<[^>]+>/g, " ").split(/\s+/).length;
console.log(`Certificates: ${file.pages.length} cancelled certificates, ${file.programs.length} programs, ${n(words)} words${CHECK ? ", up to date" : ""}`);
