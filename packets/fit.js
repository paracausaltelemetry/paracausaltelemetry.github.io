// Packets (/packets/): what the labels cost, and what is left for the message. No page.
import { commas } from "./read.js?v=pk17";

export class Unfit extends Error {}
export const LEAST = 576, GREATEST = 9216;
// What each tunnel puts round a packet, after the outer IP label: a name for it, and its bytes.
export const TUNNELS = {
  none: { name: "no tunnel" },
  wireguard: { name: "WireGuard", parts: [["UDP", 8], ["WireGuard", 16], ["its seal", 16]] },
  // Sealed with AES-GCM. Another cipher needs a different amount.
  ipsec: { name: "IPsec", parts: [["ESP", 16], ["its end and seal", 18]] },
  vxlan: { name: "VXLAN", parts: [["UDP", 8], ["VXLAN", 8], ["the Ethernet label inside", 14]] },
  gre: { name: "GRE", parts: [["GRE", 4]] }
};

export const fit = ({ mtu = 1500, six = false, tunnel = "none", size = 4000 } = {}) => {
  const whole = (n) => Number.isInteger(n), ip = six ? 40 : 20;
  if (!whole(mtu) || mtu < LEAST || mtu > GREATEST) throw new Unfit(`Give the biggest packet as a number of bytes from ${LEAST} to ${commas(GREATEST)}. 1,500 is usual.`);
  if (six && mtu < 1280) throw new Unfit("IPv6 needs every line to carry at least 1,280 bytes, so this one cannot be used for it.");
  if (!whole(size) || size < 1 || size > 1e12) throw new Unfit("Give the message as a number of bytes, from 1 up. 2 MB works too.");
  const inner = TUNNELS[tunnel].parts, outer = (inner ? [["the outer IP label", ip], ...inner] : []).map(([name, bytes]) => ({ id: "tunnel", name, bytes }));
  let left = mtu - outer.reduce((sum, one) => sum + one.bytes, 0);
  // ESP ends on a multiple of four, counting two bytes of its own.
  if (tunnel === "ipsec") { const spare = (left + 2) % 4; outer.at(-1).bytes += spare; left -= spare; }
  const room = left - ip - 20, count = Math.ceil(size / room), over = mtu - room;
  return { mtu, six, tunnel, size, parts: [...outer, { id: "own", name: "IP", bytes: ip }, { id: "own", name: "TCP", bytes: 20 }], inner: left, room, over, ping: left - ip - 8, count, last: size - (count - 1) * room, labels: count * over, short: inner !== undefined && six && left < 1280 };
};

// "2 MB", "4,000" or "1.5k", in bytes. Anything else is not a number.
export const readBytes = (text) => { const [, digits, unit] = /^\s*(\d[\d,]*(?:\.\d+)?)\s*([kmg]?)b?(?:ytes?)?\s*$/i.exec(text) ?? []; return digits ? Math.round(Number(digits.replaceAll(",", "")) * { k: 1e3, m: 1e6, g: 1e9, "": 1 }[unit.toLowerCase()]) : NaN; };

const plural = (n, word) => `${commas(n)} ${word}${n === 1 ? "" : "s"}`;
export const says = (f) => (f.short ? `IPv6 needs room for 1,280 bytes in there, and only ${commas(f.inner)} are left. It will not work.` : f.count === 1 ? `That fits in one packet, with ${plural(f.over, "byte")} of labels.` : `That takes ${plural(f.count, "packet")}, and ${plural(f.labels, "byte")} of labels.`);
export const sum = (f) => { const list = f.parts.map((one) => `${one.bytes} for ${one.name}`); return `${commas(f.mtu)}, less ${list.slice(0, -1).join(", ")} and ${list.at(-1)}, leaves ${commas(f.room)} bytes for the message in each packet.`; };

export const answers = (f) => [
  { name: "Most data in a packet (MSS)", value: String(f.room), more: `With TCP timestamps, which Linux uses, it is ${commas(f.room - 12)}.` },
  f.tunnel !== "none" && { name: "MTU to give the tunnel", value: String(f.inner), more: f.tunnel === "wireguard" && f.mtu === 1500 ? (f.six ? "The same as WireGuard's own tool, wg-quick, picks." : "WireGuard's own tool, wg-quick, picks 1,420, so that IPv6 fits round it too.") : "The biggest packet that may go in." },
  // Windows can only ask for an IPv4 ping not to be cut up, so an IPv6 one would prove nothing.
  !f.six && { name: "To test it from Windows", value: `ping -f -l ${f.ping} example.com`, more: "One byte more should fail. -f says not to cut it up." },
  { name: "To test it from Linux", value: `ping ${f.six ? "-6 " : ""}-M do -s ${f.ping} example.com`, more: `${commas(f.ping)}, and ${f.six ? 40 : 20} for IP and 8 for ICMP, make ${commas(f.inner)}.` }
].filter(Boolean);
