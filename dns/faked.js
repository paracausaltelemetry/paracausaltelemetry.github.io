// DNS (/dns/): how an answer is faked, and what stops it. The way from the owner of a name to
// your screen is one line of places. A lie goes in at one of them, and everything after it is
// told the lie, until something on the way refuses it. No page in here, so tests/dns/run.mjs can
// check it.
import { check, newKey, pointer, same, sign } from "./wire.js?v=dn2";

export const LINE = [
  { id: "account", name: "The owner's account", what: "where the name was bought" },
  { id: "record", name: "The shop's records", what: "what its own server says" },
  { id: "road", name: "The way there", what: "how a resolver reaches that server" },
  { id: "memory", name: "The resolver", what: "asks, and remembers" },
  { id: "network", name: "Your network", what: "the router, and who else is on it" },
  { id: "computer", name: "Your computer", what: "its own settings" },
  { id: "browser", name: "Your browser", what: "opens the page" }
];
const AT = Object.fromEntries(LINE.map((one, k) => [one.id, k]));
export const LIES = [
  { id: "account", title: "Somebody signs in as the owner", who: "Everybody, everywhere", say: "They change where the whole name points, and every server passes it on in good faith. They can also get a real certificate, as that is given to whoever controls the name.", real: "Sea Turtle did this from 2017 to 2019, to about 40 organisations. It went after the companies that sell and run names, too." },
  { id: "record", title: "A forgotten name", who: "Everybody who uses that old name", say: "The shop gave up a service in the cloud, and left the name that pointed to it. Whoever takes that service next gets the shop's name with it, and can get a real certificate.", real: "In 2024 more than 8,000 names of well-known brands were found taken over like this, and sending spam that passed every check." },
  { id: "road", title: "The way there is taken over", who: "Everybody whose resolver asks along that way", say: "Another network says that the shop's server is on its side, and the internet believes it. Questions then go to a stranger's server, which answers what it likes.", real: "It happened to a part of Amazon's DNS in April 2018, for two hours, to steal from people with a cryptocurrency wallet." },
  { id: "memory", title: "A lie in the resolver's memory", who: "Everybody who uses that resolver", say: "The resolver takes the first answer that fits its question. If a stranger's fits, and gets there first, the resolver remembers it and gives it to everybody.", real: "It was easy until 2008, when Dan Kaminsky showed how easy. In July 2026 four well-known resolvers were mended, as signed answers could be used to plant a lie." },
  { id: "network", title: "An answer from nearer by", who: "Everybody on that network", say: "A question in the open can be answered by anybody it goes past. More often, somebody gets into the router and has it send everybody to their own resolver.", real: "APT28, a Russian military group, did this to small routers in 2025 and 2026 to get at email. More than 200 organisations were caught up in it." },
  { id: "computer", title: "A setting on your computer", who: "Only you", say: "A harmful program changes which resolver you use, or writes the answer into the hosts file. A program that may do that may also make your browser trust its certificates, so a warning is not certain.", real: "DNSChanger did this to about four million computers, up to 2011." }
];
export const LIE = Object.fromEntries(LIES.map((one) => [one.id, one]));
/** What each thing covers, and where the lie is noticed. */
export const GUARDS = [
  { id: "lock", name: "Lock the account", what: "a second step, and a lock on the name", from: "account", to: "account", at: "account", how: "A password is not enough to sign in, and nothing about the name can be changed until somebody is called." },
  { id: "tidy", name: "Take down old records", what: "before the service they point to", from: "record", to: "record", at: "record", how: "The name goes first and the service after it, so nobody can move in behind it." },
  { id: "signed", name: "Signed records", what: "called DNSSEC", from: "road", to: "memory", at: "memory", how: "The answer has no good signature, so the resolver throws it away. The shop has to sign, and the resolver has to check." },
  { id: "sealed", name: "Sealed questions", what: "over HTTPS or TLS", from: "network", to: "network", at: "network", how: "Your computer only takes an answer from the resolver it was told to use, and nobody on the way can open it." },
  { id: "padlock", name: "HTTPS", what: "the browser checks a certificate", from: "road", to: "network", at: "browser", how: "The lie gets as far as your browser, but the stranger has no certificate for this name. So it shows a warning, and stops." }
];
export const GUARD = Object.fromEntries(GUARDS.map((one) => [one.id, one]));
export const covers = (guard, lie) => AT[guard.from] <= AT[lie] && AT[lie] <= AT[guard.to];
/** Where the lie gets to: the places that were told it, and what stopped it, if anything did. */
export const play = (lie, on) => {
  const stop = GUARDS.filter((one) => on.has(one.id) && covers(one, lie)).sort((a, b) => AT[a.at] - AT[b.at])[0] ?? null, end = stop ? AT[stop.at] : LINE.length;
  return { stop, told: LINE.filter((_, k) => k >= AT[lie] && k < end).map((one) => one.id), works: !stop };
};
export const verdict = (lie, on) => {
  const { stop, told } = play(lie, on); if (!stop) return { title: "Your browser opens the wrong page", say: on.has("padlock") && ["account", "record"].includes(lie) ? "HTTPS says nothing, as the certificate is a real one." : on.has("signed") && ["account", "record"].includes(lie) ? "Signed records do not help, as this is what the owner's own server says." : null };
  return { title: stop.id === "padlock" ? "Your browser shows a warning" : told.length ? "The resolver throws it away" : "The lie does not get in", say: stop.how };
};

/* ---------- guessing (RFC 5452) ---------- */
export const NUMBERS = 65536, PORTS = 64000;
/** How long until there is an even chance that one false answer fits. A tenth of a second is how long the real one takes. */
export const evenChance = ({ ports, each = 7000, window = 0.1 }) => { const one = Math.min(1, each * window / (NUMBERS * ports)); return Math.log(0.5) / Math.log1p(-one) * window; };

/* ---------- a chain of signatures ---------- */
export const TAMPER = [
  ["nothing", "Nothing"], ["address", "The address"], ["resign", "And signs it with their own key"], ["key", "And gives that key out as the shop's"], ["pointer", "And has .example point to that key"]
];
const NOW = Date.UTC(2026, 11, 30) / 1000, DAY = 86400;
export const REAL = "203.0.113.80", FAKE = "198.51.100.66";
export const makeChain = async () => ({ root: await newKey(), example: await newKey(), shop: await newKey(), thief: await newKey() });
/** Builds the answers as a resolver would get them, then checks them as a resolver does. */
export const chain = async (keys, change) => {
  const level = TAMPER.findIndex(([id]) => id === change), theirs = keys.thief, set = (name, type, ttl, says, zone, tag) => ({ name, type, ttl, says, zone, tag, from: NOW - DAY, until: NOW + 13 * DAY });
  const toExample = await pointer("example", keys.example.open), toShop = await pointer("shop.example", (level >= 4 ? theirs : keys.shop).open), root = await pointer("", keys.root.open);
  const one = set("example", "DS", DAY, [toExample], "", root.tag), two = set("shop.example", "DS", 3600, [toShop], "example", toExample.tag), real = await pointer("shop.example", keys.shop.open), stolen = await pointer("shop.example", theirs.open);
  const good = set("www.shop.example", "A", 300, [REAL], "shop.example", real.tag), said = { ...good, says: [level >= 1 ? FAKE : REAL], tag: level >= 2 ? stolen.tag : real.tag };
  const signature = await sign(level >= 2 ? theirs.secret : keys.shop.secret, level >= 2 ? said : good), given = level >= 3 ? theirs.open : keys.shop.open, givenTag = level >= 3 ? stolen : real;
  // A resolver starts from the one key it was given with the program, and works its way down.
  const links = [
    { zone: "", key: root.tag, keyGood: true, says: `.example's key is ${toExample.tag}`, signGood: await check(keys.root.open, one, await sign(keys.root.secret, one)) },
    { zone: "example", key: toExample.tag, keyGood: same((await pointer("example", keys.example.open)).digest, toExample.digest), says: `shop.example's key is ${toShop.tag}`, signGood: await check(keys.example.open, two, await sign(keys.example.secret, two)) },
    { zone: "shop.example", key: givenTag.tag, keyGood: same(givenTag.digest, toShop.digest), says: `www is at ${said.says[0]}`, signGood: await check(given, said, signature) }
  ];
  return { links, good: links.every((link) => link.keyGood && link.signGood), address: said.says[0], tampered: level > 0, theirKey: stolen.tag, pointerFake: level >= 4, keyFake: level >= 3, sayFake: level >= 1 };
};
export const chainWords = (change) => ({
  nothing: ["Every signature is good", "Each one vouches for the key below it. The root's key comes with the resolver, so it needs nobody to vouch for it."],
  address: ["The signature does not fit", "It was made for the real address. Change one number, and it is good for nothing."],
  resign: ["The signature is not the shop's", "It was made with another key than the one that the shop gives out."],
  key: ["That is not the shop's key", ".example says which key is the shop's, and it is not this one."],
  pointer: ["Every signature is good, and it is a lie", "Only the owner's account can have .example point to another key. So signed records are worth as much as that account."]
}[change]);
