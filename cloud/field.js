// Where the squares go: one square for each action, oldest first. No page in here.
const LABEL = 24, BETWEEN = 12, MOST = 9;

// With a handful of services each gets a block of its own. With more, there is one block.
export function blocksOf(actions) {
  const by = new Map();
  for (const one of actions) by.set(one.service, [...(by.get(one.service) ?? []), one]);
  const order = (list) => list.sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
  if (by.size > MOST) return [{ title: `${by.size} services`, actions: order(actions.slice()) }];
  return [...by.values()].map((list) => ({ title: list[0].title, actions: order(list) })).sort((a, b) => b.actions.length - a.actions.length);
}

const across = (width, pitch) => Math.max(1, Math.floor(width / pitch));
const tall = (blocks, width, pitch) => blocks.reduce((sum, block) => sum + LABEL + Math.ceil(block.actions.length / across(width, pitch)) * pitch + BETWEEN, -BETWEEN);

// The largest squares that fit the space, down to three pixels each.
export function layOut(blocks, width, height) {
  let pitch = 18;
  while (pitch > 3 && tall(blocks, width, pitch) > height) pitch -= pitch > 8 ? 1 : 0.5;
  const row = across(width, pitch);
  const side = pitch - (pitch >= 10 ? 2 : pitch > 4 ? 1.5 : 1);
  let y = 0;
  const placed = blocks.map((block) => {
    const top = y + LABEL;
    y = top + Math.ceil(block.actions.length / row) * pitch + BETWEEN;
    return { ...block, label: top - 8, top };
  });
  return { blocks: placed, pitch, side, row, height: Math.ceil(y - BETWEEN) };
}
export const placeOf = ({ pitch, row }, block, k) => [(k % row) * pitch, block.top + Math.floor(k / row) * pitch];

export function squareAt(laid, x, y) {
  const block = laid.blocks.find((one) => y >= one.top && y < one.top + Math.ceil(one.actions.length / laid.row) * laid.pitch);
  const column = Math.floor(x / laid.pitch);
  if (!block || column < 0 || column >= laid.row) return null;
  return block.actions[Math.floor((y - block.top) / laid.pitch) * laid.row + column] ?? null;
}
