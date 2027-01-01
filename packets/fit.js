// Packets (/packets/): how much of a packet is left for your data. No page.
import { commas } from "./read.js?v=pk14";

export class Unfit extends Error {}
export const LEAST = 576, GREATEST = 9216;
export const TUNNELS = {
  none: { name: "No tunnel" },
  wireguard: { name: "WireGuard", parts: (ip) => [["Outer IP", ip, "Addressed to the VPN server."], ["UDP", 8, "Carries the sealed packet to the VPN program."], ["WireGuard", 16, "Says which connection this is, and numbers the packet."], ["Seal", 16, "Proves that nobody has changed it. It goes at the end."]] },
  ipsec: { name: "IPsec", parts: (ip) => [["Outer IP", ip, "Addressed to the far end of the tunnel."], ["ESP", 16, "Which tunnel, the packet's number, and 8 bytes that make every seal different."], ["End and seal", 18, "What is inside, how much it was filled up by, and the seal (AES-GCM). Another cipher needs a different amount."]] },
  vxlan: { name: "VXLAN", parts: (ip) => [["Outer IP", ip, "Addressed to the machine or switch that opens it."], ["UDP", 8, "Carries the frame."], ["VXLAN", 8, "Says which network the frame belongs to."], ["Inner Ethernet", 14, "VXLAN carries whole frames, so theirs has to fit in as well."]] },
  gre: { name: "GRE", parts: (ip) => [["Outer IP", ip, "Addressed to the far end of the tunnel."], ["GRE", 4, "Says what is inside. It hides nothing."]] }
};
export const LINE = { 1500: "what Ethernet and Wi-Fi carry", 1492: "a broadband line that uses PPPoE, which keeps 8 bytes for itself", 9000: "jumbo frames, which only work if everything on the way allows them", 1280: "the least that IPv6 allows" };

export const fit = ({ mtu = 1500, six = false, tunnel = "none", size = 4000 } = {}) => {
  const whole = (n) => Number.isInteger(n); const ip = six ? 40 : 20;
  if (!whole(mtu) || mtu < LEAST || mtu > GREATEST) throw new Unfit(`Give the biggest packet as a number of bytes from ${LEAST} to ${commas(GREATEST)}. 1500 is usual.`);
  if (six && mtu < 1280) throw new Unfit("IPv6 needs every link to carry at least 1,280 bytes, so this one cannot be used for it.");
  if (!whole(size) || size < 1 || size > 1e12) throw new Unfit("Give the message as a number of bytes, from 1 up.");
  const outer = (TUNNELS[tunnel].parts?.(ip) ?? []).map(([name, bytes, about]) => ({ id: "tunnel", name, bytes, about }));
  let inner = mtu - outer.reduce((sum, p) => sum + p.bytes, 0);
  // ESP ends on a multiple of four, counting two bytes of its own.
  if (tunnel === "ipsec") { const spare = (inner + 2) % 4; if (spare) { outer.at(-1).bytes += spare; inner -= spare; } }
  const own = [{ id: "own", name: "IP", bytes: ip, about: "Which machine." }, { id: "own", name: "TCP", bytes: 20, about: "Which program, and in what order." }]; const room = inner - ip - 20;
  const count = Math.ceil(size / room), last = size - (count - 1) * room, over = mtu - room;
  return { mtu, six, tunnel, size, parts: [...outer, ...own], room, inner, over, ping: inner - ip - 8, count, last, sent: size + count * over, short: tunnel !== "none" && six && inner < 1280 };
};
// How full of data each packet is, out of all that is sent.
export const share = (n, whole) => { const part = n / whole * 100; return `${part >= 99.95 ? "100" : part >= 10 ? part.toFixed(1).replace(/\.0$/, "") : part >= 1 ? part.toFixed(1) : part.toFixed(2)}%`; };

export const answers = (f) => {
  const list = [{ name: "Data in each packet", value: String(f.room), more: `TCP calls this the MSS. With TCP timestamps, which Linux uses, it is ${commas(f.room - 12)}.` }];
  if (f.tunnel !== "none") list.push({ name: "MTU for the tunnel", value: String(f.inner), more: f.tunnel === "wireguard" && f.mtu === 1500 ? f.six ? "This is what WireGuard's own tool, wg-quick, picks on a 1,500 byte line." : "WireGuard's own tool, wg-quick, picks 1,420, so that IPv6 fits on the outside too." : "The biggest packet that may go into the tunnel." });
  // Windows can only ask for an IPv4 ping not to be cut up, so an IPv6 one would prove nothing.
  if (!f.six) list.push({ name: "Biggest ping, on Windows", value: `ping -f -l ${f.ping} example.com`, more: `-f means "do not cut it up". One byte more should fail.` });
  list.push({ name: "Biggest ping, on Linux", value: `ping ${f.six ? "-6 " : ""}-M do -s ${f.ping} example.com`, more: `${commas(f.ping)} bytes, ${f.six ? 40 : 20} for IP and 8 for ICMP make ${commas(f.inner)}.${f.six ? " Windows cannot run this test over IPv6." : ""}` });
  return list;
};
export const explain = (f) => {
  const outer = f.parts.filter((p) => p.id === "tunnel"), ip = f.six ? 40 : 20, name = TUNNELS[f.tunnel].name; const steps = [{ show: "all", text: `The line carries packets of up to ${commas(f.mtu)} bytes. That is its MTU, and it counts everything from the IP header on.` }];
  if (outer.length) steps.push({ show: "tunnel", text: `${name} needs ${outer.map((p) => p.bytes).join(" + ")} = ${commas(f.mtu - f.inner)} bytes for itself. ${commas(f.mtu)} − ${commas(f.mtu - f.inner)} leaves ${commas(f.inner)} for the packet inside.` });
  steps.push({ show: "own", text: `The packet's own headers are next: ${ip} for IPv${f.six ? 6 : 4} and 20 for TCP.` }, { show: "room", text: `${commas(f.inner)} − ${ip} − 20 = ${commas(f.room)} bytes for your data in each packet.` });
  steps.push({ show: "message", text: f.count === 1 ? `Your ${commas(f.size)} byte${f.size === 1 ? " fits" : "s fit"} in one packet, with ${f.over} bytes of headers. ${f.size < f.over ? "Most of what is sent is headers, which is why many small messages cost more than one big one." : ""}`.trim() : `${commas(f.size)} ÷ ${commas(f.room)} means ${commas(f.count)} packets. ${f.last === f.room ? "They are all full." : `The last one holds ${commas(f.last)}.`}` });
  if (f.short) steps.push({ show: "tunnel", watch: true, text: `IPv6 needs at least 1,280 bytes, and this tunnel only has room for ${commas(f.inner)}. It will not work.` });
  return steps;
};
