// The attack path at the top of a machine writeup: one stair per host, one step
// per account, each a link to the section that explains it. Shared by the
// static pages (scripts/build-content-index.mjs) and the in-page reader
// (js/writeups.js). The steps are written by hand in writeups/meta/notes.json.
// Returns an HTML string; every value from the data is escaped here.

const esc = (value = "") =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const stepHtml = ({ who, how, id }, index) => {
  const text = `<strong>${esc(who)}</strong><span>${esc(how)}</span>`;
  // a step whose section has gone is still a step, just not a link
  return `<li style="--step:${index}">${id ? `<a href="#${esc(id)}">${text}</a>` : `<div>${text}</div>`}</li>`;
};

/**
 * @param {{ on?: string, steps: { who: string, how: string, id?: string }[] }[] | null | undefined} legs
 * @returns {string}
 */
export const attackPathHtml = (legs) => {
  if (!Array.isArray(legs) || !legs.length) return "";
  let start = 1;
  const drawn = legs.map(({ on, steps }) => {
    const list = `<ol class="attack-path-steps" start="${start}" style="--steps:${steps.length}">${steps.map(stepHtml).join("")}</ol>`;
    start += steps.length;
    return `<div class="attack-path-leg">${on ? `<p class="attack-path-on">${esc(on)}</p>` : ""}${list}</div>`;
  });
  return `<nav class="attack-path" aria-labelledby="attack-path-title"><h2 class="attack-path-title" id="attack-path-title">Attack path</h2>${drawn.join("")}</nav>`;
};
