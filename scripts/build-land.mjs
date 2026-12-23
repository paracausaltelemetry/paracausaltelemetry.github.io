import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * One-off, run by hand: turns Natural Earth's 1:110m land outline (public
 * domain) into space-desk/land.json, which says for each half degree of the
 * globe whether it is land. Each row runs west to east from 180 W and lists
 * where land starts and stops, north to south.
 * node scripts/build-land.mjs ne_110m_land.geojson
 */
const ROWS = 360, COLS = 720; const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { features } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const shapes = features.flatMap(({ geometry: g }) => g.type === "Polygon" ? [g.coordinates] : g.coordinates);
const rows = Array.from({ length: ROWS }, (_, row) => {
  const lat = 90 - (row + 0.5) * 180 / ROWS; const line = new Uint8Array(COLS);
  for (const shape of shapes) {
    const cuts = [];
    for (const ring of shape) for (let k = 0; k + 1 < ring.length; k += 1) { const [x1, y1] = ring[k], [x2, y2] = ring[k + 1]; if ((y1 > lat) !== (y2 > lat)) cuts.push(x1 + (lat - y1) / (y2 - y1) * (x2 - x1)); }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let col = Math.max(0, Math.ceil((cuts[k] + 180) * COLS / 360 - 0.5)); col < COLS && (col + 0.5) * 360 / COLS - 180 < cuts[k + 1]; col += 1) line[col] = 1;
  }
  const runs = []; for (let col = 0; col < COLS; col += 1) if (line[col] !== (col ? line[col - 1] : 0)) runs.push(col); if (line[COLS - 1]) runs.push(COLS);
  return runs;
});
writeFileSync(resolve(root, "space-desk/land.json"), `${JSON.stringify({ source: "Natural Earth 1:110m land, public domain", cols: COLS, rows })}\n`);
console.log(`Land: ${rows.flat().length / 2} stretches, ${JSON.stringify(rows).length} bytes`);
