// Makes real radio messages for made-up aircraft, ships and devices, checksums and all. No
// page in here, so the tests can check it. Never type one of these by hand: make it here.

const bits = (parts) => parts.map(([value, width]) => { const n = value < 0 ? value + 2 ** width : value; return Math.round(n).toString(2).padStart(width, "0").slice(-width); }).join("");
const toHex = (text) => text.match(/.{4}/g).map((four) => parseInt(four, 2).toString(16).toUpperCase()).join("");
const hex = (bytes) => bytes.map((one) => one.toString(16).toUpperCase().padStart(2, "0")).join("");
const ascii = (text) => [...new TextEncoder().encode(text)];
const mod = (a, b) => ((a % b) + b) % b;

/* ---------- aircraft: ADS-B ---------- */
/** The check on the end of an aircraft's message: what is left after dividing by a fixed number. All zeros for a whole message that arrived intact. */
export function check24(text) {
  const all = [...text].flatMap((one) => [...parseInt(one, 16).toString(2).padStart(4, "0")].map(Number)), by = [..."1111111111111010000001001"].map(Number);
  for (let i = 0; i <= all.length - 25; i += 1) if (all[i]) by.forEach((bit, k) => { all[i + k] ^= bit; });
  return toHex(all.slice(-24).join(""));
}
export const LETTERS = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ##### ###############0123456789######";
const aircraft = (number, message) => { const start = `8D${number}${toHex(message)}`; return start + check24(`${start}000000`); };
export const flight = (number, name, kind = 3) => aircraft(number, bits([[4, 5], [kind, 3], ...[...name.padEnd(8)].map((one) => [LETTERS.indexOf(one), 6])]));

/** How many slices of longitude there are at a latitude: 59 at the equator, 1 at the poles. */
export function slices(lat) {
  if (Math.abs(lat) < 1e-9) return 59;
  if (Math.abs(lat) >= 87) return Math.abs(lat) === 87 ? 2 : 1;
  return Math.floor(2 * Math.PI / Math.acos(1 - (1 - Math.cos(Math.PI / 30)) / Math.cos(Math.PI / 180 * Math.abs(lat)) ** 2));
}
export function place(number, { lat, lon, feet, odd }) {
  const tall = 360 / (60 - (odd ? 1 : 0)), y = Math.floor(2 ** 17 * mod(lat, tall) / tall + 0.5), level = tall * (y / 2 ** 17 + Math.floor(lat / tall));
  const across = 360 / Math.max(slices(level) - (odd ? 1 : 0), 1), x = Math.floor(2 ** 17 * mod(lon, across) / across + 0.5), high = bits([[(feet + 1000) / 25, 11]]);
  return aircraft(number, bits([[11, 5], [0, 2], [0, 1]]) + high.slice(0, 7) + "1" + high.slice(7) + bits([[0, 1], [odd ? 1 : 0, 1], [y % 2 ** 17, 17], [x % 2 ** 17, 17]]));
}
export function speed(number, { knots, track, climb }) {
  const east = Math.round(knots * Math.sin(track * Math.PI / 180)), north = Math.round(knots * Math.cos(track * Math.PI / 180));
  return aircraft(number, bits([[19, 5], [1, 3], [0, 1], [1, 1], [0, 3], [east < 0 ? 1 : 0, 1], [Math.abs(east) + 1, 10], [north < 0 ? 1 : 0, 1], [Math.abs(north) + 1, 10], [0, 1], [climb < 0 ? 1 : 0, 1], [Math.abs(climb) / 64 + 1, 9], [0, 2], [0, 1], [0, 7]]));
}

/* ---------- ships: AIS ---------- */
export const SIX = (value) => String.fromCharCode(value < 40 ? value + 48 : value + 56);
export const sum = (text) => hex([[...text].reduce((total, one) => total ^ one.charCodeAt(0), 0)]);
const wrap = (text) => { const packed = text.padEnd(Math.ceil(text.length / 6) * 6, "0").match(/.{6}/g).map((six) => SIX(parseInt(six, 2))).join(""), inside = `AIVDM,1,1,,A,${packed},${packed.length * 6 - text.length}`; return `!${inside}*${sum(inside)}`; };
export const ship = ({ number, status = 0, knots, lat, lon, course, heading, second }) => wrap(bits([[1, 6], [0, 2], [number, 30], [status, 4], [0, 8], [knots * 10, 10], [1, 1], [Math.round(lon * 600000), 28], [Math.round(lat * 600000), 27], [course * 10, 12], [heading, 9], [second, 6], [0, 2], [0, 3], [0, 1], [0, 19]]));

/* ---------- Bluetooth ---------- */
const piece = (type, bytes) => [bytes.length + 1, type, ...bytes];
const hello = (address, made, data) => { const inside = [...address.split(":").map((one) => parseInt(one, 16)).reverse(), ...data]; return hex([(made ? 0x40 : 0), inside.length, ...inside]); };
/** A tag that is away from its owner, in the form that Apple and Google agreed on. */
export const tag = (address, bytes) => hello(address, true, [...piece(0x01, [0x06]), ...piece(0x16, [0xb2, 0xfc, 0x01, 0x00, ...bytes])]);
export const headphones = (address, name) => hello(address, false, [...piece(0x01, [0x06]), ...piece(0x03, [0x0b, 0x11]), ...piece(0x09, ascii(name))]);

/* ---------- Wi-Fi ---------- */
const mac = (text) => text.split(":").map((one) => parseInt(one, 16)), pair = (n) => [n & 255, n >> 8], OUI = [0x00, 0x0f, 0xac];
const frame = (kind, to, from, body) => hex([kind, 0, 0, 0, ...mac(to), ...mac(from), ...mac(from), 0x10, 0x00, ...body]);
const ALL = "FF:FF:FF:FF:FF:FF";
/** `keys` is 2 for a password (WPA2), 8 for WPA3, or null for an open network. `guard`: 0 no signed goodbyes, 1 if the device can, 2 always. */
export const network = (from, { name, channel, keys = null, guard = 0 }) => frame(0x80, ALL, from, [...Array(8).fill(0), ...pair(100), ...pair(keys ? 0x0011 : 0x0001), 0, name.length, ...ascii(name), 1, 4, 0x8c, 0x98, 0xb0, 0xe0, 3, 1, channel,
  ...(keys ? [48, 20, 1, 0, ...OUI, 4, 1, 0, ...OUI, 4, 1, 0, ...OUI, keys, ...pair(guard === 2 ? 0xc0 : guard ? 0x80 : 0)] : [])]);
export const goodbye = (from, why = 7) => frame(0xc0, ALL, from, pair(why));

/* ---------- the examples ---------- */
// Everything here is invented. The aircraft's number is in a block that no country has, no
// ship's number starts with a 1, the addresses are set aside for examples, and the places are
// out at sea.
const PLANE = "D1B2C3", ROUTER = "00:00:5E:00:53:01";
export const EXAMPLES = {
  flight: ["An aircraft says who it is", () => flight(PLANE, "EXAMPLE7")],
  place: ["An aircraft says where it is, in two halves", () => `${place(PLANE, { lat: 55.2, lon: 4.1, feet: 38000, odd: false })}\n${place(PLANE, { lat: 55.2005, lon: 4.1015, feet: 38000, odd: true })}`],
  speed: ["An aircraft says how fast it is going", () => speed(PLANE, { knots: 452, track: 61, climb: -832 })],
  ship: ["A ship says where it is", () => ship({ number: 123456789, knots: 11.4, lat: 54.61, lon: 2.35, course: 82.4, heading: 84, second: 17 })],
  tag: ["A tag that is away from its owner", () => tag("5E:12:A7:40:9C:03", [0x9d, 0x21, 0x5c, 0xe8, 0x07, 0x44, 0xb1, 0x3a])],
  headphones: ["Headphones, with somebody's name on", () => headphones("00:00:5E:00:53:2A", "Sam's headphones")],
  network: ["A Wi-Fi network calls out its name", () => network(ROUTER, { name: "Example Office", channel: 6, keys: 2, guard: 1 })],
  open: ["A Wi-Fi network with no password", () => network(ROUTER, { name: "Example Guest", channel: 11 })],
  goodbye: ["A Wi-Fi goodbye", () => goodbye(ROUTER)]
};
