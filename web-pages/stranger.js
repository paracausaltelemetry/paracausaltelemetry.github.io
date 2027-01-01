// How a web page works (/web-pages/): a visitor types something, and a made-up shop shows it to
// everybody. What the line looks like when it has been put in the page, which parts of it a browser
// would run, and what such a script could reach. Then a script from another company, which was let
// in on purpose. The browser itself reads the line (as a page that runs nothing), and hands the tree
// to these rules. It has no page, so tests/web-pages/run.mjs checks it.

export const PLACES = [["text", "Between the tags", "a comment under the mug"], ["box", "Inside a tag", "what you looked for, back in the box"]];
export const WAYS = [["raw", "As it came", ""], ["some", "Made safe", "&lt; and &gt;"], ["all", "Made safe", "quotes too"], ["clean", "Cleaned", "harmless tags stay"]];
export const SWITCHES = [
  { id: "policy", name: "A policy: only the shop's own scripts", what: "script-src 'self'" },
  { id: "http", name: "The cookie is for the shop only", what: "HttpOnly" }
];
// What is typed calls a harmless program: hello(). The addresses are set aside for examples.
export const EXAMPLES = {
  text: [["kind", "A kind word", "Lovely mug! I <3 it."], ["bold", "Bold", "<b>Lovely</b> mug!"], ["script", "A script", "Nice mug.<script>hello()</script>"], ["picture", "A picture that fails", "Nice mug.<img src=\"x\" onerror=\"hello()\">"], ["file", "A script from elsewhere", "Nice mug.<script src=\"https://free-mugs.example/a.js\"></script>"], ["link", "A link that is a program", "More on <a href=\"javascript:hello()\">my page</a>."], ["form", "A false form", "<form action=\"https://free-mugs.example/\">Please sign in again: <input type=\"password\" name=\"p\"> <button>Sign in</button></form>"]],
  box: [["word", "A plain word", "blue mug"], ["quote", "A quote", "\" autofocus onfocus=\"hello()"], ["out", "Out of the tag", "\"><script>hello()</script>"]]
};
const LINE = { text: ["<p class=\"comment\">", "</p>"], box: ["<input name=\"q\" value=\"", "\">"] };
const SAFE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
export const safe = (text, quotes) => text.replace(quotes ? /[&<>"']/g : /[&<>]/g, (one) => SAFE[one]);

/* ---------- cleaning: what is on the list stays, and nothing else ---------- */
const KEEP = new Set(["b", "i", "em", "strong", "p", "br", "ul", "ol", "li", "code", "a"]), DROP = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "svg", "math", "textarea", "title", "select"]);
const plain = (url) => url.replace(/[\t\n\r]/g, "").replace(/^[\u0000-\u0020]+/, "").toLowerCase();
const clean = (kids) => kids.flatMap((one) => (one.text !== undefined ? [one] : DROP.has(one.tag) ? [] : KEEP.has(one.tag) ? [{ tag: one.tag, attrs: one.tag === "a" && /^https?:/.test(plain(one.attrs.href ?? "")) ? { href: one.attrs.href } : {}, kids: clean(one.kids) }] : clean(one.kids)));
export const write = (kids) => kids.map((one) => (one.text !== undefined ? safe(one.text) : `<${one.tag}${Object.entries(one.attrs).map(([name, value]) => ` ${name}="${safe(value, true)}"`).join("")}>${one.tag === "br" ? "" : `${write(one.kids)}</${one.tag}>`}`)).join("");

/** The line as it stands in the page: before, what was typed, and after. `parse` is the browser's own reader. */
export const line = (text, place, way, parse) => [LINE[place][0], way === "raw" ? text : way === "clean" ? write(clean(parse(text))) : safe(text, way === "all"), LINE[place][1]];

/* ---------- what would run ---------- */
const SCRIPT = /^(|module|(text|application)\/(x-)?(java|ecma)script)$/i, SELF = { error: ["img", "video", "audio", "source", "object", "embed", "image"], load: ["svg", "img", "iframe", "body", "style", "link", "embed", "object"], toggle: ["details"], start: ["marquee"] };
/** Every part of a tree that is a program, and when it would run. */
export const programs = (kids) => kids.flatMap((one) => {
  if (one.text !== undefined) return []; const { tag, attrs } = one, out = [], src = attrs.src ?? attrs.href ?? attrs["xlink:href"];
  if (tag === "script" && SCRIPT.test((attrs.type ?? "").trim())) out.push(attrs.src !== undefined ? { kind: "file", from: attrs.src, when: "at once", what: "a script from a file" } : { kind: "inline", when: "at once", what: "a script in the page" });
  for (const name of Object.keys(attrs)) if (/^on[a-z]+$/.test(name) && attrs[name].trim()) { const event = name.slice(2), now = SELF[event]?.includes(tag) || (event === "focus" && "autofocus" in attrs) || (event === "blur" && "autofocus" in attrs); out.push({ kind: "event", when: now ? "at once" : "when it is touched", what: `a program in ${name}` }); }
  for (const name of ["href", "action", "formaction", "src", "data", "xlink:href"]) if (attrs[name] !== undefined && plain(attrs[name]).startsWith("javascript:")) out.push({ kind: "address", when: tag === "iframe" ? "at once" : "when it is clicked", what: "a program in an address" });
  if (tag === "iframe" && attrs.srcdoc) out.push({ kind: "inline", when: "at once", what: "a page in the page" });
  return [...out.map((each) => ({ ...each, tag, src })), ...programs(one.kids)];
});
const host = (url) => { try { return new URL(url, "https://shop.example/mugs").host; } catch { return ""; } };
/** With the policy, only files from the shop itself run. */
export const allowed = (one, policy) => !policy || (one.kind === "file" && host(one.from) === "shop.example");
/** Things that are no program, and still not harmless. */
export const traps = (kids) => kids.flatMap((one) => {
  if (one.text !== undefined) return []; const out = [], { tag, attrs } = one;
  if (tag === "form" && host(attrs.action ?? "") !== "shop.example") out.push("It is no program, so the policy on scripts does not stop it, and what you type goes to the stranger. A policy can also name where forms may go: form-action.");
  if (["img", "video", "audio"].includes(tag) && host(attrs.src ?? "") !== "shop.example") out.push("The picture is fetched from somewhere else, so its owner sees who opens the page.");
  return [...out, ...traps(one.kids)];
});

export const REACH = [
  { id: "page", name: "Read all that is on the page", what: "your orders, your name, what you type" },
  { id: "act", name: "Act as you in the shop", what: "and change your email address" },
  { id: "false", name: "Show you something false", what: "such as a box for your password" },
  { id: "cookie", name: "Take your cookie along", what: "and be you, on another computer" }
];
/** The tree, what runs in it, and what that could reach. */
export const judge = (kids, on) => {
  const all = programs(kids).map((one) => ({ ...one, runs: allowed(one, on.has("policy")) })), runs = all.filter((one) => one.runs), reach = Object.fromEntries(REACH.map((one) => [one.id, runs.length > 0 && !(one.id === "cookie" && on.has("http"))]));
  return { all, runs, reach, traps: traps(kids) };
};
export const words = (text, place, way, kids, on) => {
  const got = judge(kids, on), now = got.runs.some((one) => one.when === "at once"), tags = /<[a-z]/i.test(text), end = (title, say) => ({ title, say, bad: got.runs.length > 0, got });
  if (got.runs.length) {
    const how = place === "box" && way !== "raw" ? (way === "clean" ? "Cleaning looks for tags, and there are none in this. The quote ends the box, and the rest is read as part of the tag." : "There is no < or > in it to make safe. The quote ends the box, and the rest is read as part of the tag.") : place === "box" ? "The quote ends the box, and what comes after it is read as part of the page." : "The browser cannot tell who wrote which part of the page. To it, all of it is the shop's.";
    return end(now ? "It runs for everybody who looks" : "It runs for everybody who clicks", `${how}${on.has("policy") ? " The policy lets it, as the file is on the shop's own site." : ""}`);
  }
  if (got.all.length) return end("It is in the page, and does not run", "The browser asks the policy before it runs anything, and the policy names only files from the shop itself. Mend the page all the same: this is the second lock, not the first.");
  if (got.traps.length) return end("No program, and no good either", got.traps[0]);
  if (way === "some" || way === "all") return end("It is only text", tags ? "Everybody sees the tags as they were typed. The browser reads &lt; as a sign to show, and not as the start of a tag." : place === "box" && /"/.test(text) ? "The quote is written as &quot; so it is shown, and does not end the box." : "There was nothing in it to make safe. Do it all the same, every time.");
  if (way === "clean") return end(tags && place === "text" ? "What is harmless stays" : "It is only text", tags && place === "text" ? "Only what is on a list is kept: bold, lists, and links to the web. It is for when people may use tags. Use one that others look after, as this is hard to get right." : "There was nothing in it to take out.");
  return end("Nothing happens, this time", tags ? "The tags are harmless, and they work. So would any others." : "It is an ordinary comment, and it looks as it should. That is why nobody notices that the shop shows things as they came.");
};

/* ---------- a script that was let in ---------- */
export const LET = [
  { id: "page", name: "On the page", what: "the usual way" }, { id: "hash", name: "With a fingerprint", what: "integrity=\"sha384-...\"" }, { id: "frame", name: "In a frame of its own", what: "a page of its own, inside the page" }, { id: "gone", name: "Not on this page", what: "there is no need to count here" }
];
export const ZONES = [["who", "Your name and address"], ["card", "Your card number"], ["orders", "Your orders"], ["button", "The button for paying"]];
const LETS = {
  page: { title: "The thief reads your card number", say: "You typed it on the shop's page, and the shop has not been broken into. A script from another company can do everything that the shop's own can, on the day it is put there and on every day after.", reach: ["who", "card", "orders", "button"], runs: true },
  hash: { title: "The browser will not run it", say: "The page says what the file's fingerprint must be, and this is another file. It is for files that never change. If the company changes its script every week, an honest change is refused as well.", reach: [], runs: false },
  frame: { title: "It runs, and sees nothing", say: "A frame from another site is a wall. The thief has the small page in the frame, and none of the page around it. This is how a payment company's box for your card number is shown.", reach: [], runs: true },
  gone: { title: "There is nothing to change", say: "The safest script is the one that is not there. The page where people pay needs the fewest.", reach: [], runs: false }
};
export const letIn = (id) => LETS[id];
