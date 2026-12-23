// Checks the malware museum without a page: that each exhibit's rules match the
// reports it cites, that every one can be set off and then stopped, and that
// nothing in the folder is, or could be mistaken for, the real thing.
// Run: node tests/outbreaks/run.mjs
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PALETTE, ROWS, Screen, canDraw, wrap } from "../../outbreaks/pixels.js";
import { CREDITS, NORMAL_HZ, RESTARTS, ROTORS, SERVERS, SYMBOLS, casino, clock, landing, loose, ransom, readStopped, rotorsAt, scramble, seeded, shuffled, slammer, spin, toColumns, unscramble } from "../../outbreaks/model.js";
import { EXHIBITS } from "../../outbreaks/exhibits.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
let checks = 0; let failures = 0;
const expect = (what, ok) => { checks += 1; if (!ok) { failures += 1; console.error(`  FAIL ${what}`); } };
const same = (what, got, want) => expect(`${what}: got ${JSON.stringify(got)}`, JSON.stringify(got) === JSON.stringify(want));

/* ---------- Cascade ---------- */
const columns = toColumns([{ text: "AB" }, { text: "" }, { text: "C" }], 3, 5);
same("letters with nothing under them", loose(columns), [[0, 0], [0, 2], [1, 0]]);
same("a letter lands on the one below, or on the floor", [landing(columns[0], 0), landing(columns[0], 2), landing(columns[1], 0)], [1, 4, 4]);
const letters = (cells) => cells.flat().filter(Boolean).map((cell) => cell.ch).sort().join("");
const before = letters(columns);
for (let next = loose(columns); next.length; next = loose(columns)) {
  const [x, y] = next[0]; const to = landing(columns[x], y);
  [columns[x][y], columns[x][to]] = [null, columns[x][y]];
}
same("no letter is lost on the way down", letters(columns), before);
same("each letter remembers where it came from", columns[0].filter(Boolean).map((cell) => cell.home).sort(), [0, 2]);

/* ---------- AIDS disk ---------- */
const every = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
expect("no two letters are swapped for the same one", new Set(scramble(every)).size === every.length);
for (const name of [every, "REPORT.DOC", "BUDGET 89.WKS", ""]) same(`"${name}" comes back`, unscramble(scramble(name)), name);
expect("a scrambled name cannot be read", scramble("REPORT.DOC") !== "REPORT.DOC");
same("restarts before it locks", RESTARTS, 90);

/* ---------- Casino ---------- */
same("how a spin ends", [casino(["£", "£", "£"], 0), casino(["?", "?", "?"], 4), casino(["¢", "¢", "¢"], 4), casino(["£", "?", "£"], 1), casino(["£", "?", "£"], 0)], ["won", "lost", "again", "again", "lost"]);
const random = seeded(7); let wins = 0;
for (let game = 0; game < 4000; game++) {
  let end = "again";
  for (let left = CREDITS - 1; end === "again"; left--) end = casino(spin(random), left);
  if (end === "won") wins += 1;
}
expect(`the house nearly always wins (${wins} of 4000)`, wins > 400 && wins < 1000);
expect("every symbol can be drawn", SYMBOLS.every(canDraw));

/* ---------- SQL Slammer: CAIDA's figures ---------- */
same("it starts with one server", slammer(0), 1);
expect("it doubles every 8.5 seconds in the first minute", [8.5, 17, 34].every((t, i) => Math.abs(slammer(t) - 2 ** [1, 2, 4][i]) <= 1));
expect("over 90 in 100 within ten minutes", slammer(600) > SERVERS * 0.9);
expect("it never goes down, or past the number of servers", Array.from({ length: 1200 }, (_, t) => slammer(t)).every((n, t, all) => n <= SERVERS && (!t || n >= all[t - 1])));
same("each server falls once", [...shuffled(500, seeded(1))].sort((a, b) => a - b), Array.from({ length: 500 }, (_, i) => i));

/* ---------- Stuxnet: the Symantec and ISIS figures ---------- */
same("the rotor speeds", ROTORS.map((step) => step.hz), [1064, 1410, 1064, 2, 1064]);
const round = ROTORS.reduce((sum, step) => sum + step.show, 0);
same("the cycle repeats", [rotorsAt(0).hz, rotorsAt(5).hz, rotorsAt(13).hz, rotorsAt(round + 5).round], [NORMAL_HZ, 1410, 2, 1]);

/* ---------- WannaCry ---------- */
same("the price doubles after three days", [ransom(71.9).price, ransom(72).price], [300, 600]);
same("files go after seven", [ransom(167.9).gone, ransom(168).gone, ransom(200).toLoss], [false, true, 0]);
same("the clocks", [clock(72), clock(1.5), clock(-3)], ["03:00:00:00", "00:01:30:00", "00:00:00:00"]);

/* ---------- what was saved ---------- */
const known = Object.keys(EXHIBITS);
for (const junk of [null, 3, "x", [], {}, { stopped: "cascade" }, { stopped: ["gone", "__proto__", 4] }]) same(`${JSON.stringify(junk)} is no progress`, readStopped(junk, known), []);
same("kept in order, once each", readStopped({ stopped: ["wannacry", "cascade", "cascade"] }, known), ["cascade", "wannacry"]);

/* ---------- the screen ---------- */
same("sixteen colours", PALETTE.length, 16);
expect("long lines wrap inside the width", wrap("To everyone on the second floor. Some of you say that letters fall.", 20).every((line) => line.length <= 20));

/* ---------- every exhibit, set off and stopped ---------- */
const { exhibits } = JSON.parse(read("outbreaks/content/exhibits.json"));
same("the stories and the drawings match", exhibits.map((e) => e.id), known);

// A stage with no page. Time passes only when the test says so.
const play = (id, wide) => {
  const undrawable = new Set(); const cut = new Set(); const said = []; let step = null; let screen = null; let actions = []; let stopped = 0; let shown = 0;
  class Watched extends Screen {
    write(x, y, text, colour, back, size = 1) {
      if (!canDraw(String(text))) undrawable.add(String(text));
      if (x < 0 || x + String(text).trimEnd().length * 8 * size > this.width || y < 0 || y + 8 * size > ROWS) cut.add(String(text));
      return super.write(x, y, text, colour, back, size);
    }
  }
  EXHIBITS[id]({
    wide, random: seeded(11), sound: { on: false, set() {}, siren() {}, stop() {} },
    screen: (columns) => screen = new Watched(columns), show: () => { shown += 1; },
    run: (fn) => { step = fn; }, halt: () => { step = null; },
    say: (text) => said.push(text), actions: (list) => { actions = list; }, stopped: () => { stopped += 1; }
  });
  const pass = (seconds, until = () => false) => {
    for (let t = 0; t < seconds && step && !until(); t += 0.05) { const running = step; if (!running(0.05) && step === running) step = null; }
  };
  return { undrawable, cut, said, pass, press: (label) => { const found = actions.find((a) => a.label.startsWith(label)); if (!found) throw new Error(`${id}: no "${label}" among ${actions.map((a) => a.label).join(", ") || "no buttons"}`); found.run(); }, get actions() { return actions; }, get stopped() { return stopped; }, get shown() { return shown; }, get size() { return screen && [screen.width, ROWS]; } };
};
// What to press, in order, to set each one off and then stop it.
const PATHS = {
  cascade: ["Wait a few minutes", "Clean the file"], aids: ["Install the disk", "Run the free cure"], ambulance: ["Run a program", "Delete the infected files"],
  casino: ["Wait for 15 August", "Switch off, use a backup"], happy99: ["Open the greeting", "Send an email", "Lock the network file", "Send an email"], iloveyou: ["Open the attachment", "Show file extensions"],
  "sql-slammer": ["Release the worm", "Block UDP port 1434"], blaster: ["Go online", "Run shutdown -a"], stuxnet: ["Plug in the USB stick", "Check the rotors yourself"],
  industroyer: ["Wait until midnight", "Close the breakers by hand"], wannacry: ["Leave it for later", "Register the web address"], notpetya: ["Install the update", "Pull the plug"]
};
same("a path for every exhibit", Object.keys(PATHS), known);
for (const id of known) for (const wide of [true, false]) {
  const where = `${id}${wide ? "" : " on a phone"}`;
  try {
    const stage = play(id, wide);
    expect(`${where} draws something and says what it is before anything is pressed`, stage.shown > 0 && stage.said.length === 1 && stage.actions.length > 0 && !stage.stopped);
    PATHS[id].forEach((label, i) => {
      // Wait for the button, as a visitor would.
      stage.pass(40, () => stage.actions.some((a) => a.label.startsWith(label)));
      if (i === PATHS[id].length - 1) expect(`${where} is not stopped too early`, !stage.stopped);
      stage.press(label); stage.pass(2);
    });
    stage.pass(40, () => stage.stopped > 0);
    expect(`${where} can be stopped`, stage.stopped === 1);
    stage.pass(20);
    same(`${where}: words the font cannot draw`, [...stage.undrawable], []);
    same(`${where}: words that run off the screen`, [...stage.cut], []);
    expect(`${where} explains itself in short sentences`, stage.said.every((text) => text.length <= 150 && /[.?]$/.test(text)));
  } catch (error) { expect(`${where}: ${error.message}`, false); }
}
// Left alone, each one must run its course without an error.
for (const id of known) {
  try { const stage = play(id, true); stage.press(PATHS[id][0]); stage.pass(150); expect(`${id} is not stopped by waiting`, !stage.stopped); same(`${id} left alone: words the font cannot draw or that run off the screen`, [...stage.undrawable, ...stage.cut], []); }
  catch (error) { expect(`${id} left alone: ${error.message}`, false); }
}
// Both ways the slot machine can end.
for (const [end, seeds] of [["won", 60], ["lost", 60]]) {
  let found = false;
  for (let seed = 1; seed <= seeds && !found; seed++) {
    const roll = seeded(seed); let left = CREDITS; let result = "again";
    while (result === "again") { left -= 1; result = casino(spin(roll), left); }
    found = result === end;
  }
  expect(`the casino can be ${end}`, found);
}

/* ---------- nothing real ---------- */
const files = readdirSync(resolve(ROOT, "outbreaks"), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => resolve(f.parentPath ?? f.path, f.name));
expect("only pages, styles, scripts and data", files.every((file) => /\.(html|css|js|json)$/.test(file)));
for (const file of files) {
  const text = readFileSync(file, "utf8"); const name = file.slice(ROOT.length + 1);
  expect(`${name} runs no code from text`, !/\beval\(|new Function|ActiveXObject|WScript|document\.write/.test(text));
  expect(`${name} has no long encoded block`, !/[A-Za-z0-9+/=]{180,}|(\\x[0-9a-f]{2}){12,}/i.test(text));
  expect(`${name} has no payment address, email address or real server`, !/\b(bc1|[13])[a-km-zA-HJ-NP-Z1-9]{26,39}\b|[\w.]+@[\w-]+\.\w+|\b(?!203\.0\.113\.)\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text));
  expect(`${name} does not name the kill switch address`, !/iuqerf|ifferfsod/i.test(text));
}
for (const script of ["exhibits.js", "model.js", "pixels.js", "page-fall.js"]) expect(`${script} never uses the network or saves anything`, !/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|indexedDB|document\.cookie/.test(read(`outbreaks/${script}`)));
const words = JSON.stringify(exhibits);
expect("no em dashes", !/[—–]/.test(words + read("outbreaks/exhibits.js")));
expect("no American spellings", !/\b(color|center|program?med|defense|canceled|organiz|behavior)\b/i.test(words));

console.log(`Outbreaks: ${known.length} exhibits, ${checks} checks, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
