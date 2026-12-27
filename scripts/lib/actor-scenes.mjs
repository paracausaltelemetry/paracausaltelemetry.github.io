// The small night-time drawings on a threat actor's timeline. Every event uses
// the same four places, so two attacks can be compared at a glance: the way in,
// the office network, the control network and what happened. The control network
// is a grid operator's wall diagram, the same with only the operators' screens
// taken over (screens), or a cabinet where they went straight to a controller
// (panel). A group that has nothing to do with industry gets a room of servers
// instead (data). Colours and movement are in threat-actors/dossier.css.
// Class names: f = a solid face, l = a line, g = glass or a screen, w = a lit
// window, h = something the attackers have taken over, d = goes dark, c = still
// closed until h takes its place.

const GROUND = 116;
const n = (value) => Number(value.toFixed(1));
const boxes = (list) => list.map(([x, y, w, h]) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`).join("");
const path = (cls, d, extra = "") => `<path class="${cls}" d="${d}"${extra}/>`;

/* ---------- the way in ---------- */
const laptop = (screen) => path("f", "M66 28h108a4 4 0 0 1 4 4v66H62V32a4 4 0 0 1 4-4z") + path("g", "M69 35h102v57H69z")
  + screen + path("f", "M50 98h140l8 14a3 3 0 0 1-3 4H45a3 3 0 0 1-3-4z") + path("l", "M104 98h32l3 6h-38z");

const wayIn = {
  // an email with a document attached
  mail: () => laptop(path("l", "M96 48h48v32H96zM96 48l24 19 24-19") + path("h", "M134 66h16l6 6v18h-22z") + path("hl", "M139 77h11M139 82h11M150 66v6h6")),
  // a software update with something extra in it
  update: () => laptop(path("l", "M94 82h52v5H94z") + path("h", "M94 82h33v5H94z") + path("hl", "M120 44v26M110 61l10 10 10-10", ' stroke-width="4"')),
  // a system that faces the internet
  edge: () => path("l", "M62 40a30 30 0 1 0 .1 0zM32 70h60M62 40c-20 16-20 44 0 60M62 40c20 16 20 44 0 60M37 54c14 6 36 6 50 0M37 86c14-6 36-6 50 0")
    + path("f", `M136 24h62v${GROUND - 24}h-62z`) + path("g", boxes([0, 1, 2, 3, 4].map((i) => [142, 30 + i * 17, 50, 12]))) + path("l", [0, 1, 2, 3, 4].map((i) => `M147 ${36 + i * 17}h18M182 ${36 + i * 17}h5`).join(""))
    + path("h", "M142 64h50v12h-50z") + path("hl", "M96 70h34M122 62l8 8-8 8", ' stroke-width="3"'),
  // a video call
  call: () => laptop(path("f", "M74 41h44v45H74zM122 41h44v45h-44z") + path("l", "M96 52a7 7 0 1 0 .1 0zM82 86c0-20 28-20 28 0") + path("hl", "M144 52a7 7 0 1 0 .1 0zM130 86c0-20 28-20 28 0") + path("hl", "M122 41h44v45h-44z")),
  // a controller in a roadside cabinet, with its own link to the internet
  exposed: () => path("l", "M56 40a26 26 0 1 0 .1 0zM30 66h52M56 40c-17 14-17 38 0 52M56 40c17 14 17 38 0 52M35 52c12 5 30 5 42 0M35 80c12-5 30-5 42 0")
    + path("l", "M184 36V16M176 12a11 11 0 0 1 16 0M171 7a18 18 0 0 1 26 0") + path("f", `M134 36h62v62h-62zM144 98h8v${GROUND - 98}h-8zM178 98h8v${GROUND - 98}h-8z`)
    + path("g", "M142 44h46v26h-46z") + path("h", "M145 47h40v20h-40z") + path("l", "M143 79h8M155 79h8M167 79h8M179 79h8M143 88h20M179 86v6")
    + path("hl", "M90 58h34M116 50l8 8-8 8", ' stroke-width="3"'),
  // a small router that passes the traffic on
  router: () => path("l", "M40 102h160M88 70V26M152 70V26M108 44a17 17 0 0 1 24 0M100 35a28 28 0 0 1 40 0") + path("f", "M78 70h84a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H78a6 6 0 0 1-6-6V76a6 6 0 0 1 6-6z")
    + path("w", boxes([[84, 82, 6, 5], [96, 82, 6, 5]])) + path("h", boxes([[108, 82, 6, 5]])) + path("l", "M126 84h32") + path("hl", "M12 84h48M52 76l8 8-8 8M180 84h48M220 76l8 8-8 8", ' stroke-width="3"'),
  // a sign-in page, and somebody else's password
  password: () => laptop(path("l", "M94 43h52v11H94zM94 60h52v11H94z") + path("h", boxes([[100, 64, 4, 4], [108, 64, 4, 4], [116, 64, 4, 4], [124, 64, 4, 4], [132, 64, 4, 4]])) + path("hl", "M94 60h52v11H94zM112 82h16")),
  // an old picture, shown again as if it were new
  fake: () => laptop(path("l", "M78 45h38v32H78zM82 71l9-13 7 8 5-5 9 10M106 50a3 3 0 1 0 .1 0z") + path("hl", "M124 45h38v32h-38zM128 71l9-13 7 8 5-5 9 10M152 50a3 3 0 1 0 .1 0z")),
  // a phone call to the help desk, from somebody pretending to work there
  helpdesk: () => path("f", `M30 22h40a6 6 0 0 1 6 6v82a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z`) + path("g", "M29 31h42v68H29z") + path("l", "M44 107h12")
    + path("h", "M50 42a9 9 0 1 0 .1 0zM34 82c0-24 32-24 32 0z") + path("hl", "M88 52c6 8 6 18 0 26M97 46c9 12 9 26 0 38M106 40c12 16 12 34 0 50", ' stroke-width="3"')
    + path("p", `M170 34a15 15 0 1 0 .1 0zM142 ${GROUND}c0-46 56-46 56 0z`) + path("l", "M153 50c0-24 34-24 34 0M187 56c0 9-6 12-13 12") + path("f", "M149 46h7v13h-7zM184 46h7v13h-7zM168 65h7v6h-7z")
    + path("f", `M122 98h104v${GROUND - 98}H122z`) + path("f", "M196 68h32v22h-32zM208 90h8v8h-8z") + path("w", "M200 72h24v14h-24z"),
  // a text message with a link in it
  text: () => path("f", `M84 8h72a7 7 0 0 1 7 7v${GROUND - 15}H77V15a7 7 0 0 1 7-7z`) + path("g", `M83 20h74v${GROUND - 20}H83z`) + path("l", "M112 14h16M91 32h34v11H91zM91 50h26v9H91z")
    + path("f", "M94 68h58a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5h-48l-10 9v-9a5 5 0 0 1-5-5V73a5 5 0 0 1 5-5z") + path("l", "M97 77h46M97 84h34") + path("h", "M97 91h42v6H97z") + path("hl", "M97 100h42"),
  // a USB stick that carries the program with it
  usb: () => laptop(path("l", "M84 46h72v9H84zM84 62h50M84 71h38M84 80h46")) + path("f", "M22 100h22v10H22z") + path("h", "M4 97h20v16H4z") + path("hl", "M8 84c0-12 10-18 22-18M26 60l6 6-6 6", ' stroke-width="3"') + path("l", "M9 102h8M9 107h8"),
  // the sign-in page for a hotel's wifi, with an update nobody needs
  wifi: () => laptop(path("l", "M104 52a22 22 0 0 1 32 0M110 58a14 14 0 0 1 20 0M120 63v2") + path("h", "M92 72h56v12H92z") + path("hl", "M120 74v6M116 77l4 4 4-4")),
  // a job offer, and a handshake that isn't real
  job: () => laptop(path("p", "M80 55a7 7 0 1 1 14 0 7 7 0 0 1-14 0zM75 79c0-8 5-12 12-12s12 4 12 12z") + path("l", "M106 52h18M106 60h18M106 68h12") + path("h", "M132 58h32v24h-32z") + path("hl", "M141 58v-6h14v6", ' stroke-width="3"') + path("x", "M132 69h32")),
  // a QR code, read with a phone
  qr: () => path("f", "M42 26h78v82H42z") + path("l", "M52 36h20v20H52zM90 36h20v20H90zM52 76h20v20H52z") + path("w", boxes([[58, 42, 8, 8], [96, 42, 8, 8], [58, 82, 8, 8]])) + path("l", "M78 38v10M84 52h-8M78 62h8M52 64h12M70 64v8M94 64h6M106 62v8M78 74h10M92 76h16M80 84v12M90 88h6M102 84v12M90 98h8") + path("f", "M150 34h44a6 6 0 0 1 6 6v68a6 6 0 0 1-6 6h-44a6 6 0 0 1-6-6V40a6 6 0 0 1 6-6z") + path("g", "M150 44h44v56h-44z") + path("hl", "M158 60v-8h8M178 52h8v8M186 84v8h-8M166 92h-8v-8", ' stroke-width="3"') + path("h", "M152 70h40v4h-40z"),
  // another organisation, broken into first because it has a way in
  partner: () => path("f", `M20 52h70v${GROUND - 52}H20zM150 20h70v${GROUND - 20}h-70z`) + path("g", boxes([[28, 62, 15, 13], [48, 62, 15, 13], [68, 62, 15, 13], [28, 84, 15, 13], [68, 84, 15, 13], [158, 30, 15, 13], [178, 30, 15, 13], [198, 30, 15, 13], [158, 52, 15, 13], [178, 52, 15, 13], [198, 52, 15, 13], [178, 74, 15, 13], [198, 74, 15, 13]])) + path("h", boxes([[28, 62, 15, 13], [68, 62, 15, 13], [48, 62, 15, 13], [68, 84, 15, 13]])) + path("w", boxes([[178, 30, 15, 13], [198, 74, 15, 13]])) + path("l", "M90 88h60M90 100h60") + path("h", "M150 82h14v24h-14z") + path("hl", "M100 94h34M126 86l8 8-8 8", ' stroke-width="3"'),
  // nobody has said
  unknown: () => laptop(path("q", "M111 55c0-13 20-13 20 0 0 9-10 8-10 17M121 79v1", ' stroke-width="4"'))
};

/* ---------- the office network ---------- */
const COLUMNS = [44, 70, 96, 128, 154, 180], ROWS = [32, 58, 84];
const window_ = (column, row) => [COLUMNS[column], ROWS[row], 16, 16];
// the order the attackers move through the building in
const SPREAD = [[[1, 2]], [[0, 2], [2, 1]], [[4, 1], [3, 0], [1, 0]]];
const office = (state) => {
  const taken = state === "reached" || state === "wiped";
  const all = COLUMNS.flatMap((_, column) => ROWS.map((__, row) => [column, row])).filter(([column, row]) => !(row === 2 && (column === 2 || column === 3)));
  const groups = state === "wiped" ? [all.filter(([c]) => c < 2), all.filter(([c]) => c > 1 && c < 4), all.filter(([c]) => c > 3)] : SPREAD;
  return path("f", `M34 22h172v${GROUND - 22}H34z`) + path("f", "M28 16h184v6H28z") + path("l", "M176 16V4M170 8h12M34 52h172M34 78h172")
    + path("g", boxes(all.map(([c, r]) => window_(c, r)))) + path("w", boxes(all.filter(([c, r]) => (c * 3 + r * 5) % 4 === 0).map(([c, r]) => window_(c, r))))
    + path("f", `M106 88h28v${GROUND - 88}h-28z`) + path("l", `M120 88v${GROUND - 88}`)
    + (taken ? groups.map((group, i) => path("h", boxes(group.map(([c, r]) => window_(c, r))), ` style="--s:${i}"`)).join("") : "")
    + (state === "stopped" ? path("ok", "M120 28l22 8v14c0 14-10 22-22 27-12-5-22-13-22-27V36z") + path("okl", "M110 51l8 8 14-15", ' stroke-width="4"') : "")
    + (state === "wiped" ? path("x", all.map(([c, r]) => `M${COLUMNS[c] + 4} ${ROWS[r] + 4}l8 8m0-8l-8 8`).join("")) : "");
};

/* ---------- the control network: a wall diagram, with a breaker on each line ---------- */
const FEEDERS = [50, 85, 120, 155, 190];
const control = (state) => {
  const open = state === "reached";
  const breaker = (x, i) => open
    ? `<g style="--s:${i}">${path("c", `M${x - 4} 46h8v8h-8z`)}${path("h", `M${x - 4} 46h8v8h-8z`)}${path("hl", `M${x} 45l7-9`)}</g>`
    : path("w", `M${x - 4} 46h8v8h-8z`);
  const seat = (x) => path("p", `M${x} 88a6 6 0 1 0 .1 0zM${x - 10} ${GROUND}c0-18 20-18 20 0z`);
  return path("f", "M22 12h196v68H22z") + path("g", "M27 17h186v58H27z") + path("l", "M36 30h168M36 66h168")
    + path("l", FEEDERS.map((x) => `M${x} 30v${open ? 6 : 16}M${x} 54v12`).join("")) + FEEDERS.map(breaker).join("")
    + path("f", `M18 98h204l6 ${GROUND - 98}H12z`) + path("f", boxes([[52, 84, 30, 18], [105, 84, 30, 18], [158, 84, 30, 18]])) + path("g", boxes([[55, 87, 24, 12], [108, 87, 24, 12], [161, 87, 24, 12]]))
    + (state === "watched" ? [55, 108, 161].map((x, i) => path("h", `M${x} 87h24v12h-24z`, ` style="--s:${i}"`)).join("") : "") + seat(93) + seat(146)
    + (state === "stopped" ? path("ok", "M120 24l22 8v14c0 14-10 22-22 27-12-5-22-13-22-27V32z") + path("okl", "M110 47l8 8 14-15", ' stroke-width="4"') : "");
};

/* ---------- a controller on its own: an open cabinet with a screen above it ---------- */
const MODULES = [[70, 66, 22, 30], [94, 66, 14, 30], [110, 66, 14, 30], [126, 66, 14, 30], [142, 66, 14, 30]];
const panel = (state) => {
  const reached = state === "reached";
  return `<g transform="translate(-15 0)">` + path("f", `M58 6h124v${GROUND - 6}H58z`) + path("f", `M182 6l30 8v${GROUND - 14}l-30 6z`) + path("l", "M205 56v10") + path("g", "M64 12h112v98H64z") + path("l", "M64 81h112M76 96v14M101 96v14M133 96v14M149 96v14")
    + path("f", "M80 18h80v38H80z") + path("g", "M85 22h70v30H85z") + path("l", "M92 28h14v18H92zM106 40h18M124 34v12M124 34h22M146 34v12") + path("w", "M92 38h14v8H92z")
    + path("f", boxes(MODULES)) + path("w", boxes(MODULES.map(([x, y, w]) => [x + 3, y + 5, w - 6, 3])))
    + (reached ? path("h", "M85 22h70v30H85z", ' style="--s:0"') + path("x", "M109 29l22 16M131 29l-22 16", ' style="--s:0"') + MODULES.map(([x, y, w], i) => path("h", boxes([[x + 3, y + 5, w - 6, 3], [x + 3, y + 13, w - 6, 10]]), ` style="--s:${i}"`)).join("") : "")
    + (state === "stopped" ? path("ok", "M120 28l22 8v14c0 14-10 22-22 27-12-5-22-13-22-27V36z") + path("okl", "M110 51l8 8 14-15", ' stroke-width="4"') : "") + "</g>";
};

/* ---------- servers and data: two racks, and the store beside them ---------- */
const RACKS = [30, 92], UNITS = [0, 1, 2, 3, 4, 5];
const padlock = (x, y, i) => path("hl", `M${x - 6} ${y}v-6a6 6 0 0 1 12 0v6`, ` stroke-width="3" style="--s:${i}"`) + path("h", `M${x - 10} ${y}h20v15h-20z`, ` style="--s:${i}"`) + path("x", `M${x} ${y + 5}v5`, ` stroke-width="2.5" style="--s:${i}"`);
const data = (state) => {
  const taken = state === "reached" || state === "locked" || state === "wiped";
  return RACKS.map((x) => path("f", `M${x} 10h52v${GROUND - 10}h-52z`) + path("g", boxes(UNITS.map((i) => [x + 5, 16 + i * 16, 42, 12]))) + path("l", UNITS.map((i) => `M${x + 22} ${22 + i * 16}h20`).join("")) + path("w", boxes(UNITS.map((i) => [x + 9, 20 + i * 16, 4, 4])))).join("")
    + path("f", "M158 30c0-13 56-13 56 0v76c0 13-56 13-56 0z") + path("l", "M158 30c0 13 56 13 56 0M158 56c0 13 56 13 56 0M158 82c0 13 56 13 56 0")
    + (taken ? RACKS.map((x, r) => path("h", boxes(UNITS.filter((i) => state !== "reached" || (i + r) % 3 !== 1).map((i) => [x + 5, 16 + i * 16, 42, 12])), ` style="--s:${r}"`)).join("") : "")
    + (state === "reached" ? path("h", "M158 56c0 13 56 13 56 0v26c0 13-56 13-56 0z", ' style="--s:2"') + path("hl", "M186 70V8M176 18l10-10 10 10", ' stroke-width="4" style="--s:3"') : "")
    + (state === "wiped" ? path("h", "M158 30c0 13 56 13 56 0v76c0 13-56 13-56 0z", ' style="--s:2"') + path("x", RACKS.map((x) => UNITS.map((i) => `M${x + 22} ${18 + i * 16}l8 8m0-8l-8 8`).join("")).join("") + "M176 62l20 20m0-20l-20 20") : "")
    + (state === "locked" ? path("h", "M158 30c0 13 56 13 56 0v76c0 13-56 13-56 0z", ' style="--s:2"') + RACKS.map((x, r) => path("f", `M${x + 11} 44h30v36h-30z`, ` style="--s:${r}"`) + padlock(x + 26, 60, r)).join("") + path("f", "M171 50h30v36h-30z") + padlock(186, 66, 2) : "")
    + (state === "stopped" ? path("ok", "M120 28l22 8v14c0 14-10 22-22 27-12-5-22-13-22-27V36z") + path("okl", "M110 51l8 8 14-15", ' stroke-width="4"') : "");
};

/* ---------- what happened ---------- */
const pylon = (x, top, half = 11) => path("l", `M${x - half} ${GROUND}L${x - 3} ${top}h6l${half - 3} ${GROUND - top}M${x - 15} ${top + 14}h30M${x - 12} ${top + 27}h24M${x - 8} ${top + 52}l${half + 6} 24M${x + 8} ${top + 52}l-${half + 6} 24`);
const HOMES = [[96, 74, 26, 42], [126, 50, 30, 66], [160, 66, 24, 50], [188, 40, 28, 76]];
const homeWindows = HOMES.flatMap(([x, y, w, h]) => {
  const out = [];
  for (let wx = x + 5; wx + 5 <= x + w - 3; wx += 9) for (let wy = y + 7; wy + 6 <= y + h - 6; wy += 12) out.push([wx, wy, 5, 6]);
  return out;
});
const town = (dark) => pylon(30, 30) + pylon(70, 44, 9) + path("l", "M15 44c18 12 26 14 40 14M45 44c12 10 22 13 40 14M85 58c5 6 8 9 14 16")
  + path("f", boxes(HOMES) + "M92 74l17-12 17 12z") + path("g", boxes(homeWindows))
  + [0, 1, 2].map((i) => path(dark ? "d" : "w", boxes(homeWindows.filter((_, k) => k % 3 === i)), ` style="--s:${i}"`)).join("");

const blade = "M0 0c-3-8-3-20 0-30 3 10 3 22 0 30z";
const turbine = (x, y, size, turn) => path("l", `M${x} ${y}V${GROUND}`, ' stroke-width="3"') + `<g transform="translate(${x} ${y}) scale(${size})"><g class="spin" style="--turn:${turn}s">${[0, 120, 240].map((a) => `<path class="f" d="${blade}" transform="rotate(${a})"/>`).join("")}</g><circle class="f" r="3"/></g>`;

const outcome = {
  dark: () => town(true),
  lit: () => town(false),
  // a port where the crane has stopped
  port: () => path("l", `M150 ${GROUND}V34M186 ${GROUND}V34M96 34h118M150 34l18-18 46 18M168 16L96 34M112 34v24M104 58h16`) + path("h", "M100 58h24v12h-24z")
    + path("f", `M14 88h122l-12 ${GROUND - 88}H30z`) + path("f", boxes([[24, 74, 24, 13], [50, 74, 24, 13], [76, 74, 24, 13], [24, 60, 24, 13], [50, 60, 24, 13]])) + path("d", boxes([[142, 100, 5, 6], [190, 100, 5, 6], [203, 100, 5, 6]])),
  // a stadium with its floodlights on and its big screen dead
  stadium: () => path("f", `M34 78c50-20 122-20 172 0l-12 ${GROUND - 78}H46z`) + path("l", "M34 78c50 18 122 18 172 0M66 88l6 28M96 91l2 25M144 91l-2 25M174 88l-6 28") + path("l", "M42 74V30M198 74V30M106 70V56M134 70V56")
    + path("f", "M30 18h24v14H30zM186 18h24v14h-24z") + path("w", boxes([[33, 21, 5, 8], [40, 21, 5, 8], [47, 21, 5, 8], [189, 21, 5, 8], [196, 21, 5, 8], [203, 21, 5, 8]])) + path("f", "M88 18h64v38H88z") + path("g", "M92 22h56v30H92z") + path("hl", "M112 29l16 16M128 29l-16 16", ' stroke-width="3"'),
  // a mast with no signal
  phone: () => path("l", `M62 ${GROUND}L78 26h4l16 ${GROUND - 26}M70 72h20M66 92h28M72 72l22 20M88 72L66 92M74 50h12M80 26V14`) + path("hl", "M60 34a24 24 0 0 1 0-24M50 40a36 36 0 0 1 0-36M100 34a24 24 0 0 0 0-24M110 40a36 36 0 0 0 0-36", ' stroke-dasharray="3 5"')
    + path("f", "M146 36h44a5 5 0 0 1 5 5v70a5 5 0 0 1-5 5h-44a5 5 0 0 1-5-5V41a5 5 0 0 1 5-5z") + path("g", "M146 45h44v56h-44z") + path("l", "M162 108h12M154 84v-6M161 84V73M168 84V68M175 84V63") + path("hl", "M151 90l30-32", ' stroke-width="3"'),
  // wind turbines that keep turning, cut off from the people who run them
  wind: () => turbine(40, 48, 1.05, 7) + turbine(86, 62, 0.85, 9) + turbine(122, 54, 0.95, 8) + path("f", `M172 72h48v${GROUND - 72}h-48zM168 66h56v6h-56z`) + path("w", boxes([[179, 80, 10, 9], [203, 80, 10, 9]])) + path("hl", "M132 94h12M156 94h12", ' stroke-dasharray="4 4"') + path("hl", "M146 88l8 12M154 88l-8 12", ' stroke-width="3"'),
  // ways in kept open around the world
  world: () => path("f", "M120 10a52 52 0 1 0 .1 0z") + path("l", "M68 62h104M120 10c-34 26-34 78 0 104M120 10c34 26 34 78 0 104M76 36c26 11 62 11 88 0M76 88c26-11 62-11 88 0M120 10v104")
    + [[96, 40], [108, 52], [142, 38], [150, 78], [126, 66], [88, 74]].map(([x, y], i) => `<circle class="h" cx="${x}" cy="${y}" r="4.5" style="--s:${i % 3}"/>`).join(""),
  // a water tower and its pump house, with the screen locked
  water: () => path("l", `M46 58l-8 ${GROUND - 58}M98 58l8 ${GROUND - 58}M72 60v${GROUND - 60}M42 86h60M44 72l54 28M100 72l-54 28`) + path("f", "M36 26c0-14 72-14 72 0v26c0 12-72 12-72 0z") + path("l", "M36 26c0 9 72 9 72 0")
    + path("l", "M72 106h64", ' stroke-width="3"') + path("f", `M136 66h72v${GROUND - 66}h-72zM130 58h84v8h-84z`) + path("g", "M146 76h26v20h-26z") + path("f", `M184 80h16v${GROUND - 80}h-16z`) + path("hl", "M152 80l14 12M166 80l-14 12", ' stroke-width="3"'),
  // a petrol station with a dead pump
  fuel: () => path("f", "M22 12h196v14H22z") + path("l", `M40 26v${GROUND - 26}M200 26v${GROUND - 26}`) + path("d", boxes([[62, 26, 22, 3], [109, 26, 22, 3], [156, 26, 22, 3]]))
    + path("f", `M92 44h50v${GROUND - 44}H92zM86 108h62v${GROUND - 108}H86z`) + path("g", "M99 51h36v22H99z") + path("l", "M99 82h36M99 90h36M142 56c18 0 18 8 18 20s-4 26 6 26 8-18 4-28l-6-14M160 58l8 4") + path("hl", "M109 55l16 14M125 55l-16 14", ' stroke-width="3"'),
  // supermarket freezers, warm, with their alarms off
  fridge: () => path("f", `M24 14h192v${GROUND - 14}H24z`) + path("w", boxes([[32, 19, 176, 5]])) + path("g", boxes([[32, 30, 54, 74], [93, 30, 54, 74], [154, 30, 54, 74]])) + path("l", "M32 54h54M32 79h54M93 54h54M93 79h54M154 54h54M154 79h54M82 60v14M143 60v14M204 60v14")
    + path("f", boxes([37, 98, 159].flatMap((x) => [[x, 43, 9, 11], [x + 12, 39, 8, 15], [x + 23, 45, 11, 9], [x, 67, 12, 12], [x + 15, 70, 9, 9], [x, 94, 8, 10], [x + 11, 91, 9, 13], [x + 23, 95, 11, 9]])))
    + path("f", "M113 38a7 7 0 0 1 14 0v32a12 12 0 1 1-14 0z") + path("h", "M118 44h4v30a6 6 0 1 1-4 0z") + path("hl", "M52 112c4-3 8 3 12 0s8 3 12 0M172 112c4-3 8 3 12 0s8 3 12 0"),
  // grain silos, still running
  silo: () => [34, 92, 150].map((x) => path("f", `M${x} 44h48v${GROUND - 44}H${x}zM${x - 3} 44l27-22 27 22z`) + path("l", `M${x} 62h48M${x} 80h48M${x} 98h48`)).join("") + path("l", "M58 22V10M116 22V10M174 22V10M58 10h154v106M204 10v106M204 30h8M204 50h8M204 70h8M204 90h8")
    + path("ok", "M116 48l22 8v14c0 14-10 22-22 27-12-5-22-13-22-27V56z") + path("okl", "M106 71l8 8 14-15", ' stroke-width="4"'),
  // a small power station that has stopped
  plant: () => path("f", `M134 20h18v${GROUND - 20}h-18zM130 14h26v6h-26z`) + path("l", "M134 40h18M134 60h18") + path("f", `M30 62h92v${GROUND - 62}H30zM26 56h100v6H26z`) + path("g", boxes([[38, 70, 14, 12], [58, 70, 14, 12], [78, 70, 14, 12], [98, 70, 14, 12]]))
    + [0, 1].map((i) => path("d", boxes([[38 + i * 20, 70, 14, 12], [78 + i * 20, 70, 14, 12]]), ` style="--s:${i}"`)).join("") + path("f", `M66 92h20v${GROUND - 92}H66z`) + pylon(196, 28) + path("l", "M152 52c8 4 16 0 29-10M152 60c10 6 20 4 32-5") + path("hl", "M162 46l12 14M174 46l-12 14", ' stroke-width="3"'),
  // a sign-in page, and the password it gave away
  passwords: () => laptop(path("l", "M92 43h40v11H92zM92 60h40v11H92z") + path("w", boxes([[97, 64, 4, 4], [104, 64, 4, 4], [111, 64, 4, 4], [118, 64, 4, 4]])) + path("hl", "M150 44a8 8 0 1 0 .1 0zM150 60v24M150 74h7M150 82h9", ' stroke-width="3"')),
  // home routers, taken back
  routers: () => [[20, 74], [84, 66], [148, 72]].map(([x, y], i) => path("f", `M${x + 4} ${y}h56v${GROUND - y}h-56zM${x - 2} ${y}l34-22 34 22z`) + path("w", boxes([[x + 12, y + 9, 10, 10], [x + 42, y + 9, 10, 10]])) + path("f", boxes([[x + 26, y + 24, 12, GROUND - y - 24]]))
    + path("ok", `M${x + 25} ${y - 11}h14v7h-14z`, ` style="--s:${i}"`)).join("") + path("okl", "M52 58C54 40 76 24 100 20M116 48V34M180 56c-2-18-24-32-48-36", ' stroke-dasharray="4 5"')
    + path("ok", "M116 2l14 5v9c0 9-6 14-14 17-8-3-14-8-14-17V7z") + path("okl", "M110 16l5 5 8-9", ' stroke-width="3"'),
  // a lorry at a crossing, watched through the crossing's own camera
  lorry: () => path("f", "M96 52h86v44H96zM182 64h20l14 16v16h-34zM90 96h128v6H90z") + path("g", "M188 69h12l9 11h-21z") + path("l", "M110 52v44M124 52v44M138 52v44M152 52v44M166 52v44") + [114, 132, 200].map((x) => `<circle class="f" cx="${x}" cy="106" r="9"/><circle class="g" cx="${x}" cy="106" r="3"/>`).join("")
    + path("l", `M34 ${GROUND}V26M28 ${GROUND}h12M34 34h8`) + path("h", "M42 26h24v13H42zM66 29h5v7h-5z") + path("hl", "M76 30L176 44M76 36l24 44", ' stroke-dasharray="4 5"'),
  // a screen, a drive, a meter and a modem, scanned in that order
  mapped: () => path("l", "M12 104h216") + path("f", "M16 44h44v34H16zM34 78h8v18h-8zM28 96h20v5H28zM74 34h32v66H74zM144 52a23 23 0 1 0 .1 0zM182 66h40v34h-40z")
    + path("g", "M20 48h36v26H20zM79 40h22v18H79zM144 59a16 16 0 1 0 .1 0z") + path("l", "M26 66l7-8 7 5 9-11M83 52c3-8 6-8 7 0s4 8 7 0M80 68h20M80 76h20M80 84h20M144 75l8-9M202 66V38M194 34a11 11 0 0 1 16 0M189 27a19 19 0 0 1 26 0M190 84h6M202 84h6")
    + [38, 90, 144, 202].map((x, i) => path("h", `M${x} 105a4.5 4.5 0 1 0 .1 0z`, ` style="--s:${i}"`)).join("") + path("hl", "M46 110h36M98 110h38M152 110h42", ' stroke-dasharray="4 5"'),
  // computers with nothing left on them
  wiped: () => [[22, 30], [92, 30], [162, 30]].map(([x, y], i) => path("f", `M${x} ${y}h56v44H${x}zM${x + 23} ${y + 44}h10v14h-10zM${x + 12} ${y + 58}h32v5h-32z`) + path("g", `M${x + 5} ${y + 5}h46v34h-46z`) + path("l", `M${x + 11} ${y + 13}h20M${x + 11} ${y + 20}h30M${x + 11} ${y + 27}h14`)
    + path("h", `M${x + 5} ${y + 5}h46v34h-46z`, ` style="--s:${i}"`) + path("x", `M${x + 20} ${y + 14}l16 16M${x + 36} ${y + 14}l-16 16`, ' stroke-width="3"')).join("") + path("l", "M10 93h220"),
  // an island with a mast, its undersea cables listened to
  island: () => path("l", "M6 98c10-5 18 5 28 0s18 5 28 0 18 5 28 0 18 5 28 0 18 5 28 0 18 5 28 0 18 5 28 0 18 5 28 0") + path("f", "M58 96c10-20 34-30 62-30s52 10 62 30z") + path("l", "M116 66l8-50h2l8 50M118 52h14M120 40h10M122 28h6M125 16V8")
    + path("l", "M112 16a18 18 0 0 1 0-16M138 16a18 18 0 0 0 0-16") + path("f", "M78 78h22v14H78zM150 78h20v14h-20z") + path("w", boxes([[82, 82, 5, 5], [91, 82, 5, 5], [155, 82, 5, 5]])) + path("hl", "M8 108h224", ' stroke-dasharray="4 5"')
    + [[24, 108], [72, 108], [168, 108], [216, 108]].map(([x, y], i) => `<circle class="h" cx="${x}" cy="${y}" r="4.5" style="--s:${i}"/>`).join(""),
  // a gas pipeline that is still running, while somebody learns what would stop it
  pipeline: () => path("f", "M8 62h224v20H8z") + path("l", `M40 82v${GROUND - 82}M34 ${GROUND}h12M92 82v${GROUND - 82}M86 ${GROUND}h12M200 82v${GROUND - 82}M194 ${GROUND}h12`) + path("f", "M56 58h8v28h-8zM176 58h8v28h-8zM112 54h40v36h-40z") + path("l", "M132 54V38M114 34h36M120 28v12M144 28v12")
    + path("w", boxes([[16, 70, 10, 4], [34, 70, 10, 4], [74, 70, 10, 4], [94, 70, 10, 4], [160, 70, 10, 4], [192, 70, 10, 4], [212, 70, 10, 4]])) + path("hl", "M104 20h56v78h-56z", ' stroke-dasharray="5 5"'),
  // small devices joined into a chain, the first ones already gone again
  chain: () => path("l", "M14 74h26v14H14zM20 74V62M34 74V62", ' stroke-dasharray="3 4"') + path("f", "M66 74h26v14H66zM116 66h24v22h-24z") + path("l", "M72 74V62M86 74V62") + path("f", "M128 71a6 6 0 1 0 .1 0z") + path("f", `M176 18h46v${GROUND - 18}h-46z`) + path("g", boxes([[182, 26, 34, 10], [182, 41, 34, 10], [182, 56, 34, 10], [182, 71, 34, 10]]))
    + path("h", boxes([[71, 80, 5, 4], [182, 71, 34, 10]])) + `<circle class="h" cx="128" cy="77" r="3" style="--s:1"/>` + path("hl", "M40 81h26", ' stroke-dasharray="3 5"') + path("hl", "M92 81h24M140 81h34M166 74l8 7-8 7", ' stroke-width="3"') + path("l", "M10 100h150", ' stroke-dasharray="2 6"'),
  // one SIM card, moved to a phone that belongs to somebody else
  sim: () => [30, 164].map((x) => path("f", `M${x + 5} 18h36a5 5 0 0 1 5 5v${GROUND - 23}H${x}V23a5 5 0 0 1 5-5z`) + path("g", `M${x + 5} 28h36v${GROUND - 34}H${x + 5}z`)).join("") + path("l", "M44 62v-4M50 62v-8M56 62V50M62 62V46") + path("hl", "M42 44l22 22M64 44L42 66") + path("h", boxes([[177, 58, 4, 4], [183, 54, 4, 8], [189, 50, 4, 12], [195, 46, 4, 16]]))
    + path("h", "M106 46h20l8 8v24h-28z") + path("x", "M112 58h16v13h-16zM120 58v13M112 64h16") + path("hl", "M82 62h16M140 62h16M150 55l7 7-7 7", ' stroke-width="3"'),
  // a pile of banknotes, handed over
  paid: () => [0, 1, 2].map((i) => path("f", `M${34 + i * 7} ${74 - i * 16}h92v42h-92z`) + path("l", `M${40 + i * 7} ${80 - i * 16}h80v30h-80z`) + `<circle class="l" cx="${80 + i * 7}" cy="${95 - i * 16}" r="9"/>`).join("") + path("w", boxes([[90, 59, 8, 8]])) + path("hl", "M152 64h56M194 50l15 14-15 14", ' stroke-width="4"'),
  // a row of slot machines that have all stopped
  casino: () => [24, 96, 168].map((x, i) => path("f", `M${x} 34a24 24 0 0 1 48 0v${GROUND - 34}H${x}zM${x + 48} 58h5v-14`) + `<circle class="d" cx="${x + 24}" cy="24" r="6" style="--s:${i}"/>` + path("g", boxes([[x + 6, 40, 36, 24]])) + path("l", `M${x + 18} 40v24M${x + 30} 40v24M${x + 6} 78h36M${x + 12} 92h24v12h-24z`) + path("d", boxes([[x + 8, 71, 7, 4], [x + 20, 71, 7, 4], [x + 32, 71, 7, 4]]), ` style="--s:${i}"`) + path("hl", `M${x + 14} 43l20 18M${x + 34} 43l-20 18`, ` stroke-width="3" style="--s:${i}"`)).join(""),
  // a train still running, and a ticket gate that isn't
  tube: () => path("f", `M22 ${GROUND - 8}V44c0-34 92-34 92 0v${GROUND - 52}z`) + path("w", "M32 46c4-14 24-18 32-18v32H32zM72 28c8 0 28 4 32 18v14H72z") + path("l", "M68 26v82M22 74h92M22 84h92") + path("w", boxes([[30, 90, 10, 6], [96, 90, 10, 6]])) + path("l", `M12 ${GROUND - 4}h112`)
    + path("f", `M152 60h18v${GROUND - 60}h-18zM206 60h18v${GROUND - 60}h-18z`) + path("l", "M170 74h14v26h-14M206 74h-14v26h14") + path("g", "M154 48h14v12h-14zM208 48h14v12h-14z") + path("hl", "M157 51l8 7M165 51l-8 7M211 51l8 7M219 51l-8 7"),
  // an online shop with its basket shut
  basket: () => laptop(path("l", "M88 46h9l9 28h32l8-20h-46M112 82a3 3 0 1 0 .1 0zM132 82a3 3 0 1 0 .1 0z") + path("hl", "M152 42l12 12M164 42l-12 12", ' stroke-width="4"')),
  // supermarket shelves with very little left on them
  shelves: () => path("f", `M24 12h192v${GROUND - 12}H24z`) + path("w", boxes([[34, 17, 172, 4]])) + path("g", boxes([[32, 27, 54, 24], [93, 27, 54, 24], [154, 27, 54, 24], [32, 57, 54, 24], [93, 57, 54, 24], [154, 57, 54, 24], [32, 87, 54, 24], [93, 87, 54, 24], [154, 87, 54, 24]]))
    + path("f", boxes([[37, 37, 9, 14], [170, 40, 12, 11], [100, 69, 10, 12], [40, 99, 12, 12], [54, 95, 8, 16]])) + path("hl", "M118 40h22M60 70h20M162 70h38M100 100h38M164 100h34", ' stroke-dasharray="3 5"'),
  // a plane that still flies, and an app that has stopped
  plane: () => path("f", "M18 52c0-8 14-12 26-12h72c16 0 30 6 36 14-6 6-20 10-36 10H50c-20 0-32-4-32-12zM20 46L10 22h14l22 18zM70 62l-22 32h16l40-32zM74 40L62 22h12l26 18z") + path("w", boxes([[60, 47, 5, 5], [70, 47, 5, 5], [80, 47, 5, 5], [90, 47, 5, 5], [100, 47, 5, 5], [110, 47, 5, 5]])) + path("l", "M4 70h22M0 80h18M14 104h112", ' stroke-dasharray="6 5"')
    + path("f", `M180 30h36a5 5 0 0 1 5 5v${GROUND - 35}h-46V35a5 5 0 0 1 5-5z`) + path("g", `M180 40h36v${GROUND - 46}h-36z`) + path("hl", "M190 64l16 16M206 64l-16 16", ' stroke-width="4"'),
  // a telephone, and somebody else on the line
  tapped: () => path("f", "M20 48c0-28 80-28 80 0v12H78V50c0-8-36-8-36 0v10H20zM32 66h56l12 42H20z") + `<circle class="g" cx="60" cy="86" r="13"/>` + path("l", `M56 80h1M60 78h1M64 80h1M66 85h1M64 90h1M56 90h1M54 85h1M100 96h134`) + path("hl", "M134 96V62h28", ' stroke-dasharray="4 5"')
    + path("l", "M168 66c0-34 48-34 48 0", ' stroke-width="4"') + path("h", "M175 62v26h-6a7 7 0 0 1-7-7V69a7 7 0 0 1 7-7zM209 62h6a7 7 0 0 1 7 7v12a7 7 0 0 1-7 7h-6z"),
  // the drawing of a network, copied
  plans: () => path("f", "M18 14h128v92H18z") + path("g", "M24 20h116v80H24z") + path("l", "M50 40h64M50 40v36M82 40v36M114 40v36M50 76h64") + path("f", boxes([[42, 33, 16, 14], [74, 33, 16, 14], [106, 33, 16, 14], [42, 69, 16, 14], [74, 69, 16, 14], [106, 69, 16, 14]]))
    + path("hl", "M152 60h20M166 53l7 7-7 7", ' stroke-width="3"') + path("f", "M178 32h48v56h-48z") + path("h", boxes([[184, 40, 10, 9], [198, 40, 10, 9], [212, 40, 8, 9], [184, 66, 10, 9], [198, 66, 10, 9], [212, 66, 8, 9]])) + path("hl", "M189 49v17M203 49v17M216 49v17"),
  // a router that sends on a copy of everything
  mirror: () => path("f", "M78 34h84a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H78a6 6 0 0 1-6-6V40a6 6 0 0 1 6-6z") + path("l", "M88 34V10M152 34V10M6 49h60M58 42l8 7-8 7M174 49h60M226 42l8 7-8 7M124 49h34") + path("w", boxes([[82, 46, 6, 5], [94, 46, 6, 5]])) + path("h", "M106 46h6v5h-6z")
    + path("hl", "M109 64v32h52M154 89l8 7-8 7", ' stroke-width="3" stroke-dasharray="7 4"') + path("f", "M172 82c0-8 40-8 40 0v26c0 8-40 8-40 0z") + path("h", "M172 90c0 8 40 8 40 0v10c0 8-40 8-40 0z") + path("l", "M172 82c0 8 40 8 40 0"),
  // a parliament's dome, and letters taken from the people who work there
  dome: () => path("f", `M66 58c0-34 60-34 60 0zM93 18h6v12h-6zM58 58h76v8H58zM22 66h148v7H22zM28 73h136v${GROUND - 73}H28z`) + path("l", "M96 18V8M82 40v18M96 34v24M110 40v18M42 80v36M58 80v36M74 80v36M118 80v36M134 80v36M150 80v36") + path("g", `M86 86h20v${GROUND - 86}H86z`)
    + [[176, 30], [190, 56], [178, 82]].map(([x, y], i) => path("f", `M${x} ${y}h38v24h-38z`, ` style="--s:${i}"`) + path("h", `M${x} ${y}h38v24h-38z`, ` style="--s:${i}"`) + path("x", `M${x} ${y}l19 14 19-14`, ` style="--s:${i}"`)).join(""),
  // a cow with an ear tag: the farm animals database was the way in
  cow: () => path("l", "M0 62h240M0 84h240M22 48v68M218 48v68") + path("f", `M66 42h92c11 0 17 8 17 19v16c0 6-2 9-6 11v28h-11V92H88v24H77V90c-10-2-15-9-15-18V48zM68 44L48 32c-7-3-13-1-16 5L18 60c-3 6 0 11 6 12l14 2 18-5 12-9zM50 33l6-17 10 4-6 17z`) + path("l", "M175 54c13 4 12 22 9 34M42 47h3M25 61l5 2M20 68c5 2 9 2 13 0") + path("g", "M90 42h28v14c-10 9-28 5-28-6zM132 62h26v16h-26z")
    + path("h", "M58 6h14v16H58z") + path("x", "M62 11h6M62 16h6"),
  // the same update sent to everybody, meant for one
  chosen: () => [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].map((c) => { const x = 20 + c * 42, y = 12 + r * 35, hit = r === 1 && c === 3; return path("f", `M${x} ${y}h32v20H${x}zM${x - 4} ${y + 22}h40v4H${x - 4}z`) + path("g", `M${x + 3} ${y + 3}h26v14H${x + 3}z`) + (hit ? path("h", `M${x + 3} ${y + 3}h26v14H${x + 3}z`) + path("hl", `M${x - 9} ${y - 6}h50v38H${x - 9}z`) : path("w", `M${x + 6} ${y + 6}h8v3H${x + 6}z`)); })).join(""),
  // a great church, and its letters
  church: () => path("f", `M80 54c0-38 64-38 64 0zM108 12h8v10h-8zM52 54h120v8H52zM60 62h104v${GROUND - 62}H60z`) + path("l", "M112 12V2M107 6h10M96 32v22M112 26v28M128 32v22M72 70v46M84 70v46M140 70v46M152 70v46") + path("g", `M102 84c0-12 20-12 20 0v${GROUND - 84}h-20z`)
    + path("f", `M10 88h42v${GROUND - 88}H10zM172 88h58v${GROUND - 88}h-58z`) + path("l", "M18 92v24M27 92v24M36 92v24M45 92v24") + path("h", "M182 60h42v26h-42z") + path("x", "M182 60l21 15 21-15"),
  // a cargo ship, and the computer on its bridge
  ship: () => path("f", "M8 80h222l-20 28H34z") + path("f", boxes([[74, 62, 22, 16], [98, 62, 22, 16], [122, 62, 22, 16], [146, 62, 22, 16], [170, 62, 22, 16], [74, 44, 22, 16], [98, 44, 22, 16], [122, 44, 22, 16], [146, 44, 22, 16], [98, 26, 22, 16]])) + path("f", "M30 34h32v46H30zM26 28h40v6H26z") + path("l", "M46 28V10M40 16h12M4 112c10-5 18 4 28 0s18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0")
    + path("h", "M35 40h22v12H35z") + path("w", boxes([[35, 60, 6, 6], [47, 60, 6, 6]])),
  // computers cleaned from a distance
  cleaned: () => [[22, 26], [92, 26], [162, 26]].map(([x, y], i) => path("f", `M${x} ${y}h56v44H${x}zM${x + 23} ${y + 44}h10v14h-10zM${x + 12} ${y + 58}h32v5h-32z`) + path("g", `M${x + 5} ${y + 5}h46v34h-46z`) + path("okl", `M${x + 17} ${y + 22}l8 8 15-16`, ` stroke-width="5" style="--s:${i}"`)).join("") + path("l", "M10 89h220M50 89v14M120 89v14M190 89v14") + path("okl", "M20 104h200", ' stroke-dasharray="4 5"'),
  // a calendar with two messages in it that nobody wrote down
  calendar: () => path("f", "M54 20h132v90H54z") + path("g", "M60 42h120v62H60z") + path("l", "M80 12v16M108 12v16M132 12v16M160 12v16M60 57h120M60 73h120M60 89h120M84 42v62M108 42v62M132 42v62M156 42v62") + path("h", "M110 75h20v12h-20zM134 75h20v12h-20z") + path("hl", "M144 81h64M200 74l8 7-8 7M32 81h76", ' stroke-dasharray="4 4"'),
  // a map made of layers, with a layer of their own underneath
  layers: () => [[62, "h"], [42, "f"], [22, "f"]].map(([y, cls], i) => path("f", `M120 ${y}l84 24-84 24-84-24z`) + (cls === "h" ? path("h", `M120 ${y}l84 24-84 24-84-24z`) : "")).join("") + path("l", "M70 44c20-6 24 8 50 2s30-14 52-6M96 36l30 20M120 22v46") + path("f", "M150 14a10 10 0 0 1 10 10c0 8-10 18-10 18s-10-10-10-18a10 10 0 0 1 10-10z") + `<circle class="w" cx="150" cy="24" r="3.5"/>`,
  // cameras and routers in other people's homes, all answering to one box
  cameras: () => [[28, 24], [28, 72]].map(([x, y]) => path("f", `M${x} ${y}h40l8 6v10H${x}zM${x + 12} ${y + 16}h8v12h-8z`) + `<circle class="g" cx="${x + 38}" cy="${y + 10}" r="5"/>` + path("h", `M${x + 5} ${y + 5}h5v5h-5z`)).join("") + [[166, 30], [166, 78]].map(([x, y]) => path("f", `M${x} ${y}h46v14H${x}z`) + path("l", `M${x + 8} ${y}v-14M${x + 38} ${y}v-14M${x + 24} ${y + 7}h16`) + path("h", `M${x + 6} ${y + 5}h5v5h-5z`)).join("")
    + path("f", "M100 40h38v44h-38z") + path("h", boxes([[106, 47, 26, 8], [106, 59, 26, 8], [106, 71, 26, 8]])) + path("hl", "M78 38h12v16h10M78 86h12V70h10M166 38h-14v16h-14M166 86h-14V70h-14", ' stroke-dasharray="4 4"'),
  // a web address taken over by the police
  seized: () => laptop(path("l", "M76 40h88v8H76z") + path("ok", "M120 50l18 6v11c0 11-8 17-18 22-10-5-18-11-18-22V56z") + path("okl", "M112 68l6 6 11-12", ' stroke-width="3"')),
  // somebody's post, opened and read
  letters: () => [[24, 58, 0], [58, 40, 1], [92, 22, 2]].map(([x, y, i]) => path("f", `M${x} ${y}h72v46H${x}z`) + path("l", `M${x} ${y}l36 26 36-26`)).join("") + path("f", "M150 60h74v50h-74z") + path("h", "M150 60l37-26 37 26-37 26z") + path("g", "M158 44h58v24l-29 18-29-18z") + path("hl", "M166 52h42M166 59h42M172 66h30"),
  // an embassy, with somebody reading along inside
  embassy: () => path("f", `M40 44h130v${GROUND - 44}H40zM34 36h142v8H34zM80 36l25-16 25 16z`) + path("g", boxes([[50, 54, 14, 18], [72, 54, 14, 18], [124, 54, 14, 18], [146, 54, 14, 18], [50, 84, 14, 18], [146, 84, 14, 18]])) + path("h", boxes([[72, 54, 14, 18], [146, 54, 14, 18]])) + path("f", `M96 74h18v${GROUND - 74}H96z`) + path("l", `M196 ${GROUND}V16M96 60h18M0 98h34M176 98h64M8 90v26M20 90v26M186 90v26M208 90v26M222 90v26`) + path("f", "M196 18h32l-8 9 8 9h-32z"),
  // a keyboard, and the Shift key pressed five times
  keyboard: () => path("f", "M18 42h204a5 5 0 0 1 5 5v60a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5V47a5 5 0 0 1 5-5z") + path("g", boxes([0, 1].flatMap((r) => Array.from({ length: 11 }, (_, c) => [22 + c * 18, 49 + r * 15, 14, 11])))) + path("g", boxes([[62, 94, 104, 11], [166, 79, 50, 11], [22, 94, 34, 11], [172, 94, 44, 11], ...[0, 1, 2, 3, 4].map((c) => [76 + c * 18, 79, 14, 11])]))
    + path("h", "M22 79h50v11H22z") + [0, 1, 2, 3, 4].map((i) => path("hl", `M${27 + i * 10} 32V18`, ` stroke-width="4" style="--s:${Math.min(i, 3)}"`)).join("") + path("x", "M47 88v-6M43 85l4-4 4 4", ' stroke-width="2"'),
  // a chip that starts first, before Windows does
  boot: () => path("f", "M24 34h62v62H24z") + path("l", "M34 34V22M48 34V22M62 34V22M76 34V22M34 96v12M48 96v12M62 96v12M76 96v12M24 46H12M24 65H12M24 84H12") + path("h", "M36 46h38v38H36z") + path("x", "M55 53v13M48 57a10 10 0 1 0 14 0", ' stroke-width="3"') + path("hl", "M94 65h36M123 58l7 7-7 7", ' stroke-width="3"')
    + path("f", "M140 26h84v58h-84zM174 84h16v18h-16zM158 102h48v6h-48z") + path("g", "M146 32h72v46h-72z") + path("w", boxes([[168, 41, 13, 13], [183, 41, 13, 13], [168, 56, 13, 13], [183, 56, 13, 13]])),
  // a dam, and the screen in its control room
  dam: () => path("f", `M20 30h112l26 ${GROUND - 30}H20z`) + path("l", "M0 40h20M0 52h20M0 64h20M0 76h20M44 30v86M72 30v86M100 30v86M14 24h122") + path("g", boxes([[50, 84, 16, 14], [78, 84, 16, 14]])) + path("l", "M160 110c10-5 18 4 28 0s18 4 28 0 18 4 26 0M54 98c0 8 4 12 10 18M82 98c0 8 4 12 10 18")
    + path("f", "M168 40h56v38h-56zM190 78h12v10h-12zM180 88h32v5h-32z") + path("h", "M173 45h46v28h-46z") + path("x", "M181 55h20M181 62h28"),
  // a cinema with its screen gone dark
  film: () => path("f", "M30 22h180v66H30z") + path("g", "M38 30h164v50H38z") + path("h", "M96 38h48v34H96z") + path("x", "M108 47l24 16M132 47l-24 16", ' stroke-width="4"') + path("p", [46, 74, 102, 130, 158, 186].map((x) => `M${x} 100a7 7 0 1 1 14 0 7 7 0 0 1-14 0z`).join("")) + path("f", [40, 68, 96, 124, 152, 180].map((x) => `M${x} 116v-6a6 6 0 0 1 6-6h14a6 6 0 0 1 6 6v6z`).join("")),
  // a bank, and money leaving by the side
  bank: () => path("f", "M28 50l62-32 62 32zM30 54h120v8H30zM26 104h128v12H26z") + path("f", boxes([40, 66, 104, 130].map((x) => [x, 62, 10, 42]))) + path("g", "M80 74h20v30H80z") + path("w", "M85 38a5 5 0 1 0 10 0 5 5 0 0 0-10 0z") + path("hl", "M158 84h34M184 77l8 7-8 7", ' stroke-width="3"') + path("h", boxes([[200, 66, 28, 14], [204, 84, 28, 14], [200, 102, 28, 14]])) + path("x", "M210 73h8M214 91h8M210 109h8", ' stroke-width="2"'),
  // a hospital that can't open its files
  hospital: () => path("f", `M58 40h124v76H58zM88 22h64v18H88z`) + path("w", "M116 25h8v12h-8zM114 27h12v8h-12z") + path("h", boxes([[68, 50, 16, 13], [92, 50, 16, 13], [132, 50, 16, 13], [156, 50, 16, 13], [68, 72, 16, 13], [156, 72, 16, 13]])) + path("g", "M106 80h28v36h-28zM68 94h16v13H68zM156 94h16v13h-16z") + path("l", "M120 80v36M100 76h40")
    + path("f", "M8 92h26l8 10v10H8z") + path("g", "M27 95h6l6 8H27z") + path("l", "M10 112a5 5 0 1 0 10 0M30 112a5 5 0 1 0 10 0M14 102h8M18 98v8"),
  // coins leaving a vault
  coins: () => path("f", "M22 22h92v88H22zM30 110h14v6H30zM92 110h14v6H92z") + path("g", "M30 30h76v72H30z") + path("l", "M68 66m-22 0a22 22 0 1 0 44 0 22 22 0 1 0-44 0M68 44v44M46 66h44M52 50l32 32M84 50L52 82") + path("f", "M59 66a9 9 0 1 0 18 0 9 9 0 0 0-18 0z") + path("hl", "M120 66h22M135 59l7 7-7 7", ' stroke-width="3"')
    + path("h", [[168, 104], [168, 92], [168, 80], [200, 104], [200, 92], [200, 80], [200, 68], [200, 56]].map(([x, y]) => `M${x - 14} ${y}a14 5 0 1 0 28 0v7a14 5 0 0 1-28 0z`).join("")) + path("x", [[168, 80], [200, 56]].map(([x, y]) => `M${x - 14} ${y}a14 5 0 0 0 28 0`).join("")),
  // a drone, and its drawings going elsewhere
  drone: () => path("f", "M58 62h44l8 10-8 10H58l-8-10zM66 86h6l-6 14h-5zM88 86h6l5 14h-5z") + path("l", "M58 64L30 50M102 64l28-14M58 80L34 92M102 80l24 12M12 48h36M112 48h36M18 90h32M110 90h32") + path("w", "M75 72a5 5 0 1 0 10 0 5 5 0 0 0-10 0z") + path("hl", "M154 70h18M165 63l7 7-7 7", ' stroke-width="3"') + path("f", "M180 34h50v72h-50z") + path("h", "M187 41h36v36h-36z") + path("x", "M205 47v24M193 59h24M196 50l18 18M214 50l-18 18") + path("l", "M187 86h36M187 95h24"),
  // a nuclear power station, and its drawings on show
  reactor: () => path("f", `M22 116c10-26 12-46 6-70h48c-6 24-4 44 6 70zM96 116V74a24 24 0 0 1 48 0v42z`) + path("l", "M30 46c14 5 30 5 44 0M34 36c4-6 0-10 6-14M50 36c4-6 0-10 6-14M66 36c4-6 0-10 6-14M96 84h48") + path("w", boxes([[112, 92, 16, 10]])) + path("f", "M166 26h58v44h-58zM170 74h58v36h-58z") + path("h", "M171 31h48v34h-48z") + path("x", "M178 40h12v16h-12M190 48h12M202 40h10v16h-10z") + path("l", "M178 84h40M178 92h40M178 100h24"),
  // an identity card made by a machine
  idcard: () => path("f", "M62 24h116a6 6 0 0 1 6 6v74a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6V30a6 6 0 0 1 6-6z") + path("g", "M68 44h42v54H68z") + path("h", "M78 60a11 11 0 1 1 22 0 11 11 0 0 1-22 0zM70 98c0-16 8-22 19-22s19 6 19 22z") + path("l", "M122 52h50M122 64h50M122 76h34M56 36h128") + path("w", "M122 86h22v12h-22z") + path("hl", "M196 30v14M189 37h14M210 52v10M205 57h10M36 84v14M29 91h14", ' stroke-width="3"') + path("l", "M112 12h16v12h-16z"),
  // a missile on its launcher
  missile: () => path("f", "M40 96h120v10H40zM56 88h30v8H56z") + path("l", "M52 106a7 7 0 1 0 14 0M88 106a7 7 0 1 0 14 0M124 106a7 7 0 1 0 14 0M72 92l84-52M96 96l24-34") + path("f", "M66 84L146 32l22-6-14 18-80 52zM66 84l-12 0 8-10zM74 96l-2 12 12-8z") + path("hl", "M160 70h20M173 63l7 7-7 7", ' stroke-width="3"') + path("f", "M190 44h40v56h-40z") + path("h", "M196 50h28v26h-28z") + path("x", "M202 58h16M202 66h10") + path("l", "M196 84h28M196 92h18"),
  // a video meeting that somebody else set up
  meeting: () => path("f", "M46 18h148v80H46zM112 98h16v12h-16zM92 110h56v6H92z") + path("g", boxes([[54, 26, 63, 30], [123, 26, 63, 30], [54, 61, 63, 30], [123, 61, 63, 30]])) + path("p", [[85, 39], [154, 39], [85, 74]].map(([x, y]) => `M${x - 6} ${y}a6 6 0 1 1 12 0 6 6 0 0 1-12 0zM${x - 11} ${y + 17}c0-8 5-10 11-10s11 2 11 10z`).join("")) + path("h", "M123 61h63v30h-63z") + path("x", "M154 68v12M148 75l6 6 6-6M145 86h18", ' stroke-width="3"'),
  // twenty minutes on a clock, and a great many coins
  minutes: () => path("f", "M24 62a44 44 0 1 0 88 0 44 44 0 0 0-88 0z") + path("h", "M68 62V24a38 38 0 0 1 32.9 57z") + path("l", "M68 24v5M106 62h-5M68 100v-5M30 62h5M87 29l-2.5 4.3M49 29l2.5 4.3M101 43l-4.3 2.5M35 43l4.3 2.5M35 81l4.3-2.5M49 95l2.5-4.3M87 95l-2.5-4.3") + path("l", "M68 62V32M68 62l24 14", ' stroke-width="4"')
    + path("h", [[138, 1], [168, 3], [198, 6]].flatMap(([x, n]) => Array.from({ length: n + 1 }, (_, i) => `M${x - 13} ${104 - i * 11}a13 5 0 1 0 26 0v7a13 5 0 0 1-26 0z`)).join("")) + path("x", [[138, 93], [168, 71], [198, 38]].map(([x, y]) => `M${x - 13} ${y}a13 5 0 0 0 26 0`).join("")),
  // one poisoned program inside another
  relay: () => path("h", "M14 74l24-12 24 12v28l-24 12-24-12z") + path("x", "M14 74l24 12 24-12M38 86v28", ' stroke-width="2.5"') + path("hl", "M68 88h18M79 81l7 7-7 7", ' stroke-width="3"') + path("h", "M94 58l32-16 32 16v36l-32 16-32-16z") + path("x", "M94 58l32 16 32-16M126 74v36", ' stroke-width="2.5"') + path("hl", "M164 76h16M173 69l7 7-7 7", ' stroke-width="3"')
    + path("f", boxes([[190, 24, 38, 24], [190, 56, 38, 24], [190, 88, 38, 24]])) + path("g", boxes([[194, 28, 30, 16], [194, 60, 30, 16], [194, 92, 30, 16]])) + path("w", boxes([[198, 32, 10, 4], [198, 96, 10, 4]])) + path("h", "M194 60h30v16h-30z"),
  // twelve television channels, all gone dark
  tv: () => path("l", "M96 14L82 2M144 14l14-12") + path("f", "M24 14h192v94H24z") + [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => { const x = 31 + c * 46, y = 20 + r * 29; return path("g", `M${x} ${y}h40v24H${x}z`) + path("hl", `M${x + 13} ${y + 6}l14 12M${x + 27} ${y + 6}l-14 12`, ' stroke-width="2.5"'); })).join(""),
  // a parliament with somebody reading its post
  parliament: () => path("f", `M30 58h180v${GROUND - 58}H30zM24 50h192v8H24zM80 50l40-20 40 20zM100 32a20 20 0 0 1 40 0z`) + path("l", "M120 12V2M120 2h14v7h-14") + path("f", [84, 100, 116, 132, 148].map((x) => `M${x} 58h7v${GROUND - 58}h-7z`).join("")) + path("g", boxes([[38, 66, 12, 16], [58, 66, 12, 16], [170, 66, 12, 16], [190, 66, 12, 16], [38, 90, 12, 16], [58, 90, 12, 16], [170, 90, 12, 16], [190, 90, 12, 16]])) + path("h", boxes([[58, 66, 12, 16], [170, 66, 12, 16], [38, 90, 12, 16], [190, 90, 12, 16]])),
  // a medal, and an athlete's medical file for anybody to read
  medal: () => path("f", "M46 6h16l18 40H64zM94 6H78L60 46h16z") + path("f", "M70 44a30 30 0 1 0 .1 0z") + path("w", "M70 56l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z") + path("f", "M136 14h76v96h-76z") + path("l", "M148 28h30M148 36h20") + path("hl", "M148 54h52M148 64h52M148 74h38M148 94h52", ' stroke-width="3"') + path("h", "M190 22h12v5h5v8h-5v5h-12v-5h-5v-8h5z"),
  // a hired car with an aerial in the boot, caught in time
  car: () => path("f", "M18 78l14-4 18-24h48l22 24h14v28H18z") + path("g", "M42 72l13-16h16v16zM76 56h20l14 16H76z") + path("l", "M120 72l22-26M36 102a10 10 0 1 0 20 0M96 102a10 10 0 1 0 20 0") + path("f", "M46 92a10 10 0 1 0 .1 0zM106 92a10 10 0 1 0 .1 0z") + path("h", "M122 64h10v10h-10zM126 52h3v12h-3z") + path("hl", "M138 54c4 4 4 10 0 14M146 48c8 8 8 18 0 26", ' stroke-dasharray="4 4"') + path("f", `M186 30h46v${GROUND - 30}h-46z`) + path("w", boxes([[193, 38, 12, 10], [213, 38, 12, 10], [193, 56, 12, 10], [213, 74, 12, 10]])) + path("g", boxes([[213, 56, 12, 10], [193, 74, 12, 10]])) + path("okl", "M168 36v58", ' stroke-width="5"'),
  // the office across the street, used to reach the one they wanted
  neighbour: () => path("f", `M14 36h76v${GROUND - 36}H14zM150 16h76v${GROUND - 16}h-76z`) + path("g", boxes([[22, 46, 16, 14], [44, 46, 16, 14], [66, 46, 16, 14], [22, 70, 16, 14], [44, 70, 16, 14], [66, 70, 16, 14], [158, 26, 16, 14], [180, 26, 16, 14], [202, 26, 16, 14], [158, 50, 16, 14], [180, 50, 16, 14], [202, 50, 16, 14], [158, 74, 16, 14], [180, 74, 16, 14], [202, 74, 16, 14]])) + path("w", boxes([[22, 46, 16, 14], [202, 26, 16, 14], [202, 74, 16, 14]])) + path("h", boxes([[66, 46, 16, 14], [158, 50, 16, 14], [180, 50, 16, 14]])) + path("hl", "M100 46c5 5 5 13 0 18M110 40c9 9 9 21 0 30M120 34c13 13 13 29 0 42M134 54h12M141 48l6 6-6 6", ' stroke-width="2.5"'),
  // a warship in the yard, with a line left behind in the office
  warship: () => path("f", "M6 78h226l-22 28H30zM74 54h70v24H74zM88 36h38v18H88zM168 64h20v14h-20z") + path("l", "M106 36V8M92 18h28M98 12h16M188 68l24-8M4 112c10-5 18 4 28 0s18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0 18 4 28 0") + path("f", "M40 66h20v12H40z") + path("l", "M42 68l-20-8") + path("h", "M92 41h30v8H92z") + path("w", boxes([[82, 61, 7, 6], [96, 61, 7, 6], [124, 61, 7, 6]])),
  // malware asking a chatbot what to do next
  asks: () => path("f", "M96 12h126v42h-14l-10 12-2-12H96z") + path("l", "M108 25h72M108 33h94M108 41h50") + path("h", "M18 62h116v36H46l-14 12 2-12H18z") + path("x", "M30 74h48M30 82h74M30 90h30", ' stroke-width="3"') + path("f", "M150 78h72v30h-72z") + path("hl", "M160 88l8 5-8 5M174 99h22", ' stroke-width="2.5"'),
  // a vaccine, and somebody taking notes
  vial: () => path("f", "M42 18h34v10H42zM46 28h26v8l8 8v66H38V44l8-8z") + path("g", "M38 58h42v34H38z") + path("w", "M56 66h6v6h6v6h-6v6h-6v-6h-6v-6h6z") + path("f", "M104 54h70v16h-70zM96 48h8v28h-8zM84 58h12v8H84z") + path("l", "M174 62h16M190 62h26M118 54v8M130 54v8M142 54v8M154 54v8") + path("f", "M118 84h92v26h-92z") + path("hl", "M126 92h58M126 100h40M188 104l16-16", ' stroke-width="2.5"'),
  // a corridor with a camera above the door
  corridor: () => path("l", "M10 6l66 28M230 6l-66 28M10 116l66-22M230 116l-66-22") + path("f", "M76 34h88v60H76z") + path("g", "M100 46h40v48h-40z") + path("f", "M24 14l26 11-5 12-26-11z") + `<circle class="g" cx="47" cy="32" r="5"/>` + path("okl", "M54 34l56 40M50 40l22 66", ' stroke-dasharray="5 4"') + path("h", "M120 62a7 7 0 1 0 .1 0zM106 94c0-20 28-20 28 0z") + path("h", "M182 66a8 8 0 1 0 .1 0zM166 108c0-26 32-26 32 0z"),
  // a phone being emptied
  pocket: () => path("f", "M40 8h64a7 7 0 0 1 7 7v88a7 7 0 0 1-7 7H40a7 7 0 0 1-7-7V15a7 7 0 0 1 7-7z") + path("g", "M40 18h64v78H40z") + path("l", "M64 103h16") + path("h", boxes([[47, 26, 14, 14], [83, 26, 14, 14], [65, 48, 14, 14], [47, 70, 14, 14]])) + path("w", boxes([[65, 26, 14, 14], [83, 48, 14, 14]])) + path("g", boxes([[47, 48, 14, 14], [65, 70, 14, 14], [83, 70, 14, 14]])) + path("hl", "M118 58h38M147 49l9 9-9 9", ' stroke-width="3"') + path("f", "M170 30h52v58h-52z") + path("h", boxes([[178, 38, 14, 14], [200, 38, 14, 14], [178, 60, 14, 14], [200, 60, 14, 14]])),
  // an invitation to taste wine
  wine: () => path("f", "M42 10h16v28l12 14v58H30V52l12-14z") + path("h", "M30 66h40v26H30z") + path("x", "M38 75h24M38 83h16") + path("f", "M96 34h36c0 34-8 42-18 42s-18-8-18-42z") + path("h", "M99 52h30c-2 17-8 21-15 21s-13-4-15-21z") + path("l", "M114 76v32M100 110h28") + path("f", "M152 40h70v62h-70z") + path("l", "M164 54h46M172 64h30M168 74h38M178 84h18"),
  // a satellite, a dish, and somebody else listening to the same beam
  dish: () => path("f", "M108 12h22v18h-22zM80 14h24v14H80zM134 14h24v14h-24z") + path("l", "M88 14v14M96 14v14M142 14v14M150 14v14M119 30v8") + path("f", "M28 62a34 34 0 0 0 34 44zM40 98l-10 18h34l-10-14z") + path("l", "M42 86l20-14") + path("l", "M110 40L68 66", ' stroke-dasharray="4 4"') + path("hl", "M128 40l42 34", ' stroke-dasharray="4 4"') + path("h", "M202 62a34 34 0 0 1-34 44z") + path("f", "M190 98l10 18h-34l10-14z") + path("hl", "M188 86l-20-14"),
  // a network with no way in from the internet, until somebody carries it in
  airgap: () => path("f", boxes([[128, 14, 40, 28], [184, 14, 40, 28], [128, 66, 40, 28], [184, 66, 40, 28]])) + path("g", boxes([[132, 18, 32, 20], [188, 18, 32, 20], [132, 70, 32, 20], [188, 70, 32, 20]])) + path("l", "M168 28h16M148 42v24M204 42v24M168 80h16M168 42l16 24M184 42l-16 24") + path("h", boxes([[132, 18, 32, 20], [132, 70, 32, 20], [188, 70, 32, 20]])) + path("l", "M112 6v104", ' stroke-dasharray="7 6"') + path("h", "M18 48h38v22H18z") + path("f", "M56 52h16v14H56z") + path("l", "M61 57h5M61 61h5") + path("hl", "M64 40c14-22 38-26 56-14M110 18l11 8-12 6", ' stroke-width="3"'),
  // spies pulling the strings of other spies
  strings: () => path("f", "M78 8h84v12H78z") + path("h", "M108 2h24v24h-24z") + path("hl", "M86 20v30M154 20v30M120 26v24") + path("f", "M66 50h108v50H66zM54 100h132l8 12a3 3 0 0 1-3 4H49a3 3 0 0 1-3-4z") + path("g", "M72 56h96v38H72z") + path("l", "M120 62a7 7 0 1 0 .1 0zM106 94c0-20 28-20 28 0") + path("hl", "M178 74h30M200 67l8 7-8 7", ' stroke-width="2.5"') + path("f", "M212 60h22v28h-22z") + path("hl", "M217 68h12M217 74h12M217 80h8"),
  // an old web address, bought by somebody new
  forsale: () => laptop(path("l", "M76 42h88v12H76z") + path("h", "M80 46h42v4H80z") + path("l", "M80 66h46M80 73h34M80 80h40")) + path("l", "M168 30l22 14") + path("h", "M188 40l12-8h28v36h-28l-12-8z") + path("x", "M206 44h16M206 52h12", ' stroke-width="3"') + `<circle class="g" cx="197" cy="50" r="3"/>`,
  // one team hands its way in to another
  handover: () => path("l", "M46 40a12 12 0 1 0 .1 0zM22 104c0-44 48-44 48 0") + path("h", "M194 40a12 12 0 1 0 .1 0zM170 104c0-44 48-44 48 0z") + path("f", "M100 48a14 14 0 1 0 .1 0zM113 58h36v8h-6v8h-8v-8h-22z") + `<circle class="g" cx="100" cy="62" r="6"/>` + path("hl", "M96 92h48M135 84l9 8-9 8", ' stroke-width="3"'),
  // five infected computers, and only one that ever calls home
  leader: () => path("hl", "M44 34l40 22M44 90l40-22M100 34v14M100 90v-14", ' stroke-dasharray="4 4"') + path("f", boxes([[14, 14, 36, 26], [14, 80, 36, 26], [82, 8, 36, 26], [82, 86, 36, 26], [82, 46, 36, 30]])) + path("g", boxes([[18, 18, 28, 18], [18, 84, 28, 18], [86, 12, 28, 18], [86, 90, 28, 18]])) + path("h", boxes([[86, 50, 28, 22], [22, 22, 6, 6], [22, 88, 6, 6], [90, 16, 6, 6], [90, 94, 6, 6]])) + path("hl", "M122 61h50M163 52l9 9-9 9", ' stroke-width="3"') + path("l", "M204 36a25 25 0 1 0 .1 0zM179 61h50M204 36c-16 14-16 36 0 50M204 36c16 14 16 36 0 50"),
  // a computer that shares its disks with a stranger
  remote: () => path("f", "M18 34h78v50H18zM8 84h98l7 12H1z") + path("g", "M24 40h66v38H24z") + path("w", boxes([[30, 46, 14, 11], [50, 46, 14, 11], [70, 46, 14, 11]])) + path("h", boxes([[30, 62, 14, 11], [50, 62, 14, 11]])) + path("hl", "M112 50h30M133 42l9 8-9 8M112 70h30M133 62l9 8-9 8", ' stroke-width="3"') + path("f", "M150 34h72v50h-72zM141 84h90l6 12H135z") + path("g", "M156 40h60v38h-60z") + path("h", boxes([[162, 46, 14, 11], [180, 46, 14, 11], [198, 46, 14, 11], [162, 62, 14, 11], [180, 62, 14, 11]])),
  // a hotel, with a guest's computer on its wifi
  hotel: () => path("f", `M30 22h96v${GROUND - 22}H30zM22 16h112v6H22zM60 2h36v14H60z`) + path("w", "M70 5h4v3h8V5h4v8h-4v-2h-8v2h-4z") + path("g", boxes([0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => [38 + c * 21, 30 + r * 21, 13, 13])))) + path("w", boxes([[38, 30, 13, 13], [80, 51, 13, 13], [101, 72, 13, 13]])) + path("h", boxes([[80, 30, 13, 13], [38, 72, 13, 13]])) + path("f", `M66 94h24v${GROUND - 94}H66z`) + path("hl", "M142 60c6 6 6 14 0 20M152 53c10 10 10 24 0 34") + path("f", "M172 60h52v36h-52zM164 96h68l5 8h-78z") + path("g", "M177 65h42v26h-42z") + path("h", "M185 72h26v12h-26z"),
  // malware that is caught, changed and sent out again
  mends: () => path("h", "M44 38h32v40H44z") + path("x", "M50 50l20 16M70 50L50 66", ' stroke-width="3"') + path("ok", "M120 34l20 7v14c0 14-9 21-20 27-11-6-20-13-20-27V41z") + path("okl", "M111 56l7 7 13-14", ' stroke-width="3"') + path("h", "M164 38h32v40h-32z") + path("x", "M172 48h16v20h-16zM168 58h24", ' stroke-width="3"') + path("hl", "M180 88c-8 26-112 26-120 0M52 98l8-12 11 9", ' stroke-width="3"') + path("hl", "M60 28c10-24 110-24 120 0M188 18l-8 12-11-9", ' stroke-width="3"'),
  // a mask in front of a ransom note
  mask: () => path("f", "M136 14h78v88h-78z") + path("l", "M150 34h50M150 48h40M150 62h50M150 76h30") + path("w", "M150 84h22v8h-22z") + path("h", "M26 34c26 12 58 12 84 0 6 36-10 66-42 74-32-8-48-38-42-74z") + path("x", "M42 56c8-8 18-8 24 0-6 6-18 6-24 0zM72 56c6-8 16-8 24 0-6 6-18 6-24 0zM52 82c10 8 22 8 32 0", ' stroke-width="2.5"') + path("hl", "M112 40l22-8"),
  // the old phone game, with the snake drawn in red
  snake: () => laptop("") + path("l", "M74 34h92M74 46h92M74 58h92M74 70h92", ' opacity=".35"') + path("h", boxes([[78, 62, 9, 9], [89, 62, 9, 9], [100, 62, 9, 9], [100, 51, 9, 9], [100, 40, 9, 9], [111, 40, 9, 9], [122, 40, 9, 9], [133, 40, 9, 9]])) + path("w", "M152 40h9v9h-9z"),
  // a chip, with its pins, copied
  chip: () => path("f", "M52 30h72v72H52z") + path("g", "M66 44h44v44H66z") + path("l", [40, 53, 66, 79, 92].map((y) => `M38 ${y}h14M124 ${y}h14`).join("") + [62, 75, 88, 101, 114].map((x) => `M${x} 16v14M${x} 102v14`).join("")) + path("w", "M74 52h10v10H74z") + path("l", "M90 56h14M74 72h30M74 80h20") + path("hl", "M148 66h28M168 57l9 9-9 9", ' stroke-width="3"') + path("f", "M186 44h38v44h-38z") + path("h", "M194 52h22v28h-22z") + path("x", "M200 60h10M200 68h10", ' stroke-width="2.5"'),
  // a phone that tells somebody where it is
  followed: () => path("f", "M30 8h64c4 0 7 3 7 7v94c0 4-3 7-7 7H30c-4 0-7-3-7-7V15c0-4 3-7 7-7z") + path("g", "M31 18h62v80H31z") + path("l", "M31 44l62-12M31 76l62-16M52 18l10 80M54 108h16") + path("h", "M70 34c9 0 14 6 14 14 0 10-14 24-14 24S56 58 56 48c0-8 5-14 14-14z") + path("g", "M70 43a5 5 0 1 0 .1 0z") + path("hl", "M112 58h20M126 50l8 8-8 8", ' stroke-width="3"') + path("f", "M146 58c18-26 56-26 74 0-18 26-56 26-74 0z") + path("h", "M183 44a14 14 0 1 0 .1 0z") + path("x", "M183 53a5 5 0 1 0 .1 0z", ' stroke-width="3"'),
  // one person behind four polite faces
  personas: () => [[20, 0], [62, 1], [104, 2], [146, 3]].map(([x, i]) => path("f", `M${x} 14h34v44h-34z`) + path(i === 1 ? "h" : "p", `M${x + 17} 22a7 7 0 1 0 .1 0zM${x + 6} 50c0-14 22-14 22 0z`)).join("") + path("l", "M37 58v14M79 58v14M121 58v14M163 58v14M37 72h126M100 72v10") + path("h", `M100 84a8 8 0 1 0 .1 0zM82 ${GROUND}c0-20 36-20 36 0z`) + path("f", "M192 62h34v54h-34z") + path("l", "M198 74h22M198 84h22M198 94h14") + path("hl", `M126 106h54M172 98l8 8-8 8`),
  // a microphone, and nobody to talk to
  podcast: () => path("f", "M66 12c12 0 18 8 18 18v26c0 10-6 18-18 18s-18-8-18-18V30c0-10 6-18 18-18z") + path("l", "M49 32h34M49 42h34M49 52h34M36 50c0 22 12 36 30 36s30-14 30-36M66 86v22M44 110h44") + path("hl", "M108 40v14M116 32v30M124 42v10M132 26v42M140 38v18M148 44v6", ' stroke-width="4"') + path("f", "M166 34h54v60h-54z") + path("h", "M176 46h34v12h-34z") + path("l", "M176 70h34M176 80h22"),
  // a ballot box, with letters taken out at the side
  ballot: () => path("f", `M40 52h92v${GROUND - 52}H40zM32 42h108v10H32z`) + path("g", "M66 45h40v4H66z") + path("f", "M68 14h36v31H68z") + path("okl", "M76 28l7 7 13-15", ' stroke-width="3"') + path("l", "M54 72h64M54 84h64M54 96h40") + path("hl", "M144 84h24M160 76l8 8-8 8", ' stroke-width="3"') + path("f", "M178 62h48v36h-48z") + path("h", "M178 62h48l-24 20z") + path("l", "M178 98l18-20M226 98l-18-20"),
  // two cups on a table, and one empty chair
  cafe: () => path("f", "M70 64h100v7H70z") + path("l", `M120 71v${GROUND - 71}M98 ${GROUND}h44`) + path("p", `M40 44a9 9 0 1 0 .1 0zM22 ${GROUND}c0-46 36-46 36 0z`) + path("w", "M88 50h16v14H88z") + path("l", "M104 53h5v7h-5M92 45c0-5 6-5 6-10M136 50h16v14h-16zM152 53h5v7h-5") + path("hl", "M200 44a9 9 0 1 0 .1 0zM182 116c0-46 36-46 36 0", ' stroke-dasharray="5 4" stroke-width="2.5"') + path("h", "M196 80h9v9h-9z"),
  // a home, and the phone of somebody in the family
  family: () => path("f", `M24 50l52-38 52 38v${GROUND - 50}H24z`) + path("l", "M14 57l62-46 62 46") + path("p", `M46 74a7 7 0 1 0 .1 0zM34 ${GROUND}c0-30 24-30 24 0zM76 66a8 8 0 1 0 .1 0zM62 ${GROUND}c0-38 28-38 28 0zM106 82a6 6 0 1 0 .1 0zM96 ${GROUND}c0-24 20-24 20 0z`) + path("hl", "M178 62h-42M144 54l-8 8 8 8", ' stroke-width="3"') + path("f", "M186 26h36c3 0 5 2 5 5v78c0 3-2 5-5 5h-36c-3 0-5-2-5-5V31c0-3 2-5 5-5z") + path("g", "M187 36h34v62h-34z") + path("h", "M191 44h24v14h-18l-6 6z") + path("w", "M197 72h20v12h-20z"),
  // blood tests, waiting in a rack
  tubes: () => path("f", "M24 78h138v12H24zM24 100h138v16H24z") + path("l", "M30 90v10M156 90v10") + [34, 60, 86, 112, 138].map((x, i) => path("g", `M${x} 34h14v64a7 7 0 0 1-14 0z`) + path("h", `M${x} ${58 + (i % 2) * 8}h14v${40 - (i % 2) * 8}a7 7 0 0 1-14 0z`) + path("f", `M${x - 2} 26h18v10h-18z`)).join("") + path("f", "M24 78h138v12H24z")
    + path("l", "M200 32a24 24 0 1 0 .1 0z") + path("hl", "M200 40v16l12 8", ' stroke-width="3"') + path("l", "M184 94h32M184 102h22"),
  // a crate with two bottles left, and an empty glass
  beer: () => path("f", "M20 70h112v46H20z") + path("l", "M20 84h112M57 70v46M95 70v46") + [30, 105].map((x) => path("f", `M${x + 4} 22h8v14l5 9v25h-18V45l5-9z`) + path("w", `M${x} 50h16v14H${x}z`)).join("") + path("hl", "M62 40l22 22M84 40L62 62", ' stroke-width="3"')
    + path("f", "M164 40h40v76h-40z") + path("g", "M169 46h30v64h-30z") + path("f", "M204 56h10a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-10v-8h6a4 4 0 0 0 4-4V68a4 4 0 0 0-4-4h-6z") + path("hl", "M169 102h30", ' stroke-dasharray="4 4"'),
  // lorries behind a locked gate
  parked: () => [[18, 40], [92, 40]].map(([x, y]) => path("f", `M${x} ${y}h40v56H${x}zM${x + 40} ${y + 18}h15l9 13v25h-24z`) + path("g", `M${x + 44} ${y + 22}h9l6 9h-15z`) + [x + 12, x + 50].map((c) => `<circle class="f" cx="${c}" cy="104" r="8"/><circle class="g" cx="${c}" cy="104" r="3"/>`).join("")).join("")
    + path("l", `M10 ${GROUND}V60M230 ${GROUND}V60M10 66h220M10 90h220M30 66v50M50 66v50M70 66v50M90 66v50M110 66v50M140 66v50M160 66v50M180 66v50M200 66v50`) + path("hl", "M118 76v-7a7 7 0 0 1 14 0v7", ' stroke-width="3"') + path("h", "M114 76h22v18h-22z") + path("x", "M125 82v6", ' stroke-width="3"'),
  // a cinema that can't sell a ticket
  cinema: () => path("f", "M22 12h136v66H22z") + path("g", "M29 18h122v54H29z") + path("w", "M80 34l24 11-24 11z") + [0, 1, 2, 3, 4, 5].map((i) => path("p", `M${36 + i * 22} 88a7 7 0 1 0 .1 0zM${25 + i * 22} ${GROUND}c0-18 22-18 22 0z`)).join("")
    + path("h", "M176 40h50v12a7 7 0 0 0 0 14v12h-50V66a7 7 0 0 0 0-14z") + path("x", "M186 52l14 14M200 52l-14 14M210 46v26", ' stroke-width="2.5"'),
  // a small camera, locking the servers on its own
  webcam: () => path("f", "M30 88h44l6 10v18H24V98z") + path("l", "M52 88V76") + path("f", "M52 20a28 28 0 1 0 .1 0z") + path("g", "M52 30a18 18 0 1 0 .1 0z") + path("h", "M52 38a10 10 0 1 0 .1 0z") + path("hl", "M92 48h40M124 40l8 8-8 8M92 70h40M124 62l8 8-8 8", ' stroke-width="3"')
    + path("f", `M148 18h72v${GROUND - 18}h-72z`) + [0, 1, 2].map((i) => path("g", `M155 ${26 + i * 29}h58v22h-58z`) + path("hl", `M179 ${36 + i * 29}v-3a5 5 0 0 1 10 0v3`, ' stroke-width="2.5"') + path("h", `M175 ${36 + i * 29}h18v9h-18z`)).join(""),
  // under an hour, from the first sign-in to locked files
  stopwatch: () => path("f", "M82 4h16v10H82zM90 14a48 48 0 1 0 .1 0z") + path("g", "M90 22a40 40 0 1 0 .1 0z") + path("h", "M90 62V24a38 38 0 1 1-19 5.1z") + path("l", "M90 24v6M128 62h-6M90 100v-6M52 62h6") + path("x", "M90 62L71 30", ' stroke-width="3"')
    + path("hl", "M150 62h26M168 54l8 8-8 8", ' stroke-width="3"') + path("f", "M186 40h38v44h-38z") + path("hl", "M198 60v-5a7 7 0 0 1 14 0v5", ' stroke-width="3"') + path("h", "M194 60h22v16h-22z"),
  // every screen in the office with the same picture on it
  bowtie: () => [[14, 20], [90, 20], [166, 20]].map(([x, y]) => path("f", `M${x} ${y}h62v46H${x}zM${x + 25} ${y + 46}h12v12h-12zM${x + 14} ${y + 58}h34v5H${x + 14}z`) + path("g", `M${x + 4} ${y + 4}h54v38h-54z`) + path("h", `M${x + 14} ${y + 13}l14 7v6l-14 7zM${x + 48} ${y + 13}l-14 7v6l14 7zM${x + 28} ${y + 19}h6v8h-6z`)).join("")
    + path("l", "M45 90v12h152V90M121 102v14"),
  // a gang's own messages, out in the open
  spill: () => path("f", `M20 16h62v${GROUND - 16}H20z`) + path("g", boxes([0, 1, 2, 3, 4].map((i) => [26, 23 + i * 18, 50, 12]))) + path("h", "M26 59h50v12H26z") + path("hl", "M84 65h26M102 57l8 8-8 8", ' stroke-width="3"')
    + path("f", "M122 14h64v24h-44l-10 9v-9h-10zM150 52h68v24h-10v9l-10-9h-48zM122 88h56v20h-56z") + path("l", "M130 22h46M130 30h30M158 60h50M158 68h34M130 95h38M130 101h22"),
  // a political party's speaker, and the letters that were taken
  lectern: () => path("p", "M74 14a13 13 0 1 0 .1 0zM48 62c0-28 52-28 52 0z") + path("f", `M34 60h80l-8 16H42zM46 76h56v${GROUND - 76}H46z`) + path("l", "M66 60l-8-18M82 60l8-18M56 90h36M56 98h24") + path("hl", "M124 66h30M146 58l8 8-8 8", ' stroke-width="3"')
    + path("f", "M166 30h46v60h-46z") + path("h", "M174 40h30v7h-30z") + path("l", "M174 54h30M174 62h30M174 70h20") + path("f", "M176 86h46v22h-46z") + path("h", "M182 92h34v10h-34z"),
  // one computer that holds many, and a disk read from the outside
  virtual: () => path("f", `M24 14h112v${GROUND - 14}H24z`) + [0, 1, 2].map((i) => path("f", `M32 ${22 + i * 31}h96v25H32z`) + path("g", `M37 ${27 + i * 31}h28v15H37z`) + path("l", `M74 ${31 + i * 31}h44M74 ${38 + i * 31}h28`)).join("") + path("h", "M37 58h28v15H37z") + path("hl", "M32 53h96v25H32zM138 65h30M160 57l8 8-8 8", ' stroke-width="3"')
    + path("f", "M176 46c0-10 46-10 46 0v44c0 10-46 10-46 0z") + path("l", "M176 46c0 10 46 10 46 0") + path("h", "M192 66a7 7 0 1 1 6 9v3h18v6h-4v5h-5v-5h-9a7 7 0 0 1-6-18z"),
  // the takings, and somebody who gets none
  skim: () => path("h", "M56 26a13 13 0 1 0 .1 0zM30 82c0-34 52-34 52 0z") + path("f", "M14 82h84v34H14z") + [0, 1, 2, 3].map((i) => path("h", `M24 ${107 - i * 7}c0 4 26 4 26 0v5c0 4-26 4-26 0z`)).join("") + [0, 1].map((i) => path("h", `M60 ${107 - i * 7}c0 4 26 4 26 0v5c0 4-26 4-26 0z`)).join("")
    + path("l", "M108 74h34", ' stroke-dasharray="5 5"') + path("hl", "M118 66l14 16M132 66l-14 16", ' stroke-width="3"') + path("p", "M184 26a13 13 0 1 0 .1 0zM158 82c0-34 52-34 52 0z") + path("f", "M142 82h84v34h-84z") + path("l", "M154 107h60") + path("q", "M179 96c0-7 10-7 10 0 0 4-5 4-5 8"),
  unknown: () => path("l", "M120 18a46 46 0 1 0 .1 0z", ' stroke-dasharray="5 7"') + path("q", "M106 52c0-19 29-19 29 0 0 12-14 12-14 25M121 87v1", ' stroke-width="5"')
};

const scene = (inside) => `<svg class="scene" viewBox="0 0 240 118" aria-hidden="true" focusable="false">${path("l ground", `M0 ${GROUND}h240`)}${inside}</svg>`;

export const WAYS_IN = Object.keys(wayIn);
export const OUTCOMES = Object.keys(outcome);
const screens = (state) => control(state === "reached" ? "watched" : state);
const drawings = { in: (kind) => wayIn[kind](), office, control, panel, screens, data, end: (kind) => outcome[kind]() };
export const sceneFor = (place, kind) => scene(drawings[place](kind));
