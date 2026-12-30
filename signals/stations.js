// The dial: thirteen places to stop between a door badge and a satellite, what is said out
// loud at each one, and what a stranger can do about it. No page in here, so the builder
// and the tests share it. Every claim has a source in the builder.

export const ANSWERS = { yes: "Yes", part: "In part", no: "No" };
export const ASKS = { read: "Read it?", follow: "Follow you by it?", fake: "Fake it?" };

/*
 * `says` lists what is in the air: [what, how it looks, how it is kept]. Kept is "open"
 * (anybody can read it, and it may change), "same" (open, and it never changes) or "sealed".
 */
export const STATIONS = [
  {
    id: "badge", name: "Door badges", hz: 125e3, wide: "125 kHz", reach: "A few centimetres",
    what: "The older kind of badge has no battery. The reader's field wakes it, and it answers with its number.",
    says: [["Site number", "118", "same"], ["Card number", "40213", "same"]],
    read: ["yes", "Anybody who gets a reader close enough has both numbers."],
    follow: ["part", "The number never changes, but it only carries a few centimetres."],
    fake: ["yes", "The number is all there is, so a copy opens the door too."],
    block: "The door stays shut.", stops: "Newer cards, at 13.56 MHz, that prove they hold a key. DESFire and Seos are two."
  },
  {
    id: "cards", name: "Bank cards and passports", hz: 13.56e6, wide: "13.56 MHz", reach: "About 2 centimetres",
    what: "The same idea as a badge, with a small computer in the card that can do sums.",
    says: [["A payment", "a code that works once", "open"], ["A passport", "the photo page, for a reader that has seen it", "sealed"]],
    read: ["part", "A passport only opens for a reader that has seen the page with the photo. A bank card says more, but not the key it signs with."],
    follow: ["part", "Only by somebody who is nearly touching it."],
    fake: ["no", "Each payment has its own code, made with a key that stays in the card. What is left is a relay: passing the conversation on, from your pocket to a reader somewhere else."],
    block: "You pay another way.", stops: "It is mostly done for you. A door system can be set to notice answers that come too late, which is what a relay looks like."
  },
  {
    id: "pagers", name: "Hospital pagers", hz: 153.2e6, wide: "Around 138 and 153 MHz, in the UK", reach: "A town, from one mast",
    what: "One strong mast sends every message to everybody. Each pager only beeps for its own.",
    says: [["For", "pager 1204417", "same"], ["Message", "BED 14 TO THEATRE 2", "open"]],
    read: ["yes", "The two usual ways of sending, POCSAG and FLEX, are not encrypted. In 2026 the part of the NHS that runs transplants admitted that patients' details had gone out this way, and stopped."],
    follow: ["no", "A pager only listens. It gives nothing away about where it is."],
    fake: ["yes", "Nothing in a message shows who sent it."],
    block: "Nobody is called, and nobody knows that they were not.", stops: "Keep names and details out of it, or use an encrypted service."
  },
  {
    id: "ships", name: "Ships", hz: 162e6, wide: "161.975 and 162.025 MHz", reach: "About 37 km at sea",
    what: "Ships say who and where they are, so that they do not run into each other. It is called AIS.",
    says: [["Ship's number", "123456789", "same"], ["Place", "from its own GPS", "open"], ["Speed and course", "11.4 knots, 082°", "open"]],
    read: ["yes", "That is what it is for."],
    follow: ["yes", "Each ship has its own number, and web sites draw them all on a map."],
    fake: ["yes", "Nothing is signed. In 2021, researchers found tracks of warships that had never made the trip."],
    block: "The ship drops off everybody else's screen.", stops: "Checking it against radar, a camera or a satellite picture."
  },
  {
    id: "tetra", name: "Emergency radio", hz: 392e6, wide: "380 to 400 MHz", reach: "Several kilometres from a mast",
    what: "Police, ambulances, airports and power companies in more than 100 countries talk over TETRA.",
    says: [["Who is talking", "hidden, but badly", "open"], ["Speech", "encrypted, on most networks", "sealed"]],
    read: ["part", "One of its ciphers, TEA1, was weakened on purpose. A laptop can break it in minutes. Another flaw works whichever cipher is used, until the radios are updated."],
    follow: ["part", "The way it hides who is talking can be undone."],
    fake: ["part", "Messages can be made up on a network that uses TEA1, and on others whose radios have not been updated."],
    block: "The radios fall back on talking straight to each other.", stops: "The makers' updates, a cipher other than TEA1, and end-to-end encryption that somebody has checked."
  },
  {
    id: "keys", name: "Car keys and tyres", hz: 433.92e6, wide: "433.92 MHz in Europe", reach: "About 40 metres for a tyre",
    what: "The key sends a code when you press it. A sensor in each tyre sends its pressure all the time you drive.",
    says: [["The key", "a new code for each press", "open"], ["A tyre's number", "2A7F09C1", "same"], ["Its pressure", "2.3 bar", "open"]],
    read: ["yes", "Neither hides what it says. The key's code is no use a second time."],
    follow: ["yes", "Each tyre has its own number, for as long as it lasts."],
    fake: ["part", "Tyres, yes. Keys, on some models: one press was enough to copy the key of many older cars. A keyless car can also be fooled by two thieves who pass its call on to the key in your house."],
    block: "The car never locks, so try the handle before you walk away.", stops: "Keep a keyless key in a pouch that blocks radio, and test it, or turn that part off. Newer keys measure how far away they are."
  },
  {
    id: "phones", name: "Phones and fake masts", hz: 942e6, wide: "Many bands, from 700 MHz to 3.8 GHz", reach: "A mast: kilometres",
    what: "A phone joins the strongest mast of its own network. On 2G, the mast never has to prove that it is one.",
    says: [["Your number on the network", "sealed on 5G, open to a fake 4G mast", "same"], ["Calls and data", "encrypted on 4G and 5G", "sealed"]],
    read: ["part", "Not on 4G or 5G. On 2G, a fake mast can turn the encryption off."],
    follow: ["part", "A fake mast can ask for your permanent number. 5G seals it, but a phone that is pushed down to 4G still gives it."],
    fake: ["yes", "Criminals drive round with a fake mast that pushes phones down to 2G, then sends them texts that no network has checked."],
    block: "No signal. The phone hunts for another mast.", stops: "Turn 2G off. Android has a switch for it, and Lockdown Mode does it on an iPhone."
  },
  {
    id: "aircraft", name: "Aircraft", hz: 1090e6, wide: "1,090 MHz", reach: "As far as it can see",
    what: "Aircraft say who, where and how high they are, about once a second. It is called ADS-B.",
    says: [["Aircraft's number", "D1B2C3", "same"], ["Flight", "EXAMPLE7", "open"], ["Place and height", "from its own GPS", "open"]],
    read: ["yes", "That is what it is for. A cheap receiver on a roof can do it."],
    follow: ["yes", "Each aircraft has its own number."],
    fake: ["yes", "Nothing is signed, so a made-up aircraft looks like a real one."],
    block: "Air traffic control goes back to its radar.", stops: "Several receivers on the ground. A signal reaches each one at a slightly different moment, which shows where it really came from."
  },
  {
    id: "gps", name: "GPS", hz: 1575.42e6, wide: "1,575.42 MHz", reach: "20,200 km, from space",
    what: "You see nothing here, and that is right. By the time it reaches you it is about 90 times weaker than the noise.",
    says: [["The time", "from a clock on board", "open"], ["Where the satellites are", "sent round and round", "open"]],
    read: ["yes", "It is meant for everybody."],
    follow: ["no", "It only comes down. Your phone works out where it is by itself, and sends nothing back."],
    fake: ["yes", "Something stronger and nearer can say the same things a little early or late, and move you across the map."],
    block: "Easily. See what a hundredth of a watt does.", stops: "A second opinion: other satellites, a map, wheels, a clock. Galileo, Europe's own, has signed its messages since July 2025."
  },
  {
    id: "bluetooth", name: "Bluetooth", hz: 2440e6, wide: "2,402 to 2,480 MHz", reach: "A room, or much further",
    what: "Headphones, watches and tags say hello several times a second, jumping between channels so as not to clash.",
    says: [["Address", "changes at least every hour, if it is done well", "open"], ["Name", "Sam's headphones", "same"], ["What you listen to", "encrypted", "sealed"]],
    read: ["part", "The hello is open. What follows it is not."],
    follow: ["part", "Phones keep changing their address. Some headphones never do, and in 2021 a student in Oslo followed people by theirs."],
    fake: ["part", "Anybody can send a hello. Taking the place of something that you have already paired is much harder."],
    block: "It cuts out, or jumps to a channel that is free.", stops: "Take your name off your headphones. Your phone warns you if somebody else's tag is moving with you."
  },
  {
    id: "wifi", name: "Wi-Fi", hz: 5500e6, wide: "2.4, 5 and 6 GHz", reach: "A building, and the street outside",
    what: "A network calls out its name about ten times a second. Its name and everybody's addresses are open, and the rest is sealed.",
    says: [["Network", "Example Guest", "same"], ["Your address", "a made-up one, on a phone", "open"], ["What you send", "sealed by WPA2 or WPA3", "sealed"]],
    read: ["part", "On a network with a password, no. On one without, anything that is not HTTPS."],
    follow: ["part", "A phone uses a different made-up address for each network. Windows can too, once you turn it on."],
    fake: ["yes", "Anybody can call their network by the same name as yours."],
    block: "On older networks, a made-up goodbye throws everybody off.", stops: "WPA3. It refuses goodbyes that are not signed, and makes a password much harder to guess."
  },
  {
    id: "uwb", name: "Keys that measure distance", hz: 7987e6, wide: "6.5 and 8 GHz", reach: "A few metres",
    what: "Pulses two billionths of a second long. The time they take there and back gives the distance to a few centimetres.",
    says: [["A pulse", "nothing but its moment", "sealed"], ["The hello before it", "over Bluetooth", "open"]],
    read: ["no", "There is nothing in a pulse to read."],
    follow: ["part", "It starts with a Bluetooth hello, so what is true of that is true here."],
    fake: ["part", "Passing it on takes time, and here time is distance, so the usual trick fails. In 2022, researchers made some chips read 12 metres as none, about four times in a hundred."],
    block: "The car does not open by itself. Use the button.", stops: "This is the cure for the trick on keyless cars. Look for it when you choose one."
  },
  {
    id: "satellites", name: "Satellite links", hz: 11.7e9, wide: "10.7 to 12.75 GHz", reach: "36,000 km, and up to 40% of the Earth",
    what: "Television, ships, aircraft and far-off phone masts. Everybody under the satellite gets the same signal.",
    says: [["Television", "scrambled, if you pay for it", "sealed"], ["Company links", "encrypted, or not", "open"]],
    read: ["part", "In 2025, researchers with $800 of equipment found that close to half of the links they could hear were not encrypted: calls, texts, and what people did on in-flight Wi-Fi."],
    follow: ["part", "What comes down says who it is for."],
    fake: ["part", "A stronger signal sent up takes the place of the right one. In 2024 it put war films on a children's channel."],
    block: "The link is gone for everybody under it.", stops: "Encrypting it before it reaches the dish. Treat a satellite link like the open internet."
  }
];
export const station = (id) => STATIONS.find((one) => one.id === id);

/* ---------- where the needle is ---------- */
const LIGHT = 299792458;
const last = STATIONS.length - 1;
/** The frequency at a place on the dial: 0 is the first stop, 1 the second, and it slides evenly between them. */
export function hzAt(place) {
  const at = Math.min(last, Math.max(0, place)), left = Math.min(last - 1, Math.floor(at)), [a, b] = [STATIONS[left].hz, STATIONS[left + 1].hz];
  return a * (b / a) ** (at - left);
}
const trim = (value, places) => value.toLocaleString("en-GB", { minimumFractionDigits: places, maximumFractionDigits: places });
export function hzWords(hz) {
  const [size, unit] = hz >= 1e9 ? [1e9, "GHz"] : hz >= 1e6 ? [1e6, "MHz"] : [1e3, "kHz"], value = hz / size;
  return `${trim(value, value >= 100 ? (unit === "kHz" ? 0 : 1) : 2)} ${unit}`;
}
/** How long one wave is, in words. */
export function waveWords(hz) {
  const metres = LIGHT / hz;
  if (metres >= 1000) return `${trim(metres / 1000, 1)} km`;
  if (metres >= 3) return `${trim(metres, 0)} metres`;
  if (metres >= 1) return `${trim(metres, 1)} metres`;
  return `${trim(metres * 100, metres >= 0.1 ? 0 : 1)} cm`;
}
/** Its place on a true scale, from 100 kHz to 30 GHz, as a part of one. */
export const onScale = (hz) => Math.log(hz / 1e5) / Math.log(30e9 / 1e5);
export const MARKS = [["AM radio", 1e6], ["FM radio", 98e6], ["Television", 600e6], ["Microwave oven", 2450e6]];

/* ---------- what it looks like ---------- */
// How bright one cell of the screen is, from 0 to 1. `x` runs from -1 to 1 across one stop,
// and `row` counts downwards into the past. Drawn from how each one really behaves: how wide
// it is, how long it lasts and how often it comes. It is not a recording.
export function hash(a, b, c = 0) {
  let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 - 1274126177);
  n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
const near = (x, middle, half) => Math.abs(x - middle) <= half;
const LOOKS = {
  badge(x, row) { const here = row % 120 < 62; if (near(x, 0, 0.012)) return 1; return here && (near(x, 0.13, 0.02) || near(x, -0.13, 0.02)) ? (hash(Math.floor(row / 3), 1) > 0.45 ? 0.8 : 0.15) : 0; },
  cards(x, row) { const beat = row % 90, on = beat < 48 || beat % 12 < 3; if (near(x, 0, 0.012)) return on ? 1 : 0; return beat < 44 && beat > 6 && near(Math.abs(x), 0.3, 0.05) ? (hash(Math.floor(row / 2), 2) > 0.4 ? 0.75 : 0.1) : 0; },
  pagers(x, row) { const beat = row % 130; if (beat > 84) return 0; const side = beat < 16 ? row % 2 : hash(row, 3) > 0.5; return near(x, side ? 0.07 : -0.07, 0.035) ? 1 : 0; },
  ships(x, row) { const slot = Math.floor(row / 5), side = slot % 2, from = hash(slot, 4); if (row % 5 === 4) return 0; return near(x, side ? 0.3 : -0.3, 0.05) && from > 0.5 ? 0.4 + from * 0.6 : 0; },
  tetra(x, row) { const lane = Math.round(x / 0.13); if (Math.abs(lane) > 4 || !near(x, lane * 0.13, 0.042)) return 0; const busy = [1, 0, 0.7, 1, 0, 1, 0.55, 0, 0.8][lane + 4]; return busy && (lane % 2 || Math.floor(row / 9) % 4 !== lane + 1) ? busy * (0.75 + 0.25 * hash(row, lane, 5)) : 0; },
  keys(x, row) { const beat = row % 140; if (beat < 45 && beat % 16 < 12) return near(x, 0.02, 0.03) && hash(row, 6) > 0.35 ? 1 : 0; if (beat > 78 && beat < 84) return near(x, -0.2, 0.05) ? 0.8 : 0; return beat > 112 && beat < 118 && near(x, -0.17, 0.05) ? 0.65 : 0; },
  phones(x, row, cell) { if (!near(x, 0, 0.46)) return near(x, 0.68, 0.035) || near(x, 0.79, 0.035) ? 0.45 : 0; const block = Math.floor((x + 0.46) / 0.092); return row % 10 === 0 ? 0.75 : hash(Math.floor(row / 5), block, 7) > 0.42 ? 0.55 + 0.25 * hash(row, cell, 8) : 0.12; },
  aircraft(x, row) { const each = hash(row, 9); return each > 0.55 && Math.abs(x) < 0.16 + 0.2 * hash(row, 10) ? (each - 0.4) * 1.6 * (1 - Math.abs(x)) : 0; },
  gps() { return 0; },
  bluetooth(x, row) { const hello = row % 26; if (hello < 3 && near(x, [-0.8, -0.44, 0.8][hello], 0.03)) return 1; const lane = Math.floor(hash(row, 11) * 37) / 37 * 1.6 - 0.8; return hash(row, 12) > 0.35 && near(x, lane, 0.022) ? 0.8 : 0; },
  wifi(x, row, cell) { const at = Math.floor(row / 7), on = row % 48 < 2 || (hash(at, 13) > 0.42 && row % 7 < 2 + hash(at, 14) * 5); return on && near(x, 0, 0.52) ? 0.62 + 0.3 * hash(row, cell, 15) : 0; },
  uwb(x, row, cell) { return row % 34 < 2 && near(x, 0, 0.86) ? 0.1 + 0.2 * hash(row, cell, 16) : 0; },
  satellites(x, row, cell) { const lane = Math.round(x / 0.3); return Math.abs(x) < 1 && near(x, lane * 0.3, 0.13) ? 0.5 + 0.12 * ((lane + 9) % 3) + 0.2 * hash(row, cell, 17) : 0; }
};
export const HOLDS = 0.36; // how far either side of a stop its signal is drawn, in stops
export function glow(place, row, cell) {
  const near = Math.round(place), one = STATIONS[near], hiss = 0.17 * hash(cell, row, 18) ** 2;
  if (!one || Math.abs(place - near) > HOLDS) return hiss;
  return Math.max(hiss, LOOKS[one.id]((place - near) / HOLDS, row, cell) * (0.86 + 0.14 * hash(cell, row, 19)));
}
