import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canForge, canLose, serversOf } from "../dns/reason.js";
import { allGone, anyTurned, fooled } from "../dns/sums.js";
import { runs } from "../dns/who-runs.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * DNS (/dns/): an essay on who can answer for a name, round one live figure. The servers behind
 * thirty names were measured by measure-dns.mjs into dns/measured.json. walk.js finds them,
 * reason.js works out who could forge a name or take it down, and sums.js has the two charts:
 * none of them has a page, so the tests can check them. dns-page.js draws. This writes
 * dns/index.html and index.json, the Ctrl+K entries. Run `node scripts/build-dns.mjs`; CI runs
 * it with --check and fails if the committed output is stale.
 *
 * The text quotes its own measurements, and `must` stops the build when the two no longer agree.
 * After measuring again, read the text through and put it right: do not only change the checks.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/dns/";
const V = "dn6"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const link = (href, words) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`;
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

/* ---------- what was measured ---------- */
const data = JSON.parse(readFileSync(resolve(ROOT, "dns/measured.json"), "utf8"));
const day = new Date(data.measured).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const rows = data.names.map((graph) => ({
  name: graph.start,
  servers: serversOf(graph).length,
  forge: canForge(graph, runs).length,
  still: canForge(graph, runs, { checked: true }).length,
  lose: canLose(graph, runs).length
}));
const by = (name) => rows.find((row) => row.name === name);
const count = (test) => rows.filter(test).length;
const same = (name, want) => Object.entries(want).every(([key, value]) => by(name)[key] === value);

const must = (ok, what) => { if (!ok) throw new Error(`dns: the text says something that the measurements do not: ${what}`); };
must(rows.length === 30, "thirty names");
must(same("www.who.int", { servers: 18, forge: 7, still: 7 }), "the WHO rests on 18 servers and seven organisations");
must(rows.filter((row) => row.lose === 0).map((row) => row.name).join() === "www.who.int", "only the WHO has nobody who could take it down alone");
must(count((row) => row.forge >= 7) === 3, "two others can be forged by as many");
must(same("www.cam.ac.uk", { forge: 11, still: 0 }) && Math.max(...rows.map((row) => row.forge)) === 11, "Cambridge has the most, and none once checked");
must(same("european-union.europa.eu", { servers: 118, forge: 7 }), "the EU rests on 118 servers and seven organisations");
must(count((row) => row.still === 0) === 9 && count((row) => row.still === row.forge) === 20, "nine lose every forger and twenty lose none");
must(same("www.parliament.uk", { forge: 4, still: 3 }), "Parliament keeps three of four");
must(Math.round(1 / fooled(0.2, 5, 1) / 10) === 74 && Math.round(1 / fooled(4 / 7, 5, 1)) === 6, "about 740 tries, and six");

/* ---------- the two charts ---------- */
const WIDE = 720, LEFT = 64, TOP = 18;
const path = (points) => points.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const dot = ([x, y], kind = "") => `<circle class="is-dot${kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`;
const told = (x, y, words, more = "") => `<text class="is-told${more.startsWith(" is-") ? more.split("|")[0] : ""}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${more.includes("|") ? ` text-anchor="${more.split("|")[1]}"` : ""}>${words}</text>`;

const chartOfOperators = (() => {
  const chance = 0.01, high = 330, right = 150, many = [1, 2, 3, 4, 5];
  const x = (n) => LEFT + ((n - 1) * (WIDE - LEFT - right)) / 4;
  const y = (p) => TOP + ((-Math.log10(p) - 1) * (high - TOP - 46)) / 9;
  const gone = many.map((n) => [x(n), y(allGone(chance, n))]);
  const turned = many.map((n) => [x(n), y(anyTurned(chance, n))]);
  const grid = [[1e-2, "1 in 100"], [1e-4, "1 in 10,000"], [1e-6, "1 in a million"], [1e-8, "1 in 100 million"], [1e-10, "1 in 10 billion"]];
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="With one chance in a hundred for each operator, the chance that a name is lost falls a hundredfold with every operator added, from one in a hundred with one to one in ten billion with five. The chance that somebody can forge it rises from one in a hundred to about five in a hundred.">
              ${grid.map(([p, words]) => `<path class="is-grid" d="M${LEFT} ${y(p).toFixed(1)}H${WIDE - right}"/><text x="${WIDE - right + 12}" y="${(y(p) + 5).toFixed(1)}">${words}</text>`).join("")}
              ${many.map((n) => `<text x="${x(n)}" y="${high - 18}" text-anchor="middle">${n}</text>`).join("")}
              <path class="is-line" d="${path(gone)}"/><path class="is-line is-false" d="${path(turned)}"/>
              ${gone.map((at) => dot(at)).join("")}${turned.map((at) => dot(at, " is-false")).join("")}
              ${told(x(3) + 14, y(1e-6) - 12, "Nobody left to answer")}${told(x(3), y(0.1) + 4, "Somebody able to forge it", " is-false|middle")}
            </svg>`;
})();

const chartOfTries = (() => {
  const high = 380, right = 40, one = (share) => fooled(share), six = (share) => fooled(share, 5, 1);
  const x = (share) => LEFT + share * (WIDE - LEFT - right);
  const y = (p) => TOP + (1 - p) * (high - TOP - 62);
  const curve = (sum) => path(Array.from({ length: 61 }, (_, k) => [x(k / 60), y(sum(k / 60))]));
  const marks = [[0.2, "one in five", "az.mastercard.com"], [4 / 7, "four in seven", ".io in 2017"]];
  return `<svg viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="The chance that one attempt fools a certificate company, against the share of name servers that lie. Looking from one place, the chance equals the share. Looking from six places it stays near zero until about a third of the servers lie, then climbs: 0.1% at one in five, and 17% at four in seven.">
              ${[0, 0.25, 0.5, 0.75, 1].map((p) => `<path class="is-grid" d="M${LEFT} ${y(p)}H${WIDE - right}"/><text x="${LEFT - 10}" y="${y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join("")}
              ${marks.map(([share, words, where]) => `<path class="is-mark" d="M${x(share).toFixed(1)} ${y(1)}V${y(0)}"/><text x="${x(share).toFixed(1)}" y="${high - 22}" text-anchor="middle">${words}</text>${told(x(share), high - 2, where, "|middle")}`).join("")}
              <path class="is-line" d="${curve(one)}"/><path class="is-line is-six" d="${curve(six)}"/>
              ${marks.map(([share]) => dot([x(share), y(one(share))]) + dot([x(share), y(six(share))], " is-six")).join("")}
              ${told(x(0.72), y(0.79), "Looking from one place", "|end")}${told(x(0.8) + 10, y(0.5), "From six")}
            </svg>`;
})();

/* ---------- the table ---------- */
const order = rows.slice().sort((a, b) => b.forge - a.forge || b.still - a.still || a.name.localeCompare(b.name));
const table = `<table>
              <thead><tr><th scope="col">Name</th><th scope="col">Servers it rests on</th><th scope="col">Organisations able to forge it</th><th scope="col">The same, for a resolver that checks signatures</th><th scope="col">Able to take it down alone</th></tr></thead>
              <tbody>
                ${order.map((row) => `<tr><td><button type="button" data-name="${row.name}">${row.name}</button></td><td>${row.servers}</td><td><span class="rest-people" aria-hidden="true">${'<i class="is-open"></i>'.repeat(row.still)}${"<i></i>".repeat(row.forge - row.still)}</span>${row.forge}</td><td>${row.still}</td><td>${row.lose}</td></tr>`).join("\n                ")}
              </tbody>
            </table>`;
const TRY = [["www.cam.ac.uk", "Cambridge"], ["european-union.europa.eu", "the EU"], ["www.gov.uk", "GOV.UK"], ["www.whitehouse.gov", "the White House"], ["www.google.com", "Google"], ["paracausaltelemetry.com", "this site"]];

/* ---------- the page ---------- */
const title = "CERN can answer for the World Health Organization";
const description = "Every server added to a domain makes it harder to take down and easier to forge. Who can answer for thirty well-known names, measured, and a live map for any other.";
const url = `${SITE}${PATH}`;
const jsonLd = { "@context": "https://schema.org", "@type": "TechArticle", headline: title, description, url, about: "Domain Name System", datePublished: data.measured, author: { "@type": "Organization", name: "Paracausal Telemetry", url: SITE }, isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} | Paracausal Telemetry</title>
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
    <link rel="stylesheet" href="${PATH}dns.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#text">Skip to the text</a>
    <div class="page-shell">
      ${renderHeader({ label: "DNS", current: "" })}
      <main class="rest">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">DNS</span></nav>
        <header class="rest-head">
          <h1>CERN can answer for the World Health Organization</h1>
          <p>One of the five name servers behind who.int is run by a physics laboratory. That makes the WHO's name harder to take down, and easier to forge. Every domain makes the same trade, mostly without its owner knowing who is on the other side.</p>
          <p class="rest-when">Measured on ${day}. Type any name to look it up now.</p>
        </header>

        <section class="rest-live" id="live" aria-label="Who a name depends on">
          <div class="rest-say"><form id="ask">Finding <label class="visually-hidden" for="name">A name</label><input type="text" id="name" value="www.who.int" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url" enterkeyhint="go" /></form> can involve <b id="servers">${by("www.who.int").servers}</b> servers, run by <b id="people">seven organisations</b>. <b id="forge">Any one of them</b> could forge the answer. <b id="lose">None of them alone could</b> make the name disappear.</div>
          <div class="rest-try"><button type="submit" form="ask" class="rest-go">Look it up</button><span>or try </span>${TRY.map(([name, words]) => `<button type="button" data-name="${name}">${words}</button>`).join("")}
            <p><span id="note" role="status">As measured on ${day}.</span> A name that is not in the table below goes to Google's public resolver, which will see it.</p></div>
          <div class="rest-both">
            <div><div class="rest-tree" id="tree"><svg aria-hidden="true"></svg><ol aria-label="Every zone that may have to be asked"></ol></div>
            <p class="rest-key">Each square is a server. A curve joins a zone to another that has to be found as well, because one of its servers is named there or the name is an alias for something in it.</p></div>
            <div>
              <div class="rest-act"><span>Suppose <span id="act-who">CERN</span></span><span role="group" aria-label="What happens to it"><button type="button" id="act-lies" aria-pressed="true">lies</button><button type="button" id="act-quiet" aria-pressed="false">goes quiet</button></span></div>
              <div class="rest-then" id="then" aria-live="polite"></div>
              <div class="rest-top" aria-hidden="true"><span style="text-align:left">Who</span><span>Lookups it could forge</span><span>If it goes quiet</span></div>
              <ul class="rest-who" id="who"></ul>
            </div>
          </div>
          <noscript><p>The map needs JavaScript. The text and the table of thirty names do not.</p></noscript>
        </section>

        <article class="rest-text" id="text">
          <h2 id="server-names">A server is given as a name</h2>
          <p>The usual account of DNS is a walk down a tree. A resolver looking for <code>www.who.int</code> asks the root, which sends it to the servers for <code>.int</code>, which send it to those for <code>who.int</code>, which know the answer. The account leaves out that a zone lists its servers by name, and that a name has to be looked up before anybody can talk to it.</p>
          <p>Four of the WHO's five servers have names that end in <code>who.int</code>, so the servers for <code>.int</code> can hand over their addresses along with the list. The fifth is <code>ext-dns-2.cern.ch</code>. The servers for <code>.int</code> have no say over <code>.ch</code>, and a careful resolver would ignore an address for it that came from them. It goes back to the root, finds <code>.ch</code>, finds <code>cern.ch</code>, and only then asks its question about the WHO. Switch, the Swiss foundation that runs <code>.ch</code>, can therefore answer for the WHO too.</p>
          <p class="rest-note is-tall">In 2005 ${link("https://www.usenix.org/legacy/events/imc05/tech/full_papers/ramasubramanian/ramasubramanian_html/index.html","Ramasubramanian and Sirer")} followed these side trips for 593,160 names. A name rested on 46 servers on average, of which its owner had chosen 2.2. They also saw the conflict between resilience and security that this page is about.</p>
          <p>Counting servers now says little. The EU's front page rests on 118 of them and seven organisations, because Amazon gives every customer's zone four servers out of thousands. Organisations are what can be bribed, breached, sued or switched off, so the figure above counts those.</p>

          <h2 id="every-and-any">Every and any</h2>
          <div class="rest-wide rest-rule">
            <p>A zone is lost when its parent is lost, or when <strong>every</strong> one of its servers is silent or cannot be found.</p>
            <p class="is-false">A zone is forged when its parent is forged, or when <strong>any</strong> one of its servers is lying or can be forged.</p>
          </div>
          <p>Add a server and you lengthen both lists. The first becomes harder to complete and the second easier to start. No choice of servers avoids this, since one change does both: a resolver that will take its answer from whichever server replies has made each of them sufficient, for the truth and for a lie.</p>
          <p>The WHO is the extreme case. Of thirty well-known names measured for this page, <code>www.who.int</code> is the only one that no single organisation can take off the internet. Only two of the others can be forged by as many.</p>
          <p>Amazon describes its own version of the bargain. Each Route 53 customer gets one server name under each of <code>.com</code>, <code>.net</code>, <code>.org</code> and <code>.co.uk</code>, so that if one registry has an outage at least two names still work. The reasoning is sound, and it means that the registries of <code>.org</code> and <code>.uk</code> can forge <code>www.amazon.com</code>.</p>
          <p class="rest-note">The reasoning is in ${link("https://aws.amazon.com/blogs/architecture/a-case-study-in-global-fault-isolation/","A Case Study in Global Fault Isolation")}, on Amazon's architecture blog. Verisign runs both <code>.com</code> and <code>.net</code>, which is why two are left and not three.</p>

          <h2 id="how-many">How much redundancy is worth having</h2>
          <p>The two sides of the trade grow at different speeds. Losing a name takes every operator at once, so those chances multiply. Forging it takes one, so those chances add up. Give each operator one chance in a hundred of failing, and the same of being compromised:</p>
          <figure class="rest-wide rest-chart">${chartOfOperators}<figcaption>By the number of independent operators, on a scale where each line down is a hundred times less likely.</figcaption></figure>
          <p>The second operator makes an outage a hundred times less likely and doubles the exposure, which is a bargain. The third prevents about one outage in ten thousand, and adds very nearly another chance in a hundred of a forgery, so it costs about a hundred times what it saves. The fourth costs about ten thousand times what it saves. If an outage and a forgery would hurt you equally, the rule is to stop adding when the outage you would prevent is less likely than the betrayal you would admit. With anything like these figures, that means two.</p>
          <p class="rest-note">This treats operators as independent. Four servers from one company are one operator, however many cities they are in.</p>

          <h2 id="hidden-faults">Redundancy hides its own faults</h2>
          <p>From 30 June 2020 to 14 January 2025, one of the five servers listed for <code>az.mastercard.com</code> ended in <code>akam.ne</code>, where somebody had meant <code>akam.net</code>. The ending <code>.ne</code> belongs to Niger, and <code>akam.ne</code> was free to register.</p>
          <p>In the first sentence above that server was silent, and the sentence needs all five, so nothing broke and nobody noticed. In the second it was a place kept open for whoever registered it. A researcher did, for $300. Faults that redundancy forgives are faults that no user will ever report, and some of them are standing invitations.</p>
          <p class="rest-note">${link("https://krebsonsecurity.com/2025/01/mastercard-dns-error-went-unnoticed-for-years/","Brian Krebs")} has the full story. Mastercard said that its systems had not been at risk.</p>
          <p>Checking that a name resolves cannot find this. The useful test asks each listed server separately, and then asks who could register the name that the server goes by.</p>

          <h2 id="tries">One lookup in five is enough</h2>
          <p>It is tempting to discount a dishonest server by its share. One in five would mislead only one fresh lookup in five. But a resolver repeats an answer to everybody behind it until the answer runs out, and the liar chooses how long that is. And whoever wants to impersonate a site needs no visitors yet. They need a certificate, and the company that issues it will look again if the first try fails. The industry's rules set no limit on tries.</p>
          <p class="rest-note">${link("https://cabforum.org/working-groups/server/baseline-requirements/requirements/","Baseline Requirements")}, section 3.2.2.9. Companies set limits of their own.</p>
          <p>The rules have also moved to a third kind of sentence, between every and any. Since 15 December 2026 a certificate company has had to look from its own site and from at least five others, 500 km or more apart, and no more than one of the five may disagree.</p>
          <figure class="rest-wide rest-chart">${chartOfTries}<figcaption>The chance that one try succeeds, by the share of a zone's servers that lie. Each place is assumed to pick a server evenly and afresh.</figcaption></figure>
          <p>Against one bad server in five, the expected number of tries goes from five to about 740. Against four in seven it goes from two to six. That second case has happened: in July 2017 a researcher noticed that four of the seven servers for the whole of <code>.io</code> had names that were free to register, and registered them. Agreement protects against a minority, and only a minority.</p>
          <p class="rest-note">${link("https://thehackerblog.com/the-io-error-taking-control-of-all-io-domains-with-a-targeted-registration/","Matthew Bryant's account")}. Bryant kept the servers silent and told the registry, which took the names back a day later.</p>

          <h2 id="signatures">Signatures take the servers out</h2>
          <p>All of this follows from believing whichever server replies. In a zone signed with DNSSEC, the answer carries a signature, and the key behind it is vouched for by the zone above, up to the root. A server can still keep quiet. It can no longer make anything up. The second sentence loses its servers, the first keeps them, and the trade is gone: a signed zone can have as many servers as it likes, run by people it has never met.</p>
          <p>Cambridge shows what that buys. Eleven organisations in four countries could forge <code>www.cam.ac.uk</code>, the most of the thirty, partly because its parent <code>ac.uk</code> keeps servers with the German and Dutch research networks. Every zone from the root to <code>cam.ac.uk</code> is signed. For a resolver that checks, the eleven are none. Certificate companies have had to check since 15 March 2026, so for a name like this no number of tries is enough.</p>
          <p>The WHO is one step short, and that step is worth all the others. The root is signed, <code>.int</code> is signed, and <code>who.int</code> is not. A zone signs the keys that it vouches for. It does not sign the list of servers that it sends you to. Below an unsigned step, even the servers of a signed parent can point a resolver wherever they like, so all seven are still there. The same goes for <code>.io</code>, which was signed when those four names were for sale. That protected the domains under it that were signed as well, and no others.</p>
          <p class="rest-note">RFC 4035, ${link("https://www.rfc-editor.org/rfc/rfc4035.html#section-2.2","section 2.2")}: the server list in the zone above must not be signed, and nor must the addresses that come with it.</p>
          <p>GOV.UK falls short in a way that is easier to miss. <code>gov.uk</code> is signed, but <code>www.gov.uk</code> is an alias that leads through <code>service.gov.uk</code> to Fastly, and neither of those is. What has been signed there is the signpost. Across the thirty names, signing is close to all or nothing: nine go down to no forgers at all, twenty keep every one, and only Parliament lands in between, with three of its four.</p>
          <p>The price is a new way to be lost. Signatures expire, keys get replaced, and a resolver that checks refuses a zone when any link is wrong. Slack turned signing on for <code>slack.com</code> on 30 September 2021, met a fault in how its provider signed one kind of answer, and some of its users could not connect for 24 hours. A second server is no help there, because every server hands out the same mistake.</p>
          <p class="rest-note">${link("https://slack.engineering/what-happened-during-slacks-dnssec-rollout/","Slack's own report")}. Fewer than 1% of users were affected.</p>

          <h2 id="thirty">The thirty names</h2>
          <figure class="rest-wide rest-thirty">${table}<figcaption>Filled squares could forge the name even for a resolver that checks signatures. Hollow ones could only do it to one that does not. The owner counts as one, if it runs any of the servers. Pick a name to see its map.</figcaption></figure>

          <h2 id="left-out">What this leaves out</h2>
          <ol class="rest-end rest-wide">
            <li><b>The registrar.</b> Whoever can sign in to the account where a name was bought can change its servers, and needs none of the above.</li>
            <li><b>Which server gets asked.</b> Resolvers learn which server replies soonest and favour it, so the true share depends on where you are. The shares here assume an even pick.</li>
            <li><b>Extra lookups.</b> When the zone above supplies a server's address, it is counted as settled. Some resolvers look that address up again, because ${link("https://www.rfc-editor.org/rfc/rfc2181.html#section-5.4.1","the standard")} ranks it near the bottom for trust. For those, more servers matter than are counted here.</li>
            <li><b>The root.</b> Everybody depends on it, so it is drawn and not counted.</li>
            <li><b>Who runs what.</b> Told from the names of the servers, and checked against the owners of their networks. For a name you type, an operator nobody has labelled appears as its domain.</li>
            <li><b>Circles.</b> Two zones that only vouch for each other count as lost. The sum starts at the root and works outwards, so it never reaches a circle with no way in.</li>
            <li><b>Time.</b> One day, through one resolver. The table says what was listed then, and the map asks again only for names that are not in it.</li>
          </ol>
        </article>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}dns-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "DNS", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("DNS", "Who can answer for a name, and who could forge one", "", ["domain name system", "name lookup", "dns lookup", "name resolution", "dns security", "domain name", "nameserver", "name server", "authoritative server", "dns hijacking", "dns spoofing"]),
  entry("Why a name rests on servers its owner never chose", "How a server given as a name brings in others", "server-names", ["glue record", "glue", "delegation", "transitive trust", "bailiwick", "recursive resolver", "root server"]),
  entry("How many DNS providers to have", "What each one more prevents, and what it admits", "how-many", ["secondary dns", "dns redundancy", "dns provider", "second dns provider", "dns outage"]),
  entry("A name server with a typing mistake", "Mastercard, 2020 to 2025, and why nobody noticed", "hidden-faults", ["mastercard dns", "lame delegation", "dangling name server", "expired name server"]),
  entry("How many tries a false certificate takes", "From one place, and from six", "tries", ["domain validation", "multi perspective", "mpic", "multi-perspective issuance corroboration", "mis-issued certificate"]),
  entry("DNSSEC", "What signing takes away, and when it does nothing", "signatures", ["dnskey", "rrsig", "ds record", "signed zone", "ksk", "zsk", "dns signatures"]),
  entry("Who could forge thirty well-known names", "GOV.UK, Google, Cambridge, the WHO and others, measured", "thirty", ["dns measurements", "dns survey", "dns dependencies"])
];

let stale = false;
for (const [file, content] of [["dns/index.html", page], ["dns/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const where = resolve(ROOT, file);
  const old = existsSync(where) ? readFileSync(where, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-dns.mjs`); stale = true; } else { writeFileSync(where, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`DNS: ${rows.length} names measured on ${day}${CHECK ? ", up to date" : ""}`);
