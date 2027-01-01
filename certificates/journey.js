// Certificates (/certificates/): how a site gets a certificate, step by step, with the
// real thing at each one: the keys, the request, the draft and the certificate. No page
// and no network, so the tests share it.
import { letters } from "./der.js?v=ct11";
import { SITE, newKey, random, request, sha256 } from "./make.js?v=ct11";
import { LIMITS, colons, day, limitOn, open } from "./read.js?v=ct11";

export const PARTIES = { visitor: "Visitor", owner: "Web site", dns: "Its DNS", ca: "The CA", logs: "Public logs" };
const url64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// The fingerprint of an account's key, which goes after the token (RFC 7638).
export const thumbprint = async (key) => { const { crv, kty, x, y } = await crypto.subtle.exportKey("jwk", key.open); return url64(await sha256(letters(JSON.stringify({ crv, kty, x, y })))); };

export const journey = async (world) => {
  const { certs, keys } = world; const site = open(certs.site), token = url64(random(32)), account = await newKey(), print = await thumbprint(account); const asked = await request([SITE, "example.com"], keys.site); const path = `http://${SITE}/.well-known/acme-challenge/${token}`; const cut = (text, n = 44) => (text.length > n ? `${text.slice(0, n)}…` : text);
  const now = limitOn(world.now), next = LIMITS.filter(([start]) => new Date(start) > world.now);
  const step = (from, to, short, title, words, shows = [], read = null) => ({ from, to, short, title, words, shows, read });
  return [
    step("owner", "owner", "Make two keys", "The web site makes two keys", "They belong together. The private one stays on this server and is never sent to anybody, not even the CA. The public one is for everyone.", [["Public key", cut(colons(site.key.raw)), false, keys.site.print], ["Private key", "Stays here", true]]),
    step("owner", "ca", "May I have one?", "It asks for a certificate", "A small program on the server does this. Nobody has to fill in a form.", [["Names", `${SITE}, example.com`]]),
    step("ca", "owner", "Put this up", "The CA sets a test", "It cannot see who is asking. So it makes up something that nobody could guess, and asks to find it on that very web site.", [["Put this up", cut(token)]]),
    step("owner", "owner", "Put it up", "The web site puts the answer up", "It goes at an address that only somebody in charge of the site could fill. Another way is to put it in the site's DNS, which also works for a name with a star.", [["At", cut(path, 62)], ["It says", cut(`${token}.${print}`, 62)]]),
    step("ca", "owner", "Is it there?", "The CA looks, from all over the world", "It asks from at least five other places as well, far apart, and nearly all of them must see the same thing. Somebody who has hijacked the way to the site from one place cannot fool the rest.", [["Places", "At least 5 more, 500 km apart or further"]]),
    step("ca", "dns", "May I?", "It checks that it is allowed to", "The owner can say in DNS which CAs may give out certificates for the name. Every CA has to look first, and stop if it is not on the list. No list means that anyone may.", [["CAA record", 'example.com. CAA 0 issue "ca.example.net"']]),
    step("owner", "ca", "Names, public key", "The web site sends its public key", "This is the request, or CSR. It holds the names and the public key, and is signed with the private key, which shows that whoever asks really has it.", [["Signed with", "Its own private key", true, keys.site.print], ["Size", `${asked.length} bytes`]], { label: "Read the request", bytes: asked }),
    step("ca", "logs", "A draft", "The CA tells the public logs", "It sends a draft first. Each log answers with a signed promise to publish it, and the promises go into the certificate. So nobody can get one for your name in secret: watch the logs, and you will know.", [["Promises", "2, from two logs"]], { label: "Read the draft", bytes: certs.draft }),
    step("ca", "ca", "Sign it", "The CA signs it", "Its key is kept in a sealed device that signs things and never gives the key away. This is the key in the middle: the root's is kept offline, and only signs the ones in the middle.", [["Signed with", site.seal.name, true, keys.middle.print], ["Signature", cut(colons(site.signature))]]),
    step("ca", "owner", "The certificate", "The certificate arrives", "The web site sends it to every visitor from now on, together with the CA's own one from the middle. None of it is secret.", [["Good until", day(site.to)], ["Serial number", cut(site.serial, 34)]], { label: "Read the certificate", bytes: certs.site }),
    step("owner", "visitor", "The certificate", "Visitors can check it", "They have never met this web site. But they do have the root, and it leads here one signature at a time.", [["Sent", "Its certificate, and the one in the middle"], ["Not sent", "The root: they have it already", true]]),
    step("owner", "ca", "Again, please", "And again, before it runs out", `Good practice is to do it with a third of the time left. No public CA may give out one that lasts longer than ${now} days${next.length ? `, and that falls to ${next.map(([start, most]) => `${most} on ${day(new Date(start))}`).join(", then ")}` : ""}, so it has to run by itself.`, [["Longest allowed now", `${now} days`]])
  ];
};
