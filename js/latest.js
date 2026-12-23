// "Latest writeups" on the homepage: the three newest posts from the baked
// writeups index, rendered as cards. The section ships visible with
// placeholder cards holding its height (no layout shift); if the index fails
// to load, the section is hidden instead.

const formatDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const fetchJsonOrNull = (url) =>
  fetch(url)
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);

const labelForPath = (index, path) => {
  const folder = String(path || "").split("/")[0];
  const meta = (index?.foldersMeta || []).find((entry) => entry.path === folder);
  return meta?.label || "Writeup";
};

const formatMeta = (writeup) => {
  const difficulty = String(writeup.difficulty || "");
  return [
    writeup.author ? `by ${writeup.author.name}` : "",
    formatDate(writeup.date),
    difficulty && difficulty[0].toUpperCase() + difficulty.slice(1),
    writeup.readingTimeMin ? `${writeup.readingTimeMin} min read` : ""
  ]
    .filter(Boolean)
    .join(" · ");
};

// The room's artwork (or its CTF event's), as on the writeup cards; only
// site-relative image paths are used
const artFor = (writeup) => {
  const src = writeup.room?.iconSrc;
  return typeof src === "string" && /^\/(?!\/)/.test(src) ? src : "";
};

const createCard = (index, writeup) => {
  const card = document.createElement("a");
  card.className = "latest-card";
  card.href = `/writeups/?path=${encodeURIComponent(writeup.path)}`;
  if (writeup.difficulty) card.dataset.difficulty = String(writeup.difficulty).toLowerCase();

  const head = document.createElement("span");
  head.className = "latest-head";
  const art = artFor(writeup);
  if (art) {
    const img = document.createElement("img");
    img.className = "latest-art";
    img.src = art;
    img.alt = "";
    img.width = 40;
    img.height = 40;
    img.loading = "lazy";
    img.decoding = "async";
    head.append(img);
  } else {
    const blank = document.createElement("span");
    blank.className = "latest-art is-empty";
    head.append(blank);
  }
  const kicker = document.createElement("span");
  kicker.className = "latest-kicker";
  kicker.textContent = labelForPath(index, writeup.path);
  head.append(kicker);

  const heading = document.createElement("strong");
  heading.textContent = writeup.title;

  const meta = document.createElement("span");
  meta.className = "latest-meta";
  meta.textContent = formatMeta(writeup);

  card.append(head, heading);
  if (writeup.summary) {
    const summary = document.createElement("p");
    summary.textContent = writeup.summary;
    card.append(summary);
  }
  card.append(meta);
  return card;
};

export async function initLatest() {
  const section = document.getElementById("latest");
  const list = document.getElementById("latest-list");
  if (!section || !list) return;

  const index = await fetchJsonOrNull("/writeups/index.json");
  const writeups = Object.values(index?.folders || {})
    .flat()
    .filter((writeup) => writeup?.title && writeup?.path)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 3);
  list.removeAttribute("aria-busy");
  if (!writeups.length) {
    section.hidden = true;
    return;
  }

  list.replaceChildren(...writeups.map((writeup) => createCard(index, writeup)));
}
