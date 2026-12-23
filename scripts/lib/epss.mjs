// The EPSS file, as scripts/fetch-watchfloor.mjs reads it. It is a download, and
// a CVE's year becomes a file name, so only a proper CVE number gets through.
export const readScores = (csv) => new Map(csv.split("\n").flatMap((line) => {
  const [, id, score] = /^(CVE-\d{4}-\d{4,}),([\d.]+(?:e-\d+)?),/i.exec(line) ?? [];
  return id && Number(score) <= 1 ? [[id, Math.round(Number(score) * 100)]] : [];
}));
