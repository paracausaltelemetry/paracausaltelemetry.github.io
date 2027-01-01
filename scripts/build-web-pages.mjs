import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CHECKS, TRIES } from "../web-pages/checks.js";
import { EXAMPLES as SAID, KINDS } from "../web-pages/headers.js";
import { FILES, HOSTS, START, SWITCHES as HOW, words as loadWords } from "../web-pages/load.js";
import { ASKS, BROWSERS, COOKIES, FROMS, GUARDS, READERS } from "../web-pages/sites.js";
import { LET, PLACES, REACH, SWITCHES as LOCKS, WAYS, ZONES, letIn } from "../web-pages/stranger.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * How a web page works (/web-pages/): what a browser fetches and draws, what the visitor can change,
 * what one site may do with another, what a stranger's script could reach, and what a site says
 * before its page. load.js, checks.js, sites.js, stranger.js and headers.js hold the rules and the
 * words: none of them has a page, so the tests can check them. web-pages-page.js draws. This writes
 * web-pages/index.html and index.json, the Ctrl+K entries. Run `node scripts/build-web-pages.mjs`;
 * CI runs it with --check and fails if the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/web-pages/";
const V = "wb7"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["load", "Opening a page"], ["checks", "Who checks"], ["sites", "From another site"], ["stranger", "A stranger's script"], ["says", "What the site says"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="web-view" data-view="${id}" aria-labelledby="web-title-${id}" hidden>
            <h2 class="visually-hidden" id="web-title-${id}">${title}</h2>
            ${inside}
          </section>`;
const group = (name, part, inside, more = "") => `<div class="web-pick${more}"><h3 id="web-${part}">${name}</h3><div role="group" aria-labelledby="web-${part}" data-part="${part}">${inside}</div></div>`;
/** A row of buttons, one of them pressed. */
const pick = (name, part, items, more) => group(name, part, items.map(([id, label, small]) => `<button type="button" data-id="${id}" aria-pressed="false">${label}${small ? `<small>${small}</small>` : ""}</button>`).join(""), more);
/** Switches that can be on together. */
const flips = (name, part, all, more) => group(name, part, all.map((one) => `<button type="button" class="web-switch" data-flip="${one.id}" aria-pressed="false">${esc(one.name)}${one.what ? `<small>${esc(one.what)}</small>` : ""}</button>`).join(""), more);

const MUG = `<svg viewBox="0 0 120 100" aria-hidden="true"><path class="is-side" d="M24 18h58v56a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8z"/><path class="is-ear" d="M82 30h10a13 13 0 0 1 13 13v4a17 17 0 0 1-17 17h-6"/><path class="is-light" d="M34 28v40"/><path class="is-floor" d="M12 90h92"/></svg>`;
// What each part of the made-up page looks like: the thing that a visitor may change.
const LOOKS = { price: "£9.00 each", number: "2", points: "Pay with points", order: "Your order: 1042", remove: "Take it off the shop", none: "Pay £18.00" };
const first = loadWords(new Set(START));

const VIEWS = [
  view("load", "Opening a page", `<div class="web-choices">${flips("What is it like?", "how", HOW)}</div>
            <div class="web-two is-load">
              <div class="web-window" data-part="window" aria-hidden="true">
                <p class="web-bar"><i></i><span>https://shop.example/mugs</span></p>
                <div class="web-shop">
                  <p class="web-shop-top"><b>The mug shop</b><span class="web-basket">Basket: 2</span></p>
                  <div class="web-photo">${MUG}</div>
                  <div class="web-shop-words"><strong>A plain mug</strong><p>£9.00. Made by hand, and it goes in the dishwasher.</p></div>
                  <p class="web-shop-buttons"><span class="web-button">Put it in the basket</span><span class="web-button is-pay">Pay now</span></p>
                </div>
              </div>
              <div class="web-fall" data-part="fall">
                <div class="web-time"><button type="button" class="web-play" data-part="play">Play</button><p data-part="now"></p></div>
                <div class="web-scale"><div><label class="visually-hidden" for="web-time">Time since you opened the page</label><input type="range" id="web-time" data-part="time" min="0" max="1500" step="5" value="0" /></div></div>
                <ol data-part="files">${FILES.map((one) => `<li><button type="button" data-id="${one.id}" aria-pressed="false"><span class="web-file"><b>${one.what}</b><small>${one.host === "shop" ? one.name : HOSTS[one.host].name}</small></span><span class="web-lane"></span></button></li>`).join("")}</ol>
                <p class="web-ticks" data-part="ticks" aria-hidden="true"></p>
                <ul class="web-key"><li class="is-open">Finding it, and making a safe line</li><li class="is-wait">Waiting</li><li class="is-come">Coming in</li><li class="is-run">Running</li></ul>
              </div>
            </div>
            <div class="web-two is-even">
              <div class="web-told"><h3 class="web-title" data-part="title">${first.title}</h3><p data-part="say"></p><p data-part="told"></p></div>
              <div class="web-told web-point" aria-live="polite"><h3 data-part="name">${FILES[0].what}</h3><p class="web-from"><code data-part="from"></code></p><p data-part="does"></p><p data-part="may"></p><p data-part="took"></p></div>
            </div>`),
  view("checks", "Who checks", `<p class="web-ask">The page is on your computer, so you can change anything in it, and the shop cannot see that you did. Change something, and send it.</p>
            <div class="web-hands">
              <div class="web-side is-yours">
                <h3>On your computer</h3>
                <div class="web-page" role="group" aria-label="What do you change?" data-part="tries">${TRIES.map((one) => `<button type="button" data-id="${one.id}" aria-pressed="false"><span>${one.name}</span><i class="is-${one.id}">${LOOKS[one.id]}</i></button>`).join("")}</div>
                <p class="web-under" data-part="page"></p>
                <div class="web-sent"><h4>What is sent</h4><div data-part="sent"></div></div>
              </div>
              <div class="web-side is-shops">
                <h3>On the shop's computer</h3>
                ${flips("What does the shop do with it?", "checks", CHECKS, " is-tall")}
                <div class="web-receipt" data-part="receipt"><p data-part="answer"></p><dl data-part="lines"></dl></div>
              </div>
            </div>
            <div class="web-verdict" aria-live="polite"><h3 class="web-title" data-part="title">${TRIES[0].name}</h3><p data-part="say"></p><p class="web-missing" data-part="missing"></p></div>`),
  view("sites", "From another site", `<p class="web-ask">You are signed in to the shop, and you have another page open as well. Any page can make your browser ask the shop for something. What does it get?</p>
            <div class="web-choices">${pick("Which page is open?", "froms", FROMS.map((one) => [one.id, one.name, one.what]))}${pick("What does it do?", "asks", ASKS.map((one) => [one.id, one.name, one.what]))}</div>
            <div class="web-trip" data-part="trip">
              <div class="web-end is-page"><h3 data-part="from">${FROMS[0].name}</h3><p class="web-address" data-part="address"></p><p class="web-gets" data-part="gets"></p></div>
              <div class="web-tracks">
                <h3>Your browser</h3>
                ${[["sent", "The request"], ["cookie", "Your cookie"], ["read", "The answer"]].map(([id, name]) => `<div class="web-track" data-track="${id}"><i class="web-run"></i><p class="web-gate"><b>${name}</b><span data-says></span></p><i class="web-run"></i></div>`).join("\n                ")}
              </div>
              <div class="web-end is-shop"><h3>The shop</h3><p class="web-address"><span>https://</span><span>shop.example</span></p><p class="web-line"><code data-part="line"></code></p><p class="web-gets" data-part="done"></p></div>
            </div>
            <div class="web-two">
              <div class="web-told"><div aria-live="polite"><h3 class="web-title" data-part="title">${ASKS[0].name}</h3><p data-part="say"></p></div><dl class="web-steps" data-part="steps"></dl></div>
              <div class="web-sets">
                ${pick("Your browser is", "browsers", BROWSERS)}
                ${pick("The shop says on its cookie: SameSite=", "cookies", COOKIES)}
                ${pick("It says who else may read its answers", "readers", READERS)}
                ${flips("And it", "guards", GUARDS)}
                <p class="web-point">There is a second wall behind this one. On a computer, Chrome, Edge and Firefox run each site in a process of its own, so a page that gets round the rules still has no other site's secrets in its memory.</p>
              </div>
            </div>`),
  view("stranger", "A stranger's script", `<div class="web-choices">${pick("Where does the shop show what people type?", "places", PLACES)}${pick("What is typed?", "typed-examples", [])}</div>
            <div class="web-type"><label for="web-typed">Or type something yourself. It is only read here, and never run.</label><textarea id="web-typed" data-part="typed" rows="2" maxlength="400" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <div class="web-choices">${pick("How does the shop put it in its page?", "ways", WAYS)}${flips("And it has", "locks", LOCKS)}</div>
            <div class="web-three">
              <div><h3>What the shop sends to everybody</h3><pre class="web-code" data-part="line"></pre></div>
              <div><h3>What a browser makes of it</h3><ul class="web-tree" data-part="tree"></ul></div>
              <div><h3>What people see</h3><div class="web-seen" data-part="seen"></div></div>
            </div>
            <div class="web-verdict" aria-live="polite"><h3 class="web-title" data-part="title">A script</h3><p data-part="say"></p></div>
            <div class="web-reach"><h3>What the stranger can do on the screen of everybody who opens that page</h3><ul data-part="reach">${REACH.map((one) => `<li data-reach="${one.id}"><b>${one.name}</b><span>${one.what}</span></li>`).join("")}</ul></div>
            <div class="web-let" id="let">
              <h3 class="web-title">And a script that was let in</h3>
              <p class="web-ask">The shop uses a script from <code>count.example</code>, to count its visitors. One night a thief gets into that company, and changes the script. This is the shop's page for paying.</p>
              <div class="web-choices">${pick("How is that script on the page?", "lets", LET.map((one) => [one.id, one.name, esc(one.what)]))}</div>
              <div class="web-two">
                <div class="web-paying" data-part="paying"><p class="web-bar"><i></i><span>https://shop.example/pay</span></p><ul>${ZONES.map(([id, name]) => `<li data-zone="${id}">${name}</li>`).join("")}</ul><div class="web-guest" data-part="guest"><b>count.js</b><span data-part="guest-says"></span></div></div>
                <div class="web-told" aria-live="polite"><h3 data-part="let-title">${letIn("page").title}</h3><p data-part="let-say"></p></div>
              </div>
            </div>`),
  view("says", "What the site says", `<p class="web-ask">Before its page, a site sends some lines that you never see. They tell your browser what to be strict about. Paste the lines of a site, and they are put into plain words here. They stay in this browser.</p>
            <div class="web-choices">${pick("Or look at one of these", "examples", [...SAID.map((one) => [one.id, one.name]), ["this", "This site, now"]])}</div>
            <div class="web-two is-even is-says">
              <div><label class="visually-hidden" for="web-lines">What a site sends before its page</label><textarea id="web-lines" data-part="pasted" rows="17" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
                <div class="web-would" data-part="would"><h3>Would its page be allowed to do this?</h3><p class="web-form"><label for="web-kind">Fetch or send</label><select id="web-kind" data-part="kind">${KINDS.map(([id, name]) => `<option value="${id}">${name.toLowerCase()}</option>`).join("")}</select><label for="web-to">from or to</label><input type="text" id="web-to" data-part="to" value="https://free-mugs.example/a.js" autocomplete="off" autocapitalize="off" spellcheck="false" /></p><p aria-live="polite"><b data-part="yes"></b> <span data-part="because"></span></p></div>
              </div>
              <div class="web-told" aria-live="polite"><h3 class="web-title" data-part="title">${SAID[0].name}</h3><p data-part="say"></p><ul class="web-rows" data-part="rows"></ul></div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const here = (id, name) => `<a href="${PATH}#${id}">${name}</a>`;
const LOOK = [
  ["Open the tools", "F12, or Ctrl+Shift+I", "F12, or Ctrl+Shift+I", "Switch them on in Settings, under Advanced. Then Option+Command+I"],
  ["Every file, and when it came", "Network, and load the page again", "Network, and load the page again", "Network, and load the page again"],
  ["What the site said before its page", "Network, the first file, Headers", "Network, the first file, Headers", "Network, the first file, Headers"],
  ["The page as the browser has read it", "Elements", "Inspector", "Elements"],
  ["Your cookies, and what each of them says", "Application, then Cookies", "Storage, then Cookies", "Storage, then Cookies"]
];
const HAPPENED = [
  ["Bybit", "February 2025", "The staff of a crypto exchange approved payments on another company's web page. Thieves had got into the computer of a developer there, and changed the page for this one customer. It showed one payment and sent another to be signed. 1.5 billion dollars went.", `${here("let", "A script that was let in")}, and <a href="/threat-actors/lazarus/">Lazarus</a>`],
  ["McDonald's app", "2025", "The app looked at whether you had enough points for free food. The server did not, as a customer found.", here("checks-points", "Who checks the points")],
  ["Polyfill", "June 2024", "A small free script was on more than 100,000 sites when its address was sold. The new owner sent some visitors to other places.", here("let", "A script that was let in")],
  ["RoundPress", "2023 to 2024", "Emails with a script in them were sent to governments and arms makers. The web page where they read their mail showed it as it came, so it was enough to open one.", here("stranger-text-picture", "A picture that fails")],
  ["First American", "2019", "The number in the address of a document could be changed, and there was the next person's. No sign-in was asked for. 885 million files could be had that way.", here("checks-order", "Whose order it is")],
  ["Home routers in Brazil", "2019", "Pages and adverts sent forms to the visitor's own router, with the password that it came with, and changed where it looks up names. One maker of antivirus stopped 4.6 million of those in two months.", `${here("sites-stranger-form", "A form from a stranger")}, and <a href="/dns/">DNS</a>`],
  ["British Airways", "2018", "Thieves were in its network, and one of the things they did was to change its website. The numbers of cards that people typed there went to the thieves' own address as well. It was over 90 minutes after somebody told the airline.", here("let", "A script on the page for paying")],
  ["Firesheep", "2010", "Most sites kept only the sign-in itself safe, and sent the cookie in the open after that. A small add-on showed everybody on the same Wi-Fi, and one click made you one of them. HTTPS everywhere ended it.", here("says", "Always over HTTPS")]
];
const DO = [
  ["Check it all again on your own computer", "The page is in the visitor's hands, and so is all that it sends.", `The price, the number, whose it is, and whether they may: ${here("checks", "on every request")}. What the page checks is only a help to honest people.`],
  ["Make safe what people typed, where it is shown", "The browser cannot tell your words from theirs.", "Use a framework that does it by itself, and look hard at each place where somebody has told it not to. If people may use tags, use a cleaner that others look after."],
  ["Send a policy for scripts", "It holds when the first lock has failed.", `Mark your own scripts, and leave out <code>'unsafe-inline'</code>: in 2025, 92 of 100 policies that named scripts had it. Start with one that only reports.`],
  ["Write on your cookie where it may go", "Browsers do not agree on what it means when you say nothing.", "<code>Secure</code>, <code>HttpOnly</code> and <code>SameSite=Lax</code>, and a name that begins with <code>__Host-</code>, so that no other name of yours can set it."],
  ["Ask where a change came from", "It works in every browser, whatever the cookie says.", `Browsers say so themselves, in <code>Sec-Fetch-Site</code>, all of them since March 2023. Do only what comes from your own pages, and ${here("sites-stranger-link", "never change anything on a link")}.`],
  ["Do not be put in a frame", "People click on what they cannot see.", "<code>frame-ancestors 'none'</code>, or name the sites that may."],
  ["Name who may read your answers", "To name whoever asks is to have no wall.", "One by one, from a list. Never send back the name that came with the request."],
  ["Have few scripts from others, and none where people pay", "Each can do whatever yours can, and its owner may change.", "The rules for taking cards ask for a list of every script on that page, a reason for each, and a way to notice when one changes. Show the box for the card in a frame of the payment company's."],
  ["As a visitor: have few extensions", "One that may read all websites sees every page as you do.", "Look at what each may do, and take out those that you do not use. And sign out of what matters: a cookie that has ended is no use to anybody."]
];
const WATCH = [
  ["One number after the other, from one visitor", "Somebody is collecting what is not theirs.", observer("attack-idor-and-bola", "Other people's numbers")],
  ["Tags or <code>onerror</code> in a name, a comment or a search", "Somebody is trying whether it runs.", observer("attack-cross-site-scripting", "Cross-site scripting")],
  ["A change that came from another site", "A page is asking in your visitor's name.", observer("attack-cross-site-request-forgery", "Cross-site request forgery")],
  ["One session in two countries, or in two browsers", "The cookie has been copied.", `${observer("attack-session-hijacking", "Session hijacking")} and ${observer("attack-adversary-in-the-middle-phishing-and-cookie-theft", "a false sign-in page")}`],
  ["A report from your policy about an address that you do not know", "A script has been added, or an extension did it.", `${here("says", "What the site says")} and ${observer("attack-supply-chain-compromise", "supply chains")}`],
  ["A file from another company that is not what it was last week", "An update, or a thief.", here("let", "A script that was let in")],
  ["An order for nothing, or for less than nothing", "Somebody changed the page before they sent it.", here("checks-price", "Who checks")]
];
const MDN = "https://developer.mozilla.org/en-US/docs/Web", RFC = "https://www.rfc-editor.org/rfc", OWASP = "https://cheatsheetseries.owasp.org/cheatsheets";
const SOURCES = [
  ["How a browser draws a page (MDN)", `${MDN}/Performance/Guides/Critical_rendering_path`], ["Scripts that hold it up, and those that wait (web.dev)", "https://web.dev/articles/critical-rendering-path/adding-interactivity-with-javascript"], ["Looking ahead for files", "https://web.dev/articles/preload-scanner"], ["Defer and async (MDN)", `${MDN}/HTML/Reference/Elements/script`], ["The first ten packets (RFC 6928)", `${RFC}/rfc6928`], ["A safe line in one round trip (RFC 8446)", `${RFC}/rfc8446`], ["Letters that come late (MDN)", `${MDN}/CSS/Reference/At-rules/@font-face/font-display`], ["What browsers keep", `${MDN}/HTTP/Guides/Caching`], ["How much comes from other companies (Web Almanac)", "https://almanac.httparchive.org/en/2025/third-parties"],
  ["Checks on the visitor's side only (CWE-602)", "https://cwe.mitre.org/data/definitions/602.html"], ["Changing a number (CWE-639)", "https://cwe.mitre.org/data/definitions/639.html"], ["And how to stop it (OWASP)", `${OWASP}/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html`], ["Checking what comes in (OWASP)", `${OWASP}/Input_Validation_Cheat_Sheet.html`], ["The ten most common (OWASP, 2025)", "https://owasp.org/Top10/2025/"],
  ["One origin and another (MDN)", `${MDN}/Security/Same-origin_policy`], ["What a site is", "https://developer.mozilla.org/en-US/docs/Glossary/Site"], ["Cookies (RFC 10025)", "https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/"], ["What a cookie can say (MDN)", `${MDN}/HTTP/Reference/Headers/Set-Cookie`], ["Cookies in Chrome", "https://privacysandbox.google.com/cookies"], ["In Firefox", "https://blog.mozilla.org/en/firefox/firefox-rolls-out-total-cookie-protection-by-default-to-all-users-worldwide/"], ["In Safari", "https://webkit.org/tracking-prevention/"], ["Who may read an answer (MDN)", `${MDN}/HTTP/Guides/CORS`], ["Requests in somebody's name (OWASP)", `${OWASP}/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html`], ["Sec-Fetch-Site (MDN)", `${MDN}/HTTP/Reference/Headers/Sec-Fetch-Site`], ["Clicking on what you cannot see", `${MDN}/Security/Attacks/Clickjacking`], ["A process for each site (Chromium)", "https://www.chromium.org/Home/chromium-security/site-isolation/"],
  ["A stranger's script (MDN)", `${MDN}/Security/Attacks/XSS`], ["And how to stop it (OWASP)", `${OWASP}/Cross_Site_Scripting_Prevention_Cheat_Sheet.html`], ["A fingerprint on a file (MDN)", `${MDN}/Security/Subresource_Integrity`], ["Scripts from others (OWASP)", `${OWASP}/Third_Party_Javascript_Management_Cheat_Sheet.html`], ["On pages for paying (PCI)", "https://blog.pcisecuritystandards.org/new-information-supplement-payment-page-security-and-preventing-e-skimming"], ["What an extension may do (Google)", "https://support.google.com/chrome_webstore/answer/186213"],
  ["A policy for a page (W3C)", "https://w3c.github.io/webappsec-csp/"], ["Policies that hold (web.dev)", "https://web.dev/articles/strict-csp"], ["What sites really say (Web Almanac)", "https://almanac.httparchive.org/en/2025/security"], ["The other lines (OWASP)", `${OWASP}/HTTP_Headers_Cheat_Sheet.html`], ["Always over HTTPS (RFC 6797)", `${RFC}/rfc6797`], ["X-Frame-Options (MDN)", `${MDN}/HTTP/Reference/Headers/X-Frame-Options`], ["X-Content-Type-Options", `${MDN}/HTTP/Reference/Headers/X-Content-Type-Options`], ["Referrer-Policy", `${MDN}/HTTP/Reference/Headers/Referrer-Policy`], ["Permissions-Policy", `${MDN}/HTTP/Guides/Permissions_Policy`], ["X-XSS-Protection", `${MDN}/HTTP/Reference/Headers/X-XSS-Protection`], ["Files that anybody can publish (UNPKG)", "https://unpkg.com/"],
  ["The tools in Chrome", "https://developer.chrome.com/docs/devtools/network/reference"], ["In Firefox", "https://firefox-source-docs.mozilla.org/devtools-user/"], ["In Safari", "https://webkit.org/web-inspector/enabling-web-inspector/"],
  ["Bybit (NCC Group)", "https://www.nccgroup.com/research-blog/in-depth-technical-analysis-of-the-bybit-hack/"], ["And where it began (BleepingComputer)", "https://www.bleepingcomputer.com/news/security/lazarus-hacked-bybit-via-breached-safe-wallet-developer-machine/"], ["McDonald's", "https://bobdahacker.com/blog/mcdonalds-security-vulnerabilities"], ["Polyfill (Sansec)", "https://sansec.io/research/polyfill-supply-chain-attack"], ["RoundPress (ESET)", "https://www.welivesecurity.com/en/eset-research/operation-roundpress/"], ["First American (Krebs)", "https://krebsonsecurity.com/2019/05/first-american-financial-corp-leaked-hundreds-of-millions-of-title-insurance-records/"], ["Routers in Brazil (Avast)", "https://decoded.avast.io/threatintel/router-exploit-kits-an-overview-of-routercsrf-attacks-and-dns-hijacking-in-brazil/"], ["British Airways (Bird &amp; Bird)", "https://www.twobirds.com/en/insights/2020/global/information-commissioner-fines-british-airways-plc-20-million-in-relation-to-its-2018-data-breach"], ["Firesheep (EFF)", "https://www.eff.org/deeplinks/2010/10/message-firesheep-baaaad-websites-implement"]
];
const table = (heads, rows, more = "") => `<table class="web-table${more}">
            <thead><tr>${heads.map((head) => `<th scope="col">${head}</th>`).join("")}</tr></thead>
            <tbody>${rows.map(([head, ...rest]) => `<tr><th scope="row">${head}</th>${rest.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>`;

const heading = "How a web page works", url = `${SITE}${PATH}`;
const description = "How a web page works, in five drawings: what your browser fetches, what a visitor can change, what one site may do with another, and what a stranger's script could reach.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebPage", name: heading, description, url, isPartOf: { "@type": "WebSite", name: "Paracausal Telemetry", url: `${SITE}/` } };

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
    <link rel="stylesheet" href="${PATH}web-pages.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#page">Skip to the drawings</a>
    <div class="page-shell">
      ${renderHeader({ label: heading, current: "" })}
      <main class="web-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">${heading}</span></nav>
        <div class="web" id="page">
          <header class="web-intro">
            <h1>${heading}<span class="signal-stop">.</span></h1>
            <p>A web page is a program. Your own computer puts it together from the files of several companies, and keeps it apart from the other sites that know you.</p>
          </header>
          <nav class="web-tabs" aria-label="${heading}">${TABS.map(([id, name]) => `<a href="${PATH}#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="web-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="web-below" aria-labelledby="web-look">
          <h2 id="web-look">See it in your own browser</h2>
          <p>Every browser on a computer has tools that show all of this, for any page that you open.</p>
          ${table(["To see", "Chrome or Edge", "Firefox", "Safari on a Mac"], LOOK, " is-names")}
        </section>
        <section class="web-below" aria-labelledby="web-really">
          <h2 id="web-really">Ones that really happened</h2>
          ${table(["Name", "When", "What it was", "See"], HAPPENED, " is-four")}
        </section>
        <section class="web-below" aria-labelledby="web-do">
          <h2 id="web-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="web-below" aria-labelledby="web-watch">
          <h2 id="web-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="web-below" aria-labelledby="web-real">
          <h2 id="web-real">What is real here</h2>
          <p>The shop and its files are made up, and the times of the first drawing are worked out for a line of 30 megabits a second. The rest is how browsers really decide: Chromium was asked more than 1,500 of the same questions, and it answered as this page does. What is said of Firefox and Safari is from their makers, as they come. What you type is read by your browser without running any of it, and is sent nowhere.</p>
          <p>How the message itself gets there is in <a href="/packets/">Packets</a>, what shows the browser that it is the right shop, and what happens when that is taken back, in <a href="/certificates/">Certificates</a>, and how the cookie is earned in <a href="/signing-in/">Signing in</a>.</p>
          <details class="web-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}web-pages-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Web pages", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("How a web page works", "What your browser fetches, who checks, and what keeps sites apart", "", ["web page", "web pages", "how a website works", "how websites work", "how browsers work", "web security", "browser security"]),
  entry("Opening a web page, file by file", "Nine files from three companies, and what is on the screen at each moment", "load", ["waterfall", "critical rendering path", "render blocking", "defer async", "page load", "third party scripts", "browser cache"]),
  entry("Who checks what a page sends", "Change the price, the number or the address, and see what the shop does", "checks", ["client side validation", "server side validation", "hidden field", "parameter tampering", "price tampering", "broken access control"]),
  entry("What one site may ask of another", "Whether it is sent, whether your cookie goes along, and who may read the answer", "sites", ["same origin policy", "same origin", "cors", "samesite", "samesite cookie", "third party cookies", "clickjacking", "sec-fetch-site", "cross origin"]),
  entry("What a stranger's script could do", "Type a comment, and see what a browser makes of it", "stranger", ["html escaping", "output encoding", "html sanitizer", "stored xss example", "dom tree"]),
  entry("A script from another company", "What happens on the day that somebody changes it", "let", ["third party javascript", "subresource integrity", "sri", "integrity hash", "web skimming", "magecart", "polyfill"]),
  entry("Read the headers of a website", "Paste them, and see in plain words what is left open", "says", ["security headers", "http headers", "header checker", "content security policy", "csp", "csp evaluator", "hsts", "x-frame-options", "frame-ancestors", "referrer policy", "permissions policy", "nosniff"])
];

let stale = false;
for (const [file, content] of [["web-pages/index.html", page], ["web-pages/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-web-pages.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Web pages: ${FILES.length} files, ${TRIES.length} things to change, ${FROMS.length * ASKS.length} requests and ${SAID.length} sites${CHECK ? ", up to date" : ""}`);
