// Checks Bitboard's sums against answers that are known: the examples printed in
// the standards, Node's own Buffer and Date, and every prefix worked out the slow
// way. Then that the page, its search entries and its links are right.
// Run: node tests/bitboard/run.mjs
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as m from "../../bitboard/model.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
let checks = 0, failures = 0;
const text = (value) => JSON.stringify(value, (_, v) => (typeof v === "bigint" ? `${v}n` : v));
const same = (what, got, want) => { checks += 1; if (text(got) !== text(want)) { failures += 1; console.error(`  FAIL ${what}: got ${text(got)}, want ${text(want)}`); } };
const refuses = (what, run, words) => { checks += 1; try { run(); } catch (error) { if (error instanceof m.Misread && error.message.includes(words)) return; failures += 1; console.error(`  FAIL ${what}: said "${error.message}"`); return; } failures += 1; console.error(`  FAIL ${what}: was accepted`); };
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const random = seeded(4);
const net = (words) => m.network(m.readAddress(words));

/* ---------- IPv4 ---------- */
{
  const n = net("192.168.10.77/26");
  same("a /26", [n.first, n.from, n.to, n.last, n.mask].map((v) => m.write4(v)).concat(String(n.hosts), String(n.size)), ["192.168.10.64", "192.168.10.65", "192.168.10.126", "192.168.10.127", "255.255.255.192", "62", "64"]);
  same("its neighbours", [m.cidr(m.neighbours(n).parent), m.neighbours(n).count, m.neighbours(n).at], ["192.168.10.0/24", 4, 1]);
  same("a mask in place of the size", net("192.168.10.77 255.255.255.192").prefix, 26);
  same("a wildcard mask", net("10.0.0.0/0.0.0.255").prefix, 24);
  same("every address", [net("8.8.8.8/0").first, String(net("8.8.8.8/0").hosts)], [0n, "4294967294"]);
  same("a link between routers uses both (RFC 3021)", [String(net("203.0.113.4/31").hosts), m.write4(net("203.0.113.4/31").from)], ["2", "203.0.113.4"]);
  same("one machine", String(net("203.0.113.4/32").hosts), "1");
  same("a whole number", m.write4(m.readAddress("3232238157").value), "192.168.10.77"); same("a hex number", m.write4(m.readAddress("0xC0A80A4D").value), "192.168.10.77");
  same("no size is taken as a /24 and says so", [m.readAddress("10.1.2.3").prefix, m.readAddress("10.1.2.3").guessed], [24, true]);
}
// Every prefix, bit by bit, on a few hundred addresses.
for (let i = 0; i < 300; i++) for (const prefix of [i % 33]) {
  const parts = Array.from({ length: 4 }, () => Math.floor(random() * 256)); const bits = parts.map((p) => p.toString(2).padStart(8, "0")).join(""); const n = net(`${parts.join(".")}/${prefix}`);
  const dotted = (b) => b.match(/.{8}/g).map((o) => parseInt(o, 2)).join(".");
  same(`${parts.join(".")}/${prefix}`, [m.write4(n.first), m.write4(n.last)], [dotted(bits.slice(0, prefix).padEnd(32, "0")), dotted(bits.slice(0, prefix).padEnd(32, "1"))]);
}
refuses("a number over 255", () => net("10.0.0.300/8"), "stops at 255"); refuses("three numbers", () => net("10.0.0/8"), "has 3"); refuses("a leading zero", () => net("010.0.0.1/8"), "octal"); refuses("a /33", () => net("10.0.0.1/33"), "32 bits"); refuses("a broken mask", () => net("10.0.0.1/255.0.255.0"), "not a mask"); refuses("nothing", () => net("  "), "Type an address"); refuses("a bare slash", () => net("10.0.0.1/"), "after the /");
for (const [address, words] of [["10.9.8.7", "Private"], ["172.31.255.255", "Private"], ["172.32.0.0", "Public"], ["100.127.0.1", "CGNAT"], ["127.0.0.53", "loopback"], ["169.254.10.1", "Link-local"], ["203.0.113.9", "examples"], ["8.8.8.8", "Public"], ["239.1.1.1", "Multicast"], ["255.255.255.255", "Everyone"], ["250.0.0.1", "Reserved"], ["0.0.0.0", "No address"]]) same(`${address} is ${words}`, m.kindOf(m.readAddress(address).value).words.includes(words), true);

/* ---------- IPv6 ---------- */
// The examples in RFC 5952, sections 2 and 4, and RFC 4291's.
for (const [long, short] of [["2001:db8:0:0:0:0:2:1", "2001:db8::2:1"], ["2001:0db8::0001", "2001:db8::1"], ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"], ["2001:0:0:1:0:0:0:1", "2001:0:0:1::1"], ["2001:db8:0:0:1:0:0:1", "2001:db8::1:0:0:1"], ["2001:DB8::AAAA", "2001:db8::aaaa"], ["0:0:0:0:0:0:0:0", "::"], ["0:0:0:0:0:0:0:1", "::1"], ["::FFFF:192.0.2.1", "::ffff:192.0.2.1"], ["FF01:0:0:0:0:0:0:101", "ff01::101"], ["1:2:3:4:5:6:7::", "1:2:3:4:5:6:7:0"]]) { const { value } = m.readAddress(long); same(`${long} is written short`, m.write6(value), short); same(`${short} reads back`, m.readAddress(short).value, value); }
same("the long form", m.writeLong6(m.readAddress("2001:db8::1").value), "2001:0db8:0000:0000:0000:0000:0000:0001");
{ const n = net("2001:db8:12::9/64"); same("a /64", [m.write6(n.first), m.write6(n.last), String(n.hosts)], ["2001:db8:12::", "2001:db8:12:0:ffff:ffff:ffff:ffff", String(2n ** 64n)]); }
same("a zone is dropped", m.write6(m.readAddress("fe80::1%eth0").value), "fe80::1");
same("the card inside (RFC 4291, appendix A)", m.cardIn(m.readAddress("fe80::3656:78ff:fe9a:bcde").value), "34:56:78:9a:bc:de"); same("no card inside", m.cardIn(m.readAddress("2001:db8::1").value), null);
for (const [address, words] of [["fe80::1", "Link-local"], ["fd12::1", "Private"], ["2001:db8::1", "examples"], ["3fff::1", "examples"], ["2606:4700::1", "Public"], ["::1", "loopback"], ["ff02::1", "Multicast"], ["::ffff:10.0.0.1", "IPv4 address"], ["64:ff9b::1", "NAT64"], ["4000::1", "Not given out"]]) same(`${address} is ${words}`, m.kindOf(m.readAddress(address).value, 6).words.includes(words), true);
refuses("two runs of zeros", () => net("2001::1::2/64"), "only one run"); refuses("nine groups", () => net("1:2:3:4:5:6:7:8:9/64"), "eight groups"); refuses("a bad group", () => net("2001:xyz::/64"), "hex digits");

/* ---------- comparing, cutting up and covering ---------- */
const pair = (a, b) => m.compare(m.readAddress(a), m.readAddress(b));
same("two in one network", [pair("192.168.10.77/24", "192.168.10.200").together, pair("192.168.10.77/24", "192.168.10.200").same], [true, 24]); same("the same two, cut finer", pair("192.168.10.77/26", "192.168.10.200").together, false); same("the smallest that holds both", m.cidr(pair("10.0.0.255/24", "10.0.1.0").smallest), "10.0.0.0/23"); same("one address twice", pair("10.0.0.1/24", "10.0.0.1").same, 32); refuses("one of each kind", () => pair("10.0.0.1/8", "::1"), "never share");
{
  const whole = m.readAddress("10.20.0.0/24"); const names = (list) => list.map(m.cidr);
  same("four equal parts", names(m.equalParts(whole, 4)), ["10.20.0.0/26", "10.20.0.64/26", "10.20.0.128/26", "10.20.0.192/26"]);
  let cut = m.halve(m.pieces(whole, [24]), 0); cut = m.halve(cut, 1); same("halved, then the second half halved", names(cut), ["10.20.0.0/25", "10.20.0.128/26", "10.20.0.192/26"]); same("joined again", names(m.join(cut, 2, whole)), ["10.20.0.0/25", "10.20.0.128/25"]); same("joining takes in every piece of the half", names(m.join(cut, 0, whole)), ["10.20.0.0/24"]);
  same("teams, biggest first", m.fitTeams(whole, [10, 50, 20, 2]).map((p) => [m.cidr(p), p.need ?? "spare"]), [["10.20.0.0/26", 50], ["10.20.0.64/27", 20], ["10.20.0.96/28", 10], ["10.20.0.112/30", 2], ["10.20.0.116/30", "spare"], ["10.20.0.120/29", "spare"], ["10.20.0.128/25", "spare"]]);
  refuses("too many people", () => m.fitTeams(whole, [100, 100, 100]), "no room"); refuses("one team too big", () => m.fitTeams(whole, [255]), "does not fit"); refuses("sizes that do not fit", () => m.pieces(whole, [26, 25, 26]), "do not fit"); refuses("sizes that fall short", () => m.pieces(whole, [25]), "do not fill");
  for (let i = 0; i < 60; i++) { let list = m.pieces(whole, [24]); for (let k = 0; k < 12; k++) list = random() < 0.7 ? m.halve(list, Math.floor(random() * list.length)) : m.join(list, Math.floor(random() * list.length), whole); same("any cut still fills the network", names(m.pieces(whole, list.map((p) => p.prefix))), names(list)); }
}
const covered = (a, b) => m.cover(m.readAddress(a), m.readAddress(b)).map(m.cidr);
same("a range", covered("10.0.0.5", "10.0.0.20"), ["10.0.0.5/32", "10.0.0.6/31", "10.0.0.8/29", "10.0.0.16/30", "10.0.0.20/32"]); same("a range that is one block", covered("10.0.0.0", "10.0.255.255"), ["10.0.0.0/16"]); same("the whole internet", covered("0.0.0.0", "255.255.255.255"), ["0.0.0.0/0"]); same("one address", covered("::1", "::1"), ["::1/128"]); refuses("a range that goes backwards", () => covered("10.0.0.9", "10.0.0.1"), "come before");
for (let i = 0; i < 200; i++) { const [a, b] = [random(), random()].sort().map((r) => BigInt(Math.floor(r * 2 ** 32))); const list = m.cover({ version: 4, value: a }, { version: 4, value: b }).map((p) => m.network(p)); same("a range is covered exactly, with no gaps", [list[0].first, list.at(-1).last, list.every((n, k) => !k || n.first === list[k - 1].last + 1n)], [a, b, true]); }

/* ---------- numbers ---------- */
const steps443 = []; // every line the picture can show, checked with the steps below
for (const [words, value, base] of [["443", 443n, "decimal"], ["0x1BB", 443n, "hex"], ["1bbh", 443n, "hex"], ["0b1_1011_1011", 443n, "binary"], ["0o673", 443n, "octal"], ["ff", 255n, "hex"], ["65,535", 65535n, "decimal"], ["18446744073709551615", 2n ** 64n - 1n, "decimal"]]) same(`${words} as a number`, [m.readNumber(words).value, m.readNumber(words).base], [value, base]);
same("the same digits, read as binary", m.readNumber("11000000", "binary").value, 192n); same("-1 fills eight bits", [m.readNumber("-1").value, m.readNumber("-1").width], [255n, 8]); same("-129 needs sixteen", [m.readNumber("-129").value, m.readNumber("-129").width], [65407n, 16]); same("-2147483648", m.readNumber("-2147483648").width, 32);
refuses("a number that is too long", () => m.readNumber("18446744073709551616"), "64 bits"); refuses("a word", () => m.readNumber("hello"), "Hex uses"); refuses("a 2 in binary", () => m.readNumber("0b12"), "only 0 and 1");
for (let i = 0; i < 100; i++) { const n = Math.floor(random() * 2 ** 32), f = m.numberForms(BigInt(n), 32), b = Buffer.alloc(4); b.writeUInt32BE(n); same(`${n} in every form`, [f.hex, f.signed, f.big, f.little, f.octal, f.set.reduce((sum, bit) => sum + 2 ** bit, 0)], [`0x${b.toString("hex").toUpperCase()}`, String(b.readInt32BE()), b.toString("hex").toUpperCase().match(/../g).join(" "), Buffer.from([...b].reverse()).toString("hex").toUpperCase().match(/../g).join(" "), `0o${n.toString(8)}`, n]); }
// The picture: the digits, cut from the bits, must spell what JavaScript itself writes.
for (const width of m.WIDTHS) for (let i = 0; i < 60; i++) {
  const value = i === 0 ? 0n : i === 1 ? (1n << BigInt(width)) - 1n : BigInt.asUintN(width, BigInt(Math.floor(random() * 2 ** 32)) << 32n | BigInt(Math.floor(random() * 2 ** 32)));
  const four = m.cut(value, width, 4), three = m.cut(value, width, 3), sum = m.terms(value, width);
  same(`${value} cut into fours`, [four.length, BigInt(`0x${four.map((one) => one.digit).join("")}`), four.map((one) => one.bits).join("")], [width / 4, value, value.toString(2).padStart(width, "0")]);
  same(`${value} cut into threes`, [BigInt(`0o${three.map((one) => one.digit).join("")}`), three.map((one) => one.bits).join(""), three.slice(1).every((one) => one.high - one.low === 2 && !one.short)], [value, value.toString(2).padStart(width, "0"), true]);
  same(`every bit of ${value} is in one digit of each`, Array.from({ length: width }, (_, bit) => [four, three].map((all) => all.filter((one) => one.low <= bit && bit <= one.high).length).join("")).every((n) => n === "11"), true);
  if (!sum.at(-1)?.more) same(`${value} adds up`, sum.reduce((total, one) => total + BigInt(one.text.replaceAll(",", "")), 0n), value); else same(`${value} adds up, with some kept back`, 4 + parseInt(sum.at(-1).text), m.numberForms(value, width).set.length);
  steps443.push(...four.map((one) => m.aboutDigit(one, 4)), ...three.map((one) => m.aboutDigit(one, 3)), ...Array.from({ length: width }, (_, bit) => m.aboutBit(value, bit)));
}
same("what the line says about a digit", [m.aboutDigit(m.cut(443n, 16, 4)[3], 4), m.aboutDigit(m.cut(443n, 16, 4)[2], 4), m.aboutDigit(m.cut(443n, 16, 4)[1], 4), m.aboutDigit(m.cut(443n, 16, 4)[0], 4), m.aboutDigit(m.cut(443n, 16, 3)[3], 3), m.aboutDigit(m.cut(65535n, 16, 3)[0], 3), m.aboutDigit(m.cut(192n, 8, 3)[0], 3)], ["B is 1011: 8 + 2 + 1 = 11.", "B is 1011: 8 + 2 + 1 = 11. It is in the sixteens, so here it is worth 176.", "1 is 0001. It is in the 256s, so here it is worth 256.", "0 is 0000.", "6 is 110: 4 + 2 = 6. It is in the 64s, so here it is worth 384.", "1 is 1. In this place it is worth 32,768. Only one switch is left over for it.", "3 is 11: 2 + 1 = 3. It is in the 64s, so here it is worth 192. Only two switches are left over for it."]);
same("what it says about a switch", [m.aboutBit(443n, 8), m.aboutBit(443n, 6)], ["This switch is on, so its 256 is part of the total.", "This switch is off. Turn it on to add 64."]);
same("the steps for 443", m.explainNumber(443n, 16).slice(0, 4).map((s) => s.text), ["Hex to binary: swap each digit for its own four switches, worth 8, 4, 2 and 1. Here B is 11, which is 8 + 2 + 1, so its switches are 1011.", "Binary to decimal: each switch is worth twice the one on its right. Add up the ones that are on: 256 + 128 + 32 + 16 + 8 + 2 + 1 = 443.", "Decimal to binary: take away the biggest worth that fits, turn that switch on, and go again until nothing is left. 443 \u2212 256 = 187, then 187 \u2212 128 = 59, then 59 \u2212 32 = 27, and so on.", "Binary to octal: cut the same switches into threes, starting from the right, worth 4, 2 and 1. Here 3 is 2 + 1, so its switches are 011."]);
same("a letter", [m.numberForms(65n, 8).character, m.numberForms(10n, 8).character, m.numberForms(200n, 8).character], ["A", "new line", null]);

/* ---------- text ---------- */
// The test values printed in RFC 4648, section 10.
for (const [plain, coded] of [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]]) { same(`"${plain}" in Base64`, m.toBase64(m.readBytes(plain, "text")), coded); same(`${coded || "nothing"} read back`, m.say(m.fromBase64(coded)).text, plain); }
for (let i = 0; i < 120; i++) { const bytes = Uint8Array.from({ length: Math.floor(random() * 40) }, () => Math.floor(random() * 256)), b = Buffer.from(bytes); same("any bytes to Base64 and back", [m.toBase64(bytes), [...m.fromBase64(b.toString("base64url"))]], [b.toString("base64"), [...bytes]]); same("any bytes to hex and back", [m.toHex(bytes).replaceAll(" ", ""), [...m.fromHex(b.toString("hex"))]], [b.toString("hex"), [...bytes]]); same("any bytes to a URL and back", [...m.fromUrl(m.toUrl(bytes))], [...bytes]); }
same("a URL is written as the browser does it", m.toUrl(m.readBytes("a b/ü?&", "text")), encodeURIComponent("a b/ü?&")); same("the form PowerShell takes", m.textForms(m.readBytes("whoami", "text")).powershell, Buffer.from("whoami", "utf16le").toString("base64")); same("and read back", m.say(m.fromBase64("dwBoAG8AYQBtAGkA")), { text: "whoami", as: "utf-16" }); same("bytes that are not text", m.say(Uint8Array.of(0xff, 0xfe, 0x01, 0x80, 0x99)).as, "data"); same("hex with slashes", m.say(m.fromHex("\\x68\\x69")).text, "hi");
refuses("a stray letter in Base64", () => m.fromBase64("ab$d"), '"$"'); refuses("Base64 cut short", () => m.fromBase64("abcde"), "groups of four"); refuses("odd hex", () => m.fromHex("abc"), "left over"); refuses("a broken %", () => m.fromUrl("50%"), "two hex digits");
same("a group of three", m.group(m.readBytes("Man", "text"), 0).four.map((f) => [f.value, f.letter]), [[19, "T"], [22, "W"], [5, "F"], [46, "u"]]); same("a group with one byte", m.group(m.readBytes("M", "text"), 0).four.map((f) => f.letter).join(""), "TQ=="); same("an accent is two bytes", m.lettersOf(m.readBytes("aé", "text")).map((l) => [l.letter, l.from]), [["a", true], ["é", true], ["é", false]]);
for (const [plain, safe] of [["https://login.example.com/a.php?x=1.2", "hxxps://login[.]example[.]com/a.php?x=1.2"], ["198.51.100.7", "198[.]51[.]100[.]7"], ["Mail bob@example.org now.", "Mail bob[@]example[.]org now."], ["Version 1.2 is out. Update.", "Version 1.2 is out. Update."]]) { same(`${plain} made safe`, m.defang(plain), safe); same("and put back", m.refang(safe), plain); }
same("a hash is noticed", [m.hashIn("d41d8cd98f00b204e9800998ecf8427e"), m.hashIn("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"), m.hashIn("cafe")], ["MD5", "SHA-256", null]);
for (const [words, kind] of [["aGVsbG8gd29ybGQ=", "base64"], ["dwBoAG8AYQBtAGkA", "base64"], ["68 65 6c 6c 6f 21 21 21", "hex"], ["%2Fetc%2Fpasswd", "url"], ["hello there friend", null], ["password", null], ["12345678", null], ["Internationalisation", null]]) same(`"${words}" looks like ${kind}`, m.looksLike(words), kind);

/* ---------- sizes ---------- */
for (const [words, bits] of [["1 B", 8n], ["1 kB", 8000n], ["1KiB", 8192n], ["1.5 GB", 12_000_000_000n], ["2 GiB", 17_179_869_184n], ["100 Mbit", 100_000_000n], ["100 Mb", 100_000_000n], ["100 mb", 800_000_000n], ["1,024 bytes", 8192n], ["5G", 40_000_000_000n], [".5 kB", 4000n]]) same(`${words} in bits`, m.readSize(words).bits, bits);
for (const [words, bits] of [["100 Mbit/s", 100_000_000n], ["100Mbps", 100_000_000n], ["100 mbps", 100_000_000n], ["12.5 MB/s", 100_000_000n], ["56 kbit/s", 56_000n], ["1G", 1_000_000_000n]]) same(`${words} in bits a second`, m.readSpeed(words).bits, bits);
same("a small mb is taken as bytes and says so", m.readSize("100 mb").small, true); same("a 1 TB disk, as Windows counts it", m.inUnits(m.readSize("1 TB").bits, 3, true, 0), "931"); same("the gap at each step", [1, 2, 3, 4].map((p) => m.gap(p).toFixed(1)), ["2.4", "4.9", "7.4", "10.0"]); same("no rounding on the way", m.sizeForms(m.readSize("1 GiB").bits).bytes, "1,073,741,824");
refuses("a size with no number", () => m.readSize("lots"), "with its unit"); refuses("a made-up unit", () => m.readSize("5 bananas"), "not a unit");
for (const [seconds, words] of [[0.25, "250 milliseconds"], [1, "1 second"], [2.5, "2.5 seconds"], [120, "2 minutes"], [150, "2 minutes 30 seconds"], [3600, "1 hour"], [90_000, "1 day 1 hour"], [31_557_600 * 3, "3 years"]]) same(`${seconds} seconds in words`, m.inWords(seconds), words);

/* ---------- moments ---------- */
{
  const now = BigInt(Date.UTC(2026, 11, 28, 12)) * 1_000_000n; const at = (words, clock) => m.readMoment(words, now, clock); const clock = (id) => m.CLOCKS.find((c) => c.id === id);
  same("a date", at("2026-12-28 18:06:11").moment, BigInt(Date.UTC(2026, 11, 28, 18, 6, 11)) * 1_000_000n); same("a date with a zone", m.iso(at("2026-12-28T18:06+05:30").moment), "2026-12-28 12:36:00"); same("Windows keeps seven figures", m.iso(at("2026-12-28T18:06:11.1234567Z").moment), "2026-12-28 18:06:11.1234567"); same("a day in words", m.iso(at("28 December 2026").moment), "2026-12-28 00:00:00"); same("before 1970", m.iso(at("1969-12-31 23:59:59.5").moment), "1969-12-31 23:59:59.5");
  // How far apart the clocks start: 11,644,473,600 seconds is Microsoft's own figure.
  same("Unix began this long after FILETIME", m.count(clock("filetime"), 0n), 116_444_736_000_000_000n); same("and after Chrome's", m.count(clock("chrome"), 0n), 11_644_473_600_000_000n); same("Apple's began", m.count(clock("unix"), clock("apple").from), 978_307_200n); same(".NET's Unix epoch", m.count(clock("ticks"), 0n), 621_355_968_000_000_000n);
  for (const c of m.CLOCKS) { const words = String(m.count(c, now)); same(`${c.name} is recognised`, [at(words).clock, m.iso(at(words).moment)], [c.id, "2026-12-28 12:00:00"]); same(`${c.name} has the digits it says`, words.length, { unix: 10, "unix-ms": 13, "unix-us": 16, filetime: 18, chrome: 17, apple: 9, ticks: 18 }[c.id]); }
  same("one number, two clocks", at("757382400").could, ["apple", "unix"]); same("the other one chosen", m.iso(at("757382400", "unix").moment), "1994-01-01 00:00:00"); same("a hex FILETIME", m.iso(at(`0x${m.count(clock("filetime"), now).toString(16)}`).moment), "2026-12-28 12:00:00"); same("part of a second", m.iso(at("1735380000.25").moment), "2024-12-28 10:00:00.25"); same("32 bits run out", m.iso(at("2147483647").moment), "2038-01-19 03:14:07");
  refuses("no such day", () => at("2026-02-30"), "no such day"); refuses("no such hour", () => at("2026-02-03 25:00"), "no such time"); refuses("a word", () => at("yesterday"), "Write a date"); refuses("a number from nowhere", () => at("123456789012"), "No clock");
}

/* ---------- permissions ---------- */
for (let mode = 0; mode < 0o10000; mode++) if (m.readMode(m.writeMode(mode)) !== mode || m.readMode(m.octal(mode)) !== mode) same(`mode ${mode.toString(8)} there and back`, m.readMode(m.writeMode(mode)), mode);
for (const [digits, letters] of [["644", "rw-r--r--"], ["755", "rwxr-xr-x"], ["4755", "rwsr-xr-x"], ["1777", "rwxrwxrwt"], ["2750", "rwxr-s---"], ["4644", "rwSr--r--"], ["000", "---------"]]) same(`${digits} in letters`, [m.writeMode(m.readMode(digits)), m.octal(m.readMode(letters))], [letters, digits]);
same("a line out of ls", m.octal(m.readMode("-rwsr-xr-x.")), "4755"); refuses("an 8", () => m.readMode("684"), "stops at 7"); refuses("letters in the wrong place", () => m.readMode("xwr------"), "nine letters"); same("setuid is pointed out", m.explainMode(0o4755).filter((s) => s.watch).length, 1); same("so is a file anyone can change", m.explainMode(0o666).filter((s) => s.watch).length, 1); same("/tmp is fine", m.explainMode(0o1777, true).filter((s) => s.watch).length, 0);

/* ---------- sending things to the right view ---------- */
{
  const now = BigInt(Date.UTC(2026, 11, 28)) * 1_000_000n;
  for (const [words, first] of [["10.0.0.1/8", "subnet"], ["2001:db8::1", "subnet"], ["10.0.0.5 - 10.0.0.20", "range"], ["1798454771", "time"], ["2026-12-28 18:06", "time"], ["1.5 GB", "size"], ["0x1bb", "number"], ["443", "number"], ["-rwsr-xr-x", "mode"], ["dwBoAG8AYQBtAGkA", "text"], ["hello", "text"]]) same(`"${words}" belongs to ${first}`, m.guess(words, now)[0], first);
}

/* ---------- the words ---------- */
const now = BigInt(Date.UTC(2026, 11, 28)) * 1_000_000n; const steps = [];
for (let p = 0; p <= 32; p++) steps.push(...m.explainNetwork(net(`172.16.200.9/${p}`))); for (let p = 0; p <= 128; p++) steps.push(...m.explainNetwork(net(`2001:db8:9::7/${p}`)));
for (const w of m.WIDTHS) for (const v of [0n, 1n, 200n, (1n << BigInt(w)) - 1n]) steps.push(...m.explainNumber(v, w)); for (const t of ["", "M", "Ma", "Man", "é"]) steps.push(...m.explainText(m.readBytes(t, "text"))); for (const s of ["1 B", "3 kB", "1.5 GB", "7 PB"]) steps.push(...m.explainSize(m.readSize(s).bits)); for (const c of m.CLOCKS) steps.push(...m.explainMoment(now, c.id)); for (let mode = 0; mode < 0o10000; mode += 7) steps.push(...m.explainMode(mode), ...m.explainMode(mode, true));
steps.push(...steps443.map((text) => ({ show: "line", text }))); same("no step has a hole in it", steps.filter((s) => !s.show || !/^[A-Z./0-9].*[.]$/.test(s.text) || /undefined|NaN|null\b|\bn\b|—|–|  /.test(s.text)).map((s) => s.text).slice(0, 4), []);
same("nothing says 1 of many", steps.filter((s) => /\b1 (bits|bytes|addresses|switches)\b/.test(s.text)).map((s) => s.text).slice(0, 4), []);

/* ---------- the page ---------- */
if (existsSync(resolve(ROOT, "bitboard/index.html"))) {
  const page = readFileSync(resolve(ROOT, "bitboard/index.html"), "utf8"); const { entries } = JSON.parse(readFileSync(resolve(ROOT, "bitboard/index.json"), "utf8"));
  for (const { href } of entries) { const id = href.split("#")[1]; if (id) same(`${href} is a view on the page`, page.includes(`data-view="${id}"`), true); }
  for (let p = 0; p <= 32; p++) same(`/${p} is in the table`, page.includes(`<td>${m.write4(m.maskOf(p))}</td>`), true);
}
console.log(`Bitboard: ${checks} checks, ${failures} failure(s)`); process.exit(failures ? 1 : 0);
