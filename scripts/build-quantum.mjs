import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DATES, JOBS, STATES } from "../quantum/change.js";
import { ONE, STEPS, TWO } from "../quantum/qubits.js";
import { KEYS } from "../quantum/shor.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Quantum (/quantum/): the basics, for somebody who has to deal with what they mean for
 * security. One qubit, two together, a key shared so that a listener shows, an RSA key
 * broken by Shor's method on small numbers, and what to change and by when.
 * quantum/qubits.js, share.js, shor.js and change.js hold the sums and the words, and
 * none of them has a page, so the tests can check them. quantum/quantum-page.js draws.
 * This writes quantum/index.html and quantum/index.json, the Ctrl+K entries. Run
 * `node scripts/build-quantum.mjs`; CI runs it with --check and fails if the committed
 * output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "qt15"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const TABS = [["one", "One qubit"], ["two", "Two qubits"], ["share", "Share a key"], ["break", "Break a key"], ["change", "What changes"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="qt-view" data-view="${id}" aria-labelledby="qt-title-${id}" hidden>
            <h2 class="visually-hidden" id="qt-title-${id}">${title}</h2>
            ${inside}
          </section>`;
const tries = (all) => `<div class="qt-tries" data-part="tries" role="group" aria-label="Things to try">${Object.entries(all).map(([id, one]) => `<button type="button" value="${id}" aria-pressed="false">${esc(one.name)}</button>`).join("")}</div>`;
const gates = (all) => `<div class="qt-gates" data-part="gates" role="group" aria-label="Add a step">${all.map(([value, letter, words]) => `<button type="button" value="${value}"><b aria-hidden="true">${letter}</b>${words}</button>`).join("")}</div>`;
const bench = (first, picture, buttons) => `<div class="qt-bench">
              ${picture}
              <div class="qt-hands">
                <p class="qt-words" data-part="words" aria-live="polite">${esc(first)}</p>
                <h3>What has been done to ${buttons.length > 4 ? "them" : "it"}</h3>
                <ol class="qt-trail" data-part="trail"></ol>
                ${gates(buttons)}
                <p class="qt-tidy"><button type="button" class="qt-link" data-part="undo">Undo</button><button type="button" class="qt-link" data-part="clear">Start again</button></p>
                <h3>All of that, done 1,000 times <button type="button" class="qt-link" data-part="again">Run it again</button></h3>
                <ul class="qt-counts" data-part="counts"></ul>
                <p class="qt-small-print">How often each answer came up. The mark is where it should be.</p>
              </div>
            </div>`;
const g = (step, which = 1, words = "") => [`${step}${which}`, STEPS[step].letter, `${STEPS[step].name}${words}`];

const VIEWS = [
  view("one", "One qubit", `${tries(ONE)}
            ${bench(ONE.half.words, `<div class="qt-picture">
                <div class="qt-dial" data-part="dial"></div>
                <p class="qt-turn"><label for="qt-turn">Drag the arrow, or turn it here</label><input id="qt-turn" data-part="turn" type="range" min="0" max="359" step="1" value="0" /></p>
                <p class="qt-small-print">The area of each square is the chance of that answer. The two always add up to 100%. A dashed edge means a minus sign.<span data-part="mirror" hidden> The dashed line is a mirror: every step is one, so doing it twice undoes it.</span></p>
              </div>`, [g("h"), g("x"), g("z"), ["look1", "?", "Look at it"]])}`),
  view("two", "Two qubits", `${tries(TWO)}
            ${bench(TWO.linked.words, `<div class="qt-picture">
                <div class="qt-arrows" data-part="arrows"></div>
                <div class="qt-four" data-part="four"></div>
                <p class="qt-small-print">Each square is one of the four answers, and its area is the chance of it. A dashed edge means a minus sign.</p>
              </div>`, [["h1", "H", "The first, half and half"], ["h2", "H", "The second, half and half"], ["cx", "Link", "Swap the second if the first is 1"], ["x2", "X", "Swap the second"], ["look1", "?", "Look at the first"], ["look2", "?", "Look at the second"]])}`),
  view("share", "Share a key", `<div class="qt-asks"><button type="button" class="qt-switch" data-part="listen" aria-pressed="false">Somebody is listening</button><button type="button" class="qt-button" data-part="some">Send a few more</button><button type="button" class="qt-button" data-part="lots">Send 1,000</button></div>
            <div class="qt-table-photons" data-part="table"></div>
            <p class="qt-words qt-follow" data-part="words" aria-live="polite">Each photon is sent through one of two filters, picked by chance.</p>
            <div class="qt-lower">
              <div><div class="qt-verdict" data-part="verdict"><h3 data-part="title">Nothing kept yet</h3><p data-part="says"></p></div><div class="qt-meter" data-part="meter" aria-hidden="true"><i></i><span>None wrong</span><span>One in four</span><span>Half</span></div></div>
              <div><h3>The key so far <small data-part="count"></small></h3><p class="qt-bits"><span>Yours</span><code data-part="mine"></code></p><p class="qt-bits"><span>Theirs</span><code data-part="yours"></code></p></div>
            </div>
            <div class="qt-notes">
              <div><h3>Why a listener shows</h3><p>A filter asks a photon one question. Ask the question it was made for and the answer is certain. Ask the other one and it answers by chance, and forgets what it was. A listener has to guess which to ask, and is wrong half the time. Compare just 20 of the kept ones aloud, and you catch them <span data-part="caught">more than 99%</span> of the time.</p></div>
              <div><h3>Should you use it?</h3><p>Probably not. It needs its own hardware and a line that carries single photons, and it cannot tell you who is at the other end. The UK's National Cyber Security Centre does not support it for government or the military, and tells others not to rely on it alone. New kinds of ordinary cryptography do the job instead: see <a href="/quantum/#change" data-go="change">what changes</a>.</p></div>
            </div>`),
  view("break", "Break a key", `<div class="qt-asks">
              <div class="qt-field"><label for="qt-n">The public key</label><select id="qt-n" data-part="n">${Object.keys(KEYS).map((n) => `<option value="${n}">${n}</option>`).join("")}</select></div>
              <div class="qt-field"><label for="qt-a">Multiply by</label><select id="qt-a" data-part="a"><option value="2">2</option></select></div>
            </div>
            <p class="qt-words qt-follow">An RSA key is safe because it is two secret primes multiplied together, and nobody can easily find which two. But there is a pattern hidden in it, and a quantum computer is good at patterns.</p>
            <div class="qt-lower">
              <div><h3>1. The pattern</h3><p data-part="rule"></p><ol class="qt-powers" data-part="powers"></ol><p><strong data-part="repeats"></strong> With a real key that number has hundreds of digits, so no ordinary computer can count its way there.</p></div>
              <div><h3>2. What the machine leaves</h3><p>It takes every number of steps at once. The answers that do not fit the pattern cancel out, as they did with one qubit.</p><div class="qt-spectrum" data-part="spectrum"></div><button type="button" class="qt-button qt-go" data-part="look">Run it</button></div>
              <div><h3>3. <span data-part="title">What you could read</span></h3><ol class="qt-lines" data-part="lines" aria-live="polite"></ol></div>
              <div><h3>4. The private key</h3><div class="qt-key" data-part="key"><p data-part="lock"></p><p data-part="unlock"></p></div></div>
            </div>
            <div class="qt-notes">
              <div><h3>How far has anybody got?</h3><p>With this method, 15 was split in 2001. Doing 21 takes more than a hundred times the work. It has been shown with a version cut down to fit, but in August 2025 it had still not been done in full. A real key has 617 digits. It is the machine that is missing, not the method.</p></div>
              <div><h3>It is not only RSA</h3><p>The same method finds the pattern in an elliptic curve key. In March 2026 one team put that at under half a million qubits, and minutes rather than days. The rules for public web certificates allow nothing but these two kinds of key.</p></div>
            </div>`),
  view("change", "What changes", `<div class="qt-plan">
              <h3>How long is too late?</h3>
              <div class="qt-asks">
                <p class="qt-slide"><label for="qt-secret">What you send must stay secret for</label> <strong data-part="secret-now"></strong><input id="qt-secret" data-part="secret" type="range" min="1" max="30" step="1" value="10" /></p>
                <p class="qt-slide"><label for="qt-change">Changing everything over will take</label> <strong data-part="change-now"></strong><input id="qt-change" data-part="change" type="range" min="1" max="15" step="1" value="5" /></p>
              </div>
              <div class="qt-line" data-part="line" aria-hidden="true"><i class="is-sending"></i><i class="is-secret"></i><span class="qt-now">Today</span><b class="qt-safe" data-part="safe"></b><b class="qt-until" data-part="until"></b><ul data-part="dates"></ul></div>
              <p class="qt-key-line"><span class="is-sending">Can still be recorded</span><span class="is-secret">Must still be secret</span></p>
              <p class="qt-words" data-part="said" aria-live="polite"></p>
              <p class="qt-small-print">The marks are the UK's dates: ${DATES.map(([year, words]) => `by ${year}, ${words[0].toLowerCase()}${words.slice(1)}`).join("; ")}.</p>
            </div>
            <div class="qt-lower">
              <div><h3>How large a machine to break RSA?</h3><p>Every so often somebody finds a way that needs far fewer qubits. Each step along the bar is ten times more.</p><ul class="qt-bars qt-estimates" data-part="estimates"></ul><p class="qt-small-print">The first three are plans on paper, for a key of 2,048 bits. Holding atoms still is not the same as calculating with them.</p></div>
              <div><h3>What it costs to change</h3><p>The new kinds are quick, but there is more to send. Bytes for one of each, to scale.</p><div class="qt-bars qt-sizes" data-part="sizes"></div><p class="qt-small-print">The two parts are a key and what comes back, or a public key and a signature.</p></div>
            </div>
            <div class="qt-notes">
              <div><h3>You may have some of it already</h3><p>Chrome has offered ML-KEM since version 131, and OpenSSH has used it by default since version 10. Both use it together with X25519, so whoever listens has to break the two. OpenSSL can do it from version 3.5.</p><p>To ask a web site: <code>openssl s_client <span>-connect www.example.com:443</span> <span>-groups X25519MLKEM768</span></code></p><p>To see what your SSH can do: <code>ssh -Q kex</code></p></div>
              <div><h3>Certificates come next</h3><p>Signatures grow the most, and a web site sends several. So Chrome is not planning to add ordinary certificates with the new signatures to its list. It is testing another kind, where one signature covers many certificates at once, and means to open a new list of roots for those in 2027. How hard one is to take back today is on <a href="/certificates/">the certificates page</a>.</p></div>
            </div>`)
];

const SOURCES = [
  ["Qubits, at IBM Quantum Learning", "https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/single-systems/quantum-information"], ["Two together, at IBM Quantum Learning", "https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/multiple-systems/quantum-information"], ["What qubits cannot do, at IBM Quantum Learning", "https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/quantum-circuits/limitations-on-quantum-information"], ["Shor's method, at IBM Quantum Learning", "https://quantum.cloud.ibm.com/learning/en/courses/fundamentals-of-quantum-algorithms/phase-estimation-and-factoring/shor-algorithm"], ["Entanglement, and the 2022 Nobel Prize", "https://www.nobelprize.org/prizes/physics/2022/popular-information/"],
  ["Sharing a key with photons (Bennett and Brassard, 1984)", "https://arxiv.org/abs/2003.06557"], ["Finding primes (Shor, 1994)", "https://arxiv.org/abs/quant-ph/9508027"], ["Searching (Grover, 1996)", "https://arxiv.org/abs/quant-ph/9605043"], ["Why nobody had factored 21 in full (2025)", "https://algassert.com/post/2500"], ["21, with a version cut down to fit (2021)", "https://arxiv.org/abs/2103.13855"],
  ["RSA in 8 hours with 20 million qubits (2019)", "https://arxiv.org/abs/1905.09749"], ["With under a million (2025)", "https://arxiv.org/abs/2505.15917"], ["With under 100,000 (2026)", "https://arxiv.org/abs/2602.11457"], ["Elliptic curves with under half a million (2026)", "https://arxiv.org/abs/2603.28846"], ["11,000 atoms held at once (2026)", "https://arxiv.org/abs/2606.02715"],
  ["ML-KEM (FIPS 203)", "https://csrc.nist.gov/pubs/fips/203/final"], ["ML-DSA (FIPS 204)", "https://csrc.nist.gov/pubs/fips/204/final"], ["SLH-DSA (FIPS 205)", "https://csrc.nist.gov/pubs/fips/205/final"], ["Sizes of ML-KEM (RFC 9935)", "https://www.rfc-editor.org/rfc/rfc9935"], ["Sizes of ML-DSA (RFC 9881)", "https://www.rfc-editor.org/rfc/rfc9881"], ["Sizes of SLH-DSA (RFC 9909)", "https://www.rfc-editor.org/rfc/rfc9909"], ["Is AES still safe? (NIST)", "https://csrc.nist.gov/projects/post-quantum-cryptography/faqs"],
  ["The UK's dates (NCSC)", "https://www.ncsc.gov.uk/guidance/pqc-migration-timelines"], ["What to do now (NCSC)", "https://www.ncsc.gov.uk/whitepaper/next-steps-preparing-for-post-quantum-cryptography"], ["Sharing keys with photons (NCSC)", "https://www.ncsc.gov.uk/whitepaper/quantum-networking-technologies"], ["ML-KEM in Chrome", "https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html"], ["What the new signatures add to a web page", "https://blog.cloudflare.com/pq-2025/"], ["Rules for public web certificates", "https://github.com/cabforum/servercert/blob/main/docs/BR.md"], ["Chrome's plan for certificates", "https://blog.google/security/cultivating-a-robust-and-efficient-quantum-safe-https/"], ["ML-KEM in OpenSSH", "https://www.openssh.org/pq.html"], ["ML-KEM in OpenSSL", "https://openssl-library.org/post/2025-04-08-openssl-35-final-release/"]
];

const url = `${SITE}/quantum/`;
const description = "The basics of quantum computing, drawn. Turn a qubit, link two, catch somebody listening, break a small RSA key the way Shor would, and see what to change and by when.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Quantum", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Quantum: how a qubit works, and what it would break | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Quantum: how a qubit works, and what it would break" />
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
    <link rel="stylesheet" href="/quantum/quantum.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#quantum">Skip to the qubits</a>
    <div class="page-shell">
      ${renderHeader({ label: "Quantum", current: "" })}
      <main class="qt-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Quantum</span></nav>
        <div class="qt" id="quantum">
          <header class="qt-intro">
            <h1>Quantum<span class="signal-stop">.</span></h1>
            <p>What a qubit is, what two of them can do together, and what a large enough machine would break.</p>
          </header>
          <nav class="qt-tabs" aria-label="Quantum">${TABS.map(([id, name]) => `<a href="/quantum/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="qt-note">The drawings need JavaScript. The table below does not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="qt-about" aria-labelledby="qt-jobs">
          <h2 id="qt-jobs">What breaks, and what does not</h2>
          <p>A quantum computer is not a faster computer. It is very good at a few kinds of sum, and two of them are the ones that public keys rest on. For the rest of cryptography it makes little difference.</p>
          <table class="qt-table"><thead><tr><th scope="col">Job</th><th scope="col">Today</th><th scope="col">With a large quantum computer</th><th scope="col">Instead</th><th scope="col">When</th></tr></thead><tbody>${JOBS.map((one) => `<tr><th scope="row">${esc(one.job)}<small>${esc(one.what)}</small></th><td data-is="Today:">${esc(one.old)}</td><td class="is-${one.state}"><b>${STATES[one.state]}</b></td><td data-is="Instead:">${esc(one.now)}</td><td>${esc(one.haste)}</td></tr>`).join("")}</tbody></table>
        </section>
        <section class="qt-about" aria-labelledby="qt-exact">
          <h2 id="qt-exact">What is exact here, and what is left out</h2>
          <p>Every chance on this page is worked out, not made up, and every run is a fresh throw of the dice. The qubits are perfect, though. Real ones are easily disturbed, and most of a large machine would do nothing but correct mistakes. Arrows here also lie flat: a real qubit can turn out of the page as well, which these examples do not need. Your browser does the sums as an ordinary computer. It can only manage because the numbers are small.</p>
          <details class="qt-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/quantum/quantum-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Quantum", detail, href: `/quantum/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Quantum", "What a qubit is, and what a large machine would break", "", ["quantum", "quantum computing", "quantum computer", "quantum theory", "qubit", "quantum threat"]),
  entry("One qubit", "Turn it, look at it, and see why it is not a coin", "one", ["qubit", "superposition", "hadamard", "measurement", "interference", "quantum gate"]),
  entry("Two qubits, and entanglement", "Link two, and look at one", "two", ["entanglement", "entangled", "bell state", "cnot", "spooky action"]),
  entry("Quantum key distribution", "Share a key with photons, and catch whoever listens", "share", ["quantum key distribution", "qkd", "bb84", "quantum cryptography", "photon"]),
  entry("Shor's algorithm", "Break a small RSA key, step by step", "break", ["shor", "shor's algorithm", "factoring", "break rsa", "period finding", "quantum fourier transform"]),
  entry("Post-quantum cryptography", "What breaks, what takes its place, and by when", "change", ["post-quantum cryptography", "post quantum", "pqc", "quantum safe", "quantum resistant", "ml-kem", "kyber", "ml-dsa", "dilithium", "slh-dsa", "harvest now decrypt later", "q-day", "crqc", "fips 203", "x25519mlkem768"])
];

let stale = false;
for (const [file, content] of [["quantum/index.html", page], ["quantum/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-quantum.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Quantum: ${VIEWS.length} views, ${Object.keys(KEYS).length} keys${CHECK ? ", up to date" : ""}`);
