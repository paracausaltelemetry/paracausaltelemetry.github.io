// The small night-time drawings on a threat actor's timeline. Every event uses
// the same four places, so two attacks can be compared at a glance: the way in,
// the office network, the control network and what happened. The control network
// is a grid operator's wall diagram, the same with only the operators' screens
// taken over (screens), or a cabinet where they went straight to a controller
// (panel). Colours and
// movement are in threat-actors/dossier.css.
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
  unknown: () => path("l", "M120 18a46 46 0 1 0 .1 0z", ' stroke-dasharray="5 7"') + path("q", "M106 52c0-19 29-19 29 0 0 12-14 12-14 25M121 87v1", ' stroke-width="5"')
};

const scene = (inside) => `<svg class="scene" viewBox="0 0 240 118" aria-hidden="true" focusable="false">${path("l ground", `M0 ${GROUND}h240`)}${inside}</svg>`;

export const WAYS_IN = Object.keys(wayIn);
export const OUTCOMES = Object.keys(outcome);
const screens = (state) => control(state === "reached" ? "watched" : state);
const drawings = { in: (kind) => wayIn[kind](), office, control, panel, screens, end: (kind) => outcome[kind]() };
export const sceneFor = (place, kind) => scene(drawings[place](kind));
