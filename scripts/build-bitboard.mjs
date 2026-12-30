import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { commas, maskOf, network, write4 } from "../bitboard/model.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Bitboard (/bitboard/): subnets, numbers, encodings, sizes, dates and file
 * permissions, worked out on a board. The sums are in bitboard/model.js and the
 * page is run by bitboard/bitboard-page.js. This writes bitboard/index.html,
 * with the table of every IPv4 size worked out from the model, and
 * bitboard/index.json, the Ctrl+K entries. Run `node scripts/build-bitboard.mjs`;
 * CI runs it with --check and fails if the committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "bb10"; // the page's script names it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

const TABS = [["subnet", "Subnets"], ["number", "Numbers"], ["text", "Text"], ["size", "Sizes"], ["time", "Dates"], ["mode", "Permissions"]];
const MODES = [["subnet", "One network"], ["same", "Two addresses"], ["split", "Cut one up"], ["range", "A range"]];

/* ---------- parts ---------- */
const input = (id, part, label, more = "") => `<div class="bb-field"><label for="bb-${id}">${label}</label><input id="bb-${id}" data-part="${part}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ${more}/></div>`;
const tries = (list) => `<p class="bb-tries"><span>Try</span>${list.map(([value, label = value]) => `<button type="button" data-try="${esc(value)}">${esc(label)}</button>`).join("")}</p>`;
const choice = (part, label, options) => `<div class="bb-choice" data-part="${part}" role="group" aria-label="${label}">${options.map(([value, words]) => `<button type="button" value="${value}" aria-pressed="false">${words}</button>`).join("")}</div>`;
const note = `<p class="bb-note" data-part="note" role="status"></p>`;
const answers = (title = "Answers") => `<div class="bb-answers"><h3>${title}</h3><ul data-part="answers"></ul></div>`;
const how = `<div class="bb-how"><h3>How it works <span class="bb-hint" data-part="hint" hidden>Pick a step to see it above</span></h3><ol data-part="steps"></ol></div>`;
const row = (label, part, { board = "", id = part, says = true } = {}) => `<div class="bb-row bb-row-${id}"><span class="bb-label">${label}</span><div class="bb-bits">${board || `<p class="bb-line" data-part="${part}"></p>`}</div>${says ? `<span class="bb-says" data-part="${id}-says"></span>` : `<span class="bb-says"></span>`}</div>`;
const slider = (label) => `<div class="bb-row bb-row-size"><label class="bb-label" for="bb-${label.id}">${label.words}</label><div class="bb-bits"><input id="bb-${label.id}" class="bb-slider" data-part="slider" type="range" min="0" max="32" step="1" /></div><span class="bb-says bb-prefix" data-part="prefix"></span></div>`;
const view = (id, title, inside) => `<section class="bb-view" data-view="${id}" aria-labelledby="bb-title-${id}" hidden>
            <h2 class="visually-hidden" id="bb-title-${id}">${title}</h2>
            ${inside}
          </section>`;

const VIEWS = [
  view("subnet", "One network", `<div class="bb-ask">${input("address", "address", "Address and size", 'inputmode="text" ')}${tries([["192.168.10.77/26"], ["10.4.77.9/21"], ["203.0.113.4/31"], ["2001:db8:12::9/56", "An IPv6 address"]])}</div>
            ${note}
            <div class="bb-board">
              ${row("Address", "address", { id: "address", board: `<div class="bb-cells" data-part="cells" role="group" aria-label="The 32 bits of the address. Arrow keys move, Space flips one"></div><p class="bb-line" data-part="digits" hidden></p>` })}
              ${slider({ id: "size-line", words: "Size" })}
              ${row("Mask", "mask")}
              ${row("First", "first")}
              ${row("Last", "last")}
            </div>
            <div class="bb-lower">
              ${answers()}
              ${how}
              <div class="bb-map-box" data-part="map-box"><h3>Where it sits</h3><div class="bb-map" data-part="map" aria-hidden="true"></div><p data-part="map-says"></p><p class="bb-moves"><button type="button" data-part="before">Block before</button><button type="button" data-part="after">Block after</button></p></div>
            </div>`),
  view("same", "Two addresses", `<div class="bb-ask">${input("one", "one", "First address and size")}${input("two", "two", "Second address")}${tries([["192.168.10.77/24+192.168.10.200", "Neighbours"], ["192.168.10.77/26+192.168.10.200", "The same two, as a /26"], ["10.0.0.255/24+10.0.1.0", "One apart"]])}</div>
            ${note}
            <p class="bb-verdict" data-part="verdict"></p>
            <div class="bb-board">
              ${row("First", "one-bits", { says: false })}
              ${slider({ id: "size-same", words: "Size" })}
              ${row("Second", "two-bits", { says: false })}
            </div>
            <div class="bb-lower bb-lower-two">
              ${answers()}
              ${how}
            </div>`),
  view("split", "Cut one up", `<div class="bb-asks"><div class="bb-ask">${input("whole", "whole", "Network to cut up")}</div>
              <div class="bb-field"><span class="bb-caption" id="bb-equal">Equal pieces</span><div class="bb-choice" data-part="equal" role="group" aria-labelledby="bb-equal">${[2, 4, 8, 16].map((n) => `<button type="button" value="${n}">${n}</button>`).join("")}</div></div>
              <form class="bb-fit" data-part="fit"><div class="bb-field"><label for="bb-teams">Or fit teams of these sizes</label><div class="bb-join"><input id="bb-teams" data-part="teams" type="text" inputmode="numeric" autocomplete="off" placeholder="50, 20, 10, 2" /><button type="submit">Fit</button></div></div></form></div>
            ${note}
            <div class="bb-strip" data-part="strip" aria-hidden="true"></div>
            <div class="bb-lower bb-lower-two bb-lower-list">
              <div class="bb-answers"><h3><span data-part="many"></span><button type="button" class="bb-all" data-part="copy-all">Copy all</button></h3><ul class="bb-pieces" data-part="pieces"></ul></div>
              ${how}
            </div>`),
  view("range", "A range", `<div class="bb-ask">${input("from", "from", "First address")}${input("to", "to", "Last address")}${tries([["10.0.0.5-10.0.0.20", "An untidy one"], ["10.0.0.0-10.0.255.255", "A tidy one"], ["2001:db8::1-2001:db8::ff", "IPv6"]])}</div>
            ${note}
            <p class="bb-verdict" data-part="count"></p>
            <div class="bb-strip" data-part="strip" aria-hidden="true"></div>
            <div class="bb-lower bb-lower-two">
              <div class="bb-answers"><h3>The blocks<button type="button" class="bb-all" data-part="copy-all">Copy all</button></h3><ul data-part="answers"></ul></div>
              ${how}
            </div>`),
  view("number", "Numbers", `<div class="bb-asks"><div class="bb-field"><label for="bb-number">Number</label><div class="bb-join"><input id="bb-number" data-part="number" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" /><button type="button" data-part="less" aria-label="Take one away">−1</button><button type="button" data-part="more" aria-label="Add one">+1</button></div></div>
              <div class="bb-field"><span class="bb-caption">Read it as</span>${choice("base", "Read it as", [["decimal", "Decimal"], ["hex", "Hex"], ["binary", "Binary"], ["octal", "Octal"]])}</div>
              <div class="bb-field"><span class="bb-caption">Bits</span>${choice("width", "How many bits", [[8, "8"], [16, "16"], [32, "32"], [64, "64"]])}</div></div>
            ${note}
            <div class="bb-board bb-board-number">
              <div class="bb-bases" data-part="bases">
                <p class="bb-base"><span><b>Hex</b> <small>4 bits each</small></span><span><b>Binary</b> <small>1 bit each</small></span></p>
                <div class="bb-quads" data-part="cells" role="group" aria-label="The number in hex, with the bits of each digit under it. Arrow keys move, Space flips a bit"></div>
                <p class="bb-base"><span><b>Octal</b> <small>3 bits each</small></span></p>
                <div class="bb-trios" data-part="trios" role="group" aria-label="The same bits in octal. Arrow keys move"></div>
                <p class="bb-base"><span><b>Decimal</b> <small>added up</small></span></p>
                <p class="bb-sum" data-part="sum"></p>
              </div>
              <p class="bb-key" data-part="key"></p>
            </div>
            <div class="bb-lower bb-lower-two">
              ${answers()}
              ${how}
            </div>`),
  view("text", "Text", `<div class="bb-asks"><div class="bb-ask"><div class="bb-field bb-field-wide"><label for="bb-text">Text</label><textarea id="bb-text" data-part="text" rows="2" maxlength="20000" autocomplete="off" autocapitalize="off" spellcheck="false">Hello, world</textarea></div></div>
              <div class="bb-field"><span class="bb-caption">What is in the box</span>${choice("form", "What is in the box", [["text", "Text"], ["base64", "Base64"], ["hex", "Hex"], ["url", "URL"]])}</div></div>
            ${note}
            <div class="bb-board bb-board-text">
              <div class="bb-regroup" aria-hidden="true">
                <p class="bb-by-three bb-letters" data-part="letters"></p>
                <p class="bb-by-three bb-three" data-part="three"></p>
                <p class="bb-by-bit" data-part="bits"></p>
                <p class="bb-by-four bb-sixes" data-part="sixes"></p>
                <p class="bb-by-four bb-four" data-part="four"></p>
              </div>
              <p class="bb-moves"><button type="button" data-part="back">Back</button><span data-part="where"></span><button type="button" data-part="on">Next</button></p>
            </div>
            <div class="bb-lower bb-lower-two">
              ${answers()}
              ${how}
            </div>`),
  view("size", "Sizes", `<div class="bb-ask">${input("size", "size", "Size")}${tries([["1 TB"], ["700 MB"], ["16 GiB"], ["1.5 GB"]])}</div>
            ${note}
            <div class="bb-board bb-board-size">
              <p class="bb-ruler-says" data-part="top-says"></p>
              <div class="bb-ruler bb-ruler-top" data-part="top" aria-hidden="true"></div>
              <div class="bb-ruler-bar"></div>
              <div class="bb-ruler bb-ruler-low" data-part="low" aria-hidden="true"></div>
              <p class="bb-ruler-says" data-part="low-says"></p>
            </div>
            <div class="bb-lower">
              ${answers()}
              ${how}
              <div class="bb-send"><h3>How long it takes to send</h3>${input("speed", "speed", "Speed of the line")}<p data-part="takes"></p><ul data-part="speeds"></ul></div>
            </div>`),
  view("time", "Dates", `<div class="bb-ask">${input("time", "time", "A date, or a number out of a log")}<p class="bb-tries"><button type="button" data-part="now">Now</button><span>Try</span>${[["133801920000000000", "A Windows log-on"], ["13397856000000000", "Chrome history"], ["757382400", "An iPhone app"]].map(([value, label]) => `<button type="button" data-try="${value}">${label}</button>`).join("")}</p></div>
            ${note}
            <div class="bb-could" data-part="could" role="group" aria-label="Which clock the number is from" hidden></div>
            <p class="bb-verdict" data-part="says"></p>
            <ul class="bb-lanes" data-part="lanes" aria-label="The same moment on every clock"></ul>
            <div class="bb-lower bb-lower-two">
              ${answers()}
              ${how}
            </div>`),
  view("mode", "Permissions", `<div class="bb-asks"><div class="bb-ask">${input("mode", "mode", "Linux file mode")}</div>
              <div class="bb-field"><span class="bb-caption">This is a</span>${choice("kind", "This is a", [["file", "File"], ["folder", "Folder"]])}</div>
              ${tries([["644"], ["755"], ["4755"], ["drwxrwxrwt"]])}</div>
            ${note}
            <div class="bb-board bb-board-mode">
              ${[["Special", [["Setuid", 0o4000, 4], ["Setgid", 0o2000, 2], ["Sticky", 0o1000, 1]], null], ["Owner", [["Read", 0o400, 4], ["Write", 0o200, 2], ["Run", 0o100, 1]], 0], ["Group", [["Read", 0o40, 4], ["Write", 0o20, 2], ["Run", 0o10, 1]], 1], ["Everyone else", [["Read", 4, 4], ["Write", 2, 2], ["Run", 1, 1]], 2]].map(([who, list, sum]) => `<div class="bb-who${sum === null ? " bb-who-special" : ""}" role="group" aria-label="${who}"><p>${who}${sum === null ? "" : ` <b data-part="sum-${sum}"></b>`}</p>${list.map(([name, bit, worth]) => `<button type="button" class="bb-cell is-net" data-bit="${bit}" aria-pressed="false" aria-label="${who}: ${name.toLowerCase()}, worth ${worth}"><small>${worth}</small><b>${name}</b></button>`).join("")}</div>`).join("\n              ")}
            </div>
            <div class="bb-lower bb-lower-two">
              ${answers()}
              ${how}
            </div>
            <p class="bb-see">Setuid files are a common way to become root. <a href="/observer/?id=attack-setuid-file-abuse">See how that works and how to find them</a>.</p>`)
];

/* ---------- the table ---------- */
const sizes = Array.from({ length: 33 }, (_, p) => ({ p, net: network({ version: 4, value: 0n, prefix: p }) }));
const table = (from) => `<table><thead><tr><th scope="col">Size</th><th scope="col">Mask</th><th scope="col">Addresses</th></tr></thead><tbody>${sizes.slice(from, from + 11).map(({ p, net }) => `<tr><th scope="row">/${p}</th><td>${write4(maskOf(p))}</td><td>${commas(net.size)}</td></tr>`).join("")}</tbody></table>`;

const SOURCES = [
  ["Address blocks and sizes (RFC 4632)", "https://www.rfc-editor.org/rfc/rfc4632"], ["Two addresses on a link between routers (RFC 3021)", "https://www.rfc-editor.org/rfc/rfc3021"], ["IPv4 blocks set aside, at IANA", "https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml"], ["IPv6 blocks set aside, at IANA", "https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry.xhtml"],
  ["IPv6 addresses (RFC 4291)", "https://www.rfc-editor.org/rfc/rfc4291"], ["How to write one short (RFC 5952)", "https://www.rfc-editor.org/rfc/rfc5952"], ["Base64 (RFC 4648)", "https://www.rfc-editor.org/rfc/rfc4648"], ["Encoded commands in PowerShell, at Microsoft", "https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_powershell_exe"], ["Byte order, in the Linux manual", "https://man7.org/linux/man-pages/man3/byteorder.3.html"],
  ["Thousands and 1,024s, at NIST", "https://physics.nist.gov/cuu/Units/binary.html"], ["Why Windows writes KB, by Raymond Chen", "https://devblogs.microsoft.com/oldnewthing/20090611-00/?p=17933"], ["FILETIME, at Microsoft", "https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-filetime"], ["Ticks in .NET, at Microsoft", "https://learn.microsoft.com/en-us/dotnet/api/system.datetime.ticks"], ["Chrome's clock, in its source code", "https://github.com/chromium/chromium/blob/main/base/time/time.h"],
  ["Firefox's clock, at Mozilla", "https://firefox-source-docs.mozilla.org/nspr/reference/prtime.html"], ["Apple's clock, at Apple", "https://developer.apple.com/documentation/corefoundation/cfabsolutetime"], ["The end of 32-bit time, in the Linux manual", "https://man7.org/linux/man-pages/man2/time.2.html"], ["File modes, in the Linux manual", "https://man7.org/linux/man-pages/man7/inode.7.html"]
];

const url = `${SITE}/bitboard/`;
const description = "A subnet calculator and converter you can click: IPv4 and IPv6 networks, number bases, Base64, sizes, timestamps and Linux permissions, with each answer explained.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Bitboard", description, url, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bitboard: subnets and conversions | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Bitboard: subnets and conversions" />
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
    <link rel="stylesheet" href="/bitboard/bitboard.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#bitboard">Skip to the board</a>
    <div class="page-shell">
      ${renderHeader({ label: "Bitboard", current: "" })}
      <main class="bb-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Bitboard</span></nav>
        <div class="bb" id="bitboard">
          <header class="bb-intro">
            <h1>Bitboard<span class="signal-stop">.</span></h1>
            <p>Subnets and conversions, worked out in front of you. Type something, or flip a switch.</p>
          </header>
          <nav class="bb-tabs" aria-label="What to work out">${TABS.map(([id, name]) => `<a href="/bitboard/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <nav class="bb-modes" id="bb-modes" aria-label="Subnets">${MODES.map(([id, name]) => `<a href="/bitboard/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="bb-note">The board needs JavaScript. The table of sizes below does not.</p></noscript>
          ${VIEWS.join("\n          ")}
          <p class="visually-hidden" id="bb-said" role="status"></p>
        </div>
        <section class="bb-about" id="bb-table" aria-labelledby="bb-sizes">
          <h2 id="bb-sizes">Every IPv4 size</h2>
          <p>Two addresses in each network cannot be given out: the first is its name and the last is broadcast. A /31 and a /32 use everything they have.</p>
          <div class="bb-tables">${[0, 11, 22].map(table).join("")}</div>
        </section>
        <section class="bb-about" aria-labelledby="bb-private">
          <h2 id="bb-private">Nothing you type is sent anywhere</h2>
          <p>All of it is worked out in this browser. The page keeps what you typed in its address, after the #, so you can share or bookmark it. That part never leaves your browser either. Text is left out of the address altogether.</p>
          <details class="bb-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/bitboard/bitboard-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Bitboard", detail, href: `/bitboard/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Bitboard", "Subnets and conversions, worked out on a board you can click", "", ["bitboard", "converter", "conversion", "calculator", "unit converter", "units"]),
  entry("Subnet calculator", "Work out a network from an address: range, mask, broadcast and hosts, for IPv4 and IPv6", "subnet", ["subnet", "subnetting", "subnet calculator", "subnet mask", "cidr", "netmask", "wildcard mask", "broadcast address", "ip calculator", "ipv6", "prefix"]),
  entry("Are two addresses on one network?", "Compare two addresses bit by bit", "same", ["same subnet", "same network", "supernet", "compare addresses"]),
  entry("Cut a network into subnets", "Halve a network, or fit teams of different sizes", "split", ["vlsm", "split subnet", "subnet planner", "divide network"]),
  entry("Turn an address range into CIDR blocks", "The fewest networks that cover a range", "range", ["range to cidr", "ip range", "cidr", "block list", "firewall range"]),
  entry("Binary, hex, decimal and octal", "One number drawn four ways, linked bit by bit", "number", ["hex to binary", "binary to decimal", "decimal to hex", "binary to octal", "base converter", "binary", "hex", "hexadecimal", "octal", "decimal", "number base", "endian", "little-endian", "two's complement"]),
  entry("Base64, hex and URL encoding", "Encode or decode text, and see how Base64 is made", "text", ["base64", "decode", "encode", "url encoding", "percent encoding", "utf-16", "encodedcommand", "defang", "refang", "ascii"]),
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
console.log(`Bitboard: ${VIEWS.length} views${CHECK ? ", up to date" : ""}`);
