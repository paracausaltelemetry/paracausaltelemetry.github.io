// A tiny in-memory SQL engine behind Python's sqlite3 API, so the injection
// levels run against a database that really can be injected.
import { EXC, PyClass, PyDict, PyError, PyFloat, PyNative, PyObj, PyTuple, dictGet, isNum, makeExc, raise, toNum, typeName } from "./python-types.js?v=bp10";
import { native, toList } from "./python.js?v=bp10";

const tokenise = (sql, fail) => {
  const out = []; const re = /\s+|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|('(?:[^']|'')*')|("[^"]*")|(\d+(?:\.\d+)?)|(:\w+)|([A-Za-z_]\w*)|(<>|!=|<=|>=|\|\||[=<>(),.*;?+\-/%])/y;
  let pos = 0;
  while (pos < sql.length) {
    re.lastIndex = pos; const m = re.exec(sql);
    if (!m) fail(sql[pos] === "'" ? `unrecognized token: "${sql.slice(pos)}"` : `unrecognized token: "${sql[pos]}"`);
    pos = re.lastIndex;
    if (m[1]) out.push({ t: "str", v: m[1].slice(1, -1).replaceAll("''", "'") }); else if (m[2]) out.push({ t: "id", v: m[2].slice(1, -1) }); else if (m[3]) out.push({ t: "num", v: m[3].includes(".") ? new PyFloat(Number(m[3])) : Number(m[3]) });
    else if (m[4]) out.push({ t: "named", v: m[4].slice(1) }); else if (m[5]) out.push({ t: "id", v: m[5] }); else if (m[6]) out.push({ t: "op", v: m[6] });
  }
  return out;
};
const like = (value, pattern) => value !== null && pattern !== null && new RegExp(`^${String(pattern).replace(/[\\^$.*+?()[\]{}|]/g, "\\$&").replaceAll("%", "[\\s\\S]*").replaceAll("_", "[\\s\\S]")}$`, "i").test(String(value));
const rank = (v) => (v === null ? 0 : isNum(v) ? 1 : 2);
const order = (a, b) => rank(a) - rank(b) || (isNum(a) && isNum(b) ? toNum(a) - toNum(b) : a < b ? -1 : a > b ? 1 : 0);
const yes = (v) => (v === null ? false : typeof v === "string" ? Number.parseFloat(v) > 0 : Boolean(toNum(v)));

class Sql {
  constructor(tables, tokens, params, fail) { Object.assign(this, { tables, tokens, params, fail, at: 0, used: 0 }); }
  get tok() { return this.tokens[this.at]; }
  is(v) { const t = this.tok; return Boolean(t) && (t.t === "op" ? t.v === v : t.t === "id" && t.v.toUpperCase() === v); }
  accept(v) { if (!this.is(v)) return false; this.at += 1; return true; }
  expect(v) { if (!this.accept(v)) this.bad(); }
  bad() { this.fail(this.tok ? `near "${this.tok.v}": syntax error` : "incomplete input"); }
  id() { if (this.tok?.t !== "id") this.bad(); this.at += 1; return this.tokens[this.at - 1].v; }
  table(name = this.id()) { return this.tables.get(name.toLowerCase()) || this.fail(`no such table: ${name}`); }
  commaList(item) { const out = [item()]; while (this.accept(",")) out.push(item()); return out; }

  /* expressions compile to row => value */
  expr() { let l = this.and(); while (this.accept("OR")) { const a = l; const b = this.and(); l = (r) => Number(yes(a(r)) || yes(b(r))); } return l; }
  and() { let l = this.not(); while (this.accept("AND")) { const a = l; const b = this.not(); l = (r) => Number(yes(a(r)) && yes(b(r))); } return l; }
  not() { if (this.accept("NOT")) { const v = this.not(); return (r) => Number(!yes(v(r))); } return this.compare(); }
  compare() {
    let l = this.sum();
    for (;;) {
      const op = ["=", "!=", "<>", "<=", ">=", "<", ">"].find((o) => this.is(o)); const a = l;
      if (op) { this.at += 1; const b = this.sum(); l = (r) => { const x = a(r); const y = b(r); if (x === null || y === null) return null; const c = order(x, y); return Number({ "=": c === 0, "!=": c !== 0, "<>": c !== 0, "<": c < 0, ">": c > 0, "<=": c <= 0, ">=": c >= 0 }[op]); }; continue; }
      if (this.accept("IS")) { const neg = this.accept("NOT"); const b = this.sum(); l = (r) => Number((order(a(r), b(r)) === 0) !== neg); continue; }
      const neg = this.is("NOT") && (this.at += 1, true);
      if (this.accept("LIKE")) { const b = this.sum(); l = (r) => Number(like(a(r), b(r)) !== Boolean(neg)); continue; }
      if (this.accept("IN")) { this.expect("("); const list = this.commaList(() => this.expr()); this.expect(")"); l = (r) => Number(list.some((x) => order(a(r), x(r)) === 0) !== Boolean(neg)); continue; }
      if (neg) this.bad();
      return l;
    }
  }
  sum() {
    let l = this.atom();
    for (;;) {
      const a = l;
      if (this.accept("||")) { const b = this.atom(); l = (r) => { const x = a(r); const y = b(r); return x === null || y === null ? null : `${x}${y}`; }; } else if (this.accept("+")) { const b = this.atom(); l = (r) => Number(a(r)) + Number(b(r)); } else if (this.accept("-")) { const b = this.atom(); l = (r) => Number(a(r)) - Number(b(r)); } else return l;
    }
  }
  atom() {
    const t = this.tok; if (!t) this.bad();
    if (t.t === "str" || t.t === "num") { this.at += 1; return () => t.v; }
    if (t.t === "named") { this.at += 1; const v = this.params instanceof PyDict ? dictGet(this.params, t.v) : undefined; if (v === undefined) this.fail(`You did not supply a value for binding parameter :${t.v}.`, "ProgrammingError"); return () => v; }
    if (this.accept("?")) { const v = this.params[this.used]; this.used += 1; return () => v ?? null; }
    if (this.accept("(")) { const e = this.expr(); this.expect(")"); return e; }
    if (this.accept("-")) { const e = this.atom(); return (r) => -Number(e(r)); }
    if (this.accept("NULL")) return () => null;
    if (t.t !== "id" || /^(select|from|where|and|or|union|order|limit|values)$/i.test(t.v)) this.bad();
    const name = this.id();
    if (this.accept("(")) {
      const fn = name.toUpperCase();
      if (this.accept("*")) { this.expect(")"); return Object.assign(() => null, { aggregate: (rows) => rows.length }); }
      const args = this.is(")") ? [] : this.commaList(() => this.expr()); this.expect(")");
      const pick = (rows) => rows.map(args[0]).filter((v) => v !== null);
      const agg = { COUNT: (rows) => pick(rows).length, SUM: (rows) => pick(rows).reduce((s, v) => s + toNum(v), 0), MAX: (rows) => pick(rows).sort(order).at(-1) ?? null, MIN: (rows) => pick(rows).sort(order)[0] ?? null, GROUP_CONCAT: (rows) => pick(rows).join(",") }[fn];
      if (agg) return Object.assign(() => null, { aggregate: agg });
      const scalar = { LOWER: (v) => v && String(v).toLowerCase(), UPPER: (v) => v && String(v).toUpperCase(), LENGTH: (v) => v && String(v).length, SQLITE_VERSION: () => "3.45.0" }[fn];
      return scalar ? (r) => scalar(args[0]?.(r)) : this.fail(`no such function: ${name}`);
    }
    const column = (this.accept(".") ? this.id() : name).toLowerCase();
    return Object.assign((r) => (r && column in r ? r[column] : this.fail(`no such column: ${name}`)), { label: column });
  }

  select() {
    this.expect("SELECT"); this.accept("DISTINCT"); const items = this.commaList(() => {
      if (this.accept("*")) return { star: true };
      const from = this.at; const e = this.expr(); const label = this.accept("AS") ? this.id() : e.label || this.tokens.slice(from, this.at).map((t) => t.v).join("");
      return { e, label };
    });
    let rows = [{}]; let cols = [];
    if (this.accept("FROM")) { const t = this.table(); cols = t.cols; rows = t.rows; if (this.tok?.t === "id" && !/^(where|order|limit|union|group)$/i.test(this.tok.v)) this.id(); }
    if (cols.length && rows.length) items.forEach((i) => i.e && !i.e.aggregate && i.e(rows[0]));
    if (this.accept("WHERE")) { const test = this.expr(); rows = rows.filter((r) => yes(test(r))); }
    let list = rows.map((row) => ({ row }));
    if (this.accept("ORDER")) { this.expect("BY"); const keys = this.commaList(() => { const num = this.tok?.t === "num" ? Number(this.tok.v) : 0; const e = this.expr(); const desc = this.accept("DESC"); if (!desc) this.accept("ASC"); return { e: num ? (r) => items[num - 1]?.e(r) : e, desc }; }); list = [...list].sort((a, b) => keys.reduce((c, k) => c || order(k.e(a.row), k.e(b.row)) * (k.desc ? -1 : 1), 0)); }
    if (this.accept("LIMIT")) { const n = this.expr()({}); list = list.slice(0, toNum(n)); }
    const labels = items.flatMap((i) => (i.star ? cols : [i.label]));
    const out = items.some((i) => i.e?.aggregate) ? [items.map((i) => (i.e.aggregate ? i.e.aggregate(rows) : i.e(rows[0] || {})))] : list.map(({ row }) => items.flatMap((i) => (i.star ? cols.map((c) => row[c]) : [i.e(row)])));
    if (this.accept("UNION")) {
      const all = this.accept("ALL"); const next = this.select();
      if (next.labels.length !== labels.length) this.fail("SELECTs to the left and right of UNION do not have the same number of result columns");
      const merged = [...out, ...next.rows]; const seen = new Set();
      return { labels, rows: all ? merged : merged.filter((r) => { const k = JSON.stringify(r); return seen.has(k) ? false : seen.add(k); }).sort((a, b) => a.reduce((c, v, i) => c || order(v, b[i]), 0)) };
    }
    return { labels, rows: out };
  }
  statement() {
    if (this.is("SELECT")) return this.select();
    if (this.accept("CREATE")) {
      this.expect("TABLE"); if (this.accept("IF")) { this.expect("NOT"); this.expect("EXISTS"); } const name = this.id(); this.expect("("); const cols = []; const auto = [];
      do { const col = this.id(); cols.push(col.toLowerCase()); let depth = 0; let text = ""; while (this.tok && (depth || !(this.is(",") || this.is(")")))) { if (this.is("(")) depth += 1; if (this.is(")")) depth -= 1; text += `${this.tok.v} `; this.at += 1; } if (/integer primary key/i.test(text)) auto.push(col.toLowerCase()); } while (this.accept(","));
      this.expect(")"); if (this.tables.has(name.toLowerCase())) this.fail(`table ${name} already exists`); this.tables.set(name.toLowerCase(), { cols, rows: [], auto }); return { labels: [], rows: [] };
    }
    if (this.accept("INSERT")) {
      this.expect("INTO"); const t = this.table(); let cols = t.cols; if (this.accept("(")) { cols = this.commaList(() => this.id().toLowerCase()); this.expect(")"); } this.expect("VALUES"); let n = 0;
      this.commaList(() => { this.expect("("); const vals = this.commaList(() => this.expr()); this.expect(")"); if (vals.length !== cols.length) this.fail(`table has ${cols.length} columns but ${vals.length} values were supplied`); const row = Object.fromEntries(t.cols.map((c) => [c, null])); cols.forEach((c, i) => { row[c] = vals[i]({}); }); for (const a of t.auto) row[a] ??= t.rows.reduce((m, r) => Math.max(m, Number(r[a])), 0) + 1; t.rows.push(row); n += 1; });
      return { labels: [], rows: [], count: n };
    }
    if (this.accept("UPDATE")) { const t = this.table(); this.expect("SET"); const sets = this.commaList(() => { const c = this.id().toLowerCase(); this.expect("="); return [c, this.expr()]; }); const test = this.accept("WHERE") ? this.expr() : () => 1; const hit = t.rows.filter((r) => yes(test(r))); hit.forEach((r) => Object.assign(r, Object.fromEntries(sets.map(([c, e]) => [c, e(r)])))); return { labels: [], rows: [], count: hit.length }; }
    if (this.accept("DELETE")) { this.expect("FROM"); const t = this.table(); const test = this.accept("WHERE") ? this.expr() : () => 1; const keep = t.rows.filter((r) => !yes(test(r))); const count = t.rows.length - keep.length; t.rows = keep; return { labels: [], rows: [], count }; }
    if (this.accept("DROP")) { this.expect("TABLE"); const name = this.id(); this.table(name); this.tables.delete(name.toLowerCase()); return { labels: [], rows: [] }; }
    if (this.accept("COMMIT") || this.accept("BEGIN")) return { labels: [], rows: [] };
    return this.bad();
  }
}

class Row extends PyTuple { constructor(a, labels) { super(a); this.labels = labels; } }
class Cursor extends PyObj {
  constructor(conn) { super(); this.type = "sqlite3.Cursor"; this.conn = conn; this.rows = []; this.labels = []; this.count = -1; }
  run(sql, params) {
    const { errors, tables } = this.conn; const fail = (msg, kind = "OperationalError") => { throw new PyError(makeExc(errors[kind], msg)); };
    if (typeof sql !== "string") raise("TypeError", `execute() argument 1 must be str, not ${typeName(sql)}`);
    const tokens = tokenise(sql, fail); const semi = tokens.findIndex((t) => t.t === "op" && t.v === ";");
    if (semi >= 0 && semi < tokens.length - 1) fail("You can only execute one statement at a time.", "ProgrammingError");
    const own = semi >= 0 ? tokens.slice(0, semi) : tokens; const marks = own.filter((t) => t.t === "op" && t.v === "?").length;
    if (params !== undefined && !(params instanceof PyDict) && !(Array.isArray(params) || params instanceof PyTuple || typeof params === "string")) fail("parameters are of unsupported type", "ProgrammingError");
    const values = params === undefined ? [] : params instanceof PyDict ? params : toList(params);
    if (!(values instanceof PyDict) && values.length !== marks) fail(`Incorrect number of bindings supplied. The current statement uses ${marks}, and there are ${values.length} supplied.`, "ProgrammingError");
    const parser = new Sql(tables, own, values, fail); const result = parser.statement(); if (parser.tok) parser.bad();
    this.labels = result.labels; this.rows = result.rows.map((r) => new Row(r, result.labels)); this.count = result.count ?? -1; return this;
  }
  * iter() { while (this.rows.length) yield this.rows.shift(); }
  get(name) {
    switch (name) {
      case "execute": return native(name, (s, p) => this.run(s, p)); case "executemany": return native(name, (s, list) => { for (const p of toList(list)) this.run(s, p); return this; }); case "executescript": return native(name, (s) => { for (const part of s.split(";")) if (part.trim()) this.run(part); return this; });
      case "fetchone": return native(name, () => this.rows.shift() ?? null); case "fetchall": return native(name, () => this.rows.splice(0)); case "close": return native(name, () => null); case "rowcount": return this.count;
      case "description": return new PyTuple(this.labels.map((l) => new PyTuple([l, null, null, null, null, null, null]))); default: return undefined;
    }
  }
}
class Connection extends PyObj {
  constructor(errors) { super(); this.type = "sqlite3.Connection"; this.errors = errors; this.tables = new Map(); }
  get(name) { if (["execute", "executemany", "executescript"].includes(name)) return new Cursor(this).get(name); if (name === "cursor") return native(name, () => new Cursor(this)); if (["commit", "rollback", "close"].includes(name)) return native(name, () => null); if (name === "__enter__") return native(name, () => this); if (name === "__exit__") return native(name, () => false); return undefined; }
}
export const connect = (subExc) => {
  const errors = { Error: subExc("sqlite3.Error", "Exception") };
  for (const name of ["OperationalError", "ProgrammingError", "IntegrityError"]) errors[name] = new PyClass(`sqlite3.${name}`, [errors.Error]);
  return { ...errors, connect: native("connect", () => new Connection(errors), ["database"]), Row: new PyNative("Row", () => null), EXC_BASE: EXC.Exception };
};
