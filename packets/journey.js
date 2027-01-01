// Packets (/packets/): follows one message from a laptop to a web site. Every stop
// has the real bytes at that point, so the page only ever draws what is in them.
import { ETHERTYPE, REQUEST, WHO, ascii, ethernet, ipv4, noise, record, tcp, udp, wireguard } from "./build.js?v=pk10";
import { commas, read } from "./read.js?v=pk10";

const { laptop, router, isp, edge, site, vpn } = WHO;
export const PLACES = { laptop: "Laptop", switch: "Switch", router: "Router", net: "Internet", vpn: "VPN server", beyond: "Internet", site: "Web site" };
export const ROWS = { message: "Message", tls: "TLS", tcp: "TCP", ip: "IP", wireguard: "WireGuard", udp: "UDP", outer: "Outer IP", link: "Ethernet" };
const OWNER = { [laptop.ip]: "the laptop", [laptop.tunnel]: "the laptop, inside the VPN", [router.ip]: "the router", [router.out]: "the home router", [site.ip]: "the web site", [vpn.ip]: "the VPN server", [laptop.mac]: "the laptop", [router.mac]: "the router", [router.outMac]: "the router", [isp.mac]: "the next router", [edge.mac]: "the last router", [site.mac]: "the web site", [vpn.mac]: "the VPN server", [vpn.outMac]: "the VPN server", "00:00:5e:00:53:f3": "the next router" };
export const ownerOf = (value) => OWNER[value] ?? null;

/* ---------- the packet on each stretch of the way ---------- */
const frames = ({ https, tunnel }) => {
  const port = https ? 443 : 80; const plain = ascii(REQUEST);
  // TLS 1.3 adds one byte that says what is inside and sixteen that prove nobody has changed it.
  const inside = https ? record(23, 0x0303, noise(plain.length + 17, 5)) : plain;
  const inner = (from, ttl, id = 0x1c46) => ipv4({ from, to: site.ip, proto: 6, id, ttl }, tcp({ from: 51514, to: port, ends: [from, site.ip], seq: 1193046472, ack: 3221225473, flags: ["psh", "ack"] }, inside));
  const wrap = (from, ttl) => ipv4({ from, to: vpn.ip, proto: 17, id: 0x90b2, ttl }, udp({ from: 51820, to: 51820, ends: [from, vpn.ip] }, wireguard({ receiver: 0x6b8b4567, counter: 41 }, inner(laptop.tunnel, 64))));
  const hop = (from, to, packet) => ethernet({ from, to, type: ETHERTYPE.ip }, packet);
  const packet = (from, ttl) => (tunnel ? wrap(from, ttl) : inner(from, ttl));
  return {
    plain, inside, own: inner(tunnel ? laptop.tunnel : laptop.ip, 64),
    home: hop(laptop.mac, router.mac, packet(laptop.ip, 64)), out: hop(router.outMac, isp.mac, packet(router.out, 63)), far: hop(edge.mac, tunnel ? vpn.mac : site.mac, packet(router.out, 62)),
    after: tunnel ? hop(vpn.outMac, "00:00:5e:00:53:f3", inner(vpn.ip, 63)) : null, last: tunnel ? hop(edge.mac, site.mac, inner(vpn.ip, 62)) : null
  };
};

/* ---------- the stops ---------- */
// `start` is the outermost layer still on, and `row` the one this stop is about.
export const journey = ({ https = false, tunnel = false } = {}) => {
  const f = frames({ https, tunnel }); const port = https ? 443 : 80; const stops = [];
  const stop = (place, row, act, bytes, start, title, words) => stops.push({ place, row, act, bytes, start, title, words });
  const cut = (bytes, layers) => { const doc = read(bytes, { made: true }); return bytes.slice(doc.layers[layers].at); };
  const inside = https ? "tls" : "message", size = f.plain.length;

  stop("laptop", "message", "make", f.plain, "message", "The browser writes a message", `This is all you asked for: ${size} bytes of plain text. Everything added from here on is there to get it delivered.`);
  if (https) stop("laptop", "tls", "add", f.inside, "tls", "TLS seals it", "The message is encrypted with a key that only the browser and the web site have. Nobody in between can read it, or change it without being noticed.");
  stop("laptop", "tcp", "add", f.own.slice(20), "tcp", "TCP says which program", `Port ${port} is the web server. The sequence number says where these bytes belong, so anything lost can be sent again and put back in order.`);
  stop("laptop", "ip", "add", f.own, "ipv4", "IP says which machine", tunnel ? "It is going to the web site, from the address that the VPN gave this laptop." : "It is going from this laptop to the web site. These two addresses are what every router on the way will read.");
  if (tunnel) {
    stop("laptop", "wireguard", "add", cut(f.home, 3), "wireguard", "The VPN seals the whole packet", "The addresses are now hidden as well as the message. Only the VPN server has the key.");
    stop("laptop", "udp", "add", cut(f.home, 2), "udp", "UDP carries the sealed packet", "To the network it is just some data for port 51820, where the VPN program listens.");
    stop("laptop", "outer", "add", cut(f.home, 1), "ipv4", "A second IP header goes on", "This one is addressed to the VPN server. As far as anyone on the way can tell, that is where the laptop is talking to.");
  }
  stop("laptop", "link", "add", f.home, "ethernet", "Ethernet says which machine is next", "The next stop is the router, so the frame is addressed to the router and not to the web site. A check goes on the end.");
  stop("switch", "link", "pass", f.home, "ethernet", "The switch passes it on", "It reads one thing, the hardware address the frame is for, and sends it out of the right socket. Nothing changes.");
  const outer = tunnel ? "outer" : "ip";
  stop("router", outer, "swap", f.out, "ethernet", "The router changes the envelope", "The old frame comes off, and a new one goes on for the next machine. The router also puts its own address in place of the laptop's (that is NAT), and takes one off the TTL.");
  stop("net", outer, "swap", f.far, "ethernet", "More routers hand it along", "Each one does the same: old frame off, one off the TTL, new frame on. They choose the way by the IP address alone. Two are drawn here as one, and there can be many more.");
  if (tunnel) {
    stop("vpn", "outer", "open", cut(f.far, 1), "ipv4", "The VPN server takes the outside off", "The frame and the outer IP address were for this machine. They have done their job.");
    stop("vpn", "udp", "open", cut(f.far, 2), "udp", "The port leads to the VPN program", "Port 51820 is the VPN's own, so that is who gets what is inside.");
    stop("vpn", "wireguard", "open", f.own, "ipv4", "It breaks the VPN's seal", `The laptop's own packet is back, just as it was. Whoever runs this server can now see where it is going${https ? ", but not the message, as TLS still seals that." : ", and can read the message."}`);
    stop("vpn", "ip", "swap", f.after, "ethernet", "It sends the packet on as its own", "It puts its own address in place of the laptop's, so the web site will answer here. From this point on, the VPN hides nothing.");
    stop("beyond", "ip", "swap", f.last, "ethernet", "More routers hand it along", `These routers see a packet from the VPN server to the web site${https ? ", with a sealed message." : ", and can read the message."} They cannot tell whose it is.`);
  }
  const end = tunnel ? f.last : f.far, at = (n) => cut(end, n);
  stop("site", "link", "open", at(1), "ipv4", "The frame comes off", "It is addressed to this machine, and its check adds up. The laptop did not make this frame: the last router did.");
  stop("site", "ip", "open", at(2), "tcp", "The IP header comes off", `The address is this machine's own. The answer will go back to ${tunnel ? "the VPN server" : "the home router"}, which is who this seems to be from.`);
  stop("site", "tcp", "open", at(3), inside, "TCP puts the bytes in order", `It checks that they arrived whole, says so to the sender, and hands them to the program on port ${port}.`);
  if (https) stop("site", "tls", "open", f.plain, "message", "TLS breaks the seal", "This is the first place since the laptop where the message can be read.");
  stop("site", "message", "done", f.plain, "message", "The message arrives", `The same ${size} bytes that the browser wrote. The answer goes back the same way, and this time the web site does the wrapping.`);
  return stops.map((one, i) => ({ ...one, ...show(one, stops[i - 1]), number: i }));
};

/* ---------- what is in the packet at a stop ---------- */
const FACTS = {
  ethernet: ["Source", "Destination"], ip: ["Source address", "Destination address", "Time to live (TTL)"], tcp: ["Source port", "Destination port", "Sequence number"], udp: ["Source port", "Destination port"], wireguard: ["Counter"], tls: ["Kind"], http: ["First line", "Host"], sealed: []
};
const LABEL = { Source: "from", Destination: "to", "Source address": "from", "Destination address": "to", "Time to live (TTL)": "TTL", "Source port": "from port", "Destination port": "to port", "Sequence number": "starts at byte", Counter: "number", Kind: "holds", "First line": "asks", Host: "of" };
const layersOf = ({ bytes, start }) => read(bytes, { start, made: true }).layers;
const show = (one, before) => {
  const was = before ? layersOf(before) : []; const key = (layers) => { const seen = {}; return layers.map((l) => { seen[l.id] = (seen[l.id] ?? 0) + 1; return `${l.id}-${layers.filter((o) => o.id === l.id).length - seen[l.id]}`; }); };
  const layers = layersOf(one), names = key(layers), old = Object.fromEntries(key(was).map((name, i) => [name, was[i]]));
  const parts = layers.map((l, i) => ({
    id: l.id, name: l.id === "sealed" ? "Sealed" : l.name, size: l.id === "sealed" ? l.end - l.at : l.size, fresh: !old[names[i]],
    facts: FACTS[l.id].map((name) => { const field = l.fields.find((f) => f.name === name); const value = name === "Sequence number" ? commas(field.value) : field.shown.replace(/^23 /, ""); const past = old[names[i]]?.fields.find((f) => f.name === name)?.shown; return { label: LABEL[name], value, who: ownerOf(field.shown), was: one.act === "swap" && past && past !== field.shown ? past : null }; })
  }));
  // The frame's check goes on the end, and cards keep it to themselves, so it is not in the bytes.
  const check = one.start === "ethernet" ? 4 : 0; return { parts, check, total: one.bytes.length + check };
};

/* ---------- who can read what ---------- */
// Worked out from the bytes themselves: whatever `read` cannot get at, nobody there can.
export const readers = ({ https = false, tunnel = false } = {}) => {
  const f = frames({ https, tunnel }); const look = (bytes, start = "ethernet") => { const layers = read(bytes, { start, made: true }).layers; const ip = layers.find((l) => l.id === "ip"); const value = (name) => ip.fields.find((x) => x.name === name).shown; return { from: value("Source address"), to: value("Destination address"), message: layers.some((l) => l.id === "http") }; };
  const list = [["Your own network", "switch", look(f.home)], ["Your internet provider", "net", look(f.out)]];
  if (tunnel) list.push(["Whoever runs the VPN", "vpn", { ...look(f.own, "ipv4"), from: look(f.far).from }], ["The internet after that", "beyond", look(f.after)]);
  list.push(["The web site", "site", { ...look(tunnel ? f.last : f.far), message: true }]);
  return list.map(([who, place, sees]) => ({ who, place, ...sees }));
};
// What the table comes to, in a sentence or two.
export const moral = ({ https = false, tunnel = false } = {}) => {
  if (https && tunnel) return "Two seals, for two jobs. The VPN hides where you are going from your own network and your provider. HTTPS hides the message from everyone but the web site, the VPN included.";
  if (tunnel) return "A VPN moves the people who can read this, and does not remove them. It hides the message from your network and your provider, and shows it to whoever runs the VPN server and everyone after that.";
  if (https) return "HTTPS seals the message and leaves the addresses in the open, as routers need them. The name of the web site is usually in the open too, in the first message of the connection. Newer browsers and sites can seal that as well (Encrypted Client Hello).";
  return "Nothing is sealed, so everyone on the way can read all of it, or change it. Switch on HTTPS to see what that stops.";
};
