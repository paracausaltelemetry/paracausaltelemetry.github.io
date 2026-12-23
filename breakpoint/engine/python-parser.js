// Python tokenizer and recursive-descent parser for the subset the game teaches.

export class PySyntax extends Error {
  constructor(message, line, kind = "SyntaxError") { super(message); this.line = line; this.kind = kind; }
}

const KEYWORDS = new Set(["False", "None", "True", "and", "as", "assert", "break", "class", "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield", "async", "await"]);
const OPS = ["**=", "//=", ">>=", "<<=", "...", "!=", "->", ":=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "==", "<=", ">=", "**", "//", "<<", ">>", "+", "-", "*", "/", "%", "&", "|", "^", "~", "<", ">", "(", ")", "[", "]", "{", "}", ",", ":", ".", ";", "@", "="];
const ESC = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", v: "\v", "\n": "" };

const unescape = (raw, bytes, line) => raw.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|[0-7]{1,3}|[\s\S])/g, (all, body) => {
  if (body[0] === "x" && body.length === 3) return String.fromCharCode(parseInt(body.slice(1), 16));
  if (body[0] === "x") throw new PySyntax("truncated \\xXX escape", line);
  if (/^[uU]/.test(body) && body.length > 1 && !bytes) return String.fromCodePoint(parseInt(body.slice(1), 16));
  if (/^[0-7]+$/.test(body)) return String.fromCharCode(parseInt(body, 8));
  return body in ESC ? ESC[body] : all;
});

export function tokenize(source, startLine = 1) {
  const src = source.replace(/\r\n?/g, "\n");
  const tokens = [];
  const indents = [0];
  let pos = 0; let line = startLine; let depth = 0; let bol = true; const opened = []; // brackets still waiting for their partner
  const push = (type, value) => tokens.push({ type, value, line });

  const readString = (prefix) => {
    const start = line;
    const lower = prefix.toLowerCase();
    const raw = lower.includes("r"); const isBytes = lower.includes("b"); const isF = lower.includes("f");
    const quote = src.startsWith(src[pos].repeat(3), pos) ? src[pos].repeat(3) : src[pos];
    pos += quote.length;
    const parts = []; let text = "";
    const flush = () => { if (text) parts.push(raw ? text : unescape(text, isBytes, start)); text = ""; };
    for (;;) {
      if (pos >= src.length || (quote.length === 1 && src[pos] === "\n")) {
        throw new PySyntax(quote.length === 3 ? "unterminated triple-quoted string literal" : "unterminated string literal", start);
      }
      if (src.startsWith(quote, pos)) { pos += quote.length; break; }
      const ch = src[pos];
      if (ch === "\\") { text += src.slice(pos, pos + 2); if (src[pos + 1] === "\n") line += 1; pos += 2; continue; }
      if (ch === "\n") line += 1;
      if (isF && ch === "{") {
        if (src[pos + 1] === "{") { text += "{"; pos += 2; continue; }
        flush(); pos += 1; parts.push(readField(start, quote)); continue;
      }
      if (isF && ch === "}") {
        if (src[pos + 1] !== "}") throw new PySyntax("f-string: single '}' is not allowed", start);
        text += "}"; pos += 2; continue;
      }
      text += ch; pos += 1;
    }
    flush();
    if (isF) tokens.push({ type: "fstr", value: parts, line: start });
    else tokens.push({ type: isBytes ? "bytes" : "str", value: parts.join(""), line: start });
  };

  // One replacement field of an f-string, from just after "{" to past "}".
  const readField = (start, outer) => {
    let expr = ""; let nest = 0; let quote = "";
    for (;;) {
      const ch = src[pos];
      if (ch === undefined || (ch === "\n" && outer.length === 1)) throw new PySyntax("f-string: expecting '}'", start);
      if (quote) {
        if (ch === "\\") { expr += ch; pos += 1; } else if (ch === quote) quote = "";
        expr += src[pos]; pos += 1; continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; expr += ch; pos += 1; continue; }
      if ("([{".includes(ch)) nest += 1;
      if (nest && ")]}".includes(ch)) { nest -= 1; expr += ch; pos += 1; continue; }
      if (!nest && (ch === "}" || ch === ":" || (ch === "!" && src[pos + 1] !== "="))) break;
      expr += ch; pos += 1;
    }
    if (!expr.trim()) throw new PySyntax("f-string: valid expression required before '}'", start);
    const field = { conv: "", spec: null, debug: "" };
    const debug = expr.match(/^([\s\S]*[^=!<>])=\s*$/);
    if (debug) { field.debug = expr; expr = debug[1]; }
    field.expr = new Parser(tokenize(expr.trim(), start)).single();
    if (src[pos] === "!") { field.conv = src[pos + 1]; pos += 2; }
    if (src[pos] === ":") {
      pos += 1; const spec = []; let text = "";
      while (src[pos] !== "}") {
        if (src[pos] === undefined) throw new PySyntax("f-string: expecting '}'", start);
        if (src[pos] === "{") { if (text) spec.push(text); text = ""; pos += 1; spec.push(readField(start, outer)); continue; }
        text += src[pos]; pos += 1;
      }
      if (text) spec.push(text);
      field.spec = spec;
    }
    if (src[pos] !== "}") throw new PySyntax("f-string: expecting '}'", start);
    pos += 1;
    return field;
  };

  while (pos < src.length) {
    if (bol && !depth) {
      let width = 0;
      while (src[pos] === " " || src[pos] === "\t") { width += src[pos] === "\t" ? 8 - (width % 8) : 1; pos += 1; }
      if (pos >= src.length) break;
      if (src[pos] === "\n") { pos += 1; line += 1; continue; }
      if (src[pos] === "#") { while (pos < src.length && src[pos] !== "\n") pos += 1; continue; }
      if (width > indents.at(-1)) { indents.push(width); push("indent"); }
      while (width < indents.at(-1)) { indents.pop(); push("dedent"); }
      if (width !== indents.at(-1)) throw new PySyntax("unindent does not match any outer indentation level", line, "IndentationError");
      bol = false;
    }
    const ch = src[pos];
    if (ch === "\n") { if (!depth) { push("nl"); bol = true; } pos += 1; line += 1; continue; }
    if (ch === " " || ch === "\t" || ch === "\f") { pos += 1; continue; }
    if (ch === "#") { while (pos < src.length && src[pos] !== "\n") pos += 1; continue; }
    if (ch === "\\" && src[pos + 1] === "\n") { pos += 2; line += 1; continue; }
    const word = /[\p{L}_][\p{L}\p{N}_]*/uy; word.lastIndex = pos;
    const name = word.exec(src)?.[0];
    if (name) {
      pos += name.length;
      if (/^(?:[rbfu]|rb|br|fr|rf)$/i.test(name) && (src[pos] === "'" || src[pos] === '"')) { readString(name); continue; }
      push(KEYWORDS.has(name) ? "kw" : "name", name); continue;
    }
    if (ch === "'" || ch === '"') { readString(""); continue; }
    const number = /0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*)?\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*\.?(?:[eE][+-]?\d+)?/y; number.lastIndex = pos;
    const digits = number.exec(src)?.[0];
    if (digits) {
      pos += digits.length;
      if (/[\p{L}_]/u.test(src[pos] || "")) throw new PySyntax("invalid decimal literal", line);
      const clean = digits.replaceAll("_", "");
      push(!/^0[xXbBoO]/.test(clean) && /[.eE]/.test(clean) ? "float" : "int", clean); continue;
    }
    const op = OPS.find((candidate) => src.startsWith(candidate, pos));
    if (!op) throw new PySyntax(`invalid character '${ch}' (U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")})`, line);
    if ("([{".includes(op)) { depth += 1; opened.push({ op, line }); }
    if (")]}".includes(op)) {
      depth -= 1; if (depth < 0) throw new PySyntax(`unmatched '${op}'`, line); const open = opened.pop();
      if ({ "(": ")", "[": "]", "{": "}" }[open.op] !== op) throw new PySyntax(`closing parenthesis '${op}' does not match opening parenthesis '${open.op}'${open.line === line ? "" : ` on line ${open.line}`}`, line);
    }
    pos += op.length; push("op", op);
  }
  if (depth > 0) throw new PySyntax(`'${opened.at(-1).op}' was never closed`, opened.at(-1).line);
  if (tokens.length && tokens.at(-1).type !== "nl") push("nl");
  while (indents.pop() > 0) push("dedent");
  push("eof");
  return tokens;
}

const AUG = new Set(["+=", "-=", "*=", "/=", "//=", "%=", "**=", "&=", "|=", "^=", ">>=", "<<="]);
const BINARY = [["|"], ["^"], ["&"], ["<<", ">>"], ["+", "-"], ["*", "/", "//", "%", "@"]];

export class Parser {
  constructor(tokens) { this.tokens = tokens; this.at = 0; this.loops = 0; this.inside = ""; } // inside: "" at the top, or "def" or "class"
  within(kind, read) { const { loops, inside } = this; if (kind === "loop") this.loops += 1; else { this.loops = 0; this.inside = kind; } const body = read(); Object.assign(this, { loops, inside }); return body; }
  get tok() { return this.tokens[this.at]; }
  matches(token, value) { return Boolean(token) && (token.type === "op" || token.type === "kw") && token.value === value; }
  is(value) { return this.matches(this.tok, value); }
  peekIs(value, offset = 1) { return this.matches(this.tokens[this.at + offset], value); }
  accept(value) { if (!this.is(value)) return false; this.at += 1; return true; }
  fail(message = "invalid syntax", line = this.tok.line, kind) { throw new PySyntax(message, line, kind); }
  expect(value) {
    if (this.accept(value)) return;
    this.fail(value === ":" ? "expected ':'" : ")]}".includes(value) ? "invalid syntax. Perhaps you forgot a comma?" : `expected '${value}'`);
  }
  name() { if (this.tok.type !== "name") this.fail(); this.at += 1; return this.tokens[this.at - 1].value; }
  node(type, fields, line = this.tok.line) { return { type, line, ...fields }; }
  ended() { return this.tok.type === "nl" || this.tok.type === "eof" || this.is(";"); }

  single() { const expr = this.exprList(); if (!this.ended()) this.fail("f-string: invalid syntax"); return expr; }
  program() {
    const body = [];
    while (this.tok.type !== "eof") {
      if (this.tok.type === "nl") { this.at += 1; continue; }
      if (this.tok.type === "indent") this.fail("unexpected indent", this.tok.line, "IndentationError");
      body.push(...this.statement());
    }
    return body;
  }
  block(what) {
    this.expect(":");
    if (this.tok.type !== "nl") return this.simpleLine();
    this.at += 1;
    if (this.tok.type !== "indent") this.fail(`expected an indented block after ${what}`, this.tok.type === "eof" ? this.tokens[this.at - 2]?.line : this.tok.line, "IndentationError");
    this.at += 1;
    const body = [];
    while (this.tok.type !== "dedent" && this.tok.type !== "eof") {
      if (this.tok.type === "indent") this.fail("unexpected indent", this.tok.line, "IndentationError");
      body.push(...this.statement());
    }
    if (this.tok.type === "dedent") this.at += 1;
    return body;
  }
  orelse() { return this.accept("else") ? this.block("'else' statement") : []; }
  statement() {
    const { type, value, line } = this.tok;
    if (type === "op" && value === "@") return [this.decorated()];
    if (type === "kw") {
      switch (value) {
        case "if": return [this.ifStatement()];
        case "while": {
          this.at += 1; const test = this.namedExpr(); const body = this.within("loop", () => this.block(`'while' statement on line ${line}`));
          return [this.node("While", { test, body, orelse: this.orelse() }, line)];
        }
        case "for": {
          this.at += 1; const target = this.targetList(); this.expect("in");
          const iter = this.exprList(); const body = this.within("loop", () => this.block(`'for' statement on line ${line}`));
          return [this.node("For", { target, iter, body, orelse: this.orelse() }, line)];
        }
        case "def": return [this.funcDef([])];
        case "class": return [this.classDef([])];
        case "try": return [this.tryStatement()];
        case "with": {
          this.at += 1; const items = [];
          const paren = this.is("(") && this.parenWith();
          if (paren) this.at += 1;
          do {
            if (paren && this.is(")")) break;
            const context = this.expr(); items.push({ context, target: this.accept("as") ? this.target() : null });
          } while (this.accept(","));
          if (paren) this.expect(")");
          return [this.node("With", { items, body: this.block("'with' statement") }, line)];
        }
        case "async": case "await": this.fail("async code is not supported in this game's Python"); break;
        default:
      }
    }
    if (type === "name" && value === "match" && this.looksLikeMatch()) return [this.matchStatement()];
    return this.simpleLine();
  }
  looksLikeMatch() {
    let i = this.at + 1;
    while (this.tokens[i].type !== "nl" && this.tokens[i].type !== "eof") i += 1;
    return this.tokens[i - 1].value === ":" && this.tokens[i + 1]?.type === "indent" && this.tokens[i + 2]?.value === "case";
  }
  matchStatement() {
    const { line } = this.tok; this.at += 1; const subject = this.exprList(); this.expect(":"); this.at += 2; const cases = [];
    while (this.tok.type === "name" && this.tok.value === "case") {
      const at = this.tok.line; this.at += 1; let pattern = this.pattern();
      if (this.is(",")) { const items = [pattern]; while (this.accept(",")) { if (this.is(":") || this.is("if")) break; items.push(this.pattern()); } pattern = { type: "PatSeq", items }; }
      const guard = this.accept("if") ? this.namedExpr() : null; cases.push({ pattern, guard, body: this.block("'case' statement"), line: at });
    }
    if (this.tok.type === "dedent") this.at += 1; else this.fail();
    return this.node("Match", { subject, cases }, line);
  }
  pattern() {
    if (this.accept("*")) { const name = this.name(); return { type: "PatStar", name: name === "_" ? null : name }; }
    const options = [this.closedPattern()]; while (this.accept("|")) options.push(this.closedPattern());
    const pattern = options.length > 1 ? { type: "PatOr", options } : options[0];
    return this.accept("as") ? { type: "PatAs", pattern, name: this.name() } : pattern;
  }
  closedPattern() {
    const list = (close) => { const items = []; let comma = false; while (!this.is(close)) { items.push(this.pattern()); if (!this.accept(",")) break; comma = true; } this.expect(close); return { items, comma }; };
    if (this.accept("[")) return { type: "PatSeq", items: list("]").items };
    if (this.accept("(")) { const { items, comma } = list(")"); return items.length === 1 && !comma ? items[0] : { type: "PatSeq", items }; }
    if (this.accept("{")) {
      const entries = []; let rest = null;
      while (!this.is("}")) { if (this.accept("**")) rest = this.name(); else { const key = this.binary(0); this.expect(":"); entries.push({ key, pattern: this.pattern() }); } if (!this.accept(",")) break; }
      this.expect("}"); return { type: "PatMap", entries, rest };
    }
    if (this.tok.type !== "name") return { type: "PatValue", value: this.unary() };
    const { line } = this.tok; const name = this.name(); let cls = this.node("Name", { name }, line); let dotted = false;
    while (this.accept(".")) { cls = this.node("Attr", { value: cls, name: this.name() }, line); dotted = true; }
    if (this.accept("(")) {
      const args = []; const kwargs = [];
      while (!this.is(")")) { if (this.tok.type === "name" && this.peekIs("=")) { const key = this.name(); this.at += 1; kwargs.push([key, this.pattern()]); } else args.push(this.pattern()); if (!this.accept(",")) break; }
      this.expect(")"); return { type: "PatClass", cls, args, kwargs };
    }
    return dotted ? { type: "PatValue", value: cls } : name === "_" ? { type: "PatWild" } : { type: "PatName", name };
  }
  parenWith() { // "with (a as b, c as d):" rather than "with (expr):"
    let depth = 0;
    for (let i = this.at; i < this.tokens.length; i += 1) {
      const { type, value } = this.tokens[i];
      if (type === "op" && "([{".includes(value)) depth += 1;
      else if (type === "op" && ")]}".includes(value)) { depth -= 1; if (!depth) return false; }
      else if (depth === 1 && type === "kw" && value === "as") return true;
    }
    return false;
  }
  ifStatement() {
    const { line } = this.tok; this.at += 1;
    const test = this.namedExpr();
    if (this.is("=")) this.fail("invalid syntax. Maybe you meant '==' or ':=' instead of '='?");
    const body = this.block(`'if' statement on line ${line}`);
    return this.node("If", { test, body, orelse: this.is("elif") ? [this.ifStatement()] : this.orelse() }, line);
  }
  tryStatement() {
    const { line } = this.tok; this.at += 1;
    const body = this.block(`'try' statement on line ${line}`); const handlers = [];
    while (this.is("except")) {
      const at = this.tok.line; this.at += 1;
      let kind = null; let name = null;
      if (!this.is(":")) { kind = this.exprList(); if (this.accept("as")) name = this.name(); }
      handlers.push({ kind, name, body: this.block("'except' statement"), line: at });
    }
    const orelse = this.orelse();
    const final = this.accept("finally") ? this.block("'finally' statement") : [];
    if (!handlers.length && !final.length) this.fail("expected 'except' or 'finally' block");
    return this.node("Try", { body, handlers, orelse, final }, line);
  }
  decorated() {
    const decorators = [];
    while (this.accept("@")) { decorators.push(this.namedExpr()); if (this.tok.type === "nl") this.at += 1; }
    if (this.is("def")) return this.funcDef(decorators);
    if (this.is("class")) return this.classDef(decorators);
    return this.fail();
  }
  funcDef(decorators) {
    const { line } = this.tok; this.at += 1;
    const name = this.name(); this.expect("(");
    const params = this.params(")"); this.expect(")");
    if (this.accept("->")) this.expr();
    const body = this.within("def", () => this.block(`function definition on line ${line}`));
    return this.node("Def", { name, params, body, decorators, ...analyse(params, body) }, line);
  }
  params(end) {
    const params = []; let kwonly = false;
    while (!this.is(end)) {
      if (this.accept("/")) { if (!this.accept(",")) break; continue; }
      if (this.accept("**")) params.push({ kind: "kwargs", name: this.name() });
      else if (this.accept("*")) { kwonly = true; if (this.tok.type === "name") params.push({ kind: "args", name: this.name() }); }
      else params.push({ kind: kwonly ? "kwonly" : "pos", name: this.name() });
      if (end === ")" && this.accept(":")) this.expr();
      if (this.accept("=")) params.at(-1).default = this.expr();
      if (!this.accept(",")) break;
    }
    return params;
  }
  classDef(decorators) {
    const { line } = this.tok; this.at += 1;
    const name = this.name();
    const bases = this.accept("(") ? this.args().filter((a) => a.kind === "pos").map((a) => a.value) : [];
    return this.node("Class", { name, bases, decorators, body: this.within("class", () => this.block(`class definition on line ${line}`)) }, line);
  }
  simpleLine() {
    const list = [];
    do { if (this.tok.type === "nl") break; list.push(this.simple()); } while (this.accept(";"));
    if (this.tok.type === "nl") this.at += 1;
    else if (this.tok.type !== "eof") this.fail();
    return list;
  }
  dotted() { let name = this.name(); while (this.accept(".")) name += `.${this.name()}`; return name; }
  importAs(name) { return { name, as: this.accept("as") ? this.name() : null }; }
  simple() {
    const { type, value, line } = this.tok;
    if (type === "kw") {
      switch (value) {
        case "break": case "continue": if (!this.loops) this.fail(value === "break" ? "'break' outside loop" : "'continue' not properly in loop"); // falls through
        case "pass": this.at += 1; return this.node(value[0].toUpperCase() + value.slice(1), {}, line);
        case "return": if (this.inside !== "def") this.fail("'return' outside function"); this.at += 1; return this.node("Return", { value: this.ended() ? null : this.exprList() }, line);
        case "raise": {
          this.at += 1; const exc = this.ended() ? null : this.expr();
          return this.node("Raise", { exc, cause: this.accept("from") ? this.expr() : null }, line);
        }
        case "global": case "nonlocal": {
          this.at += 1; const names = [this.name()]; while (this.accept(",")) names.push(this.name());
          return this.node(value === "global" ? "Global" : "Nonlocal", { names }, line);
        }
        case "del": this.at += 1; return this.node("Del", { target: this.targetList() }, line);
        case "assert": { this.at += 1; const test = this.expr(); return this.node("Assert", { test, msg: this.accept(",") ? this.expr() : null }, line); }
        case "import": {
          this.at += 1; const names = [];
          do names.push(this.importAs(this.dotted())); while (this.accept(","));
          return this.node("Import", { names }, line);
        }
        case "from": {
          this.at += 1; const module = this.dotted(); this.expect("import"); const names = [];
          if (this.accept("*")) return this.node("ImportFrom", { module, names: "*" }, line);
          const paren = this.accept("(");
          do { if (paren && this.is(")")) break; names.push(this.importAs(this.name())); } while (this.accept(","));
          if (paren) this.expect(")");
          return this.node("ImportFrom", { module, names }, line);
        }
        default:
      }
    }
    if (type === "name" && value === "print" && ["str", "name", "int", "fstr"].includes(this.tokens[this.at + 1].type)) {
      this.fail("Missing parentheses in call to 'print'. Did you mean print(...)?");
    }
    const first = this.yieldOrExprs();
    if (this.accept(":")) {
      this.expr();
      return this.node("AnnAssign", { target: this.asTarget(first), value: this.accept("=") ? this.yieldOrExprs() : null }, line);
    }
    if (this.tok.type === "op" && AUG.has(this.tok.value)) {
      const op = this.tok.value.slice(0, -1); this.at += 1;
      return this.node("AugAssign", { target: this.asTarget(first), op, value: this.yieldOrExprs() }, line);
    }
    if (this.is("=")) {
      const targets = [this.asTarget(first)]; let assigned;
      while (this.accept("=")) { assigned = this.yieldOrExprs(); if (this.is("=")) targets.push(this.asTarget(assigned)); }
      return this.node("Assign", { targets, value: assigned }, line);
    }
    return this.node("Expr", { value: first }, line);
  }
  yieldOrExprs() {
    if (!this.is("yield")) return this.exprList();
    const { line } = this.tok; this.at += 1;
    if (this.accept("from")) return this.node("YieldFrom", { value: this.expr() }, line);
    return this.node("Yield", { value: this.ended() || this.is(")") ? null : this.exprList() }, line);
  }
  asTarget(node) {
    if (["Name", "Attr", "Index", "Slice"].includes(node.type)) return node;
    if (node.type === "Tuple" || node.type === "List") { node.items.forEach((item) => this.asTarget(item)); return node; }
    if (node.type === "Star") { this.asTarget(node.value); return node; }
    if (node.type === "Const") return this.fail(`cannot assign to ${node.name}`, node.line);
    const what = { Call: "function call", Str: "literal", Num: "literal", FStr: "f-string expression", Compare: "comparison" }[node.type] || "expression";
    return this.fail(`cannot assign to ${what} here. Maybe you meant '==' instead of '='?`, node.line);
  }
  target() { return this.asTarget(this.postfix()); }
  targetList() {
    const { line } = this.tok; const items = []; let comma = false;
    do {
      if (this.is("in") || this.ended()) break;
      items.push(this.accept("*") ? this.node("Star", { value: this.target() }) : this.target());
      if (this.is(",")) comma = true;
    } while (this.accept(","));
    return comma ? this.node("Tuple", { items }, line) : items[0] || this.fail();
  }
  exprList() {
    const { line } = this.tok; const items = [this.starOrExpr()];
    if (!this.is(",")) return items[0];
    while (this.accept(",")) {
      if (this.ended() || ["=", ")", "]", ":"].some((stop) => this.is(stop))) break;
      items.push(this.starOrExpr());
    }
    return this.node("Tuple", { items }, line);
  }
  starOrExpr() { const { line } = this.tok; return this.accept("*") ? this.node("Star", { value: this.binary(0) }, line) : this.namedExpr(); }
  namedExpr() {
    if (this.tok.type === "name" && this.peekIs(":=")) {
      const { line } = this.tok; const name = this.name(); this.at += 1;
      return this.node("Walrus", { name, value: this.expr() }, line);
    }
    return this.expr();
  }
  expr() {
    const { line } = this.tok;
    if (this.accept("lambda")) {
      const params = this.params(":"); this.expect(":");
      const body = [this.node("Return", { value: this.expr() }, line)];
      return this.node("Lambda", { name: "<lambda>", params, body, ...analyse(params, body) }, line);
    }
    const value = this.or();
    if (!this.accept("if")) return value;
    const test = this.or(); this.expect("else");
    return this.node("IfExp", { test, body: value, orelse: this.expr() }, line);
  }
  or() { let left = this.and(); while (this.is("or")) { const { line } = this.tok; this.at += 1; left = this.node("Or", { left, right: this.and() }, line); } return left; }
  and() { let left = this.not(); while (this.is("and")) { const { line } = this.tok; this.at += 1; left = this.node("And", { left, right: this.not() }, line); } return left; }
  not() { const { line } = this.tok; return this.accept("not") ? this.node("Not", { value: this.not() }, line) : this.comparison(); }
  comparison() {
    const { line } = this.tok; const left = this.binary(0); const ops = [];
    for (;;) {
      let op = null;
      if (this.tok.type === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(this.tok.value)) { op = this.tok.value; this.at += 1; }
      else if (this.accept("in")) op = "in";
      else if (this.is("not") && this.peekIs("in")) { this.at += 2; op = "not in"; }
      else if (this.accept("is")) op = this.accept("not") ? "is not" : "is";
      if (!op) break;
      ops.push({ op, right: this.binary(0) });
    }
    return ops.length ? this.node("Compare", { left, ops }, line) : left;
  }
  binary(level) {
    if (level === BINARY.length) return this.unary();
    let left = this.binary(level + 1);
    while (this.tok.type === "op" && BINARY[level].includes(this.tok.value)) {
      const { value: op, line } = this.tok; this.at += 1;
      left = this.node("Bin", { op, left, right: this.binary(level + 1) }, line);
    }
    return left;
  }
  unary() {
    const { line, type, value } = this.tok;
    if (type === "op" && ["-", "+", "~"].includes(value)) { this.at += 1; return this.node("Unary", { op: value, value: this.unary() }, line); }
    const base = this.postfix();
    return this.accept("**") ? this.node("Bin", { op: "**", left: base, right: this.unary() }, line) : base;
  }
  postfix() {
    let node = this.atom();
    for (;;) {
      const { line } = this.tok;
      if (this.accept(".")) node = this.node("Attr", { value: node, name: this.name() }, line);
      else if (this.accept("(")) node = this.node("Call", { func: node, args: this.args() }, line);
      else if (this.accept("[")) node = this.subscript(node, line);
      else return node;
    }
  }
  subscript(value, line) {
    const part = () => {
      const lower = this.is(":") ? null : this.namedExpr();
      if (!this.accept(":")) return { index: lower };
      const upper = this.is(":") || this.is("]") ? null : this.expr();
      return { lower, upper, step: this.accept(":") && !this.is("]") ? this.expr() : null };
    };
    const first = part();
    if (!this.is(",")) {
      this.expect("]");
      return "index" in first ? this.node("Index", { value, index: first.index }, line) : this.node("Slice", { value, ...first }, line);
    }
    const items = [first.index];
    while (this.accept(",")) { if (this.is("]")) break; items.push(this.expr()); }
    this.expect("]");
    return this.node("Index", { value, index: this.node("Tuple", { items }, line) }, line);
  }
  args() {
    const args = [];
    while (!this.is(")")) {
      if (this.accept("**")) args.push({ kind: "kwargs", value: this.expr() });
      else if (this.accept("*")) args.push({ kind: "star", value: this.expr() });
      else if (this.tok.type === "name" && this.peekIs("=")) { const name = this.name(); this.at += 1; args.push({ kind: "kw", name, value: this.expr() }); }
      else {
        const value = this.namedExpr();
        if (this.is("for")) args.push({ kind: "pos", value: this.node("Comp", { kind: "gen", item: value, clauses: this.clauses() }, value.line) });
        else {
          if (args.some((a) => a.kind === "kw")) this.fail("positional argument follows keyword argument");
          args.push({ kind: "pos", value });
        }
      }
      if (!this.accept(",")) break;
    }
    this.expect(")");
    return args;
  }
  clauses() {
    const clauses = [];
    while (this.accept("for")) {
      const target = this.targetList(); this.expect("in");
      const iter = this.or(); const ifs = [];
      while (this.accept("if")) ifs.push(this.tok.type === "name" && this.peekIs(":=") ? this.namedExpr() : this.or());
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }
  comp(kind, item, close, line, extra = {}) {
    const clauses = this.clauses(); this.expect(close);
    return this.node("Comp", { kind, item, clauses, ...extra }, line);
  }
  atom() {
    const { type, value, line } = this.tok;
    if (type === "name") { this.at += 1; return this.node("Name", { name: value }, line); }
    if (type === "int" || type === "float") { this.at += 1; return this.node("Num", { text: value, float: type === "float" }, line); }
    if (["str", "bytes", "fstr"].includes(type)) return this.strings();
    if (type === "kw" && ["True", "False", "None"].includes(value)) { this.at += 1; return this.node("Const", { name: value, value: { True: true, False: false, None: null }[value] }, line); }
    if (this.accept("...")) return this.node("Const", { name: "ellipsis", value: null }, line);
    if (this.accept("(")) {
      if (this.accept(")")) return this.node("Tuple", { items: [] }, line);
      const first = this.exprList();
      if (this.is("for")) return this.comp("gen", first, ")", line);
      this.expect(")");
      return first;
    }
    if (this.accept("[")) {
      const items = [];
      while (!this.is("]")) {
        items.push(this.starOrExpr());
        if (this.is("for") && items.length === 1) return this.comp("list", items[0], "]", line);
        if (!this.accept(",")) break;
      }
      this.expect("]"); return this.node("List", { items }, line);
    }
    if (this.accept("{")) {
      const entries = []; const items = [];
      while (!this.is("}")) {
        if (this.accept("**")) entries.push({ spread: this.binary(0) });
        else {
          const key = this.starOrExpr();
          if (this.accept(":")) {
            const val = this.expr(); entries.push({ key, value: val });
            if (this.is("for")) return this.comp("dict", key, "}", line, { val });
          } else {
            items.push(key);
            if (this.is("for")) return this.comp("set", key, "}", line);
          }
        }
        if (!this.accept(",")) break;
      }
      this.expect("}");
      return items.length ? this.node("Set", { items }, line) : this.node("Dict", { entries }, line);
    }
    if (type === "nl" || type === "eof") this.fail("invalid syntax: the line ends too early");
    return this.fail();
  }
  strings() {
    const { line } = this.tok; const parts = []; let bytes = null;
    while (["str", "bytes", "fstr"].includes(this.tok.type)) {
      const t = this.tok; this.at += 1;
      if (t.type === "bytes") bytes = (bytes || "") + t.value;
      else if (t.type === "str") parts.push(t.value); else parts.push(...t.value);
    }
    if (bytes !== null) { if (parts.length) this.fail("cannot mix bytes and nonbytes literals", line); return this.node("Bytes", { value: bytes }, line); }
    return parts.every((p) => typeof p === "string") ? this.node("Str", { value: parts.join("") }, line) : this.node("FStr", { parts }, line);
  }
}

// Which names a function binds itself (so reading one early is an
// UnboundLocalError, as in CPython), and whether it is a generator.
function analyse(params, body) {
  const locals = new Set(params.map((p) => p.name)); const outside = new Set(); let generator = false;
  const bind = (t) => { if (!t) return; if (t.type === "Name") locals.add(t.name); else if (t.items) t.items.forEach(bind); else if (t.type === "Star") bind(t.value); };
  const visitPattern = (p) => {
    if (!p || typeof p !== "object") return;
    if (["PatName", "PatStar", "PatAs"].includes(p.type) && p.name) locals.add(p.name);
    if (p.rest) locals.add(p.rest);
    [...(p.items || []), ...(p.options || []), ...(p.args || []), ...(p.kwargs || []).map(([, x]) => x), ...(p.entries || []).map((e) => e.pattern), p.pattern].forEach(visitPattern);
  };
  const visitExpr = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(visitExpr); return; }
    if (["Lambda", "Def", "Class"].includes(node.type)) return;
    if (node.type === "Yield" || node.type === "YieldFrom") generator = true;
    if (node.type === "Walrus") locals.add(node.name);
    for (const key of Object.keys(node)) if (typeof node[key] === "object") visitExpr(node[key]);
  };
  const visit = (list) => list.forEach((s) => {
    if (s.type === "Def" || s.type === "Class") { locals.add(s.name); return; }
    if (s.type === "Global" || s.type === "Nonlocal") s.names.forEach((n) => outside.add(n));
    if (s.type === "Assign") s.targets.forEach(bind);
    if (["AugAssign", "AnnAssign", "For"].includes(s.type)) bind(s.target);
    if (s.type === "With") s.items.forEach((i) => bind(i.target));
    if (s.type === "Import") s.names.forEach((n) => locals.add(n.as || n.name.split(".")[0]));
    if (s.type === "ImportFrom" && s.names !== "*") s.names.forEach((n) => locals.add(n.as || n.name));
    if (s.type === "Match") s.cases.forEach((c) => { visitPattern(c.pattern); visit(c.body); });
    if (s.type === "Try") s.handlers.forEach((h) => { if (h.name) locals.add(h.name); visit(h.body); });
    for (const key of ["body", "orelse", "final"]) if (Array.isArray(s[key])) visit(s[key]);
    for (const key of ["value", "test", "iter", "exc"]) if (s[key]) visitExpr(s[key]);
  });
  visit(body);
  outside.forEach((name) => locals.delete(name));
  return { locals, generator };
}

export const parse = (source, startLine) => new Parser(tokenize(source, startLine)).program();
