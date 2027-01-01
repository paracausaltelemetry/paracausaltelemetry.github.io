// Who runs a name server, told from the ending of its name. Checked against the owner of each
// server's network on 1 January 2027. Anything not listed goes by its own domain.
const RUNS = {
  Verisign: "gtld-servers.net edu-servers.net",
  "Public Interest Registry": "pir-ns.org",
  "Identity Digital": "afilias-nst.info afilias-nst.org",
  Nominet: "nic.uk",
  "The .gov registry": "ns.gov",
  EURid: "dns.eu",
  Switch: "nic.ch switch.ch",
  DENIC: "nic.de de.net",
  SIDN: "dns.nl",
  Verizon: "uu.net verizonbusiness.com vzbi.com wcom.com",
  Vodafone: "cw.net",
  Jisc: "ja.net",
  DFN: "dfn.de",
  SURF: "surf.net surfnet.nl",
  ICANN: "icann.org icann-servers.net iana-servers.net",
  "RIPE NCC": "ripe.net",
  CERN: "cern.ch",
  "World Health Organization": "who.int",
  "United Nations": "un.org",
  "European Commission": "europa.eu",
  "NHS England": "nhs.uk",
  BBC: "bbc.co.uk bbc.com",
  "University of Cambridge": "cam.ac.uk",
  "Imperial College London": "ic.ac.uk",
  "Mythic Beasts": "mythic-beasts.com",
  "Cornell University": "cornell.edu",
  Wikimedia: "wikimedia.org",
  "Electronic Frontier Foundation": "eff.org",
  Cloudflare: "cloudflare.com cloudflare.net",
  Akamai: "akam.net akamaiedge.net akadns.net akagtm.org",
  Microsoft: "azure-dns.com azure-dns.net azure-dns.org azure-dns.info dns-tm.com edgedns-tm.info",
  Google: "google.com googledomains.com",
  Apple: "apple.com aaplimg.com",
  Fastly: "fastly.net",
  NS1: "nsone.net",
  "WordPress VIP": "go-vip.net"
};
const BY_END = new Map(Object.entries(RUNS).flatMap(([who, ends]) => ends.split(" ").map((end) => [end, who])));
const SECOND = new Set("ac co com edu gob gov go ltd me mil ne net nhs or org plc sch".split(" "));

/** The part of a name that somebody registered: the last two labels, or three under an ending such as .co.uk. */
export function registered(host) {
  const parts = host.split(".");
  const deep = parts.length > 2 && parts.at(-1).length === 2 && SECOND.has(parts.at(-2));
  return parts.slice(deep ? -3 : -2).join(".");
}
export function runs(host) {
  const end = registered(host);
  if (/^awsdns-\d+\./.test(end)) return "Amazon";
  if (/^ultradns\./.test(end)) return "UltraDNS";
  return BY_END.get(host.split(".").slice(-2).join(".")) ?? BY_END.get(end) ?? end;
}
