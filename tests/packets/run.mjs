import { crc32 } from "node:zlib";
import { EXAMPLES, REQUEST, WHO, checksum, frameCheck, hello, ipv4, tcp } from "../../packets/build.js";
import { MOST, Misread, bitsOf, pairs, read, rows, startOf, unpaste } from "../../packets/read.js";
import { PLACES, ROWS, journey, readers } from "../../packets/journey.js";
import { GREATEST, LEAST, TUNNELS, Unfit, answers, explain, fit, share } from "../../packets/fit.js";

/* Packets (/packets/): the packets it makes, how it reads them back, the journey and
   the sizes. Run `node tests/packets/run.mjs`. */
let checks = 0; const failures = [];
const ok = (good, what) => { checks += 1; if (!good) failures.push(what); };
const same = (got, want, what) => ok(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
const refuses = (run, words, what) => { try { run(); ok(false, `${what} was allowed`); } catch (error) { ok((error instanceof Misread || error instanceof Unfit) && words.test(error.message), `${what}: ${error.message}`); } };
const example = (id) => EXAMPLES.find((e) => e.id === id); const field = (doc, layer, name) => doc.layers.find((l) => l.id === layer).fields.find((f) => f.name === name);
const words = (text, what) => { ok(!/[—–]/.test(text), `${what} has a long dash: ${text}`); ok(!/undefined|NaN|null|\[object/.test(text), `${what} reads "${text}"`); };

/* ---------- sums that others have published ---------- */
same(checksum([0x45, 0, 0, 0x73, 0, 0, 0x40, 0, 0x40, 0x11, 0, 0, 0xc0, 0xa8, 0, 1, 0xc0, 0xa8, 0, 0xc7]), 0xb861, "a well-known IPv4 header checksum");
same(checksum([0, 1, 0xf2, 3, 0xf4, 0xf5, 0xf6, 0xf7]), 0x220d, "the example in RFC 1071");
for (const e of EXAMPLES) same(Buffer.from(frameCheck(e.bytes)).readUInt32LE(), crc32(Buffer.from(e.bytes)), `the frame check on ${e.id}`);

/* ---------- a small copy of tcpdump, to run its filters on the bytes ---------- */
const base = (doc, word) => ({ ether: 0, arp: doc.layers.find((l) => l.id === "arp")?.at, ip: doc.layers.find((l) => l.id === "ip")?.at, ip6: doc.layers.find((l) => l.id === "ipv6")?.at, tcp: doc.layers.find((l) => l.id === "tcp")?.at, udp: doc.layers.find((l) => l.id === "udp")?.at, icmp: doc.layers.find((l) => l.id === "icmp")?.at })[word];
const dumps = (doc, filter) => { const m = /^(\w+)\[(\d+)(?::(\d))?\](?: & (0x[0-9a-f]+))? (=|!=) (\S+)$/.exec(filter); if (!m) return null; let n = 0; for (let i = 0; i < Number(m[3] ?? 1); i++) n = n * 256 + doc.bytes[base(doc, m[1]) + Number(m[2]) + i]; if (m[4]) n = Number(BigInt(n) & BigInt(m[4])); return m[5] === "=" ? n === Number(m[6]) : n !== Number(m[6]); };

for (const e of EXAMPLES) {
  const doc = read(e.bytes, { made: true }); let at = 0; same(doc.note, "", `${e.id} is read to the end`); ok(doc.layers.find((l) => l.id === e.look[0])?.fields.some((f) => f.name === e.look[1]), `${e.id} has no ${e.look.join(", ")}`);
  const flat = doc.layers.flatMap((l) => l.fields.map((f) => ({ ...f, layer: l }))).sort((a, b) => a.from - b.from);
  for (const f of flat) {
    const name = `${e.id}, ${f.layer.name}, ${f.name}`; ok(f.from === at, `${name} starts at bit ${f.from}, not ${at}`); at = f.from + f.bits; ok(f.about.length > 5, `${name} is not explained`); words(`${f.name} ${f.shown} ${f.about} ${f.ws ?? ""}`, name);
    if (f.bits <= 32 && f.value !== null) { let n = 0n; for (let b = f.from; b < f.from + f.bits; b++) n = n * 2n + BigInt(doc.bytes[b >> 3] >> (7 - b % 8) & 1); same(f.value, Number(n), `${name}, read one bit at a time`); }
    if (f.dump) { const found = dumps(doc, f.dump); if (found === null) ok(/^(ether (src|dst) ([0-9a-f]{2}:){5}[0-9a-f]{2}|(src|dst) (host [0-9a-f.:]+|port \d+))$/.test(f.dump) && f.dump.endsWith(String(f.value ?? f.shown)), `${name}: ${f.dump}`); else ok(found, `${name}: tcpdump would not find it with ${f.dump}`); }
    if (f.ws) ok(/^[a-z0-9_.]+ == ("[^"]*"|\S+)$/.test(f.ws), `${name}: ${f.ws}`);
    if (f.bits < 8) ok(f.short.length <= 14, `${name} has no short name`);
  }
  ok(at === e.bytes.length * 8, `${e.id}: ${at} bits explained out of ${e.bytes.length * 8}`);
  for (const l of doc.layers) { if ("good" in l) ok(l.good, `${e.id}: the ${l.name} checksum is wrong`); words(`${l.what} ${l.line}`, `${e.id}, ${l.name}`); ok(l.line, `${e.id}: ${l.name} has no summary`); for (const row of rows(l)) if (l.wide) ok(row.length === 1 || row.reduce((n, f) => n + f.bits, 0) <= l.wide, `${e.id}: a row of ${l.name} is too long`); }
  // One changed bit is always noticed, wherever it lands in the parts that checksums cover.
  const ip = doc.layers.find((l) => l.id === "ip"); if (ip) { const bad = [...e.bytes]; bad[ip.at + 13] ^= 4; ok(read(bad).layers.find((l) => l.id === "ip").good === false, `${e.id}: a changed address was not noticed`); }
  // The same packet cut short never breaks the page.
  for (let n = 1; n < e.bytes.length; n++) try { read(e.bytes.slice(0, n)); checks += 1; } catch (error) { ok(error instanceof Misread, `${e.id} cut to ${n} bytes: ${error.stack}`); }
}
const layers = (id) => read(example(id).bytes, { made: true }).layers.map((l) => l.name).join(" ");
same(layers("syn"), "Ethernet IPv4 TCP", "opening a connection"); same(layers("http"), "Ethernet IPv4 TCP HTTP", "a web request"); same(layers("hello"), "Ethernet IPv4 TCP TLS", "hello"); same(layers("dns"), "Ethernet IPv4 UDP DNS", "a lookup"); same(layers("ping"), "Ethernet IPv4 ICMP Data", "a ping"); same(layers("arp"), "Ethernet ARP", "ARP"); same(layers("ipv6"), "Ethernet IPv6 TCP", "IPv6"); same(layers("vlan"), "Ethernet VLAN tag IPv4 ICMP Data", "a VLAN"); same(layers("vpn"), "Ethernet IPv4 UDP WireGuard Sealed", "a VPN"); same(layers("vxlan"), "Ethernet IPv4 UDP VXLAN Ethernet IPv4 ICMP Data", "VXLAN");
{
  const doc = read(example("syn").bytes); same(field(doc, "tcp", "SYN flag").value, 1, "SYN"); same(field(doc, "tcp", "ACK flag").value, 0, "ACK"); same(field(doc, "ip", "Time to live (TTL)").value, 64, "TTL"); same(field(doc, "ip", "Header length").ws, "ip.hdr_len == 20", "header length"); same(field(doc, "tcp", "Option: largest piece").shown, "1,460", "MSS"); same(field(doc, "ip", "Don't fragment").dump, "ip[6] & 0x40 != 0", "the DF filter");
  same(field(read(example("ipv6").bytes), "ipv6", "Destination address").shown, "2001:db8:2::7", "an IPv6 address, written short"); same(field(read(example("hello").bytes), "tls", "Server name").shown, WHO.site.name, "the name in the hello"); same(field(read(example("dns").bytes), "dns", "Name").shown, WHO.site.name, "the name looked up"); same(field(read(example("answer").bytes), "dns", "Address").shown, WHO.site.ip, "the answer"); same(field(read(example("vlan").bytes), "vlan", "VLAN ID").value, 20, "the VLAN"); same(field(read(example("vxlan").bytes), "vxlan", "Network").value, 5001, "the VXLAN network"); same(field(read(example("vpn").bytes), "wireguard", "Counter").shown, "41", "a number written lowest byte first");
  same(field(read(example("arp").bytes), "ethernet", "Padding").shown, "18 bytes", "a short frame is filled up"); same(example("arp").bytes.length, 60, "the least a frame can be");
  same(bitsOf(doc, field(doc, "ip", "Header length")), [{ byte: 14, hex: "45", bits: [["0", false], ["1", false], ["0", false], ["0", false], ["0", true], ["1", true], ["0", true], ["1", true]] }], "the bits behind a small field"); same(bitsOf(doc, field(doc, "ip", "Source address")), null, "a field of whole bytes");
  ok(hello("a.example").length > 100, "a hello for another name");
}

{ // A DNS name can say "as before" and point back. One that points at itself must not go round for ever.
  const loop = [...example("answer").bytes], at = read(loop).layers.at(-1).at; loop[at + 34] = 33; const doc = read(loop); ok(/never ends/.test(doc.note) && doc.layers.length === 4, `a name that points at itself: ${doc.note}`);
}

/* ---------- pasting ---------- */
const http = example("http").bytes, bare = http.slice(14); const hexed = (bytes) => pairs(bytes).join(""); const text = (bytes) => bytes.map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : ".")).join("");
const lines = (bytes, make) => Array.from({ length: Math.ceil(bytes.length / 16) }, (_, i) => make(bytes.slice(i * 16, i * 16 + 16), i * 16)).join("\n"); const fours = (b) => hexed(b).match(/.{1,4}/g).join(" ");
const PASTES = {
  "plain hex": hexed(http), "hex with spaces": pairs(http).join(" "), "hex with colons": pairs(http).join(":"), "0x before each": pairs(http).map((p) => `0x${p}`).join(", "), "\\x before each": pairs(http).map((p) => `\\x${p}`).join(""), "capitals": hexed(http).toUpperCase(),
  "tcpdump -xx": `12:00:01.000001 IP 192.168.1.23.51514 > 198.51.100.7.80: Flags [P.], length 62\n${lines(http, (b, at) => `\t0x${at.toString(16).padStart(4, "0")}:  ${fours(b)}`)}`, "tcpdump -XX": lines(http, (b, at) => `\t0x${at.toString(16).padStart(4, "0")}:  ${fours(b).padEnd(39)}  ${text(b)}`),
  "Wireshark": lines(http, (b, at) => `${at.toString(16).padStart(4, "0")}   ${pairs(b).join(" ").padEnd(47)}   ${text(b)}`), "Wireshark, with a gap in the middle": lines(http, (b, at) => `${at.toString(16).padStart(4, "0")}  ${pairs(b.slice(0, 8)).join(" ")}  ${pairs(b.slice(8)).join(" ")}   ${text(b)}`),
  "hexdump -C": `${lines(http, (b, at) => `${at.toString(16).padStart(8, "0")}  ${pairs(b.slice(0, 8)).join(" ")}  ${pairs(b.slice(8)).join(" ").padEnd(23)}  |${text(b)}|`)}\n${http.length.toString(16).padStart(8, "0")}`, "xxd": lines(http, (b, at) => `${at.toString(16).padStart(8, "0")}: ${fours(b).padEnd(39)}  ${text(b)}`)
};
for (const [name, paste] of Object.entries(PASTES)) try { same(hexed(unpaste(paste)), hexed(http), `pasted as ${name}`); } catch (error) { ok(false, `pasted as ${name}: ${error.message}`); }
for (const e of EXAMPLES) { same(unpaste(lines(e.bytes, (b, at) => `${at.toString(16).padStart(4, "0")}   ${pairs(b).join(" ").padEnd(47)}   ${text(b)}`)), e.bytes, `${e.id}, copied from Wireshark`); same(startOf(e.bytes), "ethernet", `${e.id} begins with Ethernet`); }
same(startOf(bare), "ipv4", "tcpdump -x leaves the frame out"); same(startOf(example("ipv6").bytes.slice(14)), "ipv6", "and for IPv6"); same(read(bare, { start: startOf(bare) }).layers.map((l) => l.name), ["IPv4", "TCP", "HTTP"], "a packet with no frame");
refuses(() => unpaste(""), /Paste some bytes/, "nothing"); refuses(() => unpaste("hello there, this is not a packet at all"), /not a hex digit/, "words"); refuses(() => unpaste("45 00 00"), /too short/, "three bytes"); refuses(() => unpaste("4".repeat(61)), /half a byte/, "half a byte"); refuses(() => unpaste("00".repeat(MOST + 1)), /bigger than one packet/, "far too much"); refuses(() => startOf(Array(60).fill(0xff)), /does not begin like/, "all ones");
// Whatever is pasted, the reader either reads it or says why not.
let seed = 99; const chance = (n) => { seed = seed * 1103515245 + 12345 >>> 0; return Math.floor(seed / 2 ** 32 * n); };
for (let i = 0; i < 6000; i++) { const from = [...EXAMPLES[chance(EXAMPLES.length)].bytes]; for (let k = 0; k < 1 + chance(6); k++) from[chance(from.length)] = chance(256); try { const doc = read(from); for (const l of doc.layers) for (const f of l.fields) if (/undefined|NaN/.test(`${f.shown}${f.about}${f.ws}${f.dump}`)) ok(false, `a damaged packet reads ${JSON.stringify(f)}`); checks += 1; } catch (error) { ok(error instanceof Misread, `a damaged packet: ${error.stack}\n${hexed(from)}`); } }
for (const start of ["ethernet", "ipv4", "ipv6"]) for (let i = 0; i < 1500; i++) { const from = Array.from({ length: 20 + chance(120) }, () => chance(256)); if (start === "ipv4") from[0] = 0x45; try { read(from, { start }); checks += 1; } catch (error) { ok(error instanceof Misread, `random bytes: ${error.stack}`); } }

/* ---------- the journey ---------- */
for (const https of [false, true]) for (const tunnel of [false, true]) {
  const stops = journey({ https, tunnel }), name = `the journey${https ? " over HTTPS" : ""}${tunnel ? " and a VPN" : ""}`; const first = stops[0], last = stops.at(-1);
  same(new TextDecoder().decode(Uint8Array.from(first.bytes)), REQUEST, `${name} starts with the request`); same(last.bytes, first.bytes, `${name} ends with the same bytes`); same(stops.length, 11 + (https ? 2 : 0) + (tunnel ? 8 : 0), `${name}: how many stops`);
  for (const [i, stop] of stops.entries()) {
    words(`${stop.title} ${stop.words}`, `${name}, stop ${i}`); ok(PLACES[stop.place] && ROWS[stop.row], `${name}, stop ${i} is nowhere`); ok(!stop.title.endsWith(".") && stop.words.endsWith("."), `${name}, stop ${i}: ${stop.title}`); ok(stop.words.length <= 235, `${name}, stop ${i} says too much (${stop.words.length})`);
    same(stop.parts.reduce((n, p) => n + p.size, 0) + stop.check, stop.total, `${name}, stop ${i}: the parts add up`); const before = stops[i - 1]; if (!before) continue;
    if (stop.act === "add") { ok(stop.parts[0].fresh, `${name}, stop ${i} adds nothing`); if (stop.row === "wireguard") ok(stop.parts.length === 2 && stop.parts[1].id === "sealed", "the VPN seals all of it"); }
    if (stop.act === "open") ok(stop.bytes.length < before.bytes.length, `${name}, stop ${i} takes nothing off`); if (stop.act === "pass") same(stop.bytes, before.bytes, "a switch changes nothing");
    if (stop.act === "swap") { const ttl = stop.parts.find((p) => p.id === "ip").facts.find((f) => f.label === "TTL"); same(Number(ttl.was) - Number(ttl.value), 1, `${name}, stop ${i} takes one off the TTL`); ok(stop.bytes.length === before.bytes.length || stop.place === "vpn", `${name}, stop ${i} keeps its size`); }
    for (const l of read(stop.bytes, { start: stop.start, made: true }).layers) if ("good" in l && stop.start !== "tcp") ok(l.good, `${name}, stop ${i}: the ${l.name} checksum is wrong`);
  }
  const table = readers({ https, tunnel }), sees = Object.fromEntries(table.map((r) => [r.place, r])); same(table.length, tunnel ? 5 : 3, `${name}: who is on the way`);
  same(sees.switch.message, !https && !tunnel, `${name}: can your network read it?`); same(sees.net.message, !https && !tunnel, `${name}: can your provider read it?`); same(sees.site.message, true, `${name}: the web site can always read it`); same(sees.net.to, tunnel ? WHO.vpn.ip : WHO.site.ip, `${name}: where your provider thinks it is going`); same(sees.site.from, tunnel ? WHO.vpn.ip : WHO.router.out, `${name}: who the web site thinks it is from`); if (tunnel) { same(sees.vpn.message, !https, `${name}: can the VPN read it?`); same(sees.beyond.message, !https, `${name}: after the VPN`); }
}

/* ---------- what fits ---------- */
const room = (options) => { const f = fit(options); return [f.inner, f.room, f.ping]; };
same(room({}), [1500, 1460, 1472], "plain Ethernet"); same(room({ six: true }), [1500, 1440, 1452], "over IPv6"); same(room({ mtu: 1492 }), [1492, 1452, 1464], "PPPoE"); same(room({ tunnel: "wireguard" }), [1440, 1400, 1412], "WireGuard over IPv4"); same(room({ tunnel: "wireguard", six: true })[0], 1420, "WireGuard over IPv6, as wg-quick has it"); same(room({ tunnel: "vxlan" })[0], 1450, "VXLAN"); same(room({ tunnel: "gre" })[0], 1476, "GRE"); same(room({ tunnel: "ipsec" })[0], 1446, "IPsec with AES-GCM");
for (const tunnel of Object.keys(TUNNELS)) for (const six of [false, true]) for (let mtu = six ? 1280 : LEAST; mtu <= GREATEST; mtu += 37) for (const size of [1, 1460, 1461, 4000, 123456]) {
  const f = fit({ mtu, six, tunnel, size }), name = `${tunnel}, ${mtu}, ${six ? "IPv6" : "IPv4"}, ${size}`; checks += 1; const parts = f.parts.reduce((n, p) => n + p.bytes, 0);
  if (parts + f.room !== mtu || f.room <= 0) ok(false, `${name}: the parts do not fill the packet`); if ((f.count - 1) * f.room + f.last !== size || f.last < 1 || f.last > f.room) ok(false, `${name}: the message is not all there`); if (tunnel === "ipsec" && (f.inner + 2) % 4) ok(false, `${name}: ESP does not end on four bytes`);
  if (size === 4000 && mtu % 5 === 0) for (const line of [...explain(f).map((s) => s.text), ...answers(f).flatMap((a) => [a.value, a.more])]) words(line, name);
}
same(share(1460, 1518), "96.2%", "a share"); same(share(1, 1), "100%", "all of it"); same(share(1, 91), "1.1%", "hardly any"); same(share(100, 100.01), "100%", "very nearly all of it"); ok(explain(fit({ mtu: 1280, six: true, tunnel: "wireguard" })).at(-1).watch, "a tunnel too small for IPv6 is pointed out"); ok(!answers(fit({ six: true })).some((a) => /Windows$/.test(a.name)), "no Windows ping for IPv6");
refuses(() => fit({ mtu: 100 }), /from 576/, "a tiny line"); refuses(() => fit({ mtu: 1000, six: true }), /1,280/, "IPv6 on a small line"); refuses(() => fit({ mtu: 1500.5 }), /number of bytes/, "half a byte"); refuses(() => fit({ size: 0 }), /from 1 up/, "an empty message"); refuses(() => fit({ size: NaN }), /from 1 up/, "words for a size");
{ const p = tcp({ from: 1, to: 2, ends: ["192.0.2.1", "192.0.2.2"], seq: 1, flags: ["syn"] }); ok(read(ipv4({ from: "192.0.2.9", to: "192.0.2.2", proto: 6 }, p), { start: "ipv4" }).layers[1].good === false, "a packet that arrives with another address fails its check"); }

console.log(`Packets: ${checks} checks, ${failures.length} failures`);
for (const failure of failures.slice(0, 40)) console.log(` - ${failure}`);
if (failures.length) process.exit(1);
