// Checks that Space desk puts satellites where they really are, that its groups,
// stories and words are right, and that the fetcher turns down a bad answer.
// sgp4.mjs is the full published method, used here only to measure the page's
// faster one. sample.csv is a few real rows of CelesTrak's list.
// Run: node tests/space-desk/run.mjs
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DAY, EARTH, GEO, RAD, above, lit, locate, locateAll, look, nextPass, over, spin, spot, sun, track, unpack } from "../../space-desk/orbit.js";
import * as desk from "../../space-desk/desk-model.js";
import { FLAG_SIZE, OWNERS, flagUrl, ownerOf } from "../../space-desk/owners.js";
import { OLDEST, addOwners, ownersIn, pack, readList, readOwners } from "../../scripts/lib/space-list.mjs";
import { sgp4 } from "./sgp4.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "../..");
const text = (path) => readFileSync(resolve(ROOT, path), "utf8"); const read = (path) => JSON.parse(text(path));
let checks = 0; let failures = 0;
const expect = (what, ok) => { checks += 1; if (!ok) { failures += 1; console.error(`  FAIL ${what}`); } };
const same = (what, got, want) => expect(`${what}: got ${JSON.stringify(got)}`, JSON.stringify(got) === JSON.stringify(want));
const near = (what, got, want, by) => expect(`${what}: got ${got}, want ${want} give or take ${by}`, Math.abs(got - want) <= by);
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* ---------- where a satellite is ---------- */
// The test case printed in Spacetrack Report No. 3, which the full method must match.
const printed = { n: 16.05824518, e: 0.0086731, i: 72.8435 * RAD, node: 115.9689 * RAD, peri: 52.6988 * RAD, mean: 110.5714 * RAD, bstar: 0.66816e-4 };
for (const [minutes, want] of [[0, [2328.97048951, -5995.22076416, 1719.97067261]], [360, [2456.10705566, -6071.9385376, 1222.89727783]], [1440, [2742.55133057, -6079.67144775, -326.38095856]]]) near(`the full method, ${minutes} minutes on`, apart(sgp4(printed, minutes), want), 0, 0.05);

const csv = text("tests/space-desk/sample.csv"); const list = readList(csv); const when = Date.parse("2026-12-23T15:00:00Z");
const packed = pack(list, when); const sky = unpack(JSON.parse(JSON.stringify(packed)));
same("every row of the sample is read and kept", [list.length, sky.count], [csv.trim().split("\n").length - 1, list.length]);
const drag = new Map(csv.trim().split("\n").slice(1).map((line) => { const row = line.split(","); return [Number(row[11]), Number(row[14])]; }));
for (const one of list.filter((item) => item.n > 6.4)) for (const hours of [0, 12, 24]) {
  const time = when + hours * 3_600_000; const [x, y, z] = sgp4({ ...one, bstar: drag.get(one.id) }, (time - one.time) / 60_000); const s = spin(time);
  const real = [x * Math.cos(s) + y * Math.sin(s), y * Math.cos(s) - x * Math.sin(s), z];
  near(`${one.name}, ${hours} hours after the list`, apart(locate(sky, sky.index.get(one.id), time, [0, 0, 0]), real), 0, 30);
}
{
  const luch = sky.index.get(list.find((one) => one.name.startsWith("LUCH")).id); const a = over(locate(sky, luch, when, [0, 0, 0])), b = over(locate(sky, luch, when + DAY, [0, 0, 0]));
  near("a satellite in the ring hangs at 35,786 km", a.height, 35786, 60); near("and stays over one spot", a.lon, b.lon, 0.2); near("over the equator", a.lat, 0, 0.3);
  const all = locateAll(sky, when); expect("placing them all gives what placing one gives", apart(all.subarray(luch * 3, luch * 3 + 3), locate(sky, luch, when, [0, 0, 0])) < 0.01);
  const path = track(sky, 0, when, 60); expect("a path begins at the satellite and is one lap long", path.length === 183 && apart(path, locate(sky, 0, when, [0, 0, 0])) < 0.01);
}
near("the Earth's turn at noon on 1 January 2000", spin(Date.parse("2000-01-01T12:00:00Z")) / RAD, 280.4606, 0.001);

/* ---------- the Sun, the ground and the sky ---------- */
const under = (time) => { const [x, y, z] = sun(Date.parse(time)); return { lat: Math.asin(z) / RAD, lon: Math.atan2(y, x) / RAD }; };
near("the Sun is over the northern tropic in June", under("2026-06-21T12:00:00Z").lat, 23.44, 0.05); near("and the southern one in December", under("2026-12-21T12:00:00Z").lat, -23.44, 0.05);
near("it crosses the equator at the March equinox", under("2026-03-20T14:46:00Z").lat, 0, 0.05); near("at noon it is over Greenwich, less the clock's quarter hour", under("2026-11-03T12:00:00Z").lon, -4.1, 0.3);
expect("sunlight reaches the near side, and past the edge of the shadow", lit([7000, 0, 0], [1, 0, 0]) && !lit([-7000, 0, 0], [1, 0, 0]) && lit([-7000, 6500, 0], [1, 0, 0]));
for (const [lat, lon] of [[51.51, -0.13], [-33.87, 151.21], [0, 180], [89, 10]]) { const { at } = spot(lat, lon); const back = over(at); expect(`${lat}, ${lon} there and back`, Math.abs(back.lat - lat) < 1e-4 && Math.abs(back.lon - lon) < 1e-4 && Math.abs(back.height) < 0.01); }
{
  const home = spot(51.5, 0); const lift = (from, up, east, north) => from.at.map((v, k) => v + from.up[k] * up + from.east[k] * east + from.north[k] * north);
  near("straight up", look(home, lift(home, 500, 0, 0)).high, 90, 0.01); const east = look(home, lift(home, 500, 500, 0)); near("half way up", east.high, 45, 0.01); near("in the east", east.way, 90, 0.01); near("in the north-west", look(home, lift(home, 100, -300, 300)).way, 315, 0.01);
  near("Berlin is east of London", look(spot(51.5, 0), spot(52.5, 13.4).at).way, 78, 2); near("and Paris is south of it", look(spot(51.5, 0), spot(48.9, 2.35).at).way, 149, 2);
  const kasat = look(spot(51.51, -0.13), locate(sky, sky.index.get(list.find((one) => one.name.includes("KA-SAT")).id), when, [0, 0, 0])); near("a dish in London points at 168 degrees for a satellite at 9 east", kasat.way, 168.4, 0.3); near("and 30 degrees up", kasat.high, 30.4, 0.3);
  expect("above and below the horizon", above(home, lift(home, 1, 900, 0), 0) && !above(home, lift(home, -1, 900, 0), 0));
  same("compass words", [0, 44, 46, 180, 337, 359].map(desk.toward), ["north", "north-east", "north-east", "south", "north-west", "north"]);
  const top = desk.onDome({ high: 90, way: 0 }, 100), e = desk.onDome({ high: 0, way: 90 }, 100), n = desk.onDome({ high: 0, way: 0 }, 100); expect("on the sky disc north is up and east is left", Math.hypot(...top) < 0.01 && Math.abs(e[0] + 100) < 0.01 && Math.abs(n[1] + 100) < 0.01);
  const station = sky.index.get(25544); const pass = nextPass(sky, station, home, when); const high = (time) => look(home, locate(sky, station, time, [0, 0, 0])).high;
  expect("the space station's next pass rises, peaks and sets", pass && !pass.now && Math.abs(high(pass.start) - 10) < 0.3 && high(pass.end) < 10 && pass.high > 10 && pass.end - pass.start < 12 * 60_000);
  let missed = false; for (let time = when; time < pass.start - 1000; time += 20_000) if (high(time) >= 10) missed = true; expect("and no earlier pass was missed", !missed);
  expect("no pass is given for one that hangs still", nextPass(sky, sky.index.get(list.find((one) => one.name.startsWith("LUCH")).id), home, when) === null);
}
{ const { right, up, front } = desk.axes(30, 40); const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; expect("the camera's axes are square to each other", [dot(right, up), dot(up, front), dot(right, front)].every((v) => Math.abs(v) < 1e-9)); near("and look at the right spot", over(front.map((v) => v * 7000)).lon, 30, 1e-6); }

/* ---------- the list ---------- */
{
  const [head, first] = csv.split("\n"); const row = (changes) => { const cells = first.split(","); for (const [k, v] of Object.entries(changes)) cells[k] = v; return cells.join(","); };
  same("an id is read once, from its newest row", readList([head, row({ 2: "2026-12-20T00:00:00" }), row({ 0: "NEWER" }), row({ 2: "2026-12-21T00:00:00" })].join("\n")).map((one) => one.name), ["NEWER"]);
  same("rows that make no sense are dropped", readList([head, row({ 3: "nonsense" }), row({ 4: "1.4" }), row({ 11: "-3" }), row({ 2: "never" }), "short,row"].join("\n")).length, 0);
  same("names keep to plain characters, and a quoted name may hold a comma", readList([head, row({ 0: "\"A, B\u202e\u0007 \"" })].join("\n"))[0].name, "A, B");
  same("a six-digit id fits", unpack(pack(readList([head, row({ 11: "270123" })].join("\n")), when)).ids[0], 270123);
  same(`one not measured for ${OLDEST} days is left out`, pack(readList([head, row({ 2: "2026-11-01T00:00:00" })].join("\n")), when).id.length, 0);
  let message = ""; try { readList("<html>busy</html>"); } catch (error) { message = error.message; } expect("a page that is not the list is refused", /has no OBJECT_NAME/.test(message));
}
const saved = read("space-desk/data/satellites.json"); const real = unpack(saved); const then = real.at;
expect(`the saved list is whole (${real.count})`, real.count > 10_000 && ["id", "n", "slow", "e", "i", "node", "peri", "along"].every((key) => saved[key].length === real.count) && !Number.isNaN(then));
{ locateAll(real, then); let wrong = 0; for (let k = 0; k < real.count; k += 1) { const far = Math.hypot(real.place[k * 3], real.place[k * 3 + 1], real.place[k * 3 + 2]); if (!(far > EARTH && far < 700_000)) wrong += 1; } same("none of them is under the ground", wrong, 0); }

/* ---------- groups, names and finding one ---------- */
const { of, counts } = desk.sortFamilies(real);
expect("the groups add up", Object.values(counts).reduce((a, b) => a + b) === real.count && desk.FAMILIES.every(([key]) => counts[key] > 50)); expect("Starlink is the biggest", counts.starlink > real.count / 2);
{ const group = (name) => desk.FAMILIES[of[real.names.findIndex((one) => one.startsWith(name))]]?.[0]; same("one of each", ["STARLINK-", "ONEWEB-", "NAVSTAR", "LANDSAT 8", "EUTELSAT 10B", "HST"].map(group), ["starlink", "net", "nav", "watch", "ring", "rest"]); }
same("names in capitals are made easier to read", ["EUTELSAT 10B", "NAVSTAR 43 (USA 132)", "SES-14", "HST"].map(desk.nice), ["Eutelsat 10B", "Navstar 43 (USA 132)", "SES-14", "Hubble Space Telescope"]);
const found = (words) => real.names[desk.find(real, words)[0]];
same("finding one", [found("iss"), found("25544"), found("hubble"), found("Ka-Sat"), found("viasat 9a"), found("  olymp-k 2 "), desk.find(real, "zzzz").length, desk.find(real, " - ").length], ["ISS (ZARYA)", "ISS (ZARYA)", "HST", found("eutelsat ka-sat 9a"), found("eutelsat ka-sat 9a"), found("luch-5x"), 0, 0]);
expect("no more than asked for", desk.find(real, "starlink", 4).length === 4);

/* ---------- the stories ---------- */
const stories = read("space-desk/content/stories.json").stories ?? read("space-desk/content/stories.json"); const london = { ...spot(51.51, -0.13), name: "London" }; const page = text("space-desk/index.html");
same("twelve stories, in order of year", [stories.length, stories.every((s, k) => !k || s.year >= stories[k - 1].year), new Set(stories.map((s) => s.id)).size], [12, true, 12]);
for (const story of stories) {
  const line = desk.now(story, real, london, then); expect(`${story.id}: is on the saved list, with a live line ("${line}")`, line.length > 20 && !/no longer|None of them|NaN|undefined|null|Infinity/.test(line));
  expect(`${story.id}: has sources, a lesson and a view`, story.sources.length && story.sources.every((s) => /^https:\/\//.test(s.url ?? s[1] ?? s.href)) && story.lesson && ["near", "low", "middle", "ring"].includes(story.view)); expect(`${story.id}: is on the page`, page.includes(`id="${story.id}"`));
  if (story.sat) { const k = real.index.get(story.sat); if (story.view === "near") expect(`${story.id}: the close-up is of one in the ring`, desk.inRing(real, k)); expect(`${story.id}: says so when it leaves the list`, /no longer/.test(desk.now(story, { ...real, index: new Map() }, london, then))); }
  expect(`${story.id}: no em dashes`, !JSON.stringify(story).includes("\u2014"));
}
{ const luch = real.index.get(stories.find((s) => s.id === "luch-5x").sat); const [[, km], [, next]] = desk.neighbours(real, luch, then, 2); expect("neighbours come nearest first", km > 0 && km <= next && km < 5000); }
for (const link of stories.flatMap((s) => (s.links ?? []).map((l) => l.url ?? l.href ?? l[1]))) { const [path, id] = link.split("#"); const target = text(`${path.replace(/^\//, "")}index.html`); expect(`${link} is there`, !id || target.includes(`id="${id}"`)); }

/* ---------- owners and flags ---------- */
{
  const codes = saved.owners.split(" "); same("every owner in the saved list has a name", codes.filter((code) => !OWNERS[code]), []); expect("every satellite in it has an owner's code", real.owner.length === real.count && real.owner.every(Boolean));
  const flags = new Set(Object.values(OWNERS).flatMap(([, ...list]) => list)); same("every flag has a picture", [...flags].filter((flag) => !existsSync(resolve(ROOT, `.${flagUrl(flag)}`))), []);
  same("and no picture is left over", readdirSync(resolve(ROOT, "space-desk/flags")).filter((file) => file.endsWith(".webp") && !flags.has(file.slice(0, -5))), []); expect("the pictures keep their licence", /MIT License/.test(text("space-desk/flags/LICENSE.txt")));
  expect("names are clean, and none is shown twice with two flags", Object.values(OWNERS).every(([name, ...list]) => name === name.trim() && name.length > 3 && list.length < 6) && FLAG_SIZE.join() === "20,15");
  const whose = (name) => { const k = real.names.findIndex((one) => one.startsWith(name)); const { name: owner, flags: shown } = ownerOf(real.names[k], real.owner[k]); return [owner, ...shown].join("|"); };
  same("owners that are easy to check", ["HST", "CSS (TIANHE)", "LUCH-5X", "ONEWEB-0012", "ANIK F1R", "ISS (ZARYA)", "METEOSAT-11", "INTELSAT 10-02", "INMARSAT 4-F1", "ST-2"].map(whose), ["United States|us", "China|cn", "Russia|ru", "United Kingdom|gb", "Canada|ca", "United States, Russia, Europe, Japan and Canada|us|ru|eu|jp|ca", "EUMETSAT, Europe's weather satellite agency|eu", "SES, Luxembourg|lu", "Viasat, United States|us", "Singapore and Taiwan|sg|tw"]);
  same("owners the catalogue has wrong", ["EUTELSAT KA-SAT 9A", "GSAT0101", "ES'HAIL 1"].map(whose), ["Viasat, United States|us", "European Union|eu", "Qatar|qa"]);
  same("an owner nobody has heard of", ownerOf("X", "ZZZ"), { name: "Not known yet", flags: [] });
  for (const story of stories.filter((one) => one.id !== "ring")) {
    const list = story.sat ? [real.index.get(story.sat)] : desk.members(real, story.set); const wants = ownerOf(story.name, story.owner);
    expect(`${story.id}: the owner on the page is the owner in the list`, OWNERS[story.owner] && list.filter((k) => JSON.stringify(ownerOf(real.names[k], real.owner[k])) === JSON.stringify(wants)).length > list.length * 0.9); expect(`${story.id}: with a flag`, wants.flags.length > 0 && page.includes(`${wants.name}</p>`));
  }
  same("the high ring has no one owner", stories.find((one) => one.id === "ring").owner, undefined);
  const three = readOwners("OBJECT_NAME,NORAD_CAT_ID,OWNER\nA,5,US\n\"B, C\",7,PRC\nD,x,US\nE,9,<b>\n"); same("reading owners", [...three], [[5, "US"], [7, "PRC"]]);
  const tiny = addOwners({ id: [5, 2, 2] }, three, "then"); same("adding them", [tiny.owners, tiny.owner, tiny.ownersAsked], ["UNK US PRC", [1, 2, 0], "then"]); same("and getting them back", [...ownersIn(tiny)], [[5, "US"], [7, "PRC"]]); same("a list without owners", [ownersIn({ id: [1] }).size, ownersIn(null).size, unpack({ ...saved, owners: undefined }).owner], [0, 0, undefined]);
}

/* ---------- places and age ---------- */
const places = read("space-desk/content/places.json").places.map(([name, lat, lon, zones]) => ({ name, lat, lon, zones: (zones ?? "").split(" ").filter(Boolean) }));
expect("every city is on the globe, once", places.every((p) => Math.abs(p.lat) < 90 && Math.abs(p.lon) <= 180) && new Set(places.map((p) => p.name)).size === places.length); const zones = places.flatMap((p) => p.zones); expect("no time zone belongs to two cities", new Set(zones).size === zones.length);
same("the clock says where you are", [["Europe/London", 0], ["America/New_York", 300], ["Asia/Tokyo", -540]].map(([zone, offset]) => desk.guess(places, zone, offset).name), ["London", "New York", "Tokyo"]); near("an unknown zone goes by the hour", desk.guess(places, "Etc/Nowhere", -600).lon, 150, 12);
same("how old the orbits are", [0.5, 1.5, 2.5, 9].map((days) => desk.age(new Date(then).toISOString(), then + days * DAY).text), ["Orbits from today", "Orbits from yesterday", "Orbits from 2 days ago", "Orbits from 9 days ago, so low satellites may be well off"]);
same("how long a lap takes", [desk.lap(92.7), desk.lap(717.9), desk.lap(1436.1)], ["93 minutes", "12 hours", "23 hours 56 minutes"]);

/* ---------- the land ---------- */
const land = read("space-desk/land.json"); const isLand = (lat, lon) => { const row = land.rows[Math.floor((90 - lat) / 180 * land.rows.length)]; const col = (lon + 180) / 360 * land.cols; for (let k = 0; k < row.length; k += 2) if (col >= row[k] && col < row[k + 1]) return true; return false; };
same("land where there is land", [[52.5, -1.5], [40, -100], [-25, 135], [0, 25], [-85, 0], [60, 100]].map(([lat, lon]) => isLand(lat, lon)), Array(6).fill(true)); same("sea where there is sea", [[0, -30], [-50, 100], [40, -40], [0, -140], [57, 3]].map(([lat, lon]) => isLand(lat, lon)), Array(5).fill(false));

/* ---------- the fetcher: one request, and the last list is kept if it goes wrong ---------- */
{
  const folder = mkdtempSync(join(tmpdir(), "space-desk-")); const file = join(folder, "satellites.json"); const hook = join(folder, "hook.mjs"); copyFileSync(resolve(ROOT, "space-desk/data/satellites.json"), file); const before = { ...saved, checked: "2026-01-01T00:00:00.000Z" };
  const run = (answer, old = before, more = []) => {
    writeFileSync(file, JSON.stringify(old)); writeFileSync(hook, `let asked = 0; globalThis.fetch = async () => { asked += 1; ${answer} }; process.on("exit", () => console.log("asked", asked));`);
    const done = spawnSync(process.execPath, ["--import", `file://${hook.replaceAll("\\", "/").replace(/^(?=\w:)/, "/")}`, resolve(ROOT, "scripts/fetch-space-desk.mjs"), folder, ...more], { encoding: "utf8" });
    return { code: done.status, asked: Number(/asked (\d+)/.exec(done.stdout)?.[1]), kept: JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), asked: undefined }) === JSON.stringify({ ...old, asked: undefined }), noted: Date.now() - Date.parse(JSON.parse(readFileSync(file, "utf8")).asked ?? 0) < 60_000, say: done.stderr + done.stdout, left: readdirSync(folder).length };
  };
  for (const [what, answer] of [["a 403", "return new Response('no', { status: 403 });"], ["a 500", "return new Response('', { status: 500 });"], ["a web page", "return new Response('<html>busy</html>');"], ["a list cut short", `return new Response(${JSON.stringify(csv)});`], ["no answer", "throw new Error('timed out');"]]) {
    const { code, asked, kept, left, noted } = run(answer); same(`${what}: asked once, failed, kept the last list and noted when`, [code, asked, kept, left, noted], [1, 1, true, 2, true]);
    const turned = JSON.parse(readFileSync(file, "utf8")); for (const more of [[], ["--owners"]]) { const next = run("return new Response('');", turned, more); same(`${what}: not asked again soon after${more.length ? ", for the owners either" : ""}`, [next.code, next.asked, next.kept], [0, 0, true]); }
    const later = run(answer, { ...turned, asked: new Date(Date.now() - 3 * 3_600_000).toISOString() }); same(`${what}: asked again once two hours have gone by`, [later.code, later.asked], [1, 1]);
  }
  const soon = run("return new Response('');", { ...saved, checked: new Date(Date.now() - 3_600_000).toISOString() }); same("within two hours it does not ask at all", [soon.code, soon.asked, soon.kept], [0, 0, true]);
  const many = `const row = ${JSON.stringify(csv.split("\n")[1])}.split(","); row[2] = new Date().toISOString().slice(0, -1); const rows = [${JSON.stringify(csv.split("\n")[0])}]; for (let k = 1; k <= 10500; k += 1) { row[11] = String(k); rows.push(row.join(",")); } return new Response(rows.join("\\n"));`;
  const good = run(many); same("a good answer replaces the list", [good.code, good.asked, good.kept, JSON.parse(readFileSync(file, "utf8")).id.length], [0, 1, false, 10500]); expect("and the note of the request goes with it", !("asked" in JSON.parse(readFileSync(file, "utf8"))));
  { const now = JSON.parse(readFileSync(file, "utf8")); const by = ownersIn(now); same("and the owners already known stay", [by.get(900), now.ownersAsked], [ownersIn(saved).get(900), saved.ownersAsked]); }
  // Owners: once a week, and a refusal is not met with another request.
  const last = () => JSON.parse(readFileSync(file, "utf8")); const long = { ...saved, ownersAsked: "2026-01-01T00:00:00.000Z" };
  const week = run("return new Response('');", { ...saved, ownersAsked: new Date(Date.now() - 6 * DAY).toISOString() }, ["--owners"]); same("owners are not asked for twice in a week", [week.code, week.asked, week.kept], [0, 0, true]);
  for (const [what, answer] of [["refused", "return new Response('no', { status: 403 });"], ["a web page", "return new Response('<html>busy</html>');"], ["cut short", "return new Response('NORAD_CAT_ID,OWNER\\n5,US');"]]) {
    const { code, asked } = run(answer, long, ["--owners"]); same(`owners ${what}: asked once, failed, and kept what it had`, [code, asked, last().owners === saved.owners, last().names === saved.names], [1, 1, true, true]); expect(`owners ${what}: not asked for again until next week`, Date.now() - Date.parse(last().ownersAsked) < 60_000);
  }
  const fresh = run(`const rows = ["NORAD_CAT_ID,OWNER"]; for (let k = 1; k <= 20000; k += 1) rows.push(k + ",NOR"); rows.push("25544,QQQ"); return new Response(rows.join("\\n"));`, long, ["--owners"]); const got = ownersIn(last());
  same("new owners replace the old ones, and the rest stay", [fresh.code, fresh.asked, got.get(900), got.get(20580), last().names === saved.names], [0, 1, "NOR", "US", true]); expect("a code without a name is pointed out", /::warning::.*QQQ/.test(fresh.say));
  rmSync(folder, { recursive: true, force: true });
}
expect("GEO is where a lap takes a day", Math.abs(GEO - (EARTH + 35786)) < 5);

console.log(`Space desk: ${checks} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
