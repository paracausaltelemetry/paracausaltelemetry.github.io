// Bitboard's figure: the routes that hold an address, what a cut anywhere in it would do, and how
// to cut a network up. There is no page and no network here, so the builder, the page and the
// tests share it. The sums underneath are in model.js.
import { Misread, cardIn, cidr, commas, cover, equalParts, fitTeams, kindOf, maskOf, network, pieces, readAddress, write, write4, writeLong6 } from "./model.js?v=bb18";

export const LIMIT = { 4: 24, 6: 48 }; // the longest prefix that most networks pass on
const no = (words) => { throw new Misread(words); };
const bitsOf = (version) => (version === 6 ? 128 : 32);

// One file for each first number: the networks, then every route as the distance from the last
// one with its length, and the place of its network in the list.
export function unpackRoutes(bytes, first) {
  let at = 0;
  const next = () => { let value = 0, by = 1, byte; do { byte = bytes[at++]; value += (byte & 127) * by; by *= 128; } while (byte > 127); return value; };
  const owners = Array.from({ length: next() }, next), routes = [];
  let block = first * 65536;
  while (at < bytes.length) { const head = next(); block += Math.floor(head / 32); routes.push({ start: block * 256, length: head % 32, owner: owners[next()] }); }
  return routes;
}
export const holding = (routes, value) => { const address = Number(value); return routes.filter(({ start, length }) => address >= start && address < start + 2 ** (32 - length)).sort((a, b) => a.length - b.length); };

/* ---------- what was typed ---------- */
// One address, with a size or a mask. Two addresses to compare, with a space or a comma. A range,
// with "to" or a dash. Or a network to cut up: "into 4", "into /25, /26, /26" or "for 50, 20, 10".
const isMask = (text) => { try { return readAddress(`0.0.0.0/${text}`).prefix > 0; } catch { return false; } };
const MANY = 32; // teams
function cutUp(whole, how, rest) {
  const list = rest.split(/[\s,;+]+/).filter(Boolean);
  if (!list.length || list.some((one) => !/^\/?\d+$/.test(one))) no(how === "for" ? "Say how many machines each team has, such as for 50, 20, 10." : "Say how many pieces, such as into 4, or their sizes, such as into /25, /26, /26.");
  const sizes = list.map((one) => Number(one.replace("/", "")));
  if (how === "for") {
    if (list.length > MANY) no(`That is more teams than fit in the drawing. Try ${MANY} or fewer.`);
    if (sizes.some((one) => one < 1 || one > 1e9)) no("Say how many machines each team has, such as for 50, 20, 10.");
    return fitTeams(whole, sizes);
  }
  if (list.length === 1 && !list[0].startsWith("/")) return [2, 4, 8, 16, 32, 64].includes(sizes[0]) ? equalParts(whole, sizes[0]) : no("Equal pieces come in twos, fours, eights and so on, up to 64, because each cut halves what it cuts.");
  return pieces(whole, sizes);
}
export function readTyped(text) {
  const plan = /^(.*?\S)\s+(into|for)\b\s*(.*)$/i.exec(text.trim());
  if (plan) { const whole = readAddress(plan[1]); return { ...whole, how: plan[2].toLowerCase(), parts: cutUp(whole, plan[2].toLowerCase(), plan[3]) }; }
  const two = text.trim().split(/\s*(?:,|\bto\b|-)\s*|\s+/i).filter(Boolean);
  if (two.length === 2 && /[.:]/.test(two[1]) && !isMask(two[1])) {
    const [a, b] = two.map(readAddress), bits = bitsOf(a.version);
    if (a.version !== b.version) no("One is IPv4 and the other is IPv6, so they can never share a network.");
    let same = 0; while (same < bits && (a.value ^ b.value) >> BigInt(bits - 1 - same) === 0n) same++;
    return { ...a, other: b.value, same, prefix: !a.guessed ? a.prefix : !b.guessed ? b.prefix : Math.min(a.prefix, same), ...(/\bto\b|-/i.test(text) ? { how: "range", parts: cover(...(a.value <= b.value ? [a, b] : [b, a])) } : { how: "pair" }) };
  }
  return readAddress(text);
}

/* ---------- the answers ---------- */
export const setAside = (value, version = 4) => { const kind = kindOf(value, version); return kind.words === "Public" ? null : kind; };
export const naming = (names) => (owner) => { const name = names[owner]; return !name ? `network AS${owner}` : /^(BBC|US |United|University|National)/.test(name) ? `the ${name}` : name; };
export const many = (length, version = 4) => 2n ** BigInt(bitsOf(version) - length);
export const howMany = (size) => (size > 10n ** 12n && size.toString(2).lastIndexOf("1") === 0 ? `2 to the power ${size.toString(2).length - 1}` : commas(size));
export const block = (value, prefix, version = 4) => cidr({ version, value, prefix });

// Name, then value, for the figures under the drawing.
export function sums({ version = 4, value, prefix }) {
  const net = network({ version, value, prefix }), w = (one) => write(one, version), card = version === 6 && cardIn(value);
  const ends = [["First", w(net.first)], ["Last", w(net.last)]];
  if (version === 4) return [["Network", cidr(net)], ["Mask", write4(net.mask)], ["Wildcard mask", write4(net.mask ^ maskOf(32))], ["Addresses", commas(net.size)], ...ends, [net.from === net.to ? "For a machine" : "For machines", net.from === net.to ? w(net.from) : `${w(net.from)} to ${w(net.to)}`], ["As one number", String(value)]];
  return [["Network", cidr(net)], ...ends, ["Addresses", howMany(net.size)], ...(prefix <= 64 ? [["Networks of /64", howMany(2n ** BigInt(64 - prefix))]] : []), ["Written in full", writeLong6(value)], ["Written short", w(value)], ...(card ? [["Network card inside it", card]] : [])];
}

const lower = (words) => `${words[0].toLowerCase()}${words.slice(1)}`;
// The sentence beside the address. calm means that nobody could be more exact.
export function told(typed, routes, nameOf) {
  const { version = 4, value, prefix, other, same, how, parts } = typed, kind = setAside(value, version), best = routes.at(-1), whole = same === bitsOf(version);
  if (how === "range") { const size = (other > value ? other - value : value - other) + 1n; return { said: `is ${commas(size)} ${size === 1n ? "address" : "addresses"}.`, crux: parts.length === 1 ? "One block holds exactly those." : `It takes ${parts.length} blocks to hold exactly those.`, calm: true }; }
  if (how === "pair") return { said: whole ? "are the same address." : same ? `have the same first ${same === 1 ? "bit" : `${same} bits`}.` : "differ at the first bit.", crux: whole ? "" : `A cut at /${same} or before puts them in one network.`, calm: true };
  if (parts) {
    const spare = parts.filter((one) => one.spare).reduce((sum, one) => sum + many(one.prefix, version), 0n);
    return { said: how === "for" ? "fits." : `makes ${parts.length} networks.`, crux: how !== "for" || version === 6 ? "" : spare ? `${commas(spare)} of its ${commas(many(prefix))} addresses are left over.` : "Nothing is left over.", calm: true };
  }
  if (kind) return { said: `is in a block that was set aside: ${lower(kind.words.replace(/^Set aside /, ""))}.`, crux: version === 4 ? "No route on the internet leads there, but the same rule settles things inside your own network." : "The same rule settles things there.", calm: true };
  if (version === 6) return { said: "is an IPv6 address. The routes drawn here are for IPv4.", crux: `The rule is the same, and the custom is to stop at /${LIMIT[6]}.`, calm: true };
  if (!best) return { said: "had no route to it on 1 January 2027.", crux: "Any route at all would be the longest.", calm: false };
  const said = `is in a block of ${commas(many(best.length))} that ${nameOf(best.owner)} announces.`;
  return best.length >= LIMIT[4] ? { said, crux: "Nobody can be more exact than that.", calm: true } : { said, crux: "A route for fewer of them would win.", calm: false };
}

// What a route as long as the cut would do to the one address, or what the cut does to two.
export function judge(typed, routes, nameOf) {
  const { version = 4, value, prefix, other, same } = typed, best = routes.at(-1), name = block(value, prefix, version), size = commas(many(prefix, version)), most = LIMIT[version];
  if (other !== undefined) return prefix <= same ? { state: "inside", words: `Cut at /${prefix}, they are in the same network, and talk to each other directly.` } : { state: "inside", words: `Cut at /${prefix}, they are in two networks, and need a router between them.` };
  if (setAside(value, version)) return { state: "inside", words: `Inside one network, a route for ${name} beats any shorter one and loses to any longer one.` };
  if (prefix > most) return { state: "long", words: `A route for ${name} would be longer than /${most}. Most networks refuse those, so hardly anybody would hear it.` };
  if (version === 6) return { state: "inside", words: prefix === most ? `A route for ${name} is as exact as most networks accept.` : `A route for ${name} would lose to any longer one, as far as /${most}.` };
  if (!best) return { state: "wins", words: `If somebody announced ${name}, there would be nothing longer to beat it.` };
  const now = `${nameOf(best.owner)}'s /${best.length}`;
  if (prefix > best.length) return { state: "wins", words: `If somebody else announced ${name}, every router that accepted it would send them the traffic for all ${size} addresses, because ${prefix} bits beat the ${best.length} of ${now}.` };
  if (prefix === best.length) return { state: "ties", words: `${name} is the route that is followed now. If a second network announced it too, that would be a tie, and each router would choose for itself.` };
  return { state: "loses", words: `A route for ${name} would change nothing here, because ${now} is longer.` };
}

// Each piece of a network that has been cut up, or of a range, with what to say about it. A piece
// of a network has machines in it, so its ends leave out the two addresses that they cannot have.
export const described = ({ version = 4, how, parts }) => parts.map((one) => {
  const net = network({ version, ...one }), [from, to] = how === "range" ? [net.first, net.last] : [net.from, net.to], ends = from === to ? write(from, version) : `${write(from, version)} to ${write(to, version)}`;
  return { name: cidr(net), size: net.size, spare: Boolean(one.spare), ends, room: howMany(net.hosts), many: howMany(net.size), need: one.need ? commas(one.need) : "" };
});

// Where a /16 goes on a map 256 wide, so that every block is a square or two (Hilbert, 1891).
export function spot(index, side = 256) {
  let x = 0, y = 0, rest = index;
  for (let s = 1; s < side; s *= 2) {
    const rx = 1 & (rest >> 1), ry = 1 & (rest ^ rx);
    if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; }
    x += s * rx; y += s * ry; rest >>= 2;
  }
  return [x, y];
}
