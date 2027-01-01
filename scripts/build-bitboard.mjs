import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CLOCKS, confused, count, gap, inUnits, readAddress, readDate, readSize, spellings } from "../bitboard/model.js";
import { described, holding, readTyped, unpackRoutes } from "../bitboard/table.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Bitboard (/bitboard/): an essay on where to cut an address, round one live figure, and then the
 * same question asked of numbers, text, sizes, dates and file permissions, with a converter for
 * each. measure-routes.py counted every route on the internet into bitboard/routes/, map.bin,
 * names.json, counted.json and evening.json. table.js says which routes hold an address, and
 * model.js has the rest of the sums: neither has a page, so the tests can check them.
 * bitboard-page.js draws the figure and the map, and tools.js the converters. This writes
 * bitboard/index.html and index.json, the Ctrl+K entries. Run `node scripts/build-bitboard.mjs`;
 * CI runs it with --check and fails if the committed output is stale.
 *
 * The text quotes its own counts, and `must` stops the build when the two no longer agree. After
 * counting again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/bitboard/";
const V = "bb18"; // the page's scripts name it too

const read = (file) => readFileSync(resolve(ROOT, "bitboard", file)), json = (file) => JSON.parse(read(file));
const now = json("counted.json"), { steps, peers, recorded } = json("evening.json");
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
// Words in the text that put something in the figure at the top, or in one of the converters.
const ask = (text, words, where = "") => `<button type="button" class="cut-see" data-ask="${text}"${where ? ` data-in="${where}"` : ""}>${words ?? text}</button>`;
const n = (count) => count.toLocaleString("en-GB");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

/* ---------- the text against the counts ---------- */
const must = (ok, what) => { if (!ok) throw new Error(`bitboard: the text says something that the counts do not: ${what}`); };
const clock = (t) => new Date(t * 1000).toISOString().slice(11, 19);
const whole = Array.from({ length: 223 }, (_, i) => i + 1).flatMap((first) => { const file = `routes/${first}.bin`; return existsSync(resolve(ROOT, "bitboard", file)) ? unpackRoutes(new Uint8Array(read(file)), first) : []; });
const at = (text) => holding(whole.filter((one) => one.start >>> 24 === Number(text.split(".")[0])), readAddress(text).value).map((one) => `/${one.length} ${one.owner}`).join(", ");
must(whole.length === now.routes && now.routes === 1077319, "1,077,319 routes");
must(whole.filter((one) => one.length === 24).length === now.slash24, "the files hold the same routes");
must(Math.round((1 - now.limit / now.blocks) * 1000) === 944, "94.4% have room");
must(now.inside === 528887 && now.same === 402873 && now.fewest === 365934 && now.networks === 79398, "inside, same, fewest and networks");
must(now.then.routes === 104260, "104,260 in 2002");
must(now.longest_seen === 4 && now.well === 1075230 && now.most === 20 && now.listeners === 28, "nothing longer than /24 is widely held");
must(at("162.55.80.10") === "/16 24940", `Hetzner: ${at("162.55.80.10")}`);
must(at("8.8.8.8") === "/9 3356, /12 3356, /24 15169", `Google: ${at("8.8.8.8")}`);
must(at("208.65.153.238") === "/22 43515", `YouTube: ${at("208.65.153.238")}`);
const all = steps.find((one) => one[1] === 42);
must(recorded === 45 && peers === 42 && clock(steps[0][0]) === "18:47:57" && clock(all[0]) === "18:48:52" && all[0] - steps[0][0] === 55, "42 routers in 55 seconds");
const tie = steps.filter((one) => clock(one[0]) < "20:18:00").at(-1);
must(tie[1] === 23 && tie[2] === 19, `23 and 19 after the tie: ${tie}`);
const last = steps.at(-1);
must(last[1] === 0 && last[2] === 42 && clock(last[0]) === "21:01:34", "the last came back at 21:01");
must(Math.max(...steps.map((one) => one[3])) === 5, "five heard a /25");
must(Math.round(now.blocks / now.routes) === 11, "eleven times as long");
// The rest of the page.
const TEAMS = "10.20.0.0/24 for 50, 20, 10, 2", RANGE = "10.0.0.5 to 10.0.0.20";
must(described(readTyped(TEAMS)).some((one) => one.spare && one.name === "10.20.0.128/25"), "half of it is left over in one piece");
must(readTyped(RANGE).parts.length === 5, "sixteen addresses take five blocks");
let changed = 0, all5 = 0, hex = 0;
for (let one = 0; one < 65536; one++) for (let bit = 0; bit < 16; bit++) {
  const [a, b] = [one, one ^ (1 << bit)], digits = (base, long) => { const [x, y] = [a, b].map((value) => value.toString(base).padStart(long, "0")); return [...x].filter((digit, i) => digit !== y[i]).length; };
  const many = digits(10, 5); changed += many; all5 += many === 5; hex = Math.max(hex, digits(16, 4));
}
must(Math.round((changed / 2 ** 20) * 10) === 30 && hex === 1 && Math.round((all5 / 2 ** 20) * 100) === 19, `three digits of five change on average: ${changed / 2 ** 20}, ${hex}, ${all5 / 2 ** 20}`);
const bytes = (text) => new TextEncoder().encode(text);
must(spellings(bytes('{"a'))[0] === "eyJh" && spellings(bytes('{"z'))[0] === "eyJ6", "a token begins eyJ");
must(1.44 * 1000 * 1024 === 1474560 && gap(1).toFixed(1) === "2.4" && gap(4).toFixed(0) === "10" && inUnits(readSize("1 TB").bits, 3, true, 0) === "931", "the sizes");
const clockOf = (id, moment) => count(CLOCKS.find((one) => one.id === id), readDate(moment).moment);
must(JSON.stringify(confused()) === '[["unix","apple"]]' && CLOCKS.length === 7 && clockOf("apple", "2025-01-01") === 757382400n && clockOf("unix", "1994-01-01") === 757382400n, "only Apple and Unix can be confused");
must(0o644 === 420, "644 is 420 in decimal");

/* ---------- the charts ---------- */
const WIDE = 720;
const evening = (() => {
  const top = 30, high = 300, foot = 262, from = Date.parse("2008-02-24T18:44:00Z") / 1000, to = Date.parse("2008-02-24T21:20:00Z") / 1000;
  const x = (t) => ((t - from) / (to - from)) * WIDE, y = (count) => top + (1 - count / peers) * (foot - top), all = [...steps, [to, ...steps.at(-1).slice(1)]];
  const under = (pick, base = () => 0) => { let up = "", down = ""; for (let i = 0; i < all.length - 1; i++) { const [a, b] = [x(all[i][0]).toFixed(1), x(all[i + 1][0]).toFixed(1)], high = y(base(all[i]) + pick(all[i])).toFixed(1), low = y(base(all[i])).toFixed(1); up += `${i ? "L" : "M"}${a} ${high}H${b}`; down = `L${b} ${low}H${a}${down}`; } return `${up}${down}Z`; };
  const fives = steps.filter((one) => one[3]), line = `M${x(fives[0][0]).toFixed(1)} ${y(fives[0][3]).toFixed(1)}${fives.slice(1).map((one) => `H${x(one[0]).toFixed(1)}V${y(one[3]).toFixed(1)}`).join("")}H${WIDE}`;
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="Which route 42 routers followed on the evening of 24 February 2008. All 42 took Pakistan Telecom's between 18:47:57 and 18:48:52. When YouTube announced the same block at 20:07, 19 came back. Five heard its two smaller ones. The last came back at 21:01.">
              <path class="is-taken" d="${under((one) => one[1])}"/><path class="is-back" d="${under((one) => one[2], (one) => one[1])}"/>
              <path class="is-few" d="${line}"/><text class="is-name is-extra" x="${WIDE - 12}" y="${y(5) - 10}" text-anchor="end">Five heard the smaller blocks</text>
              <text class="is-over" x="${x(steps[0][0]) + 14}" y="${y(14)}">All 42 follow Pakistan Telecom</text>
              <text class="is-name is-extra" x="${WIDE - 12}" y="${y(36)}" text-anchor="end">Back with YouTube</text>
              ${["19:00", "20:00", "21:00"].map((t) => { const px = x(Date.parse(`2008-02-24T${t}:00Z`) / 1000).toFixed(1); return `<path class="is-grid" d="M${px} ${foot}v8"/><text x="${px}" y="${high - 8}" text-anchor="middle">${t}</text>`; }).join("")}
            </svg>`;
})();
const sizes = (() => {
  const rows = [[now.networks, "networks"], [now.fewest, "entries would be enough to say whose each address is"], [now.routes, "routes in the table"], [now.blocks, "routes, if everybody were as exact as they could be"]], most = now.blocks;
  return `<ul class="cut-sizes">${rows.map(([count, words]) => `<li><b>${n(count)}</b> ${words}<i style="width:${((count / most) * 100).toFixed(2)}%"></i></li>`).join("")}</ul>`;
})();

/* ---------- the parts of a converter ---------- */
const typed = (name, label, value, id = `${name}-typed`) => `<label class="visually-hidden" for="${id}">${label}</label><input type="text" id="${id}" value="${value}" autocomplete="off" autocapitalize="off" spellcheck="false" />`;
const choose = (id, label, options, on = options[0][0]) => `<label class="visually-hidden" for="${id}">${label}</label><select id="${id}">${options.map(([value, words]) => `<option value="${value}"${value === on ? " selected" : ""}>${words}</option>`).join("")}</select>`;
const tool = (id, say, inside) => `<div class="cut-wide cut-tool">
            <div class="cut-say">${say}</div>${inside}
            <dl class="cut-sums" id="${id}-sums"></dl>
          </div>`;
const rwx = (by) => [["read", "r", 4 << by], ["write", "w", 2 << by], ["run", "x", 1 << by]];
const MODES = [["Special", 9, [["setuid", "s", 0o4000], ["setgid", "s", 0o2000], ["sticky", "t", 0o1000]]], ["Owner", 6, rwx(6)], ["Group", 3, rwx(3)], ["Everybody else", 0, rwx(0)]];

/* ---------- the page ---------- */
const title = "The internet believes whoever is most exact";
const description = "Every route on the internet, counted, and why the longest one always wins. With a subnet calculator, and converters for hex and binary, Base64, sizes, timestamps and file permissions.";
const url = `${SITE}${PATH}`;
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Internet addresses and routing", datePublished: now.measured, author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bitboard: ${title[0].toLowerCase()}${title.slice(1)} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${title}" />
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
    <link rel="stylesheet" href="${PATH}bitboard.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#essay">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "Bitboard", current: "" })}
      <main class="cut">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Bitboard</span></nav>
        <header class="cut-head">
          <h1>${title}</h1>
          <div>
            <p>An address is one number that does two jobs. It says which machine, and it says where that machine is. The cut between the two can fall anywhere, so blocks of addresses overlap, and when two blocks hold the same address, routers follow the longer match. That rule let the internet grow. It also leaves room for somebody more exact over 94% of the addresses on it.</p>
            <p class="cut-when">Counted from the ${n(now.routes)} routes that led somewhere at midnight on 1 January 2027. Further down, the same question is asked of <a href="#number">numbers</a>, <a href="#text">text</a>, <a href="#size">sizes</a>, <a href="#time">dates</a> and <a href="#mode">file permissions</a>, with a converter for each.</p>
          </div>
        </header>

        <section class="cut-live" id="subnet" aria-label="The routes that hold an address, and where to cut it">
          <p class="cut-say" aria-live="polite"><label class="visually-hidden" for="typed">An address, with or without a size, or two addresses, or a network to cut up</label><input type="text" id="typed" value="162.55.80.10/24" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" /> <span id="said">is in a block of 65,536 that Hetzner announces.</span> <b id="crux">A route for fewer of them would win.</b></p>
          <div class="cut-board" id="board">
            <div id="digits" aria-hidden="true"></div>
            <ol class="cut-bars" id="bars"></ol>
            <div class="cut-line" aria-hidden="true"><span id="grip">/24</span></div>
            <label class="visually-hidden" for="cut">Where to cut the address</label><input type="range" id="cut" min="0" max="32" step="1" value="24" />
          </div>
          <p class="cut-verdict" id="verdict" aria-live="polite"></p>
          <div class="cut-parts" id="parts" hidden></div>
          <dl class="cut-sums" id="sums"></dl>
          <p class="cut-key">Press an answer to copy it. The box also takes a mask, two addresses, an IPv6 address, or a network to cut up, such as ${ask(TEAMS, `<code>${TEAMS}</code>`)}.</p>
          <p class="visually-hidden" id="copied" role="status"></p>
          <noscript><p>The figure and the converters need JavaScript. The text and two of its charts do not.</p></noscript>
        </section>

        <article class="cut-text" id="essay">
          <h2 id="where">Where to cut</h2>
          <p>The machines that pass messages across the internet cannot each keep a list of four thousand million others. So an address is cut in two. The front says which network and the back says which machine, and a router, which joins networks together, needs to know only the fronts. A front written with its length is a prefix. <code>162.55.0.0/16</code> says that the first 16 bits are fixed, and that the 65,536 addresses made from the other 16 all lie in the same direction.</p>
          <p>Move the cut and neighbours stop being neighbours. ${ask("192.168.10.77/24, 192.168.10.200", "With 24 bits at the front")}, <code>192.168.10.77</code> and <code>192.168.10.200</code> are on one network and talk to each other directly. ${ask("192.168.10.77/26, 192.168.10.200", "With 26")} they are on two, and need a router between them.</p>
          <p>In 1981 the address itself said where the cut was. If its first bit was 0, the network had 8 bits. If it began 10 it had 16, and if it began 110 it had 24. A router could see the answer in the number, but there were only three sizes. The smallest held 254 machines and the next held 65,534, so an organisation with two thousand took the larger one and left most of it empty. In June 1992 four engineers worked out that the middle size would be gone in about fifteen months. The table of routes that every large router holds had been doubling every ten months.</p>
          <p class="cut-note">The three classes are in ${link("https://www.rfc-editor.org/rfc/rfc791.html", "RFC 791")}, and the sums in ${link("https://www.rfc-editor.org/rfc/rfc1338.html", "RFC 1338")}, by Vince Fuller, Tony Li, Jessica Yu and Kannan Varadhan.</p>
          <p>Their answer was to let the cut fall anywhere. Providers would be given large blocks, and each could then tell the world about all its customers in one line. The table had 4,700 routes. In three years, they reckoned, it would have 75,000 if nothing was done, and 5,650 if everybody joined in. At the start of 2002 it had ${n(now.then.routes)}. It now has ${n(now.routes)}.</p>

          <h2 id="exceptions">A rule that lets exceptions in</h2>
          <p>When the cut can fall anywhere, two prefixes can hold the same address. Ask above for ${ask("8.8.8.8", "<code>8.8.8.8</code>")}, which is Google's. The eight million addresses round it are announced by another company, Level 3, in a single block. Google announces 256 of them. A router that has both routes needs a rule, and the rule is the longest match: 24 bits in common with the address beat 12 or 9, whoever sent either of them.</p>
          <p class="cut-note">The standard for this, ${link("https://www.rfc-editor.org/rfc/rfc1519.html", "RFC 1519")}, called it “punching a hole” in the larger block, and expected it of customers who changed provider and kept their addresses.</p>
          <p>It is a good rule, because an exception can be made without touching what it is an exception to. Nothing in the larger block has to change, and whoever holds it need not be asked. Networks could join, move and split without anybody at the centre keeping the list. But it is the whole of the rule. It compares two lengths, and it has no way to compare two claims.</p>

          <h2 id="fifty-five">Fifty-five seconds</h2>
          <p>On 24 February 2008 Pakistan set out to block YouTube. Pakistan Telecom announced a route for ${ask("208.65.153.238/24", "<code>208.65.153.0/24</code>")}, the 256 addresses that held the site's three servers, and one of its providers passed it on to everybody else. YouTube was announcing those addresses too, as part of a /22.</p>
          <p class="cut-note">RIPE's ${link("https://www.ripe.net/about-us/news/youtube-hijacking-a-ripe-ncc-ris-case-study/", "account of the evening")}. The counts here are our own, from the changes that ${link("https://www.routeviews.org/", "RouteViews")} recorded.</p>
          <p>At the University of Oregon, RouteViews was recording the changes made by 45 routers around the world. The first took the new route at 18:47:57. By 18:48:52 it was being followed by 42.</p>
          <figure class="cut-wide cut-chart">${evening}<figcaption>Whose route each of the 42 routers followed for YouTube's addresses, in universal time. The line is the five that ever heard the two blocks of 128.</figcaption></figure>
          <p>After eighty minutes YouTube announced the same /24. That made a tie. Each network settles those by its own preferences first and by distance after that, and 19 came back. So YouTube did what had been done to it. It announced two blocks of 128, one bit longer, and five of the 42 heard them.</p>
          <p>The rest never did, because most networks refuse a route longer than /24. No standard says so. It is a custom that keeps the table from growing without end, and it still holds. On 1 January 2027, of the 28 networks that report to Oregon, no more than ${now.longest_seen} had any one route longer than /24, while ${n(now.well)} others were held by at least 16. YouTube got its addresses back when the provider stopped passing the false route on. Being right had nothing to do with it.</p>
          <p class="cut-note">${link("https://www.rfc-editor.org/rfc/rfc7454.html#section-6.1.3", "RFC 7454")} notes the custom, and that it may change. No route in our copy was held by more than ${now.most} of the 28.</p>

          <h2 id="room">Room</h2>
          <p>So /24 is as exact as anybody can be, and the distance from your own longest route to 24 is room for somebody else. Of the ${n(now.blocks)} blocks of 256 addresses that are announced at all, ${n(now.limit)} have a route of their own. That is 5.6%. Over the other 94.4%, somebody could announce less than the owner does and be believed.</p>
          <figure class="cut-wide"><div class="cut-map"><canvas id="map" width="256" height="256" role="img" aria-label="Every IPv4 address as a square map, 65,536 to a dot. Most of what is announced is red, which means that there is room for a longer route."></canvas><span class="is-top">224 to 255, kept back</span><span class="is-ten">10</span><i id="here" aria-hidden="true"></i></div><figcaption><p class="cut-point" id="point">Point at the map for an address, or press to look it up above.</p>Every IPv4 address there is. Each dot is 65,536 of them, folded so that any block is a square or two side by side. The stronger the red, the more room there is. The dots without colour have next to none, and nobody announces the empty parts.</figcaption></figure>

          <h2 id="signature">A signature has a cut in it too</h2>
          <p>There is now a way to compare claims. Whoever holds a block can sign a statement that says which network may announce it, and routers that check refuse a route that disagrees. By September 2026 such statements covered 65% of announced addresses, and a route that failed the check typically reached two of the places that were watching, where an ordinary one reached 596.</p>
          <p class="cut-note">The counts are ${link("https://ipinfo.io/blog/rpki-protects-70-internet-routes", "IPinfo's")}. The statements are called route origin authorisations, and the system RPKI.</p>
          <p>The statement also says how long a route may be, and that is where the trouble comes back. Hetzner had signed for <code>162.55.0.0/16</code> and allowed any length from 16 to 24. On 28 August 2026 a route appeared for ${ask("162.55.80.10/24", "256 of those addresses")}, with Hetzner's own number given falsely as its origin. It agreed with everything that had been signed. Nobody else was announcing that /24, so there was nothing to beat it. The addresses were being used by a company that sends software updates to other hosting firms.</p>
          <p class="cut-note">Doug Madory's ${link("https://www.kentik.com/blog/latest-bgp-hijack-targets-hosting-software-vendor/", "analysis")} for Kentik. The company was Softaculous, and it says that a small number of installations were sent a malicious update.</p>
          <p>Whoever did it then got a genuine certificate for the company's name. A certificate authority guards against this by checking a name from several places at once, on the grounds that a false route seldom reaches them all. This one reached enough of them, because nothing else was as long. Hetzner has since changed the statement to say 16 and nothing longer, and the block is a lone /16 again. What protects it now is the length it signed.</p>

          <h2 id="everybody">Why not be exact about everything?</h2>
          <p>One defence needs nobody's help: announce every /24 you hold, and nobody can be more exact than you. Some networks do. The cost falls on everybody else, because every router that holds the full table has to carry each route, and whoever adds one pays nothing for it.</p>
          <figure class="cut-wide cut-chart">${sizes}<figcaption>The second figure is the shortest table that would still name the right network for every address, and say nobody where there is nobody.</figcaption></figure>
          <p>Even now two thirds of the table says nothing new about whose an address is. ${n(now.same)} routes sit directly inside another from the very same network. Some are the defence just described. Others are there to steer: a company with two connections announces half its block more exactly on each, and the traffic divides. Geoff Huston, who has measured the table for decades, calls it a tragedy of the commons. In August 2014 it passed 512,000 routes, which was all that some common routers had been set up to hold, and some networks went offline.</p>
          <p class="cut-note">${link("https://blog.apnic.net/2026/01/08/bgp-in-2025/", "BGP in 2025")}, by Geoff Huston, and ${link("https://www.pcworld.com/article/2465240/internet-outages-expected-to-abate-as-routers-are-modified-rebooted.html", "a report")} on the week of 12 August 2014.</p>
          <p>So length works as a defence for one network and fails as a policy for all of them. Announce in blocks as large as you can, and sign for exactly those blocks and no longer. The signature costs nobody else anything, and it is the only part of this that knows who you are.</p>
          <p class="cut-note">That is the advice of ${link("https://www.rfc-editor.org/rfc/rfc9319.html", "RFC 9319")}. IPinfo found that 16.2% of signed routes still leave room.</p>

          <h2 id="desk">On your own desk</h2>
          <p>Your computer has a table of routes as well, and follows the same rule. Some VPNs depend on it. To take all your traffic without removing the ordinary route, which is <code>0.0.0.0/0</code> and matches everything, they add <code>0.0.0.0/1</code> and <code>128.0.0.0/1</code>. Each covers half of all addresses and is one bit longer, so the VPN wins.</p>
          <p>In May 2024 researchers at Leviathan Security pointed out that whoever runs the local network can win in the same way. The service that gives your computer its address may also give it routes, and one that is longer than the VPN's takes the traffic out of the tunnel while the VPN still says that it is connected. Android was not affected, because it had never supported that kind of route. Everywhere else it is the same lesson on a smaller scale. A rule about length was being relied on as if it were a rule about trust.</p>
          <p class="cut-note">${link("https://www.leviathansecurity.com/blog/tunnelvision", "TunnelVision")}, filed as CVE-2024-3661.</p>

          <h2 id="cutting">Cutting one up</h2>
          <p>Inside a network of your own you can cut wherever you like, except that a block has to start at a multiple of its own size. Otherwise no single prefix could describe it. So the largest part is placed first. Fit teams of 50, 20, 10 and 2 into ${ask(TEAMS, "<code>10.20.0.0/24</code>")} in that order, and half of it is left over in one piece. Start with the smallest and each block after it has to skip ahead to the next place where it may begin.</p>
          <p>It is also why a range out of a report seldom fits in one block. ${ask(RANGE, "<code>10.0.0.5</code> to <code>10.0.0.20</code>")} is sixteen addresses, which is exactly the size of a /28, and it takes five.</p>
          <p class="cut-note">In IPv4 every piece also gives up two addresses, the first as its name and the last to reach everybody in it. A link between two routers is excused, by ${link("https://www.rfc-editor.org/rfc/rfc3021.html", "RFC 3021")}, and may be a /31.</p>

          <h2 class="cut-part" id="reading">No number says how to read itself</h2>
          <p>An address is not much use without its length, and the length is not in the address. The same is true of most of the numbers that turn up in a log. Each was cut somewhere or counted from somewhere, and whoever wrote it knew where and did not say. These are the five that come up most, and each has something to work it out with.</p>

          <h2 id="number">Ten has no bits of its own</h2>
          <p>Hex, octal and binary are not different numbers. They are one row of bits, cut into fours, into threes or not at all, with one character for each piece. It works because 16 and 8 are powers of two, so a piece can be swapped for its digit without looking at the rest.</p>
          ${tool("number", `${typed("number", "A number", "443")} read as ${choose("number-base", "The base to read it in", [["decimal", "decimal"], ["hex", "hex"], ["binary", "binary"], ["octal", "octal"]])} in ${choose("number-width", "How many bits to keep it in", [[8, "8"], [16, "16"], [32, "32"], [64, "64"]], 16)} bits. <span class="cut-aside" id="number-said" aria-live="polite"></span>`, `
            <div class="cut-bases" id="number-bases">
              <p class="cut-base"><b>Hex</b> fours</p><p class="cut-base"><b>Binary</b> ones</p>
              <div class="cut-quads" id="number-quads" role="group" aria-label="The number in hex, with the bits of each digit under it. Arrow keys move, Space turns a bit over"></div>
              <p class="cut-base"><b>Octal</b> threes</p>
              <div class="cut-trios" id="number-trios" role="group" aria-label="The same bits in octal. Arrow keys move"></div>
              <p class="cut-base"><b>Decimal</b> added up</p>
              <p class="cut-sum" id="number-sum"></p>
            </div>
            <p class="cut-key" id="number-key"></p>`)}
          <p>Ten is not a power of two. A decimal digit has no bits of its own, and turning over one bit can change any of them. We tried every bit of every number up to 65,535. In hex one digit changes each time. In decimal, with all five digits written out, it is three on average, and nearly one time in five it is every digit there is.</p>
          <p>That is why masks and flags are written in hex, and why the cut is so hard to see in an address. Each of the four numbers in <code>162.55.80.10</code> is eight bits, so a cut at /18 falls inside the 80, and nothing about an 80 shows it.</p>
          <p class="cut-note">How many bits there are is left out as well. FF is 255, or -1 to a program that keeps signed numbers in eight of them. Intel, AMD and most Arm machines also ${link("https://man7.org/linux/man-pages/man3/byteorder.3.html", "keep the smallest byte first")}, so 01BB is stored as BB 01.</p>

          <h2 id="text">One word, three spellings</h2>
          <p>Base64 writes any bytes with 64 safe characters, for places that were made to carry only text. It lays the bytes out as one row of bits and cuts the row again into sixes. Eights and sixes only meet every 24 bits, so three bytes become four characters, and what a letter turns into depends on where in its three it stands.</p>
          ${tool("text", `<label for="text-typed">The</label> ${choose("text-form", "What is in the box", [["text", "text"], ["base64", "Base64"], ["hex", "hex"], ["url", "URL"]])} <span class="cut-aside" id="text-said" aria-live="polite"></span><textarea id="text-typed" rows="1" maxlength="20000" autocomplete="off" autocapitalize="off" spellcheck="false">password</textarea>`, `
            <ol class="cut-tapes" id="text-tapes"></ol>`)}
          <p>So a word inside a longer message has three spellings, and anybody searching a log for an encoded one needs all of them. YARA, which searches files for patterns, works them out when a string is marked <code>base64</code>. The start of a message is always the start of a three, and that leaves it only one spelling. It is why almost every JSON Web Token begins <code>eyJ</code>: that is what becomes of <code>{"</code> and a letter.</p>
          <p class="cut-note">${link("https://www.rfc-editor.org/rfc/rfc4648.html#section-4", "RFC 4648")}, ${link("https://yara.readthedocs.io/en/stable/writingrules.html#base64-strings", "YARA's manual")} and the examples in ${link("https://www.rfc-editor.org/rfc/rfc7519.html#section-3.1", "RFC 7519")}. Base64 hides nothing. Anybody can turn it back.</p>

          <h2 id="size">Three kinds of megabyte</h2>
          <p>Memory is built in powers of two, and 1,024 was near enough to a thousand to borrow its name. So a megabyte is 1,048,576 bytes to whoever sells memory, and a million to whoever sells disks. In 1998 the first kind was given names of its own, kibibyte and mebibyte. Windows still counts in those and writes KB and MB.</p>
          ${tool("size", `${typed("size", "A size", "1 TB")} sent at ${typed("size-speed", "The speed of the line", "100 Mbit/s", "size-speed")} <span id="size-said" aria-live="polite"></span>`, `
            <p class="cut-rule" id="size-maker"></p><div class="cut-ruler" id="size-top" aria-hidden="true"></div><div class="cut-ruler-bar"></div><div class="cut-ruler is-low" id="size-low" aria-hidden="true"></div><p class="cut-rule" id="size-windows"></p>`)}
          <p>The floppy disk had a third. It held 1,474,560 bytes, and 1.44 MB is only right if a megabyte is a thousand times 1,024. The gap grows at each step, from 2.4% at a kilobyte to 10% at a terabyte, so a new 1 TB disk appears in Windows as 931 GB. Lines are sold in bits, which puts another factor of eight between the number on the box and the file.</p>
          <p class="cut-note">${link("https://physics.nist.gov/cuu/Units/binary.html", "NIST")} on all three, and ${link("https://devblogs.microsoft.com/oldnewthing/20090611-00/?p=17933", "Raymond Chen")} on why Windows never changed.</p>

          <h2 id="time">Since when?</h2>
          <p>A timestamp is a count with two things left out: of what, and since when. Unix counts seconds from 1970. Windows counts tenths of a microsecond from 1601, because the calendar repeats every 400 years and that was the start of the round that Windows NT was designed in. Chrome counts microseconds from the same day, and Apple seconds from 2001.</p>
          ${tool("time", `${typed("time", "A date, or a number out of a log", "757382400")} <span id="time-said" aria-live="polite"></span>`, `
            <ul class="cut-clocks" id="time-clocks" aria-label="The same moment on every clock"></ul>
            <p class="cut-key">Or take <button type="button" class="cut-see" id="time-now">this moment</button>.</p>`)}
          <p>The size of the number gives most of them away. For dates from 1990 to 2060 no number could have come from two of the seven clocks here, with one exception. Apple and Unix both count seconds, and ${ask("757382400", "<code>757382400</code>", "time")} is the first moment of 2025 on an iPhone and the first moment of 1994 on a Linux server. Nothing in the number settles it. The wrong clock is out by 31 years, which somebody will notice. The wrong time zone is out by an hour or two, and they may not.</p>
          <p class="cut-note">${link("https://devblogs.microsoft.com/oldnewthing/20090306-00/?p=18913", "Why 1601")}, by Raymond Chen, with the clocks of ${link("https://github.com/chromium/chromium/blob/main/base/time/time.h", "Chrome")}, ${link("https://firefox-source-docs.mozilla.org/nspr/reference/prtime.html", "Firefox")}, ${link("https://developer.apple.com/documentation/corefoundation/cfabsolutetime", "Apple")} and ${link("https://learn.microsoft.com/en-us/dotnet/api/system.datetime.ticks", ".NET")}. Unix seconds kept in 32 bits with a sign ${link("https://man7.org/linux/man-pages/man2/time.2.html", "run out")} on 19 January 2038.</p>

          <h2 id="mode">The most exact, again</h2>
          <p>Linux keeps who may do what with a file in nine bits: read, write and run, for its owner, for its group and for everybody else. Three bits are one octal digit, which is why the mode is written 644. In decimal it would be 420, and nobody could tell which part was whose.</p>
          ${tool("mode", `${typed("mode", "A file mode", "644")} on a ${choose("mode-kind", "What it is set on", [["file", "file"], ["folder", "folder"]])}`, `
            <div class="cut-modes">${MODES.map(([who, by, list]) => `<div role="group" aria-label="${who}"><p>${who}</p><div>${list.map(([name, letter, bit]) => `<button type="button" class="cut-cell" data-bit="${bit}" aria-pressed="false" aria-label="${who}: ${name}">${letter}</button>`).join("")}</div><b data-digit="${by}"></b></div>`).join("")}</div>
            <p class="cut-aside" id="mode-said" aria-live="polite"></p>`)}
          <p>The owner of a file is usually in its group as well, so more than one set of three can fit. Linux takes the first that does and looks no further. A file with the mode ${ask("077", "<code>077</code>", "mode")} gives its owner nothing, although anybody else may do as they like with it. It is the rule from the top of this page. The most exact match wins, even when it gives less.</p>
          <p>What differs is who decides. Here one machine keeps the list, and knows who owns what. For most of its life the internet had no such list, so it took the word of whoever gave the longest number. The signatures are the beginning of one.</p>
          <p class="cut-note">The rule is in ${link("https://man7.org/linux/man-pages/man7/path_resolution.7.html", "path_resolution(7)")} and the bits in ${link("https://man7.org/linux/man-pages/man7/inode.7.html", "inode(7)")}. Root is let past them. A setuid file, such as ${ask("4755", "<code>4755</code>", "mode")}, runs as its owner whoever starts it, and <a href="/observer/?id=attack-setuid-file-abuse">that is often abused</a>.</p>

          <h2 id="left-out">What this leaves out</h2>
          <ol class="cut-end cut-wide">
            <li><b>The signatures.</b> The drawing does not know which routes are signed. Room is where a longer route could win, and a good signature is a reason why it might not get far.</li>
            <li><b>Everything but length.</b> Between routes of the same length, networks choose by price, by contract and by distance. That decides most of what happens on an ordinary day.</li>
            <li><b>Most of the world's routers.</b> This is what 28 networks told one collector at one moment. A route counts here if at least ten of them held it.</li>
            <li><b>IPv6.</b> The rule is the same there, and the custom is /48. The box takes an IPv6 address, and cuts it, but the routes are not here.</li>
            <li><b>Some names.</b> The routes are from ${link("https://www.routeviews.org/", "RouteViews")}, at the University of Oregon (${link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}), and carry numbers only. The names are ${link("https://www.wikidata.org/", "Wikidata's")}, which has them for the best-known networks. <a href="/bitboard/licences.txt">What was kept and changed</a>.</li>
            <li><b>What you type.</b> It is worked out in this browser. Looking up an address fetches the routes that begin with its first number, and nothing else leaves. The address of this page keeps what you typed after the #, which is never sent anywhere, and leaves the text out.</li>
          </ol>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}bitboard-page.js?v=${V}"></script>
  </body>
</html>
`;
if (/[\u2013\u2014]/.test(page.replace(/<script[\s\S]*?<\/script>/g, ""))) throw new Error("bitboard: there is a dash in the text.");

const entry = (label, detail, id, terms) => ({ label, type: "Bitboard", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Bitboard", `${title}: every route, counted, with a subnet calculator and five converters`, "", ["bitboard", "converter", "conversion", "calculator", "unit converter", "units", "bgp", "bgp hijack", "route hijack", "longest match", "longest prefix match", "routing table", "rpki"]),
  entry("Subnet calculator", "The network, mask, range and size of an address, for IPv4 and IPv6, and whose route leads to it", "subnet", ["subnet", "subnetting", "subnet calculator", "subnet mask", "cidr", "netmask", "wildcard mask", "broadcast address", "ip calculator", "ipv6", "prefix", "who owns an address", "asn"]),
  entry("Are two addresses on one network?", "Compare two addresses bit by bit, and move the cut", "same", ["same subnet", "same network", "supernet", "compare addresses"]),
  entry("Cut a network into subnets", "Equal pieces, or teams of different sizes", "split", ["vlsm", "split subnet", "subnet planner", "divide network"]),
  entry("Turn an address range into CIDR blocks", "The fewest networks that cover a range", "range", ["range to cidr", "ip range", "cidr", "block list", "firewall range"]),
  entry("Binary, hex, decimal and octal", "One number drawn four ways, linked bit by bit", "number", ["hex to binary", "binary to decimal", "decimal to hex", "binary to octal", "base converter", "binary", "hex", "hexadecimal", "octal", "decimal", "number base", "endian", "little-endian", "two's complement"]),
  entry("Base64, hex and URL encoding", "Encode or decode text, and the three ways a word can be spelt in Base64", "text", ["base64", "decode", "encode", "url encoding", "percent encoding", "utf-16", "encodedcommand", "defang", "refang", "ascii", "yara base64"]),
  entry("Data sizes and transfer times", "Bits, bytes, GB and GiB, and how long a copy takes", "size", ["gigabyte", "gibibyte", "megabit", "mbps", "data size", "transfer time", "bytes", "kib", "mib", "gib"]),
  entry("Timestamp converter", "Unix, FILETIME, Chrome, Apple and .NET times, and which one a number is", "time", ["timestamp", "epoch", "unix time", "filetime", "webkit time", "chrome time", "cocoa", "ticks", "date converter", "ldap time"]),
  entry("Linux permissions calculator", "chmod digits and letters, with setuid, setgid and sticky", "mode", ["chmod", "permissions", "rwx", "file mode", "octal permissions", "sticky bit", "setgid"])
];

let stale = false;
for (const [file, content] of [["bitboard/index.html", page], ["bitboard/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-bitboard.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
const words = page.match(/<article[\s\S]*<\/article>/)[0].replace(/<svg[\s\S]*?<\/svg>|<dl[\s\S]*?<\/dl>|<[^>]+>/g, " ").split(/\s+/).length;
console.log(`Bitboard: ${n(now.routes)} routes, five converters, ${n(words)} words${CHECK ? ", up to date" : ""}`);
