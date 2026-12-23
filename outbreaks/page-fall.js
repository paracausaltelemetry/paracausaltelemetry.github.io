// Cascade let loose on the page around it: every letter in view drops to the
// bottom of the window. The letters are drawn on a canvas over the page, which
// only hides its own text, so nothing about the page itself changes.
const HIDE = "ob-fallen";
const MOST = 2400; // letters

const collect = () => {
  const letters = [];
  const styles = new Map();
  const measure = document.createElement("canvas").getContext("2d");
  const range = document.createRange();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const walker = document.createTreeWalker(document.querySelector(".page-shell"), NodeFilter.SHOW_TEXT);
  while (walker.nextNode() && letters.length < MOST) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!node.data.trim() || !parent.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) || parent.closest("script, style, .visually-hidden, select")) continue;
    if (!styles.has(parent)) {
      const css = getComputedStyle(parent);
      const font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      measure.font = font;
      styles.set(parent, { font, colour: css.color, upper: css.textTransform === "uppercase", rise: measure.measureText("x").fontBoundingBoxAscent, size: parseFloat(css.fontSize) });
    }
    const style = styles.get(parent);
    for (let i = 0; i < node.length; i++) {
      const ch = node.data[i];
      if (!ch.trim()) continue;
      range.setStart(node, i); range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > height || box.left < 0 || box.right > width) continue;
      letters.push({ ch: style.upper ? ch.toUpperCase() : ch, style, x: box.left, home: box.top + style.rise, y: box.top + style.rise, speed: 0, wait: 0 });
      if (letters.length >= MOST) break;
    }
  }
  return letters;
};

// Returns a function that puts everything back.
export const letLoose = ({ random = Math.random, done }) => {
  const letters = collect();
  const canvas = document.createElement("canvas");
  canvas.className = "ob-fall";
  canvas.setAttribute("aria-hidden", "true");
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  const pen = canvas.getContext("2d");
  pen.scale(ratio, ratio);
  document.body.append(canvas);
  document.body.classList.add(HIDE);

  // Lowest letters land first, so the heap builds from the bottom.
  const heap = new Float32Array(Math.ceil(window.innerWidth / 9) + 1);
  for (const letter of letters) letter.wait = 0.4 + 7 * random() ** 0.6 * (0.55 + 0.45 * (1 - letter.home / window.innerHeight));
  for (const letter of [...letters].sort((a, b) => a.wait - b.wait)) {
    const column = Math.max(0, Math.floor(letter.x / 9));
    letter.to = Math.max(letter.home, window.innerHeight - 6 - heap[column]);
    heap[column] += letter.style.size * 0.62;
  }

  let last = performance.now(); let back = 0; let frame = 0; let restoring = false;
  const draw = () => {
    pen.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let style = null;
    for (const letter of letters) {
      if (letter.style !== style) { style = letter.style; pen.font = style.font; pen.fillStyle = style.colour; }
      pen.fillText(letter.ch, letter.x, letter.y);
    }
  };
  const tidy = () => { cancelAnimationFrame(frame); canvas.remove(); document.body.classList.remove(HIDE); done?.(); };
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let moving = false;
    if (restoring) {
      back += dt / 0.7;
      const ease = 1 - (1 - Math.min(1, back)) ** 3;
      for (const letter of letters) letter.y = letter.from + (letter.home - letter.from) * ease;
      moving = back < 1;
      if (!moving) { tidy(); return; }
    } else {
      for (const letter of letters) {
        if (letter.y >= letter.to) continue;
        moving = true;
        letter.wait -= dt;
        if (letter.wait > 0) continue;
        letter.speed += 1500 * dt;
        letter.y = Math.min(letter.to, letter.y + letter.speed * dt);
      }
    }
    draw();
    if (moving) frame = requestAnimationFrame(step);
  };
  draw();
  frame = requestAnimationFrame(step);

  return (at = "") => {
    if (at === "now") { tidy(); return; }
    if (restoring) return;
    restoring = true;
    for (const letter of letters) letter.from = letter.y;
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
};
