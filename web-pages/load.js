// How a web page works (/web-pages/): what a browser fetches to open one page of a made-up shop,
// and what is on the screen at each moment. Every time is worked out here, a thousandth of a second
// at a time: a round trip to look up a name, one to connect, one to agree on keys, and then ten
// packets, and more with every answer. It has no page, so tests/web-pages/run.mjs checks it.

export const HOSTS = {
  shop: { name: "shop.example", who: "the shop" },
  pay: { name: "pay.example", who: "a payment company" },
  count: { name: "count.example", who: "a company that counts visitors" }
};
/** `size` is in kilobytes as it travels, `think` is how long the server takes, `run` how long the browser takes to run it. */
export const FILES = [
  { id: "page", host: "shop", name: "/mugs", what: "The page", size: 18, think: 60, by: "You asked for it.", does: "Text, and a list of everything else that is needed. The shop makes it for you, as your cookie says who you are.", may: "" },
  { id: "style", host: "shop", name: "/style.css", what: "The style", size: 40, think: 5, stored: true, by: "The page names it.", does: "Says how everything looks. Nothing is drawn until it has come, as the page would jump about.", may: "It cannot run a program." },
  { id: "script", host: "shop", name: "/shop.js", what: "The shop's script", size: 90, think: 5, run: 30, stored: true, by: "The page names it.", does: "A program that runs in your browser. It makes the buttons work.", may: "It can read and change everything on the page, and ask the shop for more in your name." },
  { id: "photo", host: "shop", name: "/mug.webp", what: "The picture", size: 160, think: 5, stored: true, by: "The page names it.", does: "It is the largest file, and nothing waits for it.", may: "It can only be looked at." },
  { id: "letters", host: "shop", name: "/letters.woff2", what: "The letters", size: 45, think: 5, stored: true, by: "The style names it, so the browser finds out late.", does: "The shop's own typeface. Until it comes, the words are in one that your computer has.", may: "It can only be looked at." },
  { id: "pay", host: "pay", name: "/pay.js", what: "A script for paying", size: 60, think: 5, run: 15, stored: true, other: true, by: "The page names it.", does: "Another company's program. It makes the button for paying.", may: "It can do everything that the shop's own script can. The browser sees no difference." },
  { id: "count", host: "count", name: "/count.js", what: "A script that counts", size: 30, think: 5, run: 10, stored: true, other: true, by: "The page names it.", does: "Another company's program. You see nothing of it.", may: "It can do everything that the shop's own script can, though it only needs to count." },
  { id: "basket", host: "shop", name: "/basket", what: "Your basket", size: 2, think: 30, by: "The shop's script asks for it, and your cookie goes along.", does: "A page goes on asking for things after it has opened. You do not see it happen.", may: "" },
  { id: "seen", host: "count", name: "/seen", what: "A note about you", size: 0.3, think: 5, other: true, by: "The script that counts sends it.", does: "Says which page you are on, where you came from, and what kind of computer you have.", may: "" }
];
export const FILE = Object.fromEntries(FILES.map((one) => [one.id, one]));
const OTHERS = new Set(["pay", "count", "seen"]);

const NEAR = 20, FAR = 160, LOOKUP = 20, WINDOW = 14.6, LINE = 3.75, SLOW = 3000; // ms, ms, ms, kB in ten packets, kB a millisecond (30 Mbit/s)
export const SWITCHES = [
  { id: "far", name: "The shop is far away", what: "0.16 seconds there and back" },
  { id: "again", name: "You were here before", what: "most files are kept" },
  { id: "wait", name: "Scripts wait their turn", what: "marked defer or async" },
  { id: "others", name: "Scripts from others", what: "for paying, and for counting" },
  { id: "slow", name: "One of those is slow", what: "3 seconds, to count visitors", needs: "others" }
];
export const START = ["far", "wait", "others"];

/** Fetches it all. Returns when each part of each file happened, and when each thing could be seen. */
export const fetchAll = (on) => {
  const list = FILES.filter((one) => on.has("others") || !OTHERS.has(one.id)), at = {}, lines = {}, got = {}, marks = {}, ran = {};
  const trip = (host) => (host === "shop" && on.has("far") ? FAR : NEAR);
  const ask = (id, t) => {
    if (at[id] || !list.some((one) => one.id === id)) return; const file = FILE[id], mine = (at[id] = { asked: t }); got[id] = 0;
    if (file.stored && on.has("again")) { Object.assign(mine, { stored: true, first: t, done: t + 1 }); got[id] = file.size; return; }
    if (!lines[file.host]) { const far = trip(file.host); lines[file.host] = { ready: t + LOOKUP + far * 2, window: WINDOW, trip: far }; mine.opens = { lookup: [t, t + LOOKUP], connect: [t + LOOKUP, t + LOOKUP + far], secure: [t + LOOKUP + far, t + LOOKUP + far * 2] }; }
    const line = lines[file.host]; mine.sent = Math.max(t, line.ready); mine.first = mine.sent + line.trip + (id === "count" && on.has("slow") ? SLOW : file.think);
  };
  const has = (id, t) => at[id]?.done !== undefined && at[id].done <= t;
  // One thing at a time runs in the browser, and no script before the style has come.
  let free = 0; const run = (id, t) => { ran[id] = Math.max(t, free) + FILE[id].run; free = ran[id]; };
  const waits = on.has("wait"), inside = ["count", "pay", "script"].filter((id) => list.some((one) => one.id === id)); let next = 0;
  ask("page", 0);
  for (let t = 1; t < 20000; t += 1) {
    const busy = Object.entries(at).filter(([, one]) => one.done === undefined && one.first <= t), hosts = [...new Set(busy.map(([id]) => FILE[id].host))];
    for (const host of hosts) { const line = lines[host], here = busy.filter(([id]) => FILE[id].host === host), much = Math.min(line.window / line.trip, LINE / hosts.length); line.window += much; for (const [id, one] of here) { got[id] += much / here.length; if (got[id] >= FILE[id].size) one.done = t; } }
    if (at.page.first <= t) for (const id of ["style", "script", "pay", "count"]) ask(id, t); // the top of the page has come, and it names these
    if (has("page", t)) ask("photo", t);
    // Scripts that do not wait hold up everything below them, in the order in which the page names them.
    if (!waits) while (next < inside.length && has(inside[next], t) && (next === 0 || ran[inside[next - 1]] <= t)) { run(inside[next], t); next += 1; }
    const open = waits || (next === inside.length && inside.every((id) => ran[id] <= t));
    if (marks.words === undefined && open && has("page", t) && has("style", t)) marks.words = t;
    if (marks.words !== undefined) ask("letters", t);
    if (waits) { if (ran.count === undefined && has("count", t)) run("count", t); for (const id of ["script", "pay"]) if (ran[id] === undefined && has(id, t) && has("page", t) && has("style", t) && (id === "script" || ran.script !== undefined)) run(id, t); }
    if (ran.script <= t) ask("basket", t); if (ran.count <= t) ask("seen", t);
    if (list.every((one) => has(one.id, t)) && inside.every((id) => ran[id] <= t)) break;
  }
  const see = (t) => Math.max(t, marks.words); Object.assign(marks, { letters: see(at.letters.done), photo: see(at.photo.done), buttons: see(ran.script), basket: see(at.basket.done) }); if (ran.pay) marks.pay = see(ran.pay);
  const end = Math.max(...Object.values(at).map((one) => one.done), ...Object.values(ran)), fetched = list.filter((one) => !at[one.id].stored);
  return { files: list.map((one) => ({ ...at[one.id], id: one.id, ran: ran[one.id] })), marks, end, kb: Math.round(fetched.reduce((n, one) => n + one.size, 0)), told: new Set(fetched.map((one) => one.host)).size, fetched: fetched.length, waited: marks.words - Math.max(at.page.done, at.style.done) };
};

/** What is on the screen at one moment. */
export const screen = (all, t) => Object.fromEntries(Object.entries(all.marks).map(([id, when]) => [id, when <= t]));
export const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;
const COUNT = ["No", "One", "Two", "Three"];
export const words = (on) => {
  const all = fetchAll(on), first = (all.marks.words / 1000).toFixed(2), held = all.waited > 15;
  const slow = on.has("slow") && on.has("others"), before = (all.waited / 1000).toFixed(2);
  const why = held && slow && !on.has("again") ? `The page and its style had come ${before} seconds before, and all that time you saw nothing. It waited for another company's script, which only counts visitors.`
    : held ? `The page and its style had come ${before} seconds before. It was held up by scripts${on.has("others") ? ", and two of them come from other companies. If one of those is slow, so is the shop" : ""}.`
    : slow && !on.has("again") ? "One script took three seconds more, and nobody noticed, as the page does not wait for it."
    : on.has("again") ? "Only what may have changed was fetched again. The rest was still on your computer." : on.has("far") ? "Most of that is waiting. There is a name to look up, and two round trips to the shop, before the browser can even ask for the page." : "The shop is close by, so a round trip takes almost no time.";
  return { title: `The first words are there after ${first} seconds`, say: why, told: `${COUNT[all.told]} ${all.told === 1 ? "company was" : "companies were"} asked for something, so ${all.told === 1 ? "it knows" : "each of them knows"} that you were here.` };
};
/** One file in words: when it was asked for, and how long it took. */
export const about = (id, all) => {
  const file = FILE[id], mine = all.files.find((one) => one.id === id); if (!mine) return null;
  return { title: file.what, from: `https://${HOSTS[file.host].name}${file.name}`, who: HOSTS[file.host].who, by: file.by, does: file.does, may: file.may, took: mine.stored ? "It was still on your computer, so nobody was asked." : `Asked for after ${seconds(mine.asked)}, and here after ${seconds(mine.done)}.${mine.opens ? ` First there was a name to look up, and a connection to make and lock: ${seconds(mine.opens.secure[1] - mine.asked)}.` : ""}` };
};
