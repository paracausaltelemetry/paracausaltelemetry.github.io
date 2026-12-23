// Width and height of a WebP file, read from its header: "1280x720", or "-"
// when the file is not there yet. A page that knows the size of its images
// keeps still while they load, so a link down the page lands where it should.

import { readFileSync } from "node:fs";

export const webpSize = (file) => {
  let data;
  try { data = readFileSync(file); } catch { return "-"; }
  const kind = data.toString("latin1", 12, 16);
  // the three kinds of WebP: lossy, lossless and extended
  if (kind === "VP8 ") return `${data.readUInt16LE(26) & 0x3fff}x${data.readUInt16LE(28) & 0x3fff}`;
  if (kind === "VP8L") {
    const bits = data.readUInt32LE(21);
    return `${(bits & 0x3fff) + 1}x${((bits >> 14) & 0x3fff) + 1}`;
  }
  if (kind === "VP8X") return `${data.readUIntLE(24, 3) + 1}x${data.readUIntLE(27, 3) + 1}`;
  return "-";
};
