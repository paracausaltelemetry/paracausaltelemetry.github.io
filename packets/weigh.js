// Packets (/packets/): what somebody watching the line can tell from lengths alone. No page.
// Every page of the site has a length, in sealed bytes, and links to others. A watcher sees the
// length of each page that is opened, and keeps the pages that could have got there.

// Rounds a length up, so that pages in the same step look the same.
export const padded = (size, block) => Math.ceil(size / block) * block;

// The file is one list of pages: [title, address, bytes, [the pages it links to]].
export const unpack = (list) => list.map(([title, path, size, links], id) => ({ id, title, path, size, links }));

// Which pages somebody could be on now, given the pages they really opened, one link after another.
export const fits = (pages, walk, block = 1) => {
  const looks = (id) => padded(pages[id].size, block);
  let now = pages.filter((page) => looks(page.id) === looks(walk[0])).map((page) => page.id);
  for (const step of walk.slice(1)) now = [...new Set(now.flatMap((id) => pages[id].links))].filter((id) => looks(id) === looks(step));
  return now.sort((a, b) => a - b);
};

// What padding every page would cost, as a share of what the site sends now.
export const cost = (pages, block) => pages.reduce((sum, page) => sum + padded(page.size, block) - page.size, 0) / pages.reduce((sum, page) => sum + page.size, 0);

// The packets that carry a page: all full but the last one.
export const packets = (size, room) => { const full = Math.ceil(size / room) - 1; return { full, last: size - full * room }; };
