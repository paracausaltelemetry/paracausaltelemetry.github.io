import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KEYS, Q, SLIPS, chances, clean, finish, reach, remainders, rhythm, steps, turns, wins } from "../quantum/arrows.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Quantum (/quantum/): an essay on what a quantum computer can and cannot do with everything it tries
 * at once, round one live figure. arrows.js holds the sums (Shor's algorithm, worked out exactly for 15
 * and 21) and has no page, so the tests can check it. quantum-page.js draws. measure-keys.mjs asked 113
 * well-known sites how they agree a key, into quantum/measured.json. This writes quantum/index.html and
 * index.json, the Ctrl+K entries. Run `node scripts/build-quantum.mjs`; CI runs it with --check and
 * fails if the committed output is stale.
 *
 * The text quotes its own numbers, and `must` stops the build when the two no longer agree. After
 * measuring again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const FOLDER = "quantum", SITE = "https://paracausaltelemetry.com", PATH = `/${FOLDER}/`;
const V = "qt16"; // the page's script names it too
const file = JSON.parse(readFileSync(resolve(ROOT, FOLDER, "measured.json"), "utf8"));
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
// Words in the text that change the figure at the top.
const show = (words, { lock, when, slip, pick } = {}) => `<a class="turn-see" href="#figure" data-lock="${lock ?? 21}"${when ? ` data-when="${when}"` : ""}${slip ? ` data-slip="${slip}"` : ""}${pick === undefined ? "" : ` data-pick="${pick}"`}>${words}</a>`;

/* ---------- what the text says, held against what was counted ---------- */
const must = (ok, what) => { if (!ok) throw new Error(`quantum: the text says something that the sums do not: ${what}`); };
const won = (n, slip = 0) => { const parts = chances(steps(String(n), 1), clean(slip, KEYS[n].gates)); return Math.round(wins(n).reduce((sum, y) => sum + parts[y], 0) * 100); };
must(Q === 128 && rhythm(15) === 4 && rhythm(21) === 6, "128 steps, and rhythms of 4 and 6");
must(steps("21", 1).length === 22 && reach(turns(steps("21", 1), 0)) === 22, "twenty-two arrows");
must(KEYS[15].gates === 21 && KEYS[21].gates === 2405 && Math.round(2405 / 21) === 115, "21 gates, and 2,405");
must(SLIPS.map(([slip]) => won(15, slip)).join() === "50,50,49,42" && SLIPS.map(([slip]) => won(21, slip)).join() === "28,23,8,6", `how often one look does it: ${SLIPS.map(([slip]) => won(15, slip))} and ${SLIPS.map(([slip]) => won(21, slip))}`);
must(Math.round(clean(7.9e-4, 2405) * 100) === 15 && Math.round(clean(7.9e-4, 21) * 100) === 98 && Math.round(clean(1e-4, 2405) * 100) === 79, "how often a run gets to the end");
must([...remainders("none")].sort().join() === [...remainders("21")].sort().join(), "the same remainders, in no order");
must(finish(21, 21).won && finish(64, 21).why === "part" && finish(0, 21).why === "nothing", "what three answers say");
const sites = file.sites, fresh = sites.filter(([, group]) => group === "X25519MLKEM768"), old = sites.filter((one) => !fresh.includes(one));
must(file.measured.startsWith("2027-01-01") && sites.length === 113 && fresh.length === 102 && old.length === 11, "102 of 113");
must(sites.every(([, , proof]) => /^(RSA-(2048|4096)|P-(256|384))$/.test(proof)) && sites.filter(([, , proof]) => proof.startsWith("RSA")).length === 68, "68 RSA and 45 on a curve");
must(["amazon.com", "netflix.com", "github.com", "reuters.com"].every((name) => old.some(([one]) => one === name)), "which have not changed");

/* ---------- the drawings ---------- */
// Published estimates of what it takes to break a 2,048-bit RSA key (the first is for 2,000 bits): when, how many
// qubits, and for how long. Then the most that anybody has had.
const PAPERS = [[2012 + 7 / 12, 1e9, "a billion", "one day"], [2019 + 4 / 12, 2e7, "20 million", "8 hours"], [2025 + 4 / 12, 1e6, "under a million", "under a week"], [2026 + 1.4 / 12, 1e5, "under 100,000", "a month"], [2026 + 3 / 12, 11033, "11,000", "over a century"], [2026 + 9.9 / 12, 22593, "23,000", "three days"]];
const HELD = 11000, HIRE = 98; // atoms held still at once, and the qubits of Helios, which can be hired
must(Math.floor(PAPERS[0][1] / PAPERS[5][1] / 1000) === 44 && Math.round(43000 / 365) === 118, "more than forty thousand times fewer, and over a century");
const X = (year) => Math.round((150 + ((year - 2012) / 15) * 400) * 10) / 10, Y = (many) => Math.round((330 - ((Math.log10(many) - 1) / 8.4) * 310) * 10) / 10;
const chart = `<svg viewBox="0 0 736 364" role="img" aria-label="Estimates of the qubits needed to break a 2,048-bit RSA key have fallen from a billion in 2012 to about 23,000 in 2026. The most atoms held at once is 11,000, and Helios, which can be hired, has 98 qubits.">
              ${[[1e9, "a billion"], [1e7, "10 million"], [1e5, "100,000"], [1e3, "1,000"], [10, "10"]].map(([many, words]) => `<line class="is-grid" x1="0" x2="736" y1="${Y(many)}" y2="${Y(many)}" /><text x="0" y="${Y(many) - 6}">${words}</text>`).join("")}
              ${[2012, 2016, 2020, 2024].map((year) => `<text x="${X(year)}" y="356" text-anchor="middle">${year}</text>`).join("")}
              ${[[HELD, "the most atoms held still, 11,000"], [HIRE, "Helios, for hire, 98 qubits"]].map(([many, words]) => `<line class="is-have" x1="150" x2="736" y1="${Y(many)}" y2="${Y(many)}" /><text x="150" y="${Y(many) - 7}">${words}</text>`).join("")}
              ${PAPERS.map(([when, many]) => `<circle cx="${X(when)}" cy="${Y(many)}" r="6" />`).join("")}
              ${[[12, -8], [12, 5], [-12, 5], [12, -6], [-2, 24], [12, 2]].map(([dx, dy], i) => { const [when, many, words, long] = PAPERS[i]; return `<text class="is-name" x="${X(when) + dx}" y="${Y(many) + dy}"${dx === -12 ? ` text-anchor="end"` : ""}>${words}<tspan class="is-extra" font-weight="400">, ${long}</tspan></text>`; }).join("")}
            </svg>`;
const strokes = (many) => `<svg viewBox="0 0 113 10" preserveAspectRatio="none" aria-hidden="true">${sites.map((_, i) => `<rect${i < many ? "" : ` class="is-old"`} x="${i + 0.2}" width="0.6" height="10" />`).join("")}</svg>`;

/* ---------- the page ---------- */
const title = "A quantum computer tries every answer at once. It can only tell you one.", url = `${SITE}${PATH}`;
const description = "Why a machine that tries everything cannot break everything, drawn arrow by arrow: what it can read, why our keys have to have it, and which of 113 well-known sites have changed.";
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Shor's algorithm and post-quantum cryptography", datePublished: file.measured.slice(0, 10), author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };
const choose = (id, label, options) => `<label class="visually-hidden" for="${id}">${label}</label><select id="${id}">${options.map(([value, words]) => `<option value="${value}">${words}</option>`).join("")}</select>`;

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Quantum: why it cannot just try every key | Paracausal Telemetry</title>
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
    <link rel="stylesheet" href="${PATH}quantum.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#essay">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "Quantum", current: "" })}
      <main class="turn">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Quantum</span></nav>
        <header class="turn-head">
          <h1>${title}</h1>
          <div>
            <p>So it cannot break a lock by trying all the keys, whatever you have read. What it can do is hear a rhythm, and the locks on nearly every connection you make have one. They were given it on purpose, because without one two strangers could not agree on a key at all.</p>
            <p class="turn-when">On 1 January 2027 we asked 113 well-known sites how they agree a key. 102 have already moved to a way that is meant to survive such a machine. Not one has changed how it proves who it is.</p>
          </div>
        </header>

        <section class="turn-live" id="figure" aria-label="What a quantum computer makes of a small key">
          <div class="turn-say" aria-live="polite">Ask it for the rhythm of <span class="turn-keep">${choose("lock", "What to find the rhythm of", [["15", "the number 15"], ["21", "the number 21"], ["none", "a list in no order"]])}</span>, <span class="turn-keep">${choose("when", "When to look", [["after", "let the wrong answers cancel"], ["now", "look straight away"]])}</span>, on a machine that <span class="turn-keep">${choose("slip", "How often the machine slips", SLIPS.map(([, words], i) => [i, words]))}</span>, and one look <b id="crux">gives the key away 28 times in 100</b>.</div>
          <div class="turn-how"><p id="how"></p><p id="run"></p></div>
          <p class="turn-label" id="steps-say">The 128 steps that it tries. The solid ones leave 1.</p>
          <canvas id="strip" aria-hidden="true"></canvas>
          <p class="turn-label" id="field-say">The 128 answers that it could give. Each has one arrow for every solid step, laid end to end. Pick one to read it.</p>
          <div class="turn-field"><canvas id="field" role="slider" tabindex="0" aria-label="The answers, from 0 to 127" aria-valuemin="0" aria-valuemax="127" aria-valuenow="21" aria-valuetext="answer 21"></canvas><div id="marks" aria-hidden="true"></div></div>
          <div class="turn-under">
            <p class="turn-told" id="told" aria-live="polite">The further an answer's arrows reach, the more likely it is to come out. Point at one to see what it says.</p>
            <div class="turn-look"><button type="button" id="look">Look</button><button type="button" id="look-more">Look 100 times</button><p id="count" role="status"></p></div>
          </div>
          <noscript><p>The drawing needs JavaScript. The text and the charts are all here.</p></noscript>
        </section>

        <article class="turn-text" id="essay">
          <h2 id="all">Trying everything is the easy part</h2>
          <p>Seven qubits can hold all 128 numbers from 0 to 127 together, and one run of the machine does its sum on every one of them. That is true, and it is where most accounts stop. It sounds as though the right key must be in there somewhere, and so it is. But the only way to get anything out of a quantum computer is to look at it, and ${show("a look gives you one of the 128, picked by chance", { when: "now", pick: 37 })}. The rest are gone. A machine that did only this would be the dearest pair of dice ever made.</p>
          <p>It is worth building because its chances are not like ordinary ones. Ordinary chances only add up: if a thing can happen in two ways, it is more likely than if it can happen in one. In here every way of arriving at an answer has a direction as well as a size. Draw each as an arrow and lay them end to end. If they all point the same way, they reach a long way from where they began. If they point all round, they come back to where they started. The chance is the square of how far they reach, so there can be twenty-two ways for a thing to happen and it can still be certain not to.</p>
          <p>The art is to arrange matters so that the wrong answers are the ones that come back on themselves, and only then to look. In the drawing each answer turns its arrows by a different amount. ${show("For most of them that makes a curl", { pick: 37 })}. ${show("A few stand up", { pick: 21 })}, and those are spaced evenly along the line, at sixths of it, because the rhythm is 6.</p>
          <p class="turn-note">This is Shor's algorithm, which ${link("https://arxiv.org/abs/quant-ph/9508027", "Peter Shor found in 1994")}, on the smallest scale that still works. Adding up arrows is how Richard Feynman explained quantum mechanics in his book QED, and Scott Aaronson ${link("https://scottaaronson.blog/?p=208", "used a wall of clocks")} to explain this same algorithm in 2007. Our drawing owes something to both.</p>

          <h2 id="rhythm">It only works on a rhythm</h2>
          <p>Wrong answers cancel because the solid steps are evenly spaced. ${show("Put the same remainders in no order", { lock: "none" })} and every chain of arrows wanders off on its own. Nothing cancels and nothing stands. The machine has done exactly the same work, on the same 128 steps, all at once, and has learned nothing from it.</p>
          <p>There is no clever way round that. ${link("https://arxiv.org/abs/quant-ph/9701001", "It was proved in 1997")} that if a search has no pattern to go on, a quantum computer cannot do it in fewer steps than about the square root of the number of places to look. The square root is a real gain, and a method called Grover's gets it. But those steps have to be taken one after another, and a 128-bit key leaves more than a billion times a billion of them. AES is built to look like a list in no order. NIST, which sets the American standards, ${link("https://csrc.nist.gov/projects/post-quantum-cryptography/faqs", "expects")} that Grover's method will be of "little or no advantage" against it, and that AES-128 will be safe for decades. So will good hashes. What falls is whatever has a rhythm.</p>

          <h2 id="why">The rhythm is not a mistake</h2>
          <p>It is fair to ask why anybody put one in. Until 1976, two people who wanted to share a secret had first to meet, or to send somebody with it. Then ${link("https://ee.stanford.edu/~hellman/publications/24.pdf", "Whitfield Diffie and Martin Hellman")} showed how strangers could do it in the open. Take a number that everybody knows, multiply it by itself a secret number of times, keep only the remainder, and send that. The other side does the same with a secret of their own. Now each takes what the other sent and multiplies that by itself, as many times as their own secret says. Both have gone equally far round the same circle, by different routes, and so they hold the same number. It was never sent.</p>
          <p>That works because steps round a circle come to the same whichever order you take them in. RSA uses a circle as well: locking takes a message part of the way round, and unlocking takes it the rest of the way home. Elliptic curves do the same with a better circle. In every case the regularity that lets the two sides meet is the regularity that the arrows measure.</p>
          <p>Could there be a lock for strangers with no pattern in it at all? Not a good one. ${link("https://arxiv.org/abs/0801.3669", "It has been proved")} that if all you have to build with is a list in no order, whatever two strangers can agree on in a thousand steps, a listener can work out in about a million. So the two results face each other. Where there is no pattern a quantum computer gets hardly anywhere, and neither do two strangers. Every lock that does better has some structure inside it, and whoever designs one is betting that theirs is not a kind that a machine can read.</p>

          <h2 id="slips">Nobody has factored 21</h2>
          <p>A quantum computer ${link("https://arxiv.org/abs/quant-ph/0112176", "found the 3 and the 5 in 15")} in 2001. A quarter of a century later, as far as we can find, nobody has done the same for 21 without using the answer to shorten the work. Craig Gidney, who works on this at Google, ${link("https://algassert.com/post/2500", "counted why")}. Most of the multiplying falls away for 15, because it is one less than a power of two, and 21 operations are enough. The number 21 needs 2,405.</p>
          <p>Every operation is a chance to slip, and each slip knocks the arrows off their turns. A good machine that you can hire, ${link("https://arxiv.org/abs/2511.05465", "Quantinuum's Helios")}, slips about once in 1,300 of them. At that rate 15 gets through untouched 98 times in 100 and 21 only 15 times. ${show("Try 21 at one slip in 1,000", { slip: 2 })}, and then ${show("15", { lock: 15, slip: 2 })}. A laboratory has ${link("https://www.ionq.com/news/ionq-achieves-landmark-result-setting-new-world-record-in-quantum-computing", "claimed one in 10,000")}, and ${show("at that rate 21 stands up again", { slip: 1 })}. So "it cannot even factor 21" is no comfort, and a headline about a slightly larger number will be no cause for alarm. The thing to watch is how seldom they slip.</p>
          <p>A real key of 2,048 bits needs ${link("https://arxiv.org/abs/2505.15917", "6.5 billion operations")} of a costlier kind, and no machine is anywhere near that steady by itself. The plan is to let many qubits stand in for one good one, each watching the others for mistakes. Most of the argument about when this arrives is an argument about how many.</p>
          <figure class="turn-wide turn-chart">
            ${chart}
            <figcaption>Each dot is a published estimate of the qubits it would take to break a 2,048-bit RSA key, and how long they would need. Each line up is a hundred times more. The two thick lines are what there is at the end of 2026.</figcaption>
          </figure>
          <p>The dots have come down by more than forty thousand times since ${link("https://arxiv.org/abs/1208.0928", "2012")}, and no machine had anything to do with it. People found shorter sums, and better ways to catch the slips, on paper. Read the small print as well: the estimate with the fewest qubits, ${link("https://arxiv.org/abs/2603.28627", "11,000 atoms")}, would be at it for more than a century, and ${link("https://arxiv.org/abs/2610.37839", "the one of October 2026")} supposes a kind of qubit that never makes one of the two sorts of mistake. In June 2026 a laboratory ${link("https://arxiv.org/abs/2606.02715", "held 11,000 atoms still")} at once, but to hold an atom is not to compute with it. We do not know when the two will meet, and nor does anybody who gives you a year.</p>

          <h2 id="kept">What is sent today can be opened later</h2>
          <p>It matters now all the same, because whoever can copy what you send can keep it. That is not a fancy. In 1943 American codebreakers set to work on copies of Soviet telegrams, in a project later called Venona. They read the first in 1946, and ${link("https://www.wilsoncenter.org/article/venona-project-and-vassiliev-notebooks-index-and-concordance", "they were still at it in 1980")}, on messages that were by then more than thirty years old.</p>
          <p>A key on the web does two jobs, and this splits them. It agrees a secret, and it proves who you are talking to. A secret agreed today has to hold for as long as what it protects is worth reading. A proof only has to hold for the moment when you connect, because to forge it in 2040 does not let anybody into a conversation that ended in 2027. So the first job had to change at once and the second could wait, and that is just what we found.</p>
          <figure class="turn-wide">
            <dl class="turn-sites">
              <div><dt>How they agree a secret</dt><dd>${strokes(fresh.length)}<span>102 of 113 use the new way</span></dd></div>
              <div><dt>How they prove who they are</dt><dd>${strokes(0)}<span>None does. 68 use RSA, and 45 an elliptic curve</span></dd></div>
            </dl>
            <figcaption>113 well-known sites, a stroke for each. The eleven that still agree a key in the old way include Amazon, Netflix, GitHub and Reuters.</figcaption>
          </figure>
          <p>Across the sites that Cloudflare serves, ${link("https://blog.cloudflare.com/radar-2026-year-in-review/", "73% of the connections that people made")} at the end of 2026 were sealed the new way. <span id="visit" hidden></span></p>
          <p>Proof is slower to change because the new kind is large. A signature by the new standard, ML-DSA, ${link("https://www.rfc-editor.org/rfc/rfc9881", "takes 2,420 bytes at the least")}, where an elliptic curve needs about 64, and a single visit takes several. Chrome ${link("https://blog.google/security/cultivating-a-robust-and-efficient-quantum-safe-https/", "does not mean to put them in ordinary certificates")} and is working on another kind, which it plans to open to more authorities in the third quarter of 2027.</p>

          <h2 id="new">The new locks have a pattern too</h2>
          <p>What those 102 sites use is ${link("https://csrc.nist.gov/pubs/fips/203/final", "ML-KEM")}, and it has to have structure, for the reason above. Its structure is a grid of points in hundreds of directions at once, called a lattice, and every sum done on it is made slightly wrong on purpose. The grid lets two strangers meet. The small errors are there so that nothing lines up for anybody else. That this is enough has not been proved. It is what is left standing after years of people trying to knock it down.</p>
          <p>Others did not stand. In February 2022 one of NIST's three finalists for signatures, Rainbow, was ${link("https://eprint.iacr.org/2022/214", "broken in a weekend on a laptop")}. That July SIKE, which had just been put through to a fourth round, ${link("https://eprint.iacr.org/2022/975", "fell in ten minutes")} to one core of an ordinary computer. It took no quantum machine to do either. And in April 2024 ${link("https://eprint.iacr.org/2024/555", "a paper")} claimed a quantum way into lattices themselves, ${link("https://blog.cryptographyengineering.com/2024/04/16/a-quick-post-on-chens-algorithm/", "though not at the sizes in use")}. For eight days nobody knew. Then two people, each on their own, found a mistake in its ninth step.</p>
          <p>That is why nobody has thrown the old lock away. What your browser agrees is called X25519MLKEM768, and the name is two names: an elliptic curve from 2006, and ML-KEM. Both are done and the results are mixed, so a listener has to break the two of them. If ML-KEM turns out to be another SIKE, you will be exactly as safe as you were before it came.</p>

          <h2 id="do">What to do about it</h2>
          <p>Change how your own servers agree keys, because that is the part that cannot wait and the easy one. ${link("https://openssl-library.org/news/openssl-3.5-notes/", "OpenSSL 3.5")} offers the new way without being asked, and ${link("https://www.openssh.com/pq.html", "OpenSSH")} has preferred one like it since 2022 and now warns you when a server has none. Then look for proofs that have to last: the key built into a car, a meter or a controller, which decides for the next twenty years whose updates it will take. Those are the signatures to change first, since there may be no second chance. Leave AES-128 alone. The British dates are ${link("https://www.ncsc.gov.uk/guidance/pqc-migration-timelines", "2028 to have found everything, 2031 for what matters most, and 2035 for the rest")}.</p>

          <h2 id="left-out">What this leaves out</h2>
          <ul class="turn-end turn-wide">
            <li><b>Half of the algorithm.</b> The machine reads a remainder before it reads an answer, and is left with the steps that gave it. We always show the steps that leave 1. The others give the same picture. Nor do we draw how the remainders are worked out, although that is where nearly all of the operations go.</li>
            <li><b>A proper size.</b> The usual rule for 21 would be to try 512 steps at once and not 128. With more steps the curls are tighter and the right answers stand straighter.</li>
            <li><b>What a slip is.</b> Here each slip spoils the run in no particular way, so its answer might as well have been drawn by lot. Real ones have habits. The counts are Gidney's, for operations that join two qubits, and the list in no order is given as many as 21.</li>
            <li><b>Elliptic curves.</b> They have a rhythm in two directions, and smaller keys. They would fall before RSA does: ${link("https://arxiv.org/abs/2603.28846", "one estimate of March 2026")} is under half a million qubits, for minutes.</li>
            <li><b>Other uses.</b> Quantum computers may do more good for chemistry than harm to keys. That is another page.</li>
            <li><b>Sending keys by light.</b> Quantum key distribution is a different thing, which uses no quantum computer. It cannot tell you who is at the other end, and ${link("https://www.ncsc.gov.uk/whitepaper/quantum-networking-technologies", "the NCSC recommends")} the new mathematics instead.</li>
            <li><b>Our count.</b> One connection to each site, from one computer, with two programs (${file.with.join(", and ")}), which agreed about all 113. Large sites can answer differently in another country or next week. ${old.map(([name]) => name).sort().join(", ").replace(/, (\S+)$/, " and $1")} were the eleven.</li>
          </ul>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}quantum-page.js?v=${V}"></script>
  </body>
</html>
`;
if (/[\u2013\u2014]/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) throw new Error("quantum: there is a dash in the text.");

const entry = (label, detail, id, terms) => ({ label, type: "Quantum", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Quantum", `${title} Drawn arrow by arrow`, "", ["quantum", "quantum computing", "quantum computer", "quantum theory", "qubit", "superposition", "quantum threat"]),
  entry("Shor's algorithm", "Find the rhythm in 15 or 21, and see why the wrong answers cancel", "figure", ["shor", "shor's algorithm", "factoring", "factor 15", "factor 21", "break rsa", "period finding", "quantum fourier transform", "interference"]),
  entry("Grover's algorithm, and why AES is safe", "A lock with no pattern leaves a quantum computer only the square root", "rhythm", ["grover", "grover's algorithm", "aes quantum", "aes-128 quantum", "quantum search"]),
  entry("Why public keys have a pattern to find", "What lets two strangers agree a secret is what the machine reads", "why", ["why rsa is breakable", "hidden subgroup", "discrete logarithm"]),
  entry("How near a quantum computer is to breaking RSA", "What it would take, on paper, from a billion qubits to 23,000", "slips", ["q-day", "crqc", "logical qubit", "physical qubits", "quantum error correction", "rsa-2048 quantum", "gate fidelity"]),
  entry("Harvest now, decrypt later", "Why key agreement had to change first, and which of 113 sites have", "kept", ["harvest now decrypt later", "store now decrypt later", "x25519mlkem768", "post-quantum key agreement", "venona"]),
  entry("ML-KEM, and the locks that did not last", "Lattices, SIKE, Rainbow, and why both keys are used together", "new", ["ml-kem", "kyber", "lattice", "learning with errors", "sike", "rainbow signature", "fips 203", "hybrid key exchange"]),
  entry("Post-quantum cryptography: what to change", "Servers first, then whatever has to be believed for twenty years", "do", ["post-quantum cryptography", "post quantum", "pqc", "quantum safe", "quantum resistant", "ml-dsa", "dilithium", "pqc migration"]),
  entry("Quantum key distribution", "What it is not, and what the NCSC says", "left-out", ["quantum key distribution", "qkd", "quantum cryptography"])
];

let stale = false;
for (const [name, body] of [["index.html", html], ["index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, FOLDER, name), was = existsSync(path) ? readFileSync(path, "utf8").replaceAll("\r\n", "\n") : ""; if (was === body) continue;
  if (CHECK) { console.error(`STALE ${FOLDER}/${name}: run node scripts/build-quantum.mjs`); stale = true; } else { writeFileSync(path, body); console.log(`wrote ${FOLDER}/${name}`); }
}
if (stale) process.exit(1);
console.log(`Quantum: ${sites.length} sites, ${fresh.length} of them changed${CHECK ? ", up to date" : ""}`);
