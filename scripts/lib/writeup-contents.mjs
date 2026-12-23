// The contents list on a writeup's static page. The page's own script gives each
// heading an id as it loads (enhanceMarkdownBody in js/markdown.js); the same
// ids are baked in here so the list, the attack path and links from other
// sites land on the right section before any script has run.

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const plainText = (html) => html.replace(/<[^>]+>/g, "").replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

// slugifyText in js/markdown.js
const slugify = (text) => text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";

/** Gives every heading in rendered markdown its id, and lists them. */
export const withHeadingIds = (html) => {
  const seen = new Map();
  const headings = [];
  const out = html.replace(/<h([1-5])>([\s\S]*?)<\/h\1>/g, (_, level, inner) => {
    const base = slugify(plainText(inner));
    const count = (seen.get(base) || 0) + 1;
    seen.set(base, count);
    const id = count > 1 ? `${base}-${count}` : base;
    headings.push({ id, level: Number(level), inner, text: plainText(inner).trim() });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, headings };
};

const link = ({ id, inner }) => `<a href="#${id}">${inner.replace(/<\/?a\b[^>]*>/g, "")}</a>`;

/**
 * Two levels of the page's headings as a list that folds, or "" for a page too
 * short to need one. A heading that keeps coming back ("Answer") says nothing
 * about where it goes, so it is left out.
 */
export const contentsHtml = (headings) => {
  const times = (text) => headings.filter((heading) => heading.text === text).length;
  const levels = [1, 2, 3, 4, 5].map((level) => headings.filter((heading) => heading.level === level).length);
  const top = levels.findIndex((count) => count > 1) + 1;
  const sections = [];
  for (const heading of headings) {
    if (times(heading.text) > 2) continue;
    if (heading.level === top) sections.push({ heading, parts: [] });
    else if (heading.level === top + 1) sections.at(-1)?.parts.push(heading);
  }
  if (sections.reduce((sum, { parts }) => sum + 1 + parts.length, 0) < 4) return "";
  const items = sections.map(({ heading, parts }) =>
    `<li>${link(heading)}${parts.length ? `<ol>${parts.map((part) => `<li>${link(part)}</li>`).join("")}</ol>` : ""}</li>`);
  return `<div class="writeup-contents"><details><summary>On this page</summary><nav aria-label="On this page"><ol>${items.join("")}</ol></nav></details></div>`;
};
