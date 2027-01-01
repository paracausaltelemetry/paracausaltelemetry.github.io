// How a web page works (/web-pages/): reads the lines that a site sends before a page (its headers)
// and says in plain words what each tells the browser, and works out whether its policy would let
// something in. The matching follows Content Security Policy Level 3, and tests/browser/web_pages.py
// asks a real browser the same questions. Nothing is sent anywhere. It has no page.

/* ---------- a policy ---------- */
const PORTS = { http: "80", https: "443", ws: "80", wss: "443" };
/** One policy as a map from each name to its list. The first of two lines with one name counts. */
export const readPolicy = (text) => { const all = new Map(); for (const part of text.split(";")) { const [name, ...list] = part.trim().split(/\s+/); if (name && !all.has(name.toLowerCase())) all.set(name.toLowerCase(), list); } return all; };
// The draft also lets wss: stand for https:. Chromium does not, and the stricter answer is the safer one.
const scheme = (want, got) => want === got || (want === "http" && got === "https") || (want === "ws" && got === "wss");
const pathFits = (want, got) => {
  if (!want || (want === "/" && !got)) return true; const exact = !want.endsWith("/"), a = want.split("/"), b = got.split("/"); if (a.length > b.length || (exact && a.length !== b.length)) return false; if (!exact) a.pop();
  const open = (one) => { try { return decodeURIComponent(one); } catch { return one; } }; return a.every((one, k) => open(one) === open(b[k]));
};
/** Does one address fit one entry of a list? `self` is the page's own address. */
export const fits = (entry, address, self) => {
  const url = new URL(address), home = new URL(self), got = url.protocol.slice(0, -1), low = entry.toLowerCase();
  if (low === "*") return ["http", "https", "ws", "wss"].includes(got) || got === home.protocol.slice(0, -1);
  if (low === "'self'") { if (got === "blob") return false; if (url.origin === home.origin && url.origin !== "null") return true; const own = (one) => one.port || PORTS[one.protocol.slice(0, -1)]; return url.hostname === home.hostname && (own(url) === own(home) || (!url.port && !home.port)) && (["https", "wss"].includes(got) || (home.protocol === "http:" && ["http", "ws"].includes(got))); }
  if (low.startsWith("'")) return false;
  const only = /^([a-z][a-z0-9+.-]*):$/i.exec(entry); if (only) return scheme(only[1].toLowerCase(), got);
  const m = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*|(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(\d+|\*))?(\/[^?#]*)?$/i.exec(entry); if (!m || !url.hostname) return false;
  const [, way, name, port, path] = m; if (!scheme((way ?? home.protocol.slice(0, -1)).toLowerCase(), got)) return false;
  const want = name.toLowerCase(), have = url.hostname.toLowerCase(); if (/^[\d.]+$|^\[/.test(have) && want !== "*" && want !== have) return false; if (want !== "*" && (want.startsWith("*.") ? !have.endsWith(want.slice(1)) : want !== have)) return false;
  if (port !== "*" && !((port ?? "") === url.port || (!url.port && port === PORTS[got]))) return false; return pathFits(path ?? "", url.pathname);
};
// Where a browser looks when a policy does not name the thing itself.
const AFTER = { "script-src-elem": ["script-src", "default-src"], "script-src-attr": ["script-src", "default-src"], "script-src": ["default-src"], "style-src-elem": ["style-src", "default-src"], "img-src": ["default-src"], "font-src": ["default-src"], "connect-src": ["default-src"], "frame-src": ["child-src", "default-src"], "media-src": ["default-src"], "form-action": [], "frame-ancestors": [], "base-uri": [] };
const rule = (policy, name) => { for (const one of [name, ...(AFTER[name] ?? [])]) if (policy.has(one)) return { name: one, list: policy.get(one) }; return null; };
const low = (list) => list.map((one) => one.toLowerCase());
const secret = (list) => low(list).some((one) => /^'(nonce-|sha(256|384|512)-)/.test(one)), strict = (list) => low(list).includes("'strict-dynamic'");
export const KINDS = [["script", "A script", "script-src-elem"], ["data", "Data that a script sends", "connect-src"], ["picture", "A picture", "img-src"], ["form", "A form", "form-action"], ["frame", "A frame", "frame-src"], ["style", "A style", "style-src-elem"], ["font", "Letters", "font-src"]];
/** May a page with this policy use this address for that? One policy at a time. */
export const may = (policy, kind, address, self) => { const got = rule(policy, KINDS.find(([id]) => id === kind)[2]); if (!got) return { yes: true, by: null }; if (kind === "script" && strict(got.list)) return { yes: false, by: got.name, strict: true }; const by = got.list.find((one) => fits(one, address, self)); return { yes: Boolean(by), by: got.name, entry: by }; };
/** May it run what is written in the page itself: a whole script, or a small one in a tag, or text made into a program? */
export const inline = (policy, kind) => {
  if (kind === "eval") { const got = rule(policy, "script-src"); return { yes: !got || low(got.list).includes("'unsafe-eval'"), by: got?.name ?? null }; }
  const got = rule(policy, kind === "tag" ? "script-src-attr" : "script-src-elem"); if (!got) return { yes: true, by: null };
  return { yes: low(got.list).includes("'unsafe-inline'") && !secret(got.list) && !strict(got.list), by: got.name, marked: secret(got.list) };
};

/* ---------- the lines ---------- */
export class Misread extends Error {}
/** Takes what was pasted: lines from curl, or from the browser's own tools. */
export const split = (text) => {
  const lines = text.replace(/\r/g, "").split("\n").map((one) => one.replace(/^[<>]\s/, "").trim()).filter(Boolean); if (!lines.length) return [];
  if (lines.length === 1 && /^(default|script|style|img|connect|frame|object|base|font)-(src|uri|ancestors)[\s;]/i.test(lines[0])) return Object.assign([["content-security-policy", lines[0]]], { alone: true });
  const out = []; for (let k = 0; k < lines.length; k += 1) { const one = lines[k]; if (/^HTTP\/[\d.]+\s+\d+/i.test(one) || /^(GET|POST|HEAD|PUT|DELETE|OPTIONS)\s/.test(one)) continue; const m = /^:?([a-z0-9-]+)\s*:\s*(.*)$/i.exec(one); if (m && m[2]) { out.push([m[1].toLowerCase(), m[2]]); continue; } const name = /^([a-z0-9-]+):?$/i.exec(one); if (name && lines[k + 1] !== undefined) { out.push([name[1].toLowerCase(), lines[k + 1]]); k += 1; continue; } throw new Misread(`This line is not a name, a colon and a value: ${one.slice(0, 60)}`); } return out;
};
const long = (s) => { const days = s / 86400; return days === 365 ? "a year" : days >= 365 ? `${Math.round(days / 365 * 10) / 10} ${Math.round(days / 365 * 10) === 10 ? "year" : "years"}` : days >= 2 ? `${Math.round(days)} days` : s >= 7200 ? `${Math.round(s / 3600)} hours` : `${s} seconds`; };
const REFERRER = { "no-referrer": "Nothing at all.", "origin": "Which site you came from, and not which page.", "strict-origin": "Which site you came from, and not which page.", "same-origin": "Nothing. Only the site's own pages are told.", "strict-origin-when-cross-origin": "Which site you came from, and not which page.", "origin-when-cross-origin": "Which site you came from, and not which page.", "no-referrer-when-downgrade": "The whole address of the page you came from, with all that is in it.", "unsafe-url": "The whole address of the page you came from, with all that is in it." };
const OLD = { "x-xss-protection": "Browsers have dropped it, and in old ones it can do harm. Turn it off, or leave it out.", "public-key-pins": "Browsers have dropped it. It could lock people out of a site.", "expect-ct": "Browsers have dropped it. They ask for this of every certificate now.", "feature-policy": "The old name of Permissions-Policy.", "p3p": "Nothing has read it for many years.", "x-webkit-csp": "An old name that no browser reads.", "x-content-security-policy": "An old name that no browser reads." };
// Places that hand out whatever anybody has published, so to trust them is to trust everybody.
const ANYBODY = ["cdn.jsdelivr.net", "unpkg.com"];
const all = (policies, ask) => { const got = policies.map(ask), no = got.find((one) => !one.yes); return no ?? got[0] ?? { yes: true, by: null }; };

/** What a site says, as answers to questions. `tone` is open, part or shut. */
export const explain = (text, self = "https://shop.example/") => {
  let lines; try { lines = split(text); } catch (error) { if (error instanceof Misread) return { wrong: error.message }; throw error; }
  if (!lines.length) return { empty: true }; const many = (name) => lines.filter(([one]) => one === name).map(([, value]) => value), one = (name) => many(name)[0];
  if (many("cookie").length || many("authorization").length) return { wrong: "These are lines that your browser sends, with your own cookie or key in them. Keep those to yourself, and paste what the site sends back." };
  const policies = many("content-security-policy").flatMap((value) => value.split(",")).map(readPolicy).filter((each) => each.size), rows = [], row = (id, ask, short, tone, say, from) => rows.push({ id, ask, short, tone, say, from: from ?? null });
  const wide = ANYBODY.find((name) => policies.length && all(policies, (each) => may(each, "script", `https://${name}/a.js`, self)).yes);
  const script = all(policies, (each) => inline(each, "script")), tag = all(policies, (each) => inline(each, "tag")), anywhere = all(policies, (each) => may(each, "script", "https://free-mugs.example/a.js", self)), run = policies.some((each) => rule(each, "script-src-elem")), marked = policies.some((each) => inline(each, "script").marked);
  if (!policies.length || !run) row("script", "May a stranger's script run?", "Yes", "open", policies.length ? "There is a policy, and it says nothing about scripts." : `There is no policy. If somebody gets a script into the page, the browser runs it.${one("content-security-policy-report-only") ? " The one that is there only reports." : ""}`, policies.length ? "content-security-policy" : one("content-security-policy-report-only") ? "content-security-policy-report-only" : null);
  else if (script.yes) row("script", "May a stranger's script run?", "Yes", "open", "The policy has 'unsafe-inline' in it, so whatever is written in the page runs. That is most of what a policy is for.", "content-security-policy");
  else if (anywhere.yes) row("script", "May a stranger's script run?", "From a file", "part", `A script in the page does not run. But the list of addresses is so wide (${anywhere.entry}) that one from anywhere does.`, "content-security-policy");
  else if (wide) row("script", "May a stranger's script run?", "From a file", "part", `A script in the page does not run. But anybody can put a file on ${wide}, and one from there does.`, "content-security-policy");
  else if (tag.yes) row("script", "May a stranger's script run?", "In a tag", "part", "A whole script does not run, and a small one in a tag does.", "content-security-policy");
  else row("script", "May a stranger's script run?", "No", "shut", marked ? (policies.some((each) => { const got = rule(each, "script-src-elem"); return got && !strict(got.list) && got.list.some((entry) => !/^'(?!self)/i.test(entry)); }) ? "Only files from the addresses on its list, and what the page has marked or whose fingerprint is on it." : "Only scripts that the page has marked for this visit, or whose fingerprint is on the list.") : "Only files from the addresses on its list. Each of those has to be trusted, with everything that is on it.", "content-security-policy");
  const old = one("x-frame-options")?.trim().toLowerCase(), around = policies.filter((each) => each.has("frame-ancestors")), stranger = "https://free-mugs.example/";
  if (around.length) { const no = around.some((each) => !each.get("frame-ancestors").some((entry) => fits(entry, stranger, self))), list = around[0].get("frame-ancestors"), none = !list.length || low(list)[0] === "'none'"; row("frame", "May another site put it in a frame?", no ? (none ? "No" : "Only some") : "Yes", no ? "shut" : "open", no ? (none ? "No page may, not even its own." : `Only these may: ${list.join(" ")}.`) : "The list lets everybody do it.", "content-security-policy"); }
  else if (["deny", "sameorigin"].includes(old)) row("frame", "May another site put it in a frame?", "No", "shut", `${old === "deny" ? "No page may, not even its own." : "Only its own pages may."} This is the older way to say it, and it works.`, "x-frame-options"); else row("frame", "May another site put it in a frame?", "Yes", "open", old ? "What it says here is not one of the two words that browsers know, so they pay no heed to it." : "Nothing forbids it, so a stranger can lay it under a page of their own.", old ? "x-frame-options" : null);
  // Only a policy was pasted, so there is nothing to say about the rest.
  const done = () => ({ rows, policies, self, count: rows.filter((each) => each.tone === "open").length }); if (lines.alone) { if (!around.length) rows.pop(); return done(); }
  const hsts = one("strict-transport-security"), age = Number(/max-age\s*=\s*"?(\d+)/i.exec(hsts ?? "")?.[1]); const http = new URL(self).protocol === "http:";
  if (!hsts || !(age > 0)) row("https", "Is it always asked for over HTTPS?", "Not for sure", "open", hsts ? "It tells browsers to forget what they were told." : "Nothing says so. Somebody on the same Wi-Fi may catch the first request, before it is moved to HTTPS.", hsts ? "strict-transport-security" : null); else row("https", "Is it always asked for over HTTPS?", "Yes", age < 86400 * 180 ? "part" : "shut", `For ${long(age)} after each visit, browsers ask for it over HTTPS only${/includesubdomains/i.test(hsts) ? ", and for every name under it as well" : ". Names under it are not covered"}.${/preload/i.test(hsts) ? " It asks to be on the list that comes with the browser, which covers the first visit too." : ""}${http ? " This line only counts when it comes over HTTPS." : ""}`, "strict-transport-security");
  const sniff = /^\s*nosniff/i.test(one("x-content-type-options") ?? ""); row("guess", "May the browser guess what a file is?", sniff ? "No" : "Yes", sniff ? "shut" : "open", sniff ? "A file is what the site says it is. A text that somebody uploaded does not become a script." : "Most of the time it guesses right. But a file that somebody uploaded as a text can be taken for a script.", sniff ? "x-content-type-options" : null);
  const said = (one("referrer-policy") ?? "").toLowerCase().split(",").map((each) => each.trim()).filter((each) => REFERRER[each]).pop(), ref = said ?? "strict-origin-when-cross-origin", tells = /whole/.test(REFERRER[ref]); row("came", "What is the next site told?", tells ? "The whole address" : /Nothing/.test(REFERRER[ref]) ? "Nothing" : "The site's name", tells ? "open" : "shut", `${REFERRER[ref]}${said ? "" : " It says nothing about this, and that is what browsers do by themselves."}`, said ? "referrer-policy" : null);
  const permissions = one("permissions-policy"); if (permissions) { const off = [...permissions.matchAll(/([a-z-]+)\s*=\s*\(\s*\)/gi)].map((m) => m[1].toLowerCase()); row("use", "May it use the camera, or know where you are?", off.length ? "Some of it, never" : "If you agree", "shut", off.length ? `Not even if you were to agree: ${off.slice(0, 6).join(", ")}${off.length > 6 ? `, and ${off.length - 6} more` : ""}. A script that gets in cannot ask for it.` : "It names who may ask, and the browser asks you.", "permissions-policy"); }
  const cors = one("access-control-allow-origin"), creds = /^\s*true\s*$/i.test(one("access-control-allow-credentials") ?? ""); if (cors) { const every = cors.trim() === "*", nul = cors.trim() === "null"; row("read", "May another site's script read it?", every ? "Without you" : nul ? "Yes" : "One may", every ? "part" : nul ? "open" : "part", every ? "Any site may read what it sends to everybody. Your cookie does not count here, so nothing of yours is read." : nul ? "\"null\" is no site, and any page can make itself look like that." : `The site names ${cors.trim().slice(0, 80)}${creds ? ", which may ask with your cookie, and so read what is yours" : ", which may ask without your cookie"}.${creds ? " If the site names whoever asks, everybody can." : ""}`, "access-control-allow-origin"); }
  for (const value of many("set-cookie")) {
    const [pair, ...rest] = value.split(";"), name = pair.split("=")[0].trim(), set = new Map(rest.map((each) => { const [a, ...b] = each.trim().split("="); return [a.toLowerCase(), b.join("=").trim()]; })), same = (set.get("samesite") ?? "").toLowerCase(), want = [];
    if (!set.has("secure")) want.push("it is not kept to HTTPS (Secure)"); if (!set.has("httponly")) want.push("a script can read it (HttpOnly)"); if (!["lax", "strict"].includes(same)) want.push(same === "none" ? "it goes along from any site (SameSite=None)" : "it does not say from where it may be sent (SameSite)");
    row("cookie", `What about its cookie, ${name.slice(0, 40)}?`, want.length ? "Something is missing" : "Well kept", want.length ? (want.length > 1 ? "open" : "part") : "shut", want.length ? `${want.join(", and ").replace(/^./, (a) => a.toUpperCase())}.` : `Only over HTTPS, not for scripts, and ${same === "strict" ? "never from another site" : "from another site only when you follow a link"}.`, "set-cookie");
  }
  for (const [name, value] of lines) if (OLD[name] && !(name === "x-xss-protection" && /^\s*0/.test(value)) && !rows.some((each) => each.from === name)) row("old", `${name}?`, "It does nothing", "part", OLD[name], name);
  const runs = ["server", "x-powered-by", "x-aspnet-version"].map((name) => one(name)).filter((value) => /\d/.test(value ?? "")); if (runs.length) row("version", "Does it say what it runs on?", "Yes", "part", `${runs.map((value) => `"${value.slice(0, 50)}"`).join(" and ")}. That saves somebody a guess. It is no hole by itself, and keeping it up to date matters far more.`, one("server") === runs[0] ? "server" : "x-powered-by");
  return done();
};
/** What a page with these lines may use an address for. */
export const ask = (got, kind, address) => {
  let url; try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(address.trim()) ? address.trim() : `https://${address.trim()}`); } catch { return { wrong: "That is not an address." }; } 
  // A page on HTTPS asks for a picture over HTTPS, whatever its address says, and for nothing else that has only HTTP.
  if (url.protocol === "http:" && got.self.startsWith("https:") && kind !== "form") { if (kind !== "picture") return { yes: false, url: url.href, say: "A page on HTTPS fetches nothing like this over HTTP, whatever its policy says." }; url = new URL(url.href.replace(/^http:/, "https:")); }
  if (!got.policies.length) return { yes: true, url: url.href, say: "There is no policy, so there is nothing to ask." };
  const one = all(got.policies, (policy) => may(policy, kind, url.href, got.self)); if (one.strict) return { yes: false, url: url.href, say: "With 'strict-dynamic' the addresses do not count. Only scripts that are marked may run, and those that they fetch." };
  return { yes: one.yes, url: url.href, say: !one.by ? "The policy says nothing about this, so it may." : one.yes ? `It fits ${one.entry}, on the list after ${one.by}.` : `Nothing on the list after ${one.by} fits.` };
};
export const EXAMPLES = [
  { id: "careful", name: "A careful shop", text: "HTTP/2 200\ncontent-type: text/html; charset=utf-8\ncontent-security-policy: default-src 'self'; script-src 'self' https://js.pay.example; frame-src https://js.pay.example; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'\nstrict-transport-security: max-age=31536000; includeSubDomains\nx-content-type-options: nosniff\nreferrer-policy: strict-origin-when-cross-origin\npermissions-policy: camera=(), microphone=(), geolocation=()\nset-cookie: __Host-session=6f1c2b; Path=/; Secure; HttpOnly; SameSite=Lax" },
  { id: "looks", name: "It looks careful", text: "HTTP/2 200\ncontent-type: text/html; charset=utf-8\ncontent-security-policy: default-src 'self' https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; img-src * data:\nx-frame-options: ALLOW-FROM https://partner.example\nx-xss-protection: 1; mode=block\nreferrer-policy: unsafe-url\nset-cookie: session=6f1c2b; Path=/; Secure; SameSite=None" },
  { id: "bare", name: "It says nothing", text: "HTTP/1.1 200 OK\nServer: Apache/2.4.49 (Unix)\nX-Powered-By: PHP/7.4.3\nContent-Type: text/html; charset=UTF-8\nSet-Cookie: PHPSESSID=6f1c2b; path=/" }
];
export const words = (got) => { const n = got.count; return { title: n === 0 ? "Nothing is left open" : n === 1 ? "One thing is left open" : `${["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"][n] ?? n} things are left open`, say: n === 0 ? "That makes it harder for somebody who finds a hole. It does not mean that there is none." : "None of these is a hole by itself. They are the locks that would hold if there were one." }; };
