/*
 * The drawings on an Observer page. The walk-through (attacks and services):
 * who takes part, an arrow for each step, and what that step leaves in the
 * logs. The inside of a file (artefacts): a sample whose parts can be opened
 * one by one, and the record left when somebody reads it. An event: the record
 * itself, field by field. They are made of buttons, so they work with a
 * keyboard and read in order. Everything is built from observer/content/.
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

// "Domain controller" reads "domain controller" inside a sentence. "SQL server", "GraphQL API" and "Linux server" stay as they are.
const inside = (name) => /^(?!Linux|Java)[A-Z][a-z]+\b/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

// A note is plain text, or a list of nodes when it holds code (the field guides).
const said = (note) => {
  const line = el("p", "walk-text");
  line.append(...(Array.isArray(note) ? note.map((node) => node.cloneNode(true)) : [note]));
  return line;
};

const button = (className, text, onClick) => {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
};

// Two views of the same records: an ordinary day, and the day somebody else is using it.
const renderSwitch = (onChange, labels = ["A normal day", "Something is wrong"]) => {
  const box = el("div", "walk-switch");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Which records to show");
  const sides = labels.map((label, side) => button("walk-side", label, () => set(side)));
  const set = (side) => {
    sides.forEach((node, place) => node.setAttribute("aria-pressed", String(place === side)));
    onChange(side === 1);
  };
  sides.forEach((node, place) => node.setAttribute("aria-pressed", String(place === 0)));
  box.append(...sides);
  return box;
};

const renderLog = ({ record, phrase, fields }, place, then, wrong) => {
  const box = el("div", "walk-log");
  box.append(el("p", "walk-log-head", `${record}, ${phrase || `on the ${inside(place)}`}`));
  const list = el("dl");
  for (const { name, value, odd, note, why } of fields) {
    // A value with two sides only gives itself away on the wrong one.
    const telling = why && (!odd || wrong);
    const row = el("div", telling ? "is-telling" : "");
    // A long name such as requestParameters.userName breaks after a dot.
    const term = el("dt");
    name.split(/(?<=\.)/).forEach((part, index) => term.append(...(index ? [el("wbr"), part] : [part])));
    row.append(term, el("dd", null, wrong && odd ? odd : value));
    // On an event page every field says what it means, whichever side is showing.
    if (note) {
      const means = el("dd", "walk-why walk-means", note);
      if (telling) means.append(" ", el("strong", null, why));
      row.append(means);
    } else if (telling) row.append(el("dd", "walk-why", why));
    list.append(row);
  }
  if (fields.length) box.append(list);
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
  let at = 0;
  let wrong = false;

  const rows = steps.map((step, index) => {
    const item = el("li");
    const row = button("walk-step", null, () => show(index));
    const low = Math.min(step.from, step.to);
    row.style.setProperty("--low", low);
    row.style.setProperty("--span", Math.abs(step.to - step.from));
    row.dataset.way = step.to === step.from ? "self" : step.to > step.from ? "right" : "left";
    if (low === places.length - 1) row.classList.add("is-last");
    const arrow = el("span", "walk-arrow");
    arrow.append(el("i"));
    row.append(el("span", "walk-label", `${index + 1}. ${step.label}`), arrow);
    if (step.log) {
      const mark = el("span", "walk-mark");
      mark.style.setProperty("--at", step.log.at);
      mark.append(el("span", "visually-hidden", "Leaves a record"));
      if (step.log.at === step.to) row.dataset.mark = "end";
      row.append(mark);
    }
    item.append(row);
    list.append(item);
    return row;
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
    if (step.log) parts.push(el("p", "walk-leaves", "What it leaves behind"), renderLog(step.log, places[step.log.at].name, step.then, wrong));
    else parts.push(el("p", "walk-leaves", "What it leaves behind: nothing"), el("p", "walk-quiet", wrong && step.odd ? step.odd : step.quiet));
    now.replaceChildren(...parts);
    back.disabled = index === 0;
    next.disabled = index === steps.length - 1;
  };
  const back = button("walk-button", "Back", () => { show(at - 1); if (back.disabled) next.focus(); });
  const next = button("walk-button walk-next", "Next step", () => { show(at + 1); if (next.disabled) back.focus(); });

  const controls = el("div", "walk-controls");
  controls.append(back, next);
  if (steps.some((step) => step.log)) controls.append(el("p", "walk-key", "A record is left here"));
  stage.append(head, list, controls);
  if (steps.some((step) => step.odd || step.log?.fields.some((field) => field.odd))) root.append(renderSwitch((side) => { wrong = side; show(at); }));
  root.append(stage, now);
  show(0);
  return root;
}

export function renderInside({ title, columns, lines, parts }) {
  const root = el("div", "walk");
  const sample = el("div", columns ? "walk-sample is-columns" : "walk-sample");
  sample.setAttribute("role", "group");
  sample.setAttribute("aria-label", title);
  const marks = [];
  for (const line of lines) {
    const row = el("div", "walk-line");
    for (const { part, text } of line) {
      if (part == null) { row.append(el("span", null, text)); continue; }
      const mark = button("walk-part", text, () => show(part));
      mark.dataset.part = part;
      marks.push(mark);
      row.append(mark);
    }
    sample.append(row);
  }
  const now = el("div", "walk-note");
  now.setAttribute("aria-live", "polite");
  let at = 0;
  const show = (part) => {
    at = part;
    for (const mark of marks) {
      if (Number(mark.dataset.part) === part) mark.setAttribute("aria-current", "true"); else mark.removeAttribute("aria-current");
    }
    // A table can be wider than the screen: bring the part into sight, without moving the page.
    if (columns) {
      const box = sample.getBoundingClientRect();
      const mark = marks.find((item) => Number(item.dataset.part) === part).getBoundingClientRect();
      if (mark.left < box.left) sample.scrollLeft -= box.left - mark.left + 16;
      else if (mark.right > box.right) sample.scrollLeft += Math.min(mark.right - box.right + 16, mark.left - box.left - 16);
    }
    now.replaceChildren(el("p", "walk-count", `Part ${part + 1} of ${parts.length}`), el("p", "walk-leaves", parts[part].name), said(parts[part].text));
    back.disabled = part === 0;
    next.disabled = part === parts.length - 1;
  };
  const back = button("walk-button", "Back", () => { show(at - 1); if (back.disabled) next.focus(); });
  const next = button("walk-button walk-next", "Next part", () => { show(at + 1); if (next.disabled) back.focus(); });
  const controls = el("div", "walk-controls");
  controls.append(back, next);
  root.append(el("p", "walk-title", title), sample, now, controls);
  show(0);
  return root;
}

export function renderOpened(opened) {
  const root = el("div", "walk");
  const now = el("div", "walk-record");
  now.setAttribute("aria-live", "polite");
  const show = (wrong) => now.replaceChildren(renderLog(opened, "", opened.then, wrong));
  root.append(renderSwitch(show), now);
  show(false);
  return root;
}

export function renderRecord(record) {
  const root = el("div", "walk walk-fields");
  const now = el("div", "walk-record");
  now.setAttribute("aria-live", "polite");
  const show = (wrong) => now.replaceChildren(renderLog(record, "", record.then, wrong));
  if (record.fields.some((field) => field.odd)) root.append(renderSwitch(show, ["Normal", "Suspicious"]));
  root.append(now);
  show(false);
  return root;
}
