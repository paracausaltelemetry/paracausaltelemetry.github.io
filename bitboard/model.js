// Bitboard (/bitboard/): the sums. Addresses, numbers, text, sizes, moments and
// file permissions, with no page and no network, so the page, the builder and
// the tests share it. Anything that cannot be read throws a Misread, whose
// message says what is wrong in words the page can show.
export class Misread extends Error {}
const no = (message) => { throw new Misread(message); };
const plural = (n, one, many = `${one}s`) => `${commas(n)} ${String(n) === "1" ? one : many}`;
export const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/* ---------- addresses ---------- */
const ones = (count) => (1n << BigInt(count)) - 1n;
export const maskOf = (prefix, bits = 32) => ones(bits) ^ ones(bits - prefix);
const bitsOf = (version) => (version === 4 ? 32 : 128);

const read4 = (text) => {
  const parts = text.split(".");
  if (parts.length !== 4) no(`An IPv4 address has four numbers. This has ${parts.length}.`);
  return parts.reduce((sum, part) => {
    if (!/^\d+$/.test(part)) no(part ? `"${part}" is not a number.` : "One of the four numbers is missing.");
    if (part.length > 1 && part[0] === "0") no(`Some programs read "${part}" as octal, so leave out the 0 at the front.`);
    if (Number(part) > 255) no(`${part} is too big. Each number has eight bits, so it stops at 255.`);
    return (sum << 8n) | BigInt(part);
  }, 0n);
};
const read6 = (text) => {
  let body = text.replace(/%.*$/, ""); // a zone, such as %eth0, only means something on one machine
  const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(body);
  if (tail) { const low = read4(tail[2]); body = `${tail[1]}${(low >> 16n).toString(16)}:${(low & 0xffffn).toString(16)}`; }
  const halves = body.split("::");
  if (halves.length > 2) no('"::" can stand for only one run of zeros.');
  const [front, back] = halves.map((half) => (half ? half.split(":") : []));
  const missing = 8 - front.length - (back?.length ?? 0);
  if (back ? missing < 1 : missing) no(`An IPv6 address has eight groups${back ? "" : ', or "::" in place of some zeros'}.`);
  return [...front, ...Array(back ? missing : 0).fill("0"), ...(back ?? [])].reduce((sum, group) => {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) no(group ? `"${group}" is not a group of up to four hex digits.` : "One of the groups is missing.");
    return (sum << 16n) | BigInt(`0x${group}`);
  }, 0n);
};

export const write4 = (value) => [24n, 16n, 8n, 0n].map((by) => (value >> by) & 255n).join(".");
const groupsOf = (value) => Array.from({ length: 8 }, (_, i) => (value >> BigInt(112 - i * 16)) & 0xffffn);
export const writeLong6 = (value) => groupsOf(value).map((g) => g.toString(16).padStart(4, "0")).join(":");
// The short form set out in RFC 5952: the longest run of zeros becomes "::".
export const write6 = (value) => {
  if (value >> 32n === 0xffffn) return `::ffff:${write4(value & ones(32))}`;
  const groups = groupsOf(value).map((g) => g.toString(16));
  let best = [0, 0];
  for (let from = 0; from < 8; from++) { let to = from; while (to < 8 && groups[to] === "0") to++; if (to - from > best[1]) best = [from, to - from]; }
  if (best[1] < 2) return groups.join(":");
  return `${groups.slice(0, best[0]).join(":")}::${groups.slice(best[0] + best[1]).join(":")}`;
};
export const write = (value, version = 4) => (version === 4 ? write4(value) : write6(value));

const readMask = (text) => {
  const value = read4(text);
  const flipped = value ^ ones(32);
  for (const [mask, start] of [[value, true], [flipped, false]]) for (let p = 0; p <= 32; p++) if (mask === maskOf(p) && (start || value !== 0n)) return p;
  return no(`${text} is not a mask. A mask is a run of 1s followed by a run of 0s.`);
};

// "192.168.10.77/26", with a mask in place of the /26, or with neither.
export const readAddress = (text) => {
  const clean = text.trim().replace(/^\[|\]$/g, "");
  if (!clean) no("Type an address, such as 192.168.10.77/26.");
  const [address, size, more] = clean.split(/\s*\/\s*|\s+/);
  if (more !== undefined) no("Type one address, then its size.");
  const version = address.includes(":") ? 6 : 4;
  const whole = /^(0x[0-9a-f]{1,8}|\d{5,10})$/i.test(address) && BigInt(address) <= ones(32);
  const value = version === 6 ? read6(address) : whole ? BigInt(address) : read4(address);
  const most = bitsOf(version);
  if (size === undefined) return { version, value, prefix: version === 4 ? 24 : 64, guessed: true };
  if (size === "") no("Add the size after the /, such as /26.");
  if (version === 4 && size.includes(".")) return { version, value, prefix: readMask(size) };
  if (!/^\d+$/.test(size)) no(`"/${size}" is not a size. It is a number from 0 to ${most}.`);
  if (Number(size) > most) no(`/${size} is too long. An IPv${version} address has ${most} bits.`);
  return { version, value, prefix: Number(size) };
};

// The blocks IANA has set aside, most exact first, in the words people use.
const KINDS = [
  ["255.255.255.255/32", "Everyone on this network", "RFC 919"], ["0.0.0.0/32", "No address yet", "RFC 1122"],
  ["10.0.0.0/8", "Private", "RFC 1918"], ["172.16.0.0/12", "Private", "RFC 1918"], ["192.168.0.0/16", "Private", "RFC 1918"],
  ["127.0.0.0/8", "This machine (loopback)", "RFC 1122"], ["169.254.0.0/16", "Link-local, picked when nothing handed one out", "RFC 3927"],
  ["100.64.0.0/10", "Shared inside internet providers (CGNAT)", "RFC 6598"],
  ["192.0.2.0/24", "Set aside for examples", "RFC 5737"], ["198.51.100.0/24", "Set aside for examples", "RFC 5737"], ["203.0.113.0/24", "Set aside for examples", "RFC 5737"],
  ["198.18.0.0/15", "Set aside for speed tests", "RFC 2544"], ["192.0.0.0/24", "Set aside for protocols", "RFC 6890"], ["0.0.0.0/8", "This network", "RFC 791"],
  ["224.0.0.0/4", "Multicast, one sender to many", "RFC 5771"], ["240.0.0.0/4", "Reserved, never given out", "RFC 1112"], ["0.0.0.0/0", "Public", ""],
  ["::1/128", "This machine (loopback)", "RFC 4291"], ["::/128", "No address yet", "RFC 4291"], ["::ffff:0:0/96", "An IPv4 address written as IPv6", "RFC 4291"],
  ["64:ff9b::/96", "An IPv4 address behind a translator (NAT64)", "RFC 6052"], ["fe80::/10", "Link-local, never leaves this link", "RFC 4291"], ["fc00::/7", "Private (unique local)", "RFC 4193"],
  ["ff00::/8", "Multicast, one sender to many", "RFC 4291"], ["2001:db8::/32", "Set aside for examples", "RFC 3849"], ["3fff::/20", "Set aside for examples", "RFC 9637"],
  ["5f00::/16", "Segment routing labels", "RFC 9602"], ["2002::/16", "An old tunnel over IPv4 (6to4)", "RFC 3056"], ["2000::/3", "Public", "RFC 4291"], ["::/0", "Not given out", "RFC 4291"]
].map(([block, words, rfc]) => ({ ...readAddress(block), words, rfc }));
export const kindOf = (value, version = 4) => {
  const { words, rfc } = KINDS.find((k) => k.version === version && (value & maskOf(k.prefix, bitsOf(version))) === k.value);
  return { words, rfc };
};

// A network card's own address, when an IPv6 address was built from it (RFC 4291, appendix A).
export const cardIn = (value) => {
  const low = value & ones(64);
  if (((low >> 24n) & 0xffffn) !== 0xfffen) return null;
  const card = (((low >> 40n) ^ 0x020000n) << 24n) | (low & 0xffffffn);
  return card.toString(16).padStart(12, "0").match(/../g).join(":");
};

export const network = ({ version = 4, value, prefix }) => {
  const bits = bitsOf(version), mask = maskOf(prefix, bits), first = value & mask, last = first | (ones(bits) ^ mask), size = last - first + 1n;
  const plain = version === 4 && prefix < 31; // the first and last cannot be given out
  return { version, value, prefix, bits, mask, first, last, size, plain, from: plain ? first + 1n : first, to: plain ? last - 1n : last, hosts: plain ? size - 2n : size };
};
export const cidr = ({ version = 4, value, prefix }) => `${write(value & maskOf(prefix, bitsOf(version)), version)}/${prefix}`;

// The blocks of the same size on either side of this one, inside the network
// that ends at the dot (or, for IPv6, the hex digit pair) before the line.
export const neighbours = (net) => {
  if (!net.prefix) return null;
  const parent = Math.floor((net.prefix - 1) / 8) * 8, inside = network({ ...net, prefix: parent });
  return { parent: inside, count: 2 ** (net.prefix - parent), at: Number((net.first - inside.first) / net.size), block: (i) => inside.first + BigInt(i) * net.size };
};

const NUMBERS = ["first", "second", "third", "fourth"];
const timesTwo = (n) => (n <= 8 ? ` (${Array(n).fill(2).join(" × ")})` : "");
const listed = (starts) => (starts.length <= 8 ? starts.join(", ") : `${starts.slice(0, 4).join(", ")} and so on up to ${starts.at(-1)}`);
// How this one is worked out, a step at a time. show names the part of the
// board that a step is about.
export const explainNetwork = (net) => {
  const { version, prefix, bits, size, first, last, value } = net; const left = bits - prefix; const steps = [];
  if (!prefix) return [{ show: "host", text: `/0 puts the line before the first bit, so nothing is fixed and every IPv${version} address is in it. Routers use it for "anywhere else".` }];
  steps.push(left ? { show: "line", text: `/${prefix} draws a line after ${prefix === 1 ? "the first bit" : `bit ${prefix}`}. The ${prefix} on the left name the network. The ${left} on the right ${left === 1 ? "names" : "name"} the machine.` } : { show: "network", text: `/${prefix} fixes every bit, so this is one address and nothing else. Firewall rules and routes use it to mean a single machine.` });
  if (left) steps.push({ show: "host", text: `${plural(left, "bit")} can count to ${left > 40 ? `2 to the power ${left}` : commas(size)}${timesTwo(left)}, so every /${prefix} holds that many addresses.` });
  if (version === 4 && left) {
    const at = Math.floor(prefix / 8), over = prefix % 8;
    if (over) {
      const step = 2 ** (8 - over), mine = Number((value >> BigInt(24 - at * 8)) & 255n), start = mine - mine % step;
      steps.push({ show: `octet-${at}`, text: `The line cuts the ${NUMBERS[at]} number, where blocks start every ${step}: ${listed(Array.from({ length: 256 / step }, (_, i) => i * step))}. ${mine} ${mine === start ? "is one of those starts" : `falls in the one that starts at ${start}`}.` });
    } else steps.push({ show: "line", text: `The line falls on a dot. The ${at === 1 ? "first number stays" : `first ${["", "", "two", "three"][at]} numbers stay`} the same, and the rest can be anything.` });
  }
  if (version === 4 && left > 1) steps.push({ show: "ends", text: `The first address, with every machine bit 0, is the name of the network. The last, with every machine bit 1, reaches everyone on it. That leaves ${commas(net.hosts)} to give out.` });
  if (version === 4 && left === 1) steps.push({ show: "ends", text: "Two addresses are just enough for a cable between two routers, so both are used and there is no broadcast." });
  if (version === 6 && left) steps.push(prefix === 64 ? { show: "host", text: "/64 is the usual size for one IPv6 network. The second half is left for each machine to fill in for itself." } : prefix < 64 ? { show: "line", text: `One IPv6 network is usually a /64, and this holds ${64 - prefix > 30 ? `2 to the power ${64 - prefix}` : commas(2 ** (64 - prefix))} of those.` } : { show: "line", text: "One IPv6 network is usually a /64. Anything longer is for a link between routers, or one machine." });
  if (left) steps.push({ show: "network", text: `A machine here sends straight to ${write(first, version)} up to ${write(last, version)}. Anything else goes to its router.` });
  return steps;
};

// Two addresses: how far they agree, and so whether they share a network.
export const compare = (a, b) => {
  if (a.version !== b.version) no("One is IPv4 and the other is IPv6, so they can never share a network.");
  const bits = bitsOf(a.version); let same = 0;
  while (same < bits && ((a.value ^ b.value) >> BigInt(bits - 1 - same) & 1n) === 0n) same++;
  return { version: a.version, bits, prefix: a.prefix, same, together: same >= a.prefix, smallest: { ...a, prefix: same }, one: network({ ...a }), other: network({ ...b, prefix: a.prefix }) };
};

export const explainPair = ({ version, bits, prefix, same, together, smallest }) => [
  { show: "same", text: same === bits ? "Compare the two from the left. Every bit matches: they are the same address." : same ? `Compare the two from the left. The first ${same === 1 ? "bit matches" : `${same} bits match`}, and bit ${same + 1} is different.` : "Compare the two from the left. They differ at the very first bit." },
  { show: "network", text: `/${prefix} means the first ${plural(prefix, "bit")} must match for two machines to be on the same network. ${together ? "They do." : "They do not."}` },
  { show: "all", text: together ? "So the first machine sends straight to the second, and no router is involved." : "So the first machine hands anything for the second to its router." },
  { show: "all", text: `The smallest network that holds both is ${cidr(smallest)}${same < (version === 4 ? 8 : 16) ? ", which is far too big to be one real network" : ""}.` }
];

// Cutting a network up: a list of sizes in order, each starting where the last one ended.
export const MOST_PIECES = 64;
export const pieces = (whole, sizes) => {
  const bits = bitsOf(whole.version); let at = whole.value & maskOf(whole.prefix, bits); const end = at + (1n << BigInt(bits - whole.prefix)); const out = [];
  for (const prefix of sizes) {
    if (prefix < whole.prefix || prefix > bits || (at & ~maskOf(prefix, bits) & ones(bits)) !== 0n) no("Those sizes do not fit together.");
    out.push({ version: whole.version, value: at, prefix }); at += 1n << BigInt(bits - prefix);
  }
  if (at !== end) no("Those sizes do not fill the network.");
  return out;
};
export const halve = (list, i) => { const one = list[i]; if (one.prefix >= bitsOf(one.version) || list.length >= MOST_PIECES) return list; const prefix = one.prefix + 1; return [...list.slice(0, i), { ...one, prefix }, { ...one, prefix, value: one.value + (1n << BigInt(bitsOf(one.version) - prefix)) }, ...list.slice(i + 1)]; };
export const join = (list, i, whole) => {
  const one = list[i]; if (one.prefix <= whole.prefix) return list;
  const prefix = one.prefix - 1, mask = maskOf(prefix, bitsOf(one.version)), value = one.value & mask; const inside = (p) => p.prefix > prefix && (p.value & mask) === value;
  const from = list.findIndex(inside); return [...list.slice(0, from), { ...one, prefix, value }, ...list.filter((p, k) => k > from && !inside(p))];
};
export const equalParts = (whole, count) => {
  const by = Math.log2(count); const prefix = whole.prefix + by;
  if (prefix > bitsOf(whole.version)) no(`A /${whole.prefix} cannot be cut into ${count}.`);
  return pieces(whole, Array(count).fill(prefix));
};
// Teams of different sizes, biggest first, each given the smallest block that
// fits it: never less than a /30, or a /64 in IPv6.
export const fitTeams = (whole, needs) => {
  const bits = bitsOf(whole.version); let at = whole.value & maskOf(whole.prefix, bits); const end = at + (1n << BigInt(bits - whole.prefix)); const out = [];
  for (const need of [...needs].sort((a, b) => b - a)) {
    let prefix = whole.version === 4 ? 30 : 64; while (prefix > whole.prefix && network({ version: whole.version, value: 0n, prefix }).hosts < BigInt(need)) prefix--;
    if (prefix < whole.prefix || network({ version: whole.version, value: 0n, prefix }).hosts < BigInt(need)) no(`A team of ${commas(need)} does not fit in a /${whole.prefix}.`);
    const size = 1n << BigInt(bits - prefix); // biggest first, so each one starts where it should
    if (at + size > end) no(`There is no room left for the team of ${commas(need)}. Start from a bigger network.`);
    out.push({ version: whole.version, value: at, prefix, need }); at += size;
  }
  while (at < end) { let prefix = bits; while (prefix > whole.prefix && (at & (1n << BigInt(bits - prefix))) === 0n && at + (1n << BigInt(bits - prefix + 1)) <= end) prefix--; out.push({ version: whole.version, value: at, prefix, spare: true }); at += 1n << BigInt(bits - prefix); }
  return out;
};

// From one address to another, as the fewest blocks that cover exactly those.
export const cover = (from, to) => {
  if (from.version !== to.version) no("Both ends have to be IPv4, or both IPv6.");
  if (from.value > to.value) no("The first address has to come before the last.");
  const bits = bitsOf(from.version); let at = from.value; const out = [];
  while (at <= to.value) {
    let free = 0; while (free < bits && (at >> BigInt(free) & 1n) === 0n && at + (1n << BigInt(free + 1)) - 1n <= to.value) free++;
    out.push({ version: from.version, value: at, prefix: bits - free }); at += 1n << BigInt(free);
  }
  return out;
};

/* ---------- numbers ---------- */
export const BASES = { decimal: 10, hex: 16, binary: 2, octal: 8 };
const LOOKS = { decimal: /^\d+$/, hex: /^[0-9a-f]+$/i, binary: /^[01]+$/, octal: /^[0-7]+$/ };
const AS = { decimal: "", hex: "0x", binary: "0b", octal: "0o" };
export const readNumber = (text, base) => {
  let clean = text.trim().replace(/[\s_,]/g, ""); let below = false;
  if (!clean) no("Type a number, such as 443, 0x1BB or 0b110111011.");
  if (/^-/.test(clean)) { below = true; clean = clean.slice(1); }
  const marked = /^0([xbo])/i.exec(clean)?.[1].toLowerCase(); const named = { x: "hex", b: "binary", o: "octal" }[marked];
  if (named && !(named === "binary" && base === "hex")) { clean = clean.slice(2); base = named; }
  if (!base && /^[0-9a-f]+h$/i.test(clean)) { clean = clean.slice(0, -1); base = "hex"; }
  base ||= LOOKS.decimal.test(clean) ? "decimal" : "hex";
  if (!LOOKS[base].test(clean)) no(base === "hex" ? `"${text.trim()}" is not a number. Hex uses 0 to 9 and A to F.` : `"${text.trim()}" is not ${base}.${base === "binary" ? " Binary uses only 0 and 1." : base === "octal" ? " Octal uses 0 to 7." : ""}`);
  let value = BigInt(AS[base] + clean);
  if (value > ones(64)) no("That needs more than 64 bits, which is as wide as the board goes.");
  if (below) { if (value > 1n << 63n) no("That needs more than 64 bits, which is as wide as the board goes."); const width = widthFor(value ? (value - 1n) * 2n : 0n); value = (1n << BigInt(width)) - value; return { value: value === 1n << BigInt(width) ? 0n : value, base, width, below }; }
  return { value, base, width: widthFor(value) };
};
export const WIDTHS = [8, 16, 32, 64];
export const widthFor = (value) => WIDTHS.find((w) => value <= ones(w));

const NAMES = { 0: "null", 7: "bell", 8: "backspace", 9: "tab", 10: "new line", 13: "carriage return", 27: "escape", 32: "space", 127: "delete" };
export const numberForms = (value, width) => {
  const hex = value.toString(16).toUpperCase().padStart(width / 4, "0"), pairs = hex.match(/../g);
  const set = Array.from({ length: width }, (_, i) => i).filter((i) => value >> BigInt(i) & 1n);
  return {
    decimal: String(value), hex: `0x${hex}`, binary: value.toString(2).padStart(width, "0").match(/.{4}/g).join(" "), octal: `0o${value.toString(8)}`,
    signed: String(BigInt.asIntN(width, value)), negative: (value >> BigInt(width - 1) & 1n) === 1n,
    character: value < 128n ? NAMES[Number(value)] ?? (value < 32n ? "a control code" : String.fromCharCode(Number(value))) : null,
    big: pairs.join(" "), little: [...pairs].reverse().join(" "), set
  };
};
// The same bits, read four ways: a hex digit for every four, an octal digit for
// every three (from the right, so the first may have fewer) and a worth for each.
export const cut = (value, width, each) => Array.from({ length: Math.ceil(width / each) }, (_, i) => {
  const low = (Math.ceil(width / each) - 1 - i) * each, high = Math.min(width, low + each) - 1; const part = Number(value >> BigInt(low) & ones(high - low + 1));
  return { low, high, part, digit: part.toString(16).toUpperCase(), bits: part.toString(2).padStart(high - low + 1, "0"), short: each - (high - low + 1) };
});
const MOST_TERMS = 12;
export const terms = (value, width) => {
  const set = numberForms(value, width).set.reverse(); const one = (bit) => ({ low: bit, high: bit, text: commas(1n << BigInt(bit)) });
  if (set.length <= MOST_TERMS) return set.map(one);
  const hidden = set.slice(4); return [...set.slice(0, 4).map(one), { low: hidden.at(-1), high: hidden[0], text: `${hidden.length} more`, more: true }];
};
const WORDS = ["", "one", "two", "three"]; const PLACES = { 16: ["", "sixteens", "256s", "4,096s"], 8: ["", "eights", "64s", "512s"] };
const added = (part) => [8, 4, 2, 1].filter((worth) => part & worth);
// What one digit or one switch is, for the line under the picture.
export const aboutDigit = ({ low, part, digit, bits, short }, each) => {
  const worths = added(part); const sum = worths.length > 1 ? `: ${worths.join(" + ")} = ${part}` : part > 1 ? `: only the ${part} is on` : "";
  const place = low / each, size = PLACES[2 ** each][place]; const far = !low || !part ? "" : size ? ` It is in the ${size}, so here it is worth ${commas(BigInt(part) << BigInt(low))}.` : low < 40 ? ` In this place it is worth ${commas(BigInt(part) << BigInt(low))}.` : "";
  const lead = short ? ` Only ${WORDS[each - short]} ${each - short === 1 ? "switch is" : "switches are"} left over for it.` : "";
  return `${digit} is ${bits}${sum}.${far}${lead}`;
};
export const aboutBit = (value, bit) => { const worth = bit < 40 ? commas(1n << BigInt(bit)) : `2 to the power ${bit}`; return value >> BigInt(bit) & 1n ? `This switch is on, so its ${worth} is part of the total.` : `This switch is off. Turn it on to add ${worth}.`; };

export const explainNumber = (value, width) => {
  const { hex, signed, negative, little } = numberForms(value, width); const steps = []; const sum = terms(value, width), parts = sum.map((one) => one.text);
  const example = (each) => { const all = cut(value, width, each); return all.findLast((one) => added(one.part).length > 1) ?? all.findLast((one) => one.part) ?? all.at(-1); };
  const made = (one) => (added(one.part).length > 1 ? `${one.digit}${one.part > 9 ? ` is ${one.part}, which` : ""} is ${added(one.part).join(" + ")}, so its switches are ${one.bits}` : `${one.digit} is ${one.bits}`);
  steps.push({ show: "hex", text: `Hex to binary: swap each digit for its own four switches, worth 8, 4, 2 and 1. Here ${made(example(4))}.` });
  steps.push({ show: "decimal", text: `Binary to decimal: ${!sum.length ? "add up what is on. Nothing is, so this is 0." : `each switch is worth twice the one on its right. Add up the ones that are on: ${sum.at(-1).more ? `${parts.slice(0, -1).join(" + ")} and ${parts.at(-1)} make` : sum.length > 1 ? `${parts.join(" + ")} =` : "here that is just"} ${commas(value)}.`}` });
  if (sum.length > 1) {
    let left = value; const takes = numberForms(value, width).set.reverse().slice(0, 3).map((bit) => { const was = left; left -= 1n << BigInt(bit); return `${commas(was)} \u2212 ${commas(1n << BigInt(bit))} = ${commas(left)}`; });
    steps.push({ show: "decimal", text: `Decimal to binary: take away the biggest worth that fits, turn that switch on, and go again until nothing is left. ${takes.join(", then ")}${left ? ", and so on" : ""}.` });
  }
  steps.push({ show: "octal", text: `Binary to octal: cut the same switches into threes, starting from the right, worth 4, 2 and 1. Here ${made(example(3))}.` });
  if (negative) steps.push({ show: "top", text: `The first switch is on. A program that allows numbers below zero reads this one as ${commas(signed)}, by taking ${width === 64 ? "2 to the power 64" : commas(1n << BigInt(width))} away.` });
  if (width > 8) steps.push({ show: "bytes", text: `Intel, AMD and most Arm machines keep the smallest byte first, so in a memory dump ${hex} reads ${little}. Network packets send it the way it is written.` });
  return steps;
};

/* ---------- text ---------- */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export const toBase64 = (bytes) => { let out = ""; for (let i = 0; i < bytes.length; i += 3) { const [a, b, c] = [bytes[i], bytes[i + 1], bytes[i + 2]]; const all = (a << 16) | ((b ?? 0) << 8) | (c ?? 0); out += ALPHABET[all >> 18] + ALPHABET[all >> 12 & 63] + (b === undefined ? "=" : ALPHABET[all >> 6 & 63]) + (c === undefined ? "=" : ALPHABET[all & 63]); } return out; };
export const fromBase64 = (text) => {
  const clean = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const odd = [...clean].find((ch) => !ALPHABET.includes(ch)); if (odd) no(`"${odd}" is not used in Base64.`);
  if (clean.length % 4 === 1) no("One character is missing or left over: Base64 comes in groups of four.");
  const out = []; let held = 0, bits = 0; for (const ch of clean) { held = (held << 6 | ALPHABET.indexOf(ch)) & 0xffffff; bits += 6; if (bits >= 8) { bits -= 8; out.push(held >> bits & 255); } }
  return Uint8Array.from(out);
};
export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(" ");
export const fromHex = (text) => {
  const clean = text.replace(/0x|\\x|%|[\s,:;-]/gi, ""); const odd = [...clean].find((ch) => !/[0-9a-f]/i.test(ch));
  if (odd) no(`"${odd}" is not a hex digit.`); if (clean.length % 2) no("One digit is left over: each byte is two hex digits.");
  return Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16));
};
const SAFE = /[A-Za-z0-9\-._~]/;
export const toUrl = (bytes) => Array.from(bytes, (b) => (SAFE.test(String.fromCharCode(b)) ? String.fromCharCode(b) : `%${b.toString(16).toUpperCase().padStart(2, "0")}`)).join("");
export const fromUrl = (text) => {
  const out = []; const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] !== 37) { out.push(bytes[i] === 43 ? 32 : bytes[i]); continue; }
    const pair = String.fromCharCode(bytes[i + 1] ?? 63, bytes[i + 2] ?? 63); if (!/^[0-9a-f]{2}$/i.test(pair)) no("Each % needs two hex digits after it."); out.push(parseInt(pair, 16)); i += 2;
  }
  return Uint8Array.from(out);
};
const utf16 = (text) => { const out = []; for (let i = 0; i < text.length; i++) { const unit = text.charCodeAt(i); out.push(unit & 255, unit >> 8); } return Uint8Array.from(out); };
export const FORMS = { text: "Text", base64: "Base64", hex: "Hex", url: "URL" };
export const readBytes = (input, form) => (form === "base64" ? fromBase64(input) : form === "hex" ? fromHex(input) : form === "url" ? fromUrl(input) : new TextEncoder().encode(input));

// What some bytes say. Windows likes two bytes for each letter, which shows up
// as a zero after every plain one.
export const say = (bytes) => {
  if (!bytes.length) return { text: "", as: "utf-8" };
  const zeros = bytes.filter((b, i) => i % 2 && !b).length;
  if (bytes.length >= 4 && bytes.length % 2 === 0 && zeros >= bytes.length * 0.4) return { text: new TextDecoder("utf-16le").decode(bytes), as: "utf-16" };
  try { const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); return /[\u0000-\u0008\u000e-\u001a\u001c-\u001f]/.test(text) ? { text: null, as: "data" } : { text, as: "utf-8" }; } catch { return { text: null, as: "data" }; }
};
export const textForms = (bytes) => { const { text, as } = say(bytes); return { text, as, base64: toBase64(bytes), hex: toHex(bytes), url: toUrl(bytes), binary: Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" "), powershell: text === null ? null : toBase64(utf16(text)) }; };

// Three bytes at a time: what the drawing shows. letters says which character each byte belongs to.
export const group = (bytes, at) => {
  const three = [...bytes.slice(at * 3, at * 3 + 3)]; const bits = three.map((b) => b.toString(2).padStart(8, "0")).join("").padEnd(24, " ");
  const four = [0, 1, 2, 3].map((i) => { const part = bits.slice(i * 6, i * 6 + 6); if (!part.trim()) return { value: null, letter: "=" }; const value = parseInt(part.replaceAll(" ", "0"), 2); return { value, letter: ALPHABET[value] }; });
  return { three, bits, four };
};
export const lettersOf = (bytes) => { const { text, as } = say(bytes); if (text === null) return Array.from(bytes, () => ({ letter: "", from: true, long: 1 })); const out = []; for (const ch of text) { const long = as === "utf-16" ? ch.length * 2 : new TextEncoder().encode(ch).length; for (let i = 0; i < long; i++) out.push({ letter: ch, from: !i, long }); } return out; };
export const explainText = (bytes) => {
  const { as } = say(bytes); const spare = bytes.length % 3; const steps = [];
  steps.push({ show: "bytes", text: as === "data" ? "These bytes are not text, so they are likely part of a file, a key or something encrypted." : as === "utf-16" ? "Every other byte is zero. That is UTF-16, which Windows uses, with two bytes for most letters." : "Each plain English letter is one byte, which is eight bits. An accent takes two and an emoji takes four." });
  steps.push({ show: "bits", text: "Base64 takes three bytes, 24 bits, and cuts them into four sixes instead of three eights." });
  steps.push({ show: "four", text: "Six bits can count to 64, so each six picks one of 64 safe characters: A to Z, a to z, 0 to 9, + and /." });
  steps.push({ show: "pad", text: spare ? `The last group has only ${plural(spare, "byte")}, so ${spare === 1 ? "two = signs fill" : "one = sign fills"} it up to four characters.` : "The bytes divide by three exactly, so no = signs are needed at the end." });
  steps.push({ show: "all", text: `Four characters for three bytes makes it a third longer: ${plural(bytes.length, "byte")} in, ${commas(Math.ceil(bytes.length / 3) * 4)} characters out. Anyone can turn it back, so it hides nothing.` });
  return steps;
};

// Links and addresses written so that nobody opens one by mistake, and back again.
export const defang = (text) => text.replace(/\S+/g, (word) => {
  if (!hasLink(word)) return word;
  const [, open, scheme = "", host, rest] = /^([("'<[]*)((?:https?|ftp):\/\/)?([^/?#]*)(.*)$/i.exec(word);
  return `${open}${scheme.replace(/^http/i, "hxxp").replace(/^ftp/i, "fxp")}${host.replace(/\.(?=[\w-])/g, "[.]").replace(/@/g, "[@]")}${rest}`;
});
export const refang = (text) => text.replace(/\bhxxp/gi, "http").replace(/\bfxp:/gi, "ftp:").replace(/\[\.\]|\(\.\)|\[dot\]/gi, ".").replace(/\[@\]|\[at\]/gi, "@").replace(/\[:\]/g, ":");
export const hasLink = (text) => /\b(?:https?|ftp):\/\/|\b\d{1,3}(?:\.\d{1,3}){3}\b|\S@\S+\.\S|\b[a-z0-9-]+\.(?:com|net|org|io|co|uk|eu|de|fr|nl|ru|su|cn|info|biz|xyz|top|gov|edu|dev|app|me|tv|cc|tk|pw|onion|example|test|local)\b/i.test(text);
// As long as a well-known hash, which cannot be turned back into anything.
export const hashIn = (text) => (/^[0-9a-f]+$/i.test(text.trim()) ? { 32: "MD5", 40: "SHA-1", 64: "SHA-256", 128: "SHA-512" }[text.trim().length] ?? null : null);
export const isDefanged = (text) => /\bhxxp|\[\.\]|\[dot\]|\[@\]|\[at\]/i.test(text);

/* ---------- sizes ---------- */
const STEP = ["", "k", "M", "G", "T", "P", "E"];
// Sizes are kept as whole bits, in a BigInt, so nothing is rounded on the way.
const readAmount = (text, speed) => {
  const clean = speed ? text.trim().replace(/\s*(?:\/\s*s(?:ec)?|ps|per second)$/i, "") : text.trim();
  const found = /^([\d,_]*\.?\d+)\s*([a-z]*)$/i.exec(clean); if (!found) no(speed ? "Type a speed with its unit, such as 100 Mbit/s." : "Type a size with its unit, such as 1.5 GB.");
  const [whole, part = ""] = found[1].replace(/[,_]/g, "").split("."); const shape = /^([kmgtpe]?)(i?)(bits?|bytes?|b)?$/i.exec(found[2]);
  if (!shape || (shape[2] && !shape[1])) no(`"${found[2]}" is not a unit here. Try kB, MB, GiB or Mbit.`);
  const [, step, i, end = ""] = shape; const power = step ? STEP.findIndex((s) => s.toLowerCase() === step.toLowerCase()) : 0;
  // MB is bytes and Mb is bits. Written small, a speed means bits and a size means bytes.
  const small = Boolean(step) && end === "b" && step === step.toLowerCase(); const bit = /^bit/i.test(end) || (end === "b" && (speed || !small)) || (speed && !end);
  const each = (i ? 1024n : 1000n) ** BigInt(power) * (bit ? 1n : 8n), down = 10n ** BigInt(part.length);
  return { bits: (BigInt((whole || "0") + part) * each + down / 2n) / down, power, binary: Boolean(i), bit, small: small && !speed };
};
export const readSize = (text) => { if (!text.trim()) no("Type a size, such as 1.5 GB."); const size = readAmount(text, false); if (size.bits > 1n << 90n) no("That is more than the board can draw."); return size; };
export const readSpeed = (text) => { const speed = readAmount(text, true); if (!speed.bits) no("A speed of nothing never finishes."); return speed; };
export const unitName = (power, binary) => (power ? `${binary ? `${STEP[power].toUpperCase()}i` : STEP[power]}B` : "bytes");
// Up to four figures after the point, with the noughts at the end taken off.
export const inUnits = (bits, power, binary, places = 4) => {
  const each = (binary ? 1024n : 1000n) ** BigInt(power) * 8n; const scale = 10n ** BigInt(places); const all = (bits * scale + each / 2n) / each;
  const part = String(all % scale).padStart(places, "0").replace(/0+$/, ""); return `${commas(all / scale)}${part ? `.${part}` : ""}`;
};
export const bestPower = (bits, binary) => { let power = 0; while (power < 6 && bits >= (binary ? 1024n : 1000n) ** BigInt(power + 1) * 8n) power++; return power; };
export const sizeForms = (bits) => { const top = Math.max(1, bestPower(bits, false)); return { bytes: commas((bits + 4n) / 8n), bits: commas(bits), rows: Array.from({ length: Math.min(top, 6) }, (_, i) => i + 1).slice(-3).map((power) => ({ power, thousand: inUnits(bits, power, false), binary: inUnits(bits, power, true) })) }; };
export const gap = (power) => (1.024 ** power - 1) * 100;
export const explainSize = (bits) => {
  const power = Math.max(1, bestPower(bits, false)); const [ten, two] = [unitName(power, false), unitName(power, true)];
  return [
    { show: "top", text: `Disk makers, network kit and phones count in thousands: 1 ${ten} is 1,000${power > 1 ? ` ${unitName(power - 1, false)}` : " bytes"}.` },
    { show: "low", text: `Memory comes in powers of two, so it counts in 1,024s: 1 ${two} is 1,024${power > 1 ? ` ${unitName(power - 1, true)}` : " bytes"}. Windows counts this way too, but still writes ${ten.toUpperCase()}.` },
    { show: "all", text: `At this size the two are ${gap(power).toFixed(1)}% apart. The gap grows with every step up: ${gap(1).toFixed(1)}% at a kilobyte, ${gap(4).toFixed(0)}% at a terabyte.` },
    { show: "speed", text: "Speeds are sold in bits and files are measured in bytes. There are eight bits in a byte, so 100 Mbit/s moves 12.5 MB each second." }
  ];
};
export const SPEEDS = ["56 kbit/s", "1 Mbit/s", "20 Mbit/s", "100 Mbit/s", "1 Gbit/s", "10 Gbit/s"];
const LENGTHS = [["year", 31_557_600], ["day", 86_400], ["hour", 3600], ["minute", 60], ["second", 1]];
export const inWords = (seconds) => {
  if (seconds < 0.001) return "less than a thousandth of a second"; if (seconds < 1) return plural(Math.round(seconds * 1000), "millisecond"); if (seconds < 10) return `${Number(seconds.toFixed(1))} second${seconds.toFixed(1) === "1.0" ? "" : "s"}`;
  const whole = Math.round(seconds); const i = LENGTHS.findIndex(([, long]) => whole >= long); const [name, long] = LENGTHS[i]; const next = LENGTHS[i + 1]; const first = Math.floor(whole / long);
  const rest = next && first < 20 ? Math.floor((whole - first * long) / next[1]) : 0; return `${plural(first, name)}${rest ? ` ${plural(rest, next[0])}` : ""}`;
};

/* ---------- moments ---------- */
const SECOND = 1_000_000_000n; // a moment is whole nanoseconds since 1970
const ns = (year, month = 0, day = 1) => { const date = new Date(0); date.setUTCFullYear(year, month, day); return BigInt(date.getTime()) * 1_000_000n; };
const PARTS = { seconds: SECOND, milliseconds: 1_000_000n, microseconds: 1000n, "tenths of a microsecond": 100n };
export const CLOCKS = [
  ["unix", "Unix seconds", 1970, "seconds", "Linux logs, JSON and most of the internet"],
  ["unix-ms", "Unix milliseconds", 1970, "milliseconds", "JavaScript, Java and Android"],
  ["unix-us", "Unix microseconds", 1970, "microseconds", "Firefox history"],
  ["filetime", "Windows FILETIME", 1601, "tenths of a microsecond", "NTFS, the registry and Active Directory"],
  ["chrome", "Chrome time", 1601, "microseconds", "Chrome and Edge history"],
  ["apple", "Apple time", 2001, "seconds", "Mac and iPhone app data"],
  ["ticks", ".NET ticks", 1, "tenths of a microsecond", ".NET programs and PowerShell"]
].map(([id, name, year, unit, where]) => ({ id, name, year, unit, where, from: ns(year), tick: PARTS[unit] }));
const [EARLY, LATE] = [ns(1990), ns(2060)];
export const count = (clock, moment) => { const gone = moment - clock.from; return gone < 0n ? -((-gone + clock.tick - 1n) / clock.tick) : gone / clock.tick; };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export const readDate = (text) => {
  const clean = text.trim(); let year, month, day, rest = "";
  let found = /^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/.exec(clean); if (found) [, year, month, day, rest] = found;
  else if ((found = /^(\d{1,2}) ([a-z]{3})[a-z]* (\d{4})(.*)$/i.exec(clean))) { [, day, month, year, rest] = found; month = MONTHS.indexOf(month.toLowerCase()) + 1; } else return null;
  const time = /^(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?$/i.exec(rest); if (!time) return null;
  const [, h = 0, m = 0, s = 0, part = "", zone] = time; const date = new Date(0); date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)); if (date.getUTCMonth() !== Number(month) - 1 || !Number(month)) no("There is no such day."); if (Number(h) > 23 || Number(m) > 59 || Number(s) > 60) no("There is no such time.");
  const off = /^[+-]/.test(zone ?? "") ? (zone[0] === "-" ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2))) : 0;
  return { moment: BigInt(date.getTime() + ((Number(h) * 60 + Number(m) - off) * 60 + Number(s)) * 1000) * 1_000_000n + BigInt(part.padEnd(9, "0") || 0), zoned: Boolean(zone) };
};
// A number on its own could be from any clock, so offer each one that lands on
// a likely day, nearest to now first.
export const readMoment = (text, now, clock) => {
  const clean = text.trim(); if (!clean) no("Type a date, or a long number out of a log.");
  const date = readDate(clean); if (date) return { ...date, clock: null, could: [] };
  const plain = clean.replace(/[,_\s]/g, ""); const found = /^(-?\d+)(?:\.(\d+))?$/.exec(plain) ?? (/^0x[0-9a-f]+$/i.test(plain) ? [plain, String(BigInt(plain))] : null);
  if (!found) no("Write a date as 2026-12-28 18:06, or type a number out of a log.");
  const at = (c) => c.from + BigInt(found[1]) * c.tick + (found[2] ? BigInt(found[2].slice(0, 9).padEnd(9, "0")) * c.tick / SECOND : 0n); const far = (m) => (m > now ? m - now : now - m);
  const could = CLOCKS.filter((c) => at(c) >= EARLY && at(c) <= LATE).sort((a, b) => (far(at(a)) < far(at(b)) ? -1 : 1)); const chosen = CLOCKS.find((c) => c.id === clock) ?? could[0];
  if (!chosen) no("No clock here puts that number between 1990 and 2060.");
  const moment = at(chosen); if (moment < ns(1) || moment > ns(9999)) no("That is outside the years 1 to 9999."); return { moment, zoned: true, clock: chosen.id, could: could.map((c) => c.id) };
};
const pad = (n, long = 2) => String(n).padStart(long, "0");
export const iso = (moment) => {
  const part = ((moment % SECOND) + SECOND) % SECOND, d = new Date(Number((moment - part) / 1_000_000n)); const small = pad(part, 9).replace(/0+$/, "");
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${small ? `.${small}` : ""}`;
};
export const explainMoment = (moment, clock) => {
  const c = CLOCKS.find((one) => one.id === clock) ?? CLOCKS[0], gone = count(c, moment);
  return [
    { show: c.id, text: `Every clock here counts from a day somebody chose. ${c.name}: ${gone < 0n ? `this moment came before 1 January ${c.year}, so the count is below zero` : `${commas(gone)} ${c.unit} since ${c.year === 1 ? "the first day of the year 1" : `1 January ${c.year}`}`}.` },
    { show: "digits", text: "The length gives most of them away. For a date near now, Apple time has 9 digits, Unix seconds 10, milliseconds 13, microseconds 16, Chrome time 17, and FILETIME and .NET ticks 18." },
    { show: "unix", text: "Some old programs keep Unix seconds in 32 bits with a sign. Those run out at 03:14:07 on 19 January 2038." },
    { show: "zone", text: "None of these numbers has a time zone: they all count from midnight UTC. A date in a log does have one, so check which before you line two logs up." }
  ];
};

/* ---------- file permissions ---------- */
export const WHO = ["owner", "group", "everyone else"];
export const readMode = (text) => {
  const clean = text.trim(); if (!clean) no("Type a mode, such as 644 or rwxr-xr-x.");
  if (/^0?[0-7]{3,4}$/.test(clean)) return parseInt(clean, 8) & 0o7777;
  if (/^\d+$/.test(clean)) no(/[89]/.test(clean) ? "Each digit adds up 4, 2 and 1, so it stops at 7." : "A mode has three digits, or four with the special ones.");
  const long = /^[-dlbcps]?((?:[r-][w-][xsStT-]){3})[.+@]?$/.exec(clean); if (!long) no("Type three digits, such as 644, or nine letters, such as rw-r--r--.");
  let mode = 0; [...long[1]].forEach((ch, i) => { const at = i % 3, who = Math.floor(i / 3); if (at < 2) { if (ch !== "-") mode |= 1 << (8 - i); return; } if ("xst".includes(ch)) mode |= 1 << (8 - i); if (/[st]/i.test(ch)) { if ((who === 2) !== /t/i.test(ch)) no(who === 2 ? "The last letter can be t, not s." : "Only the last letter can be t."); mode |= 0o4000 >> who; } });
  return mode;
};
export const writeMode = (mode) => Array.from({ length: 9 }, (_, i) => { const on = mode >> (8 - i) & 1, who = Math.floor(i / 3); if (i % 3 < 2) return on ? "rw"[i % 3] : "-"; const special = mode & (0o4000 >> who); return special ? (who === 2 ? (on ? "t" : "T") : on ? "s" : "S") : on ? "x" : "-"; }).join("");
export const octal = (mode) => mode.toString(8).padStart(mode > 0o777 ? 4 : 3, "0");
const series = (all) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);
export const canDo = (digit, folder) => { const acts = (folder ? [[4, "list it"], [2, "add and delete files in it"], [1, "go into it"]] : [[4, "read it"], [2, "change it"], [1, "run it"]]).filter(([bit]) => digit & bit).map(([, act]) => act); return acts.length ? series(acts) : "do nothing with it"; };
export const explainMode = (mode, folder = false) => {
  const digits = [mode >> 6 & 7, mode >> 3 & 7, mode & 7]; const steps = [];
  const sum = (d) => [4, 2, 1].filter((bit) => d & bit).join(" + ") || "nothing"; steps.push({ show: "sums", text: `Read is worth 4, write 2 and run 1. Add up what is on for each person: ${digits.map((d) => (d ? `${sum(d)}${[1, 2, 4].includes(d) ? "" : ` = ${d}`}` : "0")).join(", then ")}. That is ${digits.join("")}.` });
  steps.push({ show: "who", text: digits[0] === digits[1] && digits[1] === digits[2] ? `Everyone can ${canDo(digits[0], folder)}.` : digits[1] === digits[2] ? `The owner can ${canDo(digits[0], folder)}. Everyone else can ${canDo(digits[1], folder)}.` : `The owner can ${canDo(digits[0], folder)}. The group can ${canDo(digits[1], folder)}. Everyone else can ${canDo(digits[2], folder)}.` });
  if (mode & 0o4000) steps.push({ show: "special", watch: true, text: folder ? "Setuid does nothing on a Linux folder." : digits[0] & 1 ? "Setuid is on. Whoever runs this file runs it as its owner. When the owner is root, a flaw in it hands over the machine." : "Setuid is on but the owner cannot run it, so it does nothing. ls shows a capital S." });
  if (mode & 0o2000) steps.push({ show: "special", text: folder ? "Setgid is on. New files in this folder take the folder's group, which suits a shared one." : digits[1] & 1 ? "Setgid is on. Whoever runs this file runs it with its group's rights." : "Setgid is on but the group cannot run it, so it does nothing here. ls shows a capital S." });
  if (mode & 0o1000) steps.push({ show: "special", text: folder ? "The sticky bit is on. People can delete only their own files here, which is how /tmp works." : "The sticky bit is meant for folders. On a file, only some older systems used it." });
  if (mode & 2 && !(folder && mode & 0o1000)) steps.push({ show: "who", watch: true, text: folder ? "Anyone on the machine can add or delete files here. If a program that runs as root reads this folder, that is a way in." : "Anyone on the machine can change this file. If root ever runs it, that is a way in." });
  return steps;
};

/* ---------- which view something belongs to ---------- */
const fits = (test) => { try { return Boolean(test()); } catch (error) { if (error instanceof Misread) return false; throw error; } };
export const guess = (text, now) => {
  const clean = text.trim(); const out = []; if (!clean) return out;
  if (/^[\da-f.:]+(%\w+)?(\s*\/\s*[\d.]+)?$/i.test(clean) && /[.:]/.test(clean) && fits(() => readAddress(clean))) out.push("subnet");
  if (/^\S+\s*(?:-|to)\s*\S+$/.test(clean) && fits(() => { const [a, b] = clean.split(/\s*(?:-|\bto\b)\s*/); return /[.:]/.test(a) && cover(readAddress(a), readAddress(b)); })) out.push("range");
  if (fits(() => readDate(clean)) || (/^\d{9,18}$/.test(clean) && fits(() => readMoment(clean, now)))) out.push("time");
  if (/^[\d.,]+\s*[kmgtpe]?i?(?:b|bits?|bytes?)$/i.test(clean) && /[a-z]/i.test(clean) && !/^0b/i.test(clean) && fits(() => readSize(clean))) out.push("size");
  if (/^-?(?:0x[\da-f]+|0b[01]+|0o[0-7]+|\d+|[\da-f]+h)$/i.test(clean) && fits(() => readNumber(clean))) out.push("number");
  if (/^[-dl]?(?:[r-][w-][xsStT-]){3}$/.test(clean)) out.push("mode");
  if (!out.length) out.push("text");
  return out;
};
// Text that is really something else, wrapped up.
export const looksLike = (text) => {
  const clean = text.trim(); if (clean.length < 8) return null;
  if (/%[0-9a-f]{2}/i.test(clean) && !/\s/.test(clean)) return "url";
  if (/^(?:(?:0x|\\x)?[0-9a-f]{2}[\s,:]*)+$/i.test(clean) && /[a-f\s\\x]/i.test(clean) && clean.replace(/[^0-9a-f]/gi, "").length >= 8) return "hex";
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(clean) && clean.replace(/=+$/, "").length % 4 !== 1 && (/=$/.test(clean) || (/[a-z]/.test(clean) && /[A-Z]/.test(clean) && /\d|[+/]/.test(clean))) && fits(() => say(fromBase64(clean)).text !== null)) return "base64";
  return null;
};
