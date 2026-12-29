// Tests for the industrial guide's drawings: what the small controller says in
// Modbus, the bytes printed in the guide, and the ways through the plant.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUMP, START, TANK, plain, settles, talk } from "../../field-guides/modbus.js";

let count = 0;
const ok = (value, words) => { count += 1; assert.ok(value, words); };
const same = (a, b, words) => { count += 1; assert.deepEqual(a, b, words); };
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

/* ---------- the controller ---------- */
// The messages below are worked out from the Modbus specification, field by field.
{
  const ask = talk({ id: 42, register: PUMP });
  same(plain(ask.question), "00 2A 00 00 00 06 01 03 00 28 00 01");
  same(plain(ask.answer), "00 2A 00 00 00 05 01 03 02 00 37");
  same(ask.registers, START, "a read changes nothing");
  const order = talk({ id: 43, register: PUMP, value: 60 });
  same(plain(order.question), "00 2B 00 00 00 06 01 06 00 28 00 3C");
  same(plain(order.answer), plain(order.question), "a write is answered with a copy of itself");
  same(order.registers, { [PUMP]: 60, [TANK]: START[TANK] });
  same(START, { [PUMP]: 55, [TANK]: 71 }, "the start is left alone");
  const lost = talk({ id: 65535, register: 900 });
  same(plain(lost.question), "FF FF 00 00 00 06 01 03 03 84 00 01");
  same(plain(lost.answer), "FF FF 00 00 00 03 01 83 02", "refused: the code with 128 added, then 2 for no such register");
  ok(lost.refused && !ask.refused && !order.refused);
  same(plain(talk({ id: 1, register: 900, value: 5 }).answer), "00 01 00 00 00 03 01 86 02");
}
for (const register of [PUMP, TANK, 900]) for (const value of [null, 0, 100]) {
  const { question, answer } = talk({ id: 7, register, value });
  for (const parts of [question, answer]) {
    const bytes = plain(parts).split(" ");
    ok(bytes.every((byte) => /^[0-9A-F]{2}$/.test(byte)), plain(parts));
    same(parseInt(bytes[4] + bytes[5], 16), bytes.length - 6, "the length counts what follows it");
    ok(parts.every((part) => part.says && part.says.length < 20), "labels stay short");
  }
}
same([Math.floor(settles(START[PUMP])), settles(0)], [START[TANK], 0], "the plant starts at rest");
ok(settles(77) > 100 && settles(76) < 100, "77 per cent is where it starts to overflow");

/* ---------- the guide ---------- */
const guide = read("field-guides/content/ics.md");
ok(!/[\u2013\u2014]/.test(guide), "no long dashes");
{ // the S7 message says how long it is, three times over
  const sample = guide.slice(guide.indexOf('title: "Read two bytes')).split("\n---")[0].split("\n").slice(1).join(" ").replace(/[[\]]/g, "").trim().split(/\s+/);
  same(sample.length, 31); same(parseInt(sample[2] + sample[3], 16), 31, "TPKT counts everything");
  same(sample[7], "32"); same(parseInt(sample[13] + sample[14], 16), sample.length - 17, "the length of the parameters");
  const item = sample.slice(19); same(parseInt(item[1], 16), item.length - 2, "the length of the item");
  same(parseInt(sample.slice(-3).join(""), 16) / 8, 4, "byte 4");
}
{ // every way goes from box to box, and an attack ends somewhere it can do harm
  const [stack, ways] = guide.slice(guide.indexOf("```levels") + 9).split("```")[0].split("\n---\n");
  const level = new Map(stack.trim().split("\n").filter((line) => !line.startsWith("wall")).flatMap((line) => {
    const [name, , boxes] = line.split(" :: ");
    return boxes.split(", ").map((box) => [box.split("[")[0], parseFloat(name)]);
  }));
  same(level.size, 19);
  const told = ways.split(/\n(?=(?:way|attack) :: )/);
  same(told.map((way) => way.trim().split(" :: ")[0]), ["way", "way", "attack", "attack", "attack", "attack"]);
  for (const way of told) {
    const steps = way.trim().split("\n").slice(1).map((line) => line.split(" :: "));
    for (const [box, words] of steps) { ok(level.has(box), box); ok(/\.$/.test(words), words); }
    const levels = steps.map(([box]) => level.get(box));
    if (way.trim().startsWith("way")) ok(levels.includes(3.5), "the good ways stop in the middle");
    else ok(!levels.includes(3.5) && levels.includes(0), "the attacks do not, and reach the machines");
  }
}
{ // what the guide links to exists, and its ports are the ones Observer gives
  const catalog = new Set(JSON.parse(read("observer/data/catalog.json")).entries.map((one) => one.id));
  const links = [...guide.matchAll(/\/observer\/\?id=([\w-]+)/g)].map((match) => match[1]);
  ok(links.length > 10); for (const id of links) ok(catalog.has(id), id);
  for (const [, slug] of guide.matchAll(/\/threat-actors\/([\w-]+)\//g)) ok(read(`threat-actors/${slug}/index.html`), slug);
  for (const port of [102, 502, 2404, 4840, 20000, 44818, 47808]) { ok(catalog.has(`port-${port}`), String(port)); ok(guide.includes(`target.port = ${port}`)); }
  ok(guide.includes("(102, 502, 2404, 4840, 20000, 44818, 47808)"), "both searches look for the same ports");
}
{ // without scripts the page still has everything
  const page = read("field-guides/ics/index.html");
  same((page.match(/class="lv-way"/g) ?? []).length, 6);
  ok(page.includes(plain(talk({ id: 42, register: TANK }).question)), "the first question is on the page");
}
console.log(`Field guide checks passed: ${count} assertions.`);
