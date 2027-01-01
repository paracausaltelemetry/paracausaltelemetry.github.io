// Checks Bitboard's sums. First the routes: every one is counted again, with a second way of
// looking up an address. Then model.js, against answers that are known: the examples printed in
// the standards, Node's own Buffer and Date, and every prefix worked out the slow way. Last, that
// the page, its search entries and its links are right. Run: node tests/bitboard/run.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as m from "../../bitboard/model.js?v=bb17";
import { LIMIT, described, holding, howMany, judge, naming, readTyped, setAside, spot, sums, told, unpackRoutes } from "../../bitboard/table.js";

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
{
  const whole = m.readAddress("10.20.0.0/24"); const names = (list) => list.map(m.cidr);
  same("four equal parts", names(m.equalParts(whole, 4)), ["10.20.0.0/26", "10.20.0.64/26", "10.20.0.128/26", "10.20.0.192/26"]);
  same("teams, biggest first", m.fitTeams(whole, [10, 50, 20, 2]).map((p) => [m.cidr(p), p.need ?? "spare"]), [["10.20.0.0/26", 50], ["10.20.0.64/27", 20], ["10.20.0.96/28", 10], ["10.20.0.112/30", 2], ["10.20.0.116/30", "spare"], ["10.20.0.120/29", "spare"], ["10.20.0.128/25", "spare"]]);
  refuses("too many people", () => m.fitTeams(whole, [100, 100, 100]), "no room"); refuses("one team too big", () => m.fitTeams(whole, [255]), "does not fit"); refuses("sizes that do not fit", () => m.pieces(whole, [26, 25, 26]), "do not fit"); refuses("sizes that fall short", () => m.pieces(whole, [25]), "do not fill");
}
const covered = (a, b) => m.cover(m.readAddress(a), m.readAddress(b)).map(m.cidr);
same("a range", covered("10.0.0.5", "10.0.0.20"), ["10.0.0.5/32", "10.0.0.6/31", "10.0.0.8/29", "10.0.0.16/30", "10.0.0.20/32"]); same("a range that is one block", covered("10.0.0.0", "10.0.255.255"), ["10.0.0.0/16"]); same("the whole internet", covered("0.0.0.0", "255.255.255.255"), ["0.0.0.0/0"]); same("one address", covered("::1", "::1"), ["::1/128"]); refuses("a range that goes backwards", () => covered("10.0.0.9", "10.0.0.1"), "come before");
for (let i = 0; i < 200; i++) { const [a, b] = [random(), random()].sort().map((r) => BigInt(Math.floor(r * 2 ** 32))); const list = m.cover({ version: 4, value: a }, { version: 4, value: b }).map((p) => m.network(p)); same("a range is covered exactly, with no gaps", [list[0].first, list.at(-1).last, list.every((n, k) => !k || n.first === list[k - 1].last + 1n)], [a, b, true]); }

/* ---------- numbers ---------- */
const lines = []; // every sentence the page can say, read through at the end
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
  lines.push(...four.map((one) => m.aboutDigit(one, 4)), ...three.map((one) => m.aboutDigit(one, 3)), ...Array.from({ length: width }, (_, bit) => m.aboutBit(value, bit)));
}
same("what the line says about a digit", [m.aboutDigit(m.cut(443n, 16, 4)[3], 4), m.aboutDigit(m.cut(443n, 16, 4)[2], 4), m.aboutDigit(m.cut(443n, 16, 4)[1], 4), m.aboutDigit(m.cut(443n, 16, 4)[0], 4), m.aboutDigit(m.cut(443n, 16, 3)[3], 3), m.aboutDigit(m.cut(65535n, 16, 3)[0], 3), m.aboutDigit(m.cut(192n, 8, 3)[0], 3)], ["B is 1011: 8 + 2 + 1 = 11.", "B is 1011: 8 + 2 + 1 = 11. It is in the sixteens, so here it is worth 176.", "1 is 0001. It is in the 256s, so here it is worth 256.", "0 is 0000.", "6 is 110: 4 + 2 = 6. It is in the 64s, so here it is worth 384.", "1 is 1. In this place it is worth 32,768. Only one bit is left over for it.", "3 is 11: 2 + 1 = 3. It is in the 64s, so here it is worth 192. Only two bits are left over for it."]);
same("what it says about a bit", [m.aboutBit(443n, 8), m.aboutBit(443n, 6)], ["This bit is on, so its 256 is part of the total.", "This bit is off. Turn it on to add 64."]);
same("a letter", [m.numberForms(65n, 8).character, m.numberForms(10n, 8).character, m.numberForms(200n, 8).character], ["A", "new line", null]);

/* ---------- text ---------- */
// The test values printed in RFC 4648, section 10.
for (const [plain, coded] of [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]]) { same(`"${plain}" in Base64`, m.toBase64(m.readBytes(plain, "text")), coded); same(`${coded || "nothing"} read back`, m.say(m.fromBase64(coded)).text, plain); }
for (let i = 0; i < 120; i++) { const bytes = Uint8Array.from({ length: Math.floor(random() * 40) }, () => Math.floor(random() * 256)), b = Buffer.from(bytes); same("any bytes to Base64 and back", [m.toBase64(bytes), [...m.fromBase64(b.toString("base64url"))]], [b.toString("base64"), [...bytes]]); same("any bytes to hex and back", [m.toHex(bytes).replaceAll(" ", ""), [...m.fromHex(b.toString("hex"))]], [b.toString("hex"), [...bytes]]); same("any bytes to a URL and back", [...m.fromUrl(m.toUrl(bytes))], [...bytes]); }
same("a URL is written as the browser does it", m.toUrl(m.readBytes("a b/ü?&", "text")), encodeURIComponent("a b/ü?&")); same("the form PowerShell takes", m.textForms(m.readBytes("whoami", "text")).powershell, Buffer.from("whoami", "utf16le").toString("base64")); same("and read back", m.say(m.fromBase64("dwBoAG8AYQBtAGkA")), { text: "whoami", as: "utf-16" }); same("bytes that are not text", m.say(Uint8Array.of(0xff, 0xfe, 0x01, 0x80, 0x99)).as, "data"); same("hex with slashes", m.say(m.fromHex("\\x68\\x69")).text, "hi");
refuses("a stray letter in Base64", () => m.fromBase64("ab$d"), '"$"'); refuses("Base64 cut short", () => m.fromBase64("abcde"), "groups of four"); refuses("odd hex", () => m.fromHex("abc"), "left over"); refuses("a broken %", () => m.fromUrl("50%"), "two hex digits");
same("an accent is two bytes", m.lettersOf(m.readBytes("aé", "text")).map((l) => [l.letter, l.from]), [["a", true], ["é", true], ["é", false]]);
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
same("a line out of ls", m.octal(m.readMode("-rwsr-xr-x.")), "4755"); refuses("an 8", () => m.readMode("684"), "stops at 7"); refuses("letters in the wrong place", () => m.readMode("xwr------"), "nine letters");
// A second way to say who may do what: ask for each person in turn, as path_resolution(7) does.
for (let mode = 0; mode < 0o1000; mode++) {
  const may = (who) => mode >> { owner: 6, group: 3, other: 0 }[who] & 7, said = m.whoCan(mode, false); lines.push(said, m.whoCan(mode, true), m.whoCan(mode | 0o7000, false), m.whoCan(mode | 0o7000, true));
  const held = (may("group") | may("other")) & ~may("owner") ? "for being the owner" : may("other") & ~may("group") ? "for being the group" : "";
  same(`${m.octal(mode)}: who is held to less`, [/for being the owner/.test(said), /for being the group/.test(said)], [held === "for being the owner", held === "for being the group"]);
}
same("077 gives its owner nothing", m.whoCan(0o77, false).startsWith("The owner can do nothing with it. Everybody else can read it, change it and run it. The owner is held to less"), true);
same("/tmp is fine", /Anybody on the machine/.test(m.whoCan(0o1777, true)), false); same("without the sticky bit it is not", /Anybody on the machine/.test(m.whoCan(0o777, true)), true); same("write without run does nothing in a folder", m.canDo(2, true), "do nothing with it");

/* ---------- the three spellings, and the clocks ---------- */
// Any word, put anywhere in any message, is spelt in one of the three ways, and no longer way would do.
for (let i = 0; i < 400; i++) {
  const word = Buffer.from(Array.from({ length: 3 + Math.floor(random() * 9) }, () => 33 + Math.floor(random() * 90))), before = Buffer.from(Array.from({ length: Math.floor(random() * 9) }, () => Math.floor(random() * 256))), after = Buffer.from(Array.from({ length: Math.floor(random() * 9) }, () => Math.floor(random() * 256)));
  const spelt = m.spellings(new Uint8Array(word))[before.length % 3]; same("the word is found", Buffer.concat([before, word, after]).toString("base64").includes(spelt), true);
}
same("YARA's own example", m.spellings(m.readBytes("This program cannot", "text")), ["VGhpcyBwcm9ncmFtIGNhbm5vd", "RoaXMgcHJvZ3JhbSBjYW5ub3", "UaGlzIHByb2dyYW0gY2Fubm90"]);
for (const lead of [0, 1, 2]) { const { bits, sixes } = m.tape(m.readBytes("password", "text"), lead, 6); same(`the drawing spells it too, ${lead} later`, [bits.length, sixes.length, m.spellings(m.readBytes("password", "text"))[lead].startsWith(sixes.filter((one) => one.known).map((one) => one.letter).join(""))], [48, 8, true]); }
same("only one pair of clocks can be confused", m.confused(), [["unix", "apple"]]);

/* ---------- what can be typed in the figure ---------- */
const shape = (words) => { const t = readTyped(words); return [t.how ?? "", m.cidr(t), (t.parts ?? []).map(m.cidr).join(" ")]; };
same("two addresses", [readTyped("192.168.10.77/26, 192.168.10.200").same, readTyped("192.168.10.77 192.168.10.200").prefix, readTyped("8.8.8.8 8.8.8.8").same, readTyped("1.1.1.1 129.1.1.1").same], [24, 24, 32, 0]); same("an address and a mask are one", readTyped("10.0.0.1 255.255.0.0").prefix, 16);
same("a range", shape("10.0.0.5 to 10.0.0.20"), ["range", "10.0.0.0/24", "10.0.0.5/32 10.0.0.6/31 10.0.0.8/29 10.0.0.16/30 10.0.0.20/32"]); same("with a dash, and backwards", shape("10.0.0.20-10.0.0.5")[2], shape("10.0.0.5 to 10.0.0.20")[2]);
same("equal pieces", shape("10.20.0.0/24 into 4")[2], "10.20.0.0/26 10.20.0.64/26 10.20.0.128/26 10.20.0.192/26"); same("pieces by size", shape("10.20.0.0/24 into /25, /26, /26")[2], "10.20.0.0/25 10.20.0.128/26 10.20.0.192/26"); same("for teams", shape("10.20.0.0/24 for 10, 50, 20, 2")[2], shape("10.20.0.0/24 for 50, 20, 10, 2")[2]); same("IPv6 is cut too", shape("2001:db8::/48 into 4")[2], "2001:db8::/50 2001:db8:0:4000::/50 2001:db8:0:8000::/50 2001:db8:0:c000::/50");
for (const [words, why] of [["10.0.0.0/24 into 3", "twos, fours, eights"], ["10.0.0.0/24 into", "how many pieces"], ["10.0.0.0/24 for lots", "how many machines"], ["10.0.0.0/24 for 300", "does not fit"], ["10.0.0.1 2001:db8::1", "never share"], ["", "Type an address"], ["hello", ""]]) refuses(`"${words}"`, () => readTyped(words), why);
same("the ends of a range are its own, and a network keeps two back", [described(readTyped("10.0.0.5 to 10.0.0.20"))[2].ends, described(readTyped("10.0.0.0/24 into 2"))[0].ends], ["10.0.0.8 to 10.0.0.15", "10.0.0.1 to 10.0.0.126"]); same("large numbers", [howMany(2n ** 64n), howMany(65536n)], ["2 to the power 64", "65,536"]);
for (let i = 0; i < 200; i++) { // teams: everybody has room, nothing overlaps, and every block starts where it may
  const needs = Array.from({ length: 1 + Math.floor(random() * 6) }, () => 1 + Math.floor(random() * 120)); let typed; try { typed = readTyped(`10.7.0.0/22 for ${needs.join(", ")}`); } catch (error) { if (error instanceof m.Misread) continue; throw error; }
  const nets = typed.parts.map((one) => ({ ...m.network(one), need: one.need })); same("the pieces fill it", [nets[0].first, nets.at(-1).last, nets.every((one, k) => !k || one.first === nets[k - 1].last + 1n), nets.every((one) => one.first % one.size === 0n), nets.every((one) => !one.need || one.hosts >= BigInt(one.need))], [m.readAddress("10.7.0.0/22").value, m.readAddress("10.7.3.255/32").value, true, true, true]);
}

/* ---------- every route ---------- */
const folder = resolve(ROOT, "bitboard"), json = (name) => JSON.parse(readFileSync(resolve(folder, name), "utf8")), counted = json("counted.json"), names = json("names.json"), nameOf = naming(names);
const files = readdirSync(resolve(folder, "routes")), all = [], own = new Map();
for (const file of files) { const first = Number.parseInt(file, 10), routes = unpackRoutes(new Uint8Array(readFileSync(resolve(folder, "routes", file))), first); own.set(first, routes); for (const one of routes) all.push(one); }
all.sort((a, b) => a.start - b.start || a.length - b.length);
{
  const longest = new Uint8Array(2 ** 24), owners = new Set(); let full = 0, inside = 0, within = 0, wrong = 0; const over = [];
  for (const one of all) {
    const size = 2 ** (32 - one.length); if (one.start % size || one.length < 8 || one.length > LIMIT[4]) wrong += 1;
    while (over.length && over.at(-1).start + 2 ** (32 - over.at(-1).length) <= one.start) over.pop();
    if (over.length) { inside += 1; if (over.at(-1).owner === one.owner) within += 1; }
    over.push(one); owners.add(one.owner); if (one.length === 24) full += 1;
    longest.fill(one.length, one.start / 256, (one.start + size) / 256); // in order of length inside one another, so the last is the longest
  }
  same("every route is a real block", wrong, 0); same("no route is there twice", new Set(all.map((one) => one.start * 64 + one.length)).size, all.length);
  let blocks = 0, exact = 0; for (const one of longest) { if (one) blocks += 1; if (one === 24) exact += 1; }
  same("the counts that the text rests on", { routes: all.length, slash24: full, inside, same: within, blocks, limit: exact }, Object.fromEntries(["routes", "slash24", "inside", "same", "blocks", "limit"].map((name) => [name, counted[name]])));
  same("how many networks", owners.size - Number(owners.has(0)), counted.networks - 1); // the routes with no single origin are packed as 0
  const map = readFileSync(resolve(folder, "map.bin")); let off = 0; same("a dot for each 65,536", map.length, 65536);
  for (let i = 0; i < 65536; i++) { let sum = 0, many = 0; for (let k = i * 256; k < i * 256 + 256; k++) if (longest[k]) { sum += longest[k]; many += 1; } if (Math.abs(map[i] - (many ? Math.max(1, (sum / many) * 10) : 0)) > 0.5001) off += 1; } same("the map agrees with the routes", off, 0);
  // Which routes hold an address, asked the slow way: compare the first bits as words.
  const bits = (value) => value.toString(2).padStart(32, "0"), pick = [...own.keys()];
  for (let i = 0; i < 40; i++) { const first = pick[Math.floor(random() * pick.length)], value = first * 2 ** 24 + Math.floor(random() * 2 ** 24); same(`the routes over ${m.write4(BigInt(value))}`, holding(own.get(first), BigInt(value)).map((one) => `${one.start}/${one.length}`), own.get(first).filter((one) => bits(one.start).slice(0, one.length) === bits(value).slice(0, one.length)).map((one) => `${one.start}/${one.length}`).sort((a, b) => a.split("/")[1] - b.split("/")[1])); }
}
// Every sentence that the figure can say, at every cut.
const look = (words) => { const typed = readTyped(words), first = Number(typed.value >> 24n); return { typed, routes: typed.version !== 6 && own.has(first) ? holding(own.get(first), typed.value) : [] }; };
const say = (words) => { const { typed, routes } = look(words); return { ...told(typed, routes, nameOf), ...(typed.parts ? {} : judge(typed, routes, nameOf)) }; };
same("Hetzner", [say("162.55.80.10/24").said, say("162.55.80.10/24").state, say("162.55.80.10/16").state, say("162.55.80.10/12").state, say("162.55.80.10/25").state], ["is in a block of 65,536 that Hetzner announces.", "wins", "ties", "loses", "long"]);
same("Google is as exact as it can be", [say("8.8.8.8").crux, look("8.8.8.8").routes.map((one) => one.length)], ["Nobody can be more exact than that.", [9, 12, 24]]); same("YouTube is in its /22 again", look("208.65.153.238").routes.map((one) => [one.length, one.owner]), [[22, 43515]]);
same("nobody's, and set aside", [say("10.1.2.3").calm, /set aside/.test(say("192.0.2.1").said), /IPv6/.test(say("2600::1").said), setAside(m.readAddress("8.8.8.8").value)], [true, true, true, null]);
for (let i = 0; i < 600; i++) { const words = `${Array.from({ length: 4 }, () => Math.floor(random() * 256)).join(".")}/${Math.floor(random() * 33)}`, { said, crux, words: verdict } = say(words); lines.push(`It ${said}`, crux, verdict); }
for (const words of ["2a01:4f8:12::9/56", "2a01:4f8:12::9/32", "fe80::1/64", "::1/128", "192.168.10.77/26, 192.168.10.200", "192.168.10.77/20, 192.168.10.200", "10.0.0.1 to 10.0.0.1", "10.0.0.5 to 10.0.0.20", "10.20.0.0/24 for 50, 20", "10.20.0.0/24 into 4", "2001:db8::/48 into 2"]) { const { said, crux, words: verdict } = say(words); lines.push(`It ${said}`, ...[crux, verdict].filter(Boolean)); }
same("no sentence has a hole in it", lines.filter((one) => !/^[A-Z./0-9].*[.]$/.test(one) || /undefined|NaN|null\b|object|\u2014|\u2013| {2}/.test(one)).slice(0, 4), []); same("nothing says 1 of many", lines.filter((one) => /\b1 (bits|addresses|blocks|networks)\b/.test(one)).slice(0, 4), []);
for (const words of ["162.55.80.10/24", "10.0.0.1/31", "10.0.0.1/32", "2a01:4f8:12::9/56", "fe80::3656:78ff:fe9a:bcde/64"]) same(`the answers for ${words}`, sums(readTyped(words)).every(([name, value]) => /^[A-Z]/.test(name) && value && !/undefined|NaN/.test(value)), true);
// The fold: every dot has one place, and the next number is always next door.
{ const seen = new Set(); let far = 0, [x, y] = spot(0); for (let i = 0; i < 65536; i++) { const [a, b] = spot(i); seen.add(b * 256 + a); if (i && Math.abs(a - x) + Math.abs(b - y) !== 1) far += 1; [x, y] = [a, b]; } same("the map folds without a gap", [seen.size, far], [65536, 0]); }

/* ---------- the evening of 24 February 2008 ---------- */
{
  const { steps, peers } = json("evening.json"); const clock = (time) => new Date(time * 1000).toISOString().slice(11, 19);
  same("the changes are in order, and nobody is counted twice", [steps.every((one, i) => !i || one[0] > steps[i - 1][0]), steps.every(([, them, us]) => them + us <= peers)], [true, true]); const most = Math.max(...steps.map((one) => one[1])), first = steps.find((one) => one[1] > 0), all42 = steps.find((one) => one[1] === most);
  same("fifty-five seconds", [most, clock(first[0]), clock(all42[0]), all42[0] - first[0]], [42, "18:47:57", "18:48:52", 55]);
}

/* ---------- the page ---------- */
const page = readFileSync(resolve(folder, "index.html"), "utf8").replaceAll("\r\n", "\n"), { entries } = JSON.parse(readFileSync(resolve(folder, "index.json"), "utf8")), ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
same("no id is there twice", ids.filter((id, i) => ids.indexOf(id) !== i), []);
const OLDER = ["same", "split", "range"]; // the page turns these into something in the box
for (const { href } of entries) { const id = href.split("#")[1]; if (id) same(`${href} leads somewhere`, ids.includes(id) || OLDER.includes(id), true); } for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) same(`#${id} leads somewhere`, ids.includes(id), true);
// Every part that the scripts ask for by name, and every example in the text.
for (const file of ["bitboard-page.js", "tools.js"]) { const script = readFileSync(resolve(folder, file), "utf8"); for (const [, id] of script.matchAll(/\$\("([a-z-]+)"\)/g)) same(`${file} finds #${id}`, ids.includes(id), true); same(`${file} asks for one version`, new Set([...script.matchAll(/\?v=(bb\d+)/g)].map(([, token]) => token)).size, 1); }
for (const id of ["number", "text", "size", "time", "mode"]) for (const part of ["typed", "said", "sums"]) same(`#${id}-${part}`, ids.includes(`${id}-${part}`), true);
for (const [, words, , where] of page.matchAll(/data-ask="([^"]+)"( data-in="([a-z]+)")?/g)) { checks += 1; try { if (where === "time") m.readMoment(words, BigInt(Date.now()) * 1_000_000n); else if (where === "mode") m.readMode(words); else readTyped(words); } catch (error) { failures += 1; console.error(`  FAIL the example "${words}": ${error.message}`); } }
same("the sentence written in the page is the one that is worked out", [page.includes(say("162.55.80.10/24").said), page.includes(say("162.55.80.10/24").crux)], [true, true]); same("no dashes", /[\u2013\u2014]/.test(page.replace(/<script[\s\S]*?<\/script>/g, "")), false); same("the licences are there", existsSync(resolve(folder, "licences.txt")), true);
console.log(`Bitboard: ${checks} checks, ${failures} failure(s)`); process.exit(failures ? 1 : 0);
