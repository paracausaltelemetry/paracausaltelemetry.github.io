/*
 * The walk-through on an Observer attack page: who takes part, an arrow for
 * each step, and what that step leaves in the logs. The drawing is a list of
 * buttons, so it works with a keyboard and reads in order. Everything is built
 * from observer/content/attacks/.
 */

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

const icon = (paths) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = paths;
  return svg;
};

// "Domain controller" reads "domain controller" inside a sentence; "SQL server" stays as it is.
const inside = (name) => /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

const renderLog = ({ record, phrase, fields }, place, then) => {
  const box = el("div", "walk-log");
  box.append(el("p", "walk-log-head", `${record}, ${phrase || `on the ${inside(place)}`}`));
  const list = el("dl");
  for (const { name, value, why } of fields) {
    const row = el("div", why ? "is-telling" : "");
    // A long name such as requestParameters.userName breaks after a dot.
    const term = el("dt");
    name.split(/(?<=\.)/).forEach((part, index) => term.append(...(index ? [el("wbr"), part] : [part])));
    row.append(term, el("dd", null, value));
    if (why) row.append(el("dd", "walk-why", why));
    list.append(row);
  }
  box.append(list);
  if (then) box.append(el("p", "walk-then", then));
  return box;
};

export function renderWalk({ places, steps }) {
  const root = el("div", "walk");
  root.style.setProperty("--places", places.length);
  const stage = el("div", "walk-stage");
  const head = el("ol", "walk-places");
  for (const { name, what, icon: paths } of places) {
    const item = el("li");
    item.append(icon(paths), el("strong", null, name), el("span", null, what));
    head.append(item);
  }
  const list = el("ol", "walk-steps");
  const now = el("div", "walk-now");
  now.setAttribute("aria-live", "polite");
  const back = el("button", "walk-button", "Back");
  const next = el("button", "walk-button walk-next", "Next step");
  back.type = next.type = "button";
  let at = 0;

  const rows = steps.map((step, index) => {
    const item = el("li");
    const button = el("button", "walk-step");
    button.type = "button";
    const low = Math.min(step.from, step.to);
    button.style.setProperty("--low", low);
    button.style.setProperty("--span", Math.abs(step.to - step.from));
    button.dataset.way = step.to === step.from ? "self" : step.to > step.from ? "right" : "left";
    if (low === places.length - 1) button.classList.add("is-last");
    const arrow = el("span", "walk-arrow");
    arrow.append(el("i"));
    button.append(el("span", "walk-label", `${index + 1}. ${step.label}`), arrow);
    if (step.log) {
      const mark = el("span", "walk-mark");
      mark.style.setProperty("--at", step.log.at);
      mark.append(el("span", "visually-hidden", "Leaves a record"));
      if (step.log.at === step.to) button.dataset.mark = "end";
      button.append(mark);
    }
    button.addEventListener("click", () => show(index));
    item.append(button);
    list.append(item);
    return button;
  });

  const show = (index) => {
    at = index;
    rows.forEach((row, place) => {
      row.classList.toggle("is-done", place < index);
      row.classList.toggle("is-now", place === index);
      if (place === index) row.setAttribute("aria-current", "step"); else row.removeAttribute("aria-current");
    });
    const step = steps[index];
    const parts = [el("p", "walk-count", `Step ${index + 1} of ${steps.length}`), el("p", "walk-text", step.text)];
    if (step.tries) {
      const tries = el("ol", "walk-tries");
      step.tries.forEach((word, place) => {
        const item = el("li", place === step.tries.length - 1 ? "is-it" : "", word);
        item.style.setProperty("--turn", place);
        tries.append(item);
      });
      parts.push(tries);
    }
    if (step.log) parts.push(el("p", "walk-leaves", "What it leaves behind"), renderLog(step.log, places[step.log.at].name, step.then));
    else parts.push(el("p", "walk-leaves", "What it leaves behind: nothing"), el("p", "walk-quiet", step.quiet));
    now.replaceChildren(...parts);
    back.disabled = index === 0;
    next.disabled = index === steps.length - 1;
  };
  back.addEventListener("click", () => { show(at - 1); if (back.disabled) next.focus(); });
  next.addEventListener("click", () => { show(at + 1); if (next.disabled) back.focus(); });

  const controls = el("div", "walk-controls");
  controls.append(back, next);
  if (steps.some((step) => step.log)) controls.append(el("p", "walk-key", "A record is left here"));
  stage.append(head, list, controls);
  root.append(stage, now);
  show(0);
  return root;
}
