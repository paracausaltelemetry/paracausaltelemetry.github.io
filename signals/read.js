// Takes a radio message apart: from an aircraft, a ship, Bluetooth or Wi-Fi. No page in here,
// so the tests can check it. Nothing is sent anywhere.
import { LETTERS, check24, slices, sum } from "./make.js?v=sg10";

export class Misread extends Error {}
const take = (text, from, many) => parseInt(text.slice(from, from + many), 2), signed = (text, from, many) => { const n = take(text, from, many); return n >= 2 ** (many - 1) ? n - 2 ** many : n; };
const toBits = (hex) => [...hex].map((one) => parseInt(one, 16).toString(2).padStart(4, "0")).join("");
const mod = (a, b) => ((a % b) + b) % b;
const num = (n, places = 0) => n.toLocaleString("en-GB", { minimumFractionDigits: places, maximumFractionDigits: places });
export const spot = (lat, lon) => `${num(Math.abs(lat), 4)}° ${lat < 0 ? "south" : "north"}, ${num(Math.abs(lon), 4)}° ${lon < 0 ? "west" : "east"}`;
const colons = (hex) => hex.match(/../g).join(":");
const text = (bytes) => new TextDecoder().decode(Uint8Array.from(bytes)).replace(/[\u0000-\u001f\u007f\ufffd]/g, "·");

/* Every part is { name, value, says, from, to }: where it stands in the message, so that the page can light it. */
const part = (name, value, says, from, to) => ({ name, value, says, from, to });
const UNSIGNED = "Nothing in it is signed. A made-up one would look the same.";

/* ---------- aircraft ---------- */
const WAKE = { "4,1": "light", "4,2": "medium", "4,3": "medium", "4,4": "one that leaves strong wake", "4,5": "heavy", "4,6": "very fast", "4,7": "a helicopter", "3,1": "a glider", "3,2": "a balloon", "3,3": "a parachutist", "3,4": "very light", "3,6": "a drone", "2,1": "an emergency vehicle", "2,3": "a vehicle on the ground" };
/** Where an aircraft is, from its two halves. Neither says it alone: each gives a place inside a grid, and the two grids do not line up. */
export function join(even, odd, latest) {
  const j = Math.floor(59 * even.y - 60 * odd.y + 0.5), fold = (lat) => lat >= 270 ? lat - 360 : lat, up = fold(6 * (mod(j, 60) + even.y)), down = fold(360 / 59 * (mod(j, 59) + odd.y));
  if (slices(up) !== slices(down)) return null;
  const lat = latest === "odd" ? down : up, zones = slices(lat), m = Math.floor(even.x * (zones - 1) - odd.x * zones + 0.5), n = Math.max(zones - (latest === "odd" ? 1 : 0), 1), lon = 360 / n * (mod(m, n) + (latest === "odd" ? odd.x : even.x));
  return { lat, lon: lon >= 180 ? lon - 360 : lon };
}
function oneAircraft(line, at) {
  const all = toBits(line), format = take(all, 0, 5), number = line.slice(2, 8), body = all.slice(32, 88), type = take(body, 0, 5), whole = check24(line) === "000000";
  if (format !== 17 && format !== 18) throw new Misread("That is as long as an aircraft's message, but it is not one that says who or where it is.");
  const parts = [part("Kind of message", `${format}`, "The sort that aircraft send without being asked.", at, at + 2), part("Aircraft's number", number, "Given to the aircraft for as long as it is registered in one country. It goes out with every message.", at + 2, at + 8)], facts = { number };
  const put = (name, value, says) => parts.push(part(name, value, says, at + 8, at + 22));
  if (type >= 1 && type <= 4) {
    facts.kind = "flight"; facts.name = Array.from({ length: 8 }, (_, k) => LETTERS[take(body, 8 + k * 6, 6)]).join("").replaceAll("#", "").trim();
    put("Flight", facts.name || "left empty", "What the crew typed in. It is usually the flight number."); const size = WAKE[`${type},${take(body, 5, 3)}`]; put("Sort of aircraft", size ?? "not said", "So that the one behind keeps the right distance.");
  } else if ((type >= 9 && type <= 18) || (type >= 20 && type <= 22)) {
    facts.kind = "place"; facts.odd = body[21] === "1"; facts.y = take(body, 22, 17) / 2 ** 17; facts.x = take(body, 39, 17) / 2 ** 17;
    const code = body.slice(8, 20); facts.feet = type < 19 && code[7] === "1" ? parseInt(code.slice(0, 7) + code.slice(8), 2) * 25 - 1000 : null;
    put("Height", facts.feet === null ? "in a form not read here" : `${num(facts.feet)} feet`, "From its own instruments."); put("Half of a place", facts.odd ? "the odd half" : "the even half", "One half gives a place inside a grid. It takes both to know which square.");
  } else if (type === 19 && [1, 2].includes(take(body, 5, 3))) {
    const by = take(body, 5, 3) === 2 ? 4 : 1, east = (take(body, 14, 10) - 1) * by * (body[13] === "1" ? -1 : 1), north = (take(body, 25, 10) - 1) * by * (body[24] === "1" ? -1 : 1), climb = (take(body, 37, 9) - 1) * 64 * (body[36] === "1" ? -1 : 1);
    facts.kind = "speed"; facts.knots = Math.hypot(east, north); facts.track = mod(Math.atan2(east, north) * 180 / Math.PI, 360); facts.climb = climb;
    put("Speed over the ground", `${num(facts.knots)} knots`, `${num(facts.knots * 1.852)} km an hour.`); put("Heading for", `${num(facts.track)}°`, "0 is north, and 90 is east."); put("Going up or down", climb === 0 ? "level" : `${climb > 0 ? "up" : "down"} ${num(Math.abs(climb))} feet a minute`, "");
  } else { facts.kind = "other"; put("About", `type ${type}`, "Something else about the aircraft, which is not read here."); }
  parts.push(part("Check", line.slice(22), whole ? "It works out, so the message arrived whole." : "It does not work out. Something was lost or changed on the way.", at + 22, at + 28));
  return { parts, facts, whole };
}
function readAircraft(lines) {
  const read = lines.map((line, k) => oneAircraft(line, k * 29)), [one, two] = read, parts = one.parts;
  let where = null;
  // Two halves of one place are read as one message: what both say is shown once.
  const pair = two && one.facts.kind === "place" && two.facts.kind === "place" && one.facts.number === two.facts.number && one.facts.odd !== two.facts.odd;
  if (pair) for (const each of two.parts) { const same = parts.find(({ name }) => name === each.name); same.also = [each.from, each.to]; if (same.value !== each.value) { same.value += ` and ${each.value}`; if (each.says !== same.says) same.says = "One of the two was lost or changed on the way."; } }
  else if (two) parts.push(...two.parts);
  if (pair) { where = join((one.facts.odd ? two : one).facts, (one.facts.odd ? one : two).facts, two.facts.odd ? "odd" : "even"); if (where) parts.unshift({ ...part("Place", spot(where.lat, where.lon), "Worked out from both halves together.", 8, 22), also: [37, 51] }); }
  const whole = read.every((each) => each.whole), names = { flight: "An aircraft says who it is", place: "An aircraft says where it is", speed: "An aircraft says how fast it is going", other: "A message from an aircraft" };
  return { kind: "aircraft", title: names[one.facts.kind], parts, where, whole, facts: one.facts, notes: [[true, "Anybody can follow this aircraft by its number."], [true, UNSIGNED], [false, "The check on the end only finds accidents. Anybody can work it out."], ...(one.facts.kind === "place" && !where ? [[false, "Paste the other half under it, from the same few seconds, to see the place."]] : [])] };
}

/* ---------- ships ---------- */
const DOING = ["under way, using its engine", "at anchor", "not under command", "hard to steer", "held back by its depth", "moored", "aground", "fishing", "under sail"];
const SHORE = { 4: "A base station on land", 5: "A ship says what it is", 18: "A small boat says where it is", 21: "A buoy or a light", 24: "A small boat says what it is" };
const SIXES = "@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_ !\"#$%&'()*+,-./0123456789:;<=>?";
function readShip(lines) {
  const cut = lines.map((line) => { const got = /^!(AIVD[MO],(\d),(\d),(\d?),([AB12]?),([0-9:;<=>?@A-W`a-w]*),([0-5]))\*([0-9A-Fa-f]{2})/.exec(line); if (!got) throw new Misread("That starts like a ship's message, but the rest of it does not fit."); return { payload: got[6], fill: Number(got[7]), good: sum(got[1]) === got[8].toUpperCase(), many: Number(got[2]), start: line.indexOf(got[6], 7) }; });
  if (cut[0].many > cut.length) throw new Misread("That ship's message comes in more than one part. Paste all of them, one to a line.");
  const all = cut.map(({ payload }) => [...payload].map((one) => { const n = one.charCodeAt(0) - 48; return (n > 40 ? n - 8 : n).toString(2).padStart(6, "0"); }).join("")).join(""), type = take(all, 0, 6), number = String(take(all, 8, 30)).padStart(9, "0"), start = cut[0].start, whole = cut.every(({ good }) => good);
  const chars = (from, many) => [start + Math.floor(from / 6), start + Math.ceil((from + many) / 6)], put = (name, value, says, from, many) => part(name, value, says, ...chars(from, many));
  const parts = [put("Kind of message", `type ${type}`, type <= 3 ? "Where a large ship is. The most common sort." : SHORE[type] ? `${SHORE[type]}.` : "Not read any further here.", 0, 6), put("Ship's number", number, "Its MMSI. It goes out with every message.", 8, 30)], facts = { type, number };
  const string = (from, many) => Array.from({ length: many }, (_, k) => SIXES[take(all, from + k * 6, 6)] ?? "").join("").split("@")[0].trim();
  if (type <= 3 && type >= 1 || type === 18) {
    const at = type === 18 ? 46 : 50, // where the speed starts, in a small boat's and in a ship's
      fast = take(all, at, 10) / 10, lon = signed(all, at + 11, 28) / 600000, lat = signed(all, at + 39, 27) / 600000, course = take(all, at + 66, 12) / 10, head = take(all, at + 78, 9);
    Object.assign(facts, { knots: fast, lat, lon, course, heading: head });
    if (type !== 18) parts.push(put("Doing", DOING[take(all, 38, 4)] ?? "not said", "Set by hand, so it is often wrong.", 38, 4));
    parts.push(put("Speed", fast >= 102.3 ? "not said" : `${num(fast, 1)} knots`, fast >= 102.3 ? "" : `${num(fast * 1.852, 1)} km an hour.`, at, 10), put("Place", Math.abs(lat) > 90 ? "not said" : spot(lat, lon), "From the ship's own GPS. If that is fooled, so is this.", at + 11, 55), put("Going", course >= 360 ? "not said" : `${num(course, 1)}°`, "Over the ground. 0 is north, and 90 is east.", at + 66, 12), put("Pointing", head === 511 ? "not said" : `${head}°`, "Wind and tide can push it another way.", at + 78, 9));
  } else if (type === 5) { facts.name = string(112, 20); facts.to = string(302, 20); parts.push(put("Call sign", string(70, 7) || "left empty", "", 70, 42), { ...put("Name", facts.name || "left empty", "Typed in on board.", 112, 120) }, { ...part("Going to", facts.to || "left empty", "Typed in on board, so it can say anything.", 0, 0) }); }
  parts.push(part("Check", lines[0].slice(-2), whole ? "It works out, so the message was copied whole." : "It does not work out. Something was lost or changed.", lines[0].length - 2, lines[0].length));
  return { kind: "ship", title: type <= 3 ? "A ship says where it is" : SHORE[type] ?? "A message from a ship", parts, facts, whole, notes: [[true, "Anybody can follow this ship by its number."], [true, UNSIGNED], [false, "In 2004, the UN's shipping body condemned putting these on the web, as it puts ships at risk. Web sites do it all the same."]] };
}

/* ---------- Bluetooth ---------- */
const MAKERS = { 0x004c: "Apple", 0x0006: "Microsoft", 0x0075: "Samsung", 0x00e0: "Google", 0x018e: "Google" };
const SERVES = { 0x110b: "plays sound", 0x180d: "heart rate", 0x180f: "battery level", 0xfcb2: "a tag that can be found", 0xfe2c: "pairs quickly with Android", 0xfd5a: "a Samsung tag" };
function readBluetooth(hex) {
  const bytes = hex.match(/../g).map((one) => parseInt(one, 16)), framed = bytes[1] === bytes.length - 2 && bytes[1] >= 6 && (bytes[0] & 15) <= 6, parts = [], facts = {}; let at = framed ? 8 : 0;
  if (framed) {
    const made = (bytes[0] & 0x40) > 0, address = bytes.slice(2, 8).reverse(), top = address[0] >> 6; facts.address = colons(address.map((one) => one.toString(16).toUpperCase().padStart(2, "0")).join("")); facts.keeps = !made ? "for ever" : top === 3 ? "until it is turned off" : "a while";
    parts.push(part("Address", facts.address, !made ? "The one it was made with. It never changes." : top === 3 ? "Made up, but kept at least until it is turned off." : "Made up, and changed for a new one now and then.", 4, 16));
  }
  while (at < bytes.length) {
    const long = bytes[at]; if (!long) break; if (at + long >= bytes.length) throw new Misread("That is not a Bluetooth hello, or part of it is missing.");
    const type = bytes[at + 1], data = bytes.slice(at + 2, at + 1 + long), from = at * 2, to = (at + 1 + long) * 2, two = data[0] | data[1] << 8, put = (name, value, says) => parts.push(part(name, value, says, from, to));
    if (type === 1) put("How to reach it", (data[0] & 3) ? "open to being found" : "not open to being found", "");
    else if (type === 2 || type === 3) { const list = []; for (let k = 0; k + 1 < data.length; k += 2) { const id = data[k] | data[k + 1] << 8; list.push(SERVES[id] ?? `service ${id.toString(16).toUpperCase().padStart(4, "0")}`); } put("What it does", list.join(", "), "So that a phone knows what it is before it pairs."); }
    else if (type === 8 || type === 9) { facts.name = text(data); put("Name", facts.name, "In the open, for anybody nearby."); }
    else if (type === 10) put("How loud", `${data[0] > 127 ? data[0] - 256 : data[0]} dBm`, "Lets a phone guess how far away it is.");
    else if (type === 0x16 && two === 0xfcb2) { facts.tag = true; facts.away = !(data[3] & 1); put("What it is", "a tag that can be found", `It is ${facts.away ? "away from its owner" : "near its owner"}. Phones look out for this, so that nobody is followed without knowing.`); }
    else if (type === 0x16) put("What it is", SERVES[two] ?? `service ${two.toString(16).toUpperCase().padStart(4, "0")}`, "With a few bytes of its own.");
    else if (type === 0xff) put("Made by", MAKERS[two] ?? `maker ${two.toString(16).toUpperCase().padStart(4, "0")}`, "With a few bytes that only the maker explains.");
    else put("Something else", `type ${type.toString(16).toUpperCase().padStart(2, "0")}`, "Not read here.");
    at += 1 + long;
  }
  if (!parts.length) throw new Misread("There is nothing in that to read.");
  return { kind: "bluetooth", title: facts.tag ? `A tag that is ${facts.away ? "away from" : "near"} its owner` : facts.name ? `Bluetooth: ${facts.name}` : "A Bluetooth hello", parts, facts, whole: true, notes: [facts.keeps === "for ever" ? [true, "Its address never changes, so it can be followed from place to place."] : facts.tag && facts.away ? [true, "Away from its owner, a tag keeps one address for a day. That is what lets your phone notice it."] : [false, facts.keeps ? "Its address changes, so it is hard to follow." : "There is no address in what you pasted, so it does not show whether it can be followed."], ...(facts.name ? [[/['’]s\b/.test(facts.name), /['’]s\b/.test(facts.name) ? "The name says whose it is." : "The name says what it is. Take care that it does not say whose."]] : []), [true, UNSIGNED]] };
}

/* ---------- Wi-Fi ---------- */
const KEYS = { 1: "a name and password each (802.1X)", 2: "one password for everybody (WPA2)", 5: "a name and password each (802.1X)", 6: "one password for everybody (WPA2)", 8: "one password, kept safer (WPA3)", 18: "no password, but encrypted (Enhanced Open)" };
const LEFT = { 1: "no reason given", 2: "it has to sign in again", 3: "the network is going away", 4: "it was quiet for too long", 6: "it has not signed in", 7: "it has not joined", 8: "it is leaving" };
function readWifi(hex) {
  const bytes = hex.match(/../g).map((one) => parseInt(one, 16)), kind = bytes[0], from = hex.slice(20, 32), facts = { address: colons(from) }, parts = [part("Kind of message", kind === 0x80 ? "calling out" : kind === 0x50 ? "an answer" : "a goodbye", kind === 0x80 ? "Sent about ten times a second, to everybody." : kind === 0x50 ? "To a device that asked who is there." : "Everybody who gets it has to leave.", 0, 2), part("To", hex.slice(8, 20) === "FFFFFFFFFFFF" ? "everybody" : colons(hex.slice(8, 20)), "", 8, 20), part("From", facts.address, "The network's own address. Anybody can write any address here.", 20, 32)];
  if (kind === 0xc0 || kind === 0xa0) { const why = bytes[24] | bytes[25] << 8; parts.push(part("Why", LEFT[why] ?? `reason ${why}`, "", 48, 52)); return { kind: "wifi", title: "A Wi-Fi goodbye", parts, facts: { ...facts, why }, whole: true, notes: [[true, "It is not signed. A made-up one throws everybody off the network, and that is all it takes to jam older Wi-Fi."], [false, "A network that protects these messages, as every WPA3 one does, ignores a goodbye like this."]] }; }
  let at = 36; facts.guard = 0; facts.keys = null; const open = !((bytes[34] | bytes[35] << 8) & 0x10);
  while (at + 1 < bytes.length) {
    const id = bytes[at], long = bytes[at + 1], data = bytes.slice(at + 2, at + 2 + long), put = (name, value, says) => parts.push(part(name, value, says, at * 2, (at + 2 + long) * 2)); if (data.length < long) throw new Misread("That Wi-Fi message has been cut short.");
    if (id === 0) { facts.name = text(data); put("Name", facts.name || "hidden", facts.name ? "Anybody can call a network by the same name." : "Hiding it does not help. Devices that know it say it out loud."); }
    else if (id === 3) { facts.channel = data[0]; put("Channel", `${data[0]}`, "The part of the band that it uses."); }
    else if (id === 48 && long >= 18) { const pairs = data[6] | data[7] << 8, keysAt = 8 + pairs * 4, many = data[keysAt] | data[keysAt + 1] << 8, all = Array.from({ length: many }, (_, k) => data[keysAt + 5 + k * 4]), rest = data[keysAt + 2 + many * 4] ?? 0; facts.keys = all; facts.guard = rest & 0x40 ? 2 : rest & 0x80 ? 1 : 0; put("How you join", all.map((one) => KEYS[one] ?? `type ${one}`).join(", or "), ["Goodbyes are not signed, so anybody can throw you off.", "Goodbyes are signed for a device that can check them.", "Goodbyes must be signed, so nobody else can throw you off."][facts.guard]); }
    at += 2 + long;
  }
  facts.open = open; if (open) parts.push(part("How you join", "no password", "What you send is not encrypted by the network.", 68, 72));
  return { kind: "wifi", title: `Wi-Fi: ${facts.name || "a hidden network"}`, parts, facts, whole: true, notes: [[true, "Its name proves nothing. A fake network can use the same one."], open ? [true, "Without a password, anybody nearby can read what is not sent over HTTPS."] : [facts.guard === 0, facts.guard === 2 ? "Its goodbyes have to be signed." : facts.guard === 1 ? "Its goodbyes are signed for newer devices only." : "A made-up goodbye throws everybody off."]] };
}

/* ---------- which one is it? ---------- */
export function read(typed) {
  const lines = String(typed).trim().split(/[\r\n]+/).map((one) => one.trim()).filter(Boolean);
  if (!lines.length) throw new Misread("Paste a message first.");
  if (lines[0].startsWith("!")) { const kept = lines.map((one) => one.split(/\s/)[0]); return { ...readShip(kept), text: kept.join("\n") }; }
  if (/^\$G/.test(lines[0])) throw new Misread("That is a GPS receiver talking to a computer over a wire. It never goes out by radio.");
  const planes = lines.map((one) => one.replace(/^[*@]|;$/g, "").replace(/\s|^0x/gi, "").toUpperCase());
  if (planes.every((one) => /^[0-9A-F]{28}$/.test(one)) && planes.length <= 2 && /^(8|9)/.test(planes[0])) return { ...readAircraft(planes), text: planes.join("\n") };
  const hex = lines.join("").replace(/0x|[\s:,-]/gi, "").toUpperCase();
  if (!/^[0-9A-F]+$/.test(hex)) throw new Misread("That does not look like any of the four. Paste the message as it was received, in hex, or a line that starts with !AIVDM.");
  if (hex.length % 2) throw new Misread("There is an odd number of digits, so one is missing.");
  if (hex.length > 1200) throw new Misread("That is too long for one of these.");
  if (/^(80|50|C0|A0)00/.test(hex) && hex.length >= 52) return { ...readWifi(hex), text: hex };
  if (hex.length === 14) throw new Misread("That is an aircraft answering a radar. It is too short to say who or where it is.");
  return { ...readBluetooth(hex), text: hex };
}
