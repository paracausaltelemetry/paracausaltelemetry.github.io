import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STOLEN } from "../signing-in/after.js";
import { makeWorld } from "../signing-in/make.js";
import { ANSWERS, ATTACKS, KINDS } from "../signing-in/stops.js";
import { WAYS, follow } from "../signing-in/ways.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Signing in (/signing-in/): how passwords, codes, passkeys, Windows and web sites know
 * who you are, and what a thief gets from each. Follow one step by step, with or without
 * somebody in the middle, see what stops what, how long a stolen thing goes on working,
 * and read a token or a cookie. signing-in/make.js makes real keys, codes and tokens in
 * the visitor's browser; ways.js, stops.js, after.js and read.js hold the rules and the
 * words: none of them has a page, so the tests can check them. signing-in-page.js draws.
 * This writes signing-in/index.html and signing-in/index.json, the Ctrl+K entries. Run
 * `node scripts/build-signing-in.mjs`; CI runs it with --check and fails if the committed
 * output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "si13"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

// What a view shows first, so its heading is never empty.
const FIRST = (await follow("password", false, await makeWorld(new Date(), { rounds: 1000 }))).steps[0];
const TABS = [["follow", "Follow one"], ["stops", "What stops what"], ["after", "After a theft"], ["read", "Read one"]];
const EXAMPLES = [["id", "An ID token"], ["access", "An access token"], ["app", "An access token, for an app by itself"], ["forged", "A token that nobody signed"], ["cookie", "A cookie, set with care"], ["weak", "A cookie, set without"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="si-view" data-view="${id}" aria-labelledby="si-title-${id}" hidden>
            <h2 class="visually-hidden" id="si-title-${id}">${title}</h2>
            ${inside}
          </section>`;

const VIEWS = [
  view("follow", "Follow one", `<div class="si-choose">
              <div class="si-ways" data-part="ways" role="group" aria-label="Way of signing in"></div>
              <button type="button" class="si-switch" data-part="middle" aria-pressed="false">With somebody in the middle</button>
            </div>
            <div class="si-trip">
              <div>
                <div class="si-ladder" data-part="ladder" role="group" aria-label="Who sends what to whom, from the first step to the last. Arrow keys move"></div>
                <p class="si-end" data-part="end" role="status"></p>
              </div>
              <div class="si-stop">
                <p class="si-moves"><button type="button" data-part="back">Back</button><button type="button" data-part="next">Next</button><span data-part="count"></span><button type="button" class="si-play" data-part="play">Play</button></p>
                <div class="si-words" aria-live="polite"><h3 data-part="title">${esc(FIRST.title)}</h3><p data-part="says">${esc(FIRST.words)}</p></div>
                <dl class="si-shows" data-part="shows"></dl>
                <button type="button" class="si-link" data-part="read" hidden>Read it</button>
              </div>
              <div class="si-have">
                <h3>Who has what now</h3>
                <ul class="si-holds" data-part="holds"></ul>
                <p class="si-about-one" data-part="about" aria-live="polite" hidden></p>
              </div>
            </div>`),
  view("stops", "What stops what", `<div class="si-wall">
              <div>
                <table class="si-grid" data-part="grid" aria-label="Which way of signing in stops which attack. Arrow keys move"></table>
                <ul class="si-key" aria-hidden="true">${Object.entries(ANSWERS).map(([id, name]) => `<li><i class="is-${id}"></i>${name}</li>`).join("")}</ul>
              </div>
              <div class="si-answer">
                <div aria-live="polite">
                  <p class="si-big"><span class="is-in" data-part="answer">Gets in</span></p>
                  <dl><div><dt>The thief</dt><dd data-part="attack"></dd></div><div><dt>You sign in with</dt><dd data-part="kind"></dd></div></dl>
                  <p class="si-why-so" data-part="words"></p>
                </div>
                <p class="si-point">Nothing here stops the last two. A bad program on your computer waits until you are in, and a help desk can be talked round. That is why it matters how long a stolen thing goes on working: see <button type="button" class="si-link" data-part="on">after a theft</button>.</p>
              </div>
            </div>`),
  view("after", "After a theft", `<div class="si-acts">
              <div><h3>What does the company do about it?</h3><div data-part="since" role="group" aria-label="What the company does"></div></div>
              <div><h3>What was in place before?</h3><div data-part="before" role="group" aria-label="What was in place before"></div></div>
            </div>
            <p class="si-sum"><span data-part="sum" role="status"></span><button type="button" class="si-link" data-part="reset" hidden>Start again</button></p>
            <div class="si-chart">
              <p class="visually-hidden">How much longer each stolen thing goes on working. Open one to see why.</p>
              <div class="si-marks" data-part="marks" aria-hidden="true"></div>
              <ul class="si-rows" data-part="rows"></ul>
            </div>`),
  view("read", "Read one", `<div class="si-asks">
              <div class="si-field"><label for="si-which">Token or cookie</label><select id="si-which" data-part="which">${EXAMPLES.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join("")}<option value="own">Your own</option></select></div>
              <button type="button" class="si-button" data-part="paste">Paste your own</button>
            </div>
            <div class="si-own" data-part="own" hidden><label for="si-typed">A token (JWT), or a Set-Cookie line. It stays in this browser</label><textarea id="si-typed" data-part="typed" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <p class="si-note" data-part="note" role="status" hidden></p>
            <div class="si-open" data-part="reading">
              <h3 data-part="what">An ID token</h3>
              <p class="si-text" data-part="text"></p>
              <p class="si-parts" data-part="key"><span><i class="is-head" aria-hidden="true"></i>How it is signed</span><span><i class="is-body" aria-hidden="true"></i>What it says</span><span><i class="is-seal" aria-hidden="true"></i>The signature</span></p>
              <div class="si-two">
                <div><h3>What it says</h3><dl class="si-claims" data-part="claims"></dl></div>
                <div>
                  <div class="si-life" data-part="life"></div>
                  <h3>Worth noticing</h3><ul class="si-notices" data-part="notices"></ul>
                  <div class="si-top" data-part="top"><h3>How it is signed</h3><dl class="si-claims" data-part="head"></dl></div>
                </div>
              </div>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const HELPS = [
  ["Passkeys, administrators first", "The only thing in the grid that stops a live fake page.", "Then turn the weaker ways off. A thief will pick the weakest one that still works."],
  ["A help desk that checks", "Thieves ring up and ask for a new password or a new phone.", "Ring back on a number that you already have, and treat a request for an administrator as a warning."],
  ["No NTLM where you can do without it", "It lets a hash or a passed-on answer in.", "Until then, ask for signed messages (SMB signing), so that a thief cannot use an answer that they passed on."],
  ["Tokens tied to the computer", "A copy is then no use anywhere else.", "Token Protection in Microsoft Entra ID, and device-bound cookies in Chrome. Neither covers everything yet."],
  ["A list of what to press, and in which order", "Changing the password leaves several things working.", "Disable, reset, revoke, then look for a phone or a passkey that the thief has added."]
];
const WATCH = [
  ["A sign-in from a new place, just after somebody followed a link", "The password, the code and the cookie may all have gone through a fake page.", observer("attack-adversary-in-the-middle-phishing-and-cookie-theft", "Live fake pages and cookie theft")],
  ["One wrong password each, for a lot of people", "Somebody is trying a common one everywhere, so that no account gets locked.", `${observer("attack-password-spraying", "Password spraying")}, ${observer("evt-4625", "event 4625")} and ${observer("evt-4771", "event 4771")}`],
  ["Phone after phone being asked", "The thief already has the password.", observer("attack-mfa-fatigue", "Asking until somebody says yes")],
  ["A new phone or passkey on an account", "It may be the thief's, and it goes on working after a new password.", observer("attack-mfa-method-registration-abuse", "Adding a way to sign in")],
  ["NTLM where Kerberos is usual", "Something may be passing answers on, or using a stolen hash.", `${observer("attack-ntlm-relay", "NTLM relay")}, ${observer("attack-pass-the-hash", "using a stolen hash")} and ${observer("evt-4776", "event 4776")}`],
  ["A ticket for a server, with no ticket to get tickets before it", "Somebody may have written their own.", `${observer("attack-golden-ticket", "Tickets that a thief wrote")}, ${observer("evt-4769", "event 4769")} and ${observer("evt-4768", "event 4768")}`]
];
const MS = "https://learn.microsoft.com/en-us", RFC = "https://www.rfc-editor.org/rfc";
const SOURCES = [
  ["Passwords, codes and passkeys (NIST SP 800-63B)", "https://pages.nist.gov/800-63-4/sp800-63b.html"], ["Keeping passwords (OWASP)", "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"], ["Codes from an app (RFC 6238)", `${RFC}/rfc6238`], ["Typing a number on the phone", `${MS}/entra/identity/authentication/how-to-mfa-number-match`],
  ["Passkeys (MDN)", "https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API"], ["Which names a passkey works for", "https://web.dev/articles/webauthn-rp-id"], ["Passkeys (Google)", "https://developers.google.com/identity/passkeys"], ["Passkeys (NCSC)", "https://www.ncsc.gov.uk/passkeys"],
  ["Live fake pages (Microsoft)", "https://www.microsoft.com/en-us/security/blog/2022/07/12/from-cookie-theft-to-bec-attackers-use-aitm-phishing-sites-as-entry-point-to-further-financial-fraud/"], ["Calls to the help desk (Microsoft)", "https://www.microsoft.com/en-us/security/blog/2023/10/25/octo-tempest-crosses-boundaries-to-facilitate-extortion-encryption-and-destruction/"],
  ["Cookies (RFC 6265)", `${RFC}/rfc6265`], ["Set-Cookie (MDN)", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie"], ["Device-bound cookies (Chrome)", "https://developer.chrome.com/docs/web-platform/device-bound-session-credentials"],
  ["Signing in with another account (OpenID Connect)", "https://openid.net/specs/openid-connect-core-1_0.html"], ["OAuth 2.0 (RFC 6749)", `${RFC}/rfc6749`], ["The puzzle, PKCE (RFC 7636)", `${RFC}/rfc7636`], ["Tokens (RFC 7519)", `${RFC}/rfc7519`], ["Using them safely (RFC 8725)", `${RFC}/rfc8725`], ["How people signed in (RFC 8176)", `${RFC}/rfc8176`], ["What is in an access token", `${MS}/entra/identity-platform/access-token-claims-reference`], ["What is in an ID token", `${MS}/entra/identity-platform/id-token-claims-reference`],
  ["How long access tokens last", `${MS}/entra/identity-platform/access-tokens`], ["Refresh tokens, and what ends them", `${MS}/entra/identity-platform/refresh-tokens`], ["Apps that listen for changes", `${MS}/entra/identity/conditional-access/concept-continuous-access-evaluation`], ["How long a sign-in lasts", `${MS}/entra/identity/conditional-access/concept-session-lifetime`], ["Taking access back", `${MS}/entra/identity/users/users-revoke-access`], ["Token Protection", `${MS}/entra/identity/conditional-access/concept-token-protection`], ["After a stolen token (Microsoft)", `${MS}/security/operations/token-theft-playbook`],
  ["Kerberos (RFC 4120)", `${RFC}/rfc4120`], ["Kerberos in Windows", `${MS}/windows-server/security/kerberos/kerberos-authentication-overview`], ["How long a ticket lasts", `${MS}/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/maximum-lifetime-for-user-ticket`], ["Checking the account after 20 minutes", `${MS}/openspecs/windows_protocols/ms-kile/e19be8b8-9130-40a4-9cd1-92d0cbd46a51`], ["Tickets after a new password", `${MS}/advanced-threat-analytics/suspicious-activity-guide`], ["krbtgt, and resetting it twice", `${MS}/windows-server/identity/ad-ds/manage/understand-default-user-accounts`],
  ["NTLM", `${MS}/windows/win32/secauthn/microsoft-ntlm`], ["How its hash is made", `${MS}/openspecs/windows_protocols/ms-nlmp/464551a8-9fc4-428e-b3d3-bc5bfb2e73a5`], ["The old password, for five minutes", `${MS}/troubleshoot/windows-server/windows-security/new-setting-modifies-ntlm-network-authentication`], ["Falling back to NTLM", `${MS}/windows/win32/secauthn/microsoft-negotiate`], ["Signed messages (SMB)", `${MS}/windows-server/storage/file-server/smb-signing`], ["Credential Guard", `${MS}/windows/security/identity-protection/credential-guard/`], ["What Credential Guard covers", `${MS}/windows/security/identity-protection/credential-guard/how-it-works`]
];

const url = `${SITE}/signing-in/`;
const description = "How passwords, codes, passkeys, Kerberos and tokens prove who you are, what a thief gets from each, what stops them, and how long a stolen one goes on working.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Signing in", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows) => `<table class="si-table"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Signing in: passwords, passkeys, Kerberos and tokens | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Signing in: passwords, passkeys, Kerberos and tokens" />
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
    <link rel="stylesheet" href="/signing-in/signing-in.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#signing-in">Skip to signing in</a>
    <div class="page-shell">
      ${renderHeader({ label: "Signing in", current: "" })}
      <main class="si-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Signing in</span></nav>
        <div class="si" id="signing-in">
          <header class="si-intro">
            <h1>Signing in<span class="signal-stop">.</span></h1>
            <p>A password is only the start of it. See what is sent each time, what is left behind on your computer, and who else could use it.</p>
          </header>
          <nav class="si-tabs" aria-label="Signing in">${TABS.map(([id, name]) => `<a href="/signing-in/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="si-note">The drawings need JavaScript. The two tables below do not.</p></noscript>
          <p class="si-note" id="si-stopped" hidden>This page makes real keys with your browser's own cryptography, and browsers only allow that over HTTPS. Open the page at its https:// address.</p>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="si-about" aria-labelledby="si-helps">
          <h2 id="si-helps">What helps most</h2>
          ${table(["Do this", "Because", "How"], HELPS)}
        </section>
        <section class="si-about" aria-labelledby="si-watch">
          <h2 id="si-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "Where to look, in Observer"], WATCH)}
        </section>
        <section class="si-about" aria-labelledby="si-private">
          <h2 id="si-private">Nothing you paste is sent anywhere</h2>
          <p>Tokens and cookies are read in this browser, and are never put in the page's address. Be careful all the same: while it is in date, a real one is as good as being signed in. The keys, codes and tokens in the examples are real, and were made by your browser a moment ago, for names set aside for examples. They are gone when you leave. The lengths of time are the ones that Windows and Microsoft Entra ID come with, and a company can change most of them.</p>
          <details class="si-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/signing-in/signing-in-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Signing in", detail, href: `/signing-in/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Signing in", "Passwords, codes, passkeys, Kerberos and tokens, and what a thief gets from each", "", ["signing in", "sign in", "log in", "login", "logon", "authentication", "how authentication works", "session", "identity"]),
  entry("How a password is checked", "What is sent, what the site keeps, and the cookie that follows", "follow-password", ["password", "password hash", "salt", "pbkdf2", "session cookie"]),
  entry("How authenticator codes work", "Six digits from a secret and a clock, and how a fake page still gets past them", "follow-code", ["totp", "one-time password", "otp", "authenticator app", "mfa", "2fa", "two-factor", "multi-factor authentication", "six digit code"]),
  entry("How a passkey works", "A key that only works on the right web site", "follow-passkey", ["passkey", "passkeys", "webauthn", "fido2", "fido", "security key", "yubikey", "passwordless", "phishing resistant"]),
  entry("A live fake page (AiTM)", "What a thief gets when a fake site passes everything on", "follow-code-middle", ["aitm", "adversary in the middle", "evilginx", "phishing proxy", "reverse proxy phishing", "cookie theft", "mfa bypass", "session hijacking"]),
  entry("Signing in with another account", "OAuth, OpenID Connect and PKCE, message by message", "follow-other", ["oauth", "oauth 2.0", "openid connect", "oidc", "sso", "single sign-on", "pkce", "authorization code", "sign in with google", "sign in with microsoft"]),
  entry("How Kerberos works", "Two tickets, and why the password goes nowhere", "follow-windows", ["kerberos", "tgt", "ticket granting ticket", "service ticket", "kdc", "krbtgt", "domain controller", "active directory authentication"]),
  entry("How NTLM works", "A question and an answer, and why it can be passed on", "follow-ntlm", ["ntlm", "ntlmv2", "nt hash", "challenge response", "net-ntlm"]),
  entry("NTLM relay, step by step", "How a thief signs in with an answer that they passed on", "follow-ntlm-middle", ["ntlm relay", "relay attack", "smb signing"]),
  entry("Which MFA stops which attack", "Six ways to sign in against eight attacks", "stops", ["compare mfa", "best mfa", "sms code", "sim swap", "push notification", "number matching", "mfa fatigue", "prompt bombing", "help desk social engineering"]),
  entry("After a stolen password or token", "What still works after a reset, and for how long", "after", ["stolen token", "token theft", "revoke sessions", "reset password", "refresh token lifetime", "access token lifetime", "continuous access evaluation", "cae", "krbtgt reset", "golden ticket", "account compromise", "incident response"]),
  entry("JWT decoder", "Paste a token and see what every part of it means", "read-own", ["jwt", "jwt decoder", "decode jwt", "json web token", "id token", "access token", "bearer token", "claims", "alg none"]),
  entry("Cookie reader", "Paste a Set-Cookie line and see what it allows", "read-cookie", ["set-cookie", "cookie flags", "httponly", "samesite", "secure cookie", "__host-", "cookie attributes"])
];

let stale = false;
for (const [file, content] of [["signing-in/index.html", page], ["signing-in/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-signing-in.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Signing in: ${Object.keys(WAYS).length} ways, ${Object.keys(KINDS).length} against ${Object.keys(ATTACKS).length} attacks, ${Object.keys(STOLEN).length} stolen things${CHECK ? ", up to date" : ""}`);
