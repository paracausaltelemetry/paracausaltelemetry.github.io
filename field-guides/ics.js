// The two drawings in the industrial guide that can be worked: the levels of a
// plant, and a small made-up controller to talk to. guide-page.js loads this
// only when a guide has one of them. Both are complete without scripts.
import { PUMP, START, TANK, plain, settles, talk } from "./modbus.js?v=fg21";

// The stack of levels: pick a way through it, and it is drawn on the board, a
// line from box to box, with its steps beside it. The page without scripts has
// the board, and every way as a list.
const SVG = "http://www.w3.org/2000/svg";
export const initLevels = (body) => {
  for (const [place, figure] of [...body.querySelectorAll("[data-guide-levels]")].entries()) {
    const board = figure.querySelector(".lv-board");
    const boxes = new Map([...board.querySelectorAll("[data-box]")].map((box) => [box.dataset.box, box]));
    const ways = [...figure.querySelectorAll(".lv-way")];
    const drawing = document.createElementNS(SVG, "svg");
    drawing.setAttribute("class", "lv-lines");
    drawing.setAttribute("aria-hidden", "true");
    const head = `lv-head-${place}`;
    drawing.innerHTML = `<defs><marker id="${head}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>`;
    board.prepend(drawing);
    let steps = [];

    // a leg that passes whole levels goes down a gap between their boxes, so it
    // is never taken for a visit to them, and not one another leg is using
    const gapBetween = (y1, y2, near, frame, taken) => {
      const [high, low] = [Math.min(y1, y2), Math.max(y1, y2)];
      const passed = [...boxes.values()].map((box) => box.getBoundingClientRect())
        .map((box) => ({ left: box.left - frame.left, right: box.right - frame.left, top: box.top - frame.top, bottom: box.bottom - frame.top }))
        .filter((box) => box.top > high && box.bottom < low);
      if (!passed.length) return null;
      const gaps = passed.map((box) => box.right).map((right) => {
        const next = Math.min(...passed.map((box) => box.left).filter((left) => left > right));
        return (right + next) / 2;
      }).filter((x) => Number.isFinite(x) && passed.every((box) => x < box.left || x > box.right));
      if (!gaps.length) return null;
      const cost = (x) => Math.abs(x - near) + (taken.some((one) => Math.abs(one.x - x) < 4 && one.high < low && one.low > high) ? 1e4 : 0);
      const x = gaps.reduce((best, one) => (cost(one) < cost(best) ? one : best));
      taken.push({ x, high, low });
      return { x, top: Math.min(...passed.map((box) => box.top)), bottom: Math.max(...passed.map((box) => box.bottom)) };
    };

    // from the edge of one box to the edge of the next, bending only up and down
    const draw = () => {
      drawing.querySelectorAll(".lv-leg").forEach((leg) => leg.remove());
      const frame = board.getBoundingClientRect();
      if (!frame.width) return;
      const at = steps.map((step) => {
        const box = boxes.get(step.dataset.box).getBoundingClientRect();
        return { left: box.left - frame.left, right: box.right - frame.left, top: box.top - frame.top, bottom: box.bottom - frame.top, x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2 };
      });
      const taken = [];
      at.slice(1).forEach((to, index) => {
        const from = at[index];
        const level = Math.abs(to.y - from.y) < 4;
        const down = to.y > from.y;
        const x1 = level ? (to.x > from.x ? from.right : from.left) : from.x;
        const x2 = level ? (to.x > from.x ? to.left - 3 : to.right + 3) : to.x;
        const y1 = level ? from.y : down ? from.bottom : from.top;
        const y2 = level ? to.y : down ? to.top - 3 : to.bottom + 3;
        const bend = level ? 0 : (y2 - y1) / 2;
        const gap = level ? null : gapBetween(y1, y2, (x1 + x2) / 2, frame, taken);
        const curve = (ax, ay, bx, by) => `C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`;
        const near = gap && (down ? gap.top : gap.bottom);
        const far = gap && (down ? gap.bottom : gap.top);
        const leg = document.createElementNS(SVG, "path");
        leg.setAttribute("class", "lv-leg");
        leg.setAttribute("d", gap ? `M${x1} ${y1}${curve(x1, y1, gap.x, near)}V${far}${curve(gap.x, far, x2, y2)}` : `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`);
        leg.setAttribute("pathLength", "1");
        leg.setAttribute("marker-end", `url(#${head})`);
        leg.style.setProperty("--i", index);
        drawing.append(leg);
      });
    };

    const pick = (chosen) => {
      figure.dataset.tone = chosen.dataset.tone;
      figure.classList.remove("is-settled");
      board.querySelectorAll(".lv-number").forEach((number) => number.remove());
      boxes.forEach((box) => box.classList.remove("is-on"));
      ways.forEach((way) => { way.hidden = way !== chosen; });
      buttons.forEach((button, way) => button.setAttribute("aria-pressed", String(way === chosen)));
      steps = [...chosen.querySelectorAll("li")];
      steps.forEach((step, index) => {
        const box = boxes.get(step.dataset.box);
        const number = document.createElement("b");
        number.className = "lv-number";
        number.textContent = index + 1;
        box.classList.add("is-on");
        box.append(number);
      });
      draw();
    };

    const picker = document.createElement("div");
    picker.className = "lv-picker";
    const buttons = new Map();
    for (const [tone, label] of [["way", "How it should go"], ["attack", "How it went wrong"]]) {
      const group = ways.filter((way) => way.dataset.tone === tone);
      if (!group.length) continue;
      const row = document.createElement("div");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", label);
      const name = document.createElement("span");
      name.textContent = label;
      name.setAttribute("aria-hidden", "true");
      row.append(name, ...group.map((way) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = way.querySelector(".lv-title").textContent;
        button.addEventListener("click", () => pick(way));
        buttons.set(way, button);
        return button;
      }));
      picker.append(row);
    }
    figure.prepend(picker);

    // pointing at a step finds its box, and the other way round
    const mark = (event, on) => {
      const id = event.target.closest?.("[data-box]")?.dataset.box;
      if (!id || !boxes.get(id).classList.contains("is-on")) return;
      boxes.get(id).classList.toggle("is-now", on);
      steps.find((step) => step.dataset.box === id)?.classList.toggle("is-now", on);
    };
    figure.addEventListener("pointerover", (event) => mark(event, true));
    figure.addEventListener("pointerout", (event) => mark(event, false));

    figure.classList.add("is-live");
    pick(ways[0]);
    let width = board.clientWidth;
    new ResizeObserver(() => {
      if (board.clientWidth === width && drawing.querySelector(".lv-leg")) return;
      width = board.clientWidth;
      figure.classList.add("is-settled"); // no drawing-in when only the size changed
      draw();
    }).observe(board);
  }
};

/* ---------- a controller to talk to ---------- */
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

// The pump on the left lifts water into the tank, and a pipe at the bottom lets it out.
const PLANT = `<svg class="mb-plant" viewBox="0 0 320 218" role="img" aria-label="A pump fills a tank">
  <path class="mb-pipe" d="M8 168H52M86 150V22H206V44"/>
  <path class="mb-flow" data-flow d="M8 168H52M86 150V22H206V44"/>
  <path class="mb-pipe" d="M278 176H314"/>
  <path class="mb-flow" data-drain d="M278 176H314"/>
  <rect class="mb-water" data-water x="142" y="58" width="136" height="130"/>
  <path class="mb-tank" d="M142 46V188H278V46"/>
  <path class="mb-mark" d="M142 58H278"/>
  <g class="mb-pump"><circle cx="78" cy="168" r="26"/><path data-blades d="M78 168m-14 0h28M78 154v28"/></g>
  <text x="78" y="213" text-anchor="middle" data-speed></text>
  <text x="210" y="213" text-anchor="middle" data-level></text>
  <text class="mb-alarm" x="210" y="86" text-anchor="middle" data-alarm></text>
</svg>`;

export const initModbus = (body) => {
  for (const figure of body.querySelectorAll("[data-guide-modbus]")) {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const rows = Object.fromEntries([...figure.querySelectorAll("[data-row]")].map((row) => [row.dataset.row, row]));
    let registers = { ...START };
    let level = settles(registers[PUMP]);
    let id = 42;

    const work = make("div", "mb-work");
    const drawing = make("div", "mb-drawing");
    drawing.innerHTML = PLANT;
    const find = (name) => drawing.querySelector(`[data-${name}]`);
    const said = make("p", "mb-said");
    said.setAttribute("aria-live", "polite");

    const show = (parts, row) => {
      const strip = row.querySelector(".mb-parts");
      strip.replaceChildren(...parts.map((item) => {
        const box = make("span", "mb-part");
        if (item.kind) box.dataset.kind = item.kind;
        box.append(make("code", null, item.hex), make("small", null, item.says));
        return box;
      }));
      strip.setAttribute("aria-label", `${plain(parts)}: ${parts.map((item) => item.says).join(", ")}`);
    };
    const send = (register, value = null) => {
      id = (id + 1) % 65536;
      registers[TANK] = Math.min(100, Math.floor(level));
      const turn = talk({ id, register, value, registers });
      registers = turn.registers;
      show(turn.question, rows.question);
      show(turn.answer, rows.answer);
      if (turn.refused) said.textContent = `There is no register ${register}, so the controller refuses. Many of these in a row are somebody guessing.`;
      else if (value === null) said.textContent = `The controller says ${registers[register]}. Nothing in the message says that it means a ${register === TANK ? "level" : "speed"}, or a per cent.`;
      else {
        said.textContent = `The pump now runs at ${value} per cent.${settles(value) > 100 ? " That is too fast, and the tank will overflow." : ""} The controller did not ask who you are.`;
        run();
      }
    };

    // ---- the plant itself: the level creeps to where the pump leaves it
    let last = 0, turn = 0, frame = 0, seen = false;
    const paint = () => {
      const speed = registers[PUMP];
      const shown = Math.min(100, level);
      find("water").setAttribute("y", String(188 - shown * 1.3));
      find("water").setAttribute("height", String(shown * 1.3));
      find("speed").textContent = `Pump ${speed}%`;
      find("level").textContent = `Tank ${Math.floor(shown)}%`;
      find("alarm").textContent = level >= 100 ? "Overflowing" : level >= 90 ? "Nearly full" : "";
      drawing.classList.toggle("is-over", level >= 100);
      find("blades").setAttribute("transform", `rotate(${turn} 78 168)`);
      find("flow").style.strokeDashoffset = String(-turn / 6);
      find("flow").style.opacity = speed ? "1" : "0";
      find("drain").style.strokeDashoffset = String(-turn / 6);
      find("drain").style.opacity = level > 1 ? "1" : "0";
    };
    const step = (now) => {
      const gone = Math.min(0.05, (now - last) / 1000);
      last = now;
      const goal = settles(registers[PUMP]);
      level += (goal - level) * Math.min(1, gone / 2.5);
      if (Math.abs(goal - level) < 0.05) level = goal;
      turn = (turn + registers[PUMP] * gone * 5) % 2160;
      paint();
      frame = seen && !still.matches ? requestAnimationFrame(step) : 0;
    };
    const run = () => {
      if (still.matches) { level = settles(registers[PUMP]); paint(); return; }
      if (!frame && seen) { last = performance.now(); frame = requestAnimationFrame(step); }
    };

    // ---- what the reader can do
    const button = (text, register) => {
      const node = make("button", null, text);
      node.type = "button";
      node.addEventListener("click", () => send(register));
      return node;
    };
    const asks = make("div", "mb-asks");
    asks.append(button("Read the tank level", TANK), button("Read the pump speed", PUMP), button("Read register 900", 900));
    const slide = make("label", "mb-slide");
    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "100";
    range.value = String(registers[PUMP]);
    range.addEventListener("input", () => send(PUMP, Number(range.value)));
    slide.append(make("span", null, "Set the pump speed"), range);
    const controls = make("div", "mb-controls");
    controls.append(asks, slide, said);
    work.append(drawing, controls);
    figure.prepend(work);
    figure.classList.add("is-live");
    send(TANK);
    paint();
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(drawing);
  }
};
