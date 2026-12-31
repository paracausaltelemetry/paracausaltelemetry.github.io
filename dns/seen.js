// DNS (/dns/): who can tell that you looked for a name. Every message goes past a row of places.
// What each place learns is worked out from what is sealed, up to where, and whose address is on
// the outside. No page in here, so tests/dns/run.mjs can check it.
import { ZONE } from "./lookup.js?v=dn1";

export const SITE = "www.shop.example", ADDRESS = ZONE.shop.records[0].said;
export const PLACE = {
  you: { name: "You", what: "your browser" },
  network: { name: "Your network", what: "a home, an office or a café" },
  provider: { name: "Your provider", what: "who sells you the line" },
  relay: { name: "The relay", what: "passes it on, sealed" },
  vpn: { name: "The VPN company", what: "looks it up as well" },
  resolver: { name: "The resolver", what: "looks it up for you" },
  servers: { name: "The servers it asks", what: "the root, .example, the shop" },
  site: { name: "The website", what: SITE }
};
export const WAYS = [
  { id: "open", name: "In the open", what: "how it began, on port 53", places: ["you", "network", "provider", "resolver", "servers", "site"] },
  { id: "sealed", name: "Sealed", what: "over HTTPS or TLS", places: ["you", "network", "provider", "resolver", "servers", "site"] },
  { id: "relay", name: "Sealed, through a relay", what: "called Oblivious", places: ["you", "network", "provider", "relay", "resolver", "servers", "site"] },
  { id: "vpn", name: "Through a VPN", what: "everything goes that way", places: ["you", "network", "provider", "vpn", "servers", "site"] }
];
export const WAY = Object.fromEntries(WAYS.map((one) => [one.id, one]));

/**
 * The three messages. `stops` are the places it goes past, in order. A seal hides what is inside
 * until the place that opens it. Past a swap, somebody else's address is on the outside.
 */
export const messages = (id, { hello = false } = {}) => {
  const looks = id === "vpn" ? "vpn" : "resolver", middle = id === "relay" || id === "vpn" ? [id] : [];
  return [
    { id: "ask", name: "The question", from: "you", stops: ["network", "provider", ...middle, ...(id === "vpn" ? [] : ["resolver"])], seals: id === "open" ? [] : [looks], swaps: id === "relay" ? ["relay"] : [], text: SITE },
    { id: "round", name: "The resolver asks round", from: looks, stops: ["servers"], seals: [], swaps: [looks], text: SITE },
    { id: "visit", name: "The visit", from: "you", stops: ["network", "provider", ...(id === "vpn" ? ["vpn"] : []), "site"], seals: id === "vpn" ? ["vpn"] : [], hello: hello ? "site" : null, swaps: id === "vpn" ? ["vpn"] : [], text: SITE }
  ];
};
/** What one place can read of one message, or null when it does not go past there. */
export const glimpse = (message, place, { shared = false } = {}) => {
  const at = message.stops.indexOf(place); if (at < 0) return null; const upTo = (one) => message.stops.indexOf(one);
  const open = message.seals.every((one) => upTo(one) <= at), who = message.swaps.every((one) => upTo(one) >= at && upTo(one) >= 0), hello = message.hello && upTo(message.hello) > at;
  const reads = open && !hello, address = open && message.id === "visit" && place !== "site"; return { who, reads, address: address ? ADDRESS : null, name: reads || (address && !shared) };
};
/** Everything a place can put together. */
export const learns = (id, options = {}) => Object.fromEntries(WAY[id].places.map((place) => {
  if (place === "you") return [place, { who: true, name: true, by: "you" }];
  const seen = messages(id, options).map((one) => ({ id: one.id, ...glimpse(one, place, options) })).filter((one) => one.who !== undefined), read = seen.find((one) => one.reads), guess = seen.find((one) => one.name);
  return [place, { who: seen.some((one) => one.who), name: Boolean(guess), by: read ? read.id : guess ? "address" : null }];
}));
/** Who can tell that it was you, and that it was this name, apart from the two ends. */
export const know = (id, options) => Object.entries(learns(id, options)).filter(([place, one]) => place !== "you" && place !== "site" && one.who && one.name).map(([place]) => place);

const COUNT = ["Nobody else knows", "One other knows", "Two others know", "Three others know"];
export const told = (id, options = {}) => {
  const many = know(id, options), { hello, shared } = options, title = `${many.length === 1 ? `Only ${PLACE[many[0]].name[0].toLowerCase()}${PLACE[many[0]].name.slice(1)} knows` : COUNT[many.length]} where you went`;
  const hint = { open: `The question goes in the open. Everybody it goes past can read it, and could change the answer too.${hello ? " Sealing the browser's first message does not help while the question can be read." : ""}` }[id];
  if (hint) return { title, say: hint };
  if (id === "vpn") return { title, say: "All of it is sealed as far as the VPN company. That company now sees what your provider used to see, so you have moved the trust and not removed it. The website sees the VPN's address and not yours." };
  if (!hello) return { title, say: `The question is sealed. But when the browser then calls the website, its first message still says ${SITE}, so your network and your provider read it there.` };
  if (!shared) return { title, say: `The question and the browser's first message are sealed. But only the shop lives at ${ADDRESS}, so whoever sees you go there knows the name as well.` };
  return { title, say: id === "relay" ? "The relay knows you, and not the name. The resolver knows the name, and not you. That holds as long as two companies run them, and do not compare." : "The resolver has to read the question to answer it. So this comes down to which resolver you trust, and what it keeps." };
};
/** Why one place knows what it knows, in a few words. */
export const because = (id, place, options = {}) => {
  const one = learns(id, options)[place]; if (place === "you") return "It is your question"; if (place === "site") return one.who ? "You are its visitor" : "It sees the VPN's address"; if (place === "servers") return "It sees the resolver, and not you".replace("the resolver", id === "vpn" ? "the VPN company" : "the resolver");
  if (!one.name) return "It sees you, and something sealed"; if (one.by === "ask") return one.who ? "It reads the question" : "It sees the relay, and not you"; return one.by === "visit" ? "It reads the browser's first message" : "The address gives it away";
};
