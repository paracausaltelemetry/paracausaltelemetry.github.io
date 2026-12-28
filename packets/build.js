// Packets (/packets/): makes real packets, byte by byte, with every length and
// checksum worked out. No page and no network, so the tests can check each one.
// Every address is one set aside for examples (RFC 5737, RFC 3849 and RFC 9542).
const u16 = (n) => [n >> 8 & 255, n & 255], u24 = (n) => [n >> 16 & 255, ...u16(n)], u32 = (n) => [...u16(n >>> 16), ...u16(n)];
export const ascii = (text) => [...new TextEncoder().encode(text)];
const mac = (text) => text.split(":").map((part) => parseInt(part, 16));
const ip4 = (text) => text.split(".").map(Number);
const ip6 = (text) => { const [left, right] = text.split("::"); const words = (part) => (part ? part.split(":").map((word) => parseInt(word, 16)) : []); const a = words(left), b = words(right); return [...a, ...Array(text.includes("::") ? 8 - a.length - b.length : 0).fill(0), ...b].flatMap(u16); };
const address = (text) => (text.includes(":") ? ip6(text) : ip4(text));

// RFC 1071: add up the 16-bit words, fold the carries back in, turn every bit over.
export const checksum = (bytes) => { let sum = 0; for (let i = 0; i < bytes.length; i += 2) sum += (bytes[i] << 8) + (bytes[i + 1] ?? 0); while (sum > 0xffff) sum = (sum & 0xffff) + (sum >>> 16); return ~sum & 0xffff; };
// The check at the end of an Ethernet frame: CRC-32, sent lowest byte first.
export const frameCheck = (bytes) => { let crc = ~0; for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0); } crc = ~crc >>> 0; return [crc & 255, crc >>> 8 & 255, crc >>> 16 & 255, crc >>> 24]; };
// TCP, UDP and ICMPv6 also add up the addresses, so a packet sent to the wrong place fails.
const pseudo = (from, to, proto, length) => (from.includes(":") ? [...ip6(from), ...ip6(to), ...u32(length), 0, 0, 0, proto] : [...ip4(from), ...ip4(to), 0, proto, ...u16(length)]);
const sealed = (bytes, at, ahead = []) => { const out = [...bytes]; const sum = checksum([...ahead, ...bytes]); out.splice(at, 2, ...u16(sum)); return out; };
// Encrypted bytes look like noise. These are noise: the same each time, and nobody's secret.
export const noise = (length, seed = 7) => { let x = seed * 2654435761 >>> 0; return Array.from({ length }, () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x >>> 11 & 255; }); };

export const ETHERTYPE = { ip: 0x0800, arp: 0x0806, vlan: 0x8100, ipv6: 0x86dd, pppoe: 0x8864 };
export const ethernet = ({ to, from, type, vlan }, inside) => { const frame = [...mac(to), ...mac(from), ...(vlan ? [...u16(ETHERTYPE.vlan), ...u16(vlan)] : []), ...u16(type), ...inside]; return [...frame, ...Array(Math.max(0, 60 - frame.length)).fill(0)]; };
export const arp = ({ op = 1, fromMac, fromIp, toMac = "00:00:00:00:00:00", toIp }) => [...u16(1), ...u16(0x0800), 6, 4, ...u16(op), ...mac(fromMac), ...ip4(fromIp), ...mac(toMac), ...ip4(toIp)];
export const ipv4 = ({ from, to, proto, ttl = 64, id = 0, df = true }, inside) => [...sealed([0x45, 0, ...u16(20 + inside.length), ...u16(id), df ? 0x40 : 0, 0, ttl, proto, 0, 0, ...ip4(from), ...ip4(to)], 10), ...inside];
export const ipv6 = ({ from, to, next, hops = 64, flow = 0 }, inside) => [...u32((0x60000000 | flow) >>> 0), ...u16(inside.length), next, hops, ...ip6(from), ...ip6(to), ...inside];
export const FLAGS = { fin: 1, syn: 2, rst: 4, psh: 8, ack: 16, urg: 32, ece: 64, cwr: 128 };
export const tcp = ({ from, to, ends, seq, ack = 0, flags, window = 502, options = [] }, inside = []) => { const head = [...u16(from), ...u16(to), ...u32(seq), ...u32(ack), (20 + options.length) / 4 << 4, flags.reduce((sum, name) => sum | FLAGS[name], 0), ...u16(window), 0, 0, 0, 0, ...options]; const all = [...head, ...inside]; return sealed(all, 16, pseudo(...ends, 6, all.length)); };
export const udp = ({ from, to, ends, check = true }, inside) => { const all = [...u16(from), ...u16(to), ...u16(8 + inside.length), 0, 0, ...inside]; return check ? sealed(all, 6, pseudo(...ends, 17, all.length)) : all; };
export const ping = ({ type = 8, id, seq }, inside) => sealed([type, 0, 0, 0, ...u16(id), ...u16(seq), ...inside], 2);
export const wireguard = ({ receiver, counter }, packet) => { const padded = Math.ceil(packet.length / 16) * 16; return [4, 0, 0, 0, ...u32(receiver).reverse(), ...u32(counter).reverse(), 0, 0, 0, 0, ...noise(padded + 16, counter)]; };
export const vxlan = ({ vni }, frame) => [8, 0, 0, 0, ...u24(vni), 0, ...frame];

const names = (name) => [...name.split(".").flatMap((label) => [label.length, ...ascii(label)]), 0];
export const question = ({ id, name, type = 1 }) => [...u16(id), 0x01, 0x00, ...u16(1), 0, 0, 0, 0, 0, 0, ...names(name), ...u16(type), ...u16(1)];
export const reply = ({ id, name, ip, ttl }) => [...u16(id), 0x81, 0x80, ...u16(1), ...u16(1), 0, 0, 0, 0, ...names(name), ...u16(1), ...u16(1), 0xc0, 12, ...u16(1), ...u16(1), ...u32(ttl), ...u16(4), ...ip4(ip)];
export const record = (type, version, body) => [type, ...u16(version), ...u16(body.length), ...body];
// The first message of TLS 1.3. The name of the site is in it, for anyone to read.
export const hello = (name) => {
  const part = (type, body) => [...u16(type), ...u16(body.length), ...body]; const list = (body) => [...u16(body.length), ...body];
  const parts = [part(0, list([0, ...list(ascii(name))])), part(10, list([...u16(0x001d), ...u16(0x0017)])), part(13, list([0x0403, 0x0804, 0x0401].flatMap(u16))), part(43, [2, ...u16(0x0304)]), part(51, list([...u16(0x001d), ...list(noise(32, 3))]))].flat();
  const body = [...u16(0x0303), ...noise(32, 1), 32, ...noise(32, 2), ...list([0x1301, 0x1302, 0x1303].flatMap(u16)), 1, 0, ...list(parts)];
  return record(22, 0x0301, [1, ...u24(body.length), ...body]);
};

/* ---------- who is who in the examples ---------- */
export const WHO = {
  laptop: { mac: "00:00:5e:00:53:17", ip: "192.168.1.23", ip6: "2001:db8:1::23", tunnel: "10.8.0.2" }, router: { mac: "00:00:5e:00:53:01", ip: "192.168.1.1", out: "203.0.113.9", outMac: "00:00:5e:00:53:a1" }, isp: { mac: "00:00:5e:00:53:a2" }, edge: { mac: "00:00:5e:00:53:c1" },
  site: { mac: "00:00:5e:00:53:c7", ip: "198.51.100.7", ip6: "2001:db8:2::7", name: "www.example.com" }, resolver: { mac: "00:00:5e:00:53:d5", ip: "192.0.2.53" }, vpn: { mac: "00:00:5e:00:53:e8", ip: "192.0.2.80", outMac: "00:00:5e:00:53:e9" }
};
export const REQUEST = `GET / HTTP/1.1\r\nHost: ${WHO.site.name}\r\nUser-Agent: example\r\n\r\n`;
const PING = ascii("abcdefghijklmnopqrstuvwabcdefghi"); // what Windows puts in a ping
const { laptop, router, site, resolver, vpn } = WHO;
const local = (inside, type = ETHERTYPE.ip, vlan) => ethernet({ to: router.mac, from: laptop.mac, type, vlan }, inside);
const OPTIONS = [2, 4, ...u16(1460), 4, 2, 8, 10, ...u32(2840117), ...u32(0), 1, 3, 3, 7];
const syn = (ends, mss = 1460) => tcp({ from: 51514, to: 443, ends, seq: 1193046471, flags: ["syn"], window: 64240, options: [2, 4, ...u16(mss), ...OPTIONS.slice(4)] });
const http = (from, to, inside, extra = {}) => ipv4({ from, to, proto: 6, id: 0x1c46, ...extra }, tcp({ from: 51514, to: 80, ends: [from, to], seq: 1193046472, ack: 3221225473, flags: ["psh", "ack"] }, inside));

// `look` is the part that each one is here to show, so the page opens there.
export const EXAMPLES = [
  { id: "syn", look: ["tcp", "SYN flag"], name: "Opening a connection", bytes: local(ipv4({ from: laptop.ip, to: site.ip, proto: 6, id: 0x1c45 }, syn([laptop.ip, site.ip]))) },
  { id: "http", look: ["http", "First line"], name: "A web request", bytes: local(http(laptop.ip, site.ip, ascii(REQUEST))) },
  { id: "hello", look: ["tls", "Server name"], name: "Hello to a secure site", bytes: local(ipv4({ from: laptop.ip, to: site.ip, proto: 6, id: 0x1c47 }, tcp({ from: 51514, to: 443, ends: [laptop.ip, site.ip], seq: 1193046472, ack: 3221225473, flags: ["psh", "ack"] }, hello(site.name)))) },
  { id: "dns", look: ["dns", "Name"], name: "A name lookup", bytes: local(ipv4({ from: laptop.ip, to: resolver.ip, proto: 17, id: 0x5d21 }, udp({ from: 53124, to: 53, ends: [laptop.ip, resolver.ip] }, question({ id: 0x8f3a, name: site.name })))) },
  { id: "answer", look: ["dns", "Address"], name: "And its answer", bytes: ethernet({ to: laptop.mac, from: router.mac, type: ETHERTYPE.ip }, ipv4({ from: resolver.ip, to: laptop.ip, proto: 17, id: 0x11d0, ttl: 57 }, udp({ from: 53, to: 53124, ends: [resolver.ip, laptop.ip] }, reply({ id: 0x8f3a, name: site.name, ip: site.ip, ttl: 300 })))) },
  { id: "ping", look: ["icmp", "Type"], name: "A ping", bytes: local(ipv4({ from: laptop.ip, to: site.ip, proto: 1, id: 0x2a10, ttl: 128, df: false }, ping({ id: 1, seq: 9 }, PING))) },
  { id: "arp", look: ["arp", "Target's IP"], name: "Who has this address?", bytes: ethernet({ to: "ff:ff:ff:ff:ff:ff", from: laptop.mac, type: ETHERTYPE.arp }, arp({ fromMac: laptop.mac, fromIp: laptop.ip, toIp: router.ip })) },
  { id: "ipv6", look: ["ipv6", "Destination address"], name: "The same over IPv6", bytes: local(ipv6({ from: laptop.ip6, to: site.ip6, next: 6, flow: 0x4d2c1 }, syn([laptop.ip6, site.ip6], 1440)), ETHERTYPE.ipv6) },
  { id: "vlan", look: ["vlan", "VLAN ID"], name: "With a VLAN tag", bytes: local(ipv4({ from: laptop.ip, to: site.ip, proto: 1, id: 0x2a11, ttl: 128, df: false }, ping({ id: 1, seq: 10 }, PING)), ETHERTYPE.ip, 20) },
  { id: "vpn", look: ["wireguard", "Counter"], name: "Inside a VPN", bytes: local(ipv4({ from: laptop.ip, to: vpn.ip, proto: 17, id: 0x90b2 }, udp({ from: 51820, to: 51820, ends: [laptop.ip, vpn.ip] }, wireguard({ receiver: 0x6b8b4567, counter: 41 }, http(laptop.tunnel, site.ip, ascii(REQUEST)))))) },
  { id: "vxlan", look: ["vxlan", "Network"], name: "A network in a network", bytes: ethernet({ to: "00:00:5e:00:53:f2", from: "00:00:5e:00:53:f1", type: ETHERTYPE.ip }, ipv4({ from: "10.0.0.11", to: "10.0.0.12", proto: 17, id: 0x77a0 }, udp({ from: 49732, to: 4789, ends: ["10.0.0.11", "10.0.0.12"], check: false }, vxlan({ vni: 5001 }, ethernet({ to: "00:00:5e:00:53:32", from: "00:00:5e:00:53:31", type: ETHERTYPE.ip }, ipv4({ from: "192.168.50.5", to: "192.168.50.6", proto: 1, id: 0x0102, df: false }, ping({ id: 7, seq: 1 }, PING))))))) }
];
export { address, OPTIONS };
