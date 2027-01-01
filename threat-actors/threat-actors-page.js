import { initCommandPalette } from "../js/command-palette.js?v=search23";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";

function initDossierNav() {
  const nav = document.querySelector(".actor-dossier-nav");
  if (!nav || !("IntersectionObserver" in window)) return;

  const map = new Map();
  for (const link of nav.querySelectorAll("a")) {
    const id = link.getAttribute("href")?.slice(1);
    const section = id && document.getElementById(id);
    if (section) map.set(section, link);
  }
  if (!map.size) return;

  let active = null;
  const setActive = (link) => {
    if (link === active) return;
    if (active) active.removeAttribute("aria-current");
    if (link) link.setAttribute("aria-current", "true");
    active = link;
  };

  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)[0];
    if (visible) setActive(map.get(visible.target));
  }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });

  for (const section of map.keys()) observer.observe(section);
}

// The timeline: one event at a time, from the dots, from Back and Next, or from
// any link on the page to an event. Without this, every event is listed.
function initTimeline() {
  const timeline = document.querySelector(".timeline");
  if (!timeline) return;
  const events = [...timeline.querySelectorAll(".event")];
  const dots = events.map((event) => timeline.querySelector(`.axis a[href="#${event.id}"]`));

  const steps = document.createElement("div");
  steps.className = "steps";
  const button = (text, by) => {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.addEventListener("click", () => show(place + by));
    return node;
  };
  const back = button("Back", -1);
  const next = button("Next", 1);
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  steps.append(back, next, status);
  timeline.querySelector(".events").before(steps);

  let place = -1;
  const show = (index, { keep = true } = {}) => {
    if (index === place || !events[index]) return;
    const focused = document.activeElement;
    place = index;
    events.forEach((event, i) => {
      event.classList.toggle("is-on", i === index);
      event.classList.toggle("is-playing", i === index);
      if (i === index) dots[i].setAttribute("aria-current", "true");
      else dots[i].removeAttribute("aria-current");
    });
    back.disabled = index === 0;
    next.disabled = index === events.length - 1;
    // A button that has just been switched off would drop the keyboard's place.
    if (focused === back && back.disabled) next.focus();
    if (focused === next && next.disabled) back.focus();
    status.textContent = `${index + 1} of ${events.length}`;
    if (keep) history.replaceState(null, "", `#${events[index].id}`);
  };

  const linked = (hash) => events.findIndex((event) => `#${event.id}` === hash);
  document.addEventListener("click", (click) => {
    if (click.ctrlKey || click.metaKey || click.shiftKey) return;
    const link = click.target.closest?.('a[href^="#"]');
    const index = link ? linked(link.getAttribute("href")) : -1;
    if (index < 0) return;
    click.preventDefault();
    show(index);
    if (!link.closest(".axis")) events[index].scrollIntoView({ block: "start" });
  });
  const land = (index) => events[index].scrollIntoView({ block: "start", behavior: "instant" });
  addEventListener("hashchange", () => {
    const index = linked(location.hash);
    if (index < 0) return;
    show(index, { keep: false });
    land(index);
  });

  timeline.classList.add("is-live");
  const asked = linked(location.hash);
  show(Math.max(asked, 0), { keep: false });
  // After a reload or Back the browser returns people to where they were reading.
  if (asked >= 0 && performance.getEntriesByType("navigation")[0]?.type === "navigate") land(asked);

  // The first event waits until somebody is looking.
  if (asked < 0 && "IntersectionObserver" in window) {
    events[0].classList.remove("is-playing");
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      if (place === 0) events[0].classList.add("is-playing");
    }, { threshold: 0.4 });
    watch.observe(events[0].querySelector(".route"));
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initCommandPalette();
  initSiteHeader();
  initTheme();
  initDossierNav();
  initTimeline();
});
