// PowerShell parser. PowerShell reads a line in one of two modes: expression
// mode (1 + $x, "a" -match "b") and argument mode (Get-Content -Path a.txt).
// The parser decides at each pipeline element which mode applies.

export class PsSyntax extends Error { constructor(message, line) { super(message); this.line = line; } }

const OPERATOR = /^-([ci]?)(eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|replace|contains|notcontains|in|notin|split|join|isnot|is|as|f|and|or|xor|band|bor|bxor|shl|shr)(?![\w-])/i;
const KEYWORDS = new Set(["if", "elseif", "else", "foreach", "for", "while", "do", "until", "switch", "function", "filter", "try", "catch", "finally", "throw", "return", "break", "continue", "exit", "param", "begin", "process", "end", "trap", "in"]);
const ASSIGN = /^(?:=|\+=|-=|\*=|\/=|%=|\?\?=)(?!=)/;
const PREC = [["and", "or", "xor"], ["band", "bor", "bxor"], ["eq", "ne", "gt", "ge", "lt", "le", "like", "notlike", "match", "notmatch", "replace", "contains", "notcontains", "in", "notin", "split", "join", "is", "isnot", "as", "shl", "shr"], ["+", "-"], ["*", "/", "%"]];

const BRACE = "Missing closing '}' in statement block or type definition.";
// Reads the name in ${name} from just after the "{": the name, and where the code goes on. (The doubled brackets are PowerShell's own.)
const braced = (text, at, line) => {
  const end = text.indexOf("}", at); if (end < 0) throw new PsSyntax("${{variable}} reference starting is missing the closing '}}'.", line);
  if (end === at) throw new PsSyntax("An empty ${} variable reference was found. A name is required inside the braces.", line);
  return [text.slice(at, end), end + 1];
};

export class PsParser {
  constructor(src, line = 1) { this.s = src.replace(/\r\n?/g, "\n"); this.i = 0; this.base = line; }
  get line() { let n = this.base; for (let k = 0; k < this.i && k < this.s.length; k += 1) if (this.s[k] === "\n") n += 1; return n; }
  get ch() { return this.s[this.i]; }
  rest() { return this.s.slice(this.i); }
  has(t) { return this.s.startsWith(t, this.i); }
  fail(msg) { throw new PsSyntax(msg || (this.ch === undefined ? "Missing closing token: the script ended too early." : `Unexpected token '${this.rest().split(/\s/)[0]}' in expression or statement.`), this.line); }
  blank(newlines = false) { // whitespace, comments, line continuations (backtick-newline)
    for (;;) {
      const c = this.ch;
      if (c === " " || c === "\t" || (newlines && (c === "\n" || c === ";"))) this.i += 1;
      else if (c === "`" && this.s[this.i + 1] === "\n") this.i += 2;
      else if (this.has("<#")) { const end = this.s.indexOf("#>", this.i); this.i = end < 0 ? this.s.length : end + 2; }
      else if (c === "#") { while (this.ch !== undefined && this.ch !== "\n") this.i += 1; } else return;
    }
  }
  nl() { this.blank(true); }
  word() { const m = /^[A-Za-z_][\w-]*/.exec(this.rest()); return m ? m[0] : ""; }
  keyword() { const w = /^[A-Za-z]+(?![\w-])/.exec(this.rest())?.[0]; return w && KEYWORDS.has(w.toLowerCase()) ? w.toLowerCase() : ""; }
  // The line of the last thing read, for something missing after it.
  get lastLine() { let k = this.i; while (k > 0 && /[\s;]/.test(this.s[k - 1])) k -= 1; return this.base + (this.s.slice(0, k).match(/\n/g) ?? []).length; }
  take(text, message = `Missing '${text}'.`, line = this.lastLine) { if (!this.has(text)) throw new PsSyntax(message, line); this.i += text.length; }
  // Past an operator, to the value that has to follow it.
  value(op, line = this.line) { this.nl(); if (this.ch === undefined || ")}|".includes(this.ch)) throw new PsSyntax(`You must provide a value expression following the '${op}' operator.`, line); }
  takeKeyword(k) { this.nl(); if (this.keyword() !== k) this.fail(`Missing '${k}'.`); this.i += k.length; }

  parse() { const body = this.statements(); this.nl(); if (this.i < this.s.length) this.fail(); return body; }
  statements(end = null) {
    const list = [];
    for (;;) {
      this.nl();
      if (this.ch === undefined || (end && this.ch === end)) return list;
      if (this.ch === ")" || this.ch === "}") { if (end) return list; this.fail(); }
      const st = this.statement(); list.push(st);
      this.blank();
      if (this.ch !== undefined && !"\n;})".includes(this.ch) && !["param", "function", "if", "foreach", "for", "while", "switch", "try", "class", "enum"].includes(st.t)) this.fail();
    }
  }
  block() { this.nl(); const { line } = this; this.take("{"); const body = this.statements("}"); this.take("}", BRACE, line); return body; }
  condition() { this.nl(); this.take("("); this.nl(); const e = this.pipeline(); this.nl(); this.take(")"); return e; }
  statement() {
    const line = this.line; const k = this.keyword(); const node = (t, extra) => ({ t, line, ...extra });
    if (this.ch === "[" && /^\[(?:CmdletBinding|Parameter|OutputType|Alias|Validate\w*)\b/i.test(this.rest())) { this.attribute(); this.nl(); return this.statement(); }
    if (/^(?:class|enum)\s+[A-Za-z_]\w*\s*[:{]/i.test(this.rest())) return this.typeStatement(line);
    switch (k) {
      case "if": {
        this.i += 2; const clauses = [{ line, test: this.condition(), body: this.block() }]; let orelse = null;
        for (;;) { const save = this.i; this.nl(); const next = this.keyword(); if (next === "elseif") { const { line: at } = this; this.i += 6; clauses.push({ line: at, test: this.condition(), body: this.block() }); } else if (next === "else") { this.i += 4; orelse = this.block(); break; } else { this.i = save; break; } }
        return node("if", { clauses, orelse });
      }
      case "foreach": { this.i += 7; this.nl(); this.take("("); this.blank(); const v = this.variable(); this.blank(); if (this.keyword() !== "in") this.fail("Missing 'in' after variable in foreach loop."); this.i += 2; this.nl(); const items = this.pipeline(); this.nl(); this.take(")"); return node("foreach", { name: v.name, items, body: this.block() }); }
      case "for": { this.i += 3; this.nl(); this.take("("); const parts = []; for (let n = 0; n < 3; n += 1) { this.nl(); parts.push(this.ch === ";" || this.ch === ")" ? null : this.statement()); this.blank(); if (n < 2) { if (this.ch === ";" || this.ch === "\n") this.i += 1; } } this.nl(); this.take(")"); return node("for", { init: parts[0], test: parts[1], step: parts[2], body: this.block() }); }
      case "while": { this.i += 5; const test = this.condition(); return node("while", { test, body: this.block() }); }
      case "do": { this.i += 2; const body = this.block(); this.nl(); const kind = this.keyword(); if (kind !== "while" && kind !== "until") this.fail("Missing 'while' or 'until' in do loop."); const last = { line: this.line }; this.i += kind.length; return node("do", { last, body, test: this.condition(), until: kind === "until" }); }
      case "switch": return this.switchStatement(line);
      case "function": case "filter": { this.i += k.length; this.blank(); const name = /^[\w-]+(?::[\w-]+)?/.exec(this.rest())?.[0]; if (!name) this.fail("Missing function name."); this.i += name.length; this.blank(); let params = null; if (this.ch === "(") { this.i += 1; params = this.paramList(")"); this.take(")"); } const body = this.scriptBody(); if (params) body.params = params; if (k === "filter") body.filter = true; return node("function", { name: name.replace(/^\w+:/, ""), body }); }
      case "try": { this.i += 3; const body = this.block(); const catches = []; let fin = null; for (;;) { const save = this.i; this.nl(); const next = this.keyword(); if (next === "catch") { this.i += 5; this.blank(); const types = []; while (this.ch === "[") { types.push(this.typeName()); this.blank(); if (this.ch === ",") { this.i += 1; this.blank(); } } catches.push({ types, body: this.block() }); } else if (next === "finally") { this.i += 7; fin = this.block(); break; } else { this.i = save; break; } } if (!catches.length && !fin) this.fail("The Try statement is missing its Catch or Finally block."); return node("try", { body, catches, fin }); }
      case "throw": case "return": case "exit": { this.i += k.length; this.blank(); const value = this.ch === undefined || "\n;})".includes(this.ch) ? null : this.pipeline(); return node(k, { value }); }
      case "break": case "continue": { this.i += k.length; this.blank(); const label = /^\w+/.exec(this.rest()); if (label && !KEYWORDS.has(label[0])) this.i += label[0].length; return node(k, {}); }
      case "param": { this.i += 5; this.blank(); this.take("("); const params = this.paramList(")"); this.take(")"); return node("param", { params }); }
      case "trap": { this.i += 4; this.blank(); if (this.ch === "[") this.typeName(); return node("trap", { body: this.block() }); }
      default:
    }
    return { ...this.pipelineStatement(), line };
  }
  typeStatement(line) {
    const kind = this.word().toLowerCase(); this.i += kind.length; this.blank(); const name = this.word(); this.i += name.length; this.nl();
    if (kind === "enum") {
      this.take("{"); const members = [];
      for (;;) {
        this.nl(); if (this.ch === "}") { this.i += 1; return { t: "enum", line, name, members }; }
        const label = /^\w+/.exec(this.rest())?.[0]; if (!label) this.fail("Missing closing '}' in enum definition."); this.i += label.length; this.blank();
        let value = null; if (this.ch === "=") { this.i += 1; this.blank(); value = this.expression(); this.blank(); }
        members.push({ name: label, value }); if (this.ch === undefined || !"\n;}".includes(this.ch)) this.fail();
      }
    }
    let base = null; if (this.ch === ":") { this.i += 1; const names = /^\s*([\w.]+)(?:\s*,\s*[\w.]+)*/.exec(this.rest()); if (!names) this.fail("Missing base class name."); [, base] = names; this.i += names[0].length; this.nl(); }
    this.take("{"); const node = { t: "class", line, name, base, props: [], methods: [], ctors: [] };
    for (;;) {
      this.nl(); if (this.ch === "}") { this.i += 1; return node; } if (this.ch === undefined) throw new PsSyntax(BRACE, line);
      const member = { static: false, hidden: false, type: null, checks: [] };
      for (;;) {
        this.nl(); const mod = /^(static|hidden)\b/i.exec(this.rest());
        if (mod) { member[mod[1].toLowerCase()] = true; this.i += mod[0].length; } else if (this.ch === "[") { const got = this.attributeOrType(); if (got.check) member.checks.push(got.check); if (got.type) member.type = got.type; } else break;
      }
      if (this.ch === "$") {
        const v = this.variable(); this.blank(); let dflt = null; if (this.ch === "=") { this.i += 1; this.nl(); dflt = this.pipeline(); this.blank(); }
        if (this.ch === undefined || !"\n;}".includes(this.ch)) this.fail(); node.props.push({ ...member, name: v.name, dflt }); continue;
      }
      const label = /^\w+/.exec(this.rest())?.[0]; if (!label) this.fail(); this.i += label.length; this.blank(); this.take("("); const params = this.paramList(")"); this.take(")"); this.nl();
      const isCtor = label.toLowerCase() === name.toLowerCase(); let baseArgs = null;
      if (isCtor && this.ch === ":") {
        this.i += 1; this.nl(); if (!/^base\s*\(/i.test(this.rest())) this.fail("Missing 'base' in the constructor."); this.i += 4; this.blank(); this.take("("); baseArgs = []; this.nl();
        while (this.ch !== ")") { baseArgs.push(this.binaryNoComma()); this.nl(); if (this.ch === ",") { this.i += 1; this.nl(); } else if (this.ch !== ")") this.fail(); }
        this.i += 1;
      }
      const body = this.block(); (isCtor ? node.ctors : node.methods).push({ ...member, name: label, params, baseArgs, body });
    }
  }
  attributeOrType() { // [Parameter()], [ValidateSet()], or a type such as [string]
    const start = this.i; this.attribute(); const text = this.s.slice(start, this.i);
    if (/^\[Parameter\b/i.test(text)) return { parameter: text };
    const m = /^\[(Validate\w+)\s*(?:\(([\s\S]*)\))?\s*\]$/i.exec(text);
    if (m) { const script = /script/i.test(m[1]); return { check: { kind: m[1].toLowerCase(), args: script || !m[2] ? [] : [new PsParser(`@(${m[2]})`).expression()], script: script ? new PsParser(m[2]).expression() : null, src: m[2] || "" } }; }
    return /^\[(?:Alias|AllowNull|AllowEmpty\w*|Flags)\b/i.test(text) ? {} : { type: text.slice(1, -1).trim() };
  }
  attribute() { let depth = 0; do { if (this.ch === "[") depth += 1; if (this.ch === "]") depth -= 1; this.i += 1; } while (depth > 0 && this.ch !== undefined); }
  switchStatement(line) {
    this.i += 6; const flags = {}; this.blank();
    while (this.ch === "-") { const f = this.word.call({ rest: () => this.rest().slice(1) }); this.i += f.length + 1; flags[f.toLowerCase()] = true; this.blank(); if (flags.file) { flags.fileArg = this.argument(); this.blank(); } }
    const value = flags.file ? flags.fileArg : this.condition(); this.nl(); this.take("{"); const clauses = [];
    for (;;) {
      this.nl(); if (this.ch === "}") { this.i += 1; break; }
      const isDefault = /^default(?![\w-])/i.test(this.rest()); let pattern = null;
      if (isDefault) this.i += 7; else if (this.ch === "{") pattern = this.scriptBody(); else pattern = this.ch === "(" ? this.unary() : this.argument();
      clauses.push({ pattern, isDefault, body: this.block() });
    }
    return { t: "switch", line, flags, value, clauses };
  }
  paramList(end) {
    const params = [];
    for (;;) {
      this.nl(); if (this.ch === end) return params; let type = null; let mandatory = false; let pipeline = false; const checks = [];
      while (this.ch === "[") { const got = this.attributeOrType(); if (got.parameter) { mandatory = /Mandatory(?!\s*=\s*\$false)/i.test(got.parameter); pipeline = /ValueFromPipeline\b/i.test(got.parameter) ? "value" : /ValueFromPipelineByPropertyName\b/i.test(got.parameter) ? "property" : false; } else if (got.check) checks.push(got.check); else if (got.type) type = got.type; this.nl(); }
      const v = this.variable(); this.blank(); let dflt = null; if (this.ch === "=") { this.i += 1; this.nl(); const before = this.noComma; this.noComma = true; dflt = this.expression(); this.noComma = before; }
      params.push({ name: v.name, type, dflt, mandatory, pipeline, checks }); this.nl(); if (this.ch === ",") this.i += 1; else if (this.ch !== end) throw new PsSyntax(`Missing '${end}' in function parameter list.`, this.lastLine);
    }
  }
  scriptBody() { // { [param(...)] begin/process/end or statements }
    this.nl(); const { line } = this; this.take("{"); const node = { t: "sb", params: null }; this.nl();
    while (/^\[(?:CmdletBinding|OutputType|Alias)\b/i.test(this.rest())) { this.attribute(); this.nl(); }
    if (this.keyword() === "param") { this.i += 5; this.blank(); this.take("("); node.params = this.paramList(")"); this.take(")"); }
    this.nl(); const k = this.keyword();
    if (["begin", "process", "end"].includes(k) && /^\w+\s*\{/.test(this.rest())) {
      for (;;) { this.nl(); const part = this.keyword(); if (!["begin", "process", "end"].includes(part)) break; this.i += part.length; node[part] = this.block(); }
      this.nl(); this.take("}", BRACE, line); return node;
    }
    node.end = this.statements("}"); this.take("}", BRACE, line); return node;
  }
  pipelineStatement() {
    const save = this.i;
    if (this.ch === "$" || this.ch === "[" || this.ch === "@" && this.s[this.i + 1] === "(") {
      let target = null; // only what is before the `=` may turn out to be something else
      try {
        target = this.ch === "[" ? this.unary() : this.postfix(); this.blank();
        if (this.ch === "," && ["var", "member", "index", "cast"].includes(target.t)) { const items = [target]; while (this.ch === ",") { this.i += 1; this.nl(); items.push(this.ch === "[" ? this.unary() : this.postfix()); this.blank(); } target = { t: "arraylit", items }; }
      } catch (e) { if (!(e instanceof PsSyntax)) throw e; target = null; }
      const m = target && ASSIGN.exec(this.rest());
      if (m && ["var", "member", "index", "cast", "arraylit"].includes(target.t)) { const { line } = this; this.i += m[0].length; this.value(m[0], line); const value = this.keyword() && ["if", "switch", "foreach", "for", "while", "try", "do"].includes(this.keyword()) ? { t: "stmt", body: this.statement() } : this.pipelineStatement(); return { t: "assign", op: m[0], target, value }; }
      this.i = save;
    }
    return this.pipeline();
  }
  pipeline() {
    const elements = [this.element()];
    for (;;) { this.blank(); if (this.ch !== "|" || this.has("||")) break; const { line } = this; this.i += 1; this.nl(); if (this.ch === undefined || "|)}".includes(this.ch)) throw new PsSyntax("An empty pipe element is not allowed.", line); elements.push(this.element(true)); }
    return { t: "pipeline", elements };
  }
  element(command = false) {
    this.blank(); const c = this.ch; if (command && /[$(@'"[{\d]/.test(c)) this.fail("Expressions are only allowed as the first element of a pipeline.");
    const commandLike = c === "&" || (c === "." && /^\.\s/.test(this.rest())) || /[A-Za-z_\\/]/.test(c || "") || (c === "." && /^\.[\\/]/.test(this.rest()));
    if (commandLike || (command && c !== "$" && c !== "(" && c !== "@" && c !== "'" && c !== '"' && c !== "[" && !/\d/.test(c))) return this.command();
    const expr = this.expression(); const redirs = this.redirects(); return redirs.length ? { ...expr, redirs } : expr;
  }
  redirects() {
    const list = [];
    for (;;) {
      this.blank(); const m = /^(\*|[1-6])?(>>|>)(&1)?/.exec(this.rest()); if (!m || this.ch === undefined) return list;
      this.i += m[0].length; if (m[3]) { list.push({ stream: m[1] || "1", merge: true }); continue; }
      this.blank(); list.push({ stream: m[1] || "1", append: m[2] === ">>", target: this.argument() });
    }
  }
  command() {
    const line = this.line; let name; let dot = false;
    if (this.ch === "&" || (this.ch === "." && /^\.\s/.test(this.rest()))) { dot = this.ch === "."; this.i += 1; this.blank(); name = this.ch === "$" || this.ch === "(" || this.ch === "{" || this.ch === "'" || this.ch === '"' ? this.unary() : { t: "str", v: this.bare() }; }
    else name = { t: "str", v: this.bare() };
    const args = []; const redirs = [];
    for (;;) {
      this.blank(); const c = this.ch;
      if (c === undefined || "\n;|)}".includes(c) || this.has("&&") || this.has("||")) break;
      const r = /^(\*|[1-6])?(>>|>)/.exec(this.rest()); if (r) { redirs.push(...this.redirects()); continue; }
      const p = /^-([A-Za-z_][\w-]*)(:)?/.exec(this.rest());
      if (p && !/^--/.test(this.rest())) { this.i += p[0].length; const param = { t: "param", name: p[1] }; if (p[2]) { this.blank(); param.value = this.argExpr(); } args.push(param); continue; }
      if (this.has("--%")) { this.i = this.s.indexOf("\n", this.i) < 0 ? this.s.length : this.s.indexOf("\n", this.i); continue; }
      args.push(this.argExpr());
    }
    return { t: "command", name, args, redirs, dot, line };
  }
  argExpr() { const items = [this.argument()]; for (;;) { this.blank(); if (this.ch !== ",") break; this.i += 1; this.nl(); items.push(this.argument()); } return items.length > 1 ? { t: "arraylit", items } : items[0]; }
  argument() {
    const c = this.ch;
    if (c === "$" || c === "(" || c === "@" || c === "'" || c === '"' || c === "{" || c === "[") { const e = this.postfix(); if (this.ch && !/[\s,;|)}]/.test(this.ch)) { const tail = this.bare(); return { t: "concat", parts: [e, { t: "str", v: tail }] }; } return e; }
    const text = this.bare(); if (text === "") this.fail();
    if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?:kb|mb|gb|tb|l|d)?$/i.test(text) || /^0x[0-9a-f]+$/i.test(text)) return { t: "num", v: numberValue(text), text };
    return { t: "str", v: text, bare: true };
  }
  bare() { // an unquoted argument-mode word, with embedded $variables expanded later
    let out = ""; const parts = [];
    while (this.ch !== undefined && !/[\s,;|(){}]/.test(this.ch)) {
      if (this.ch === "`") { out += this.s[this.i + 1] ?? ""; this.i += 2; continue; }
      if (this.ch === "$" && /[\w{:]/.test(this.s[this.i + 1] || "")) { if (out) parts.push(out); out = ""; parts.push(this.variable()); continue; }
      if ((this.ch === "'" || this.ch === '"') && out) { if (out) parts.push(out); out = ""; parts.push(this.stringLiteral()); continue; }
      if (this.ch === ">" ) break;
      out += this.ch; this.i += 1;
    }
    if (!parts.length) return out;
    if (out) parts.push(out);
    return { t: "xstr", parts };
  }

  /* ---------- expressions ---------- */
  expression() { return this.binary(0); }
  operator() { this.blank(); const m = OPERATOR.exec(this.rest()); return m ? { len: m[0].length, op: m[2].toLowerCase(), cs: m[1].toLowerCase() === "c" } : null; }
  binary(level) {
    if (level === PREC.length) return this.formatOp();
    let left = this.binary(level + 1);
    for (;;) {
      this.blank(); let op = null; let cs = false; let len = 0;
      if (level >= 3) { const c = this.ch; if (PREC[level].includes(c) && !(c === "-" && OPERATOR.test(this.rest())) && !(c === "-" && this.s[this.i + 1] === "-") && !(c === "+" && this.s[this.i + 1] === "+") && !(c === "*" && this.s[this.i + 1] === ">") && !ASSIGN.test(this.rest())) { op = c; len = 1; } }
      else { const m = this.operator(); if (m && PREC[level].includes(m.op)) ({ op, cs, len } = m); }
      if (!op) return left;
      const line = this.line; const said = this.s.slice(this.i, this.i + len); this.i += len; this.value(said, line);
      const right = op === "is" || op === "isnot" || op === "as" ? (this.ch === "[" ? { t: "typelit", name: this.typeName() } : this.binary(level + 1)) : this.binary(level + 1);
      left = { t: "bin", op, cs, left, right, line };
    }
  }
  formatOp() { let left = this.range(); for (;;) { const m = this.operator(); if (!m || m.op !== "f") return left; this.i += m.len; this.nl(); left = { t: "bin", op: "f", left, right: this.range() }; } }
  range() { const left = this.comma(); this.blank(); if (!this.has("..")) return left; this.i += 2; this.nl(); return { t: "range", left, right: this.comma() }; }
  comma() { if (this.noComma) return this.unary(); const items = [this.unary()]; for (;;) { this.blank(); if (this.ch !== ",") break; const { line } = this; this.i += 1; this.nl(); if (this.ch === undefined || "|)}".includes(this.ch)) throw new PsSyntax("Missing expression after ','.", line); items.push(this.unary()); } return items.length > 1 ? { t: "arraylit", items } : items[0]; }
  unary() {
    this.blank(); const c = this.ch;
    if (/^-not(?![\w-])/i.test(this.rest())) { this.i += 4; this.nl(); return { t: "not", v: this.unary() }; }
    if (c === "!") { this.i += 1; this.nl(); return { t: "not", v: this.unary() }; }
    if (/^-bnot(?![\w-])/i.test(this.rest())) { this.i += 5; this.nl(); return { t: "bnot", v: this.unary() }; }
    const uop = /^-(join|split)(?![\w-])/i.exec(this.rest()); if (uop) { this.i += uop[0].length; this.nl(); return { t: "uop", op: uop[1].toLowerCase(), v: this.unary() }; }
    if (this.has("++") || this.has("--")) { const op = this.s.slice(this.i, this.i + 2); this.i += 2; return { t: "preinc", op, target: this.unary() }; }
    if (c === "-" && !/^-\d/.test(this.rest())) { this.i += 1; return { t: "neg", v: this.unary() }; }
    if (c === "+" ) { this.i += 1; return this.unary(); }
    if (c === "," ) { this.i += 1; this.nl(); return { t: "arraylit", items: [this.unary()], unary: true }; }
    if (c === "[" && !/^\[\s*\d/.test(this.rest())) { // cast or type literal
      const save = this.i; const name = this.typeName(); this.blank();
      if (this.has("::")) { this.i = save; return this.postfix(); }
      if (this.ch !== undefined && !/[\n;)}|,=\]]/.test(this.ch) && !OPERATOR.test(this.rest()) && !(this.ch === "." && !/\d/.test(this.s[this.i + 1]))) return { t: "cast", type: name, v: this.unary() };
      this.i = save; return this.postfix();
    }
    return this.postfix();
  }
  typeName() { const { line } = this; this.take("["); let depth = 1; let out = ""; while (depth && this.ch !== undefined) { if (this.ch === "[") depth += 1; if (this.ch === "]") depth -= 1; if (depth) out += this.ch; this.i += 1; } if (depth) throw new PsSyntax("Missing ] at end of attribute or type literal.", line); return out.trim(); }
  postfix() {
    let node = this.primary();
    for (;;) {
      const c = this.ch;
      if (c === "[" && node.t !== "typelit") { this.i += 1; this.nl(); const index = this.nested(() => this.expression()); this.nl(); this.take("]", "Missing ']' after array index expression."); node = { t: "index", obj: node, index }; continue; }
      if (c === "." && !this.has("..") || this.has("::") || (c === "?" && this.s[this.i + 1] === ".")) {
        const isStatic = this.has("::"); this.i += isStatic ? 2 : c === "?" ? 2 : 1;
        let name; if (this.ch === "$") name = this.variable(); else if (this.ch === "'" || this.ch === '"') name = this.stringLiteral(); else { name = /^\w+/.exec(this.rest())?.[0]; if (!name) this.fail("Missing property name after reference operator."); this.i += name.length; }
        if (this.ch === "(") { this.i += 1; const args = []; this.nl(); while (this.ch !== ")") { args.push(this.binaryNoComma()); this.nl(); if (this.ch === ",") { this.i += 1; this.nl(); } else if (this.ch !== ")") this.fail(); } this.i += 1; node = { t: "call", obj: node, name, args, isStatic, line: this.line }; }
        else node = { t: "member", obj: node, name, isStatic };
        continue;
      }
      if ((this.has("++") || this.has("--")) && ["var", "member", "index"].includes(node.t)) { const op = this.s.slice(this.i, this.i + 2); this.i += 2; return { t: "postinc", op, target: node }; }
      return node;
    }
  }
  binaryNoComma() { const save = this.noComma; this.noComma = true; try { return this.binary(0); } finally { this.noComma = save; } }
  nested(fn) { const save = this.noComma; this.noComma = false; try { return fn(); } finally { this.noComma = save; } }
  variable() {
    this.take("$");
    if (this.ch === "{") { const [name, next] = braced(this.s, this.i + 1, this.line); this.i = next; return varNode(name); }
    const m = /^(?:(?:global|script|local|private|env|using|variable):)?[\w?]+|^[$^_?]/i.exec(this.rest()); if (!m) return { t: "str", v: "$" };
    this.i += m[0].length; return varNode(m[0]);
  }
  primary() {
    this.blank(); const c = this.ch; const line = this.line;
    if (c === "$") { if (this.s[this.i + 1] === "(") { this.i += 2; const body = this.nested(() => this.statements(")")); this.take(")", "Missing closing ')' in subexpression."); return { t: "subexpr", body }; } return this.variable(); }
    if (c === "@" && this.s[this.i + 1] === "(") { this.i += 2; const body = this.nested(() => this.statements(")")); this.take(")", "Missing closing ')' in subexpression."); return { t: "arrayexpr", body }; }
    if (c === "@" && this.s[this.i + 1] === "{") { this.i += 2; return this.nested(() => this.hashLiteral()); }
    if (c === "@" && (this.s[this.i + 1] === '"' || this.s[this.i + 1] === "'")) return this.hereString();
    if (c === "@" && /^@\w/.test(this.rest())) { const name = /^@(\w+)/.exec(this.rest())[1]; this.i += name.length + 1; return { t: "splat", name }; }
    if (c === "(") { this.i += 1; this.nl(); const inner = this.nested(() => this.pipelineStatement()); this.nl(); this.take(")", "Missing closing ')' in expression."); return { t: "paren", v: inner }; }
    if (c === "{") return this.nested(() => this.scriptBody());
    if (c === "'" || c === '"' || c === "\u2018" || c === "\u201c") return this.stringLiteral();
    if (c === "[") { const name = this.typeName(); return { t: "typelit", name }; }
    const num = /^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)(?:kb|mb|gb|tb|l|d)?(?![\w])/i.exec(this.rest()) || /^-\d+(?:\.\d+)?(?!\w|\.\d)/.exec(this.rest());
    if (num) { this.i += num[0].length; return { t: "num", v: numberValue(num[0]), text: num[0] }; }
    const w = /^[A-Za-z_][\w-]*/.exec(this.rest());
    if (w && /^(true|false|null)$/i.test(w[0])) this.fail(`The term '${w[0]}' is not recognized. Did you mean $${w[0]}?`);
    if (w) { this.i += w[0].length; return { t: "str", v: w[0], bare: true }; }
    void line; return this.fail(c === undefined ? "An expression was expected: the script ended too early." : undefined);
  }
  hashLiteral() {
    const entries = []; const ordered = false;
    for (;;) {
      this.nl(); if (this.ch === "}") { this.i += 1; break; } if (this.ch === undefined) throw new PsSyntax("The hash literal was incomplete.", this.lastLine);
      let key; if (this.ch === "'" || this.ch === '"') key = this.stringLiteral(); else if (this.ch === "(" || this.ch === "$") key = this.postfix(); else { const m = /^[\w-]+/.exec(this.rest()); if (!m) this.fail("Missing key before '=' in hash literal."); this.i += m[0].length; key = /^\d+$/.test(m[0]) ? { t: "num", v: Number(m[0]) } : { t: "str", v: m[0] }; }
      this.blank(); this.take("=", "Missing '=' operator after key in hash literal."); this.value("="); const value = this.pipelineStatement(); entries.push({ key, value }); this.blank(); if (this.ch === ";" || this.ch === "\n") this.i += 1;
    }
    return { t: "hash", entries, ordered };
  }
  hereString() {
    const { line } = this; const quote = this.s[this.i + 1]; const nl = this.s.indexOf("\n", this.i); const end = nl < 0 ? -1 : this.s.indexOf(`\n${quote}@`, nl);
    if (this.s.slice(this.i + 2, nl < 0 ? undefined : nl).trim()) throw new PsSyntax("No characters are allowed after a here-string header but before the end of the line.", line);
    if (end < 0) throw new PsSyntax(`The string is missing the terminator: ${quote}@.`, line);
    const body = this.s.slice(nl + 1, end); this.i = end + 3; return quote === "'" ? { t: "str", v: body } : expandable(body, line + 1);
  }
  stringLiteral() {
    const q = this.ch === "\u2018" ? "'" : this.ch === "\u201c" ? '"' : this.ch; const line = this.line; this.i += 1; let raw = "";
    for (;;) {
      const c = this.ch; if (c === undefined) throw new PsSyntax(`The string is missing the terminator: ${q}.`, line);
      if (q === "'") { if (c === "'" || c === "\u2019") { if (this.s[this.i + 1] === "'") { raw += "'"; this.i += 2; continue; } this.i += 1; return { t: "str", v: raw }; } raw += c; this.i += 1; continue; }
      if (c === "`") { raw += this.s.slice(this.i, this.i + 2); this.i += 2; continue; }
      if (c === "$" && this.s[this.i + 1] === "(") { const start = this.i; this.i += 2; let depth = 1; while (depth && this.ch !== undefined) { if (this.ch === "(") depth += 1; if (this.ch === ")") depth -= 1; if (this.ch === '"' && depth) { this.i += 1; while (this.ch !== undefined && this.ch !== '"') this.i += 1; } this.i += 1; } raw += this.s.slice(start, this.i); continue; }
      if (c === '"' || c === "\u201d") { if (this.s[this.i + 1] === '"') { raw += '`"'; this.i += 2; continue; } this.i += 1; return expandable(raw, line); }
      raw += c; this.i += 1;
    }
  }
}

const ESC = { n: "\n", t: "\t", r: "\r", 0: "\0", a: "\x07", b: "\b", e: "\x1b", f: "\f", v: "\v" };
export function expandable(raw, line) {
  const parts = []; let text = ""; let i = 0; const flush = () => { if (text) parts.push(text); text = ""; };
  const lineAt = () => line + (raw.slice(0, i).match(/\n/g) ?? []).length;
  while (i < raw.length) {
    const c = raw[i];
    if (c === "`") { const n = raw[i + 1]; text += n === undefined ? "`" : ESC[n] ?? n; i += 2; continue; }
    if (c === "$" && raw[i + 1] === "(") { flush(); const p = new PsParser(raw.slice(i + 2), lineAt()); const body = p.statements(")"); if (p.ch !== ")") throw new PsSyntax("Missing closing ')' in subexpression.", lineAt()); parts.push({ t: "subexpr", body }); i += 2 + p.i + 1; continue; }
    if (c === "$" && raw[i + 1] === "{") { flush(); const [name, next] = braced(raw, i + 2, lineAt()); parts.push(varNode(name)); i = next; continue; }
    const m = /^\$((?:(?:global|script|local|env):)?\w+|\$|\?|_)/i.exec(raw.slice(i));
    if (m) { flush(); parts.push(varNode(m[1])); i += m[0].length; continue; }
    text += c; i += 1;
  }
  flush();
  return parts.every((p) => typeof p === "string") ? { t: "str", v: parts.join("") } : { t: "xstr", parts };
}
const varNode = (raw) => { const m = /^(global|script|local|private|env|using|variable):(.*)$/i.exec(raw); return m ? { t: "var", scope: m[1].toLowerCase(), name: m[2] } : { t: "var", name: raw }; };
export function numberValue(text) {
  const m = /^(-?)(0x[0-9a-f]+|[\d.]+(?:e[+-]?\d+)?)(kb|mb|gb|tb|l|d)?$/i.exec(text); if (!m) return Number(text);
  let n = Number(m[2]); if (m[1]) n = -n; const mult = { kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 }[(m[3] || "").toLowerCase()]; return mult ? n * mult : n;
}
