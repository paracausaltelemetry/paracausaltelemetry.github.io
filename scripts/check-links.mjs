// Reads lychee's report and decides what a link that did not answer means.
//
// Dead (the job fails): the site says the page is gone (404 or 410), the site
// has no address any more, or a file of ours is missing.
// Busy (a warning): anything else, such as 429, 403, 503 or a dropped
// connection. With this many links, some site is always turning CI away.
//
// Run: node scripts/check-links.mjs lychee/report.json

import { appendFileSync, readFileSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { fileURLToPath } from "node:url";

const GONE = new Set([404, 410]);
// If more than this share of the links get no answer, the fault is ours.
const TOO_MANY = 0.1;

// Every link that failed, once, with the places it is used.
export function failedLinks(report) {
  const links = new Map();
  for (const map of [report.error_map, report.timeout_map]) {
    for (const [file, results] of Object.entries(map ?? {})) {
      for (const { url, status, span } of results) {
        const link = links.get(url) ?? { url, code: status.code, reason: status.code ? status.text : status.details || status.text, places: [] };
        link.places.push({ file, line: span?.line ?? 1 });
        links.set(url, link);
      }
    }
  }
  return [...links.values()].sort((a, b) => a.url.localeCompare(b.url));
}

export async function isDead({ url, code }, hasAddress = siteHasAddress) {
  if (code) return GONE.has(code);
  // No answer at all. One of our own files or a mistyped address is ours to mend.
  if (!/^https?:/i.test(url) || !URL.canParse(url)) return true;
  return !(await hasAddress(new URL(url).hostname));
}

// "Not found" has to be said twice, as a lookup can fail by chance.
async function siteHasAddress(host) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt) await new Promise((done) => setTimeout(done, 3000));
    try {
      await lookup(host);
      return true;
    } catch (error) {
      if (error.code !== "ENOTFOUND") return true;
    }
  }
  return false;
}

export async function judge(report, hasAddress) {
  if (!report?.total) throw new Error("the report holds no links, so nothing was checked");
  const failed = failedLinks(report);
  const verdicts = await Promise.all(failed.map((link) => isDead(link, hasAddress)));
  const busy = failed.filter((_, index) => !verdicts[index]);
  if (busy.length > report.unique * TOO_MANY) throw new Error(`${busy.length} of ${report.unique} links gave no answer: the checker's own connection is the likely cause`);
  return { dead: failed.filter((_, index) => verdicts[index]), busy };
}

const escape = (text) => String(text).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

function announce(kind, links) {
  for (const { url, reason, places } of links) {
    const [{ file, line }] = places;
    const more = places.length > 1 ? ` (used in ${places.length} places)` : "";
    console.log(`::${kind} file=${escape(file).replace(/,/g, "%2C").replace(/:/g, "%3A")},line=${line}::${escape(`${url}: ${reason}${more}`)}`);
  }
}

function summary({ dead, busy }, report) {
  const table = (links) => ["| Link | What it said | Where |", "|---|---|---|", ...links.map(({ url, reason, places }) => `| ${url} | ${reason.replace(/\|/g, "\\|")} | ${places.map(({ file, line }) => `${file}:${line}`).join("<br>")} |`)].join("\n");
  return [
    `Checked ${report.unique} links: ${dead.length} dead, ${busy.length} busy.`,
    dead.length && `### Dead: mend or remove\n\n${table(dead)}`,
    busy.length && `### Busy: open one in a browser if it keeps coming back\n\n${table(busy)}`
  ].filter(Boolean).join("\n\n") + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const report = JSON.parse(readFileSync(process.argv[2], "utf8"));
    const result = await judge(report);
    announce("error", result.dead);
    announce("warning", result.busy);
    const text = summary(result, report);
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
    process.exitCode = result.dead.length ? 1 : 0;
  } catch (error) {
    console.log(`::error::Link check: ${escape(error.message)}`);
    process.exitCode = 1;
  }
}
