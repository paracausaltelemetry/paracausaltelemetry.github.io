// The inside of a threat actor's page: who they are, a timeline to step
// through, how they work, their tools, how to stop them, and how sure anybody
// is. Every event needs a `when`, a `short` name, a `route` and an `outcome`.
// Without JavaScript the timeline is a plain list of every event.
import { sceneFor } from "./actor-scenes.mjs";

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const slug = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const longDate = (value) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
const names = (value) => value.split(" / ").join(", ");
const sentence = (value) => value[0].toUpperCase() + value.slice(1);

// The third place is the control network for a group that goes after industry,
// and servers and data for one that doesn't. Each event has a route.control or a
// route.data, and every event on a page has the same one.
const THIRD = { control: "Control network", data: "Servers and data" };
const thirdOf = (actor) => (actor.campaigns[0]?.route?.data ? "data" : "control");
const stopsOf = (actor) => [["in", "Way in"], ["office", "Office network"], [thirdOf(actor), THIRD[thirdOf(actor)]], ["end", "What happened"]];
const STATES = ["reached", "wiped", "stopped", "unknown", "none"];
const DATA_STATES = [...STATES, "locked"];

// route.control.scene picks another drawing of the control network, see
// actor-scenes.mjs.
const controlScene = ({ scene, state }) => sceneFor(scene || "control", state === "unknown" ? "none" : state);
const thirdScene = (place, stop) => (place === "data" ? sceneFor("data", stop.state === "unknown" ? "none" : stop.state) : controlScene(stop));

// Anything wrong with the timeline.
export const checkTimeline = (actor) => {
  const wrong = [];
  const events = new Set(actor.campaigns.map((event) => event.id));
  const third = thirdOf(actor);
  for (const event of actor.campaigns) {
    if (!event.when || !event.route) { wrong.push(`${event.id}: needs a when and a route`); continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.when.from) || (event.when.to && !(event.when.to > event.when.from))) wrong.push(`${event.id}: when needs a from date, and a later to date if it has one`);
    if (!event.short) wrong.push(`${event.id}: needs a short name for the timeline`);
    for (const place of ["in", "office", third]) {
      const stop = event.route[place], states = place === "data" ? DATA_STATES : STATES;
      if (!stop?.text || !states.includes(stop.state)) wrong.push(`${event.id}: route.${place} needs a text and a state (${states.join(", ")})`);
    }
    if (event.route.control && event.route.data) wrong.push(`${event.id}: a route has a control or a data, not both`);
    try { sceneFor("in", event.route.in.scene); thirdScene(third, event.route[third]); sceneFor("end", event.outcome); } catch { wrong.push(`${event.id}: unknown drawing`); }
  }
  actor.campaigns.forEach((event, i) => { if (event.when?.from < actor.campaigns[i - 1]?.when?.from) wrong.push(`${event.id}: events must be in date order`); });
  for (const item of [...actor.malware, ...Object.values(actor.ttps).flat()]) for (const id of item.seenIn || []) if (!events.has(id)) wrong.push(`${item.name}: seenIn names an unknown event, ${id}`);
  return wrong;
};

const yearsOf = (date) => { const [y, m, d] = date.split("-").map(Number); return y + (m - 1) / 12 + (d - 1) / 365; };

// Where each event sits on the wide timeline. Labels run to the right of their
// dot. Working from the right, a label drops below any later event it would
// reach, so no label touches another or the line down to one.
const placeEvents = (actor) => {
  const WIDTH = 850;
  const points = actor.campaigns.map((event) => yearsOf(event.when.from));
  const start = Math.floor((points[0] - 0.15) * 4) / 4;
  const end = yearsOf(actor.lastReviewed);
  const at = (years) => (years - start) / (end - start);
  const rows = [];
  const placed = points.map((years, i) => ({ at: at(years), wide: actor.campaigns[i].short.length * 7.6 + 18 }));
  // Two events within days of each other: move the later dot along, so both can be seen.
  placed.forEach((item, i) => { if (i) item.at = Math.max(item.at, placed[i - 1].at + 14 / WIDTH); });
  for (const item of [...placed].reverse()) {
    // rows[n] is where the nearest later label in row n starts.
    const row = rows.findLastIndex((edge) => item.at * WIDTH + item.wide >= edge) + 1;
    rows[row] = item.at * WIDTH;
    item.row = row;
  }
  const ticks = [];
  for (let year = Math.ceil(start); year < end; year += 1) ticks.push({ year, at: at(year) });
  return { placed, ticks, rows: rows.length, at };
};

export const renderDossier = (actor) => {
  const number = new Map(actor.sources.map((source, i) => [source.id, i + 1]));
  const publisher = new Map(actor.sources.map((source) => [source.id, source.publisher]));
  const short = new Map(actor.campaigns.map((event) => [event.id, event.short]));
  const refs = (ids) => `<span class="refs">${[...ids].sort((a, b) => number.get(a) - number.get(b)).map((id) => `<a href="#source-${esc(id)}" aria-label="Source ${number.get(id)}, ${esc(publisher.get(id))}">${number.get(id)}</a>`).join("")}</span>`;
  const sure = (value) => `<span class="sure sure-${esc(value)}">${esc(sentence(value))} confidence</span>`;
  const seenIn = (item) => (item.seenIn?.length ? `<p class="seen">Seen in ${item.seenIn.map((id) => `<a href="#${esc(id)}">${esc(short.get(id))}</a>`).join("")}</p>` : "");
  const list = (items) => items.map((item) => esc(item.name)).join(", ");
  const allRefs = (items) => refs(new Set(items.flatMap((item) => item.sourceIds)));

  const dossier = (item, name) => (item.page ? `<a href="${esc(item.page)}">${esc(name)}</a>` : esc(name));
  const related = (relationship) => actor.designations.filter((item) => item.relationship === relationship).flatMap((item) => item.name.split(" / ").map((name) => `<strong>${dossier(item, name)}</strong>`));
  const known = related("associated");
  const hero = `<header class="dossier-hero">
            <h1>${esc(actor.name)}</h1>
            <p class="dossier-lede">${esc(actor.summary)}</p>
            <p class="dossier-aka">${known.length ? `Also called ${known.slice(0, 4).join(", ")}` : `Overlaps with ${related("overlap").slice(0, 3).join(", ")}`}. <a href="#names">All names</a></p>
            <dl class="dossier-facts">
              <div><dt>Who</dt><dd>${esc(actor.actorType)} ${refs(actor.stateAffiliation.sourceIds)}</dd></div>
              ${actor.observedSince.map((item) => `<div><dt>${esc(item.label)}</dt><dd>${esc(item.value)} ${refs(item.sourceIds)}</dd></div>`).join("")}
              <div><dt>Where</dt><dd>${list(actor.targets.regions)} ${allRefs(actor.targets.regions)}</dd></div>
              <div><dt>Goes after</dt><dd>${sentence(list(actor.targets.sectors).toLowerCase())} ${allRefs(actor.targets.sectors)}</dd></div>
            </dl>
          </header>`;

  const { placed, ticks, rows, at } = placeEvents(actor);
  const pct = (value) => `${(value * 100).toFixed(2)}%`;
  const axis = `<nav class="axis" aria-label="Events by date" style="--rows:${rows}">
              <ol>${actor.campaigns.map((event, i) => `<li style="--at:${pct(placed[i].at)};--row:${placed[i].row}${event.when.to ? `;--long:${pct((at(yearsOf(event.when.to)) - placed[i].at) / (1 - placed[i].at))}` : ""}"${event.when.to ? ' class="is-long"' : ""}><a href="#${esc(event.id)}"><span class="axis-year">${event.when.from.slice(0, 4)}</span><span class="axis-name">${esc(event.short)}</span></a></li>`).join("")}</ol>
              <p class="axis-years" aria-hidden="true">${ticks.map(({ year, at: x }) => `<span style="--at:${pct(x)}">${year}</span>`).join("")}</p>
            </nav>`;

  const stop = (event, [place, label], i) => {
    const { state, text, scene } = place === "end" ? { state: "end", text: event.impact } : event.route[place];
    const drawing = place === "in" ? sceneFor("in", scene) : place === "end" ? sceneFor("end", event.outcome) : place in THIRD ? thirdScene(place, event.route[place]) : sceneFor("office", state === "unknown" ? "none" : state);
    return `<li class="stop is-${state}" style="--n:${i}">${drawing}<div><h4>${label}</h4><p>${esc(text)}</p></div></li>`;
  };
  const events = actor.campaigns.map((event) => {
    const tools = actor.malware.filter((item) => item.seenIn?.includes(event.id));
    return `<article class="event" id="${esc(event.id)}" aria-labelledby="${esc(event.id)}-title">
              <header><p class="event-when">${esc(event.period)}</p><h3 id="${esc(event.id)}-title">${esc(event.name)}</h3><p>${esc(event.summary)}</p></header>
              <ol class="route">${stopsOf(actor).map((place, i) => stop(event, place, i)).join("")}</ol>
              <footer><p><span class="label">Blamed on</span> ${esc(event.scope)}</p>${tools.length ? `<p><span class="label">Tools</span> ${tools.map((item) => `<a href="#tool-${slug(item.name)}">${esc(item.name)}</a>`).join("")}</p>` : ""}<p><span class="label">Sources</span> ${refs(event.sourceIds)}</p>${event.confidence === "high" ? "" : `<p>${sure(event.confidence)}</p>`}</footer>
            </article>`;
  }).join("\n            ");

  const techniques = (domain, title) => `<details class="techniques" id="techniques-${domain}">
              <summary><span>${title}</span><span class="techniques-count">${actor.ttps[domain].length} technique${actor.ttps[domain].length === 1 ? "" : "s"}</span></summary>
              <ul>${actor.ttps[domain].map((item) => `<li class="technique"><p>${esc(item.behaviour)} ${refs(item.sourceIds)}</p><p class="technique-name"><a href="https://attack.mitre.org/techniques/${item.id.replace(".", "/")}/" target="_blank" rel="noreferrer"><code>${esc(item.id)}</code> ${esc(item.name.split(": ").at(-1))}</a></p>${seenIn(item)}</li>`).join("")}</ul>
              <p><a class="action" href="/threat-actors/data/${esc(actor.slug)}-${domain}-navigator.json">Download Navigator layer</a></p>
            </details>`;

  const anyLow = [...actor.campaigns, ...actor.assessment].some((item) => item.confidence === "low");
  const defang = (item) => (["domain", "ipv4"].includes(item.type) ? item.value.replaceAll(".", "[.]") : item.value);
  const indicators = actor.indicators.length
    ? `<div class="indicators" id="indicators"><h3>Indicators</h3><p>${esc(actor.indicatorNotice)}</p><ul>${actor.indicators.map((item) => `<li class="indicator"><code>${esc(defang(item))}</code><p>${esc(item.description)} Reported ${esc(longDate(item.reported))}. ${refs(item.sourceIds)}</p></li>`).join("")}</ul></div>`
    : `<p class="dossier-note" id="indicators">${esc(actor.indicatorNotice)}</p>`;

  return `${hero}
          <nav class="dossier-nav actor-dossier-nav" aria-label="On this page"><a href="#campaigns">What they did</a><a href="#ttps">How they work</a><a href="#tools">Tools</a><a href="#defend">Stopping them</a><a href="#assessment">How sure</a><a href="#names">Names</a><a href="#sources">Sources</a></nav>
          <section class="dossier-section timeline" id="campaigns" aria-labelledby="campaigns-title">
            <h2 id="campaigns-title">What they have done</h2>
            <p class="dossier-intro">Every event follows the same four places, from the way in to what happened. The red line shows how far they got.</p>
            ${axis}
            <div class="events">
            ${events}
            </div>
          </section>
          <section class="dossier-section" id="ttps" aria-labelledby="ttps-title">
            <h2 id="ttps-title">How they work</h2>
            <ul class="plain-grid">${actor.capabilities.map((item) => `<li><h3>${esc(item.name)}</h3><p>${esc(item.description)} ${refs(item.sourceIds)}</p></li>`).join("")}</ul>
            <div class="technique-groups">
            ${techniques("enterprise", actor.ttps.ics ? "On the office network" : "Matched to MITRE ATT&amp;CK")}${actor.ttps.ics ? `\n            ${techniques("ics", "On the control network")}` : ""}
            </div>
          </section>
          <section class="dossier-section" id="tools" aria-labelledby="tools-title">
            <h2 id="tools-title">Their tools</h2>
            <ul class="tools">${actor.malware.map((item) => `<li class="tool" id="tool-${slug(item.name)}"><h3>${esc(item.name)}</h3><div><p>${esc(item.description)}${item.caveat ? ` ${esc(item.caveat)}` : ""} ${refs(item.sourceIds)}</p>${seenIn(item)}</div></li>`).join("")}</ul>
          </section>
          <section class="dossier-section" id="defend" aria-labelledby="defend-title">
            <h2 id="defend-title">How to spot and stop them</h2>
            <ul class="plain-grid">${actor.defensivePriorities.map((item) => `<li><h3>${esc(item.name || item.title)}</h3><p>${esc(item.description)} ${refs(item.sourceIds)}</p>${item.links?.length ? `<p class="seen">In Observer ${item.links.map((link) => `<a href="${esc(link.href)}">${esc(link.label)}</a>`).join("")}</p>` : ""}</li>`).join("")}</ul>
            ${indicators}
          </section>
          <section class="dossier-section" id="assessment" aria-labelledby="assessment-title">
            <h2 id="assessment-title">How sure anybody is</h2>
            <p class="dossier-intro">High means the evidence is published, or several sources agree. Medium means it rests on one source, or that sources disagree.${anyLow ? " Low means nobody has shown a link." : ""}</p>
            <ul class="judgements"><li>${sure(actor.stateAffiliation.confidence)}<p>${esc(actor.stateAffiliation.assessment)} ${refs(actor.stateAffiliation.sourceIds)}</p></li>${actor.assessment.map((item) => `<li>${sure(item.confidence)}<p>${esc(item.text)} ${refs(item.sourceIds)}</p></li>`).join("")}</ul>
          </section>
          <section class="dossier-section" id="names" aria-labelledby="names-title">
            <h2 id="names-title">Other names</h2>
            <p class="dossier-intro">Each company names what it can see, so two names don't always cover exactly the same people.</p>
            <dl class="names">${actor.designations.map((item) => `<div class="name name-${esc(item.relationship)}"><dt>${dossier(item, names(item.name))}${item.externalId ? ` <code>${esc(item.externalId)}</code>` : ""}</dt><dd><span class="name-by">${esc(item.provider)}</span> ${esc(item.description)} ${refs(item.sourceIds)}</dd></div>`).join("")}</dl>
          </section>
          <section class="dossier-section" id="sources" aria-labelledby="sources-title">
            <h2 id="sources-title">Sources</h2>
            <ol class="sources">${actor.sources.map((source) => `<li id="source-${esc(source.id)}"><p><a href="${esc(source.url)}" target="_blank" rel="noreferrer">${esc(source.title)}</a></p><p>${esc(source.publisher)}, ${esc(longDate(source.published))}${source.updated ? `, updated ${esc(longDate(source.updated))}` : ""}</p></li>`).join("")}</ol>
          </section>
          <footer class="dossier-end"><p>Last checked ${esc(longDate(actor.lastReviewed))}.</p><p><a class="action" href="/threat-actors/data/${esc(actor.slug)}.json">Download actor JSON</a> <a class="action" href="/#threat-actors">All threat actors</a></p></footer>`;
};
