import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { ACTS, PAGES, PARTS, PROGRAM, TABLES, give, owner, real } from "../../vms-and-containers/guest.js";
import { CHANGES, KEY, build, digest, holds, make, see, tar, untar } from "../../vms-and-containers/image.js";
import { ENDS, GROUPS, HOMES, REACH, REAL, ROADS, outcome } from "../../vms-and-containers/out.js";
import { KINDS, WAYS, between, shared, spans, starts } from "../../vms-and-containers/stacks.js";
import { CAN, PRESETS, WALLS, can, open, preset, verdict, why } from "../../vms-and-containers/walls.js";

/*
 * VMs and containers (/vms-and-containers/): the rules behind the five views, with no page.
 * What two apps share, what a VM can and cannot reach, what each wall of a container stops,
 * an image built for real, and which way out works. Run `node tests/vms-and-containers/run.mjs`.
 */
let count = 0;
const ok = (value, message) => { assert.ok(value, message); count += 1; };
const same = (a, b, message) => { assert.deepEqual(a, b, message); count += 1; };

/* ---------- side by side ---------- */
for (const way of WAYS) {
  for (const row of way.rows) { const parts = spans(row); same([parts[0].from, parts.at(-1).to], [0, way.cols.length - 1], `${way.id}: ${row[0]} goes all the way across`); ok(KINDS[row[0]], `${row[0]} is explained`); }
  same([way.rows[0][0], way.rows.at(-1)[0]], ["app", "iron"], `${way.id} goes from an app to the computer`);
  // Once two things stand on one layer, everything under it is shared as well.
  const joined = way.rows.map((row) => spans(row)[0].to >= 1); same(joined, [...joined].sort(), `${way.id}: what is shared stays shared further down`);
  ok(!joined[0], `${way.id}: the apps are apart`);
}
const wall = (id) => between(WAYS.find((one) => one.id === id)).kind;
same(Object.fromEntries(WAYS.map((one) => [one.id, wall(one.id)])), { none: "files", containers: "kernel", guarded: "kernel", vms: "hypervisor", small: "hypervisor", desktop: "hypervisor", laptop: "kernel", windows: "hypervisor" }, "what stands between them");
for (const way of WAYS) if (/container|Docker/i.test(way.name) && way.id !== "small") ok(shared(way).some((one) => one.kind === "kernel"), `${way.name} share a kernel`);
for (const id of ["vms", "small", "desktop"]) { ok(!shared(WAYS.find((one) => one.id === id)).some((one) => one.kind === "kernel"), `${id} do not`); ok(/Linux|operating system/.test(starts(WAYS.find((one) => one.id === id))), `${id} start a kernel`); }
ok(/Only the app/.test(starts(WAYS[1])) && starts(WAYS.at(-1)) === null, "a container only starts the app");

/* ---------- in a VM ---------- */
const all = [...Array(PAGES).keys()], owned = all.map((page) => owner(page));
same(Object.values(TABLES).flat().filter((page) => page >= 0).length, new Set(Object.values(TABLES).flat().filter((page) => page >= 0)).size, "no real page belongs to two");
ok(owned.filter((one) => one === "hypervisor").length === 2 && Object.values(TABLES).flat().every((page) => owned[page] !== "hypervisor"), "the hypervisor keeps its own to itself");
for (let page = -5; page < 200; page += 1) { const at = real(page); ok(["none", "not yet"].includes(at) || owner(at) === "shop", `whatever number the shop writes, it gets its own (${page})`); }
same(real(PROGRAM[0]), 3, "the shop's page 0 is the VM's page 2 and the computer's page 3");
let now = TABLES; const first = give(6, now); now = first.tables; same([real(6), real(6, now), owner(first.page), owner(first.page, now)], ["not yet", first.page, "free", "shop"], "a new page comes from the free ones");
for (let turn = 0; turn < 40; turn += 1) now = give(turn % 12, now).tables;
ok(all.every((page) => owner(page, now) === owned[page] || (owned[page] === "free" && owner(page, now) === "shop")), "handing out more never takes from anybody"); same(give(2).page, null, "nor gives twice");
const words = ACTS.find((one) => one.id === "read").steps.join(" "); ok(words.includes(`page ${PROGRAM[0]}`) && words.includes(`page ${TABLES.shop[PROGRAM[0]]}`), "the words agree with the tables");
ok(ACTS.find((one) => one.id === "more").steps[0].includes(`page ${PROGRAM[3]}`) && TABLES.shop[PROGRAM[3]] < 0, "and so do these");
for (const act of ACTS) { ok(PARTS.some((one) => one.id === act.part), act.id); ok(act.stops === act.steps.some((one) => /hypervisor (stops|holds|answers|takes|finds|may)|stops the VM|looked up|gives it to/.test(one) && !/reads both/.test(one)) || act.id === "reach", `${act.id}: the steps say whether it stops`); if (act.ends !== "real") ok(act.stops, `${act.id} needs the hypervisor`); }

/* ---------- in a container ---------- */
const up = (id) => new Set(PRESETS.find((one) => one.id === id).up), does = (id) => CAN.filter((one) => can(one, up(id))).map((one) => one.id);
same([does("program").length, does("docker"), does("privileged"), does("full")], [CAN.length, ["memory", "hole"], ["read", "driver", "corners", "memory", "hole"], ["hole"]], "what a thief can do in each");
// Every one of the 256 walls: putting one more up never lets somebody do more.
for (let mask = 0; mask < 2 ** WALLS.length; mask += 1) {
  const walls = new Set(WALLS.filter((_, k) => mask & (1 << k)).map((one) => one.id)), here = open(walls); ok(can(CAN.at(-1), walls), "a hole in the kernel is always there"); ok(verdict(walls).length > 8, "it has a name");
  for (const { id } of WALLS) if (!walls.has(id)) ok(open(new Set([...walls, id])) <= here, `putting up ${id} never makes it worse`);
  for (const one of CAN) { const told = why(one, walls); ok(typeof told === "string" && (can(one, walls) || told.length > 12), `${one.id} says why not`); if (!can(one, walls)) ok(!/^It may|^They are there/.test(told), `${one.id} agrees with itself`); }
}
for (const one of PRESETS) same(preset(new Set(one.up)), one.id, "a set of walls is known by its name"); same(preset(new Set(["name"])), null, "and any other is not");
for (const one of WALLS) for (const side of [one.in, one.out]) { same(side.length, 2, `${one.id} is shown up and down`); for (const lines of side) ok(lines.length >= 1 && lines.length <= 4 && lines.every((line) => line.length <= 46 && (!line.startsWith("`") || line.length <= 16)), `${one.id} fits`); }
ok(can(CAN[1], new Set(["programs", "files", "network", "name"])) && !can(CAN[1], up("docker")), "with every power, the walls round the files do not hold");

/* ---------- in an image ---------- */
const sha = (bytes) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
const packed = tar([["a/b.txt", "hello\n"], ["empty", ""], ["long", "x".repeat(1300)]], 0);
same(untar(packed), [["a/b.txt", 6, "hello\n"], ["empty", 0, ""], ["long", 1300, "x".repeat(1300)]], "a tar file can be read back"); same(packed.length % 512, 0, "in blocks of 512");
{ const label = packed.slice(0, 512), sum = parseInt(new TextDecoder().decode(label.slice(148, 154)), 8); label.fill(32, 148, 156); same(label.reduce((a, b) => a + b, 0), sum, "its label adds up"); }
same(await digest(packed), sha(packed), "a digest is a SHA-256");
const made = Object.fromEntries(await Promise.all(CHANGES.map(async ({ id }) => [id, await make(id)])));
for (const [id, one] of Object.entries(made)) {
  const list = JSON.parse(one.now.list); same(sha(one.now.list), one.now.digest, `${id}: the image's digest is that of its list`);
  same(list.layers.map((layer) => layer.digest), one.layers.map((layer) => layer.digest), `${id}: the list names each layer`);
  for (const layer of one.layers) { ok((sha(layer.bytes) === layer.digest) === !layer.broken, `${id}: layer ${layer.number} is what the list says, unless somebody changed it`); same(layer.leaks, holds(layer.bytes, KEY), "a key is found by looking at the bytes"); }
}
const fresh = (id) => made[id].layers.filter((one) => one.fresh).map((one) => one.number), hash = (id) => made[id].now.digest, first1 = made.written.now.digest;
same([fresh("written"), fresh("code"), fresh("base"), fresh("run"), fresh("byte"), fresh("name")], [[], [6], [1, 2, 3, 4, 5, 6], [], [], [6]], "which layers are built again");
for (const id of ["code", "base", "clean", "name"]) { ok(hash(id) !== first1, `${id} makes another image`); for (const layer of made[id].layers) same(layer.fresh, !made.written.layers.some((one) => one.digest === layer.digest), `${id}: a layer is new when its digest is`); }
for (const id of ["run", "byte"]) same(hash(id), first1, `${id} leaves the image as it was`);
same([made.written.layers.filter((one) => one.leaks).map((one) => one.number), made.clean.layers.filter((one) => one.leaks).length], [[3], 0], "the key is in layer 3, or nowhere");
{ const seen = see(made.written.layers); ok(!seen.files.some((one) => one.name.includes("deploy.key") || one.name.includes(".wh.")), "a container does not see the key"); same(seen.hidden, [{ name: "root/deploy.key", from: 3, by: 5 }], "but it is there"); }
same(see(made.clean.layers).hidden, [], "nothing to hide"); ok(see(made.run.layers, made.run.extra).files.some((one) => one.from === "own") && !see(made.run.layers).files.some((one) => one.from === "own"), "what a container writes goes with it");
same(made.byte.layers.filter((one) => one.broken).map((one) => one.number), [2], "the changed layer is found"); same((await build(made.written.now.lines)).digest, first1, "the same recipe makes the same image");

/* ---------- getting out ---------- */
const table = Object.fromEntries(ROADS.map(({ id }) => [id, Object.keys(HOMES).map((home) => outcome(home, id).result).join(" ")]));
same(table, { kernel: "out in in in", runtime: "out none in none", hypervisor: "none none out out", processor: "some some some some", powers: "out in in none", folder: "some some some some", controls: "out out out out", network: "some some some some", key: "out out out out" }, "which way out works");
for (const home of Object.keys(HOMES)) for (const { id, group, road } of ROADS) {
  const told = outcome(home, id), { walls } = HOMES[home]; ok(ENDS[told.result] && GROUPS[group] && told.words.length > 30, `${home}, ${id}`);
  ok(told.passed <= walls.length, "no more walls than there are"); ok((told.reach.length > 0) === ["out", "some"].includes(told.result), `${home}, ${id}: something is reached when they get out`); ok(told.reach.every((one) => REACH[one]), "and it has a name");
  ok((told.held === null) === ["out", "some"].includes(told.result), `${home}, ${id}: held by a wall, or not at all`); if (told.held) ok(walls.some((one) => one.id === told.held), "by a wall that is there"); if (road === "round") same(told.passed, 0, "going round breaks nothing");
}
for (const id of ["key", "controls", "network", "folder"]) same(new Set(Object.keys(HOMES).map((home) => outcome(home, id).result)).size, 1, `${id}: no kind of wall helps`);
// The two views must tell the same story: a hole in the kernel gets out only where the kernel is the wall.
for (const [home, way] of [["container", "containers"], ["small", "small"], ["vm", "vms"]]) same(outcome(home, "kernel").result === "out", wall(way) === "kernel", `${home} agrees with Side by side`);
same(REAL.map((one) => one.year), REAL.map((one) => one.year).sort().reverse(), "newest first"); for (const one of REAL) { ok(ROADS.some(({ id }) => id === one.road), one.name); ok(/^CVE-\d{4}-\d{4,}$/.test(one.id), one.id); }

/* ---------- the page and its words ---------- */
const read = (file) => readFileSync(new URL(`../../vms-and-containers/${file}`, import.meta.url), "utf8"), files = ["stacks.js", "guest.js", "walls.js", "image.js", "out.js", "containers-page.js", "containers.css", "index.html", "index.json"];
for (const file of files) { ok(!/[\u2013\u2014]/.test(read(file)), `${file} has no long dash`); if (file.endsWith(".js") && file !== "containers-page.js") ok(!/\bdocument\.|\bwindow\.|fetch\(/.test(read(file)), `${file} needs no page and no network`); }
const page = read("index.html"), index = JSON.parse(read("index.json"));
for (const id of ["side", "vm", "container", "image", "out"]) ok(page.includes(`data-view="${id}"`) && page.includes(`/vms-and-containers/#${id}"`), `the ${id} view is there`);
for (const one of REAL) ok(page.includes(one.id), `${one.id} is in the table`);
for (const [, name] of page.matchAll(/href="\/observer\/\?id=([^"]+)"/g)) ok(JSON.stringify(JSON.parse(readFileSync(new URL("../../observer/data/catalog.json", import.meta.url), "utf8"))).includes(`"${name}"`), `${name} is a page in Observer`);
const known = new Set(["", "side", "vm", "container", "image", "out", ...WAYS.map((one) => `side-${one.id}`), ...ACTS.map((one) => `vm-${one.id}`), ...PRESETS.map((one) => `container-${one.id}`), ...CHANGES.map((one) => `image-${one.id}`), ...Object.keys(HOMES).flatMap((home) => ROADS.map((one) => `out-${home}-${one.id}`))]);
for (const one of index.entries) ok(known.has(one.href.split("#")[1] ?? ""), `${one.label} goes somewhere`);
for (const [, id] of page.matchAll(/href="\/vms-and-containers\/#([^"]+)"/g)) ok(known.has(id), `#${id} goes somewhere`);
console.log(`VMs and containers: ${count} checks passed`);
