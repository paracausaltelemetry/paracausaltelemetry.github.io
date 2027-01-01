import { initCommandPalette } from "../js/command-palette.js?v=search28";
import { initSiteHeader } from "../js/site-header.js?v=276fa973-header2";
import { initTheme } from "../js/theme.js?v=276fa973";
import { initHeroDither } from "../js/hero-dither.js?v=276fa973-idle";

/* ---------- reading the search box ----------
   Words are matched against the start of a tool's words, so "ip" finds IP
   addresses but not "equipment". Each word also matches its synonyms, and
   from five letters on, one typo. Best matches sort to the top. */

/* Words people search with, grouped with the words the cards use. */
const SYNONYMS = [
  ["plane", "planes", "aircraft", "aeroplane", "flight", "flights", "adsb", "ads-b", "aviation", "jet"],
  ["ship", "ships", "boat", "vessel", "vessels", "ais", "maritime", "mmsi", "imo", "shipping"],
  ["car", "cars", "vehicle", "vehicles", "numberplate", "plate", "plates", "registration", "dvla", "mot"],
  ["photo", "photos", "picture", "pictures", "image", "images", "selfie", "jpeg", "jpg"],
  ["video", "videos", "youtube", "footage", "clip"],
  ["metadata", "exif", "gps"],
  ["map", "maps", "satellite", "imagery", "geolocate", "geolocation", "location", "where"],
  ["malware", "virus", "sample", "samples", "payload", "trojan", "ransomware", "hash", "sandbox"],
  ["whois", "rdap", "registrar", "registrant", "domain", "domains"],
  ["dns", "subdomain", "subdomains", "nameserver", "passive"],
  ["ip", "ips", "address", "host", "server", "asn", "bgp", "network"],
  ["cert", "certs", "certificate", "certificates", "tls", "ssl", "ct"],
  ["company", "companies", "business", "firm", "corporate", "director", "directors", "officers", "ownership"],
  ["crypto", "bitcoin", "btc", "ethereum", "eth", "wallet", "wallets", "blockchain", "chain", "on-chain"],
  ["sanction", "sanctions", "sanctioned", "ofac", "pep"],
  ["person", "people", "username", "usernames", "account", "accounts", "profile", "profiles", "social"],
  ["email", "emails", "mail", "e-mail"],
  ["breach", "breaches", "leak", "leaks", "leaked", "pwned", "password", "passwords"],
  ["archive", "archives", "archived", "cache", "cached", "wayback", "snapshot", "deleted", "history"],
  ["war", "conflict", "frontline", "front", "military", "strike", "strikes", "ukraine", "attack"],
  ["fire", "fires", "firms", "thermal", "explosion"],
  ["telegram", "channel", "channels"],
  ["reddit", "subreddit", "twitter", "tweet", "tweets", "youtube"],
  ["wifi", "wi-fi", "bssid", "ssid", "router"],
  ["mast", "masts", "cell", "tower", "towers", "mobile", "signal"],
  ["rail", "railway", "train", "trains", "railways"],
  ["court", "courts", "judgment", "judgments", "case", "legal", "lawsuit"],
  ["foi", "freedom", "government", "council"],
  ["charity", "charities", "trustee", "trustees"],
  ["bankrupt", "bankruptcy", "insolvency", "insolvent"],
  ["donation", "donations", "donor", "political", "politics", "party"],
  ["tor", "onion", "darkweb", "dark"],
  ["scan", "scans", "banner", "banners", "devices", "exposed"],
  ["code", "github", "repo", "repos", "source", "secret", "secrets", "key", "keys"],
  ["fake", "verify", "verification", "manipulated", "edited", "deepfake", "forensics", "ela", "ai-generated", "synthetic", "generated"],
  ["sun", "sunrise", "sunset", "shadow", "shadows", "azimuth", "chronolocation", "chronolocate", "when"],
  ["time", "timezone", "timezones", "zone", "utc", "offset", "dst", "daylight", "clock"],
  ["weather", "rain", "snow", "overcast", "storm"],
  ["moon", "lunar", "night"],
  ["street", "streetview", "panorama", "panoramas"],
  ["historical", "timelapse", "change", "before"],
  ["measure", "distance", "height", "size", "crowd", "area"],
  ["terrain", "elevation", "contours", "topographic", "hills", "viewshed", "sight"],
  ["mountain", "mountains", "skyline", "ridge", "peak", "peaks"],
  ["guide", "guides", "how", "method", "methods", "index", "toolkit"]
];
const SYN = new Map();
for (const group of SYNONYMS) for (const word of group) SYN.set(word, [...new Set([...(SYN.get(word) || []), ...group])]);

/* Expansions for a typed word: itself, plus every synonym group it starts. */
const expand = (q) => {
  const out = new Set();
  if (q.length >= 3) for (const [word, group] of SYN) if (word.startsWith(q)) group.forEach((w) => out.add(w));
  out.delete(q);
  return [...out];
};

/* One edit apart (substitution, insertion, deletion or swap), for typos. */
const nearlyEqual = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  if (a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
};

const split = (text) => text.split(/[^a-z0-9.+#-]+/).filter(Boolean);

/* ---------- recognising a pasted indicator ----------
   Defanged forms (hxxp, [.]) are accepted. Lookups are plain links: nothing
   leaves this page until someone clicks one. */
const LABELS = {
  ip: "an IP address", domain: "a domain", url: "a URL", hash: "a file hash", email: "an email address",
  username: "a username", btc: "a Bitcoin address", eth: "an Ethereum address", coords: "coordinates",
  asn: "an AS number", icao: "an aircraft ICAO code", mmsi: "a ship MMSI"
};
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6 = /^(?=.*:.*:)[0-9a-f:]{2,39}$/i;
const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

function detect(input, toolHosts) {
  const value = input.trim().replace(/\[\.\]|\(\.\)|\{\.\}/g, ".").replace(/^hxxp/i, "http").replace(/^\[|\]$/g, "");
  if (!value) return [];
  const coords = value.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (coords) {
    const lat = Number(coords[1]), lon = Number(coords[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && /\./.test(value)) return [{ type: "coords", value: `${lat}, ${lon}`, lat, lon }];
  }
  if (/\s/.test(value)) return [];
  if (/^https?:\/\/\S+$/i.test(value)) {
    try {
      const host = new URL(value).hostname;
      return [{ type: "url", value }, ...(IPV4.test(host) ? [{ type: "ip", value: host }] : DOMAIN.test(host) ? [{ type: "domain", value: host }] : [])];
    } catch { return []; }
  }
  if (IPV4.test(value) || IPV6.test(value)) return [{ type: "ip", value }];
  const email = value.match(/^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/i);
  if (email) return [{ type: "email", value }, { type: "domain", value: email[1].toLowerCase() }];
  if (/^[a-f0-9]{64}$/i.test(value)) return [{ type: "sha256", value: value.toLowerCase(), sub: "SHA-256" }, { type: "hash", value: value.toLowerCase(), sub: "SHA-256" }];
  if (/^[a-f0-9]{40}$/i.test(value)) return [{ type: "hash", value: value.toLowerCase(), sub: "SHA-1" }];
  if (/^[a-f0-9]{32}$/i.test(value)) return [{ type: "hash", value: value.toLowerCase(), sub: "MD5" }];
  if (/^0x[a-f0-9]{40}$/i.test(value)) return [{ type: "eth", value }];
  if (/^(?:bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(value)) return [{ type: "btc", value }];
  const asn = value.match(/^as(\d{1,10})$/i);
  if (asn) return [{ type: "asn", value: asn[1], label: `AS${asn[1]}` }];
  if (/^\d{9}$/.test(value)) return [{ type: "mmsi", value }];
  if (/^[a-f0-9]{6}$/i.test(value) && /\d/.test(value) && /[a-f]/i.test(value)) return [{ type: "icao", value: value.toLowerCase() }];
  const user = value.match(/^@([a-z0-9_.-]{2,40})$/i);
  if (user) return [{ type: "username", value: user[1], label: `@${user[1]}` }];
  /* a tool's own address ("crt.sh", "grep.app") is a search for that tool */
  if (DOMAIN.test(value) && !toolHosts.has(value.toLowerCase().replace(/^www\./, ""))) return [{ type: "domain", value: value.toLowerCase() }];
  return [];
}

/* the first port of call for each kind of lookup; the rest follow in page order */
const FIRST = {
  ip: ["VirusTotal", "AbuseIPDB", "Shodan", "GreyNoise", "IPinfo"],
  domain: ["VirusTotal", "urlscan.io", "crt.sh", "SecurityTrails", "ICANN Lookup"],
  url: ["URLhaus", "Wayback Machine"],
  hash: ["VirusTotal", "MalwareBazaar", "Hybrid Analysis"],
  sha256: ["MalwareBazaar"],
  coords: ["Google Earth", "SunCalc", "Esri World Imagery Wayback", "OpenStreetMap", "Copernicus Browser"],
  btc: ["mempool.space"],
  eth: ["Etherscan"]
};
const rank = (type, title) => {
  const at = (FIRST[type] || []).indexOf(title);
  return at === -1 ? 99 : at;
};

const fill = (template, kind) => template
  .replaceAll("{q}", encodeURIComponent(kind.value))
  .replaceAll("{raw}", kind.value)
  .replaceAll("{lat}", String(kind.lat))
  .replaceAll("{lon}", String(kind.lon));

/* The collection switcher, search, category chips and "Free only" narrow
   the page in place. The hash says what is showing, so any view can be
   shared: a collection (/links/#red-team) or a category, which brings its
   collection with it (/links/#tracking). /links/?q=… opens with a search
   filled in. Without this script the switcher and chips are jump links and
   every collection is on the page. */
function initToolkit() {
  const search = document.querySelector("[data-osint-filter]");
  const input = document.getElementById("osint-filter-input");
  if (!search || !input) return;
  const switcher = document.querySelector("[data-links-switch]");
  const tablist = document.querySelector("[data-links-tablist]");
  const tabs = [...document.querySelectorAll("[data-links-tab]")];
  const panels = new Map([...document.querySelectorAll("[data-links-panel]")].map((panel) => [panel.dataset.linksPanel, panel]));
  const collectionIds = tabs.map((tab) => tab.dataset.linksTab);
  const chips = [...document.querySelectorAll("[data-osint-chip]")];
  const allChip = chips.find((chip) => chip.dataset.osintChip === "all");
  const free = document.querySelector("[data-osint-free]");
  const status = document.querySelector("[data-osint-status]");
  const empty = document.querySelector("[data-osint-empty]");
  const elsewhere = document.querySelector("[data-osint-elsewhere]");
  const bar = document.querySelector("[data-osint-bar]");
  const panel = document.querySelector("[data-osint-lookup]");
  const sections = [...document.querySelectorAll("[data-osint-section]")];
  const cards = [...document.querySelectorAll("[data-osint-tool]")];
  const collectionOf = new Map(sections.map((section) => [section.id, section.dataset.collection]));
  const sectionOrder = [...sections];
  const cardOrder = new Map(sections.map((section) => [section, [...section.querySelectorAll("[data-osint-tool]")]]));
  const sectionOf = new Map(cards.map((card) => [card, card.closest("[data-osint-section]")]));
  const info = new Map(cards.map((card) => [card, {
    name: card.dataset.name || "",
    nameWords: split(card.dataset.name || ""),
    tags: split(card.dataset.tags || ""),
    words: split(card.dataset.terms),
    title: card.querySelector("h3 a")?.firstChild?.textContent || "",
    lookup: card.dataset.lookup ? JSON.parse(card.dataset.lookup) : null
  }]));
  const toolHosts = new Set(cards.map((card) => card.querySelector(".osint-host")?.textContent.trim().toLowerCase()).filter(Boolean));
  const titleOf = (id) => tabs.find((tab) => tab.dataset.linksTab === id)?.querySelector(".links-tab-name")?.textContent.trim() || id;
  const sizeOf = (id) => cards.filter((card) => sectionOf.get(card).dataset.collection === id).length;
  const state = { coll: collectionIds[0], cat: "all", q: "", free: false };

  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1)).replace(/^collection-/, "");
    if (collectionOf.has(id)) Object.assign(state, { coll: collectionOf.get(id), cat: id });
    else Object.assign(state, { coll: collectionIds.includes(id) ? id : collectionIds[0], cat: "all" });
  };
  const toHash = () => {
    const hash = state.cat !== "all" ? state.cat : state.coll !== collectionIds[0] ? state.coll : "";
    history.replaceState(null, "", `${location.pathname}${location.search}${hash ? `#${hash}` : ""}`);
  };

  /* how well one typed word fits a card: 0 means not at all */
  const wordScore = (card, q) => {
    const { name, nameWords, tags, words } = info.get(card);
    if (name.startsWith(q)) return 10;
    if (nameWords.some((w) => w.startsWith(q))) return 8;
    if (tags.some((w) => w.startsWith(q))) return 5;
    if (words.some((w) => w.startsWith(q))) return 3;
    const alts = expand(q);
    /* synonyms of four letters or fewer ("time", "sun") must match a whole
       word, or "time" would find "timelapse" */
    const fits = (w, a) => w === a || (a.length > 4 && w.startsWith(a));
    if (alts.some((a) => nameWords.includes(a) || tags.some((w) => fits(w, a)))) return 4;
    if (alts.some((a) => words.some((w) => fits(w, a)))) return 2;
    /* a typo against the whole word or the part of it typed so far */
    const near = (w) => [w, w.slice(0, q.length), w.slice(0, q.length + 1)].some((part) => nearlyEqual(part, q));
    if (q.length >= 5 && words.some((w) => w.length >= 4 && near(w))) return 1;
    return 0;
  };

  const showLookups = (kinds) => {
    const list = panel.querySelector("[data-osint-lookup-list]");
    list.replaceChildren();
    const lead = kinds[0];
    let count = 0;
    const seen = new Set();
    for (const kind of kinds) {
      const able = cards.filter((card) => info.get(card).lookup?.[kind.type])
        .sort((a, b) => rank(kind.type, info.get(a).title) - rank(kind.type, info.get(b).title));
      for (const card of able) {
        const template = info.get(card).lookup?.[kind.type];
        const title = info.get(card).title;
        if (!template || seen.has(title + kind.value)) continue;
        seen.add(title + kind.value);
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = fill(template, kind);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        const b = document.createElement("b");
        b.textContent = title;
        const small = document.createElement("small");
        /* a URL or email also gets its domain looked up: say which */
        small.textContent = kind.type === "domain" && kind !== lead ? `domain ${kind.value}` : "";
        const vh = document.createElement("span");
        vh.className = "visually-hidden";
        vh.textContent = " (opens in a new tab)";
        a.append(b, small, vh);
        li.append(a);
        list.append(li);
        count += 1;
      }
    }
    const name = lead.label || lead.value;
    const shown = name.length > 48 ? `${name.slice(0, 45)}…` : name;
    panel.querySelector("[data-osint-lookup-title]").textContent = `Look up ${shown}`;
    panel.querySelector("[data-osint-lookup-note]").textContent = count
      ? `That looks like ${lead.sub ? `an ${lead.sub} hash` : LABELS[lead.type]}. ${count} lookup${count === 1 ? "" : "s"} below, each opening the result in a new tab. Nothing leaves this page until you click.`
      : `That looks like ${LABELS[lead.type]}, but none of these tools takes one directly.`;
    panel.hidden = false;
    return count;
  };

  const apply = () => {
    const query = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const kinds = detect(state.q, toolHosts);
    const types = new Set(kinds.map((kind) => kind.type));
    if (kinds.length) showLookups(kinds); else panel.hidden = true;

    /* Every card is scored, in every collection, so the switcher can say
       how many matches each collection holds; only the active collection
       (and category) is shown. */
    const scores = new Map();
    const matches = new Map(collectionIds.map((id) => [id, 0]));
    let shown = 0;
    for (const section of sections) {
      const coll = section.dataset.collection;
      const inView = coll === state.coll && (state.cat === "all" || section.id === state.cat);
      let inSection = 0, best = 0;
      for (const card of cardOrder.get(section)) {
        let score = 0, hit = !state.free || card.dataset.access === "free";
        if (hit && kinds.length) {
          const lookup = info.get(card).lookup || {};
          hit = Object.keys(lookup).some((type) => types.has(type));
          score = hit ? 1 : 0;
        } else if (hit && query.length) {
          for (const q of query) {
            const s = wordScore(card, q);
            if (!s) { hit = false; break; }
            score += s;
          }
        }
        if (hit) matches.set(coll, matches.get(coll) + 1);
        card.hidden = !(hit && inView);
        scores.set(card, score);
        if (hit && inView) { inSection += 1; best = Math.max(best, score); }
      }
      section.hidden = inSection === 0;
      section.dataset.best = String(best);
      shown += inSection;
    }

    /* best matches first while searching; the original order otherwise */
    const ranking = query.length && !kinds.length;
    for (const section of sections) {
      const order = [...cardOrder.get(section)];
      if (ranking) order.sort((a, b) => scores.get(b) - scores.get(a));
      section.querySelector(".osint-grid").append(...order);
    }
    const sectionsNow = ranking ? [...sectionOrder].sort((a, b) => Number(b.dataset.best) - Number(a.dataset.best)) : sectionOrder;
    for (const section of sectionsNow) section.parentElement.append(section);

    /* the switcher: selection, needle position, and live counts */
    const narrowed = query.length > 0 || kinds.length > 0 || state.free;
    tabs.forEach((tab, index) => {
      const id = tab.dataset.linksTab;
      const selected = id === state.coll;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) {
        switcher.style.setProperty("--active", String(index));
        switcher.style.setProperty("--active-hue", tab.style.getPropertyValue("--coll-hue"));
      }
      tab.querySelector("[data-links-tab-count]").textContent = String(narrowed ? matches.get(id) : sizeOf(id));
      tab.classList.toggle("is-quiet", narrowed && matches.get(id) === 0);
    });
    for (const [id, element] of panels) element.hidden = id !== state.coll;
    const active = panels.get(state.coll);
    input.placeholder = active?.dataset.placeholder || input.placeholder;

    for (const chip of chips) {
      const id = chip.dataset.osintChip;
      chip.hidden = id !== "all" && chip.dataset.collection !== state.coll;
      if (id === state.cat) chip.setAttribute("aria-current", "true");
      else chip.removeAttribute("aria-current");
    }
    if (allChip) allChip.querySelector("[data-osint-all-count]").textContent = String(sizeOf(state.coll));
    free.setAttribute("aria-pressed", String(state.free));

    const size = sizeOf(state.coll);
    /* "OSINT tool" keeps its capitals; "Red-team reference" does not */
    const kind = active?.dataset.kind || "link";
    const noun = /^[A-Z]{2}/.test(kind) ? kind : kind.toLowerCase();
    const filtered = narrowed || state.cat !== "all";
    const others = collectionIds.filter((id) => id !== state.coll && matches.get(id) > 0);
    status.textContent = kinds.length
      ? shown
        ? `${shown} ${titleOf(state.coll)} tool${shown === 1 ? " takes" : "s take"} this`
        : `The lookups come from ${others.map(titleOf).join(" and ") || "other collections"}`
      : filtered ? `${shown} of ${size} ${noun}${size === 1 ? "" : "s"}` : "";

    /* nothing here, but maybe something in another collection */
    empty.hidden = shown !== 0 || kinds.length > 0 || size === 0;
    elsewhere.replaceChildren();
    if (!empty.hidden && narrowed && others.length) {
      elsewhere.append("Found elsewhere: ");
      others.forEach((id, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `${matches.get(id)} in ${titleOf(id)}`;
        button.addEventListener("click", () => select(id, { focus: false }));
        elsewhere.append(...(index ? [", ", button] : [button]));
      });
      elsewhere.append(".");
    }
  };

  /* after a chip or toggle, bring the top of the results back into view */
  const toResults = () => {
    const top = bar.getBoundingClientRect().bottom;
    const first = panel.hidden ? sections.find((section) => !section.hidden) || panels.get(state.coll) : panel;
    if (first && first.getBoundingClientRect().top < top) {
      window.scrollTo({ top: window.scrollY + first.getBoundingClientRect().top - top - 8 });
    }
  };

  /* switching collection: keep the search, drop the category, and play the
     panel's entrance (CSS skips it under reduced motion) */
  const select = (id, { focus = false } = {}) => {
    if (!collectionIds.includes(id)) return;
    const changed = id !== state.coll;
    Object.assign(state, { coll: id, cat: "all" });
    toHash();
    apply();
    const tab = tabs.find((t) => t.dataset.linksTab === id);
    if (focus) tab.focus();
    if (changed) {
      const shown = panels.get(id);
      shown.classList.remove("is-entering");
      void shown.offsetWidth;
      shown.classList.add("is-entering");
      /* drop the class once it has played, or a search that reorders the
         sections would replay it on every keystroke */
      clearTimeout(select.settle);
      select.settle = setTimeout(() => shown.classList.remove("is-entering"), 900);
    }
  };

  /* ---------- the tablist: roles, roving focus, keys ---------- */
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "Collections");
  for (const tab of tabs) {
    const id = tab.dataset.linksTab;
    const target = panels.get(id);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", target.id);
    target.setAttribute("role", "tabpanel");
    target.setAttribute("aria-labelledby", tab.id);
    target.tabIndex = 0;
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      select(id);
    });
    tab.addEventListener("keydown", (event) => {
      const at = tabs.indexOf(tab);
      const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) {
        if (event.key === " ") { event.preventDefault(); select(id); }
        return;
      }
      event.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length].dataset.linksTab, { focus: true });
    });
  }

  for (const chip of chips) {
    chip.addEventListener("click", (event) => {
      event.preventDefault();
      const id = chip.dataset.osintChip;
      state.cat = id === state.cat ? "all" : id;
      toHash();
      apply();
      toResults();
    });
  }
  free.hidden = false;
  free.addEventListener("click", () => { state.free = !state.free; apply(); toResults(); });

  input.addEventListener("input", () => { state.q = input.value; apply(); });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      /* Enter opens the top result: the first lookup, or the best match */
      const first = panel.hidden
        ? sections.find((section) => !section.hidden)?.querySelector("[data-osint-tool]:not([hidden]) h3 a")
        : panel.querySelector("a");
      if (first && state.q.trim()) { event.preventDefault(); first.click(); }
      return;
    }
    if (event.key !== "Escape") return;
    if (input.value) { input.value = ""; state.q = ""; apply(); } else input.blur();
  });
  document.querySelector("[data-osint-reset]")?.addEventListener("click", () => {
    input.value = ""; Object.assign(state, { q: "", cat: "all", free: false });
    toHash();
    apply();
    input.focus();
  });

  /* "/" jumps to search from anywhere outside a text field */
  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    event.preventDefault();
    input.focus();
  });

  addEventListener("hashchange", () => { fromHash(); apply(); });
  search.hidden = false;
  allChip.hidden = false;
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) { input.value = initial; state.q = initial; }
  fromHash();
  apply();
  /* the browser jumped to a category before the other collections were
     hidden, so land on it again now the page has its final height */
  if (state.cat !== "all") document.getElementById(state.cat)?.scrollIntoView();
  requestAnimationFrame(() => requestAnimationFrame(() => { switcher.dataset.ready = ""; }));
}

/* "New" on tools added in the last 30 days, worked out here rather than at
   build time so the generated page does not change with the date. Skipped
   while most of the list is new, when the badge would say nothing. */
function markNew() {
  const cards = [...document.querySelectorAll("[data-osint-tool][data-added]")];
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const fresh = cards.filter((card) => Date.parse(`${card.dataset.added}T00:00:00Z`) >= cutoff);
  if (!fresh.length || fresh.length > cards.length / 2) return;
  for (const card of fresh) {
    const badge = document.createElement("span");
    badge.className = "osint-new";
    badge.textContent = "New";
    card.querySelector("h3").append(badge);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initCommandPalette();
  initSiteHeader();
  initTheme();
  initHeroDither();
  markNew();
  initToolkit();
});
