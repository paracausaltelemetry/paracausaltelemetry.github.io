// The commands a Bash script calls: a coreutils-style toolbox over the virtual
// file system. Each takes { args, io, sh, vfs, fail } and returns an exit code.
import { DAYS, HASHES, MONTHS, escapeRegex, fromBase64, fromUtf8, isBug, pad, toBase64, toHex, utf8 } from "./common.js?v=bp12";
import { runAwk } from "./bash-awk.js?v=bp12";

/* ---------- POSIX regular expressions (BRE and ERE) to JavaScript ---------- */
const CLASS = { alpha: "A-Za-z", digit: "0-9", alnum: "A-Za-z0-9", upper: "A-Z", lower: "a-z", space: " \\t\\n\\r\\f\\v", punct: "!-\\/:-@\\[-`{-~", xdigit: "0-9A-Fa-f", blank: " \\t", cntrl: "\\x00-\\x1f\\x7f", print: " -~", graph: "!-~", word: "\\w" };
export const posixSource = (source, ere = true) => {
  let out = ""; let i = 0;
  const bracket = () => { // from "[" to its "]", POSIX style: a backslash is literal
    let body = ""; i += 1; if (source[i] === "^") { body += "^"; i += 1; } if (source[i] === "]") { body += "\\]"; i += 1; }
    while (i < source.length && source[i] !== "]") {
      const cls = /^\[:(\w+):\]/.exec(source.slice(i)); if (cls) { body += CLASS[cls[1]] ?? ""; i += cls[0].length; continue; }
      const c = source[i]; body += c === "\\" || c === "[" ? `\\${c}` : c; i += 1;
    }
    i += 1; return `[${body}]`;
  };
  while (i < source.length) {
    const c = source[i];
    if (c === "[") { out += bracket(); continue; }
    if (c === "\\") {
      const n = source[i + 1]; i += 2;
      if (n === undefined) { out += "\\\\"; break; }
      if (!ere && "(){}|+?".includes(n)) { out += n; continue; }
      if (n === "<") { out += "\\b(?=\\w)"; continue; } if (n === ">") { out += "\\b(?<=\\w)"; continue; }
      if ("wWsSbBdD".includes(n) || /\d/.test(n)) { out += `\\${n}`; continue; } if (n === "n") { out += "\\n"; continue; } if (n === "t") { out += "\\t"; continue; }
      out += escapeRegex(n); continue;
    }
    if (!ere && "(){}|+?".includes(c)) { out += `\\${c}`; i += 1; continue; }
    if (c === "{" && ere && !/^\{\d+(,\d*)?\}/.test(source.slice(i))) { out += "\\{"; i += 1; continue; }
    if (c === "*" && (out === "" || out.endsWith("(") || out.endsWith("|") || out === "^")) { out += "\\*"; i += 1; continue; }
    if (c === "/") { out += "\\/"; i += 1; continue; }
    out += c; i += 1;
  }
  return out;
};
export const posixRegex = (source, { ere = true, flags = "", pcre = false } = {}) => {
  if (pcre) { const k = source.split("\\K"); return new RegExp(k.length > 1 ? `(?<=${k[0]})${k.slice(1).join("")}` : source, flags); }
  return new RegExp(posixSource(source, ere), flags);
};

/* ---------- printf ---------- */
const cEscapes = (t) => t.replace(/\\(x[0-9a-fA-F]{1,2}|0[0-7]{0,3}|[0-7]{1,3}|[\s\S])/g, (all, c) => (c[0] === "x" ? String.fromCharCode(parseInt(c.slice(1), 16)) : /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : { n: "\n", t: "\t", r: "\r", "\\": "\\", a: "\x07", b: "\b", e: "\x1b", f: "\f", v: "\v", '"': '"' }[c] ?? all));
export const formatPrintf = (format, args, problems = []) => {
  let out = ""; let k = 0; const take = () => args[k++];
  const one = (spec) => spec.replace(/%%|%([-+ #0']*)(\d+|\*)?(?:\.(\d+|\*))?([diouxXcsbqfeEgG])/g, (all, flags, width, prec, type) => {
    if (all === "%%") return "%";
    if (width === "*") width = take(); if (prec === "*") prec = take();
    const arg = take(); let body;
    if ("diouxXc".includes(type)) {
      if (type === "c") body = (arg ?? "")[0] ?? "";
      else {
        const t = (arg ?? "").trim(); let n = /^[+-]?\d+$/.test(t) ? Number(t) : /^0x[0-9a-f]+$/i.test(t) ? Number(t) : /^'/.test(t) ? t.codePointAt(1) : t === "" ? 0 : NaN;
        if (Number.isNaN(n)) { problems.push(`${t}: invalid number`); n = Number.parseInt(t, 10) || 0; }
        body = type === "x" ? n.toString(16) : type === "X" ? n.toString(16).toUpperCase() : type === "o" ? n.toString(8) : String(Math.trunc(Math.abs(n)));
        if ("di".includes(type) && n < 0) body = `-${body}`; else if ("di".includes(type) && flags.includes("+")) body = `+${body}`;
        if (flags.includes("'")) body = body.replace(/\B(?=(\d{3})+$)/g, ",");
        if (prec !== undefined) body = body.replace(/\d+/, (d) => d.padStart(Number(prec), "0"));
      }
    } else if ("feEgG".includes(type)) { const n = Number(arg || 0); body = type === "f" ? n.toFixed(prec === undefined ? 6 : Number(prec)) : type.toLowerCase() === "e" ? n.toExponential(prec === undefined ? 6 : Number(prec)).replace(/e([+-])(\d)$/, "e$10$2") : String(Number(n.toPrecision(Number(prec || 6)))); if (type === "E") body = body.toUpperCase(); }
    else if (type === "b") body = cEscapes(arg ?? ""); else if (type === "q") body = arg === undefined || arg === "" ? "''" : /^[\w@%+=:,./-]+$/.test(arg) ? arg : arg.replace(/[^\w@%+=:,./-]/g, "\\$&");
    else { body = arg ?? ""; if (prec !== undefined) body = body.slice(0, Number(prec)); }
    const w = Number(width || 0); if (body.length >= w) return body;
    if (flags.includes("-")) return body.padEnd(w); if (flags.includes("0") && !"sbqc".includes(type)) return body.replace(/^([+-]?)/, (s) => s.padEnd(w - body.length + s.length, "0")); return body.padStart(w);
  });
  const fmt = cEscapes(format.replace(/%%/g, "\u0000"));
  do { out += one(fmt.replaceAll("\u0000", "%%")); } while (k > 0 && k < args.length && /%[^%]/.test(format));
  return out;
};

/* ---------- helpers ---------- */
const lines = (text) => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));
const join = (list) => (list.length ? `${list.join("\n")}\n` : "");
// Short options, with values: "-n5", "-n 5", "-k2,2", long "--foo=bar".
const opts = (args, withValue = "", aliases = {}) => {
  const o = {}; const rest = []; let i = 0;
  for (; i < args.length; i += 1) {
    const a = args[i];
    if (a === "--") { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith("--") && a.length > 2) { const [k, v] = a.slice(2).split(/=(.*)/s); const key = aliases[k] ?? k; o[key] = v ?? (withValue.includes(key) && key.length === 1 ? args[(i += 1)] : true); continue; }
    if (/^-[^-]/.test(a) && !/^-\d+$/.test(a) || (/^-\d+$/.test(a) && withValue.includes("#"))) {
      if (/^-\d+$/.test(a)) { o["#"] = a.slice(1); continue; }
      for (let j = 1; j < a.length; j += 1) { const c = a[j]; if (withValue.includes(c)) { const v = a.slice(j + 1) || args[(i += 1)]; if (c === "e" || c === "k") (o[c] ||= []).push(v); else o[c] = v; break; } o[c] = true; }
      continue;
    }
    rest.push(a);
  }
  return [o, rest];
};
const readAll = (ctx, files) => {
  const texts = []; let status = 0;
  for (const f of files.length ? files : ["-"]) {
    if (f === "-") { texts.push({ name: "(standard input)", text: ctx.io.in.rest() }); continue; }
    const text = ctx.vfs.read(f); if (text === null) { status = ctx.fail(`${f}: ${ctx.vfs.isDir(f) ? "Is a directory" : "No such file or directory"}`); continue; }
    const node = ctx.vfs.get(f); if (node.owner !== "analyst" && !(node.mode & 4)) { status = ctx.fail(`${f}: Permission denied`); continue; }
    texts.push({ name: f, text });
  }
  return { texts, status };
};
const human = (t) => { const m = /^([\d.]+)([KMGTP]?)/i.exec(t.trim()); return m ? Number(m[1]) * 1024 ** " KMGTP".indexOf((m[2] || " ").toUpperCase()) : 0; };
const version = (a, b) => { const x = a.split(/(\d+)/); const y = b.split(/(\d+)/); for (let i = 0; i < Math.max(x.length, y.length); i += 1) { const p = x[i] ?? ""; const q = y[i] ?? ""; if (p === q) continue; return i % 2 ? Number(p) - Number(q) : p < q ? -1 : 1; } return 0; };
const byteCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const modeString = (node) => { const m = node.mode; const r = (b, c) => (m & b ? c : "-"); let s = (node.dir ? "d" : "-") + r(0o400, "r") + r(0o200, "w") + (m & 0o4000 ? (m & 0o100 ? "s" : "S") : r(0o100, "x")) + r(0o40, "r") + r(0o20, "w") + (m & 0o2000 ? (m & 0o10 ? "s" : "S") : r(0o10, "x")) + r(4, "r") + r(2, "w"); s += m & 0o1000 ? (m & 1 ? "t" : "T") : r(1, "x"); return s; };
const sizeOf = (node) => (node.dir ? 4096 : utf8(node.text).length);
const parseDate = (text) => {
  const t = text.trim(); if (t.startsWith("@")) return Number(t.slice(1)) * 1000;
  if (/^now$/i.test(t) || t === "") return Date.now();
  const rel = /^([+-]?\d+)\s*(second|minute|hour|day|week)s?(\s+ago)?$/i.exec(t); if (rel) { const n = Number(rel[1]) * (rel[3] ? -1 : 1); return Date.now() + n * { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800 }[rel[2].toLowerCase()] * 1000; }
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})?$/i.exec(t); if (iso) { const [, y, mo, d, h = 0, mi = 0, s = 0, z] = iso; let ms = Date.UTC(y, mo - 1, d, h, mi, s); if (z && /^[+-]/.test(z)) ms -= (z[0] === "-" ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(-2))) * 60000; return ms; }
  const syslog = /^([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})(?:\s+(\d{4}))?$/.exec(t); if (syslog) return Date.UTC(Number(syslog[6] || 2026), MONTHS.findIndex((m) => m.startsWith(syslog[1])), Number(syslog[2]), Number(syslog[3]), Number(syslog[4]), Number(syslog[5]));
  const v = Date.parse(`${t} UTC`); return Number.isNaN(v) ? null : v;
};
const strftime = (ms, fmt) => { const d = new Date(ms); return fmt.replace(/%([a-zA-Z%])/g, (all, c) => ({ Y: () => d.getUTCFullYear(), m: () => pad(d.getUTCMonth() + 1), d: () => pad(d.getUTCDate()), e: () => String(d.getUTCDate()).padStart(2), H: () => pad(d.getUTCHours()), M: () => pad(d.getUTCMinutes()), S: () => pad(d.getUTCSeconds()), s: () => Math.floor(ms / 1000), F: () => d.toISOString().slice(0, 10), T: () => d.toISOString().slice(11, 19), D: () => `${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${pad(d.getUTCFullYear() % 100)}`, b: () => MONTHS[d.getUTCMonth()].slice(0, 3), B: () => MONTHS[d.getUTCMonth()], a: () => DAYS[d.getUTCDay()].slice(0, 3), A: () => DAYS[d.getUTCDay()], j: () => pad(Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1, 3), u: () => d.getUTCDay() || 7, w: () => d.getUTCDay(), Z: () => "UTC", z: () => "+0000", "%": () => "%", N: () => "000000000" }[c]?.() ?? all)); };
const sumTool = (name) => (ctx) => {
  const [o, files] = opts(ctx.args); if (o.c) { let bad = 0; const { texts } = readAll(ctx, files); for (const { text } of texts) for (const line of lines(text)) { const [want, file] = line.split(/\s+\*?/); const body = ctx.vfs.read(file); const ok = body !== null && toHex(HASHES[name].fn(utf8(body))) === want; if (!ok) bad += 1; ctx.io.out.write(`${file}: ${ok ? "OK" : body === null ? "FAILED open or read" : "FAILED"}\n`); } if (bad) ctx.io.err.write(`${name}sum: WARNING: ${bad} computed checksum${bad > 1 ? "s" : ""} did NOT match\n`); return bad ? 1 : 0; }
  const { texts, status } = readAll(ctx, files); for (const { name: f, text } of texts) ctx.io.out.write(`${toHex(HASHES[name].fn(utf8(text)))}  ${f === "(standard input)" ? "-" : f}\n`); return status;
};
const walk = (vfs, start) => { const root = vfs.abs(start); const all = [...vfs.nodes.keys()].filter((p) => p === root || p.startsWith(root === "/" ? "/" : `${root}/`)).sort(); return all.map((p) => ({ abs: p, shown: start === "." && p !== root ? `./${p.slice(root.length + 1)}` : p === root ? start : `${start.replace(/\/$/, "")}/${p.slice(root.length + 1)}`, depth: p === root ? 0 : p.slice(root.length).split("/").filter(Boolean).length })); };

/* ---------- grep ---------- */
const grep = (ctx) => {
  const [o, rest] = opts(ctx.args, "eABCmf", { "ignore-case": "i", "invert-match": "v", count: "c", "only-matching": "o", "line-number": "n", quiet: "q", silent: "q", recursive: "r", "files-with-matches": "l", "extended-regexp": "E", "fixed-strings": "F", "word-regexp": "w", "line-regexp": "x", "no-filename": "h", "with-filename": "H", "perl-regexp": "P", regexp: "e" });
  const patterns = o.e || (o.f ? lines(ctx.vfs.read(o.f) ?? "") : [rest.shift()]); if (patterns[0] === undefined) return ctx.fail("usage: grep [OPTION]... PATTERNS [FILE]...", 2);
  const ere = Boolean(o.E || ctx.sh?.grepMode === "E"); let res;
  try { res = patterns.map((p) => { let src = o.F ? escapeRegex(p) : o.P ? p : posixSource(p, ere); if (o.P && p.includes("\\K")) return posixRegex(p, { pcre: true, flags: `g${o.i ? "i" : ""}` }); if (o.w) src = `(?<![\\w])(?:${src})(?![\\w])`; if (o.x) src = `^(?:${src})$`; return new RegExp(src, `g${o.i ? "i" : ""}`); }); } catch (e) { return ctx.fail(`Invalid regular expression: ${e.message.replace(/^.*: /, "")}`, 2); }
  let files = rest; if ((o.r || o.R) && !files.length) files = ["."];
  if (o.r || o.R) files = files.flatMap((f) => (ctx.vfs.isDir(f) ? walk(ctx.vfs, f).filter((x) => !ctx.vfs.get(x.abs).dir).map((x) => x.shown.replace(/^\.\//, "")) : [f]));
  const { texts, status } = readAll(ctx, files); const showName = o.H || (!o.h && (texts.length > 1 || o.r || o.R)); let matched = false; const max = o.m === undefined ? Infinity : Number(o.m);
  for (const { name, text } of texts) {
    let count = 0; const list = lines(text); const out = []; const after = Number(o.A ?? o.C ?? 0); const before = Number(o.B ?? o.C ?? 0); let last = -1; let tail = 0;
    list.forEach((line, n) => {
      if (count >= max) return; const hit = res.some((re) => { re.lastIndex = 0; return re.test(line); }) !== Boolean(o.v);
      const prefix = (sep) => `${showName ? `${name}${sep}` : ""}${o.n ? `${n + 1}${sep}` : ""}`;
      if (!hit) { if (tail > 0) { out.push(prefix("-") + line); last = n; tail -= 1; } return; }
      count += 1; matched = true; if (o.q || o.l || o.L || o.c) return;
      if ((before || after) && last >= 0 && n - before > last + 1) out.push("--");
      for (let b = Math.max(last + 1, n - before); b < n; b += 1) out.push(prefix("-") + list[b]);
      if (o.o) { for (const re of res) { re.lastIndex = 0; for (const m of line.matchAll(re)) if (m[0]) out.push(prefix(":") + m[0]); } } else out.push(prefix(":") + line);
      last = n; tail = after;
    });
    if (o.q && matched) return 0;
    if (o.c) ctx.io.out.write(`${showName ? `${name}:` : ""}${count}\n`); else if (o.l) { if (count) ctx.io.out.write(`${name}\n`); } else if (o.L) { if (!count) ctx.io.out.write(`${name}\n`); } else ctx.io.out.write(join(out));
  }
  return status && !o.s ? 2 : matched ? 0 : 1;
};

/* ---------- sed ---------- */
const sedScript = (source, ere) => {
  const cmds = []; let i = 0; const s = source; const stack = [];
  const regexAt = () => { const d = s[i]; i += 1; let body = ""; while (i < s.length && s[i] !== d) { if (s[i] === "\\" && s[i + 1] === d) { body += d; i += 2; continue; } if (s[i] === "\\") { body += s.slice(i, i + 2); i += 2; continue; } body += s[i]; i += 1; } i += 1; return body; };
  const address = () => { const ws = () => { while (s[i] === " ") i += 1; }; ws(); if (/\d/.test(s[i])) { const m = /^(\d+)(?:~(\d+))?/.exec(s.slice(i)); i += m[0].length; return m[2] ? { step: [Number(m[1]), Number(m[2])] } : { line: Number(m[1]) }; } if (s[i] === "$") { i += 1; return { last: true }; } if (s[i] === "/" || s[i] === "\\") { if (s[i] === "\\") i += 1; const body = regexAt(); let flags = ""; while (s[i] === "I") { flags += "i"; i += 1; } return { re: new RegExp(posixSource(body, ere), flags) }; } return null; };
  while (i < s.length) {
    while (/[\s;]/.test(s[i] || "")) i += 1; if (i >= s.length) break;
    if (s[i] === "}") { stack.pop(); i += 1; continue; }
    const cmd = { a1: address(), a2: null, not: false }; if (cmd.a1 && s[i] === ",") { i += 1; cmd.a2 = address(); }
    while (s[i] === " ") i += 1; if (s[i] === "!") { cmd.not = true; i += 1; } while (s[i] === " ") i += 1;
    cmd.c = s[i]; i += 1;
    if (cmd.c === "{") { cmd.body = []; (stack.at(-1)?.body || cmds).push(cmd); stack.push(cmd); continue; }
    if (cmd.c === "s") { const pattern = regexAt(); i -= 1; const repl = regexAt(); let flags = ""; while (/[gpiIme\d]/.test(s[i] || "")) { flags += s[i]; i += 1; } const nth = Number(/\d+/.exec(flags)?.[0] || 0); cmd.re = new RegExp(posixSource(pattern, ere), `${/[iI]/.test(flags) ? "i" : ""}${flags.includes("g") || nth ? "g" : ""}${flags.includes("m") ? "m" : ""}`); cmd.repl = repl; cmd.print = flags.includes("p"); cmd.nth = nth; }
    else if (cmd.c === "y") { const a = regexAt(); i -= 1; const b = regexAt(); cmd.map = new Map([...a].map((ch, k) => [ch, b[k]])); }
    else if ("aic".includes(cmd.c)) { if (s[i] === "\\") i += 1; while (s[i] === " ") i += 1; let text = ""; while (i < s.length && s[i] !== "\n" && !(s[i] === ";" && false)) { text += s[i]; i += 1; } cmd.text = text.replace(/\\n/g, "\n"); }
    else if ("wr".includes(cmd.c)) { while (s[i] === " ") i += 1; let f = ""; while (i < s.length && s[i] !== "\n" && s[i] !== ";") { f += s[i]; i += 1; } cmd.file = f; }
    else if (cmd.c === "q" || cmd.c === "Q") { const m = /^\s*(\d+)/.exec(s.slice(i)); if (m) { cmd.code = Number(m[1]); i += m[0].length; } }
    else if (!"dpPnNgGhHxl=}D".includes(cmd.c)) throw new Error(`-e expression #1, char ${i}: unknown command: \`${cmd.c}'`);
    (stack.at(-1)?.body || cmds).push(cmd);
  }
  return cmds;
};
const sedReplace = (repl, m) => { let out = ""; let mode = ""; let once = ""; for (let k = 0; k < repl.length; k += 1) { let piece = null; const c = repl[k]; if (c === "\\") { const n = repl[(k += 1)]; if (/\d/.test(n)) piece = m[Number(n)] ?? ""; else if (n === "n") piece = "\n"; else if (n === "t") piece = "\t"; else if ("ULE".includes(n)) { mode = n === "E" ? "" : n; continue; } else if ("ul".includes(n)) { once = n; continue; } else piece = n; } else if (c === "&") piece = m[0]; else piece = c; if (mode === "U") piece = piece.toUpperCase(); if (mode === "L") piece = piece.toLowerCase(); if (once && piece) { piece = (once === "u" ? piece[0].toUpperCase() : piece[0].toLowerCase()) + piece.slice(1); once = ""; } out += piece; } return out; };
const sed = (ctx) => {
  const [o, rest] = opts(ctx.args, "ef", { quiet: "n", silent: "n", "regexp-extended": "E", "in-place": "i" }); let script;
  try { script = sedScript((o.e || (o.f ? [ctx.vfs.read(o.f)] : [rest.shift()])).join("\n"), Boolean(o.E || o.r)); } catch (e) { return ctx.fail(e.message.replace(/^Invalid regular expression: /, "-e expression #1: "), 1); }
  const run = (text) => {
    const list = lines(text); const out = []; const ranges = new Map(); let hold = ""; let quit = null;
    const matchAddr = (a, n, line) => (a.line ? a.line === n : a.last ? n === list.length : a.step ? (a.step[1] ? n >= a.step[0] && (n - a.step[0]) % a.step[1] === 0 : n === a.step[0]) : a.re.test(line));
    for (let n = 1; n <= list.length && quit === null; n += 1) {
      let line = list[n - 1]; let deleted = false; const append = [];
      const exec = (cmds) => {
        for (const cmd of cmds) {
          if (deleted || quit !== null) return; let hit = true;
          if (cmd.a1) { if (cmd.a2) { const on = ranges.get(cmd); if (on) { if (cmd.a2.line ? n >= cmd.a2.line : matchAddr(cmd.a2, n, line)) ranges.delete(cmd); hit = true; } else if (matchAddr(cmd.a1, n, line)) { hit = true; if (!(cmd.a2.line && cmd.a2.line <= n)) ranges.set(cmd, true); } else hit = false; } else hit = matchAddr(cmd.a1, n, line); }
          if (hit === cmd.not) continue;
          switch (cmd.c) {
            case "{": exec(cmd.body); break;
            case "s": { let count = 0; let did = false; const next = line.replace(cmd.re, (...m) => { count += 1; if (cmd.nth && count !== cmd.nth) return m[0]; did = true; return sedReplace(cmd.repl, m); }); line = next; if (did && cmd.print) out.push(line); break; }
            case "y": line = [...line].map((c) => cmd.map.get(c) ?? c).join(""); break;
            case "d": deleted = true; break; case "D": deleted = true; break;
            case "p": out.push(line); break; case "=": out.push(String(n)); break; case "l": out.push(`${line.replace(/\t/g, "\\t")}$`); break;
            case "a": append.push(cmd.text); break; case "i": out.push(cmd.text); break; case "c": out.push(cmd.text); deleted = true; break;
            case "h": hold = line; break; case "H": hold += `\n${line}`; break; case "g": line = hold; break; case "G": line += `\n${hold}`; break; case "x": [line, hold] = [hold, line]; break;
            case "n": if (!o.n) out.push(line); n += 1; if (n > list.length) { deleted = true; quit = 0; } else line = list[n - 1]; break;
            case "N": n += 1; if (n > list.length) { quit = 0; } else line += `\n${list[n - 1]}`; break;
            case "q": quit = cmd.code ?? 0; break; case "Q": quit = cmd.code ?? 0; deleted = true; break;
            case "w": ctx.vfs.write(cmd.file, (ctx.vfs.read(cmd.file) ?? "") + `${line}\n`); break;
            default:
          }
        }
      };
      exec(script); if (!deleted && !o.n) out.push(line); out.push(...append);
    }
    return { text: join(out), quit };
  };
  if (o.i) { for (const f of rest) { const text = ctx.vfs.read(f); if (text === null) return ctx.fail(`can't read ${f}: No such file or directory`, 2); ctx.vfs.write(f, run(text).text); } return 0; }
  const { texts, status } = readAll(ctx, rest); const result = run(texts.map((t) => t.text).join("")); ctx.io.out.write(result.text); return result.quit ?? status;
};

/* ---------- sort, uniq, cut and friends ---------- */
const sort = (ctx) => {
  const [o, files] = opts(ctx.args, "ktoT", { numeric: "n", reverse: "r", unique: "u", "ignore-case": "f", "human-numeric-sort": "h", "version-sort": "V", "field-separator": "t", key: "k" });
  const { texts, status } = readAll(ctx, files); let list = lines(texts.map((t) => t.text).join("")); const sep = o.t; const fieldsOf = (l) => (sep ? l.split(sep) : l.match(/\s*\S+/g) || [""]);
  const bad = (o.k || []).find((k) => !/^\d+(\.\d+)?[a-zA-Z]*(,\d+(\.\d+)?[a-zA-Z]*)?$/.test(k ?? "")); if (bad !== undefined || (o.k || []).includes(undefined)) return ctx.fail(bad === undefined ? "option requires an argument -- 'k'" : `invalid number at field start: invalid count at start of '${bad}'`, 2);
  const keySpecs = (o.k || []).map((k) => { const m = /^(\d+)(?:\.(\d+))?([a-zA-Z]*)(?:,(\d+)(?:\.(\d+))?([a-zA-Z]*))?$/.exec(k); const flags = `${m[3]}${m[6] || ""}`; return { from: Number(m[1]), to: m[4] ? Number(m[4]) : null, flags: flags || null }; });
  const extract = (l, spec) => { if (!spec) return l; const f = fieldsOf(l); const part = f.slice(spec.from - 1, spec.to ?? f.length).join(sep ?? ""); return sep ? part : part.replace(/^\s+/, ""); };
  const compareBy = (flags) => (a, b) => { if (flags.includes("n") || flags.includes("g")) { const x = Number.parseFloat(a) || 0; const y = Number.parseFloat(b) || 0; return x - y; } if (flags.includes("h")) return human(a) - human(b); if (flags.includes("V")) return version(a, b); if (flags.includes("f")) return byteCmp(a.toUpperCase(), b.toUpperCase()); return byteCmp(a, b); };
  const global = Object.keys(o).filter((k) => k.length === 1 && "nhVfgr".includes(k)).join("");
  const specs = keySpecs.length ? keySpecs : [null];
  const cmp = (a, b) => { for (const spec of specs) { const flags = spec?.flags ?? global; let c = compareBy(flags)(extract(a, spec), extract(b, spec)); if (flags.includes("r")) c = -c; if (c) return c; } if (o.u && (keySpecs.length || /[nfhV]/.test(global))) return 0; return o.s ? 0 : (global.includes("r") ? -1 : 1) * byteCmp(a, b); };
  list = list.map((l, i) => [l, i]).sort((x, y) => cmp(x[0], y[0]) || x[1] - y[1]).map(([l]) => l);
  if (o.u) list = list.filter((l, i) => !i || cmp(list[i - 1], l) !== 0);
  if (o.o) ctx.vfs.write(o.o, join(list)); else ctx.io.out.write(join(list)); return status;
};
const uniq = (ctx) => {
  const [o, files] = opts(ctx.args, "fs", { count: "c", repeated: "d", unique: "u", "ignore-case": "i" }); const { texts, status } = readAll(ctx, files.slice(0, 1)); const list = lines(texts.map((t) => t.text).join(""));
  const norm = (l) => { let t = l; if (o.f) t = t.replace(new RegExp(`^(\\s*\\S+){${o.f}}`), ""); if (o.s) t = t.slice(Number(o.s)); return o.i ? t.toLowerCase() : t; }; const groups = [];
  for (const l of list) { if (groups.length && norm(groups.at(-1).line) === norm(l)) groups.at(-1).n += 1; else groups.push({ line: l, n: 1 }); }
  const out = groups.filter((g) => (o.d ? g.n > 1 : o.u ? g.n === 1 : true)).map((g) => (o.c ? `${String(g.n).padStart(7)} ${g.line}` : g.line)); ctx.io.out.write(join(out)); return status;
};
const ranges = (spec) => spec.split(",").map((r) => { const m = /^(\d*)(-?)(\d*)$/.exec(r); return [m[1] ? Number(m[1]) : 1, m[2] ? (m[3] ? Number(m[3]) : Infinity) : Number(m[1])]; });
const cut = (ctx) => {
  const [o, files] = opts(ctx.args, "dfcb", { delimiter: "d", fields: "f", characters: "c", "output-delimiter": "D" }); const { texts, status } = readAll(ctx, files); if (!o.f && !o.c && !o.b) return ctx.fail("you must specify a list of bytes, characters, or fields", 1);
  const want = ranges(o.f || o.c || o.b); const pick = (n) => want.some(([a, b]) => n >= a && n <= b); const d = o.d ?? "\t";
  if (o.d !== undefined && o.d.length !== 1) return ctx.fail("the delimiter must be a single character", 1);
  const out = lines(texts.map((t) => t.text).join("")).flatMap((l) => { if (!o.f) return [[...l].filter((_, i) => pick(i + 1)).join("")]; if (!l.includes(d)) return o.s ? [] : [l]; return [l.split(d).filter((_, i) => pick(i + 1)).join(typeof o.D === "string" ? o.D : d)]; });
  ctx.io.out.write(join(out)); return status;
};
const tr = (ctx) => {
  const [o, sets] = opts(ctx.args, "", { delete: "d", "squeeze-repeats": "s", complement: "c" }); const text = ctx.io.in.rest();
  const expand = (s) => { const t = cEscapes(s).replace(/\[:(\w+):\]/g, (_, n) => ({ upper: "A-Z", lower: "a-z", digit: "0-9", alpha: "A-Za-z", alnum: "A-Za-z0-9", space: " \t\n\r\f\v", punct: "!-/:-@[-`{-~", blank: " \t", xdigit: "0-9A-Fa-f" }[n])); const out = []; for (let i = 0; i < t.length; i += 1) { if (t[i + 1] === "-" && t[i + 2] !== undefined) { for (let c = t.charCodeAt(i); c <= t.charCodeAt(i + 2); c += 1) out.push(String.fromCharCode(c)); i += 2; } else out.push(t[i]); } return out; };
  const a = expand(sets[0] ?? ""); const inA = (c) => a.includes(c) !== Boolean(o.c || o.C);
  if (o.d) { let res = [...text].filter((c) => !inA(c)).join(""); if (o.s && sets[1]) { const b = expand(sets[1]); res = res.replace(/([\s\S])\1+/g, (m, c) => (b.includes(c) ? c : m)); } ctx.io.out.write(res); return 0; }
  const b = expand(sets[1] ?? ""); let res = sets[1] === undefined ? text : [...text].map((c) => { if (!inA(c)) return c; if (o.c) return b.at(-1); const k = a.lastIndexOf(c); return b[Math.min(k, b.length - 1)]; }).join("");
  if (o.s) { const sq = sets[1] === undefined ? a : b; res = res.replace(/([\s\S])\1+/g, (m, c) => (sq.includes(c) ? c : m)); }
  ctx.io.out.write(res); return 0;
};
const headTail = (tail) => (ctx) => {
  const [o, files] = opts(ctx.args, "nc#", { lines: "n", bytes: "c" }); const { texts, status } = readAll(ctx, files); const raw = String(o.n ?? o["#"] ?? 10); const n = Number(raw.replace(/^[+-]/, ""));
  for (const { name, text } of texts) {
    if (texts.length > 1) ctx.io.out.write(`==> ${name} <==\n`);
    if (o.c) { ctx.io.out.write(tail ? text.slice(-Number(o.c)) : text.slice(0, Number(o.c))); continue; }
    const list = lines(text); const pick = tail ? (raw.startsWith("+") ? list.slice(n - 1) : list.slice(Math.max(0, list.length - n))) : raw.startsWith("-") ? list.slice(0, Math.max(0, list.length - n)) : list.slice(0, n);
    ctx.io.out.write(join(pick));
  }
  return status;
};
const wc = (ctx) => {
  const [o, files] = opts(ctx.args, "", { lines: "l", words: "w", bytes: "c", chars: "m" }); const { texts, status } = readAll(ctx, files); const want = o.l || o.w || o.c || o.m ? ["l", "w", "m", "c"].filter((k) => o[k]) : ["l", "w", "c"];
  const rows = texts.map(({ name, text }) => ({ name: files.length ? name : "", v: { l: (text.match(/\n/g) || []).length, w: (text.match(/\S+/g) || []).length, c: utf8(text).length, m: [...text].length } }));
  if (rows.length > 1) rows.push({ name: "total", v: Object.fromEntries(["l", "w", "c", "m"].map((k) => [k, rows.reduce((s, r) => s + r.v[k], 0)])) });
  const width = want.length === 1 && rows.length === 1 ? 0 : Math.max(...rows.flatMap((r) => want.map((k) => String(r.v[k]).length)), files.length ? 1 : 7);
  for (const r of rows) ctx.io.out.write(`${want.map((k) => String(r.v[k]).padStart(width)).join(" ")}${r.name ? ` ${r.name}` : ""}\n`); return status;
};
const find = (ctx) => {
  const args = [...ctx.args]; const starts = []; while (args.length && !/^[-!(]/.test(args[0])) starts.push(args.shift()); if (!starts.length) starts.push(".");
  let i = 0; let maxDepth = Infinity; let minDepth = 0; const actions = [];
  const primary = () => {
    const t = args[i++];
    if (t === "!" || t === "-not") { const inner = primary(); return (f) => !inner(f); }
    if (t === "(") { const inner = or(); i += 1; return inner; }
    const val = () => { if (i >= args.length) throw new Error(`missing argument to \`${t}'`); return args[i++]; };
    switch (t) {
      case "-name": { const re = new RegExp(`^${globSourceSimple(val())}$`); return (f) => re.test(f.abs === "/" ? "/" : f.abs.split("/").pop()); }
      case "-iname": { const re = new RegExp(`^${globSourceSimple(val())}$`, "i"); return (f) => re.test(f.abs.split("/").pop()); }
      case "-path": case "-wholename": { const re = new RegExp(`^${globSourceSimple(val())}$`); return (f) => re.test(f.shown); }
      case "-type": { const k = val(); return (f) => (k === "d") === Boolean(f.node.dir); }
      case "-perm": { const v = val(); const mode = parseInt(v.replace(/^[-/]/, ""), 8); return (f) => (v[0] === "-" ? (f.node.mode & mode) === mode : v[0] === "/" ? (f.node.mode & mode) !== 0 : (f.node.mode & 0o7777) === mode); }
      case "-user": { const u = val(); return (f) => f.node.owner === u; } case "-group": { const g = val(); return (f) => f.node.group === g; }
      case "-size": { const v = val(); const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(v); const unit = { c: 1, k: 1024, M: 1048576, G: 1073741824, "": 512 }[m[3]]; return (f) => { const s = Math.ceil(sizeOf(f.node) / unit); return m[1] === "+" ? s > Number(m[2]) : m[1] === "-" ? s < Number(m[2]) : s === Number(m[2]); }; }
      case "-empty": return (f) => (f.node.dir ? !ctx.vfs.list(f.abs).length : !f.node.text.length);
      case "-maxdepth": maxDepth = Number(val()); return () => true; case "-mindepth": minDepth = Number(val()); return () => true;
      case "-newer": case "-mtime": case "-mmin": val(); return () => true;
      case "-readable": return (f) => f.node.owner === "analyst" || Boolean(f.node.mode & 4); case "-writable": return (f) => (f.node.owner === "analyst" ? Boolean(f.node.mode & 0o200) : Boolean(f.node.mode & 2)); case "-executable": return (f) => Boolean(f.node.mode & 0o111);
      case "-print": actions.push("print"); return (f) => { ctx.io.out.write(`${f.shown}\n`); return true; };
      case "-delete": actions.push("delete"); return (f) => { ctx.vfs.remove(f.abs); return true; };
      case "-printf": { const fmt = val(); actions.push("printf"); return (f) => { ctx.io.out.write(cEscapes(fmt).replace(/%([pfmuUgsh%])/g, (_, c) => ({ p: f.shown, f: f.abs.split("/").pop(), m: (f.node.mode & 0o7777).toString(8), u: f.node.owner, g: f.node.group, s: String(sizeOf(f.node)), h: f.shown.slice(0, f.shown.lastIndexOf("/")) || ".", "%": "%" }[c]))); return true; }; }
      case "-exec": { const cmd = []; while (i < args.length && args[i] !== ";" && args[i] !== "+") cmd.push(args[i++]); const batch = args[i++] === "+"; actions.push("exec"); if (batch) { const all = []; ctx.after = () => ctx.sh.exec(cmd[0], cmd.slice(1).flatMap((c) => (c === "{}" ? all : [c])), ctx.io); return (f) => { all.push(f.shown); return true; }; } return (f) => ctx.sh.exec(cmd[0], cmd.slice(1).map((c) => c.replaceAll("{}", f.shown)), ctx.io) === 0; }
      case "-true": return () => true; case "-false": return () => false;
      default: throw new Error(`unknown predicate \`${t}'`);
    }
  };
  const and = () => { let left = primary(); while (i < args.length && args[i] !== "-o" && args[i] !== "-or" && args[i] !== ")") { if (args[i] === "-a" || args[i] === "-and") i += 1; const a = left; const b = primary(); left = (f) => a(f) && b(f); } return left; };
  const or = () => { let left = and(); while (args[i] === "-o" || args[i] === "-or") { i += 1; const a = left; const b = and(); left = (f) => a(f) || b(f); } return left; };
  let test; try { test = args.length ? or() : () => true; } catch (e) { return ctx.fail(isBug(e) ? `invalid argument \`${args[i - 1]}' to \`${args[i - 2]}'` : e.message); }
  let status = 0;
  for (const start of starts) {
    if (!ctx.vfs.exists(start)) { status = ctx.fail(`'${start}': No such file or directory`); continue; }
    for (const f of walk(ctx.vfs, start)) {
      f.node = ctx.vfs.get(f.abs); if (!f.node || f.depth > maxDepth || f.depth < minDepth) continue;
      const blocked = f.node.dir && f.node.owner !== "analyst" && !(f.node.mode & 1) && f.depth > 0;
      if (test(f) && !actions.length) ctx.io.out.write(`${f.shown}\n`);
      if (blocked) { /* listed, not entered */ }
    }
  }
  ctx.after?.(); return status;
};
const globSourceSimple = (g) => g.replace(/[*?]|\[!?[^\]]+\]|[\s\S]/g, (t) => (t === "*" ? "[\\s\\S]*" : t === "?" ? "[\\s\\S]" : t.length > 1 ? t.replace("[!", "[^") : escapeRegex(t)));
const xargs = (ctx) => {
  const [o, cmd] = opts(ctx.args, "nIdP", { "max-args": "n", "null": "0" }); const input = ctx.io.in.rest(); let items = o.d ? input.split(cEscapes(o.d)) : o["0"] ? input.split("\0") : input.match(/'[^']*'|"[^"]*"|\S+/g) || [];
  items = items.filter((x) => x !== "").map((x) => x.replace(/^(['"])([\s\S]*)\1$/, "$2")); if (o.I) items = lines(input);
  const run = cmd.length ? cmd : ["echo"]; let status = 0;
  if (o.I) { for (const item of items) { const s = ctx.sh.exec(run[0], run.slice(1).map((a) => a.replaceAll(o.I, item)), ctx.io); if (s) status = 123; } return status; }
  const size = o.n ? Number(o.n) : items.length || 1; for (let k = 0; k < Math.max(items.length, 1); k += size) { if (!items.length && o.r) break; const s = ctx.sh.exec(run[0], [...run.slice(1), ...items.slice(k, k + size)], ctx.io); if (s) status = 123; } return status;
};
const ls = (ctx) => {
  const [o, paths] = opts(ctx.args); const list = paths.length ? paths : ["."]; let status = 0; const out = [];
  const entry = (name, node) => (o.l ? `${modeString(node)} 1 ${node.owner.padEnd(8)} ${node.group.padEnd(8)} ${String(sizeOf(node)).padStart(5)} Jan  1 00:00 ${name}` : name);
  for (const p of list) { const node = ctx.vfs.get(p); if (!node) { status = ctx.fail(`cannot access '${p}': No such file or directory`, 2); continue; } if (!node.dir || o.d) { out.push(entry(p, node)); continue; } if (list.length > 1) out.push(`${p}:`); const names = ctx.vfs.list(p).filter((n) => o.a || o.A || !n.startsWith(".")); if (o.l) out.push(`total ${names.length * 4}`); for (const n of names) out.push(entry(n, ctx.vfs.get(`${p}/${n}`))); }
  ctx.io.out.write(join(out)); return status;
};
const statTool = (ctx) => {
  const [o, paths] = opts(ctx.args, "c", { format: "c" }); let status = 0;
  for (const p of paths) { const node = ctx.vfs.get(p); if (!node) { status = ctx.fail(`cannot statx '${p}': No such file or directory`); continue; } const fmt = o.c ?? "  File: %n\n  Size: %s\nAccess: (%a/%A)  Uid: %U  Gid: %G"; ctx.io.out.write(`${fmt.replace(/%([anAUGsFi%])/g, (_, c) => ({ a: (node.mode & 0o7777).toString(8), n: p, A: modeString(node), U: node.owner, G: node.group, s: String(sizeOf(node)), F: node.dir ? "directory" : "regular file", i: "1", "%": "%" }[c]))}\n`); }
  return status;
};
const base64Tool = (ctx) => {
  const [o, files] = opts(ctx.args, "w", { decode: "d", wrap: "w" }); const { texts, status } = readAll(ctx, files); const text = texts.map((t) => t.text).join("");
  if (o.d) { const bytes = fromBase64(text.replace(/\s/g, "")); if (!bytes) return ctx.fail("invalid input"); ctx.io.out.write(fromUtf8(bytes)); return status; }
  const enc = toBase64(utf8(text)); const width = o.w === undefined ? 76 : Number(o.w); ctx.io.out.write(`${width ? enc.match(new RegExp(`.{1,${width}}`, "g"))?.join("\n") ?? "" : enc}\n`); return status;
};
const xxd = (ctx) => {
  const [o, files] = opts(ctx.args, "c", { plain: "p", revert: "r" }); const { texts, status } = readAll(ctx, files); const text = texts.map((t) => t.text).join("");
  if (o.r) { const hex = o.p ? text.replace(/\s/g, "") : text.split("\n").map((l) => l.replace(/^[0-9a-f]+:\s*/, "").split("  ")[0]).join("").replace(/\s/g, ""); ctx.io.out.write(fromUtf8(Uint8Array.from(hex.match(/../g) || [], (h) => parseInt(h, 16)))); return status; }
  const bytes = utf8(text); if (o.p) { ctx.io.out.write(`${toHex(bytes).match(/.{1,60}/g)?.join("\n") ?? ""}\n`); return status; }
  for (let k = 0; k < bytes.length; k += 16) { const row = bytes.slice(k, k + 16); const hex = (toHex(row).match(/.{1,4}/g) || []).join(" "); ctx.io.out.write(`${k.toString(16).padStart(8, "0")}: ${hex.padEnd(39)}  ${Array.from(row, (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ".")).join("")}\n`); }
  return status;
};
// What a tool says when it was not given enough to work on, or "".
const FILES = { cp: "missing file operand", mv: "missing file operand", touch: "missing file operand" };
const NEEDS = { basename: 1, dirname: 1, expr: 1, seq: 1, sleep: 1, mkdir: 1, rmdir: 1, rm: 1, touch: 1, chmod: 2, chown: 2, cp: 2, mv: 2, join: 2, comm: 2, diff: 2, tr: 2 };
export function missingOperand(name, args) {
  let need = NEEDS[name]; if (!need) return ""; const end = args.indexOf("--"); const flag = name === "chmod" ? /^-[Rcfv]+$|^--/ : /^-[^\d-]|^--/;
  const flags = args.filter((a, i) => (end < 0 || i < end) && flag.test(a)); const operands = args.filter((a) => a !== "--" && !flags.includes(a));
  if ((name === "tr" && flags.some((f) => /^-[a-z]*[ds]|^--(delete|squeeze)/.test(f))) || (name === "rm" && flags.some((f) => /^-[a-zA-Z]*f/.test(f)))) need = name === "rm" ? 0 : 1;
  if (operands.length >= need || flags.some((f) => /^--(help|version|reference)/.test(f))) return "";
  return operands.length ? `missing ${FILES[name] && name !== "touch" ? "destination file " : ""}operand after '${operands.at(-1)}'` : FILES[name] ?? "missing operand";
}

export const TOOLS = {
  cat: (ctx) => { const [o, files] = opts(ctx.args); const { texts, status } = readAll(ctx, files); let text = texts.map((t) => t.text).join(""); if (o.n) { let n = 0; text = text.replace(/^(?=[\s\S])/gm, () => `${String((n += 1)).padStart(6)}\t`); } ctx.io.out.write(text); return status; },
  tac: (ctx) => { const { texts, status } = readAll(ctx, ctx.args); ctx.io.out.write(join(lines(texts.map((t) => t.text).join("")).reverse())); return status; },
  rev: (ctx) => { const { texts, status } = readAll(ctx, ctx.args); ctx.io.out.write(join(lines(texts.map((t) => t.text).join("")).map((l) => [...l].reverse().join("")))); return status; },
  nl: (ctx) => { const { texts, status } = readAll(ctx, ctx.args); let n = 0; ctx.io.out.write(join(lines(texts.map((t) => t.text).join("")).map((l) => (l.trim() ? `${String((n += 1)).padStart(6)}\t${l}` : "")))); return status; },
  grep, egrep: (ctx) => grep({ ...ctx, args: ["-E", ...ctx.args] }), fgrep: (ctx) => grep({ ...ctx, args: ["-F", ...ctx.args] }), sed, awk: (ctx) => runAwk(ctx), gawk: (ctx) => runAwk(ctx),
  sort, uniq, cut, tr, head: headTail(false), tail: headTail(true), wc, find, xargs, ls, stat: statTool, base64: base64Tool, xxd,
  paste: (ctx) => { const [o, files] = opts(ctx.args, "d", { serial: "s", delimiters: "d" }); const { texts, status } = readAll(ctx, files); const d = cEscapes(o.d ?? "\t"); if (o.s) { ctx.io.out.write(join(texts.map((t) => lines(t.text).join(d)))); return status; } const cols = texts.map((t) => lines(t.text)); const n = Math.max(0, ...cols.map((c) => c.length)); ctx.io.out.write(join(Array.from({ length: n }, (_, r) => cols.map((c) => c[r] ?? "").join(d)))); return status; },
  comm: (ctx) => { const o = {}; const files = []; for (const a of ctx.args) { if (/^-[123]+$/.test(a)) for (const d of a.slice(1)) o[d] = true; else if (a !== "--") files.push(a); } const { texts, status } = readAll(ctx, files); const a = lines(texts[0]?.text ?? ""); const b = lines(texts[1]?.text ?? ""); let i = 0; let j = 0; const out = []; const emit = (col, l) => { if (!o[String(col)]) out.push(`${"\t".repeat([1, 2, 3].slice(0, col - 1).filter((c) => !o[String(c)]).length)}${l}`); }; while (i < a.length || j < b.length) { if (j >= b.length || (i < a.length && a[i] < b[j])) emit(1, a[i++]); else if (i >= a.length || b[j] < a[i]) emit(2, b[j++]); else { emit(3, a[i]); i += 1; j += 1; } } ctx.io.out.write(join(out)); return status; },
  join: (ctx) => { const [o, files] = opts(ctx.args, "t12"); const { texts, status } = readAll(ctx, files); const t = o.t ?? " "; const split = (l) => (o.t ? l.split(t) : l.trim().split(/\s+/)); const k1 = Number(o["1"] ?? 1) - 1; const k2 = Number(o["2"] ?? 1) - 1; const right = lines(texts[1]?.text ?? "").map(split); ctx.io.out.write(join(lines(texts[0]?.text ?? "").map(split).flatMap((l) => right.filter((r) => r[k2] === l[k1]).map((r) => [l[k1], ...l.filter((_, i) => i !== k1), ...r.filter((_, i) => i !== k2)].join(t))))); return status; },
  diff: (ctx) => { const { texts, status } = readAll(ctx, ctx.args.filter((a) => !a.startsWith("-"))); const a = lines(texts[0]?.text ?? ""); const b = lines(texts[1]?.text ?? ""); const out = [...a.filter((l) => !b.includes(l)).map((l) => `< ${l}`), ...b.filter((l) => !a.includes(l)).map((l) => `> ${l}`)]; ctx.io.out.write(join(out)); return status || (out.length ? 1 : 0); },
  tee: (ctx) => { const [o, files] = opts(ctx.args); const text = ctx.io.in.rest(); for (const f of files) ctx.vfs.write(f, (o.a ? ctx.vfs.read(f) ?? "" : "") + text); ctx.io.out.write(text); return 0; },
  seq: (ctx) => { const [o, nums] = opts(ctx.args.map((a) => (/^-\d/.test(a) ? ` ${a}` : a)), "sfw"); const n = nums.map((x) => Number(x.trim())); const [a, step, b] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], 1, n[1]] : n; const out = []; for (let x = a; step > 0 ? x <= b : x >= b; x += step) out.push(o.w ? String(x).padStart(String(b).length, "0") : String(x)); ctx.io.out.write(out.length ? `${out.join(cEscapes(o.s ?? "\n"))}\n` : ""); return 0; },
  basename: (ctx) => { const [o, a] = opts(ctx.args, "s"); const names = o.a ? a : [a[0]]; for (const p of names) { let b = p.replace(/\/+$/, "").split("/").pop() || "/"; const suffix = o.s ?? (!o.a ? a[1] : undefined); if (suffix && b.endsWith(suffix) && b !== suffix) b = b.slice(0, -suffix.length); ctx.io.out.write(`${b}\n`); } return 0; },
  dirname: (ctx) => { const p = ctx.args[0].replace(/\/+$/, ""); const at = p.lastIndexOf("/"); ctx.io.out.write(`${at < 0 ? "." : at === 0 ? "/" : p.slice(0, at)}\n`); return 0; },
  realpath: (ctx) => { for (const p of ctx.args.filter((a) => !a.startsWith("-"))) ctx.io.out.write(`${ctx.vfs.abs(p)}\n`); return 0; }, readlink: (ctx) => TOOLS.realpath(ctx),
  touch: (ctx) => { for (const f of ctx.args.filter((a) => !a.startsWith("-"))) if (!ctx.vfs.exists(f)) ctx.vfs.write(f, ""); return 0; },
  mkdir: (ctx) => { for (const f of ctx.args.filter((a) => !a.startsWith("-"))) ctx.vfs.mkdir(f); return 0; },
  rm: (ctx) => { const [o, files] = opts(ctx.args); let status = 0; for (const f of files) { if (!ctx.vfs.exists(f)) { if (!o.f) status = ctx.fail(`cannot remove '${f}': No such file or directory`); continue; } if (ctx.vfs.isDir(f) && !o.r && !o.R) { status = ctx.fail(`cannot remove '${f}': Is a directory`); continue; } ctx.vfs.remove(f); } return status; },
  rmdir: (ctx) => { for (const f of ctx.args) ctx.vfs.remove(f); return 0; },
  cp: (ctx) => { const [o, files] = opts(ctx.args); const to = files.pop(); for (const f of files) {
    if (ctx.vfs.isDir(f)) {
      if (!o.r && !o.R && !o.a) return ctx.fail(`-r not specified; omitting directory '${f}'`);
      const from = ctx.vfs.abs(f); const target = ctx.vfs.abs(ctx.vfs.isDir(to) ? `${to}/${from.split("/").pop()}` : to);
      if (`${target}/`.startsWith(`${from}/`)) return ctx.fail(`cannot copy a directory, '${f}', into itself, '${target}'`);
      const copy = (a, b) => { if (!ctx.vfs.isDir(a)) { ctx.vfs.write(b, ctx.vfs.read(a), { mode: ctx.vfs.get(a).mode }); return; } ctx.vfs.mkdir(b); for (const n of ctx.vfs.list(a)) copy(`${a}/${n}`, `${b}/${n}`); }; copy(from, target); continue;
    }
    const text = ctx.vfs.read(f); if (text === null) return ctx.fail(`cannot stat '${f}': No such file or directory`); ctx.vfs.write(ctx.vfs.isDir(to) ? `${to}/${f.split("/").pop()}` : to, text, { mode: ctx.vfs.get(f).mode }); } return 0; },
  mv: (ctx) => { const [, files] = opts(ctx.args); const to = files.pop(); for (const f of files) { const node = ctx.vfs.get(f); if (!node) return ctx.fail(`cannot stat '${f}': No such file or directory`); ctx.vfs.write(ctx.vfs.isDir(to) ? `${to}/${f.split("/").pop()}` : to, node.text, { mode: node.mode, owner: node.owner }); ctx.vfs.remove(f); } return 0; },
  chmod: (ctx) => { const [mode, ...files] = ctx.args.filter((a) => a !== "-R"); for (const f of files) { const node = ctx.vfs.get(f); if (!node) return ctx.fail(`cannot access '${f}': No such file or directory`); if (/^[0-7]+$/.test(mode)) node.mode = parseInt(mode, 8); else for (const part of mode.split(",")) { const m = /^([ugoa]*)([-+=])([rwxst]*)$/.exec(part); if (!m) return ctx.fail(`invalid mode: '${mode}'`); const who = m[1] || "a"; let bits = 0; for (const p of m[3]) { const base = { r: 4, w: 2, x: 1 }[p]; if (base) for (const w of who === "a" ? "ugo" : who) bits |= base << { u: 6, g: 3, o: 0 }[w]; if (p === "s") bits |= (who.includes("u") || who === "a" ? 0o4000 : 0) | (who.includes("g") ? 0o2000 : 0); if (p === "t") bits |= 0o1000; } node.mode = m[2] === "+" ? node.mode | bits : m[2] === "-" ? node.mode & ~bits : bits; } } return 0; },
  chown: (ctx) => { const [who, ...files] = ctx.args; for (const f of files) { const node = ctx.vfs.get(f); if (node) [node.owner, node.group = node.group] = who.split(":"); } return 0; },
  md5sum: sumTool("md5"), sha1sum: sumTool("sha1"), sha256sum: sumTool("sha256"), sha512sum: sumTool("sha512"),
  date: (ctx) => { const [o, rest] = opts(ctx.args, "d", { date: "d", utc: "u" }); const ms = o.d === undefined ? Date.now() : parseDate(o.d); if (ms === null) return ctx.fail(`invalid date '${o.d}'`); const odd = rest.find((a) => !a.startsWith("+")); if (odd !== undefined) return ctx.fail(`invalid date '${odd}'`); const fmt = rest.find((a) => a.startsWith("+")); ctx.io.out.write(`${fmt ? strftime(ms, fmt.slice(1)) : strftime(ms, "%a %b %e %H:%M:%S UTC %Y")}\n`); return 0; },
  sleep: (ctx) => { const bad = ctx.args.find((a) => !/^(\d+\.?\d*|\.\d+)[smhd]?$|^infinity$/.test(a)); return bad === undefined ? 0 : ctx.fail(`invalid time interval '${bad}'`); }, clear: () => 0, sync: () => 0,
  whoami: (ctx) => { ctx.io.out.write(`${ctx.sh.get("USER")}\n`); return 0; }, id: (ctx) => { ctx.io.out.write("uid=1000(analyst) gid=1000(analyst) groups=1000(analyst)\n"); return 0; }, hostname: (ctx) => { ctx.io.out.write(`${ctx.sh.get("HOSTNAME")}\n`); return 0; }, uname: (ctx) => { ctx.io.out.write(ctx.args.includes("-a") ? "Linux sandbox 6.8.0-breakpoint x86_64 GNU/Linux\n" : "Linux\n"); return 0; },
  env: (ctx) => { if (ctx.args.length) return ctx.sh.exec(ctx.args[0], ctx.args.slice(1), ctx.io); for (const [k, x] of ctx.sh.vars) if (x.exported && typeof x.v === "string") ctx.io.out.write(`${k}=${x.v}\n`); return 0; }, printenv: (ctx) => { const v = ctx.sh.get(ctx.args[0]); if (v === undefined) return 1; ctx.io.out.write(`${v}\n`); return 0; },
  mktemp: (ctx) => { const dir = ctx.args.includes("-d"); const p = `/tmp/tmp.${Math.random().toString(36).slice(2, 12)}`; if (dir) ctx.vfs.mkdir(p); else ctx.vfs.write(p, ""); ctx.io.out.write(`${p}\n`); return 0; },
  strings: (ctx) => { const [o, files] = opts(ctx.args, "n"); const { texts, status } = readAll(ctx, files); const n = Number(o.n ?? 4); ctx.io.out.write(join(texts.flatMap((t) => t.text.match(new RegExp(`[\\x20-\\x7e]{${n},}`, "g")) || []))); return status; },
  fold: (ctx) => { const [o, files] = opts(ctx.args, "w"); const { texts, status } = readAll(ctx, files); const w = Number(o.w ?? 80); ctx.io.out.write(join(lines(texts.map((t) => t.text).join("")).flatMap((l) => l.match(new RegExp(`.{1,${w}}`, "g")) || [""]))); return status; },
  column: (ctx) => { const [o, files] = opts(ctx.args, "s"); const { texts, status } = readAll(ctx, files); const rows = lines(texts.map((t) => t.text).join("")).map((l) => (o.s ? l.split(o.s) : l.trim().split(/\s+/))); if (!o.t) { ctx.io.out.write(join(rows.map((r) => r.join(" ")))); return status; } const w = []; rows.forEach((r) => r.forEach((c, i) => { w[i] = Math.max(w[i] || 0, c.length); })); ctx.io.out.write(join(rows.map((r) => r.map((c, i) => (i < r.length - 1 ? c.padEnd(w[i]) : c)).join("  ")))); return status; },
  expr: (ctx) => { const [a, op, b] = ctx.args; if (op !== undefined && (b === undefined || !/^([-+*/%<>]|!?=)$/.test(op))) return ctx.fail(/^([-+*/%<>]|!?=)$/.test(op) ? `syntax error: missing argument after '${op}'` : `syntax error: unexpected argument '${op}'`, 2); const x = Number(a); const y = Number(b); const v = op === undefined ? a : { "+": x + y, "-": x - y, "*": x * y, "/": Math.trunc(x / y), "%": x % y, "=": Number(a === b), "!=": Number(a !== b), "<": Number(x < y), ">": Number(x > y) }[op]; ctx.io.out.write(`${v}\n`); return v === 0 || v === "0" ? 1 : 0; },
  bc: (ctx) => { const text = ctx.io.in.rest(); const out = lines(text).map((l) => { const t = l.replace(/scale=\d+;?/, "").trim(); if (!/^[\d\s+\-*/%().]+$/.test(t)) return ""; return String(ctx.sh.arith(t)); }).filter(Boolean); ctx.io.out.write(join(out)); return 0; },
  which: (ctx) => { let status = 0; for (const n of ctx.args) { if (Object.hasOwn(TOOLS, n) || ctx.vfs.exists(`/host/bin/${n}`)) ctx.io.out.write(`/usr/bin/${n}\n`); else status = 1; } return status; },
  file: (ctx) => { for (const f of ctx.args) { const node = ctx.vfs.get(f); ctx.io.out.write(`${f}: ${!node ? "cannot open" : node.dir ? "directory" : node.text.startsWith("#!") ? `${node.text.split("\n")[0].slice(2).split("/").pop()} script, ASCII text executable` : /^[\x09\x0a\x0d\x20-\x7e]*$/.test(node.text) ? (node.text ? "ASCII text" : "empty") : "data"}\n`); } return 0; },
  od: (ctx) => { // the common forms: od -An -tx1 / -c, and plain octal words
    const [o, files] = opts(ctx.args, "tAjN"); const { texts, status } = readAll(ctx, files); const bytes = texts.flatMap((t) => [...utf8(t.text)]);
    const type = o.t || (o.c ? "c" : o.x ? "x2" : "o2"); const noAddr = o.A === "n"; const out = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const row = bytes.slice(i, i + 16); let cells;
      if (type === "x1") cells = row.map((b) => ` ${b.toString(16).padStart(2, "0")}`);
      else if (type === "c") cells = row.map((b) => ({ 10: "  \\n", 9: "  \\t", 13: "  \\r", 0: "  \\0" }[b] ?? (b >= 32 && b < 127 ? `   ${String.fromCharCode(b)}` : ` ${b.toString(8).padStart(3, "0")}`)));
      else { const words = []; for (let j = 0; j < row.length; j += 2) words.push((row[j] | ((row[j + 1] ?? 0) << 8))); cells = words.map((w) => (type === "x2" ? ` ${w.toString(16).padStart(4, "0")}` : ` ${w.toString(8).padStart(6, "0")}`)); }
      out.push(`${noAddr ? "" : i.toString(8).padStart(7, "0")}${cells.join("")}`);
    }
    if (!noAddr) out.push(bytes.length.toString(8).padStart(7, "0"));
    ctx.io.out.write(out.length ? `${out.join("\n")}\n` : ""); return status;
  }, hexdump: (ctx) => xxd({ ...ctx, args: ctx.args.filter((a) => a !== "-C") })
};
