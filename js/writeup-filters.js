// The rules behind the search box and filters on /writeups/. No page in here,
// so js/writeups.js and the tests share them.

export const DIFFICULTIES = ["easy", "medium", "hard", "insane"];
export const SYSTEMS = ["windows", "linux"];
export const SORTS = ["newest", "oldest", "title"];

// "Windows Server 2016" is Windows; "N/A" and anything else is neither
export const systemOf = (os = "") => SYSTEMS.find((name) => os.toLowerCase().includes(name)) || "";

const termsOf = (query) => query.toLowerCase().split(/\s+/).filter(Boolean);

// Part of a word is enough, but a number is not finished until its digits
// are: "esc1" is not ESC16
const finds = (text, term) => {
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    if (!/\d$/.test(term) || !/\d/.test(text[at + term.length] || "")) return true;
  }
  return false;
};

/**
 * How a writeup answers a search: "direct" when every word is in its details,
 * "mentioned" when the rest are only in its text, "" when it does not match.
 * `words` is the writeup's entry in writeups/search.json, once that has loaded.
 */
export const matchWriteup = (writeup, query, words = "") => {
  const terms = termsOf(query);
  if (!terms.length) return "direct";
  const details = [
    writeup.title, writeup.summary, writeup.path, writeup.folderLabel, writeup.difficulty, writeup.os, writeup.author?.name, ...writeup.tags
  ].join(" ").toLowerCase();
  const missing = terms.filter((term) => !finds(details, term));
  if (!missing.length) return "direct";
  // the start of a word in the text: "kerb" finds "kerberoast"
  const text = ` ${words}`;
  return missing.every((term) => term.length > 2 && finds(text, ` ${term}`)) ? "mentioned" : "";
};

// What each choice is called in the address, and what it is when not there
const PARAMS = { query: ["q", ""], platform: ["platform", "all"], difficulty: ["difficulty", "all"], system: ["os", "all"], sort: ["sort", "newest"] };

/** The choices an address asks for. Anything not on offer is ignored. */
export const filtersFrom = (params, platforms) => {
  const offered = { platform: platforms, difficulty: DIFFICULTIES, system: SYSTEMS, sort: SORTS };
  return Object.fromEntries(
    Object.entries(PARAMS).map(([key, [name, fallback]]) => {
      const value = params.get(name) || "";
      const ok = key === "query" ? value.length <= 100 : offered[key].includes(value);
      return [key, value && ok ? value : fallback];
    })
  );
};

/** Writes the choices into an address, leaving out the ones not made. */
export const filtersInto = (params, filters) => {
  for (const [key, [name, fallback]] of Object.entries(PARAMS)) {
    const value = key === "query" ? filters.query.trim() : filters[key];
    if (value === fallback) params.delete(name);
    else params.set(name, value);
  }
};
