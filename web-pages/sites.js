// How a web page works (/web-pages/): you are signed in to a made-up shop, and a page asks the shop
// for something from your browser. Is it sent, does your cookie go along, does the shop do it, and
// may the page read the answer? The rules are the browsers' own (RFC 10025 for cookies, the Fetch
// standard for the rest), and tests/browser/web_pages.py asks a real one. It has no page.

/** An address in its parts. Two are of one origin when all three are the same, and of one site when the first and the last two words of the name are. */
export const FROMS = [
  { id: "stranger", name: "A stranger's page", what: "free-mugs.example", address: ["https", "free-mugs.example"] },
  { id: "blog", name: "The shop's own blog", what: "blog.shop.example", address: ["https", "blog.shop.example"] },
  { id: "own", name: "The shop's own page", what: "shop.example", address: ["https", "shop.example"] }
];
export const FROM = Object.fromEntries(FROMS.map((one) => [one.id, one]));
export const SHOP = ["https", "shop.example"];
const site = ([, name]) => name.split(".").slice(-2).join(".");
export const sameOrigin = (a, b) => a[0] === b[0] && a[1] === b[1];
export const sameSite = (a, b) => a[0] === b[0] && site(a) === site(b);
/** Each part of an address, and whether it is the same as the shop's. */
export const compare = (from) => { const a = FROM[from].address, root = site(a), before = a[1].slice(0, a[1].length - root.length); return [{ text: `${a[0]}://`, same: a[0] === SHOP[0] }, ...(before ? [{ text: before, same: false }] : []), { text: root, same: root === site(SHOP) }]; };

/** `top` is a page that you end up on, `change` alters something at the shop, and `plain` can be sent by any page without asking first. */
export const ASKS = [
  { id: "form", name: "Send a form", what: "change my email address", line: "POST /my/email", top: true, change: true, plain: true },
  { id: "link", name: "Follow a link", what: "my orders", line: "GET /my/orders", top: true, plain: true },
  { id: "frame", name: "Show it in a frame", what: "my orders", line: "GET /my/orders", plain: true },
  { id: "picture", name: "Show a picture", what: "my photo", line: "GET /my/photo.webp", plain: true },
  { id: "read", name: "Read it with a script", what: "my orders", line: "GET /my/orders", script: true, plain: true },
  { id: "write", name: "Change it with a script", what: "my address, as JSON", line: "PUT /my/address", script: true, change: true }
];
export const ASK = Object.fromEntries(ASKS.map((one) => [one.id, one]));
export const COOKIES = [["unset", "Nothing"], ["lax", "Lax"], ["strict", "Strict"], ["none", "None"]];
export const BROWSERS = [["chrome", "Chrome or Edge"], ["firefox", "Firefox"], ["safari", "Safari"]];
export const READERS = [["nobody", "Nobody else"], ["named", "This page, by name"], ["all", "Everybody: *"]];
export const GUARDS = [
  { id: "asks", name: "Asks where a change came from", what: "and does it only for its own pages" },
  { id: "frames", name: "Will not be put in a frame", what: "on any page but its own" }
];
export const START = { cookie: "unset", browser: "safari", readers: "nobody" };

/** Does the shop's cookie go along? It is the browser that decides. */
export const cookieGoes = (from, ask, { cookie, browser }) => {
  if (sameSite(FROM[from].address, SHOP)) return { goes: true, why: from === "own" ? "It is the shop's own page, so the cookie always goes." : "The blog and the shop are one site, so the cookie always goes, whatever it says." };
  const { top, line } = ASK[ask], asks = line.startsWith("GET");
  if (cookie === "strict") return { goes: false, why: "Strict: never from another site." };
  if (cookie === "lax" || (cookie === "unset" && browser === "chrome")) {
    const own = cookie === "unset" ? "The shop said nothing, and this browser takes that as Lax:" : "Lax:";
    if (!top) return { goes: false, why: `${own} only when you go to the shop yourself, and here you stay where you are.` };
    return asks ? { goes: true, why: `${own} it goes when you follow a link to the shop.` } : { goes: false, soon: cookie === "unset", why: `${own} it goes with a link, and not with a form.${cookie === "unset" ? " But in the first two minutes of its life, it does." : ""}` };
  }
  const said = cookie === "none" ? "None: the shop lets it go from anywhere." : "The shop said nothing, and this browser sends such a cookie from anywhere.";
  if (top) return { goes: true, why: said };
  if (browser === "chrome") return { goes: true, why: said };
  return { goes: false, why: browser === "safari" ? "Safari sends no cookies for a site that is only a part of another one's page." : "Firefox keeps a separate jar of cookies for each site that you visit, and in this one's jar there is none from the shop." };
};
/** May a script on that page read what comes back, when it asked with the cookie? */
const mayRead = (from, readers) => from === "own" || readers === "named";

/** One request, there and back. */
export const play = (from, ask, set, guards) => {
  const what = ASK[ask], own = from === "own", sent = what.plain || mayRead(from, set.readers), cookie = cookieGoes(from, ask, set);
  if (!sent) return { sent, cookie: false, done: false, read: false, seen: false, why: { sent: set.readers === "all" ? "The browser asks the shop first. \"Everybody\" does not count for a request that brings your cookie along, so nothing is sent." : "No form could send this, so the browser asks the shop first. The shop does not name this page, so nothing is sent.", cookie: "", done: "", read: "" } };
  const you = cookie.goes, refused = what.change && guards.has("asks") && !own, framed = ask !== "frame" || own || !guards.has("frames"), done = you && !refused, read = what.script && mayRead(from, set.readers) && !refused, seen = !what.script && framed && !refused;
  const why = {
    sent: own ? "A page may always ask the site that it came from." : what.plain ? `Any page may ${({ form: "send a form to any site", link: "send you to any site", frame: "put any site in a frame", picture: "show a picture from any site", read: "send a plain request like this to any site" })[ask]}.` : "The browser asked the shop first, and the shop names this page.",
    cookie: cookie.why,
    done: refused ? "The browser says where each request comes from, and the page cannot change that. It was not one of the shop's own pages, so the shop refuses." : !you ? (what.change ? "The shop does not know who is asking, so nothing is changed." : "The shop does not know who is asking, and gives what it gives to everybody.") : what.change ? "The shop sees your cookie, and does it." : "The shop sees your cookie, and gives what is yours.",
    read: what.script ? (mayRead(from, set.readers) ? (own ? "It is the shop's own page." : "The shop says that this page may.") : set.readers === "all" ? "\"Everybody\" is for things that anybody may see. It does not count for a request that brings your cookie along." : "The shop does not say that this page may, so the browser keeps the answer from it.")
      : what.top ? (own ? "You are on the next page of the same shop." : "You have left that page for the shop. It sees nothing of what comes.") : !framed ? "The shop says that it will not be put in a frame, so the browser shows an empty one." : own ? "It is the shop's own page." : ask === "frame" ? "You can see it, and the page around it cannot." : "You can see it. The page gets its size, and not what is in it."
  };
  return { sent, cookie: you, done, read: Boolean(read), seen, refused, framed, soon: cookie.soon && !guards.has("asks"), why };
};
/** What it comes to. `bad` is a stranger who got something. */
export const words = (from, ask, set, guards) => {
  const got = play(from, ask, set, guards), what = ASK[ask], stranger = from === "stranger", who = { own: "The shop's own page", blog: "The blog", stranger: "The stranger" }[from], bad = stranger && ((what.change && got.done) || (got.read && got.cookie) || (ask === "frame" && got.cookie && got.seen));
  const end = (title, say) => ({ bad, title, say, got });
  if (from === "own") return end("All as it should be", "It is the shop's own page, and the shop lets its own pages do anything. That is why it matters so much whose scripts run on them.");
  if (!got.sent) return end("It is never sent", "This is the one kind of request that a browser asks about first. All the others go out, and only the answer is held back.");
  if (what.change) {
    if (got.refused) return end("Sent, and refused", got.cookie ? "Your cookie came along, and it was no use. This guard works in every browser, and whatever the cookie says." : "The shop would have refused it with your cookie as well.");
    if (!got.done) return end("Sent, and nothing comes of it", `Your cookie stayed behind, so to the shop it came from nobody.${got.soon ? " In the first two minutes after you signed in, it would have worked." : ""}`);
    return end(stranger ? (ask === "form" ? "The stranger has your account" : "The stranger changed your address") : "The blog may do that too", stranger ? (ask === "form" ? "Your email address at the shop is now theirs, and a new password goes to that. You only opened a page. They never saw your cookie, and had no need to." : "The shop itself gave this page leave, by name. Name only pages that are yours.") : "To a browser the blog and the shop are one site. Whoever can put a script on the blog can do this as well.");
  }
  if (ask === "read") return got.read ? (got.cookie ? end(stranger ? "The stranger reads your orders" : "The blog may read your orders", "The shop names this page, so the browser hands the answer over. Some shops name whoever asks, and that is the same as having no wall.") : end("It reads what anybody may", "The answer may be read, but your cookie stayed behind. The shop answered as it would to somebody who is not signed in.")) : end("Sent, and the answer is kept back", `The request went out${got.cookie ? " with your cookie, and your orders came back to the browser" : ", without your cookie"}. The script gets nothing but an error.`);
  if (ask === "frame") return !got.seen ? end("An empty frame", "The shop does not let itself be put there.") : !got.cookie ? end("The shop, but not your shop", "It is shown as it is to somebody who is not signed in, so there is nothing of yours to click on.") : end(stranger ? "You may click on what you cannot see" : "The shop in the blog's frame", stranger ? "The page cannot look into the frame. But it can make it see-through and lay it over a picture, and then your click lands on the shop's button." : "The blog cannot look into the frame, as it is another origin.");
  if (ask === "link") return end("You are at the shop", got.cookie ? "You are signed in, as you would expect. So a link must only ever show something. A shop that changes something when a link is followed is open to everybody." : "Your cookie stayed behind, so the shop does not know you until you go to another of its pages.");
  return end(got.cookie ? "Your own photo, on another page" : "No photo for you", got.cookie ? "Your cookie went along, so your own photo is shown. The page around it cannot look at it." : "Your cookie stayed behind, so the shop has no photo for you.");
};
