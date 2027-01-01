// What an empty search shows, and what a search has until the indexes arrive.
export const commandItems = [
  { label: "Home", detail: "Writeups, Observer, and threat-actor dossiers", href: "/" },
  { label: "Writeups", detail: "Hack The Box and TryHackMe archive", href: "/writeups/" },
  { label: "CPTS", detail: "Pentest commands by stage, searchable by port, service or tool", href: "/cpts/", terms: ["cpts", "arsenal", "pentest", "commands", "tools"] },
  { label: "Links", detail: "OSINT toolkit, red-team references and utilities: paste an IP, domain, hash or coordinates to look it up", href: "/links/", terms: ["links", "osint", "tools", "lookup", "red team", "pentest", "cheat sheet"] },
  { label: "Talks", detail: "Talks with an in-browser slide viewer and PDF download", href: "/talks/", terms: ["talks", "slides", "presentation"] },
  { label: "Breakpoint", detail: "A coding game: security scripting challenges in Python, Bash and PowerShell, with a field manual", href: "/breakpoint/", terms: ["breakpoint", "game", "coding", "learn", "python", "bash", "powershell"] },
  { label: "Ports bingo", detail: "Learn network ports by playing bingo, with four levels and a new card every day", href: "/breakpoint/bingo/", terms: ["bingo", "ports", "game", "quiz"] },
  { label: "Operation Heatmap", detail: "OSINT exercise: find one person from what they post, then expose the crew behind them", href: "/activity/", terms: ["heatmap", "osint", "exercise", "geolocation", "investigation", "game"] },
  { label: "Observer", detail: "Multi-domain operational lookup for endpoint, identity, network, cloud and DFIR", href: "/observer/", terms: ["observer", "ports", "events", "techniques", "services"] },
  { label: "Watchfloor", detail: "Vulnerabilities under attack, new critical CVEs and threat reports, refreshed through the day. Looks up any CVE", href: "/watchfloor/", terms: ["watchfloor", "cve", "cves", "vulnerabilities", "kev", "exploited", "threat intel", "cti", "news", "epss", "cvss", "patch"] },
  { label: "Watchfloor wall screen", detail: "Watchfloor for a second monitor: new exploited flaws, headlines and charts in turn, and a red bar when your stack is hit", href: "/watchfloor/wall/", terms: ["wall", "wall screen", "wallboard", "dashboard", "second monitor", "full screen", "kiosk", "soc"] },
  { label: "Outbreaks", detail: "A malware museum: set off twelve famous infections, then stop each one the way it was really stopped", href: "/outbreaks/", terms: ["outbreaks", "malware museum", "museum", "virus", "viruses", "worm", "ransomware", "history", "retro"] },
  { label: "Space desk", detail: "Every working satellite, live on a globe, and the security stories of twelve of them", href: "/space-desk/", terms: ["space desk", "satellites", "satellite tracker", "orbit", "globe", "space", "starlink", "satcom", "sky"] },
  { label: "Internet weather", detail: "What is offline, under attack and being scanned today, on one live map", href: "/internet-weather/", terms: ["internet weather", "weather", "outages", "outage map", "attack map", "threat map", "ddos", "bgp", "port scans", "live map"] },
  { label: "Bitboard", detail: "Subnets, number bases, encodings, sizes, timestamps and permissions, worked out on a board you can click", href: "/bitboard/", terms: ["bitboard", "subnet", "subnetting", "cidr", "converter", "convert", "calculator", "binary", "hex", "conversions"] },
  { label: "Packets", detail: "Follow a message across a network layer by layer, with or without HTTPS and a VPN, or take a packet apart byte by byte", href: "/packets/", terms: ["packets", "packet", "encapsulation", "osi", "osi model", "tcp/ip", "headers", "mtu", "how networks work"] },
  { label: "Certificates", detail: "How a browser knows who it is talking to: check a chain, sign a message, get a certificate, or decode one", href: "/certificates/", terms: ["certificates", "certificate", "pki", "ca", "certificate authority", "x509", "tls", "ssl", "https"] },
  { label: "Quantum", detail: "What a qubit is, how two are linked, and what a large quantum computer would break", href: "/quantum/", terms: ["quantum", "qubit", "quantum computing", "quantum computer"] },
  { label: "Inside Linux", detail: "One small server, opened up: what runs, who may open what, and what gets written down", href: "/linux/", terms: ["inside linux", "linux", "linux internals"] },
  { label: "Inside Windows", detail: "One office computer, opened up: what runs, who may open what, and what the logs keep", href: "/windows/", terms: ["inside windows", "windows", "windows internals"] },
  { label: "Signing in", detail: "Passwords, codes, passkeys, Kerberos and tokens: what is sent, what a thief gets, and how long it goes on working", href: "/signing-in/", terms: ["signing in", "sign in", "login", "log in", "logon", "authentication"] },
  { label: "Invisible signals", detail: "Slide a dial from a door badge to a satellite: what each signal gives away, who can fake it, and what jamming does to GPS", href: "/signals/", terms: ["invisible signals", "signals", "radio", "wireless", "rf", "radio spectrum"] },
  { label: "VMs and containers", detail: "What keeps two apps apart on one computer: hypervisors, a container built wall by wall, a real image, and the ways out", href: "/vms-and-containers/", terms: ["vms and containers", "containers", "container", "virtual machines", "virtual machine", "vm", "vms", "hypervisor", "hypervisors", "virtualisation", "virtualization"] },
  { label: "Active Directory", detail: "The list that a company runs on: who can change what, which policy wins, how the copies keep up, and the way up from one person to everything", href: "/active-directory/", terms: ["active directory", "ad", "ad ds", "windows domain"] },
  { label: "DNS", detail: "How a name is looked up, who can read it on the way, how an answer is faked, what it does for mail, and messages hidden in names", href: "/dns/", terms: ["dns", "domain name system", "name resolution"] },
  { label: "The cloud", detail: "Who may do what in a cloud account, how files are left open, what a stolen key opens and what ends it, and what is written down", href: "/cloud/", terms: ["cloud", "cloud security", "cloud account"] },
  { label: "How a web page works", detail: "What a browser fetches, what a visitor can change, what one site may do with another, and what a stranger's script could reach", href: "/web-pages/", terms: ["web page", "web pages", "web security", "browser security"] },
  { label: "Field guides", detail: "Working references for MSSP tools, starting with Google SecOps UDM search", href: "/field-guides/", terms: ["field guides", "secops", "chronicle", "udm", "siem", "mssp"] },
  { label: "Threat Actors", detail: "Source-resolved CTI dossiers, designations, campaigns, TTPs, and indicators", href: "/#threat-actors" }
];

// writeups and talk slides carry "words": the distinctive words of their
// text, so a search for a tool or technique finds the page that uses it
const INDEXES = ["/writeups/search.json", "/talks/index.json", "/threat-actors/index.json", "/links/index.json", "/field-guides/index.json", "/cpts/index.json", "/observer/index.json", "/breakpoint/index.json", "/outbreaks/index.json", "/space-desk/index.json", "/internet-weather/index.json", "/bitboard/index.json", "/packets/index.json", "/certificates/index.json", "/quantum/index.json", "/linux/index.json", "/windows/index.json", "/signing-in/index.json", "/signals/index.json", "/vms-and-containers/index.json", "/active-directory/index.json", "/dns/index.json", "/cloud/index.json", "/web-pages/index.json"];
const LIMIT = 9;
const PER_SECTION = 4;

const plainWords = (text) => text.replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Lower-case text is worked out once, not on every key press: there are over
// two thousand entries. section is the index an entry came from.
export const prepare = (items, section) => items.map((item) => {
  const label = item.label.toLowerCase();
  const terms = (item.terms || []).map((term) => term.toLowerCase());
  const own = `${label} ${item.detail} ${terms.join(" ")}`.toLowerCase();
  return { item, section, label, terms, own, plain: ` ${plainWords(label)}`, all: `${own} ${item.type || ""} ${item.category || ""} ${item.words || ""}`.toLowerCase() };
});

let entries = prepare(commandItems, 0);
let entriesPromise = null;
let vocabulary = null; // set once every index has been tried

const loadEntries = () => {
  entriesPromise ??= Promise.all(INDEXES.map((url) => fetch(url, { cache: "default" })
    .then((response) => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
    .catch(() => ({ entries: [] }))))
    .then((documents) => {
      entries = [...entries, ...documents.flatMap((doc, i) => prepare(Array.isArray(doc.entries) ? doc.entries : [], i + 1))];
      vocabulary = vocabularyOf(entries);
    });
  return entriesPromise;
};

const normalizeQuery = (value) => value.trim().toLowerCase().replace(/\s+/g, " ");

// Best first: the label itself, a label that starts with the query, one that holds
// it as a whole word, a term that is the query, a label with a word that starts
// with it, then any label holding it. So "pki" is the subject before it is PKINIT.
// After those, entries whose own text holds more of the words: a match only in
// the category or the body words counts for less.
const rank = (entry, query, words) => {
  if (entry.label === query) return 0;
  const plain = ` ${plainWords(query)}`, whole = `${entry.plain} `.includes(`${plain} `);
  if (whole && (entry.section === 0 || entry.label.startsWith(query))) return 1; // section 0 is the site's own pages
  if (whole) return 2;
  if (entry.terms.includes(query)) return 3;
  if (entry.label.startsWith(query)) return 4;
  if (entry.plain.includes(plain)) return 5;
  if (entry.label.includes(query)) return 6;
  if (words.every((word) => entry.label.includes(word))) return 7;
  return 8 + words.filter((word) => !entry.own.includes(word)).length;
};

// Every word of the query must appear somewhere in an entry. No section takes
// more than a few places unless the others leave room, so 300 levels or 500
// references cannot crowd out a writeup.
const find = (from, query) => {
  const words = query.split(" ");
  const ranked = from.map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => words.every((word) => entry.all.includes(word)))
    .map((found) => ({ ...found, rank: rank(found.entry, query, words) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index);
  const pages = new Set(); const taken = {}; const first = []; const spare = [];
  for (const found of ranked) {
    const { item, section } = found.entry;
    if (pages.has(item.href)) continue; // a page can be in the list above and in its own index
    pages.add(item.href);
    taken[section] = (taken[section] || 0) + 1;
    (taken[section] <= PER_SECTION ? first : spare).push(found);
  }
  return [...first.slice(0, LIMIT), ...spare.slice(0, Math.max(0, LIMIT - first.length))]
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ entry }) => entry.item);
};

/* ---------- typing mistakes ---------- */
// The words of every label and term, with how often each is used.
export const vocabularyOf = (from) => {
  const words = new Map();
  for (const { plain, terms } of from) for (const word of `${plain} ${plainWords(terms.join(" "))}`.split(" ")) if (word.length > 2 && !/\d/.test(word)) words.set(word, (words.get(word) || 0) + 1);
  return words;
};

// How many letters are wrong, missing, extra or swapped with the next one.
const mistakes = (a, b, most) => {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let above = []; let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], above[j - 2] + 1);
    }
    if (Math.min(...next) > most) return most + 1;
    above = row; row = next;
  }
  return row[b.length];
};

// The query with its unknown words put right, or null. Numbers are left alone:
// event 4624 and event 4634 are one digit apart and nothing alike.
const corrected = (from, words, known) => {
  const fixed = words.map((word) => {
    if (word.length < 4 || /[^\p{L}]/u.test(word) || from.some((entry) => entry.all.includes(word))) return word;
    let best = null;
    for (const [candidate, uses] of known) {
      const off = mistakes(word, candidate, word.length > 7 ? 2 : 1); if (off > (word.length > 7 ? 2 : 1)) continue;
      const score = off * 10 + (candidate[0] === word[0] ? 0 : 5) - Math.min(uses, 40) / 10;
      if (!best || score < best.score) best = { candidate, score };
    }
    return best ? best.candidate : word;
  });
  return fixed.some((word, i) => word !== words[i]) ? fixed.join(" ") : null;
};

// A whole CVE number can always be looked up, whether or not a page mentions it.
const cveLookup = (query) => {
  const [, year, number] = /^cve[\s-]*((?:19|20)\d\d)[\s-]+(\d{4,7})$/.exec(query) ?? []; if (!year) return [];
  return [{ label: `Look up CVE-${year}-${number}`, detail: "Watchfloor · Score, chance of attack and what is affected", href: `/watchfloor/?cve=CVE-${year}-${number}` }];
};

// { items, instead }: instead is the query that was used, if the one typed found nothing.
export const searchEntries = (from, typed, known = null) => {
  const query = normalizeQuery(typed);
  if (!query) return { items: from.filter((entry) => entry.section === 0).map((entry) => entry.item), instead: null };
  const items = [...cveLookup(query), ...find(from, query)].slice(0, LIMIT); if (items.length || !known) return { items, instead: null };
  const instead = corrected(from, query.split(" "), known); const others = instead ? find(from, instead) : [];
  return { items: others, instead: others.length ? instead : null };
};

export function initCommandPalette() {
  if (document.getElementById("command-palette")) return;

  const headerActions = document.querySelector(".header-actions");
  const themeToggle = document.getElementById("theme-toggle");

  const trigger = document.createElement("button");
  trigger.className = "command-trigger";
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", "command-palette");
  trigger.setAttribute("aria-expanded", "false");
  const triggerText = document.createElement("span");
  triggerText.textContent = "Search";
  const triggerKbd = document.createElement("kbd");
  triggerKbd.textContent = "Ctrl K";
  trigger.append(triggerText, triggerKbd);

  if (headerActions instanceof HTMLElement) {
    headerActions.insertBefore(trigger, themeToggle || null);
  }

  const palette = document.createElement("div");
  palette.className = "command-palette";
  palette.id = "command-palette";
  palette.role = "dialog";
  palette.setAttribute("aria-modal", "true");
  palette.setAttribute("aria-label", "Site search");
  palette.hidden = true;

  const panel = document.createElement("div");
  panel.className = "command-panel";

  // ARIA 1.2 combobox: the input owns the listbox and drives the active option
  // via aria-activedescendant (options are not tab stops).
  const input = document.createElement("input");
  input.className = "command-input";
  input.type = "search";
  input.placeholder = "Search writeups, tools, ports, events and levels...";
  input.setAttribute("aria-label", "Search site");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-haspopup", "listbox");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", "command-results");
  input.autocomplete = "off";

  const list = document.createElement("div");
  list.className = "command-results";
  list.id = "command-results";
  list.role = "listbox";
  list.setAttribute("aria-label", "Search results");

  // Says when the results are for a different spelling. Outside the listbox,
  // which may only hold options.
  const note = document.createElement("p");
  note.className = "command-note";
  note.setAttribute("role", "status");

  panel.append(input, note, list);
  palette.append(panel);
  document.body.append(palette);

  let options = [];
  let activeIndex = -1;

  const setExpanded = (isOpen) => {
    input.setAttribute("aria-expanded", isOpen ? "true" : "false");
    trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
  };

  const close = () => {
    palette.hidden = true;
    document.body.classList.remove("command-open");
    setExpanded(false);
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
    trigger.focus({ preventScroll: true });
  };

  const open = () => {
    palette.hidden = false;
    document.body.classList.add("command-open");
    input.value = "";
    render("");
    input.focus(); // at once: waiting a frame loses the first letters on a busy machine
    // The search indexes (a few hundred KB) are only fetched on first open, not at page
    // load: the static commandItems above cover the palette until they land.
    void loadEntries().then(() => {
      if (!palette.hidden) render(normalizeQuery(input.value));
    });
  };

  // Links are other people's sites: open them in a new tab.
  const activate = (item) => {
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
      close();
    } else {
      window.location.href = item.href;
    }
  };

  const setActive = (nextIndex) => {
    if (!options.length) return;
    activeIndex = (nextIndex + options.length) % options.length;
    options.forEach((option, index) => {
      const isActive = index === activeIndex;
      option.classList.toggle("is-active", isActive);
      option.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    input.setAttribute("aria-activedescendant", options[activeIndex].id);
    options[activeIndex].scrollIntoView({ block: "nearest" });
  };

  const render = (query) => {
    const { items: filtered, instead } = searchEntries(entries, query, vocabulary);
    note.textContent = instead ? `Nothing for “${query}”. Showing “${instead}”.` : "";
    // Always offer the Links page's own search, which also recognises
    // pasted IPs, domains, hashes and coordinates.
    if (query) {
      filtered.push({
        label: `Search the links for "${query}"`,
        detail: "Matching tools and references, or one-click lookups for an IP, domain, hash and the like",
        href: `/links/?q=${encodeURIComponent(query)}`
      });
    }
    activeIndex = -1;
    input.removeAttribute("aria-activedescendant");

    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "command-empty";
      empty.textContent = "No matching pages or entries.";
      list.replaceChildren(empty);
      options = [];
      setExpanded(false);
      return;
    }

    options = filtered.map((item, index) => {
      const option = document.createElement("button");
      option.className = "command-item";
      option.type = "button";
      option.id = `command-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.tabIndex = -1;
      const label = document.createElement("strong");
      label.textContent = item.label;
      const detail = document.createElement("span");
      detail.textContent = item.detail;
      option.append(label, detail);
      option.addEventListener("click", () => activate(item));
      return option;
    });

    list.replaceChildren(...options);
    list.scrollTop = 0;
    setExpanded(true);
  };

  trigger.addEventListener("click", open);
  input.addEventListener("input", () => render(normalizeQuery(input.value)));

  palette.addEventListener("click", (event) => {
    if (event.target === palette) close();
  });

  input.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "ArrowDown":
        if (options.length) { event.preventDefault(); setActive(activeIndex + 1); }
        break;
      case "ArrowUp":
        if (options.length) { event.preventDefault(); setActive(activeIndex < 0 ? options.length - 1 : activeIndex - 1); }
        break;
      case "Enter":
        if (!options.length) break;
        event.preventDefault();
        if (activeIndex < 0 && !vocabulary && normalizeQuery(input.value)) {
          // The lists are still coming, and the best match may be in them.
          const sent = input.value;
          note.textContent = "Still loading the search.";
          void loadEntries().then(() => { if (!palette.hidden && input.value === sent) options[0]?.click(); });
          break;
        }
        options[Math.max(activeIndex, 0)].click();
        break;
      case "Tab":
        // Focus trap: the input is the only focusable control in the modal
        // (options use aria-activedescendant), so keep focus here.
        event.preventDefault();
        break;
      default:
        break;
    }
  });

  document.addEventListener("keydown", (event) => {
    const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
    if (!isShortcut) return;
    event.preventDefault();
    palette.hidden ? open() : close();
  });

}
