import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CASES, STEPS } from "../certificates/check.js";
import { journey } from "../certificates/journey.js";
import { SITE as EXAMPLE, makeWorld } from "../certificates/make.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Certificates (/certificates/): how a browser knows who it is talking to. Check a
 * chain as a browser does, sign a message, follow a site as it gets a certificate, and
 * read any certificate byte by byte. certificates/make.js makes real keys and
 * certificates in the visitor's browser, read.js takes them apart, check.js checks
 * them, sign.js signs and journey.js tells how one is given out: none of them has a
 * page, so the tests can check them. certificates/certificates-page.js draws. This
 * writes certificates/index.html and certificates/index.json, the Ctrl+K entries. Run
 * `node scripts/build-certificates.mjs`; CI runs it with --check and fails if the
 * committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "ct11"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

// What a view shows first, so its heading is never empty.
const FIRST = (await journey(await makeWorld()))[0];
const TABS = [["check", "Check one"], ["sign", "Sign one"], ["get", "Get one"], ["read", "Read one"]];
const EXAMPLES = [["site", "A web site's"], ["middle", "A CA's, from the middle"], ["root", "A root"], ["wild", "One with a star in the name"], ["selfmade", "One that signed itself"], ["companySite", "One from a company's proxy"], ["request", "A request for one (CSR)"], ["draft", "A draft for the public logs"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="ct-view" data-view="${id}" aria-labelledby="ct-title-${id}" hidden>
            <h2 class="visually-hidden" id="ct-title-${id}">${title}</h2>
            ${inside}
          </section>`;
const moves = `<p class="ct-moves"><button type="button" data-part="back">Back</button><button type="button" data-part="next">Next</button><span data-part="count"></span><button type="button" class="ct-play" data-part="play">Play</button></p>`;

const VIEWS = [
  view("check", "Check one", `<div class="ct-asks">
              <div class="ct-field ct-field-pick"><label for="ct-case">What the web site sends</label><select id="ct-case" data-part="case">${Object.entries(CASES).map(([id, one]) => `<option value="${id}">${esc(one.name)}</option>`).join("")}</select></div>
              <button type="button" class="ct-button" data-part="another">Try the next</button>
            </div>
            <div class="ct-look">
              <div class="ct-left">
                <div class="ct-window">
                  <div class="ct-bar"><label for="ct-address">https://<span class="visually-hidden"> the address you typed</span></label><input id="ct-address" data-part="address" type="text" value="${EXAMPLE}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" /></div>
                  <p class="ct-note" data-part="note" role="status" hidden></p>
                  <div class="ct-verdict" data-part="verdict" aria-live="polite"><h3 data-part="title">The page opens</h3><p class="ct-code" data-part="code" hidden></p><p data-part="words">${esc(CASES.well.words)}</p></div>
                </div>
                <h3>What your browser asks</h3>
                <ol class="ct-steps" data-part="steps">${Object.values(STEPS).map(([title]) => `<li><span>${esc(title)}</span></li>`).join("")}</ol>
              </div>
              <div class="ct-right">
                <div class="ct-chain" data-part="chain" role="group" aria-label="The certificates, from the one your device has down to the web site's"></div>
                <div class="ct-clock">
                  <p><label for="ct-days">Today, says this device</label> <strong data-part="today"></strong> <button type="button" class="ct-link" data-part="reset" hidden>Put it right</button></p>
                  <ul data-part="lives" aria-hidden="true"></ul>
                  <input id="ct-days" data-part="days" type="range" min="-60" max="400" step="1" value="0" />
                </div>
              </div>
            </div>`),
  view("sign", "Sign one", `<div class="ct-asks">
              <div class="ct-field ct-field-wide"><label for="ct-text">You sign</label><input id="ct-text" data-part="text" type="text" autocomplete="off" maxlength="400" /></div>
              <div class="ct-field ct-field-wide"><label for="ct-came">What arrives</label><input id="ct-came" data-part="came" type="text" autocomplete="off" maxlength="400" /></div>
            </div>
            <p class="ct-asks ct-tricks"><button type="button" class="ct-button" data-part="change">Change one letter on the way</button><button type="button" class="ct-button" data-part="swap" aria-pressed="false">Sign it with somebody else's key</button><button type="button" class="ct-link" data-part="mend" hidden>Put it right</button></p>
            <div class="ct-verdict" data-part="verdict" aria-live="polite"><h3 data-part="title">It is yours, and nobody has changed it</h3><p data-part="words"></p></div>
            <div class="ct-flow">
              <figure><div data-part="hash"></div><figcaption><strong>1. The hash of your words</strong>256 squares, on or off. The same words always give the same ones.</figcaption></figure>
              <p class="ct-turn" data-part="with"></p>
              <figure class="ct-seal"><div data-part="signature"></div><figcaption><strong>2. The signature</strong>The hash, turned into 2,048 squares with the private key. This is sent with your words.</figcaption></figure>
              <p class="ct-turn" data-part="by"></p>
              <div class="ct-pair">
                <figure><div data-part="opened"></div><figcaption><strong>3. The signature, opened</strong><span data-part="about"></span></figcaption></figure>
                <figure><div data-part="arrived"></div><figcaption><strong>4. The hash of what arrived</strong>Worked out again by whoever gets it</figcaption></figure>
              </div>
            </div>
            <div class="ct-lower">
              <div class="ct-answers"><h3>To check it elsewhere</h3><ul data-part="answers"></ul></div>
              <div class="ct-text"><h3>It is the same with a certificate</h3><p>The words are "this key belongs to www.example.com, until this day", and a CA signs them. Your browser already has the CA's public key, so it can do step 3 and step 4 by itself, without asking anybody.</p><p>This page uses RSA, as it opens to something you can see. Many certificates now use elliptic curve keys instead. Those are much smaller, and checking one gives only a yes or a no.</p></div>
            </div>`),
  view("get", "Get one", `<div class="ct-trip">
              <div class="ct-ladder" data-part="ladder" role="group" aria-label="Who talks to whom, from the first step to the last. Arrow keys move"></div>
              <div class="ct-stop">
                ${moves}
                <div class="ct-words" aria-live="polite"><h3 data-part="title">${esc(FIRST.title)}</h3><p data-part="says">${esc(FIRST.words)}</p></div>
                <dl class="ct-shows" data-part="shows"></dl>
                <button type="button" class="ct-link" data-part="read" hidden>Read it, byte by byte</button>
              </div>
            </div>`),
  view("read", "Read one", `<div class="ct-asks">
              <div class="ct-field ct-field-pick"><label for="ct-which">Certificate</label><select id="ct-which" data-part="which">${EXAMPLES.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join("")}<option value="own">Your own</option></select></div>
              <button type="button" class="ct-button" data-part="paste">Paste your own</button>
            </div>
            <div class="ct-own" data-part="own" hidden><label for="ct-pem">One certificate or several, or a request, as text (PEM) or in hex</label><textarea id="ct-pem" data-part="text" rows="5" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <p class="ct-note" data-part="note" role="status" hidden></p>
            <div class="ct-open" data-part="reading">
              <div class="ct-groups ct-several" data-part="several" role="group" aria-label="The certificates you pasted" hidden></div>
              <div class="ct-lower ct-sum">
                <div class="ct-answers"><h3>In short</h3><ul data-part="answers"></ul></div>
                <div class="ct-notices"><div class="ct-life" data-part="life"><h3>Its life</h3><div data-part="span"></div></div><h3>Worth noticing</h3><ul data-part="notices"></ul></div>
              </div>
              <div class="ct-groups" data-part="groups" role="group" aria-label="The parts of this certificate"></div>
              <p class="ct-what" data-part="what"></p>
              <div class="ct-reach" data-part="reach">
                <div class="ct-fields" data-part="fields" role="group" aria-label="The fields of this part. Arrow keys move"></div>
                <div class="ct-below">
                  <div class="ct-detail" data-part="detail" aria-live="polite"></div>
                  <div class="ct-hex"><h3>All of it, in hex <small data-part="length"></small></h3><div data-part="hex" tabindex="0" role="group" aria-label="The bytes of the certificate"></div></div>
                </div>
              </div>
              <div class="ct-answers ct-commands"><h3>To get one, and to read it on your own computer</h3><ul data-part="commands"></ul></div>
            </div>`)
];

/* ---------- under the desk ---------- */
const FILES = [
  [".pem, .crt, .cer", "A certificate", "Anyone", "Text that starts with BEGIN CERTIFICATE, or the same thing as plain bytes. The ending does not say which."],
  [".csr, .req", "A request for one", "Anyone", "The names and the public key, before a CA has signed them."],
  [".p7b", "Several certificates", "Anyone", "A bundle with no private key in it."],
  [".key", "A private key", "Nobody else", "Whoever has it can be that web site. It may have no password on it."],
  [".pfx, .p12", "A certificate and its private key", "Nobody else", "Usually behind a password, which can be guessed at for as long as anyone likes once the file is copied."]
];
const WATCH = [
  ["A new root on a device", "Whoever holds its key can pass for any web site to that device.", "On Windows, <code>certutil -store root</code> lists them, and <code>certutil -user -store root</code> lists yours."],
  ["A certificate for your name that you did not ask for", "Somebody else may control your web site or your DNS.", "Search the public logs for your domain, or ask a service to watch them for you."],
  ["A certificate that can sign in to Windows", "It works as a password, and goes on working after the password is changed.", '<a href="/observer/?id=attack-ad-cs-certificate-abuse">AD CS certificate abuse</a> and <a href="/observer/?id=evt-4886">events 4886 to 4888</a> in Observer'],
  ["A private key left lying about", "In a shared folder, a backup or a code repository, it is as good as stolen.", '<a href="/observer/?id=artefact-code-signing-certificates-and-private-keys">Code-signing certificates and private keys</a> in Observer']
];
const SOURCES = [
  ["Certificates, and how to check them (RFC 5280)", "https://www.rfc-editor.org/rfc/rfc5280"], ["Names and stars (RFC 9525)", "https://www.rfc-editor.org/rfc/rfc9525"], ["Public logs (RFC 6962)", "https://www.rfc-editor.org/rfc/rfc6962"], ["Getting one automatically (RFC 8555)", "https://www.rfc-editor.org/rfc/rfc8555"], ["Which CAs may (RFC 8659)", "https://www.rfc-editor.org/rfc/rfc8659"], ["Requests (RFC 2986)", "https://www.rfc-editor.org/rfc/rfc2986"], ["RSA signatures (RFC 8017)", "https://www.rfc-editor.org/rfc/rfc8017"], ["Elliptic curve keys (RFC 5480)", "https://www.rfc-editor.org/rfc/rfc5480"], ["TLS 1.3 (RFC 8446)", "https://www.rfc-editor.org/rfc/rfc8446"], ["The text form (RFC 7468)", "https://www.rfc-editor.org/rfc/rfc7468"], [".pfx files (RFC 7292)", "https://www.rfc-editor.org/rfc/rfc7292"],
  ["The rules for public CAs", "https://github.com/cabforum/servercert/blob/main/docs/BR.md"], ["Why they last for less time (CA/Browser Forum)", "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/"], ["How Let's Encrypt works", "https://letsencrypt.org/how-it-works/"], ["Its tests", "https://letsencrypt.org/docs/challenge-types/"], ["Its chains", "https://letsencrypt.org/certificates/"], ["How the logs work", "https://certificate.transparency.dev/howctworks/"],
  ["Chrome's rules on logs", "https://googlechrome.github.io/CertificateTransparency/ct_policy.html"], ["Chrome's errors", "https://source.chromium.org/chromium/chromium/src/+/main:net/base/net_error_list.h"], ["Which error comes first", "https://source.chromium.org/chromium/chromium/src/+/main:net/cert/cert_status_flags.cc"], ["Roots added by hand, in Chrome", "https://chromium.googlesource.com/chromium/src/+/main/docs/security/faq.md"], ["Withdrawn certificates in Chrome", "https://www.chromium.org/Home/chromium-security/crlsets/"], ["And in Firefox", "https://hacks.mozilla.org/2025/08/crlite-fast-private-and-comprehensive-certificate-revocation-checking-in-firefox/"],
  ["OpenSSL's s_client", "https://docs.openssl.org/3.4/man1/openssl-s_client/"], ["OpenSSL's x509", "https://docs.openssl.org/3.4/man1/openssl-x509/"], ["certutil, at Microsoft", "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/certutil"], ["Certificates and Windows accounts", "https://support.microsoft.com/en-us/topic/kb5014754-certificate-based-authentication-changes-on-windows-domain-controllers-ad2c23b0-15d8-4340-a468-4d4f3b188f16"]
];

const url = `${SITE}/certificates/`;
const description = "How a browser knows who it is talking to. Check a chain of certificates as a browser does, sign a message, follow a web site as it gets a certificate, and decode your own.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Certificates", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Certificates: how a browser knows who it is talking to | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Certificates: how a browser knows who it is talking to" />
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
    <link rel="stylesheet" href="/certificates/certificates.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#certificates">Skip to the certificates</a>
    <div class="page-shell">
      ${renderHeader({ label: "Certificates", current: "" })}
      <main class="ct-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Certificates</span></nav>
        <div class="ct" id="certificates">
          <header class="ct-intro">
            <h1>Certificates<span class="signal-stop">.</span></h1>
            <p>A web site can say that it is anybody. A certificate is how your browser finds out if that is true: a name and a key, signed by somebody it already trusts.</p>
          </header>
          <nav class="ct-tabs" aria-label="Certificates">${TABS.map(([id, name]) => `<a href="/certificates/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="ct-note">The drawings need JavaScript. The two tables below do not.</p></noscript>
          <p class="ct-note" id="ct-stopped" hidden>This page makes real keys with your browser's own cryptography, and browsers only allow that over HTTPS. Open the page at its https:// address.</p>
          ${VIEWS.join("\n          ")}
          <p class="visually-hidden" id="ct-said" role="status"></p>
        </div>
        <section class="ct-about" aria-labelledby="ct-files">
          <h2 id="ct-files">The files you will meet</h2>
          <table class="ct-table"><thead><tr><th scope="col">File</th><th scope="col">What is in it</th><th scope="col">Who may see it</th><th scope="col">Good to know</th></tr></thead><tbody>${FILES.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>
        </section>
        <section class="ct-about" aria-labelledby="ct-watch">
          <h2 id="ct-watch">What to watch for</h2>
          <table class="ct-table ct-table-watch"><thead><tr><th scope="col">If you find</th><th scope="col">Why it matters</th><th scope="col">Where to look</th></tr></thead><tbody>${WATCH.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>
        </section>
        <section class="ct-about" aria-labelledby="ct-private">
          <h2 id="ct-private">Nothing you paste is sent anywhere</h2>
          <p>Certificates are read in this browser, and are never put in the page's address. Never paste a private key into a web page, this one included. The keys and certificates in the examples are real, and were made by your browser a moment ago, for names set aside for examples. They are gone when you leave.</p>
          <details class="ct-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/certificates/certificates-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Certificates", detail, href: `/certificates/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Certificates", "How a browser knows who it is talking to, with real keys to try", "", ["certificates", "certificate", "pki", "public key infrastructure", "ssl certificate", "tls certificate", "x.509", "x509", "certificate authority", "ca", "chain of trust"]),
  entry("Check a certificate chain", "The eight things a browser checks, and thirteen ways it can go", "check", ["certificate chain", "chain of trust", "root certificate", "intermediate certificate", "certificate validation", "padlock"]),
  entry("How a digital signature works", "Sign a message, change a letter, and see it fail", "sign", ["digital signature", "sign", "signature", "public key", "private key", "asymmetric", "rsa", "hash and sign"]),
  entry("How a web site gets a certificate", "From making the keys to renewing it, step by step", "get", ["get a certificate", "acme", "let's encrypt", "csr", "certificate signing request", "caa", "certbot", "renew certificate"]),
  entry("Certificate decoder", "Paste a certificate or a CSR and see every field", "read-own", ["certificate decoder", "decode certificate", "csr decoder", "decode csr", "pem", "der", "crt", "cer", "asn.1", "certificate fingerprint", "openssl"]),
  entry("Expired certificate", "ERR_CERT_DATE_INVALID, and why it matters", "check-late", ["expired certificate", "err_cert_date_invalid", "certificate expired"]),
  entry("Certificate for the wrong name", "ERR_CERT_COMMON_NAME_INVALID", "check-name", ["err_cert_common_name_invalid", "name mismatch", "subject alternative name", "san", "wrong host"]),
  entry("Self-signed certificate", "ERR_CERT_AUTHORITY_INVALID", "check-selfmade", ["self-signed certificate", "self signed", "err_cert_authority_invalid"]),
  entry("Missing intermediate certificate", "Why a site opens in one program and not in another", "check-gap", ["missing intermediate", "incomplete chain", "unable to get local issuer certificate", "unable to verify the first certificate"]),
  entry("Revoked certificate", "How a certificate is taken back, and who notices", "check-withdrawn", ["revoked certificate", "revocation", "crl", "ocsp", "err_cert_revoked", "crlset", "crlite"]),
  entry("Certificate transparency", "The public logs, and a certificate that is not in them", "check-unlogged", ["certificate transparency", "ct logs", "sct", "crt.sh", "err_certificate_transparency_required"]),
  entry("TLS inspection by a company's proxy", "What a root on your device lets somebody do", "check-company", ["tls inspection", "ssl inspection", "https inspection", "break and inspect", "man in the middle", "mitm proxy", "corporate root"]),
  entry("Wildcard certificate", "What a star covers, and what it does not", "check-wild", ["wildcard certificate", "wildcard", "star certificate"])
];

let stale = false;
for (const [file, content] of [["certificates/index.html", page], ["certificates/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-certificates.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Certificates: ${VIEWS.length} views, ${Object.keys(CASES).length} cases${CHECK ? ", up to date" : ""}`);
