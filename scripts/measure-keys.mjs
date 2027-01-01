// Quantum (/quantum/): how well-known sites agree a key, and what kind of key they prove themselves with.
// One connection to each with Node.js and one with the openssl program, each with its own settings, and
// nothing is asked of the site beyond the greeting. The two have to agree, or this says where they do
// not. Takes about half a minute, and writes quantum/measured.json. Run it by hand:
//   node scripts/measure-keys.mjs
// Then run build-quantum.mjs. If a count has changed it stops, and the text has to be read through.
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import tls from "node:tls";

// The same sites as scripts/measure-revoked.py, for the same reason: names that most people will know.
const SITES = `google.com youtube.com facebook.com instagram.com whatsapp.com wikipedia.org reddit.com x.com linkedin.com tiktok.com
pinterest.com discord.com twitch.tv telegram.org signal.org microsoft.com apple.com amazon.com amazon.co.uk netflix.com spotify.com
adobe.com github.com gitlab.com cloudflare.com openai.com claude.ai dropbox.com zoom.us slack.com bbc.co.uk theguardian.com ft.com
nytimes.com reuters.com aljazeera.com lemonde.fr spiegel.de elpais.com cnn.com economist.com thetimes.com www.gov.uk www.nhs.uk
www.parliament.uk www.police.uk www.ncsc.gov.uk www.metoffice.gov.uk www.gov.scot www.gov.wales www.europa.eu www.un.org www.who.int
www.nato.int www.cern.ch www.nasa.gov www.whitehouse.gov www.cisa.gov www.irs.gov www.bund.de www.gouv.fr www.canada.ca
www.australia.gov.au www.govt.nz www.india.gov.in www.barclays.co.uk www.hsbc.co.uk www.lloydsbank.com www.natwest.com
www.santander.co.uk www.nationwide.co.uk monzo.com www.starlingbank.com www.revolut.com www.paypal.com www.visa.com
www.mastercard.com www.bankofengland.co.uk www.federalreserve.gov www.ecb.europa.eu www.jpmorganchase.com www.stripe.com
www.swift.com www.tesco.com www.sainsburys.co.uk www.johnlewis.com www.argos.co.uk www.marksandspencer.com www.ikea.com
www.ebay.co.uk www.booking.com www.airbnb.co.uk www.britishairways.com www.easyjet.com www.ryanair.com www.nationalrail.co.uk
www.tfl.gov.uk www.royalmail.com www.dhl.com www.ox.ac.uk www.cam.ac.uk www.mit.edu www.stanford.edu www.ethz.ch www.bl.uk
www.nature.com www.redcross.org www.amnesty.org www.icrc.org www.bt.com www.vodafone.co.uk www.ee.co.uk www.o2.co.uk www.sky.com`.split(/\s+/);
const WAIT = 15000;
const withNode = (host) => new Promise((done) => {
  const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: WAIT }, () => {
    const key = socket.getPeerX509Certificate().publicKey, { modulusLength, namedCurve } = key.asymmetricKeyDetails;
    done({ group: socket.getEphemeralKeyInfo().name, proof: key.asymmetricKeyType === "rsa" ? `RSA-${modulusLength}` : { prime256v1: "P-256", secp384r1: "P-384" }[namedCurve] ?? namedCurve ?? key.asymmetricKeyType }); socket.destroy();
  });
  socket.on("error", (error) => done({ error: error.code ?? error.message })); socket.on("timeout", () => { socket.destroy(); done({ error: "no answer" }); });
});
const openssl = (args) => new Promise((done) => { const child = execFile("openssl", args, { timeout: WAIT }, (error, out) => done(out || "")); child.stdin.end(); });
const withOpenssl = async (host) => { const said = await openssl(["s_client", "-connect", `${host}:443`, "-servername", host]), group = /Negotiated TLS1\.3 group: (\w+)/.exec(said) ?? /Peer Temp Key: (?:ECDH, )?(\w+)/.exec(said), bits = /public key is (\d+) bit/.exec(said), kind = /Peer signature type: (\w+)/.exec(said); return group && bits && kind ? { group: group[1], proof: `${kind[1].startsWith("rsa") ? "RSA" : kind[1].startsWith("ecdsa") ? "P" : kind[1]}-${bits[1]}` } : { error: "no answer" }; };

const found = new Map(); let next = 0;
await Promise.all(Array.from({ length: 10 }, async () => { while (next < SITES.length) { const host = SITES[next++]; found.set(host, [await withNode(host), await withOpenssl(host)]); } }));
const sites = [], differ = [], silent = [];
for (const host of SITES) { const [a, b] = found.get(host); if (a.error || b.error) silent.push(`${host} (${a.error ?? b.error})`); else if (a.group !== b.group || a.proof !== b.proof) differ.push(`${host}: ${a.group} ${a.proof}, ${b.group} ${b.proof}`); else sites.push([host.replace(/^www\./, ""), a.group, a.proof]); }
const count = (at) => Object.entries(sites.reduce((sum, one) => ({ ...sum, [one[at]]: (sum[one[at]] ?? 0) + 1 }), {})).map(([name, many]) => `${many} ${name}`).join(", ");
console.log(`${sites.length} sites. Agreed by ${count(1)}. Proved with ${count(2)}.`);
console.log(`The old way: ${sites.filter(([, group]) => !group.includes("MLKEM")).map(([name]) => name).join(", ")}.`);
if (silent.length) console.log(`No answer: ${silent.join(", ")}.`);
if (differ.length) { console.error(`The two do not agree, so nothing was written. Run it again.\n${differ.join("\n")}`); process.exit(1); }
const version = /OpenSSL ([\d.]+)/.exec(await openssl(["version"]))?.[1];
const file = { measured: `${new Date().toISOString().slice(0, 16)}Z`, with: [`Node.js ${process.versions.node} with OpenSSL ${process.versions.openssl}`, `the openssl program, version ${version}`], sites };
writeFileSync(new URL("../quantum/measured.json", import.meta.url), `${JSON.stringify(file).replaceAll("],[", "],\n[").replace('"sites":[', '"sites":[\n').replace(/\]\]\}$/, "]\n]}")}\n`);
