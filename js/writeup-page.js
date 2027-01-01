// Entry for the generated static writeup article pages. These used to ship no
// JavaScript at all, which left the baked header's theme toggle and mobile menu
// inert and the prose unenhanced. The same enhancement the client-side reader
// applies runs here: heading anchors, syntax highlighting, copy-able code
// blocks with a line-number gutter. The contents list is baked into the page:
// here it opens where there is room beside the article, and marks the section
// being read.
import { enhanceMarkdownBody } from "./markdown.js?v=276fa973-lean";
import { initCommandPalette } from "./command-palette.js?v=search23";
import { initSiteHeader } from "./site-header.js?v=276fa973-header2";
import { initTheme } from "./theme.js?v=276fa973";

const initContents = () => {
  const contents = document.querySelector(".writeup-contents");
  if (!contents) return;
  const details = contents.querySelector("details");
  const list = contents.querySelector("nav");
  const links = [...contents.querySelectorAll("a")];
  const headings = links.map((link) => document.getElementById(link.hash.slice(1)));

  // matches the breakpoint in writeups.css
  const beside = window.matchMedia("(min-width: 1180px)");
  const fold = () => { details.open = beside.matches; };
  beside.addEventListener("change", fold);
  fold();

  let current = null;
  let frame = 0;
  const mark = () => {
    frame = 0;
    // the reading line sits just under the header
    const line = (document.querySelector(".site-header")?.offsetHeight || 0) + 48;
    const passed = headings.findLastIndex((heading) => heading && heading.getBoundingClientRect().top <= line);
    const link = links[passed] || null;
    if (link === current) return;
    current?.removeAttribute("aria-current");
    current = link;
    link?.setAttribute("aria-current", "location");
    const section = link?.closest("nav > ol > li") || null;
    for (const item of list.firstElementChild.children) item.classList.toggle("is-reading", item === section);
    // keep the marked line in view in a list longer than the screen
    if (link && list.scrollHeight > list.clientHeight) {
      const offset = link.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (offset < 0 || offset > list.clientHeight - 48) list.scrollTop += offset - list.clientHeight / 2;
    }
  };
  const schedule = () => { frame ||= requestAnimationFrame(mark); };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  mark();
};

document.addEventListener("DOMContentLoaded", () => {
  initCommandPalette();
  initSiteHeader();
  initTheme();
  enhanceMarkdownBody(document.querySelector(".markdown-body"));
  initContents();
});
