// The twelve exhibits. Each one is a drawing of what people saw, made from
// scratch: none of them holds any code from the real thing, touches a file or
// uses the network. An exhibit gets a stage (see outbreaks-page.js):
//   stage.screen(columns)   a blank Screen; stage.show() puts it on the page
//   stage.run(step)         calls step(dt) as time passes until it returns false
//   stage.halt()            stops that
//   stage.actions([...])    the buttons under the screen
//   stage.say(text)         the line beside them, also read out
//   stage.stopped()         marks the outbreak as stopped
//   stage.wide, stage.random, stage.sound
import { AQUA, BLACK, BLUE, BROWN, CORAL, CYAN, DARK, GREEN, GREY, LIME, PINK, RED, SKY, WHITE, YELLOW, wrap } from "./pixels.js?v=ob10";
import { CREDITS, NORMAL_HZ, RESTARTS, SERVERS, SYMBOLS, casino, clock, landing, loose, ransom, rotorsAt, scramble, shuffled, slammer, spin, toColumns } from "./model.js?v=ob10";

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const thousands = (n) => n.toLocaleString("en-GB");

// A window in the grey, bevelled style of the late 1990s.
const frame = (s, x, y, w, h, title, bar = BLUE) => {
  s.box(x, y, w, h, GREY);
  s.box(x, y, w, 1, WHITE); s.box(x, y, 1, h, WHITE);
  s.box(x, y + h - 1, w, 1, DARK); s.box(x + w - 1, y, 1, h, DARK);
  s.box(x + 2, y + 2, w - 4, 11, bar);
  s.write(x + 5, y + 4, title, WHITE);
  s.box(x + w - 13, y + 3, 10, 9, GREY);
  s.write(x + w - 12, y + 4, "×", BLACK);
};
const button = (s, x, y, w, text) => {
  s.box(x, y, w, 14, GREY); s.box(x, y, w, 1, WHITE); s.box(x, y, 1, 14, WHITE); s.box(x, y + 13, w, 1, DARK); s.box(x + w - 1, y, 1, 14, DARK);
  s.write(x + Math.round((w - text.length * 8) / 2), y + 3, text, BLACK);
};

/* ---------- 1987: Cascade ---------- */
const cascade = (stage) => {
  const width = stage.wide ? 80 : 40;
  const memo = "To everyone on the second floor. Some of you say that letters are falling off your screens. Please do not shake the monitor. The letters are not loose and they will not go back up. It starts after a while, one letter at a time, and it does not seem to hurt your files. If it happens to you, write down the name of the last program you ran and leave the computer switched on. Do not lend your disks to anyone until we know more. Thank you.";
  const listing = (size) => [
    ["C:\\WORK>dir", WHITE], [""],
    ["ACCOUNTS WKS     8192  11-02-88"], ["LETTERS  TXT     3310  02-09-88"], ["INVOICE  DBF    16384  28-09-88"],
    [`WORDS    COM    ${size}  01-10-88`, size > 25307 ? YELLOW : LIME],
    ["        4 File(s)   9437184 bytes free"], [""],
    ["C:\\WORK>type memo.txt", WHITE], [""],
    ...wrap(memo, width - 2).map((line) => [line]), [""],
    ["C:\\WORK>", WHITE]
  ].slice(0, 25).map(([text, colour = GREY]) => ({ text, colour }));

  let columns = toColumns(listing(27008), width);
  let falling = [];
  const s = stage.screen(width);
  const draw = () => {
    s.clear();
    columns.forEach((cells, x) => cells.forEach((cell, y) => { if (cell) s.print(x, y, cell.ch, cell.colour); }));
    for (const f of falling) s.write(f.x * 8, Math.round(f.y) * 8, f.cell.ch, f.cell.colour);
    stage.show();
  };
  const clean = () => {
    const moving = [...falling.map((f) => ({ x: f.x, from: f.y, cell: f.cell })), ...columns.flatMap((cells, x) => cells.flatMap((cell, y) => cell ? [{ x, from: y, cell }] : []))];
    falling = [];
    let t = 0;
    stage.actions([]);
    stage.run((dt) => {
      t += dt / 1.1;
      s.clear();
      for (const m of moving) s.write(m.x * 8, Math.round(lerp(m.from, m.cell.home, t * t * (3 - 2 * t))) * 8, m.cell.ch, m.cell.colour);
      stage.show();
      if (t < 1) return true;
      columns = toColumns(listing(25307), width);
      draw();
      stage.say("Cleaned. WORDS.COM is back to 25,307 bytes: the 1,701 bytes that went were the virus.");
      stage.stopped();
      return false;
    });
  };
  const infect = () => {
    stage.say("Letters come loose one at a time and pile up at the bottom. The files are untouched.");
    stage.actions([{ label: "Clean the file", stops: true, run: clean }]);
    let t = 0; let owed = 0;
    stage.run((dt) => {
      t += dt;
      owed += dt * Math.min(70, 1.5 + t * t * 1.1);
      const ready = loose(columns);
      while (owed >= 1 && ready.length) {
        owed--;
        const [[x, y]] = ready.splice(Math.floor(stage.random() * ready.length), 1);
        if (falling.some((f) => f.x === x)) continue; // one at a time in each column
        falling.push({ x, y, speed: 14, cell: columns[x][y], to: landing(columns[x], y) });
        columns[x][y] = null;
      }
      if (!ready.length) owed = 0;
      falling = falling.filter((f) => {
        f.speed += 60 * dt;
        f.y += f.speed * dt;
        if (f.y < f.to) return true;
        columns[f.x][f.to] = f.cell;
        return false;
      });
      draw();
      if (falling.length || loose(columns).length) return true;
      stage.say("Nothing left to fall. WORDS.COM is 1,701 bytes bigger than it should be, which is how people found it.");
      return false;
    });
  };
  draw();
  stage.say("An office PC in October 1988. Someone has run WORDS.COM from a borrowed disk.");
  stage.actions([{ label: "Wait a few minutes", run: infect }]);
};

/* ---------- 1989: the AIDS disk ---------- */
const aids = (stage) => {
  const s = stage.screen();
  const names = ["REPORT.DOC", "BUDGET.WKS", "THESIS.DOC", "PATIENTS.DBF", "LETTER.TXT", "SURVEY.DAT", "RESULTS.WKS", "TALK.DOC"];
  const list = (locked, colour) => names.forEach((name, i) => s.print(1, 6 + i * 2, i < locked ? scramble(name) : name, i < locked ? CORAL : colour ?? GREY));

  const locked = () => {
    s.clear(); s.print(1, 1, "C:\\>", WHITE); list(names.length);
    s.box(136, 36, 176, 136, RED); s.outline(138, 38, 172, 132, WHITE);
    s.lines(148, 48, wrap("Your lease has run out.\nTo use this PC again, send US$189 to a post office box in Panama.\nYou agreed to this when you installed the disk.", 19), WHITE, 12);
    stage.show();
  };
  const cure = () => {
    let t = 0;
    stage.actions([]);
    stage.run((dt) => {
      t += dt * 5;
      const left = Math.max(0, names.length - Math.floor(t));
      s.clear(); s.print(1, 1, "C:\\>clearaid", WHITE);
      names.forEach((name, i) => s.print(1, 6 + i * 2, i >= names.length - left ? scramble(name) : name, i >= names.length - left ? CORAL : LIME));
      stage.show();
      if (left) return true;
      stage.say("Every name is back, and nobody paid. The files themselves were never encrypted, only their names.");
      stage.stopped();
      return false;
    });
  };
  const install = () => {
    let t = 0;
    stage.actions([]);
    stage.say("Nothing looks wrong. A hidden program is counting every time the PC starts.");
    stage.run((dt) => {
      t += dt;
      const starts = Math.min(RESTARTS, Math.floor((t / 5) ** 1.5 * RESTARTS));
      const swapped = Math.floor((t - 5.6) * 6);
      s.clear(); s.print(1, 1, "C:\\>dir", WHITE); list(Math.max(0, swapped));
      s.write(152, 56, String(starts).padStart(2, " "), starts === RESTARTS ? CORAL : WHITE, -1, 6);
      s.write(152, 112, "restarts", GREY);
      stage.show();
      if (swapped < names.length) return true;
      locked();
      stage.say("On about the 90th restart it swaps the letters in every file name, then asks for money by post.");
      stage.actions([{ label: "Run the free cure", stops: true, run: cure }]);
      return false;
    });
  };
  s.clear(BLUE);
  s.box(24, 20, 272, 160, GREY); s.outline(27, 23, 266, 154, BLUE);
  s.centre(4, "AIDS INFORMATION", BLUE); s.centre(6, "Introductory Diskette", BLACK);
  s.box(40, 66, 240, 1, DARK);
  s.lines(44, 76, wrap("Answer some questions about your health and this program will work out your risk.", 28), BLACK);
  s.lines(44, 134, wrap("By installing it you agree to pay for the lease.", 28), DARK);
  stage.show();
  stage.say("A free disk about AIDS arrives in the post. The small print asks for money.");
  stage.actions([{ label: "Install the disk", run: install }]);
};

/* ---------- 1990: Ambulance ---------- */
const ambulance = (stage) => {
  const s = stage.screen();
  const files = [["CHKDSK", 16200], ["EDIT", 11300], ["FORMAT", 22600], ["MORE", 2620], ["TREE", 6900]].map(([name, size]) => ({ name, size, sick: false }));
  files[1].sick = true;
  const road = 168;
  const vehicle = (x, light) => {
    s.box(x, road - 26, 44, 20, WHITE); s.box(x + 44, road - 18, 14, 12, WHITE);
    s.line(x + 44, road - 26, x + 52, road - 18, WHITE); s.box(x + 44, road - 24, 4, 7, AQUA); s.box(x + 46, road - 20, 6, 3, AQUA);
    s.box(x + 18, road - 22, 4, 12, RED); s.box(x + 14, road - 18, 12, 4, RED);
    s.box(x + 34, road - 30, 6, 4, light ? CORAL : SKY);
    for (const wheel of [x + 8, x + 42]) { s.box(wheel, road - 8, 9, 8, DARK); s.box(wheel + 3, road - 5, 3, 3, GREY); }
  };
  const scene = (x, light) => {
    s.clear(); s.print(1, 1, "C:\\DOS>dir *.com", WHITE);
    files.forEach((f, i) => {
      s.write(8, 26 + i * 12, f.name.padEnd(9) + "COM" + thousands(f.size + (f.sick ? 796 : 0)).padStart(9), f.sick ? YELLOW : GREY);
      if (f.sick) s.write(200, 26 + i * 12, "+796 bytes", YELLOW);
    });
    s.box(0, road, 320, 1, GREY);
    if (x !== undefined) vehicle(Math.round(x), light);
    stage.show();
  };
  const buttons = () => stage.actions([
    { label: "Run a program", run: drive },
    { label: "Delete the infected files", stops: true, run: () => {
      for (const f of files) f.sick = false;
      stage.sound.stop();
      scene();
      stage.say("The infected files are gone, and clean copies are back from the original disks. No more ambulances.");
      stage.actions([]);
      stage.stopped();
    } },
    { label: "Siren", toggle: stage.sound.on, run: (on) => stage.sound.set(on) }
  ]);
  const drive = () => {
    const next = files.find((f, i) => i && !f.sick); // it never touched the first one
    let x = -60; let t = 0;
    if (next) next.sick = true;
    stage.say(next ? `An ambulance crosses the screen, and ${next.name}.COM has quietly caught the virus too.` : "An ambulance crosses the screen. Everything but the first file has the virus now.");
    stage.sound.siren();
    stage.run((dt) => {
      t += dt; x += 88 * dt;
      scene(x, Math.floor(t * 2.5) % 2);
      if (x < 330) return true;
      stage.sound.stop();
      scene();
      return false;
    });
  };
  scene();
  stage.say("EDIT.COM came from a friend's disk and is 796 bytes too big. Run something and see.");
  buttons();
};

/* ---------- 1991: Casino ---------- */
const casinoGame = (stage) => {
  const s = stage.screen();
  let credits = CREDITS; let reels = ["£", "?", "¢"];
  const table = (message = "", colour = WHITE) => {
    s.clear();
    s.centre(0.8, "DISK DESTROYER", CORAL); s.centre(2.2, "a souvenir of Malta", GREY);
    s.centre(4, "Your disk's index is gone.", WHITE); s.centre(5.4, "The only copy is in memory.", WHITE);
    reels.forEach((r, i) => {
      const x = 76 + i * 60;
      s.outline(x, 60, 48, 56, YELLOW); s.outline(x + 2, 62, 44, 52, YELLOW);
      s.write(x + 12, 77, r, { "£": LIME, "?": CORAL, "¢": AQUA }[r], -1, 3);
    });
    s.centre(16, `Credits: ${credits}`, YELLOW);
    s.centre(18, "£££ = your disk    ??? = you lose", GREY);
    if (message) s.centre(21, message, colour);
    stage.show();
  };
  const backup = () => {
    s.clear(); s.print(1, 1, "A:\\>restore a: c: /s", WHITE);
    ["ACCOUNTS.WKS", "LETTERS.TXT", "INVOICE.DBF", "PHOTOS.PCX"].forEach((f, i) => s.write(8, 26 + i * 12, `${f.padEnd(14)}restored`, LIME));
    stage.show();
    stage.say("Restored from Friday's backup. The virus is gone, and so is its game.");
    stage.actions([]);
    stage.stopped();
  };
  const buttons = () => stage.actions([
    { label: `Play a credit (${credits} left)`, run: play },
    { label: "Switch off, use a backup", stops: true, run: backup }
  ]);
  const play = () => {
    credits--;
    const result = spin(stage.random);
    let t = 0;
    stage.actions([]);
    stage.run((dt) => {
      t += dt;
      reels = result.map((r, i) => t > 0.7 + i * 0.6 ? r : SYMBOLS[Math.floor(t * 14 + i) % 3]);
      table();
      if (t < 2) return true;
      const outcome = casino(result, credits);
      if (outcome === "won") {
        table("You win. Your disk is back.", LIME);
        stage.say("Three pounds: it really did put the index back. Most people were not so lucky.");
        stage.actions([]);
        stage.stopped();
      } else if (outcome === "lost") {
        table("You lose. The copy is wiped.", CORAL);
        stage.say("The index is gone for good. Without a backup, so is everything on the disk.");
        stage.actions([{ label: "Use a backup", stops: true, run: backup }]);
      } else {
        table();
        stage.say(`No luck. ${credits} ${credits === 1 ? "credit" : "credits"} left.`);
        buttons();
      }
      return false;
    });
  };
  s.clear(); s.print(1, 1, "C:\\>date", WHITE); s.print(1, 2, "Current date is Wed 14-08-1991", GREY); s.print(1, 4, "C:\\>", WHITE); stage.show();
  stage.say("The virus has sat on this PC for months. It wakes on the 15th of January, April and August.");
  stage.actions([{ label: "Wait for 15 August", run: () => {
    table();
    stage.say("It has wiped the part of the disk that says where every file is. You can play to get it back.");
    buttons();
  } }]);
};

/* ---------- 1999: Happy99 ---------- */
const happy99 = (stage) => {
  const s = stage.screen();
  let sparks = []; let wait = 0; let lit = false; let locked = false; let sent = 0;
  const outbox = [];
  const friends = ["Sam", "Priya", "Tom", "Ana"];
  const lines = ["Lunch on Friday?", "Photos attached", "Minutes attached", "Happy new year"];
  const draw = () => {
    s.clear(CYAN);
    frame(s, 8, 4, 304, 132, "Happy New Year 1999 !!");
    s.box(12, 18, 296, 114, BLACK);
    if (!lit) s.write(68, 70, "HAPPY99.EXE, 10,000 bytes", DARK);
    for (const p of sparks) if (p.x > 13 && p.x < 305 && p.y > 19 && p.y < 130) s.box(Math.round(p.x), Math.round(p.y), p.life > 0.7 ? 2 : 1, p.life > 0.7 ? 2 : 1, p.life > 0.35 ? p.colour : DARK);
    frame(s, 8, 140, 304, 56, "Outbox", DARK);
    outbox.slice(-4).forEach((m, i) => s.write(14, 156 + i * 10, `${m.to.padEnd(7)}${m.text}`, m.worm ? RED : BLACK));
    if (!outbox.length) s.write(14, 156, "Nothing sent yet", DARK);
    stage.show();
  };
  const loop = () => stage.run((dt) => {
    wait -= dt;
    if (lit && wait <= 0) {
      const x = 50 + stage.random() * 220; const y = 38 + stage.random() * 45;
      const colour = [YELLOW, CORAL, LIME, AQUA, PINK, WHITE][Math.floor(stage.random() * 6)];
      for (let i = 0; i < 84; i++) { const a = i / 84 * Math.PI * 2; const v = 12 + stage.random() * 42; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, colour, life: 1 + stage.random() * 0.5 }); }
      wait = 0.55;
    }
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.life -= dt * 0.75; }
    sparks = sparks.filter((p) => p.life > 0);
    for (const m of outbox) if (m.due > 0) m.due -= dt;
    draw();
    return true;
  });
  const send = () => {
    const to = friends[sent % 4];
    outbox.push({ to, text: lines[sent % 4] });
    sent++;
    if (locked) {
      stage.say(`Only your email went to ${to}. The worm has no way in.`);
      stage.stopped();
    } else {
      outbox.push({ to, text: "Happy99.exe (no message)", worm: true });
      stage.say(`You sent ${to} one email. The worm sent a second one after it, from you.`);
    }
    draw();
    buttons();
  };
  const buttons = () => stage.actions([
    { label: "Send an email", run: send },
    ...(locked ? [] : [{ label: "Lock the network file", stops: true, run: () => {
      locked = true;
      stage.say("WSOCK32.DLL is now read-only, and the worm never checks for that. Send another email.");
      buttons();
    } }])
  ]);
  draw();
  stage.say("A friend has emailed you Happy99.exe, with no message.");
  stage.actions([{ label: "Open the greeting", run: () => {
    lit = true;
    stage.say("Fireworks. Behind them, the worm has changed the file Windows uses to go online.");
    buttons();
    loop();
  } }]);
};

/* ---------- 2000: ILOVEYOU ---------- */
const iloveyou = (stage) => {
  const s = stage.screen();
  const people = ["Sam", "Priya", "Tom", "Ana", "Lee", "Moira", "Kim", "Jonas", "Tess", "Omar", "Bea", "Raj", "Ivy", "Carl"];
  let rows = [["Tom", "Minutes from Tuesday"], ["Ana", "Car park closed Friday"], ["Sam", "ILOVEYOU", true]];
  const pictures = ["beach.jpg", "wedding.jpg", "cat.jpg"];
  let sent = 0; let shown = false; let spoiled = 0;
  const draw = () => {
    s.clear(CYAN);
    frame(s, 4, 4, 312, 118, `Inbox (${rows.filter((r) => r[2]).length} unread)`);
    s.box(8, 17, 304, 101, WHITE);
    rows.slice(-10).reverse().forEach(([from, subject, bad], i) => {
      if (bad && i === 0) s.box(8, 18 + i * 10, 304, 10, BLUE);
      s.write(12, 19 + i * 10, from.padEnd(9) + subject, bad ? i === 0 ? WHITE : BLUE : DARK);
      if (bad) s.write(296, 19 + i * 10, "♥", i === 0 ? CORAL : RED);
    });
    frame(s, 4, 126, 312, 70, "Attached", DARK);
    s.write(12, 144, "LOVE-LETTER-FOR-YOU.TXT", BLACK);
    if (shown) s.write(12 + 23 * 8, 144, ".vbs", WHITE, RED);
    if (sent) {
      s.write(12, 160, `Sent to ${sent} ${sent === 1 ? "person" : "people"} you know`, RED);
      pictures.forEach((p, i) => s.write(12 + i * 100, 178, i < spoiled ? "love note" : p, i < spoiled ? RED : BLACK));
    }
    stage.show();
  };
  const reveal = () => {
    shown = true;
    draw();
    stage.say(sent ? "It ends in .vbs, so it was a script, not a letter. Windows had hidden that part of the name." : "It ends in .vbs. That is a script, not a letter, so you leave it alone. Nobody else gets it from you.");
    stage.actions([]);
    stage.halt();
    stage.stopped();
  };
  const open = () => {
    let t = 0;
    stage.say("It emails itself to everyone in your address book, then writes over your pictures.");
    stage.actions([{ label: "Show file extensions", stops: true, run: reveal }]);
    stage.run((dt) => {
      const before = Math.floor(t * t * 1.4);
      t += dt;
      const now = Math.floor(t * t * 1.4);
      for (let i = before; i < now; i++) rows.push([people[i % people.length], "ILOVEYOU", true]);
      rows = rows.slice(-200);
      sent = Math.min(312, now * 4 + 1);
      spoiled = Math.min(3, Math.floor(t / 1.5));
      draw();
      if (t < 12) return true;
      stage.say("Everyone who opened it sent it to everyone they knew. Some offices had to turn email off.");
      return false;
    });
  };
  draw();
  stage.say("4 May 2000. Sam from accounts has sent you a love letter.");
  stage.actions([{ label: "Open the attachment", run: open }, { label: "Show file extensions", stops: true, run: reveal }]);
};

/* ---------- January 2003: SQL Slammer ---------- */
const sqlSlammer = (stage) => {
  const s = stage.screen(80); // 500 by 150 is exactly 75,000 pixels
  const order = shuffled(SERVERS, stage.random);
  const left = 70; const top = 42;
  let seconds = 0; let infected = 0; let cured = 0;
  const spot = (i, colour) => { s.pixels[(top + Math.floor(order[i] / 500)) * s.width + left + order[i] % 500] = colour; };
  const time = (t) => `${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, "0")} s`;
  const header = () => {
    s.box(0, 0, 640, top - 4, BLACK);
    s.write(left, 8, thousands(infected).padEnd(7), infected ? CORAL : GREY, -1, 2);
    s.write(left + 120, 8, "servers infected", GREY);
    s.write(left + 120, 18, "one pixel is one server", DARK);
    s.write(left + 500 - 88, 8, time(seconds).padStart(11), WHITE);
    s.write(left + 500 - 104, 18, "since release", GREY);
  };
  const block = () => {
    stage.actions([]);
    stage.say("Networks that block the port cut it off. It lives only in memory, so a restart clears it, and the patch keeps it out.");
    const count = infected;
    stage.run((dt) => {
      const next = Math.min(count, cured + Math.ceil(count * dt / 2.5));
      for (; cured < next; cured++) spot(cured, GREEN);
      header(); stage.show();
      if (cured < count) return true;
      stage.stopped();
      return false;
    });
  };
  const release = () => {
    stage.say("Ten times real speed. Each copy is one small packet, and the number doubles every 8.5 seconds.");
    stage.actions([{ label: "Block UDP port 1434", stops: true, run: block }]);
    stage.run((dt) => {
      seconds += dt * 10;
      const now = slammer(seconds);
      for (let i = Math.max(0, infected - 1500); i < infected; i++) spot(i, CORAL);
      for (; infected < now; infected++) spot(infected, WHITE);
      header(); stage.show();
      if (seconds < 420) return true;
      for (let i = 0; i < infected; i++) spot(i, CORAL);
      stage.show();
      stage.say("Seven minutes in, almost every open server on the internet has it. The patch was six months old.");
      return false;
    });
  };
  s.clear(); s.box(left, top, 500, 150, DARK); header(); stage.show();
  stage.say("Saturday 25 January 2003, just before 05:30 in London. These are the servers nobody has patched.");
  stage.actions([{ label: "Release the worm", run: release }]);
};

/* ---------- August 2003: Blaster ---------- */
const blaster = (stage) => {
  const s = stage.screen();
  let left = null; let trips = 0;
  const desktop = () => {
    s.clear(SKY);
    s.dither(0, 0, 320, 60, BLUE, 0.4); s.dither(0, 60, 320, 40, BLUE, 0.15);
    for (let x = 0; x < 320; x++) { const hill = Math.round(148 - 26 * Math.sin((x + 40) / 105) - 5 * Math.sin(x / 37)); s.box(x, hill, 1, 186 - hill, GREEN); if (x % 3 === 0) s.box(x, hill, 1, 3, LIME); }
    s.box(0, 186, 320, 14, BLUE); s.box(0, 186, 44, 14, GREEN); s.write(6, 189, "start", WHITE);
    s.write(276, 189, "14:02", WHITE);
  };
  const draw = () => {
    desktop();
    if (left !== null) {
      frame(s, 36, 28, 248, 130, "System Shutdown");
      s.box(48, 52, 20, 20, YELLOW); s.write(54, 58, "!", BLACK);
      s.lines(80, 48, wrap("The PC is shutting down. Save your work and log off.", 24), BLACK);
      s.write(48, 88, "Time left:", BLACK); s.write(146, 83, `00:${String(Math.ceil(left)).padStart(2, "0")}`, left < 10 ? RED : BLACK, -1, 2);
      s.lines(48, 114, wrap("A Windows service (RPC) stopped without warning.", 27), DARK);
    }
    stage.show();
  };
  const abort = () => {
    left = null;
    draw();
    stage.say("Countdown cancelled. That only buys time: now turn on the firewall and install the July patch.");
    stage.actions([]);
    stage.halt();
    stage.stopped();
  };
  const online = () => {
    let t = 0;
    trips++;
    stage.actions([]);
    stage.say(trips > 1 ? "Back online, and something finds this PC again straight away." : "You did not click anything. The worm is trying addresses, and it reaches yours.");
    stage.run((dt) => {
      t += dt;
      if (t < 2.4) return true;
      if (left === null) {
        left = 60;
        stage.say("The worm crashed a part of Windows that everything needs, so the PC gives you 60 seconds.");
        stage.actions([{ label: "Run shutdown -a", stops: true, run: abort }]);
      }
      left -= dt;
      if (left > 0) { draw(); return true; }
      left = null; t = 0;
      s.clear(); s.centre(12, "Restarting", GREY); stage.show();
      stage.actions([]);
      stage.say("Too late. The PC restarts, and it is still not patched.");
      let dark = 0;
      stage.run((step) => { dark += step; if (dark < 2.5) return true; draw(); online(); return true; });
      return true;
    });
  };
  draw();
  stage.say("A home PC in August 2003, with no firewall and no July patch.");
  stage.actions([{ label: "Go online", run: online }]);
};

/* ---------- 2010: Stuxnet ---------- */
const stuxnet = (stage) => {
  const s = stage.screen();
  let t = 0; let open = false; let running = false;
  const history = [NORMAL_HZ]; let due = 0;
  const broken = new Set();
  const y = (hz) => 162 - Math.round(hz / 1500 * 44);
  const graph = (top, title, colour, points, hidden) => {
    s.outline(8, top, 304, 62, DARK);
    s.write(12, top + 4, title, colour);
    if (hidden) return;
    const offset = top - 108;
    points.forEach((hz, i) => { if (i) s.line(9 + i - 1, y(points[i - 1]) + offset, 9 + i, y(hz) + offset, colour); });
  };
  const draw = () => {
    const now = rotorsAt(t);
    s.clear();
    // The machines: 24 of them, seen from the side.
    for (let i = 0; i < 24; i++) {
      const bad = open && broken.has(i);
      const shake = open && running && now.hz > NORMAL_HZ && !bad ? Math.round(stage.random() * 2 - 1) : 0;
      s.box(10 + i * 12.6 + shake | 0, bad ? 20 : 10, 7, bad ? 14 : 24, bad ? RED : GREY);
      if (!bad) s.box(12 + i * 12.6 + shake | 0, 12, 1, 20, WHITE);
    }
    graph(42, `Control room  ${thousands(NORMAL_HZ)} Hz`, LIME, history.map(() => NORMAL_HZ));
    graph(108, open ? `The rotors  ${thousands(now.hz)} Hz` : "The rotors", now.hz === NORMAL_HZ ? AQUA : CORAL, history, !open);
    if (!open) { s.dither(10, 122, 300, 46, DARK, 0.3); s.write(76, 141, " not on any screen ", GREY, BLACK); }
    s.write(12, 178, running ? now.when : "Day 1", WHITE);
    s.write(12, 188, open ? `${broken.size} of 24 broken` : "All normal", open && broken.size ? CORAL : GREY);
    stage.show();
  };
  const check = () => {
    open = true;
    stage.actions([]);
    draw();
    stage.say("The screen was replaying old readings. The rotors were spun far too fast, then almost stopped, until they broke.");
    stage.stopped();
  };
  const plug = () => {
    running = true;
    stage.say("The worm finds the controllers it was built for. The control room sees a normal day.");
    stage.actions([{ label: "Check the rotors yourself", stops: true, run: check }]);
    stage.run((dt) => {
      t += dt;
      const now = rotorsAt(t);
      for (due += dt; due >= 0.07; due -= 0.07) history.push(now.hz + (now.hz > 10 ? Math.round((stage.random() - 0.5) * 30) : 0));
      while (history.length > 300) history.shift();
      if (now.hz !== NORMAL_HZ && broken.size < 9 && stage.random() < dt * 0.9) broken.add(Math.floor(stage.random() * 24));
      draw();
      return t < 90;
    });
  };
  draw();
  stage.say("A uranium plant with no internet connection. Someone walks in with a USB stick.");
  stage.actions([{ label: "Plug in the USB stick", run: plug }]);
};

/* ---------- 2016: Industroyer ---------- */
const industroyer = (stage) => {
  const s = stage.screen();
  const count = 8;
  const isOpen = Array(count).fill(false);
  const houses = [];
  const stars = Array.from({ length: 45 }, () => [Math.floor(stage.random() * 320), Math.floor(stage.random() * 60)]);
  for (let x = 0; x < 320;) { const w = 12 + Math.floor(stage.random() * 14); houses.push({ x, w, h: 26 + Math.floor(stage.random() * 58), windows: Array.from({ length: 60 }, () => stage.random() < 0.55) }); x += w + 1; }
  const draw = (minutes) => {
    s.clear();
    for (const [x, y] of stars) s.dot(x, y, DARK);
    for (const house of houses) {
      const lit = !isOpen[Math.min(count - 1, Math.floor((house.x + house.w / 2) / 40))];
      const roof = 112 - house.h;
      s.box(house.x, roof, house.w, house.h, lit ? BLUE : BLACK); s.outline(house.x, roof, house.w, house.h, lit ? BLUE : DARK);
      let n = 0;
      for (let wy = roof + 4; wy < 108; wy += 6) for (let wx = house.x + 3; wx < house.x + house.w - 3; wx += 5) if (house.windows[n++ % 60] && lit) s.box(wx, wy, 2, 3, YELLOW);
    }
    s.box(0, 112, 320, 1, DARK);
    s.box(8, 176, 304, 3, isOpen.every(Boolean) ? CORAL : LIME); // the busbar feeding every line
    for (let i = 0; i < count; i++) {
      const x = 20 + i * 40; const colour = isOpen[i] ? DARK : LIME;
      s.box(x, 112, 2, 26, colour); s.box(x, 158, 2, 18, LIME);
      if (isOpen[i]) s.line(x + 1, 158, x + 12, 142, CORAL); else s.box(x, 138, 2, 20, LIME);
      s.outline(x - 6, 134, 14, 28, isOpen[i] ? CORAL : DARK);
    }
    s.write(8, 186, `${isOpen.filter(Boolean).length} of ${count} breakers open`, isOpen.some(Boolean) ? CORAL : GREY);
    s.write(272, 186, minutes, WHITE);
    stage.show();
  };
  const step = (from, to, seconds, times, done) => {
    let t = 0;
    stage.run((dt) => {
      t += dt;
      const n = Math.min(count, Math.floor(t / seconds));
      for (let i = 0; i < count; i++) isOpen[i] = i < n ? to : from;
      draw(times(n));
      if (n < count) return true;
      done();
      return false;
    });
  };
  const close = () => {
    stage.actions([]);
    stage.say("Engineers go to the substation and close each breaker themselves, because the control room no longer can.");
    step(true, false, 0.7, (n) => `0${Math.floor((n * 8 + 5) / 60)}:${String((n * 8 + 5) % 60).padStart(2, "0")}`, () => {
      stage.say("The lights came back after about an hour. The attackers had wanted it to take far longer.");
      stage.stopped();
    });
  };
  const midnight = () => {
    stage.actions([]);
    stage.say("The malware speaks the grid's own languages, and tells one breaker after another to open.");
    step(false, true, 0.6, () => "23:53", () => {
      stage.say("Part of Kyiv is dark, and the malware has wiped the control room's computers on its way out.");
      stage.actions([{ label: "Close the breakers by hand", stops: true, run: close }]);
    });
  };
  draw("23:52");
  stage.say("Saturday 17 December 2016, north of Kyiv. The substation is running normally.");
  stage.actions([{ label: "Wait until midnight", run: midnight }]);
};

/* ---------- May 2017: WannaCry ---------- */
const wannacry = (stage) => {
  const s = stage.screen();
  const others = shuffled(152, stage.random);
  let hours = 0; let on = false; let spread = 0; let halted = false;
  const draw = () => {
    s.clear(BLACK);
    if (!on) {
      s.dither(0, 0, 320, 160, BLUE, 0.6);
      frame(s, 60, 40, 200, 70, "Updates");
      s.lines(72, 60, wrap("A security update from March is waiting.", 22), BLACK);
      button(s, 168, 90, 84, "Later");
    } else {
      const { price, toDouble, toLoss, gone } = ransom(hours);
      s.box(6, 4, 308, 154, RED); s.outline(6, 4, 308, 154, CORAL);
      s.write(16, 11, "Your files are locked", WHITE, -1, 1);
      s.box(12, 24, 116, 56, BROWN); s.outline(12, 24, 116, 56, YELLOW);
      s.write(20, 30, "Price doubles", WHITE); s.write(20, 42, "in", WHITE); s.write(20, 60, clock(toDouble), YELLOW);
      s.box(12, 88, 116, 60, BROWN); s.outline(12, 88, 116, 60, YELLOW);
      s.write(20, 94, "Files lost", WHITE); s.write(20, 106, "in", WHITE); s.write(20, 126, clock(toLoss), gone ? WHITE : YELLOW);
      s.box(134, 24, 174, 124, WHITE);
      s.lines(140, 31, wrap(gone ? "Time is up. We will not unlock your files now." : `To get them back, send US$${price} in bitcoin.\nThe price doubles after three days. After seven, they are gone for good.`, 20), BLACK, 12);
    }
    for (let i = 0; i < 152; i++) {
      const at = others[i]; const x = 8 + at % 38 * 8; const top = 162 + Math.floor(at / 38) * 7;
      s.box(x, top, 6, 4, i < spread ? RED : halted ? GREEN : DARK); s.box(x + 2, top + 4, 2, 1, i < spread ? RED : halted ? GREEN : DARK);
    }
    s.write(8, 191, on ? halted ? "Spreading has stopped" : "Spreading to other PCs" : "Other PCs like this one", halted ? LIME : on ? CORAL : GREY);
    stage.show();
  };
  const register = () => {
    halted = true;
    stage.actions([]);
    draw();
    stage.say("Each new copy looks for that web address first, and quits if it answers. PCs already locked stay locked.");
    stage.stopped();
  };
  const start = () => {
    on = true;
    stage.say("Nobody clicked anything. It came in over the network, and it is looking for the next PC. An hour passes each second.");
    stage.actions([{ label: "Register the web address", stops: true, run: register }]);
    let t = 0;
    stage.run((dt) => {
      t += dt; hours += dt;
      if (!halted) spread = Math.min(152, Math.floor(1.32 ** (t * 1.3)));
      draw();
      return hours < 170;
    });
  };
  draw();
  stage.say("Friday 12 May 2017. This PC has been putting off an update for two months.");
  stage.actions([{ label: "Leave it for later", run: start }]);
};

/* ---------- June 2017: NotPetya ---------- */
const notpetya = (stage) => {
  const s = stage.screen();
  let progress = 0; let plugged = true;
  const checking = () => {
    s.clear();
    s.lines(8, 14, wrap("Checking the disk on C:\n\nOne of your disks has errors and needs to be repaired. This can take a few hours.\n\nDO NOT TURN OFF YOUR PC. If you do, you could lose all your data.", 37), GREY);
    s.print(1, 15, `Repairing ${thousands(Math.round(progress * 312000)).padStart(7)} of 312,000`, GREY);
    s.print(1, 17, `${String(Math.floor(progress * 100)).padStart(3)}%`, WHITE);
    s.outline(48, 134, 232, 12, DARK); s.box(50, 136, Math.round(228 * progress), 8, GREY);
    stage.show();
  };
  const unplug = () => {
    plugged = false;
    stage.actions([]);
    let t = 0;
    stage.say("You pulled the plug on a message that said not to. It was a fake: that bar was the malware locking the disk.");
    stage.run((dt) => {
      t += dt * 4;
      s.clear();
      if (t < 1) { const h = Math.max(1, Math.round(lerp(70, 1, t))); s.box(20, 100 - h, 280, h * 2, DARK); } else if (t < 2) s.box(Math.round(lerp(20, 158, t - 1)), 100, Math.round(lerp(280, 4, t - 1)), 1, WHITE);
      stage.show();
      if (t < 2.4) return true;
      s.clear(); s.centre(11, "Off", DARK); stage.show();
      stage.say("Switched off in time. Start this disk from another system and you could still copy files off it.");
      stage.stopped();
      return false;
    });
  };
  const finish = () => {
    s.clear();
    s.lines(8, 24, wrap("Your files are locked.\n\nSend US$300 in bitcoin and email us this code for the key:", 37), CORAL);
    s.print(1, 11, "k7Rq2x-Vt9mWz-4hPcLd-Y8sNbe-G3uJfa", CORAL);
    s.print(1, 14, "Key: ", CORAL); s.box(48, 112, 8, 8, CORAL);
    stage.show();
    stage.say("Too late. The code is random, so nobody could match it to a key. It was built to destroy, not to earn.");
    stage.actions([]);
  };
  const install = () => {
    let t = 0;
    stage.actions([]);
    stage.say("The update is real, but the company that sent it has been broken into. An hour later, the PC restarts.");
    stage.run((dt) => {
      t += dt;
      s.clear();
      if (t < 3.2) { s.centre(12, t < 1.6 ? "Update installed" : "Restarting", GREY); stage.show(); return true; }
      if (!progress) {
        stage.say("A disk check. It says not to turn the PC off.");
        stage.actions([{ label: "Pull the plug", stops: true, run: unplug }]);
      }
      progress = Math.min(1, progress + dt / 16);
      checking();
      if (progress < 1 && plugged) return true;
      finish();
      return false;
    });
  };
  s.clear(CYAN);
  frame(s, 40, 50, 240, 92, "Tax accounts");
  s.lines(52, 74, wrap("A new version of your accounts software is ready.", 27), BLACK);
  button(s, 180, 118, 90, "Install");
  stage.show();
  stage.say("Kyiv, 27 June 2017. The software most firms use for their tax returns has an update.");
  stage.actions([{ label: "Install the update", run: install }]);
};

export const EXHIBITS = {
  cascade, aids, ambulance, casino: casinoGame, happy99, iloveyou, "sql-slammer": sqlSlammer, blaster, stuxnet, industroyer, wannacry, notpetya
};
