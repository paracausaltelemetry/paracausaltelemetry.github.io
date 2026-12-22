// Code fences in Breakpoint's content: ```kind name option key=value "a quoted path"```
export const FENCE = /^(`{3,}|~{3,})([^\n]*)\n(?:([\s\S]*?)\n)?\1[ \t]*$/gm;

export const attrs = (info) => {
  // Words split on spaces; a "quoted path" keeps its spaces.
  const words = [...info.trim().matchAll(/(\w+=)?"([^"]*)"|\S+/g)].map((m) => (m[2] !== undefined ? (m[1] || "") + m[2] : m[0])); const out = { kind: words.shift() || "", name: "", opts: {} };
  for (const w of words) { const m = /^(\w+)=([\s\S]*)$/.exec(w); if (m) out.opts[m[1]] = m[2]; else if (!out.name) out.name = w; else out.opts[w] = true; }
  return out;
};
