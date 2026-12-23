// Bash parser: source text to a small syntax tree. Words keep their quoting as
// a list of parts so expansion can split and glob only what was unquoted.

// `line` is the one Bash names. `from`, if it is set, is the line to look at instead.
export class BashSyntax extends Error { constructor(message, line) { super(message); this.line = line; } }
// What Bash says about a ${ } that makes no sense. It names the whole text it was filling in.
export const badSays = ({ own, text = own, word = text, open, q }) => (open && q ? `bad substitution: no closing \`}' in ${word}` : `${text}: bad substitution`);

const RESERVED = new Set(["then", "else", "elif", "fi", "do", "done", "esac", "}"]);
const META = " \t\n;&|<>()";

export class BashParser {
  // bad: every ${ } that makes no sense. said: in a heredoc, the line Bash names, which is the line of its command.
  constructor(source, line = 1, { bad = [], said = 0 } = {}) { this.s = source.replace(/\r\n?/g, "\n"); this.i = 0; this.baseLine = line; this.heredocs = []; this.bad = bad; this.said = said; }
  get place() { let n = this.baseLine; for (let k = 0; k < this.i; k += 1) if (this.s[k] === "\n") n += 1; return n; }
  get line() { return this.said || this.place; }
  get ch() { return this.s[this.i]; }
  has(text) { return this.s.startsWith(text, this.i); }
  fail(message) { throw new BashSyntax(message || (this.ch === undefined ? "syntax error: unexpected end of file" : `syntax error near unexpected token \`${this.ch === "\n" ? "newline" : this.peekToken()}'`), this.line); }
  peekToken() { const m = /^(?:&&|\|\||;;|>>|<<|[;&|<>()]|[^\s;&|<>()]+)/.exec(this.s.slice(this.i)); return m ? m[0] : this.ch; }

  blank() { // spaces, comments and line continuations
    for (;;) {
      if (this.ch === " " || this.ch === "\t") this.i += 1;
      else if (this.has("\\\n")) this.i += 2;
      else if (this.ch === "#") { while (this.ch !== undefined && this.ch !== "\n") this.i += 1; } else return;
    }
  }
  newline() { // past a newline, collecting any heredoc bodies it starts
    this.i += 1;
    for (const doc of this.heredocs.splice(0)) {
      let body = ""; const { place } = this;
      for (;;) {
        if (this.i >= this.s.length) break;
        let end = this.s.indexOf("\n", this.i); if (end < 0) end = this.s.length;
        let text = this.s.slice(this.i, end); this.i = end + 1;
        if (doc.strip) text = text.replace(/^\t+/, "");
        if (text === doc.tag) break;
        body += `${text}\n`;
      }
      doc.redir.body = doc.quoted ? [{ t: "lit", v: body, q: true }] : this.filledIn(body, place, doc.line);
    }
  }
  filledIn(body, place, said) { // a heredoc is one long text in quotes, but a ${ with no } in it only matters once the command runs
    try { return new BashParser(body, place, { bad: this.bad, said }).quotedBody(); } catch (e) {
      if (!(e instanceof BashSyntax) || !e.from) throw e;
      const bad = { t: "bad", q: true, at: e.from, own: body }; this.bad.push(bad); return [bad];
    }
  }
  gap() { for (;;) { this.blank(); if (this.ch === "\n") this.newline(); else return; } }
  keyword() { const m = /^[A-Za-z_!{}[\]]+(?=[\s;&|<>()]|$)/.exec(this.s.slice(this.i, this.i + 12)); return m ? m[0] : ""; }
  takeKeyword(word) { this.gap(); if (this.keyword() !== word) this.fail(); this.i += word.length; }

  parse() {
    try { const list = this.list(() => false); this.gap(); if (this.i < this.s.length) this.fail(); return list; }
    catch (e) { if (e instanceof BashSyntax) e.from ??= this.bad.find((b) => b.own.includes("\n"))?.at; throw e; } // a ${ that ran on over a few lines is why the rest looks wrong
  }
  list(stop) {
    const items = [];
    for (;;) {
      this.gap();
      if (this.i >= this.s.length || stop() || this.ch === ")" || this.has(";;") || RESERVED.has(this.keyword())) break;
      const { line } = this; const item = { first: this.pipeline(), rest: [], line };
      for (;;) {
        this.blank();
        const op = this.has("&&") ? "&&" : this.has("||") ? "||" : "";
        if (!op) break;
        this.i += 2; this.gap(); item.rest.push({ op, pipe: this.pipeline() });
      }
      items.push(item); this.blank();
      if (this.ch === ";" && !this.has(";;")) this.i += 1;
      else if (this.ch === "&") { item.background = true; this.i += 1; } else if (this.ch !== "\n" && this.i < this.s.length && this.ch !== ")" && !this.has(";;")) this.fail();
    }
    return items;
  }
  body(...ends) { const items = this.list(() => ends.includes(this.keyword())); if (!items.length) this.fail(); return items; }
  pipeline() {
    let negate = false;
    while (this.keyword() === "!") { negate = !negate; this.i += 1; this.blank(); }
    const cmds = [this.command()];
    for (;;) {
      this.blank();
      if (this.ch !== "|" || this.has("||")) break;
      this.i += 1; const both = this.ch === "&"; if (both) { this.i += 1; cmds.at(-1).redirs.push({ fd: 2, op: ">&", target: [{ t: "lit", v: "1" }] }); }
      this.gap(); cmds.push(this.command());
    }
    return { cmds, negate };
  }
  command() {
    const { line } = this; const word = this.keyword(); let node = null;
    switch (word) {
      case "if": node = this.ifCommand(); break;
      case "while": case "until": { this.i += 5; const test = this.body("do"); this.takeKeyword("do"); const body = this.body("done"); this.takeKeyword("done"); node = { t: "while", until: word === "until", test, body }; break; }
      case "for": node = this.forCommand(); break;
      case "case": node = this.caseCommand(); break;
      case "{": { this.i += 1; const body = this.body("}"); this.takeKeyword("}"); node = { t: "group", body }; break; }
      case "[[": { this.i += 2; const test = this.cond(); this.gap(); if (!this.has("]]")) this.fail(); this.i += 2; node = { t: "cond", test }; break; }
      case "function": { this.i += 8; this.blank(); const name = /^[^\s(){}]+/.exec(this.s.slice(this.i))?.[0]; if (!name) this.fail(); this.i += name.length; this.blank(); if (this.ch === "(") { this.i += 1; this.blank(); if (this.ch !== ")") this.fail(); this.i += 1; } this.gap(); node = { t: "func", name, body: this.command() }; break; }
      default:
    }
    if (!node && this.has("((")) { const expr = this.arith(2); node = { t: "arith", expr }; }
    if (!node && this.ch === "(") { this.i += 1; const body = this.list(() => false); this.gap(); if (this.ch !== ")") this.fail(); this.i += 1; node = { t: "subshell", body }; }
    if (!node) {
      const fn = /^([A-Za-z_][\w-]*)[ \t]*\([ \t]*\)/.exec(this.s.slice(this.i));
      if (fn) { this.i += fn[0].length; this.gap(); node = { t: "func", name: fn[1], body: this.command() }; }
    }
    if (!node) return this.simple(line);
    node.line = line; node.redirs = [];
    if (node.t !== "func") for (;;) { this.blank(); const r = this.redirect(); if (!r) break; node.redirs.push(r); }
    return node;
  }
  ifCommand() {
    this.i += this.keyword().length; const test = this.body("then"); this.takeKeyword("then"); const body = this.body("elif", "else", "fi"); this.gap();
    let orelse = null;
    if (this.keyword() === "elif") return { t: "if", test, body, orelse: [this.elif()] };
    if (this.keyword() === "else") { this.i += 4; orelse = this.body("fi"); }
    this.takeKeyword("fi"); return { t: "if", test, body, orelse };
  }
  elif() { const { line } = this; return { first: { cmds: [Object.assign(this.ifCommand(), { redirs: [], line })] }, rest: [], line }; }
  forCommand() {
    this.i += 3; this.blank();
    if (this.has("((")) {
      const parts = this.arith(2).text.split(";"); if (parts.length !== 3) this.fail("syntax error: arithmetic expression required");
      this.blank(); if (this.ch === ";") this.i += 1;
      this.takeKeyword("do"); const body = this.body("done"); this.takeKeyword("done"); return { t: "forc", parts, body };
    }
    const name = /^[A-Za-z_]\w*/.exec(this.s.slice(this.i))?.[0]; if (!name) this.fail(); this.i += name.length; this.gap();
    let words = null;
    if (this.keyword() === "in") { this.i += 2; words = []; for (;;) { this.blank(); if (this.ch === ";" || this.ch === "\n") { break; } const w = this.word(); if (!w) this.fail(); words.push(w); } }
    this.blank(); if (this.ch === ";") this.i += 1;
    this.takeKeyword("do"); const body = this.body("done"); this.takeKeyword("done"); return { t: "for", name, words, body };
  }
  caseCommand() {
    this.i += 4; this.blank(); const word = this.word() || this.fail(); this.takeKeyword("in"); const clauses = [];
    for (;;) {
      this.gap(); if (this.keyword() === "esac") break; if (this.ch === "(") this.i += 1;
      const patterns = []; do { if (patterns.length) this.i += 1; this.blank(); patterns.push(this.word() || this.fail()); this.blank(); } while (this.ch === "|");
      if (this.ch !== ")") this.fail(); this.i += 1;
      const body = this.list(() => this.keyword() === "esac"); let end = ";;"; this.gap();
      if (this.has(";;&")) { end = ";;&"; this.i += 3; } else if (this.has(";;")) this.i += 2; else if (this.has(";&")) { end = ";&"; this.i += 2; }
      clauses.push({ patterns, body, end });
    }
    this.takeKeyword("esac"); return { t: "case", word, clauses };
  }
  simple(line) {
    const node = { t: "simple", line, assigns: [], words: [], redirs: [] };
    for (;;) {
      this.blank();
      const redir = this.redirect(); if (redir) { node.redirs.push(redir); continue; }
      if (this.ch === undefined || "\n;&|()".includes(this.ch)) { if (this.ch === "(" && node.words.length) this.fail(); break; }
      const declares = node.words.length && ["declare", "local", "export", "readonly", "typeset"].includes(plain(node.words[0]));
      const assign = !node.words.length || declares ? this.assignment() : null;
      if (assign) { if (declares) node.words.push([{ t: "assign", assign }]); else node.assigns.push(assign); continue; }
      const word = this.word(); if (!word) this.fail(); node.words.push(word);
    }
    if (!node.words.length && !node.assigns.length && !node.redirs.length) this.fail();
    return node;
  }
  assignment() {
    const m = /^([A-Za-z_]\w*)(\[)?/.exec(this.s.slice(this.i)); if (!m) return null;
    const start = this.i; this.i += m[0].length; let index = null;
    if (m[2]) { index = this.until("]"); if (index === null) { this.i = start; return null; } }
    const append = this.has("+="); if (!append && this.ch !== "=") { this.i = start; return null; }
    this.i += append ? 2 : 1;
    if (this.ch === "(" && !m[2]) {
      const { line } = this; this.i += 1; const items = [];
      for (;;) {
        this.gap(); if (this.ch === ")") { this.i += 1; break; } if (this.ch === undefined) throw new BashSyntax("unexpected EOF while looking for matching `)'", line);
        let k = null; if (this.ch === "[") { const at = this.i; this.i += 1; k = this.until("]"); if (k === null || this.ch !== "=") { this.i = at; k = null; } else this.i += 1; }
        items.push({ key: k, word: this.word() || (k ? [] : this.fail()) });
      }
      return { name: m[1], append, items };
    }
    return { name: m[1], index, append, word: this.word() || [] };
  }
  until(close) { // a subscript: parts up to the matching bracket
    const parts = []; let text = ""; let depth = 0; const flush = () => { if (text) parts.push({ t: "lit", v: text }); text = ""; };
    for (;;) {
      if (this.ch === undefined || this.ch === "\n") return null;
      if (this.ch === close && !depth) { this.i += 1; flush(); return parts; }
      if (this.ch === "[") depth += 1; if (this.ch === "]") depth -= 1;
      if (this.ch === "$") { flush(); parts.push(...[this.dollar(true)].flat()); } else if (this.ch === '"') { flush(); parts.push(...this.doubleQuoted()); } else if (this.ch === "'") { flush(); parts.push(this.singleQuoted()); } else { text += this.ch; this.i += 1; }
    }
  }
  redirect() {
    const m = /^(\d*|&)(<<<|<<-|<<|<>|>>|>\||>&|<&|>|<)/.exec(this.s.slice(this.i, this.i + 8)); if (!m) return null;
    if (/^[<>]\(/.test(this.s.slice(this.i, this.i + 2)) && m[1] === "") return null; // process substitution is a word
    this.i += m[0].length; const op = m[2]; const redir = { op, fd: m[1] === "&" ? "&" : m[1] === "" ? (op[0] === "<" ? 0 : 1) : Number(m[1]) };
    this.blank();
    const word = this.word(); if (!word) this.fail();
    if (op === "<<" || op === "<<-") this.heredocs.push({ tag: word.map((p) => p.v).join(""), quoted: word.some((p) => p.q), strip: op === "<<-", redir, line: this.line }); else redir.target = word;
    return redir;
  }

  /* ---------- words ---------- */
  // Tells each ${ } that makes no sense which text it was part of.
  called(parts, from, to = this.i, key = "text") { for (const p of parts) if (p.t === "bad") p[key] ??= this.s.slice(from, to); return parts; }
  word(stop = META) {
    const from = this.i; const parts = []; let text = ""; const flush = () => { if (text) parts.push({ t: "lit", v: text }); text = ""; };
    for (;;) {
      const { ch } = this;
      if (ch === undefined) break;
      if ((ch === "<" || ch === ">") && this.s[this.i + 1] === "(" && stop === META) { flush(); this.i += 2; const body = this.list(() => false); if (this.ch !== ")") this.fail(); this.i += 1; parts.push({ t: "proc", body, out: ch === ">" }); continue; }
      if (stop.includes(ch)) break;
      if (ch === "\\") { if (this.s[this.i + 1] === "\n") { this.i += 2; continue; } flush(); parts.push({ t: "lit", v: this.s[this.i + 1] ?? "\\", q: true }); this.i += 2; continue; }
      if (ch === "'") { flush(); parts.push(this.singleQuoted()); continue; }
      if (ch === '"') { flush(); parts.push(...this.doubleQuoted()); continue; }
      if (ch === "$" || ch === "`") { flush(); parts.push(...[this.dollar(false)].flat()); continue; }
      text += ch; this.i += 1;
    }
    flush(); return parts.length ? this.called(this.called(parts, from), from, this.i, "word") : null;
  }
  singleQuoted() { const end = this.s.indexOf("'", this.i + 1); if (end < 0) this.fail("unexpected EOF while looking for matching `''"); const v = this.s.slice(this.i + 1, end); this.i = end + 1; return { t: "lit", v, q: true }; }
  quotedRun(end, line) {
    const from = this.i; const parts = []; let text = ""; const flush = () => { if (text) parts.push({ t: "lit", v: text, q: true }); text = ""; };
    for (;;) {
      const { ch } = this;
      if (ch === undefined) { if (end) throw new BashSyntax(`unexpected EOF while looking for matching \`${end}'`, line); break; }
      if (ch === end) { this.i += 1; break; }
      if (ch === "\\") { const next = this.s[this.i + 1]; this.i += 2; if (next === "\n") continue; text += next !== undefined && `$\`\\${end || ""}`.includes(next) ? next : `\\${next ?? ""}`; continue; }
      if (ch === "$" || ch === "`") { flush(); parts.push(...[this.dollar(true)].flat()); continue; }
      text += ch; this.i += 1;
    }
    flush(); return this.called(parts, from, end ? this.i - 1 : this.i);
  }
  doubleQuoted() { const { line } = this; this.i += 1; const parts = this.quotedRun('"', line); return parts.length ? parts : [{ t: "lit", v: "", q: true }]; }
  quotedBody() { return this.quotedRun(null); }
  dollar(q) {
    if (this.ch === "`") {
      let body = ""; const { line, place, said } = this; this.i += 1; while (this.ch !== "`") { if (this.ch === undefined) throw new BashSyntax("unexpected EOF while looking for matching ``'", line); if (this.ch === "\\" && "`$\\".includes(this.s[this.i + 1])) this.i += 1; body += this.ch; this.i += 1; } this.i += 1;
      return { t: "cmd", body: new BashParser(body, place, { bad: this.bad, said }).parse(), q };
    }
    const next = this.s[this.i + 1];
    if (this.has("$((")) { const save = this.i; try { this.i += 1; const expr = this.arith(2); return { t: "arith", expr, q }; } catch (e) { if (!(e instanceof BashSyntax)) throw e; this.i = save; } }
    if (next === "(") { this.i += 2; const { line } = this; const docs = this.heredocs; this.heredocs = []; const body = this.list(() => false); this.gap(); this.heredocs = docs; if (this.ch !== ")") throw new BashSyntax("unexpected EOF while looking for matching `)'", line); this.i += 1; return { t: "cmd", body, q }; }
    if (next === "{") return this.braceParam(q);
    if (next === "'" && !q) { this.i += 1; let v = ""; this.i += 1; while (this.ch !== "'") { if (this.ch === undefined) this.fail("unexpected EOF while looking for matching `''"); if (this.ch === "\\") { v += this.s.slice(this.i, this.i + 2); this.i += 2; } else { v += this.ch; this.i += 1; } } this.i += 1; return { t: "lit", v: ansi(v), q: true }; }
    const m = /^\$([A-Za-z_]\w*|[0-9@*#?$!-])/.exec(this.s.slice(this.i));
    if (!m) { this.i += 1; return { t: "lit", v: "$", q }; }
    this.i += m[0].length; return { t: "var", name: m[1], q };
  }
  braceParam(q) {
    const start = this.i; const { line, place } = this; const node = { t: "var", q };
    try {
      if (this.param(node, line)) return node;
      // This one makes no sense. Bash finds where it ends and reads on: it only says so when the command runs.
      for (this.i = start + 2; this.ch !== "}";) {
        const { ch } = this; if (ch === undefined) throw new BashSyntax("unexpected EOF while looking for matching `}'", line);
        if (ch === "\\") this.i += 2; else if (ch === '"') this.doubleQuoted(); else if (ch === "'") this.singleQuoted(); else if (ch === "$" || ch === "`") this.dollar(q); else this.i += 1;
      }
      this.i += 1; const bad = { t: "bad", q, at: place, own: this.s.slice(start, this.i), open: node.open && !node.length }; this.bad.push(bad); return bad;
    } catch (e) { if (e instanceof BashSyntax && e.message.startsWith("unexpected EOF")) e.from = place; throw e; }
  }
  closes() { // does the "[" here have its "]" before the ${ } around it ends?
    let depth = 0; let braces = 0;
    for (let k = this.i; k < this.s.length && this.s[k] !== "\n"; k += 1) {
      const c = this.s[k];
      if (c === "\\") k += 1; else if (c === '"' || c === "'") { k = this.s.indexOf(c, k + 1); if (k < 0) return false; } else if (c === "{") braces += 1; else if (c === "}") { if (!braces) return false; braces -= 1; } else if (!braces && c === "[") depth += 1; else if (!braces && c === "]") { depth -= 1; if (!depth) return true; }
    }
    return false;
  }
  param(node, line) { // the inside of a ${ }, and its end; false if it makes no sense
    this.i += 2;
    if (/^#(?:[A-Za-z_]\w*|\d+|[@*#?$!-])[}[]/.test(this.s.slice(this.i))) { node.length = true; this.i += 1; } else if (this.ch === "!" && /[A-Za-z_]/.test(this.s[this.i + 1] || "")) { node.indirect = true; this.i += 1; }
    const m = /^(?:[A-Za-z_]\w*|\d+|[@*#?$!-])/.exec(this.s.slice(this.i)); if (!m) return false;
    node.name = m[0]; this.i += m[0].length;
    if (this.ch === "[") { node.open = !this.closes(); if (node.open) return false; this.i += 1; node.index = this.until("]"); }
    if (this.ch === "}") { this.i += 1; return true; }
    const op = /^(?:##|#|%%|%|\/\/|\/#|\/%|\/|\^\^|\^|,,|,|:[-=?+]|[-=?+]|:|@[QUuLE])/.exec(this.s.slice(this.i)); if (!op || node.length) return false;
    node.op = op[0]; this.i += op[0].length;
    const letter = node.q && ":-+=?".includes(node.op.at(-1)); // in double quotes a ' here is an ordinary letter, though it still has to have a partner
    const arg = (stops) => { // an operand, up to an unquoted stop character
      const from = this.i; const parts = []; let text = ""; let open = 0; const flush = () => { if (text) parts.push({ t: "lit", v: text }); text = ""; };
      for (;;) {
        const { ch } = this; if (ch === undefined) throw new BashSyntax(`unexpected EOF while looking for matching \`${open ? "'" : "}"}'`, open || line);
        if (stops.includes(ch) && !open) break;
        if (ch === "\\") { flush(); parts.push({ t: "lit", v: this.s[this.i + 1], q: true }); this.i += 2; } else if (ch === "'" && !letter) { flush(); parts.push(this.singleQuoted()); } else if (ch === '"' && !open) { flush(); parts.push(...this.doubleQuoted()); } else if (ch === "$" || ch === "`") { flush(); parts.push(...[this.dollar(node.q)].flat()); } else { if (ch === "'") open = open ? 0 : this.line; text += ch; this.i += 1; }
      }
      flush(); return this.called(parts, from);
    };
    if (node.op === ":") { node.arg = arg(":}"); if (this.ch === ":") { this.i += 1; node.arg2 = arg("}"); } else if (!node.arg.length) return false; } else if (node.op[0] === "/") { node.arg = arg("/}"); if (this.ch === "/") { this.i += 1; node.arg2 = arg("}"); } } else node.arg = arg("}");
    this.i += 1; return true;
  }
  arith(open) { // past "((" to "))": keeps the text, with $ parts ready to expand
    this.i += open; const from = this.i; const parts = []; let text = ""; let depth = 0; let raw = ""; const flush = () => { if (text) parts.push({ t: "lit", v: text }); text = ""; };
    for (;;) {
      const { ch } = this;
      if (ch === undefined) this.fail("unexpected EOF while looking for matching `)'");
      if (ch === ")" && !depth) { if (this.s[this.i + 1] !== ")") this.fail(); this.i += 2; flush(); return { parts: this.called(parts, from, this.i - 2), text: raw }; }
      if (ch === "(") depth += 1; if (ch === ")") depth -= 1;
      if (ch === "$" || ch === "`") { flush(); const at = this.i; parts.push(...[this.dollar(true)].flat()); raw += this.s.slice(at, this.i); } else { if (ch !== '"') text += ch; raw += ch; this.i += 1; }
    }
  }
  /* ---------- [[ ... ]] ---------- */
  cond() { let left = this.condAnd(); for (;;) { this.gap(); if (!this.has("||")) return left; this.i += 2; left = { op: "||", left, right: this.condAnd() }; } }
  condAnd() { let left = this.condNot(); for (;;) { this.gap(); if (!this.has("&&")) return left; this.i += 2; left = { op: "&&", left, right: this.condNot() }; } }
  condNot() {
    this.gap(); if (this.ch === "!" && /\s/.test(this.s[this.i + 1])) { this.i += 1; return { op: "!", value: this.condNot() }; }
    if (this.ch === "(") { this.i += 1; const inner = this.cond(); this.gap(); if (this.ch !== ")") this.fail(); this.i += 1; return inner; }
    const unary = /^-[a-zA-Z](?=\s)/.exec(this.s.slice(this.i)); if (unary) { this.i += 2; this.blank(); return { op: unary[0], value: this.word() || this.fail() }; }
    const left = this.word() || this.fail(); this.blank();
    const op = /^(?:==|=~|!=|=|<|>|-(?:eq|ne|lt|le|gt|ge|nt|ot)(?=\s))/.exec(this.s.slice(this.i))?.[0]; if (!op) return { op: "-n", value: left };
    this.i += op.length; this.blank(); return { op, left, right: (op === "=~" ? this.regexWord() : this.word()) || this.fail() };
  }
  regexWord() { // an unquoted ERE may hold ( ) and |
    const parts = []; let depth = 0;
    for (;;) {
      if (this.ch === undefined || (!depth && /\s/.test(this.ch))) break;
      if (this.ch === "(" || this.ch === ")" || this.ch === "|") { if (this.ch === "(") depth += 1; if (this.ch === ")") depth -= 1; parts.push({ t: "lit", v: this.ch }); this.i += 1; continue; }
      if (depth && this.ch === " ") { parts.push({ t: "lit", v: " " }); this.i += 1; continue; }
      if (this.ch === "\\") { parts.push({ t: "lit", v: this.s.slice(this.i, this.i + 2) }); this.i += 2; continue; }
      if ("<>&;".includes(this.ch)) { parts.push({ t: "lit", v: this.ch }); this.i += 1; continue; }
      const piece = this.word(`${META}\\`); if (!piece) break; parts.push(...piece);
    }
    return parts.length ? parts : null;
  }
}
export const plain = (word) => (word.every((p) => p.t === "lit") ? word.map((p) => p.v).join("") : null);
export const ansi = (text) => text.replace(/\\(x[0-9a-fA-F]{1,2}|u[0-9a-fA-F]{1,4}|[0-7]{1,3}|[\s\S])/g, (all, c) => (c[0] === "x" && c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c[0] === "u" && c.length > 1 ? String.fromCodePoint(parseInt(c.slice(1), 16)) : /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", e: "\x1b", E: "\x1b", f: "\f", v: "\v", "?": "?" }[c] ?? all));
