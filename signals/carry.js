// What you give away: two listeners, one at the station and one by the office, and what you
// carry past both of them. Whether they can tell that it was you is worked out from what each
// thing calls itself at each place. No page in here, so the tests can check it.
import { hash } from "./stations.js?v=sg11";

const letters = (seed, many) => Array.from({ length: many }, (_, k) => "0123456789ABCDEF"[Math.floor(hash(seed, k, 77) * 16)]).join("");
/** An address the way radios write one. One that never changes is from the range set aside for examples. A made-up one says so in its second digit: 2, 6, A or E. */
const address = (seed, made) => { const raw = letters(seed, 12); return (made ? `4${"26AE"[Math.floor(hash(seed, 9, 78) * 4)]}${raw.slice(2)}` : `00005E0053${raw.slice(10)}`).match(/../g).join(":"); };

export const PLACES = [{ id: "station", name: "The station", time: "8:40" }, { id: "office", name: "By the office", time: "9:15" }];
export const APART = 35; // minutes between the two

/** What each thing calls itself. `keeps` is how many minutes its name lasts, or Infinity. */
export const THINGS = {
  wifi: { name: "Phone, looking for Wi-Fi", from: "Wi-Fi", keeps: 0, call: (n) => address(100 + n, true), why: "A phone makes up a new address each time it looks round, so the two do not match." },
  laptop: { name: "Laptop, looking for Wi-Fi", from: "Wi-Fi", keeps: Infinity, call: () => address(21, false), why: "Windows can use made-up addresses, but you have to turn that on. Until then it uses the one it was made with.", fix: "Turn on random addresses", fixed: { keeps: 0, call: (n) => address(200 + n, true), why: "With random addresses on, it makes up a new one each time it looks round." } },
  phone: { name: "Phone, Bluetooth", from: "Bluetooth", keeps: 15, call: (n) => address(300 + n, true), why: "Its address changes every quarter of an hour or so, and you took longer than that." },
  headphones: { name: "Older headphones", from: "Bluetooth", keeps: Infinity, call: () => address(34, false), extra: "Sam's headphones", why: "Their address never changes, and the name says whose they are.", fix: "Get newer ones", fixed: { keeps: 15, extra: "Headphones", call: (n) => address(400 + n, true), why: "Newer ones change their address. The name is a plain one that thousands of people have." } },
  tag: { name: "Somebody else's tag, in your bag", from: "Bluetooth", keeps: 1440, call: () => address(46, true), why: "Away from its owner, a tag keeps one address for a day. That is how your phone can notice it, and warn you." },
  tyres: { name: "Your car's tyres", from: "433.92 MHz", keeps: Infinity, call: () => letters(57, 8), why: "Each tyre has a number that lasts as long as the tyre does. There is nothing to turn off." },
  badge: { name: "Door badge", from: "125 kHz", keeps: Infinity, close: true, call: () => "118-40213", why: "The number never changes, but somebody has to be nearly touching it.", fix: "Get a newer card", fixed: { keeps: 0, sealed: true, call: () => "asks for proof first", why: "A newer card asks the reader to prove itself before it says anything of use." } },
  network: { name: "Phone, on its network", from: "Mobile", keeps: 30, call: (n) => `temporary ${letters(500 + n, 8)}`, why: "The network gives it a temporary number, and a careful one changes that often.", mast: { keeps: Infinity, call: () => "00101 0123456789", why: "A fake mast can ask for the permanent number, and a phone on 4G has to give it." } }
};
export const START = ["wifi", "phone", "headphones", "tyres", "badge"];

/** What one listener hears of one thing. `near` is a listener who is right beside you, `mast` one with a fake phone mast. */
export function heard(id, { fixed = false, near = false, mast = false } = {}) {
  const thing = THINGS[id], now = { ...thing, ...(fixed && thing.fixed), ...(mast && thing.mast) };
  if (now.close && !near) return { names: null, same: false, why: "Nobody was close enough to hear it. It carries a few centimetres." };
  const same = now.keeps >= APART && !now.sealed;
  return { names: PLACES.map((_, n) => now.call(same ? 0 : n)), extra: now.extra ?? null, same, why: now.why };
}

/** Everything, and whether it adds up to one person. */
export function both(carried, fixed = [], listener = {}) {
  const rows = carried.map((id) => ({ id, ...heard(id, { ...listener, fixed: fixed.includes(id) }) }));
  const matched = rows.filter(({ same }) => same).map(({ id }) => id);
  return { rows, matched, words: !carried.length ? "You carry nothing, so there is nothing to hear." : !matched.length ? "They cannot tell that it was the same person." : `They know that it was the same person, from ${matched.length === 1 ? "one thing" : `${matched.length} things`}.` };
}
