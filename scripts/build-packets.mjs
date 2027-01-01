import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLES } from "../packets/build.js";
import { TUNNELS } from "../packets/fit.js";
import { journey } from "../packets/journey.js";
import { read } from "../packets/read.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * Packets (/packets/): what a network packet is made of. Follow a message as it is
 * wrapped, carried and unwrapped, read any packet byte by byte, and see how much
 * fits in one. packets/build.js makes real packets, read.js takes them apart,
 * journey.js follows one and fit.js does the sizes: none of them has a page, so the
 * tests can check them. packets/packets-page.js draws. This writes
 * packets/index.html and packets/index.json, the Ctrl+K entries. Run
 * `node scripts/build-packets.mjs`; CI runs it with --check and fails if the
 * committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com";
const V = "pk12"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)pt_theme=(light|dark)/);var t=m?m[1]:localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="light"||(!t&&!d))document.body.classList.add("light-mode");}catch(e){}})();`;

// What each view shows first, so its heading is never empty.
const FIRST = journey({ https: false, tunnel: false })[0];
const OPENED = read(EXAMPLES[0].bytes).layers.find((l) => l.id === EXAMPLES[0].look[0]);
const TABS = [["follow", "Follow one"], ["read", "Read one"], ["fit", "What fits"]];

/* ---------- parts ---------- */
const input = (id, part, label, more = "") => `<div class="pk-field"><label for="pk-${id}">${label}</label><input id="pk-${id}" data-part="${part}" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" ${more}/></div>`;
const choice = (part, label, options) => `<div class="pk-field"><span class="pk-caption">${label}</span><div class="pk-choice" data-part="${part}" role="group" aria-label="${label}">${options.map(([value, words]) => `<button type="button" value="${value}" aria-pressed="false">${words}</button>`).join("")}</div></div>`;
const view = (id, title, inside) => `<section class="pk-view" data-view="${id}" aria-labelledby="pk-title-${id}" hidden>
            <h2 class="visually-hidden" id="pk-title-${id}">${title}</h2>
            ${inside}
          </section>`;

const VIEWS = [
  view("follow", "Follow one", `<div class="pk-asks">
              <div class="pk-field"><span class="pk-caption">Protect it with</span><div class="pk-switches"><button type="button" data-part="https" aria-pressed="false">HTTPS</button><button type="button" data-part="tunnel" aria-pressed="false">A VPN</button></div></div>
            </div>
            <div class="pk-trip">
              <div class="pk-path" data-part="path" role="group" aria-label="The way from the laptop to the web site, and the layers each machine opens. Arrow keys move along it"></div>
              <div class="pk-stop">
                <p class="pk-moves"><button type="button" data-part="back">Back</button><button type="button" data-part="next">Next</button><span data-part="count"></span><button type="button" class="pk-play" data-part="play">Play</button></p>
                <div class="pk-words" data-part="words" aria-live="polite"><h3 data-part="title">${esc(FIRST.title)}</h3><p data-part="says">${esc(FIRST.words)}</p></div>
                <div class="pk-packet" data-part="packet"></div>
                <p class="pk-total"><span data-part="total"></span> <button type="button" class="pk-link" data-part="open">Read every byte of it</button></p>
              </div>
              <div class="pk-sees">
              <h3>What each one on the way can tell</h3>
              <table><thead><tr><th scope="col">Who</th><th scope="col">Thinks it is from</th><th scope="col">Thinks it is going to</th><th scope="col">The message</th></tr></thead><tbody data-part="sees"></tbody></table>
              <p data-part="moral"></p>
              </div>
            </div>`),
  view("read", "Read one", `<div class="pk-asks">
              <div class="pk-field pk-field-pick"><label for="pk-which">Packet</label><select id="pk-which" data-part="which">${EXAMPLES.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}<option value="own">Your own</option></select></div>
              <button type="button" class="pk-button" data-part="paste">Paste your own</button>
            </div>
            <div class="pk-own" data-part="own" hidden><label for="pk-bytes">Bytes in hex, or a packet copied from Wireshark, tcpdump -x or xxd</label><textarea id="pk-bytes" data-part="bytes" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
            <p class="pk-note" data-part="note" role="status" hidden></p>
            <div class="pk-open" data-part="reading">
              <div class="pk-layers" data-part="layers" role="group" aria-label="The layers of this packet, outermost first"></div>
              <div class="pk-layer"><h3 data-part="name">${esc(OPENED.name)}</h3><p data-part="what">${esc(OPENED.what)}</p></div>
              <p class="pk-ruler" data-part="ruler" aria-hidden="true"></p>
              <div class="pk-reach" data-part="reach">
                <div class="pk-fields" data-part="fields" role="group" aria-label="The fields of this layer. Arrow keys move"></div>
                <div class="pk-below">
                  <div class="pk-detail" data-part="detail" aria-live="polite"></div>
                  <div class="pk-filters" data-part="filters"><h3>To find packets like it</h3><ul data-part="finds"></ul></div>
                  <div class="pk-hex"><h3>The whole packet, in hex <small data-part="length"></small></h3><div data-part="hex" tabindex="0" role="group" aria-label="The bytes of the packet"></div></div>
                </div>
              </div>
            </div>`),
  view("fit", "What fits", `<div class="pk-asks">
              ${input("mtu", "mtu", "Biggest packet the line carries", 'maxlength="6" ')}
              ${choice("six", "Addresses", [["4", "IPv4"], ["6", "IPv6"]])}
              ${choice("tunnel", "Inside a tunnel", Object.entries(TUNNELS).map(([id, t]) => [id, id === "none" ? "None" : t.name]))}
              ${input("size", "size", "Bytes to send", 'maxlength="15" ')}
            </div>
            <p class="pk-tries"><span>Try</span>${[["mtu=1500", "Ethernet, 1,500"], ["mtu=1492", "PPPoE broadband, 1,492"], ["mtu=9000", "Jumbo frames, 9,000"], ["size=1", "One key pressed"], ["size=1000000", "A photo, 1 MB"]].map(([value, label]) => `<button type="button" data-try="${value}">${label}</button>`).join("")}</p>
            <p class="pk-note" data-part="note" role="status" hidden></p>
            <div class="pk-cut" data-part="cut">
              <div class="pk-bars" data-part="bars" aria-hidden="true"></div>
              <p class="pk-key" data-part="key"></p>
            </div>
            <div class="pk-lower">
              <div class="pk-parts"><h3>What takes up the room</h3><ul data-part="parts"></ul></div>
              <div class="pk-answers"><h3>Answers</h3><ul data-part="answers"></ul></div>
              <div class="pk-how"><h3>How it works <span class="pk-hint">Pick a step to see it above</span></h3><ol data-part="steps"></ol></div>
            </div>
            <div class="pk-toobig"><h3>When one does not fit</h3><p>A router drops it, and sends back a message that says how big it may be. The sender remembers that, and sends smaller ones. If a firewall blocks those messages, the sender never finds out. Small things work and big ones hang: a log-in succeeds, and the first long page never arrives. So let ICMP "fragmentation needed" (type 3, code 4) through, and "packet too big" (type 2) for IPv6.</p></div>`)
];

/* ---------- the table of headers ---------- */
const HEADERS = [
  ["Ethernet", "14, and 4 at the end", "The next machine on the same network", "Switches, and the machine it is for", "http", "ethernet"], ["VLAN tag", "4", "Which of several networks on one cable", "Switches", "vlan", "vlan"], ["ARP", "28", "Which machine has an IP address", "Everyone on the network", "arp", "arp"],
  ["IPv4", "20 to 60", "The machine it is going to, anywhere", "Every router on the way", "http", "ip"], ["IPv6", "40", "The same, with longer addresses", "Every router on the way", "ipv6", "ipv6"], ["ICMP", "8", "Pings, and news of problems", "The two ends", "ping", "icmp"],
  ["TCP", "20 to 60", "Which program, and in what order", "The two ends, and firewalls", "syn", "tcp"], ["UDP", "8", "Which program, and nothing more", "The two ends, and firewalls", "dns", "udp"], ["TLS", "5, and 17 at the end", "Seals the message", "Only the two ends can open it", "hello", "tls"],
  ["WireGuard", "16, and 16 at the end", "Seals a whole packet", "Only the two ends can open it", "vpn", "wireguard"], ["VXLAN", "8", "Carries a whole frame", "The two ends of the tunnel", "vxlan", "vxlan"]
];
const SOURCES = [
  ["IPv4 (RFC 791)", "https://www.rfc-editor.org/rfc/rfc791"], ["IPv6 (RFC 8200)", "https://www.rfc-editor.org/rfc/rfc8200"], ["TCP (RFC 9293)", "https://www.rfc-editor.org/rfc/rfc9293"], ["UDP (RFC 768)", "https://www.rfc-editor.org/rfc/rfc768"], ["ICMP (RFC 792)", "https://www.rfc-editor.org/rfc/rfc792"], ["ICMPv6 (RFC 4443)", "https://www.rfc-editor.org/rfc/rfc4443"], ["ARP (RFC 826)", "https://www.rfc-editor.org/rfc/rfc826"], ["DNS (RFC 1035)", "https://www.rfc-editor.org/rfc/rfc1035"], ["Checksums (RFC 1071)", "https://www.rfc-editor.org/rfc/rfc1071"],
  ["TLS 1.3 (RFC 8446)", "https://www.rfc-editor.org/rfc/rfc8446"], ["Encrypted Client Hello (RFC 9849)", "https://www.rfc-editor.org/rfc/rfc9849"], ["Private addresses at a router, NAT (RFC 3022)", "https://www.rfc-editor.org/rfc/rfc3022"], ["Finding the biggest packet (RFC 1191)", "https://www.rfc-editor.org/rfc/rfc1191"], ["When that is blocked (RFC 2923)", "https://www.rfc-editor.org/rfc/rfc2923"], ["TCP's largest piece (RFC 6691)", "https://www.rfc-editor.org/rfc/rfc6691"],
  ["WireGuard's protocol", "https://www.wireguard.com/protocol/"], ["VXLAN (RFC 7348)", "https://www.rfc-editor.org/rfc/rfc7348"], ["IPsec's ESP (RFC 4303)", "https://www.rfc-editor.org/rfc/rfc4303"], ["AES-GCM in ESP (RFC 4106)", "https://www.rfc-editor.org/rfc/rfc4106"], ["GRE (RFC 2784)", "https://www.rfc-editor.org/rfc/rfc2784"], ["PPPoE (RFC 2516)", "https://www.rfc-editor.org/rfc/rfc2516"],
  ["The numbered layers (OSI), at Microsoft", "https://learn.microsoft.com/en-us/windows-hardware/drivers/network/windows-network-architecture-and-the-osi-model"], ["Ethernet frames, at Wireshark", "https://wiki.wireshark.org/Ethernet"], ["Wireshark's filters", "https://www.wireshark.org/docs/dfref/"], ["tcpdump's filters", "https://www.tcpdump.org/manpages/pcap-filter.7.html"], ["ping, in the Linux manual", "https://man7.org/linux/man-pages/man8/ping.8.html"], ["ping, at Microsoft", "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping"]
];

const url = `${SITE}/packets/`;
const description = "What a network packet is made of. Follow a message as it is wrapped, sent and opened, with or without HTTPS and a VPN, read any packet byte by byte, and work out the MTU.";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "Packets", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Packets: how a message crosses a network | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="Packets: how a message crosses a network" />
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
    <link rel="stylesheet" href="/packets/packets.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#packets">Skip to the packets</a>
    <div class="page-shell">
      ${renderHeader({ label: "Packets", current: "" })}
      <main class="pk-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Packets</span></nav>
        <div class="pk" id="packets">
          <header class="pk-intro">
            <h1>Packets<span class="signal-stop">.</span></h1>
            <p>What is sent when you open a web page: your message, wrapped in one layer for each job. Follow one across the network, or take one apart.</p>
          </header>
          <nav class="pk-tabs" aria-label="Packets">${TABS.map(([id, name]) => `<a href="/packets/#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="pk-note">The drawings need JavaScript. The table of headers below does not.</p></noscript>
          ${VIEWS.join("\n          ")}
          <p class="visually-hidden" id="pk-said" role="status"></p>
        </div>
        <section class="pk-about" aria-labelledby="pk-headers">
          <h2 id="pk-headers">Every header here, and who reads it</h2>
          <p>Each layer talks to the same layer at the other end, and treats everything inside it as data. People often give the layers by number, from the OSI model: 2 is Ethernet, 3 is IP, 4 is TCP or UDP, and 7 is the program.</p>
          <table class="pk-table"><thead><tr><th scope="col">Header</th><th scope="col">Bytes</th><th scope="col">What it is for</th><th scope="col">Who reads it</th></tr></thead><tbody>${HEADERS.map(([name, bytes, job, who, id, layer]) => `<tr><th scope="row"><a href="/packets/#read-${id}-${layer}">${name}</a></th><td>${bytes}</td><td>${job}</td><td>${who}</td></tr>`).join("")}</tbody></table>
        </section>
        <section class="pk-about" aria-labelledby="pk-private">
          <h2 id="pk-private">Nothing you paste is sent anywhere</h2>
          <p>Packets are read in this browser, and are never put in the page's address. They can hold names, addresses and passwords, so take care where else you paste them. The examples were made for this page, with addresses set aside for examples, and every length and checksum in them is right. Sealed parts are only noise, as there is nothing in them to find.</p>
          <details class="pk-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="/packets/packets-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "Packets", detail, href: `/packets/${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("Packets", "Follow a message across a network, or take a packet apart byte by byte", "", ["packets", "packet", "network packet", "encapsulation", "osi model", "osi", "tcp/ip model", "network layers", "how networks work"]),
  entry("Follow a packet", "How a message is wrapped, carried and unwrapped, and what each machine reads", "follow", ["encapsulation", "decapsulation", "nat", "router", "switch", "ttl", "packet journey"]),
  entry("What HTTPS hides, and what it does not", "Who on the way can read the message and the addresses", "follow-https", ["https", "tls", "what can my isp see", "encryption in transit"]),
  entry("What a VPN hides, and from whom", "A packet inside a packet, and who can open it", "follow-vpn", ["vpn", "tunnel", "tunnelling", "wireguard", "what does a vpn hide"]),
  entry("Packet decoder", "Paste a packet in hex and see every field", "read-own", ["packet decoder", "hex dump", "decode packet", "pcap", "wireshark", "tcpdump", "dissect packet", "hex to packet"]),
  entry("Packet sizes, MTU and MSS", "How much of a packet is left for data, with or without a tunnel", "fit", ["mtu", "mss", "mtu calculator", "packet size", "fragmentation", "overhead", "path mtu", "jumbo frames", "black hole"]),
  entry("TCP header", "Every field, bit by bit, with filters", "read-syn-tcp", ["tcp header", "tcp flags", "syn", "ack", "rst", "fin", "psh", "sequence number", "three way handshake"]),
  entry("IPv4 header", "Every field, bit by bit, with filters", "read-http-ip", ["ip header", "ipv4 header", "ttl", "fragment offset", "dont fragment", "header checksum", "dscp"]),
  entry("IPv6 header", "Every field, bit by bit, with filters", "read-ipv6-ipv6", ["ipv6 header", "hop limit", "flow label", "next header"]),
  entry("UDP header", "Eight bytes, field by field", "read-dns-udp", ["udp header", "udp"]),
  entry("Ethernet frame", "Hardware addresses, type and padding", "read-http-ethernet", ["ethernet frame", "ethernet header", "mac address", "ethertype", "frame"]),
  entry("VLAN tag", "Four bytes that keep networks apart on one cable", "read-vlan-vlan", ["vlan tag", "802.1q", "dot1q", "trunk"]),
  entry("ARP packet", "Who has this address?", "read-arp-arp", ["arp", "arp packet", "arp request", "arp spoofing"]),
  entry("ICMP and ping packet", "What a ping looks like on the wire", "read-ping-icmp", ["icmp", "icmp header", "ping packet", "echo request"]),
  entry("DNS packet", "A question for a name, and its answer", "read-dns-dns", ["dns packet", "dns header", "dns query", "dns response"]),
  entry("TLS Client Hello", "The first message of a secure connection, with the site's name in it", "read-hello-tls", ["client hello", "tls handshake", "sni", "server name indication", "ja3", "ja4"]),
  entry("WireGuard packet", "What a VPN looks like from outside", "read-vpn-wireguard", ["wireguard packet", "vpn packet"]),
  entry("VXLAN packet", "A whole frame inside UDP", "read-vxlan-vxlan", ["vxlan", "vni", "overlay network", "network virtualisation"])
];

let stale = false;
for (const [file, content] of [["packets/index.html", page], ["packets/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-packets.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`Packets: ${VIEWS.length} views, ${EXAMPLES.length} examples${CHECK ? ", up to date" : ""}`);
