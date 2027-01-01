import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLES, LABEL } from "../packets/build.js";
import { TUNNELS, fit } from "../packets/fit.js";
import { read, tape } from "../packets/read.js";
import { fits, packets, unpack } from "../packets/weigh.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Packets (/packets/): an essay on what the length of a page gives away, round one live figure, and
 * then two tools: take a packet apart, and what its labels cost. measure-lengths.py weighed every
 * page that nhs.uk lists into packets/pages.json and counted.json. weigh.js says which pages fit
 * what was seen, build.js makes real packets, read.js takes any packet apart and fit.js does the
 * sizes: none of them has a page, so the tests can check them. packets-page.js draws the figure
 * and tools.js the tools. This writes packets/index.html and index.json, the Ctrl+K entries. Run
 * `node scripts/build-packets.mjs`; CI runs it with --check and fails if the committed output is
 * stale.
 *
 * The text quotes its own counts, and `must` stops the build when the two no longer agree. After
 * measuring again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/packets/";
const V = "pk17"; // the page's scripts name it too

const json = (file) => JSON.parse(readFileSync(resolve(ROOT, "packets", file), "utf8"));
const pages = unpack(json("pages.json")), now = json("counted.json");
const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
const n = (count) => count.toLocaleString("en-GB"), per = (share, digits = 0) => `${(share * 100).toFixed(digits)}%`;
const step = (block) => now.steps.find((one) => one.block === block);
// Words in the text that change the figure at the top, or open something in one of the tools.
const show = (words, { walk, pad } = {}) => `<button type="button" class="seal-see"${walk ? ` data-walk="${walk}"` : ""}${pad ? ` data-pad="${pad}"` : ""}>${words}</button>`;
const ask = (words, what) => `<a class="seal-see" href="${PATH}#${what}">${words}</a>`;
const ASTHMA = "/conditions/asthma/", WRAP = 26, asthma = pages.find((one) => one.path === ASTHMA), cut = packets(asthma.size, 1460);

/* ---------- the chart ---------- */
const WIDE = 720, chart = (() => {
  const top = 22, foot = 300, high = 362, left = 54, right = 500, x = (i) => left + (i / 5) * (right - left), y = (share) => foot - share * (foot - top);
  const rows = [[1, "Nothing added", "None", 5, 4], [16, "16 bytes, for 0.1% more", "16 bytes", 20, 30], [128, "128 bytes, for 0.8% more", "128 bytes", 5, 9], [256, "256 bytes, for 2% more", "256 bytes", 5, 9], [1024, "1,024 bytes, for 6% more", "1,024 bytes", 1, 4]];
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="How often a reader's page can be named, after each page they open. ${rows.map(([block]) => `${block === 1 ? "With nothing added" : `Filled up to ${n(block)} bytes`}: ${step(block).known.map((share) => per(share, 1)).join(", ")}`).join(". ")}.">
              ${[0, 0.25, 0.5, 0.75, 1].map((share) => `<path class="is-grid" d="M${left} ${y(share)}H${right}"/><text x="${left - 9}" y="${y(share) + 5}" text-anchor="end">${share * 100}%</text>`).join("")}
              ${[1, 2, 3, 4, 5, 6].map((k, i) => `<text x="${x(i)}" y="${foot + 27}" text-anchor="middle">${k}</text>`).join("")}<text x="${(left + right) / 2}" y="${high - 4}" text-anchor="middle">Pages opened, one link after another</text>
              ${[...rows].reverse().map(([block, words, short, down, low]) => { const { known } = step(block), kind = block === 1 ? " is-bare" : ""; return `<path class="is-line${kind}" d="${known.map((share, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(share).toFixed(1)}`).join("")}"/>${known.map((share, i) => `<circle class="is-dot${kind}" cx="${x(i).toFixed(1)}" cy="${y(share).toFixed(1)}" r="4"/>`).join("")}<text class="is-name is-extra" x="${right + 14}" y="${(y(known[5]) + down).toFixed(1)}">${words}</text><text class="is-name is-phone" x="${right + 14}" y="${(y(known[5]) + low).toFixed(1)}">${short}</text>`; }).join("")}
            </svg>`;
})();

/* ---------- the page ---------- */
const title = "Nobody can read the page you opened. They can weigh it.";
const description = "Encryption hides every word on a page and leaves its length in plain sight. Every page on the NHS's web site, weighed, and how little it takes to tell them apart.";
const must = (ok, what) => { if (!ok) throw new Error(`packets: the text says something that the counts do not: ${what}`); };
const known = (block) => step(block).known.map((share) => per(share, 1)).join(" ");
must(now.listed === 3226 && now.pages === 3222 && pages.length === 3222 && now.minutes === 22, "3,222 pages of 3,226, in 22 minutes");
must(now.share["1"] === 1802 && now.share["2"] === 1020 && step(1).most === 5, "1,802 alone, 1,020 in pairs, five at most");
must(known(1) === "55.9% 99.9% 99.9% 99.9% 99.9% 99.9%", `nothing added: ${known(1)}`);
must(known(16).startsWith("2.3% 78.0%") && known(128) === "0.5% 5.2% 22.9% 51.4% 66.9% 71.1%" && known(1024) === "0.2% 0.2% 0.4% 0.7% 1.1% 1.5%", `padded: ${known(16)}, ${known(128)}, ${known(1024)}`);
must(per(step(16).extra, 1) === "0.1%" && per(step(128).extra, 1) === "0.8%" && per(step(256).extra) === "2%" && per(step(1024).extra) === "6%", "what it costs");
must(step(128).crowd[0] === 86 && step(1024).crowd[0] === 803 && step(1024).crowd[5] === 115, "the crowds");
must(now.both === 3180 && per(now.both / now.pages, 1) === "98.7%" && now.question.join() === "192", "3,180 with the question as well");
must(now.loads === 60 && now.right === 60 && now.whole === 59, "60 loads of 60");
must(now.onward === 8 && Math.log2(now.pages).toFixed(1) === "11.7", "eight links, 11.7 bits");
must(asthma.size === 12888 && cut.full === 8, "asthma is 12,888 bytes");
must(asthma.size + WRAP === LABEL && fits(pages, [asthma.id]).length === 1, "asthma's label says 12,914, and nothing else is as long");
const sealed = (id) => tape(read(EXAMPLES.find((one) => one.id === id).bytes)).find((row) => row.sealed).size, inside = EXAMPLES.find((one) => one.id === "http").bytes.length - 14;
must(inside === 102 && sealed("vpn") === Math.ceil(inside / 16) * 16 + 16 && sealed("vpn") === 128, "102 bytes become 128 inside the VPN");
must(fit({ size: 1 }).labels === 40 && fit({ size: 1, tunnel: "wireguard" }).labels === 100, "40 and 100 bytes of labels");

const url = `${SITE}${PATH}`;
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Network packets and traffic analysis", datePublished: now.measured, author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };
const choose = (id, label, options, on = options[0][0]) => `<label class="visually-hidden" for="${id}">${label}</label><select id="${id}">${options.map(([value, words]) => `<option value="${value}"${value === on ? " selected" : ""}>${words}</option>`).join("")}</select>`;
const typed = (id, label, value) => `<label class="visually-hidden" for="${id}">${label}</label><input type="text" id="${id}" value="${value}" autocomplete="off" autocapitalize="off" spellcheck="false" />`;

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Packets: what the length of a page gives away | Paracausal Telemetry</title>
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
    <link rel="stylesheet" href="${PATH}packets.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#essay">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "Packets", current: "" })}
      <main class="seal">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Packets</span></nav>
        <header class="seal-head">
          <h1>${title}</h1>
          <div>
            <p>Encryption hides every word on a page, and leaves its length in plain sight. That sounds like very little to go on. But a web site is a fixed set of pages, and on the NHS's web site 56% of them have a length that no other page has. Follow one link, and it is 99.9%.</p>
            <p class="seal-when">Measured from the 3,222 pages that nhs.uk listed on 1 January 2027, each fetched once, the way a browser gets it. This is not a fault in the NHS's site. Any site that does not hide its lengths is the same.</p>
          </div>
        </header>

        <section class="seal-live" id="figure" aria-label="What the length of a page gives away">
          <div class="seal-say" aria-live="polite">You open <div class="seal-pick"><label class="visually-hidden" for="first">A page on nhs.uk, by its title</label><input type="text" id="first" value="Asthma" role="combobox" aria-expanded="false" aria-controls="found" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" /><ul id="found" role="listbox" aria-label="Pages with that in the title" hidden></ul></div><span id="then">.</span> <span id="said">Nobody on the way can read it, but everybody on the way can see that it is ${n(asthma.size)} bytes long.</span> <b id="crux">No other page on the site is.</b></div>
          <div class="seal-hill">
            <canvas id="hill" role="img" aria-label="Every page on the site as a square, shortest on the left. The ones that fit what was seen are lit."></canvas>
            <div class="seal-axis" aria-hidden="true"><span>4,000<i> bytes</i></span><span>6,000</span><span>8,000</span><span>10,000</span><span>12,000</span><i>14,000 and longer</i></div>
            <p class="seal-point" id="point">Each square is one page. Point at one to see which, or press it to open it.</p>
          </div>
          <div class="seal-pad"><label for="pad">Hide them by padding</label><input type="range" id="pad" min="0" max="10" value="0" /><p id="much" aria-live="polite"></p></div>
          <div class="seal-both">
            <div class="seal-next"><div id="next"></div><p id="back" hidden><button type="button" class="seal-see">Go back to the first page</button></p></div>
            <div class="seal-sees"><p>What goes past on the line: a number that anybody can read, and a seal that nobody can open.</p><ol id="line"></ol><p id="filler" hidden>The empty part is filler. It is sealed too, so nobody outside can tell where it starts.</p></div>
          </div>
          <noscript><p>The drawing and the two tools need JavaScript. The text, the chart and the counts do not.</p></noscript>
        </section>

        <article class="seal-text" id="essay">
          <h2 id="why">Why the length has to show</h2>
          <p>A packet is a piece of a message with a label on the front. Every router on the way reads the label, because it cannot pass on what it cannot address. It also has to know where one packet stops and the next begins. So since ${link("https://www.rfc-editor.org/rfc/rfc791", "1981")} the label on every packet has said two things in the clear: where it is going, and how many bytes long it is.</p>
          <p>Encryption came later and works inside that label. Your browser and the site agree a key, and from then on nobody between them can read a word of the page, or change one without it showing. But a seal cannot be opened until all of it has arrived, so the other end has to be told how much to wait for. TLS, which does the sealing on the web, writes that on the outside as well.</p>
          <figure class="seal-wide">
            <dl class="seal-packet">
              <div><dt>IP, for routers</dt><dd>From the NHS's web server, to you. This packet is <strong>1,500 bytes</strong></dd></div>
              <div><dt>TCP, for the ends</dt><dd>For your browser. Goes after the piece you have just had</dd></div>
              <div><dt>TLS, for the ends</dt><dd>Sealed. Wait for <strong>12,914 bytes</strong></dd></div>
              <div class="is-sealed"><dt class="visually-hidden">The page</dt><dd>The page about asthma</dd></div>
            </dl>
            <figcaption>The packet in which a page begins. The three labels in front of the seal can be read by anybody it passes.</figcaption>
          </figure>
          <p>The page about asthma is 12,888 bytes. The NHS's server seals it in one piece with 26 bytes of wrapping, and the label says 12,914. We went back and loaded pages 60 times, looking only at the labels, and every time they gave the length of the page to the byte. Sealing it in smaller pieces would change nothing, because the pieces add up.</p>

          <h2 id="weighed">3,222 pages, weighed</h2>
          <p>A length only means something next to a list of other lengths. So we fetched every page that nhs.uk lists and wrote down how long each one is when it is sent. 1,802 have a length to themselves. Another 1,020 share theirs with one other page, and no length is shared by more than five.</p>
          <p class="seal-note">Four of the 3,226 on the list did not answer with a page: three had moved, and one was missing.</p>
          <p>Nobody planned it. Pages are written by people, and a word more or less changes the length. They are also squeezed before they are sent, so the length ends up depending on every sentence. The pages scatter over a range of several thousand lengths, and mostly they do not land on each other.</p>
          <p>Then somebody follows a link, and the rest come apart as well. If two pages are the same length, the next page has to be one that the right one links to, and it hardly ever fits both. After a single link, 99.9% of readers could be on one page and no other.</p>
          <p>That counts only the answer. The question has a length too, and it holds the address of the page. Put the two lengths together and 3,180 of the 3,222 pages can be named from the first one that is opened.</p>

          <h2 id="history">Thirty years of knowing</h2>
          <p>None of this is a discovery. Bennet Yee pointed it out in June 1996, when encryption on the web was new. David Wagner and Bruce Schneier put it in their ${link("https://www.schneier.com/wp-content/uploads/2016/02/paper-ssl.pdf", "review of SSL 3.0")}, the ancestor of what is used today, and added that a search engine could easily list every address of a given length whose page is a given length. That is what we have done here, and it took 22 minutes.</p>
          <p>In 2014 researchers at Berkeley and Intel tried it on ten real sites, the Mayo Clinic's and Planned Parenthood's among them, with pictures, cookies and saved copies all getting in the way. They still named ${link("https://www.petsymposium.org/2014/papers/Miller.pdf", "nine pages in ten")}.</p>

          <h2 id="cure">The cure, and what it costs</h2>
          <p>The cure is to fill every page up to a round number with bytes that mean nothing. ${show("Fill them to the next 128 bytes", { walk: ASTHMA, pad: 128 })}, and the share that can be named from one length falls from 56% to half of one per cent, for 0.8% more traffic. The hill goes flat, and a length now fits 86 pages where it used to fit one.</p>
          <p>But nobody opens one page. With that same padding, a reader who follows one link can be named 5% of the time, and after three links it is more than half. Each page opened takes back a part of what was bought.</p>
          <figure class="seal-wide seal-chart">${chart}
            <figcaption>How often the page somebody is on can be named from lengths alone. One line for each amount of padding. A reader started on every page of the site, three times over, and followed links at random.</figcaption>
          </figure>
          <p>It is easier to see why if the leak is counted in bits, which are yes or no questions. Picking one page out of 3,222 takes 11.7 of them. But a page here links to about eight others, and picking one of those takes only three. So padding has to hide nearly everything about the first page, and then go on hiding it from somebody who needs to learn less each time.</p>
          <p>It can be done. ${show("Fill every page to the next 1,024 bytes", { walk: ASTHMA, pad: 1024 })} and after six pages the reader is still one of 115, and can be named 1.5% of the time. The price is 6% more traffic.</p>

          <h2 id="whose">Whose job it is</h2>
          <p>So the leak is thirty years old, the cure is known, and it is not expensive. The tools are in place too. TLS has had room for padding since 2018, and HTTP/2, which carries the page inside it, since 2015. What is missing is anybody whose job it is.</p>
          <p>The standards say so themselves. TLS says that choosing how much to pad is ${link("https://www.rfc-editor.org/rfc/rfc8446#section-5.4", "beyond its scope")}, and that the layer above may be a better place for it. HTTP/2 is the layer above. It says that its own padding is ${link("https://www.rfc-editor.org/rfc/rfc9113#section-10.7", "no replacement for the kind that TLS has")}. Each of them is right, because neither can see which pages a site has. Only the site can, and the site is not the one being watched. It would pay the 6%, and its readers would have no way to tell that it had.</p>

          <h2 id="worth">Why it was still worth it</h2>
          <p>It would be easy to conclude that encrypting the web was for nothing. Turkey shows why it was not. In April 2017 its government wanted two articles taken off Wikipedia, and Wikipedia refused. Turkish law allows a single address to be blocked, or a whole site where that cannot be done. Two years earlier Wikipedia had ${link("https://diff.wikimedia.org/2015/06/12/securing-wikimedia-sites-with-https/", "turned encryption on for everybody")}, so nobody outside could tell which article was being asked for. The regulator said that blocking only the two was ${link("https://globalfreedomofexpression.columbia.edu/cases/the-case-of-wikimedia-foundation-inc-and-others/", "technically impossible")}. It was all of Wikipedia or none of it.</p>
          <p>It was all of it, for ${link("https://netblocks.org/reports/turkey-restores-wikipedia-access-QyKp568D", "991 days")}, until the Constitutional Court ruled against the ban. But researchers at Harvard, looking across the world, found ${link("https://cyber.harvard.edu/publications/2017/04/WikipediaCensorship", "less censorship of Wikipedia")} a year after the change than before it. Given a choice between everything and nothing, more censors settled for nothing.</p>
          <p>And yet the length of each article was there on the line the whole time. Why did it not help the censor? Because it comes too late. A page cannot be weighed until it has been sent, and by then the reader has it. Somebody who wants to stop you reading has to decide at the start, when nothing has been weighed. Somebody who only wants to know what you read can wait for the end.</p>
          <p>So the same seal beats the censor and hardly slows the watcher. Whether it is enough depends on which of them you are hiding from.</p>

          <h2 id="others">A short list of things to say</h2>
          <p>It is not only web pages. The same thing happens wherever a listener knows roughly what might be said and can measure how much was. Films are sent a few seconds at a time, and busy scenes take more bytes. In 2017 two researchers at West Point used that to tell ${link("https://archang31.gitlab.io/docs/pubs/CODASPY17_Kranch_Reed_IdentifyingHTTPSNetflix.pdf", "42,027 Netflix videos")} apart, and named 199 of 200 that they tried. Chatbots answer a word or so at a time, and in 2024 the lengths of those pieces were enough to work out ${link("https://arxiv.org/abs/2403.09751", "what 55% of the answers were about")}. By the end of 2025 OpenAI and Microsoft were adding ${link("https://www.microsoft.com/en-us/security/blog/2025/11/07/whisper-leak-a-novel-side-channel-cyberattack-on-remote-language-models/", "a random amount of filler")} to every piece.</p>
          <p>Where somebody has made it their job, the answer is usually to make the sizes the same. Tor sends nearly everything in ${link("https://spec.torproject.org/tor-spec/cell-packet-format.html", "pieces of one size")}. Encrypted DNS is meant to fill ${link("https://www.rfc-editor.org/rfc/rfc8467", "questions to 128 bytes and answers to 468")}. OpenSSH sends what you type ${link("https://www.openssh.com/txt/release-9.5", "on a steady beat")}, and goes on with false keystrokes after you stop, because the gaps between keys say something about which keys they were.</p>
          <p>A VPN does less than people hope. It hides which site you are on, and that matters, because a length means nothing without a list to hold it against. But WireGuard, a common one, only fills each packet ${link("https://www.wireguard.com/protocol/", "to the next 16 bytes")}. ${show("Do that to these pages", { walk: ASTHMA, pad: 16 })} and one link later 78% of readers can be named. It also hands the same view to whoever runs the VPN.</p>

          <h2 class="seal-part" id="labels">Read the labels yourself</h2>
          <p>A message is packed from the inside out. It goes inside a label for the program that wants it, which goes inside one for the computer that the program is on, which goes inside one for the next machine along the way. Each label has a different reader, and every reader has to be able to read theirs. So the most that encryption can hide is what the innermost label is wrapped round.</p>

          <div class="seal-wide seal-full seal-tool" id="read-tool">
            <div class="seal-say">Take apart <span class="seal-keep">${choose("read-which", "Which packet to take apart", [...EXAMPLES.map((one) => [one.id, one.name]), ["own", "a packet of your own"]])}.</span> <span id="read-said" aria-live="polite"></span></div>
            <div class="seal-own" id="read-own" hidden><label for="read-bytes">Its bytes in hex, or as Wireshark, tcpdump -x or xxd copy them. They stay in this browser.</label><textarea id="read-bytes" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <div class="seal-apart" id="read-apart"><div id="read-tape" role="group" aria-label="The bytes of the packet, label by label. Arrow keys move along them"></div></div>
          </div>
          <p>Open ${ask("a browser's first words to a secure site", "read-hello")}. The two ends have no key yet, so nothing in it can be sealed, and the name of the site is there in plain letters. It is why we could take the name as known. Since March 2026 there has been a standard for sealing that as well, and it has ${link("https://www.rfc-editor.org/rfc/rfc9849.html#section-6.1.3", "a section on padding")}, because the length of a sealed name can give the name away.</p>
          <p>Then open ${ask("the same request inside a VPN", "read-vpn")}. A whole packet has been sealed inside another, labels and all, and the only place it says it is going is the VPN. But its length came through. The packet inside is 102 bytes. WireGuard fills it up to 112 and adds a seal of 16, and 128 is what goes past.</p>
          <p class="seal-note">Each of these was made for this page, with addresses that are set aside for examples. The lengths and the checks in them are real, and the sealed parts are noise. Anything you paste is read in this browser, and is never sent or put in the address of the page. Packets can hold names and passwords, so take care where else you paste one.</p>

          <h2 id="fit">What the labels cost</h2>
          <p>A line carries packets up to a certain size and no bigger, which is its MTU. On Ethernet that is 1,500 bytes. Every packet needs a full set of labels, and they come out of the same 1,500. A tunnel puts a second set round the first.</p>
          <div class="seal-wide seal-tool" id="fit-tool">
            <div class="seal-say">Send ${typed("fit-size", "How much to send, in bytes", "4,000")} bytes over <span class="seal-keep">${choose("fit-six", "Which kind of address", [["4", "IPv4"], ["6", "IPv6"]])},</span> in <span class="seal-keep">${choose("fit-tunnel", "Inside a tunnel or not", Object.entries(TUNNELS).map(([id, one]) => [id, one.name]))},</span> on a line with an MTU of <span class="seal-keep">${typed("fit-mtu", "The biggest packet that the line carries, in bytes", "1,500")}.</span> <span id="fit-said" aria-live="polite"></span></div>
            <div id="fit-drawn"><ol class="seal-bars" id="fit-bars" aria-hidden="true"></ol><p id="fit-sum"></p><dl class="seal-sums" id="fit-sums"></dl></div>
          </div>
          <p>So a short message is mostly label. ${ask("A single byte", "fit=1500,4,none,1")} needs 40 bytes of them, and ${ask("through WireGuard", "fit=1500,4,wireguard,1")} 100. It is one reason why hiding a length by filling up is cheap for a page and dear for a keystroke.</p>
          <p>The length on the outside also does some good. A packet that is too big for a line further on is dropped by the router there, which can see that it is too big without knowing what it is, and ${link("https://www.rfc-editor.org/rfc/rfc1191", "sends back the size that would fit")}. If a firewall throws that message away, the sender is never told. Then small things work and large ones hang: you can sign in, and the first long page never arrives. Let it through. In IPv4 it is ICMP type 3, code 4, and in IPv6 it is type 2.</p>
          <p class="seal-note">That failure is ${link("https://www.rfc-editor.org/rfc/rfc2923#section-2", "common enough to have a name")}, a black hole. The labels counted here are IP, TCP and the tunnel's own. Ethernet's is on top of the 1,500, and TLS adds 22 bytes to every piece that it seals. IPsec is counted with AES-GCM.</p>

          <h2 id="left-out">What this leaves out</h2>
          <ul class="seal-end seal-wide">
            <li><b>Pictures.</b> Only the page itself was weighed. Most pages bring pictures and scripts as well, each with a length of its own, and a browser that has them already does not ask again. That makes a real page load messier than these, and the 2014 study is the better guide to how much.</li>
            <li><b>Real browsers.</b> The 60 loads came from a script that asks as a browser does, without cookies or a page that it came from. Those make the question longer, by an amount that changes, so its length is harder to use than it is here.</li>
            <li><b>The name of the site.</b> We took it as known. It usually is, because it shows when the connection opens, and in the look-up before that.</li>
            <li><b>Other ways in.</b> Our readers follow links in the body of a page. Somebody who goes by the menu or a search engine is harder to follow.</li>
            <li><b>Time.</b> Pages are edited, and an edit changes the length. These are the lengths of one evening.</li>
            <li><b>What you pick.</b> The pages you open in the figure are worked out in this browser. They are not sent anywhere, and no part of nhs.uk is loaded.</li>
            <li><b>Licence.</b> The titles of the pages contain public sector information licensed under the ${link("https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", "Open Government Licence v3.0")}. <a href="/packets/licences.txt">What was kept and changed</a>.</li>
          </ul>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <p class="visually-hidden" id="copied" role="status"></p>
    <script type="module" src="${PATH}packets-page.js?v=${V}"></script>
  </body>
</html>
`;
if (/[\u2013\u2014]/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) throw new Error("packets: there is a dash in the text.");

const entry = (label, detail, id, terms) => ({ label, type: "Packets", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const header = (label, detail, id, terms) => entry(label, detail, `read-${id}`, terms);
const entries = [
  entry("Packets", `${title} Every page on the NHS's site, and then a packet reader`, "", ["packets", "packet", "network packet", "traffic analysis", "website fingerprinting", "what does https hide", "padding", "side channel", "how networks work"]),
  entry("What HTTPS hides, and what it does not", "The words, and not the length, the address or the name of the site", "why", ["https", "tls", "what can my isp see", "encryption in transit"]),
  entry("What a VPN hides, and from whom", "A packet inside a packet, and what still shows", "read-vpn", ["vpn", "tunnel", "tunnelling", "wireguard", "what does a vpn hide"]),
  entry("How a message is packed", "A label inside a label inside a label, and who reads each one", "labels", ["encapsulation", "decapsulation", "osi model", "osi", "tcp/ip model", "network layers"]),
  entry("Packet decoder", "Paste a packet in hex and see every field", "read-own", ["packet decoder", "hex dump", "decode packet", "pcap", "wireshark", "tcpdump", "dissect packet", "hex to packet"]),
  entry("Packet sizes, MTU and MSS", "How much of a packet is left for data, with or without a tunnel", "fit", ["mtu", "mss", "mtu calculator", "packet size", "fragmentation", "overhead", "path mtu", "jumbo frames", "black hole"]),
  header("TCP header", "Every field, bit by bit, with filters", "syn-tcp", ["tcp header", "tcp flags", "syn", "ack", "rst", "fin", "psh", "sequence number", "three way handshake"]),
  header("IPv4 header", "Every field, bit by bit, with filters", "http-ip", ["ip header", "ipv4 header", "ttl", "fragment offset", "dont fragment", "header checksum", "dscp"]),
  header("IPv6 header", "Every field, bit by bit, with filters", "ipv6-ipv6", ["ipv6 header", "hop limit", "flow label", "next header"]),
  header("UDP header", "Eight bytes, field by field", "dns-udp", ["udp header", "udp"]),
  header("Ethernet frame", "Hardware addresses, type and padding", "http-ethernet", ["ethernet frame", "ethernet header", "mac address", "ethertype", "frame"]),
  header("VLAN tag", "Four bytes that keep networks apart on one cable", "vlan-vlan", ["vlan tag", "802.1q", "dot1q", "trunk"]),
  header("ARP packet", "Who has this address?", "arp-arp", ["arp", "arp packet", "arp request", "arp spoofing"]),
  header("ICMP and ping packet", "What a ping looks like on the wire", "ping-icmp", ["icmp", "icmp header", "ping packet", "echo request"]),
  header("DNS packet", "A question for a name, and its answer", "dns-dns", ["dns packet", "dns header", "dns query", "dns response"]),
  header("TLS Client Hello", "The first message of a secure connection, with the site's name in it", "hello-tls", ["client hello", "tls handshake", "sni", "server name indication", "ja3", "ja4", "encrypted client hello"]),
  header("TLS record", "The start of a sealed page, with its length on the outside", "page-tls", ["tls record", "application data", "tls header"]),
  header("WireGuard packet", "What a VPN looks like from outside", "vpn-wireguard", ["wireguard packet", "vpn packet"]),
  header("VXLAN packet", "A whole frame inside UDP", "vxlan-vxlan", ["vxlan", "vni", "overlay network", "network virtualisation"])
];

let stale = false;
for (const [file, content] of [["packets/index.html", html], ["packets/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-packets.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
const words = html.match(/<article[\s\S]*<\/article>/)[0].replace(/<svg[\s\S]*?<\/svg>|<select[\s\S]*?<\/select>|<[^>]+>/g, " ").split(/\s+/).length;
console.log(`Packets: ${n(now.pages)} pages weighed, ${EXAMPLES.length} packets, ${n(words)} words${CHECK ? ", up to date" : ""}`);
