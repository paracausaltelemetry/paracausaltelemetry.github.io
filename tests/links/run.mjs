import { failedLinks, judge } from "../../scripts/check-links.mjs";

/*
 * What scripts/check-links.mjs makes of lychee's report: a page that is gone
 * fails the job, and a site that is only busy does not. The report has the
 * shape of lychee 0.24's JSON. Nothing here goes online.
 * Run: node tests/links/run.mjs
 */

let passed = 0;
const failures = [];
const test = async (name, fn) => { try { await fn(); passed += 1; } catch (error) { failures.push(`${name}: ${error.message}`); } };
const same = (got, wanted) => { if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`expected ${JSON.stringify(wanted)}, got ${JSON.stringify(got)}`); };
const refuses = async (promise, words) => {
  const message = await promise.then(() => "", (error) => error.message);
  if (!message.includes(words)) throw new Error(`expected an error about "${words}", got "${message}"`);
};

const answered = (url, code, text, line = 1) => ({ url, status: { text: `${code} ${text}`, code }, span: { line, column: 1 } });
const silent = (url, details, line = 1) => ({ url, status: { text: "Network error", details }, span: { line, column: 1 } });
const report = (errors, timeouts = {}) => ({ total: 10334, unique: 4000, error_map: errors, timeout_map: timeouts });
const known = async (host) => host !== "closed-down.example";
const urls = (links) => links.map((link) => link.url);

// The refusals that turned V4.65 and V4.66 red.
await test("sites that were only busy are warnings", async () => {
  const { dead, busy } = await judge(report({
    "observer/content/services/messaging.md": [silent("https://etcd.io/docs/v3.6/op-guide/security/", "Connection failed. Check network connectivity and firewall settings", 282)],
    "observer/content/ports.md": [answered("https://en.fofa.info/", 520, "Unknown status code"), answered("https://www.iana.org/x?search=406", 503, "Service Unavailable")],
    "observer/content/references/windows-logs.md": [answered("https://security.googleblog.com/2024/07/a.html", 429, "Too Many Requests"), answered("https://www.hrw.org/news/x", 403, "Forbidden")]
  }, { "links/index.html": [silent("https://slow.example/", "Request timed out")] }), known);
  same([dead.length, busy.length], [0, 6]);
});

await test("a page that is gone is dead", async () => {
  const { dead, busy } = await judge(report({ "a.md": [answered("https://a.example/", 404, "Not Found"), answered("https://b.example/", 410, "Gone"), answered("https://c.example/", 500, "Internal Server Error")] }), known);
  same([urls(dead), urls(busy)], [["https://a.example/", "https://b.example/"], ["https://c.example/"]]);
});

await test("a site with no address any more is dead", async () => {
  const { dead } = await judge(report({ "a.md": [silent("https://closed-down.example/page", "DNS resolution failed. Check hostname and DNS settings")] }), known);
  same(urls(dead), ["https://closed-down.example/page"]);
});

await test("a missing file of ours, or a mistyped address, is dead", async () => {
  const { dead } = await judge(report({ "index.html": [silent("file:///work/site/nowhere.html", "File not found. Check if file exists and path is correct"), silent("https://", "URL is missing a hostname")] }), known);
  same(dead.length, 2);
});

await test("a link used twice is listed once, with both places", async () => {
  const links = failedLinks(report({ "a.md": [answered("https://a.example/", 404, "Not Found", 11)], "b.md": [answered("https://a.example/", 404, "Not Found", 566)] }));
  same(links.map((link) => link.places), [[{ file: "a.md", line: 11 }, { file: "b.md", line: 566 }]]);
});

await test("a clean report passes", async () => same(await judge(report({}), known), { dead: [], busy: [] }));
await test("an empty report is not a pass", async () => refuses(judge({ total: 0 }, known), "nothing was checked"));
await test("a checker with no connection is not a pass", async () => {
  const everything = Array.from({ length: 401 }, (_, index) => silent(`https://site-${index}.example/`, "Connection failed"));
  await refuses(judge(report({ "a.md": everything }), known), "401 of 4000");
});

for (const failure of failures) console.log(`  FAIL ${failure}`);
console.log(`Link report: ${passed} checks passed, ${failures.length} failed`);
process.exitCode = failures.length ? 1 : 0;
