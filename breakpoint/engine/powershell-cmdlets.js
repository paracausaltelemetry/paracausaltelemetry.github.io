// The cmdlets, Out-Default's table and list formatting, and the host mocks:
// Get-Service, Get-WinEvent and friends read JSON fixtures from /host/ps/,
// and the remediation cmdlets (Stop-Process, Disable-LocalUser...) change them.
import { HASHES, toHex, utf8 } from "./common.js?v=bp12";
import {
  PSError, PSHash, PSObj, ScriptBlock, RegexMatch, asList, callMethod, collapse, equal, fmtNum, formatString, getMember, getProp,
  hashGet, hashSet, keyOf, makeObj, netRegex, order, setProp, sortCompare, toNum, toStr, truthy, wildcard
} from "./powershell.js?v=bp12";
import { NOW, PSChar, PSDate, PSSpan, castTo, enumerable, newObject, parseDate } from "./powershell-types.js?v=bp12";
import { PsParser } from "./powershell-parser.js?v=bp12";

export const CMDLETS = {};
const def = (name, params, fn, opts = {}) => { CMDLETS[name.toLowerCase()] = { name, params: params.map((p) => (typeof p === "string" ? parseSpec(p) : p)), fn, ...opts }; };
// "Path:0" positional 0, "Recurse!" switch, "Value:1*" takes the remaining positionals
const parseSpec = (s) => { const m = /^(\w+)(?::(\d+)(\*)?)?(!)?$/.exec(s); return { name: m[1], pos: m[2] === undefined ? undefined : Number(m[2]), rest: Boolean(m[3]), switch: Boolean(m[4]) }; };
export const ALIASES = {
  "?": "where-object", where: "where-object", "%": "foreach-object", foreach: "foreach-object", select: "select-object", sort: "sort-object", group: "group-object", measure: "measure-object",
  gc: "get-content", cat: "get-content", type: "get-content", sc: "set-content", ac: "add-content", ls: "get-childitem", dir: "get-childitem", gci: "get-childitem", gi: "get-item", echo: "write-output", write: "write-output",
  sls: "select-string", iex: "invoke-expression", icm: "invoke-command", cd: "set-location", sl: "set-location", chdir: "set-location", pwd: "get-location", gl: "get-location", ni: "new-item", mkdir: "new-item", md: "new-item",
  ri: "remove-item", rm: "remove-item", del: "remove-item", erase: "remove-item", rd: "remove-item", rmdir: "remove-item", cp: "copy-item", copy: "copy-item", cpi: "copy-item", mv: "move-item", move: "move-item", mi: "move-item", ren: "rename-item", rni: "rename-item",
  ft: "format-table", fl: "format-list", tee: "tee-object", diff: "compare-object", compare: "compare-object", sleep: "start-sleep", gm: "get-member", gsv: "get-service", gps: "get-process", ps: "get-process", spps: "stop-process", kill: "stop-process",
  epcsv: "export-csv", ipcsv: "import-csv", gv: "get-variable", sv: "set-variable", set: "set-variable", rv: "remove-variable", clv: "clear-variable", cls: "clear-host", clear: "clear-host", gcm: "get-command", ogv: "out-gridview",
  rvpa: "resolve-path", gu: "get-unique", oh: "out-host", ii: "invoke-item", gp: "get-itemproperty", sp: "set-itemproperty", rp: "remove-itemproperty", nv: "new-variable", gdr: "get-psdrive", pushd: "push-location", popd: "pop-location"
};
export const resolveCmdlet = (lower) => CMDLETS[lower] || CMDLETS[ALIASES[lower]] || null;

/* ---------- output formatting ---------- */
export class FormatLines { constructor(lines) { this.lines = lines; } }
const isObjectLike = (v) => v instanceof PSHash || (v instanceof PSObj && !v.toStr);
export const cellText = (v) => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return `{${v.map(cellText).join(", ")}}`;
  if (v instanceof PSDate) return v.format("M/d/yyyy h:mm:ss tt");
  if (v instanceof PSHash) return "System.Collections.Hashtable";
  return toStr(v).replace(/\r?\n/g, " ");
};
const isNumeric = (v) => typeof v === "number";
const columnsOf = (o) => (o instanceof PSHash ? null : Array.isArray(o.view) ? o.view : [...o.props.values()].filter((p) => !p.hidden).map((p) => p.name));
function table(rows, cols, valueOf = (o, c) => getMember(o, c)) {
  const cells = rows.map((o) => cols.map((c) => valueOf(o, c)));
  const right = cols.map((_, i) => cells.length > 0 && cells.every((r) => r[i] === null || r[i] === undefined || isNumeric(r[i])) && cells.some((r) => isNumeric(r[i])));
  const text = cells.map((r) => r.map(cellText));
  const widths = cols.map((c, i) => Math.max(c.length, ...text.map((r) => r[i].length)));
  const line = (parts) => parts.map((t, i) => (right[i] ? t.padStart(widths[i]) : i === parts.length - 1 ? t : t.padEnd(widths[i]))).join(" ").replace(/\s+$/, "");
  return ["", line(cols), line(cols.map((c) => "-".repeat(c.length))), ...text.map(line), ""];
}
function list(objects, cols) {
  const out = [""];
  for (const o of objects) {
    const names = cols || columnsOf(o); const width = Math.max(...names.map((n) => n.length), 0);
    for (const n of names) out.push(`${n.padEnd(width)} : ${cellText(getMember(o, n))}`.replace(/\s+$/, ""));
    out.push("");
  }
  return out;
}
function fileListing(items) {
  const out = []; let dir = null;
  for (const o of items) {
    const parent = getProp(o, "PSParentPath") ?? "";
    if (parent !== dir) { if (dir !== null) out.push(""); dir = parent; out.push("", `    Directory: ${parent}`, "", "Mode                 LastWriteTime         Length Name", "----                 -------------         ------ ----"); }
    const when = getProp(o, "LastWriteTime"); const len = getProp(o, "Length");
    out.push(`${toStr(getProp(o, "Mode")).padEnd(13)}${when.format("M/d/yyyy").padStart(12)}${when.format("h:mm tt").padStart(9)}${(len === null || len === undefined ? "" : String(len)).padStart(15)} ${getProp(o, "Name")}`);
  }
  out.push("");
  return out;
}
export function formatDefault(items) {
  items = items.flatMap((x) => (Array.isArray(x) ? x : [x])).filter((x) => x !== null && x !== undefined);
  const lines = []; let i = 0;
  while (i < items.length) {
    const v = items[i];
    if (v instanceof FormatLines) { lines.push(...v.lines); i += 1; continue; }
    if (!isObjectLike(v)) { lines.push(v instanceof PSDate ? v.format("dddd, MMMM d, yyyy h:mm:ss tt") : toStr(v)); i += 1; continue; }
    if (v instanceof PSHash) { const run = []; while (i < items.length && items[i] instanceof PSHash) run.push(items[i++]); const entries = run.flatMap((h) => [...h.m.values()]); lines.push(...table(entries, ["Name", "Value"], (e, c) => (c === "Name" ? e.key : e.value)).map((l, k) => (k > 0 && k < 3 ? l : l))); fixHashWidths(lines, entries); continue; }
    const run = []; const first = v;
    while (i < items.length && items[i] instanceof PSObj && !items[i].toStr && items[i].view === first.view && (first.view || sameShape(items[i], first))) run.push(items[i++]);
    if (first.view === "file") lines.push(...fileListing(run));
    else if (first.view === "list") lines.push(...list(run));
    else { const cols = columnsOf(first); if (cols.length === 0) { lines.push(""); continue; } lines.push(...(cols.length <= 4 || Array.isArray(first.view) ? table(run, cols) : list(run, cols))); }
  }
  return lines;
}
const sameShape = (a, b) => a.type === b.type && a.props.size === b.props.size && [...a.props.keys()].every((k) => b.props.has(k));
function fixHashWidths(lines, entries) { // hashtables print with a 30-wide Name column, as PowerShell's default view does
  const start = lines.length - entries.length - 4; const width = Math.max(30, ...entries.map((e) => cellText(e.key).length));
  lines[start + 1] = `${"Name".padEnd(width)} Value`; lines[start + 2] = `${"----".padEnd(width)} -----`;
  entries.forEach((e, k) => { lines[start + 3 + k] = `${cellText(e.key).padEnd(width)} ${cellText(e.value)}`.replace(/\s+$/, ""); });
}
export class OutDefault {
  constructor(output) { this.output = output; this.buf = []; }
  push(v) {
    if (v === null || v === undefined) return;
    if (isObjectLike(v) || v instanceof FormatLines) { this.buf.push(v); return; }
    this.flush(); this.output.write(`${formatDefault([v]).join("\n")}\n`);
  }
  flush() { if (!this.buf.length) return; const lines = formatDefault(this.buf); this.buf = []; this.output.write(`${lines.join("\n")}\n`); }
}

/* ---------- helpers ---------- */
const items = (p, input, name = "InputObject") => (input ? input : asList(enumerable(p[name])));
export const norm = (path) => { let s = toStr(path).replace(/\\/g, "/"); s = s.replace(/^[A-Za-z]:(?=\/|$)/, "") || "/"; if (s === "~" || s.startsWith("~/")) s = `/home/analyst${s.slice(1)}`; if (/^FileSystem::/i.test(s)) s = s.slice(12); return s; };
const hasWild = (s) => /[*?[]/.test(s);
const join = (a, b) => (a === "/" ? `/${b}` : `${a}/${b}`);
function expand(vfs, text) {
  const s = norm(text); const abs = vfs.abs(s);
  if (!hasWild(s)) return vfs.exists(abs) ? [abs] : [];
  let paths = ["/"];
  for (const seg of abs.split("/").filter(Boolean)) {
    const next = [];
    for (const base of paths) {
      if (!vfs.isDir(base)) continue;
      if (hasWild(seg)) { const re = wildcard(seg); for (const name of vfs.list(base)) if (re.test(name)) next.push(join(base, name)); } else { const p = join(base, seg); if (vfs.exists(p)) next.push(p); }
    }
    paths = next;
  }
  return paths;
}
const notFound = (ctx, path) => ctx.emitError(`Cannot find path '${ctx.vfs.abs(norm(path))}' because it does not exist.`, "ItemNotFoundException", path);
const resolveOrError = (ctx, path) => { const found = expand(ctx.vfs, path); if (!found.length) { if (hasWild(norm(path))) return []; notFound(ctx, path); } return found; };
const modeText = (node) => (node.dir ? "d----" : "-a---");
const unixMode = (node) => { const m = node.mode ?? 0o644; const bits = "rwxrwxrwx".split("").map((c, i) => (m & (1 << (8 - i)) ? c : "-")).join(""); return `${node.dir ? "d" : "-"}${bits}`; };
export function fileInfo(vfs, abs) {
  const node = vfs.nodes.get(abs); const name = abs === "/" ? "/" : abs.slice(abs.lastIndexOf("/") + 1); const parent = abs.slice(0, abs.lastIndexOf("/")) || "/";
  const when = node.mtime ? parseDate(node.mtime) : new PSDate(NOW - 86400000 * 2);
  const o = makeObj([
    ["Name", name], ["FullName", abs], ["Mode", modeText(node)], ["UnixMode", unixMode(node)], ["User", node.owner], ["Group", node.group], ["LastWriteTime", when], ["CreationTime", when], ["LastAccessTime", when],
    ...(node.dir ? [] : [["Length", utf8(node.text).length], ["Extension", /\.[^.]*$/.exec(name)?.[0] ?? ""], ["BaseName", name.replace(/\.[^.]*$/, "")], ["DirectoryName", parent]]),
    ...(node.dir ? [["Extension", ""], ["BaseName", name], ["Parent", parent]] : []),
    ["PSIsContainer", Boolean(node.dir)], ["PSParentPath", parent], ["PSPath", abs], ["Exists", true], ["Attributes", node.dir ? "Directory" : "Archive"]
  ], node.dir ? "System.IO.DirectoryInfo" : "System.IO.FileInfo");
  o.view = "file"; o.toStr = undefined;
  o.callMethod = (n) => { if (n === "tostring") return abs; if (n === "opentext") return null; return undefined; };
  return o;
}
const fileArgOf = (v) => (v instanceof PSObj && getProp(v, "FullName") !== undefined ? getProp(v, "FullName") : toStr(v));
const lines = (text) => { if (text === "") return []; const t = text.endsWith("\n") ? text.slice(0, -1) : text; return t.split(/\r?\n/); };
const relPath = (vfs, abs) => (abs.startsWith(`${vfs.cwd}/`) ? abs.slice(vfs.cwd.length + 1) : abs);
const runSb = (ctx, sb, item, args = []) => {
  const scope = sb.scope; const prev = scope.vars.get("_");
  try { return ctx.interp.invoke(sb, args, { dollar: item, dot: true }); } finally { if (prev) scope.vars.set("_", prev); else scope.vars.delete("_"); }
};
const propValue = (ctx, item, spec) => {
  if (spec instanceof ScriptBlock) return collapse(runSb(ctx, spec, item));
  if (spec instanceof PSHash) return propValue(ctx, item, hashGet(spec, "Expression") ?? hashGet(spec, "e"));
  return getMember(item, toStr(spec));
};
const calcName = (h) => toStr(hashGet(h, "Name") ?? hashGet(h, "n") ?? hashGet(h, "Label") ?? hashGet(h, "l") ?? toStr(hashGet(h, "Expression") ?? hashGet(h, "e")));
const propNames = (item) => (item instanceof PSObj ? [...item.props.values()].map((p) => p.name) : item instanceof PSHash ? [] : []);
const writeHost = (ctx, text) => ctx.interp.output.write(text);
const textOf = (v, sep = " ") => (Array.isArray(v) ? v.map((x) => textOf(x, sep)).join(sep) : v instanceof PSDate ? v.toPs() : toStr(v));

/* ---------- output cmdlets ---------- */
def("Write-Output", ["InputObject:0*", "NoEnumerate!"], (p, input) => (input ? input : p.NoEnumerate ? [collapse(asList(p.InputObject))] : asList(p.InputObject).flatMap((x) => asList(enumerable(x)))));
def("Write-Host", ["Object:0*", "NoNewline!", "Separator", "ForegroundColor", "BackgroundColor"], (p, input, ctx) => { const sep = p.Separator === undefined ? " " : toStr(p.Separator); const parts = input ?? asList(p.Object); writeHost(ctx, parts.map((x) => textOf(x, sep)).join(sep) + (p.NoNewline ? "" : "\n")); return []; });
def("Write-Information", ["MessageData:0", "Tags"], (p, input, ctx) => { writeHost(ctx, `${textOf(p.MessageData)}\n`); return []; });
def("Write-Warning", ["Message:0"], (p, input, ctx) => { for (const m of input ?? [p.Message]) writeHost(ctx, `WARNING: ${toStr(m)}\n`); return []; });
def("Write-Verbose", ["Message:0"], (p, input, ctx) => { if (p.Verbose || /^continue$/i.test(toStr(ctx.interp.getVar("VerbosePreference", ctx.scope)))) writeHost(ctx, `VERBOSE: ${toStr(p.Message)}\n`); return []; });
def("Write-Debug", ["Message:0"], () => []);
def("Write-Progress", ["Activity:0", "Status:1", "PercentComplete", "Completed!", "Id", "CurrentOperation"], () => []);
def("Write-Error", ["Message:0", "Category", "ErrorId", "TargetObject", "Exception", "ErrorRecord"], (p, input, ctx) => { ctx.emitError(toStr(p.Message ?? p.Exception ?? p.ErrorRecord ?? input?.[0] ?? ""), "WriteErrorException", p.TargetObject); return []; });
def("Out-Null", ["InputObject"], () => []);
def("Out-Host", ["InputObject", "Paging!"], (p, input, ctx) => { const v = items(p, input); if (v.length) ctx.interp.output.write(`${formatDefault(v).join("\n")}\n`); return []; });
def("Out-Default", ["InputObject"], (p, input, ctx) => CMDLETS["out-host"].fn(p, input, ctx));
def("Out-String", ["InputObject", "Stream!", "Width"], (p, input) => { const text = formatDefault(items(p, input)); return p.Stream ? text : [text.length ? `${text.join("\n")}\n` : ""]; });
def("Out-File", ["FilePath:0", "InputObject", "Append!", "Encoding", "NoNewline!", "Force!", "Width", "NoClobber!"], (p, input, ctx) => { const path = norm(p.FilePath); const text = formatDefault(items(p, input)).join(p.NoNewline ? "" : "\n") + (p.NoNewline ? "" : "\n"); ctx.vfs.write(path, (p.Append ? ctx.vfs.read(path) ?? "" : "") + text); return []; }, { aliases: { path: "FilePath" } });
def("Out-GridView", ["InputObject", "Title"], () => { throw new PSError("Out-GridView needs a desktop; use Format-Table or Out-String here.", "NotSupported"); });
def("Clear-Host", [], () => []);
def("Format-Table", ["Property:0", "AutoSize!", "HideTableHeaders!", "Wrap!", "GroupBy"], (p, input, ctx) => formatAs(ctx, items(p, input), p.Property, "table", p.HideTableHeaders));
def("Format-List", ["Property:0"], (p, input, ctx) => formatAs(ctx, items(p, input), p.Property, "list"));
def("Format-Wide", ["Property:0", "Column", "AutoSize!"], (p, input, ctx) => new FormatLines(["", ...items(p, input).map((o) => cellText(p.Property ? propValue(ctx, o, p.Property) : getMember(o, "Name") ?? o)), ""]));
function formatAs(ctx, objs, props, kind, noHeader) {
  if (!objs.length) return [];
  const specs = props === undefined ? null : asList(props);
  if (!specs && !objs.every(isObjectLike)) { if (kind === "list") return new FormatLines(["", ...objs.flatMap((o) => (isObjectLike(o) ? list([o]).slice(1) : [toStr(o), ""]))]); return new FormatLines(formatDefault(objs)); }
  const names = specs ? specs.flatMap((s) => (s instanceof PSHash ? [calcName(s)] : s instanceof ScriptBlock ? [toStr(s.text)] : hasWild(toStr(s)) ? propNames(objs[0]).filter((n) => wildcard(toStr(s)).test(n)) : [toStr(s)])) : objs[0] instanceof PSHash ? ["Name", "Value"] : columnsOf(objs[0]) === null || typeof objs[0].view === "string" ? propNames(objs[0]) : columnsOf(objs[0]);
  const specFor = (n) => specs?.find((s) => (s instanceof PSHash ? calcName(s) === n : toStr(s) === n)) ?? n;
  const rows = objs[0] instanceof PSHash && !specs ? objs.flatMap((h) => [...h.m.values()].map((e) => makeObj([["Name", e.key], ["Value", e.value]]))) : objs;
  const valueOf = (o, n) => { const s = specFor(n); return s instanceof PSHash || s instanceof ScriptBlock ? propValue(ctx, o, s) : getMember(o, n); };
  if (kind === "list") { const out = [""]; const width = Math.max(...names.map((n) => n.length)); for (const o of rows) { for (const n of names) out.push(`${n.padEnd(width)} : ${cellText(valueOf(o, n))}`.replace(/\s+$/, "")); out.push(""); } return new FormatLines(out); }
  const t = table(rows, names, valueOf); return new FormatLines(noHeader ? [t[0], ...t.slice(3)] : t);
}

/* ---------- files ---------- */
def("Get-Content", ["Path:0", "LiteralPath", "Raw!", "TotalCount", "Tail", "Encoding", "Delimiter", "AsByteStream!", "ReadCount", "Stream", "Force!"], (p, input, ctx) => {
  const out = [];
  for (const raw of asList(p.Path ?? p.LiteralPath ?? input?.map(fileArgOf))) {
    for (const abs of resolveOrError(ctx, fileArgOf(raw))) {
      if (ctx.vfs.isDir(abs)) { ctx.emitError(`Unable to get content because it is a directory: '${abs}'. Please use 'Get-ChildItem' instead.`, "ItemNotFoundException"); continue; }
      const text = ctx.vfs.read(abs);
      if (p.AsByteStream) { const b = Array.from(utf8(text)); out.push(...(p.Raw ? [b] : b)); continue; }
      if (p.Raw) { out.push(text); continue; }
      let ls = p.Delimiter !== undefined ? text.split(toStr(p.Delimiter)).map((x, i, a) => (i < a.length - 1 ? x + toStr(p.Delimiter) : x)).filter((x) => x !== "") : lines(text);
      if (p.TotalCount !== undefined && toNum(p.TotalCount) >= 0) ls = ls.slice(0, toNum(p.TotalCount));
      if (p.Tail !== undefined) ls = toNum(p.Tail) === 0 ? [] : ls.slice(-toNum(p.Tail));
      out.push(...ls);
    }
  }
  return out;
}, { aliases: { first: "TotalCount", head: "TotalCount", last: "Tail", path: "Path", pspath: "LiteralPath" } });
const contentOf = (values) => values.map((v) => (v instanceof PSDate ? v.toPs() : toStr(v)));
def("Set-Content", ["Path:0", "Value:1", "NoNewline!", "Encoding", "Force!", "PassThru!"], (p, input, ctx) => { const v = contentOf(input ?? asList(p.Value)); for (const path of asList(p.Path)) ctx.vfs.write(norm(path), p.NoNewline ? v.join("") : v.map((x) => `${x}\n`).join("")); return []; });
def("Add-Content", ["Path:0", "Value:1", "NoNewline!", "Encoding", "Force!", "PassThru!"], (p, input, ctx) => { const v = contentOf(input ?? asList(p.Value)); for (const path of asList(p.Path)) { const abs = norm(path); ctx.vfs.write(abs, (ctx.vfs.read(abs) ?? "") + (p.NoNewline ? v.join("") : v.map((x) => `${x}\n`).join(""))); } return []; });
def("Clear-Content", ["Path:0"], (p, input, ctx) => { for (const path of asList(p.Path)) for (const abs of resolveOrError(ctx, path)) ctx.vfs.write(abs, ""); return []; });
def("Test-Path", ["Path:0", "PathType", "IsValid!", "LiteralPath", "Filter", "NewerThan", "OlderThan"], (p, input, ctx) => asList(p.Path ?? p.LiteralPath ?? input).map((raw) => {
  const path = toStr(raw); if (/^env:/i.test(path)) return ctx.interp.env.has(path.slice(4).toLowerCase());
  if (/^(HK\w+:|Registry::)/i.test(path)) return Boolean(registryKey(ctx, path));
  if (p.IsValid) return true;
  const found = expand(ctx.vfs, path); const kind = toStr(p.PathType ?? "Any").toLowerCase();
  return found.some((a) => (kind === "leaf" ? ctx.vfs.isFile(a) : kind === "container" ? ctx.vfs.isDir(a) : true));
}));
def("Get-Item", ["Path:0", "LiteralPath", "Force!"], (p, input, ctx) => asList(p.Path ?? p.LiteralPath ?? input).flatMap((path) => resolveOrError(ctx, toStr(path)).map((a) => fileInfo(ctx.vfs, a))));
def("Get-ChildItem", ["Path:0", "Filter:1", "Recurse!", "File!", "Directory!", "Include", "Exclude", "Name!", "Force!", "Hidden!", "Depth", "LiteralPath", "Attributes", "FollowSymlink!"], (p, input, ctx) => {
  const out = []; const filter = p.Filter === undefined ? null : wildcard(toStr(p.Filter)); const include = p.Include === undefined ? null : asList(p.Include).map((x) => wildcard(toStr(x))); const exclude = p.Exclude === undefined ? null : asList(p.Exclude).map((x) => wildcard(toStr(x)));
  const depthLimit = p.Depth === undefined ? Infinity : toNum(p.Depth); const recurse = p.Recurse || p.Depth !== undefined;
  const keep = (abs) => { const name = abs.slice(abs.lastIndexOf("/") + 1); const isDir = ctx.vfs.isDir(abs); if (!p.Force && !p.Hidden && name.startsWith(".")) return false; if (p.Hidden && !name.startsWith(".")) return false; if (p.File && isDir) return false; if (p.Directory && !isDir) return false; if (filter && !filter.test(name)) return false; if (include && !include.some((re) => re.test(name))) return false; if (exclude && exclude.some((re) => re.test(name))) return false; return true; };
  const walk = (dir, depth, base, pattern) => {
    const names = ctx.vfs.list(dir); const kids = names.map((n) => join(dir, n)); const dirs = kids.filter((k) => ctx.vfs.isDir(k)); const files = kids.filter((k) => !ctx.vfs.isDir(k));
    for (const k of [...dirs, ...files]) if (keep(k) && (!pattern || pattern.test(k.slice(k.lastIndexOf("/") + 1)))) out.push({ abs: k, base });
    if (recurse && depth < depthLimit) for (const d of dirs) if (p.Force || !d.slice(d.lastIndexOf("/") + 1).startsWith(".")) walk(d, depth + 1, base, pattern);
  };
  const targets = asList(p.Path ?? p.LiteralPath ?? input?.map(fileArgOf) ?? ".");
  for (const t of targets) {
    const path = toStr(t);
    if (/^env:\\?\/?$/i.test(path) || /^env:$/i.test(path)) { for (const { name, value } of [...ctx.interp.env.values()].sort((a, b) => a.name.localeCompare(b.name))) out.push({ obj: makeObj([["Name", name], ["Value", value]]) }); continue; }
    const s = norm(path); const last = s.split("/").pop();
    if (recurse && hasWild(last)) { const dir = s.slice(0, s.length - last.length) || "."; walk(ctx.vfs.abs(dir), 1, ctx.vfs.abs(dir), wildcard(last)); continue; }
    const found = resolveOrError(ctx, path);
    for (const abs of found) { if (ctx.vfs.isDir(abs) && !hasWild(last)) walk(abs, 1, abs, null); else if (keep(abs) || !hasWild(last)) out.push({ abs, base: abs.slice(0, abs.lastIndexOf("/")) || "/" }); }
  }
  return out.map((x) => (x.obj ? x.obj : p.Name ? x.abs.slice(x.base.length + 1) : fileInfo(ctx.vfs, x.abs)));
}, { aliases: { path: "Path", ad: "Directory", af: "File", ah: "Hidden", s: "Recurse" } });
def("New-Item", ["Path:0", "Name", "ItemType", "Value", "Force!"], (p, input, ctx) => asList(p.Path ?? ".").map((path) => {
  const abs = ctx.vfs.abs(p.Name ? `${norm(path)}/${toStr(p.Name)}` : norm(path)); const dir = /^directory$/i.test(toStr(p.ItemType ?? "File"));
  if (ctx.vfs.exists(abs) && !p.Force) { ctx.emitError(`An item with the specified name ${abs} already exists.`, "ResourceExists"); return null; }
  if (dir) ctx.vfs.mkdir(abs); else ctx.vfs.write(abs, p.Value === undefined ? "" : toStr(p.Value));
  return fileInfo(ctx.vfs, abs);
}).filter(Boolean), { aliases: { type: "ItemType" } });
def("Remove-Item", ["Path:0", "Recurse!", "Force!", "LiteralPath", "Include", "Exclude", "Filter"], (p, input, ctx) => { for (const path of asList(p.Path ?? p.LiteralPath ?? input?.map(fileArgOf))) { for (const abs of resolveOrError(ctx, fileArgOf(path))) { if (ctx.vfs.isDir(abs) && ctx.vfs.list(abs).length && !p.Recurse) { ctx.emitError(`The item at ${abs} has children and the Recurse parameter was not specified.`, "IOException"); continue; } if (p.WhatIf) { writeHost(ctx, `What if: Performing the operation "Remove File" on target "${abs}".\n`); continue; } ctx.vfs.remove(abs); } } return []; });
const copyTree = (vfs, from, to) => { if (vfs.isDir(from)) { vfs.mkdir(to); for (const n of vfs.list(from)) copyTree(vfs, join(from, n), join(to, n)); } else { const node = vfs.nodes.get(from); vfs.write(to, node.text, { mode: node.mode, owner: node.owner, group: node.group }); } };
const moveOrCopy = (move) => (p, input, ctx) => { const dest = ctx.vfs.abs(norm(p.Destination ?? ".")); for (const path of asList(p.Path ?? input?.map(fileArgOf))) for (const abs of resolveOrError(ctx, fileArgOf(path))) { const target = ctx.vfs.isDir(dest) ? join(dest, abs.slice(abs.lastIndexOf("/") + 1)) : dest; if (`${target}/`.startsWith(`${abs === "/" ? "" : abs}/`)) { ctx.emitError(target === abs ? `Cannot overwrite the item ${abs} with itself.` : `Cannot copy ${abs} into itself.`, "IOException"); continue; } copyTree(ctx.vfs, abs, target); if (move) ctx.vfs.remove(abs); } return []; };
def("Copy-Item", ["Path:0", "Destination:1", "Recurse!", "Force!", "PassThru!"], moveOrCopy(false));
def("Move-Item", ["Path:0", "Destination:1", "Force!", "PassThru!"], moveOrCopy(true));
def("Rename-Item", ["Path:0", "NewName:1", "Force!", "PassThru!"], (p, input, ctx) => { for (const abs of resolveOrError(ctx, p.Path)) { const target = join(abs.slice(0, abs.lastIndexOf("/")) || "/", toStr(p.NewName)); copyTree(ctx.vfs, abs, target); ctx.vfs.remove(abs); } return []; });
const pathInfo = (path) => { const o = makeObj([["Path", path]], "System.Management.Automation.PathInfo"); o.toStr = () => path; o.view = ["Path"]; return o; };
def("Get-Location", [], (p, input, ctx) => pathInfo(ctx.vfs.cwd));
def("Set-Location", ["Path:0", "LiteralPath"], (p, input, ctx) => { const abs = ctx.vfs.abs(norm(p.Path ?? p.LiteralPath ?? "~")); if (!ctx.vfs.isDir(abs)) { ctx.emitError(`Cannot find path '${abs}' because it does not exist.`, "ItemNotFoundException"); return []; } ctx.vfs.cwd = abs; return []; });
def("Push-Location", ["Path:0"], (p, input, ctx) => { (ctx.interp.dirStack ??= []).push(ctx.vfs.cwd); return CMDLETS["set-location"].fn(p, null, ctx); });
def("Pop-Location", [], (p, input, ctx) => { const d = ctx.interp.dirStack?.pop(); if (d) ctx.vfs.cwd = d; return []; });
def("Resolve-Path", ["Path:0", "Relative!", "LiteralPath"], (p, input, ctx) => asList(p.Path ?? p.LiteralPath ?? input).flatMap((path) => resolveOrError(ctx, toStr(path)).map((a) => (p.Relative ? `./${relPath(ctx.vfs, a)}` : pathInfo(a)))));
def("Join-Path", ["Path:0", "ChildPath:1", "AdditionalChildPath:2*", "Resolve!"], (p) => asList(p.Path).map((base) => [toStr(base), ...asList(p.ChildPath).map(toStr), ...asList(p.AdditionalChildPath).map(toStr)].reduce((a, b) => `${a.replace(/[\\/]+$/, "")}/${b.replace(/^[\\/]+/, "")}`)));
def("Split-Path", ["Path:0", "Leaf!", "Parent!", "Extension!", "LeafBase!", "Qualifier!", "NoQualifier!", "IsAbsolute!"], (p, input) => asList(p.Path ?? input).map((raw) => {
  const s = toStr(raw); const cut = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\")); const leaf = s.slice(cut + 1);
  if (p.Leaf) return leaf; if (p.Extension) return /\.[^.]*$/.exec(leaf)?.[0] ?? ""; if (p.LeafBase) return leaf.replace(/\.[^.]*$/, ""); if (p.Qualifier) return /^[A-Za-z]:/.exec(s)?.[0] ?? ""; if (p.NoQualifier) return s.replace(/^[A-Za-z]:/, ""); if (p.IsAbsolute) return /^([A-Za-z]:)?[\\/]/.test(s);
  return cut <= 0 ? (cut === 0 ? s[0] : "") : s.slice(0, cut);
}));
def("Get-FileHash", ["Path:0", "Algorithm", "LiteralPath", "InputStream"], (p, input, ctx) => {
  const algo = toStr(p.Algorithm ?? "SHA256").toUpperCase(); const key = algo.toLowerCase();
  if (!HASHES[key] || key === "sha384") throw new PSError(`Cannot validate argument on parameter 'Algorithm'. The argument "${toStr(p.Algorithm)}" does not belong to the set "SHA1,SHA256,SHA384,SHA512,MD5" specified by the ValidateSet attribute.`, "ParameterBindingValidationException");
  return asList(p.Path ?? p.LiteralPath ?? input?.map(fileArgOf)).flatMap((path) => resolveOrError(ctx, fileArgOf(path)).filter((a) => ctx.vfs.isFile(a)).map((a) => { const o = makeObj([["Algorithm", algo], ["Hash", toHex(HASHES[key].fn(utf8(ctx.vfs.read(a)))).toUpperCase()], ["Path", a]], "Microsoft.Powershell.Utility.FileHash"); return o; }));
});
def("Get-Acl", ["Path:0"], (p, input, ctx) => asList(p.Path ?? input?.map(fileArgOf)).flatMap((path) => resolveOrError(ctx, fileArgOf(path)).map((a) => {
  const node = ctx.vfs.nodes.get(a); const m = node.mode ?? 0o644; const rule = (who, bits) => makeObj([["IdentityReference", who], ["FileSystemRights", bits & 2 ? (bits & 1 ? "FullControl" : "Modify") : bits & 4 ? "ReadAndExecute" : "None"], ["AccessControlType", "Allow"], ["IsInherited", false]]);
  const access = [rule(node.owner, (m >> 6) & 7), rule(node.group, (m >> 3) & 7), rule("Everyone", m & 7)].filter((r) => getProp(r, "FileSystemRights") !== "None");
  const o = makeObj([["Path", a], ["Owner", node.owner], ["Group", node.group], ["Access", access], ["AccessToString", access.map((r) => `${getProp(r, "IdentityReference")} Allow  ${getProp(r, "FileSystemRights")}`).join("\n")]], "System.Security.AccessControl.FileSecurity"); o.view = ["Path", "Owner", "Access"]; return o;
})));

/* ---------- the object pipeline ---------- */
const WHERE_OPS = ["EQ", "NE", "GT", "GE", "LT", "LE", "Like", "NotLike", "Match", "NotMatch", "Contains", "NotContains", "In", "NotIn", "Is", "IsNot", "CEQ", "CNE", "CGT", "CLT", "CLike", "CMatch", "CNotMatch", "CContains", "CIn"];
def("Where-Object", ["FilterScript:0", "Property", "Value:1", "InputObject", "Not!", ...WHERE_OPS.map((n) => ({ name: n, switch: true }))], (p, input, ctx) => {
  const list = items(p, input);
  const script = p.FilterScript instanceof ScriptBlock ? p.FilterScript : null; const prop = script ? null : toStr(p.Property ?? p.FilterScript);
  const op = WHERE_OPS.find((n) => p[n] !== undefined);
  return list.filter((item) => {
    if (script) return truthy(collapse(runSb(ctx, script, item)));
    const v = getMember(item, prop); if (!op) return p.Not ? !truthy(v) : truthy(v);
    const cs = /^C[A-Z]/.test(op); const name = (cs ? op.slice(1) : op).toLowerCase(); const want = p[op] === true ? p.Value : p[op];
    return truthy(ctx.interp.binop(name === "eq" ? "eq" : name, v, want, cs, ctx.scope));
  });
});
def("ForEach-Object", ["Process:0*", "Begin", "End", "MemberName", "ArgumentList", "InputObject", "RemainingScripts", "Parallel", "ThrottleLimit"], (p, input, ctx) => {
  const list = items(p, input); const out = [];
  let blocks = asList(p.Process).filter((b) => b !== null); if (!blocks.length && !p.MemberName && !p.Parallel && !p.Begin && !p.End) return []; let begin = p.Begin; let end = p.End;
  if (blocks.length >= 2 && blocks.every((b) => b instanceof ScriptBlock) && !begin) { begin = blocks[0]; if (blocks.length >= 3) { end = blocks.at(-1); blocks = blocks.slice(1, -1); } else blocks = blocks.slice(1); }
  if (p.Parallel) blocks = [p.Parallel];
  if (begin) out.push(...runSb(ctx, begin, null));
  const member = p.MemberName ?? (blocks.length && !(blocks[0] instanceof ScriptBlock) ? toStr(blocks[0]) : null);
  const args = asList(p.ArgumentList ?? (member && !p.MemberName ? blocks.slice(1) : []));
  for (const item of list) {
    ctx.interp.budget.tick();
    if (member) { const v = args.length ? null : getMember(item, member); if (v !== null && v !== undefined) out.push(...asList(v)); else { try { out.push(...asList(callMethod(item, member, args, ctx.interp))); } catch (e) { if (!(e instanceof PSError)) throw e; } } continue; }
    for (const b of blocks) out.push(...runSb(ctx, b, item));
  }
  if (end) out.push(...runSb(ctx, end, null));
  return out.filter((x) => x !== undefined);
});
def("Select-Object", ["Property:0", "ExpandProperty", "First", "Last", "Skip", "SkipLast", "Unique!", "Index", "ExcludeProperty", "InputObject", "Wait!"], (p, input, ctx) => {
  let list = items(p, input);
  if (p.Index !== undefined) { const idx = asList(p.Index).map((x) => toNum(x)); list = list.filter((_, i) => idx.includes(i)); }
  if (p.Skip !== undefined) list = list.slice(toNum(p.Skip)); if (p.SkipLast !== undefined) list = list.slice(0, Math.max(0, list.length - toNum(p.SkipLast)));
  if (p.First !== undefined) list = list.slice(0, toNum(p.First)); if (p.Last !== undefined) list = toNum(p.Last) === 0 ? [] : list.slice(-toNum(p.Last));
  let out = list;
  if (p.Property !== undefined) {
    const specs = asList(p.Property);
    out = list.map((item) => {
      const o = new PSObj("Selected.System.Management.Automation.PSCustomObject");
      for (const s of specs) {
        if (s instanceof PSHash) { setProp(o, calcName(s), propValue(ctx, item, s)); continue; }
        if (s instanceof ScriptBlock) { setProp(o, s.text, propValue(ctx, item, s)); continue; }
        const name = toStr(s);
        if (hasWild(name)) { for (const n of propNames(item)) if (wildcard(name).test(n) && !(p.ExcludeProperty && asList(p.ExcludeProperty).some((x) => wildcard(toStr(x)).test(n)))) setProp(o, n, getMember(item, n)); continue; }
        const real = item instanceof PSObj ? item.props.get(name.toLowerCase())?.name ?? name : name;
        setProp(o, real, item instanceof PSHash ? hashGet(item, name) ?? null : getMember(item, name));
      }
      if (p.ExpandProperty !== undefined) { const v = getMember(item, toStr(p.ExpandProperty)); return asList(v).map((x) => { if (x instanceof PSObj) { const copy = makeObj([...x.props.values()].map((q) => [q.name, q.value]), x.type); for (const q of o.props.values()) setProp(copy, q.name, q.value); return copy; } return x; }); }
      return o;
    }).flat();
  } else if (p.ExpandProperty !== undefined) {
    out = list.flatMap((item) => { const name = toStr(p.ExpandProperty); const v = getMember(item, name); if (v === null && !(item instanceof PSObj && item.props.has(name.toLowerCase())) && !(item instanceof PSHash && item.m.has(keyOf(name)))) { ctx.emitError(`Property "${name}" cannot be found.`, "IllegalArgument"); return []; } return asList(enumerable(v)); });
  } else if (p.ExcludeProperty !== undefined) out = list.map((item) => { const o = new PSObj(); for (const n of propNames(item)) if (!asList(p.ExcludeProperty).some((x) => wildcard(toStr(x)).test(n))) setProp(o, n, getMember(item, n)); return o; });
  if (p.Unique) { const seen = new Set(); out = out.filter((x) => { const k = x instanceof PSObj ? [...x.props.values()].map((q) => cellText(q.value)).join("\u0000") : `${typeof x}:${toStr(x)}`; if (seen.has(k)) return false; seen.add(k); return true; }); }
  return out;
}, { aliases: { first: "First" } });
const sortKeys = (ctx, specs) => (specs.length ? specs : [null]).map((s) => {
  if (s === null) return { get: (x) => x, desc: null };
  if (s instanceof PSHash) { const e = hashGet(s, "Expression") ?? hashGet(s, "e"); const d = hashGet(s, "Descending"); const a = hashGet(s, "Ascending"); return { get: (x) => propValue(ctx, x, e), desc: d === undefined ? (a === undefined ? null : !truthy(a)) : truthy(d) }; }
  return { get: (x) => propValue(ctx, x, s), desc: null };
});
const compareValues = (a, b, cs) => {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : -1; if (b === null || b === undefined) return 1;
  if (cs && typeof a === "string" && typeof b === "string") { const c = a.localeCompare(b, "en", { sensitivity: "case", caseFirst: "lower" }); return c; }
  if (typeof a === "number" && typeof b === "string") return order(a, b); if (typeof a === "string" && typeof b === "number") { const n = Number(a); return Number.isNaN(n) ? order(a, b) : n - b; }
  if (a instanceof PSChar || b instanceof PSChar) return sortCompare(toStr(a), toStr(b));
  const c = sortCompare(a, b); if (c || typeof a !== "string" || typeof b !== "string") return c;
  return a < b ? -1 : a > b ? 1 : 0; // case-only ties: upper case first, as PowerShell's sort leaves them
};
def("Sort-Object", ["Property:0", "Descending!", "Unique!", "CaseSensitive!", "Top", "Bottom", "InputObject", "Stable!"], (p, input, ctx) => {
  const list = items(p, input); const keys = sortKeys(ctx, asList(p.Property));
  const rows = list.map((item, i) => ({ item, i, k: keys.map((k) => k.get(item)) }));
  rows.sort((x, y) => { for (let j = 0; j < keys.length; j += 1) { const desc = keys[j].desc ?? Boolean(p.Descending); const c = compareValues(x.k[j], y.k[j], p.CaseSensitive); if (c) return desc ? -c : c; } return x.i - y.i; });
  let out = rows;
  const same = (x, y) => (typeof x === "string" && typeof y === "string" ? (p.CaseSensitive ? x === y : x.toLowerCase() === y.toLowerCase()) : compareValues(x, y) === 0);
  if (p.Unique) out = out.filter((r, i) => i === 0 || r.k.some((v, j) => !same(v, out[i - 1].k[j])));
  out = out.map((r) => r.item);
  if (p.Top !== undefined) out = out.slice(0, toNum(p.Top)); if (p.Bottom !== undefined) out = out.slice(-toNum(p.Bottom));
  return out;
});
def("Group-Object", ["Property:0", "NoElement!", "AsHashTable!", "AsString!", "CaseSensitive!", "InputObject"], (p, input, ctx) => {
  const list = items(p, input); const specs = asList(p.Property); const groups = new Map();
  for (const item of list) {
    const values = specs.length ? specs.map((s) => propValue(ctx, item, s)) : [item];
    const name = values.map((v) => (Array.isArray(v) ? v.map(toStr).join(" ") : toStr(v))).join(", "); const key = p.CaseSensitive ? name : name.toLowerCase();
    if (!groups.has(key)) groups.set(key, { name, values, group: [] }); groups.get(key).group.push(item);
  }
  const all = [...groups.values()];
  if (p.AsHashTable) { const h = new PSHash(); for (const g of all) hashSet(h, p.AsString || specs.length !== 1 ? g.name : g.values[0], g.group.length === 1 ? g.group[0] : g.group); return [h]; }
  return all.map((g) => { const o = makeObj([["Count", g.group.length], ["Name", g.name], ...(p.NoElement ? [] : [["Group", g.group]]), ["Values", g.values]], "Microsoft.PowerShell.Commands.GroupInfo"); o.view = p.NoElement ? ["Count", "Name"] : ["Count", "Name", "Group"]; return o; });
});
def("Measure-Object", ["Property:0", "Sum!", "Average!", "Maximum!", "Minimum!", "StandardDeviation!", "AllStats!", "Line!", "Word!", "Character!", "IgnoreWhiteSpace!", "InputObject"], (p, input, ctx) => {
  const list = items(p, input);
  if (p.Line || p.Word || p.Character) { const text = list.map(toStr); const o = makeObj([...(p.Line ? [["Lines", text.length]] : []), ...(p.Word ? [["Words", text.reduce((n, t) => n + (t.trim() ? t.trim().split(/\s+/).length : 0), 0)]] : []), ...(p.Character ? [["Characters", text.reduce((n, t) => n + (p.IgnoreWhiteSpace ? t.replace(/\s/g, "").length : t.length), 0)]] : []), ["Property", null]], "Microsoft.PowerShell.Commands.TextMeasureInfo"); o.view = [...(p.Line ? ["Lines"] : []), ...(p.Word ? ["Words"] : []), ...(p.Character ? ["Characters"] : []), "Property"]; return o; }
  const props = p.Property === undefined ? [null] : asList(p.Property);
  return props.map((prop) => {
    const vals = list.map((x) => (prop === null ? x : propValue(ctx, x, prop))).filter((v) => v !== null && v !== undefined);
    const all = p.AllStats; const nums = () => vals.map((v) => { const n = v instanceof PSChar ? NaN : toNum(v, false); if (Number.isNaN(n)) throw new PSError(`Input object "${toStr(v)}" is not numeric.`, "NonNumericInputObject", { command: "Measure-Object" }); return n; });
    const sum = p.Sum || p.Average || p.StandardDeviation || all ? nums().reduce((a, b) => a + b, 0) : null;
    const pick = (dir) => { if (!vals.length) return null; if (vals.every((v) => typeof v === "number" || !Number.isNaN(toNum(v, false)))) { const n = nums(); return dir > 0 ? Math.max(...n) : Math.min(...n); } return vals.reduce((a, b) => (compareValues(b, a) * dir > 0 ? b : a)); };
    const avg = p.Average || all ? (vals.length ? sum / vals.length : null) : null;
    const sd = p.StandardDeviation || all ? (vals.length > 1 ? Math.sqrt(nums().reduce((a, b) => a + (b - sum / vals.length) ** 2, 0) / (vals.length - 1)) : vals.length ? 0 : null) : null;
    const o = makeObj([["Count", vals.length], ["Average", avg], ["Sum", sum], ["Maximum", p.Maximum || all ? pick(1) : null], ["Minimum", p.Minimum || all ? pick(-1) : null], ["StandardDeviation", sd], ["Property", prop === null ? null : toStr(prop instanceof PSHash ? calcName(prop) : prop)]], "Microsoft.PowerShell.Commands.GenericMeasureInfo");
    o.view = "list"; return o;
  });
});
def("Select-String", ["Pattern:0", "Path:1", "InputObject", "SimpleMatch!", "CaseSensitive!", "NotMatch!", "AllMatches!", "Quiet!", "List!", "Context", "Raw!", "NoEmphasis!", "Include", "Exclude", "Encoding", "LiteralPath"], (p, input, ctx) => {
  const patterns = asList(p.Pattern).map(toStr); const flags = p.CaseSensitive ? "" : "i";
  const res = patterns.map((pat) => (p.SimpleMatch ? new RegExp(pat.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"), flags) : netRegex(pat, flags)));
  const out = []; let any = false;
  const scan = (text, lineNo, file) => {
    const hits = []; for (const re of res) { if (p.AllMatches) { const g = new RegExp(re.source, `${re.flags}g`); hits.push(...[...text.matchAll(g)]); } else { const m = re.exec(text); if (m) hits.push(m); } if (hits.length && !p.AllMatches) break; }
    if (Boolean(hits.length) === Boolean(p.NotMatch)) return false;
    any = true; if (p.Quiet) return true;
    if (p.Raw) { out.push(text); return true; }
    const o = makeObj([["IgnoreCase", !p.CaseSensitive], ["LineNumber", lineNo], ["Line", text], ["Filename", file ? file.slice(file.lastIndexOf("/") + 1) : "InputStream"], ["Path", file ?? "InputStream"], ["Pattern", hits.length ? patterns[res.findIndex((re) => re.test(text))] ?? patterns[0] : patterns[0]], ["Matches", hits.map((m) => new RegexMatch(m, m.groups))]], "Microsoft.PowerShell.Commands.MatchInfo");
    o.toStr = () => (file ? `${relPath(ctx.vfs, file)}:${lineNo}:${text}` : text); out.push(o); return true;
  };
  const files = p.Path ?? p.LiteralPath;
  if (files !== undefined || (input && input.every((x) => x instanceof PSObj && getProp(x, "FullName") !== undefined))) {
    for (const path of asList(files ?? input.map(fileArgOf))) for (const abs of resolveOrError(ctx, fileArgOf(path))) { if (ctx.vfs.isDir(abs)) continue; let n = 0; for (const line of lines(ctx.vfs.read(abs))) { n += 1; if (scan(line, n, abs) && p.List) break; } }
  } else { let n = 0; for (const item of items(p, input)) { n += 1; const text = item instanceof PSObj && item.type.endsWith("MatchInfo") ? toStr(getProp(item, "Line")) : toStr(item); scan(text, n, null); } }
  if (p.Quiet) return [any];
  return out;
});
def("Get-Unique", ["InputObject", "AsString!", "OnType!", "CaseInsensitive!"], (p, input) => items(p, input).filter((x, i, a) => i === 0 || (p.CaseInsensitive ? toStr(x).toLowerCase() !== toStr(a[i - 1]).toLowerCase() : toStr(x) !== toStr(a[i - 1]))));
def("Tee-Object", ["FilePath:0", "Variable", "Append!", "InputObject"], (p, input, ctx) => { const list = items(p, input); if (p.Variable !== undefined) ctx.interp.setVar(toStr(p.Variable), collapse(list), ctx.scope); if (p.FilePath !== undefined) { const path = norm(p.FilePath); ctx.vfs.write(path, (p.Append ? ctx.vfs.read(path) ?? "" : "") + `${formatDefault(list).join("\n")}\n`); } return list; }, { aliases: { path: "FilePath" } });
def("Compare-Object", ["ReferenceObject:0", "DifferenceObject:1", "Property", "IncludeEqual!", "ExcludeDifferent!", "PassThru!", "CaseSensitive!", "SyncWindow"], (p, input, ctx) => {
  const ref = asList(enumerable(p.ReferenceObject)); const diff = asList(enumerable(p.DifferenceObject ?? input)); const props = p.Property === undefined ? null : asList(p.Property);
  const keyOfItem = (x) => (props ? props.map((q) => toStr(propValue(ctx, x, q))).join("\u0000") : toStr(x)); const k = (x) => (p.CaseSensitive ? keyOfItem(x) : keyOfItem(x).toLowerCase());
  const pool = ref.map((x) => ({ x, used: false })); const out = [];
  const make = (x, side) => { if (p.PassThru) return x; const o = props ? makeObj([...props.map((q) => [toStr(q instanceof PSHash ? calcName(q) : q), propValue(ctx, x, q)]), ["SideIndicator", side]]) : makeObj([["InputObject", x], ["SideIndicator", side]]); return o; };
  const equalOut = []; const diffOnly = [];
  for (const d of diff) { const hit = pool.find((r) => !r.used && k(r.x) === k(d)); if (hit) { hit.used = true; if (p.IncludeEqual) equalOut.push(make(d, "==")); } else diffOnly.push(make(d, "=>")); }
  const refOnly = pool.filter((r) => !r.used).map((r) => make(r.x, "<="));
  if (p.IncludeEqual) out.push(...equalOut);
  if (!p.ExcludeDifferent) out.push(...diffOnly, ...refOnly);
  return out;
}, { aliases: { ref: "ReferenceObject", diff: "DifferenceObject" } });
def("Get-Member", ["Name:0", "InputObject", "MemberType", "Force!", "Static!"], (p, input) => {
  const list = items(p, input); const seen = new Set(); const out = ["", ""];
  for (const item of list) {
    const type = item instanceof PSObj ? item.type : item === null ? "null" : ({ string: "System.String", number: Number.isInteger(item) ? "System.Int32" : "System.Double", boolean: "System.Boolean" })[typeof item] ?? (item instanceof PSHash ? "System.Collections.Hashtable" : "System.Object");
    if (seen.has(type)) continue; seen.add(type);
    const rows = item instanceof PSObj ? [...item.props.values()].map((q) => makeObj([["Name", q.name], ["MemberType", "NoteProperty"], ["Definition", `${q.value === null ? "object" : typeof q.value === "string" ? "string" : typeof q.value === "number" ? "int" : "Object"} ${q.name}=${cellText(q.value)}`]])) : typeof item === "string" ? ["Contains", "EndsWith", "IndexOf", "Replace", "Split", "StartsWith", "Substring", "ToLower", "ToUpper", "Trim"].map((n) => makeObj([["Name", n], ["MemberType", "Method"], ["Definition", `${n}(...)`]])).concat([makeObj([["Name", "Length"], ["MemberType", "Property"], ["Definition", "int Length {get;}"]])]) : [];
    out.push(`   TypeName: ${type}`); out.push(...table(rows, ["Name", "MemberType", "Definition"]));
  }
  return new FormatLines(out);
});
def("Add-Member", ["MemberType:0", "Name:1", "Value:2", "InputObject", "NotePropertyName", "NotePropertyValue", "NotePropertyMembers", "PassThru!", "Force!", "SecondValue", "TypeName"], (p, input) => {
  const list = items(p, input);
  for (const o of list) {
    if (!(o instanceof PSObj)) continue;
    if (p.NotePropertyMembers instanceof PSHash) { for (const { key, value } of p.NotePropertyMembers.m.values()) setProp(o, toStr(key), value); continue; }
    const name = toStr(p.NotePropertyName ?? p.Name); const value = p.NotePropertyName !== undefined ? p.NotePropertyValue : p.Value;
    if (o.props.has(name.toLowerCase()) && !p.Force) throw new PSError(`Cannot add a member with the name "${name}" because a member with that name already exists. To overwrite the member anyway, add the Force parameter to your command.`, "MemberAlreadyExists");
    setProp(o, name, value ?? null);
  }
  return p.PassThru ? list : [];
});

/* ---------- JSON and CSV ---------- */
export function jsonToPs(v, asHash = false) {
  if (Array.isArray(v)) return v.map((x) => jsonToPs(x, asHash));
  if (v && typeof v === "object") { if (asHash) { const h = new PSHash(true); for (const [k, x] of Object.entries(v)) hashSet(h, k, jsonToPs(x, true)); return h; } const o = new PSObj(); for (const [k, x] of Object.entries(v)) setProp(o, k, jsonToPs(x)); return o; }
  if (typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)?$/.test(v)) return parseDate(v);
  return v;
}
def("ConvertFrom-Json", ["InputObject:0", "AsHashtable!", "Depth", "NoEnumerate!"], (p, input) => {
  const text = (input ?? asList(p.InputObject)).map(toStr).join("\n");
  let data; try { data = JSON.parse(text); } catch (e) { throw new PSError(`Conversion from JSON failed with error: ${e.message.replace(/^JSON\.parse: /, "")}`, "ArgumentException", { command: "ConvertFrom-Json" }); }
  const v = jsonToPs(data, p.AsHashtable); return p.NoEnumerate || !Array.isArray(v) ? [v] : v;
});
export function toJson(v, depth = 2, compress = false, level = 0) {
  const ind = (n) => (compress ? "" : "  ".repeat(n)); const nl = compress ? "" : "\n"; const sep = compress ? ":" : ": ";
  if (v === null || v === undefined) return "null"; if (typeof v === "boolean") return v ? "true" : "false"; if (typeof v === "number") return Number.isFinite(v) ? fmtNum(v).replace("E+", "E+") : "null";
  if (typeof v === "string") return JSON.stringify(v); if (v instanceof PSChar) return JSON.stringify(v.c);
  if (v instanceof PSDate) return JSON.stringify(v.format(v.kind === "Utc" ? "yyyy-MM-ddTHH:mm:ss.fffffffK" : "yyyy-MM-ddTHH:mm:ss"));
  const entries = v instanceof PSHash ? [...v.m.values()].map((e) => [toStr(e.key), e.value]) : v instanceof PSObj && !v.toStr ? [...v.props.values()].map((q) => [q.name, q.value]) : null;
  if (Array.isArray(v)) { if (!v.length) return "[]"; if (level > depth) return JSON.stringify(v.map(toStr).join(" ")); return `[${nl}${v.map((x) => ind(level + 1) + toJson(x, depth, compress, level + 1)).join(`,${nl}`)}${nl}${ind(level)}]`; }
  if (entries) { if (level >= depth + 1) return JSON.stringify(toStr(v)); if (!entries.length) return "{}"; return `{${nl}${entries.map(([k, x]) => `${ind(level + 1)}${JSON.stringify(k)}${sep}${level >= depth && (x instanceof PSObj || x instanceof PSHash) ? JSON.stringify(toStr(x)) : toJson(x, depth, compress, level + 1)}`).join(`,${nl}`)}${nl}${ind(level)}}`; }
  if (v instanceof PSSpan) return toJson(makeObj([["Ticks", v.ms * 10000], ["Days", v.getMember("days")], ["Hours", v.getMember("hours")], ["Minutes", v.getMember("minutes")], ["Seconds", v.getMember("seconds")], ["TotalSeconds", v.ms / 1000]]), depth, compress, level);
  return JSON.stringify(toStr(v));
}
def("ConvertTo-Json", ["InputObject:0", "Depth", "Compress!", "AsArray!", "EnumsAsStrings!", "EscapeHandling"], (p, input) => {
  const list = input ?? [p.InputObject]; const v = list.length === 1 && !p.AsArray ? list[0] : p.AsArray && list.length === 1 && Array.isArray(list[0]) ? list[0] : list;
  return [toJson(v, p.Depth === undefined ? 2 : toNum(p.Depth), Boolean(p.Compress))];
});
export function parseCsv(text, delim = ",") {
  const rows = []; let row = []; let cell = ""; let q = false; let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i += 1; continue; } cell += c; i += 1; continue; }
    if (c === '"' && cell === "") { q = true; i += 1; continue; }
    if (c === delim) { row.push(cell); cell = ""; i += 1; continue; }
    if (c === "\n" || c === "\r") { row.push(cell); rows.push(row); row = []; cell = ""; i += c === "\r" && text[i + 1] === "\n" ? 2 : 1; continue; }
    cell += c; i += 1;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}
const csvObjects = (text, delim, header) => {
  let rows = parseCsv(text, delim); if (rows[0]?.[0]?.startsWith("#TYPE")) rows = rows.slice(1);
  const names = header ? asList(header).map(toStr) : rows.shift() || [];
  return rows.map((r) => { const o = new PSObj(); names.forEach((n, i) => setProp(o, n || `H${i + 1}`, r[i] ?? null)); return o; });
};
def("Import-Csv", ["Path:0", "Delimiter:1", "Header", "LiteralPath", "Encoding", "UseCulture!"], (p, input, ctx) => asList(p.Path ?? p.LiteralPath).flatMap((path) => resolveOrError(ctx, toStr(path)).flatMap((a) => csvObjects(ctx.vfs.read(a), toStr(p.Delimiter ?? ","), p.Header))));
def("ConvertFrom-Csv", ["InputObject:0", "Delimiter:1", "Header", "UseCulture!"], (p, input) => csvObjects((input ?? asList(p.InputObject)).map(toStr).join("\n"), toStr(p.Delimiter ?? ","), p.Header));
const csvCell = (v, d) => `"${cellText(v).replace(/"/g, '""')}"`.replace(/^"(.*)"$/s, (m) => m) + (d ? "" : "");
const toCsvLines = (list, delim, noHeader) => { if (!list.length) return []; const names = list[0] instanceof PSHash ? [...list[0].m.values()].map((e) => toStr(e.key)) : propNames(list[0]); const out = noHeader ? [] : [names.map((n) => `"${n}"`).join(delim)]; for (const o of list) out.push(names.map((n) => csvCell(o instanceof PSHash ? hashGet(o, n) : getMember(o, n))).join(delim)); return out; };
def("ConvertTo-Csv", ["InputObject:0", "Delimiter:1", "NoTypeInformation!", "NoHeader!", "UseQuotes", "IncludeTypeInformation!"], (p, input) => toCsvLines(items(p, input), toStr(p.Delimiter ?? ","), p.NoHeader));
def("Export-Csv", ["Path:0", "Delimiter:1", "InputObject", "NoTypeInformation!", "Append!", "Force!", "Encoding", "NoClobber!", "UseQuotes", "NoHeader!"], (p, input, ctx) => { const path = norm(p.Path); const existing = p.Append ? ctx.vfs.read(path) : null; const out = toCsvLines(items(p, input), toStr(p.Delimiter ?? ","), p.NoHeader || Boolean(existing)); ctx.vfs.write(path, (existing ?? "") + out.map((l) => `${l}\n`).join("")); return []; }, { aliases: { literalpath: "Path" } });

/* ---------- dates, numbers, variables, misc ---------- */
const UFORMAT = { Y: "yyyy", y: "yy", m: "MM", d: "dd", e: "d", H: "HH", I: "hh", M: "mm", S: "ss", p: "tt", A: "dddd", a: "ddd", B: "MMMM", b: "MMM", h: "MMM", D: "MM/dd/yy", T: "HH:mm:ss", R: "HH:mm", F: "yyyy-MM-dd", Z: "zz", z: "zzz" };
def("Get-Date", ["Date:0", "Format", "UFormat", "Year", "Month", "Day", "Hour", "Minute", "Second", "Millisecond", "AsUTC!", "UnixTimeSeconds", "DisplayHint"], (p, input) => {
  let d = p.UnixTimeSeconds !== undefined ? new PSDate(toNum(p.UnixTimeSeconds) * 1000, "Utc") : p.Date !== undefined || input ? castTo(p.Date ?? input[0], "datetime") : new PSDate(NOW, "Local");
  const parts = d.parts(); const set = { Year: "y", Month: "M", Day: "day", Hour: "h", Minute: "m", Second: "s", Millisecond: "f" }; let changed = false;
  for (const [k, f] of Object.entries(set)) if (p[k] !== undefined) { parts[f] = toNum(p[k]); changed = true; }
  if (changed) d = new PSDate(Date.UTC(parts.y, parts.M - 1, parts.day, parts.h, parts.m, parts.s, parts.f), d.kind);
  if (p.AsUTC) d = new PSDate(d.ms, "Utc");
  if (p.Format !== undefined) return d.format(toStr(p.Format));
  if (p.UFormat !== undefined) return toStr(p.UFormat).replace(/%([a-zA-Z%])/g, (all, c) => (c === "%" ? "%" : c === "s" ? String(Math.floor(d.ms / 1000)) : c === "j" ? String(d.getMember("dayofyear")).padStart(3, "0") : c === "u" ? String(d.parts().w || 7) : UFORMAT[c] ? d.format(UFORMAT[c]) : all));
  return d;
});
def("New-TimeSpan", ["Start:0", "End:1", "Days", "Hours", "Minutes", "Seconds", "Milliseconds"], (p) => {
  if (p.Start !== undefined || p.End !== undefined) { const s = p.Start === undefined ? new PSDate(NOW) : castTo(p.Start, "datetime"); const e = p.End === undefined ? new PSDate(NOW) : castTo(p.End, "datetime"); return new PSSpan(e.ms - s.ms); }
  return new PSSpan((((toNum(p.Days ?? 0) * 24 + toNum(p.Hours ?? 0)) * 60 + toNum(p.Minutes ?? 0)) * 60 + toNum(p.Seconds ?? 0)) * 1000 + toNum(p.Milliseconds ?? 0));
});
def("Start-Sleep", ["Seconds:0", "Milliseconds", "Duration"], () => []);
const rng = (ctx) => { const I = ctx.interp; I.seed = ((I.seed ?? 20250314) * 1103515245 + 12345) % 2147483648; return I.seed / 2147483648; };
def("Get-Random", ["Maximum:0", "Minimum", "InputObject", "Count", "SetSeed", "Shuffle!"], (p, input, ctx) => {
  if (p.SetSeed !== undefined) ctx.interp.seed = toNum(p.SetSeed);
  const pool = input ?? (p.InputObject !== undefined ? asList(p.InputObject) : null);
  if (pool) { const copy = [...pool]; const n = p.Shuffle ? copy.length : toNum(p.Count ?? 1); const out = []; while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rng(ctx) * copy.length), 1)[0]); return out; }
  const min = toNum(p.Minimum ?? 0); const max = p.Maximum === undefined ? 2147483647 : toNum(p.Maximum);
  if (max <= min) throw new PSError(`The Minimum value (${min}) cannot be greater than or equal to the Maximum value (${max}).`, "MinGreaterThanOrEqualMax", { command: "Get-Random" });
  return Array.from({ length: toNum(p.Count ?? 1) }, () => (Number.isInteger(min) && Number.isInteger(max) ? min + Math.floor(rng(ctx) * (max - min)) : min + rng(ctx) * (max - min)));
});
def("Get-Variable", ["Name:0", "ValueOnly!", "Scope"], (p, input, ctx) => asList(p.Name).map((n) => { const v = ctx.interp.getVar(toStr(n), ctx.scope); if (p.ValueOnly) return v; const o = makeObj([["Name", toStr(n)], ["Value", v]], "System.Management.Automation.PSVariable"); return o; }));
def("Set-Variable", ["Name:0", "Value:1", "Scope", "Option", "PassThru!", "Force!"], (p, input, ctx) => { ctx.interp.setVar(toStr(p.Name), input ? collapse(input) : p.Value ?? null, ctx.scope, p.Scope ? toStr(p.Scope).toLowerCase() : undefined); if (/constant|readonly/i.test(toStr(p.Option ?? ""))) { const s = p.Scope && /global/i.test(toStr(p.Scope)) ? ctx.interp.global : ctx.scope; s.vars.get(toStr(p.Name).toLowerCase()).constant = true; } return []; });
def("New-Variable", ["Name:0", "Value:1", "Scope", "Option", "Force!"], (p, input, ctx) => CMDLETS["set-variable"].fn(p, input, ctx));
def("Remove-Variable", ["Name:0", "Scope", "Force!"], (p, input, ctx) => { for (const n of asList(p.Name)) for (let s = ctx.scope; s; s = s.parent) if (s.vars.delete(toStr(n).toLowerCase())) break; return []; });
def("Clear-Variable", ["Name:0", "Scope"], (p, input, ctx) => { for (const n of asList(p.Name)) ctx.interp.setVar(toStr(n), null, ctx.scope); return []; });
def("Invoke-Expression", ["Command:0"], (p, input, ctx) => { const code = toStr(p.Command ?? input?.[0]); const body = new PsParser(code).parse(); const out = []; ctx.interp.run(body, ctx.scope, (v) => out.push(v)); return out; });
def("Invoke-Command", ["ScriptBlock:0", "ArgumentList", "ComputerName", "InputObject", "NoNewScope!", "Credential", "Session"], (p, input, ctx) => { if (p.ComputerName !== undefined) throw new PSError(`Connecting to remote server ${toStr(p.ComputerName)} failed: remoting is not available in this sandbox.`, "PSRemotingTransportException"); return ctx.interp.invoke(p.ScriptBlock, asList(p.ArgumentList), { input, dot: Boolean(p.NoNewScope) }); });
def("Get-Command", ["Name:0", "CommandType", "Module"], (p, input, ctx) => asList(p.Name).flatMap((n) => { const name = toStr(n); const lower = name.toLowerCase(); const fn = ctx.interp.findFunction(lower, ctx.scope); const c = resolveCmdlet(lower); if (!fn && !c) { ctx.emitError(`The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.`, "CommandNotFoundException"); return []; } const o = makeObj([["CommandType", fn ? "Function" : ALIASES[lower] ? "Alias" : "Cmdlet"], ["Name", fn ? fn.name : c.name], ["Version", ""], ["Source", fn ? "" : "Microsoft.PowerShell.Core"]], "System.Management.Automation.CmdletInfo"); return [o]; }));
def("New-Object", ["TypeName:0", "ArgumentList:1", "Property", "ComObject"], (p) => {
  if (p.ComObject !== undefined) throw new PSError("COM objects are not available in this sandbox.", "NotSupported");
  const o = newObject(toStr(p.TypeName), asList(p.ArgumentList));
  if (p.Property instanceof PSHash) for (const { key, value } of p.Property.m.values()) { if (o instanceof PSObj) setProp(o, toStr(key), value); }
  return [o];
});
def("Set-StrictMode", ["Version", "Off!"], (p, input, ctx) => { ctx.interp.strict = !p.Off; return []; });
def("Read-Host", ["Prompt:0", "AsSecureString!", "MaskInput!"], (p, input, ctx) => { if (p.Prompt !== undefined) writeHost(ctx, `${toStr(p.Prompt)}: `); const line = ctx.interp.stdin?.shift(); if (line === undefined) throw new PSError("Read-Host: no more input is available.", "PSInvalidOperation"); return [line]; });
def("Get-Help", ["Name:0"], (p) => [`Get-Help is not available here: the README tab has notes on ${toStr(p.Name ?? "each cmdlet")}.`]);
def("Get-PSDrive", ["Name:0"], () => ["C", "Env", "HKLM", "HKCU", "Variable"].map((n) => makeObj([["Name", n], ["Provider", n === "C" ? "FileSystem" : n === "Env" ? "Environment" : n.startsWith("HK") ? "Registry" : "Variable"]])));
def("Invoke-WebRequest", ["Uri:0", "Method", "Body", "Headers", "OutFile", "UseBasicParsing!", "UserAgent"], (p) => { throw new PSError(`No network in this sandbox: the request to ${toStr(p.Uri)} was not sent.`, "WebCmdletWebResponseException"); }, { aliases: { iwr: "Uri" } });
def("Invoke-RestMethod", ["Uri:0", "Method", "Body", "Headers", "OutFile", "ContentType"], (p) => { throw new PSError(`No network in this sandbox: the request to ${toStr(p.Uri)} was not sent.`, "WebCmdletWebResponseException"); });
def("ConvertTo-SecureString", ["String:0", "AsPlainText!", "Force!", "Key"], (p) => { const o = makeObj([["Length", toStr(p.String).length]], "System.Security.SecureString"); o.toStr = () => "System.Security.SecureString"; o.secret = toStr(p.String); return [o]; });
def("Start-Process", ["FilePath:0", "ArgumentList:1", "Wait!", "NoNewWindow!", "PassThru!", "Verb", "WindowStyle"], (p) => { throw new PSError(`Start-Process is blocked in this sandbox (it would have run ${toStr(p.FilePath)}).`, "InvalidOperation"); });

/* ---------- host mocks: Get-Service, Get-WinEvent, the registry... ---------- */
const VIEWS = { "Get-Service": ["Status", "Name", "DisplayName"], "Get-Process": ["Id", "ProcessName", "Path"], "Get-LocalUser": ["Name", "Enabled", "Description"], "Get-LocalGroupMember": ["ObjectClass", "Name", "PrincipalSource"], "Get-WinEvent": ["TimeCreated", "Id", "LevelDisplayName", "Message"], "Get-EventLog": ["Index", "TimeGenerated", "EntryType", "Source", "InstanceID", "Message"], "Get-NetTCPConnection": ["LocalAddress", "LocalPort", "RemoteAddress", "RemotePort", "State", "OwningProcess"], "Get-ScheduledTask": ["TaskPath", "TaskName", "State"], "Get-HotFix": ["Source", "Description", "HotFixID", "InstalledBy", "InstalledOn"], "Get-NetFirewallRule": "list", "Get-CimInstance": "list", "Get-MpComputerStatus": "list" };
const NAME_FIELD = { "Get-Process": "ProcessName", "Get-ScheduledTask": "TaskName", "Get-HotFix": "HotFixID", "Get-NetFirewallRule": "DisplayName", "Get-LocalGroupMember": "Name", "Get-EventLog": "Source" };
const NOT_FOUND = { "Get-Service": (n) => `Cannot find any service with service name '${n}'.`, "Get-Process": (n) => `Cannot find a process with the name "${n}". Verify the process name and call the cmdlet again.`, "Get-LocalUser": (n) => `User ${n} was not found.`, "Get-ScheduledTask": (n) => `No MSFT_ScheduledTask objects found with property 'TaskName' equal to '${n}'.  Verify the value of the property and retry.` };
function mockData(ctx, name) {
  const I = ctx.interp; I.mocks ??= new Map();
  if (!I.mocks.has(name)) {
    const text = ctx.vfs.read(`/host/ps/${name}.json`);
    let data = [];
    if (text !== null) { try { data = asList(jsonToPs(JSON.parse(text))); } catch (e) { throw new PSError(`The fixture for ${name} is not valid JSON: ${e.message}`, "InvalidData"); } }
    for (const o of data) if (o instanceof PSObj) { o.type = `Mock.${name}`; if (VIEWS[name]) o.view = VIEWS[name]; if (name === "Get-Process" && !o.props.has("name")) setProp(o, "Name", getProp(o, "ProcessName")); }
    I.mocks.set(name, data);
  }
  return I.mocks.get(name);
}
const MOCK_SKIP = new Set(["MaxEvents", "Newest", "FilterHashtable", "ErrorAction", "ErrorVariable", "Oldest", "LogName", "WhatIf", "Confirm", "Force", "Verbose", "OutVariable", "InputObject", "IncludeUserName", "CimSession", "ComputerName", "Filter"]);
const matchesValue = (have, want) => asList(want).some((w) => asList(have).some((h) => (typeof w === "string" && typeof h === "string" ? wildcard(w).test(h) : equal(h, w))));
function mockQuery(ctx, name, p, positional) {
  let data = mockData(ctx, name);
  if (positional !== undefined) p = { ...p, Name: positional };
  for (const [key, want] of Object.entries(p)) {
    if (MOCK_SKIP.has(key) || want === undefined) continue;
    const field = key === "Name" && NAME_FIELD[name] ? NAME_FIELD[name] : key === "Id" && name === "Get-HotFix" ? "HotFixID" : key === "Group" ? "Group" : key;
    const before = data; data = data.filter((o) => matchesValue(getMember(o, field), want));
    if (!data.length && NOT_FOUND[name] && key === "Name") for (const w of asList(want)) if (!hasWild(toStr(w)) && !before.some((o) => matchesValue(getMember(o, field), w))) ctx.emitError(NOT_FOUND[name](toStr(w)), "ObjectNotFound", w);
  }
  if (p.LogName !== undefined) data = data.filter((o) => matchesValue(getMember(o, "LogName"), p.LogName));
  if (p.FilterHashtable instanceof PSHash) {
    const f = p.FilterHashtable; const g = (k) => hashGet(f, k);
    if (g("LogName") !== undefined) data = data.filter((o) => matchesValue(getMember(o, "LogName"), g("LogName")));
    if (g("Id") !== undefined) data = data.filter((o) => asList(g("Id")).some((id) => toNum(id) === toNum(getMember(o, "Id"))));
    if (g("ProviderName") !== undefined) data = data.filter((o) => matchesValue(getMember(o, "ProviderName"), g("ProviderName")));
    if (g("Level") !== undefined) data = data.filter((o) => asList(g("Level")).some((l) => toNum(l) === toNum(getMember(o, "Level"))));
    if (g("StartTime") !== undefined) { const s = castTo(g("StartTime"), "datetime").ms; data = data.filter((o) => getMember(o, "TimeCreated")?.ms >= s); }
    if (g("EndTime") !== undefined) { const e = castTo(g("EndTime"), "datetime").ms; data = data.filter((o) => getMember(o, "TimeCreated")?.ms <= e); }
  }
  if (p.Filter !== undefined && name === "Get-CimInstance") { const m = /^\s*(\w+)\s*=\s*'([^']*)'\s*$/.exec(toStr(p.Filter)); if (m) data = data.filter((o) => equal(getMember(o, m[1]), m[2])); }
  if (name === "Get-WinEvent" && !data.length) { ctx.emitError("No events were found that match the specified selection criteria.", "NoMatchingEventsFound"); return []; }
  if (p.Oldest) data = [...data].reverse();
  const n = p.MaxEvents ?? p.Newest; if (n !== undefined) data = data.slice(0, toNum(n));
  return data;
}
const mock = (name, extra = []) => def(name, ["Name:0", ...extra], (p, input, ctx) => mockQuery(ctx, name, p), { open: true });
mock("Get-Service"); mock("Get-Process", ["Id"]); mock("Get-LocalUser"); mock("Get-LocalGroupMember", ["Group:0", "Member"]); mock("Get-NetTCPConnection", ["State", "LocalPort", "RemotePort", "RemoteAddress", "OwningProcess"]);
mock("Get-ScheduledTask", ["TaskPath"]); mock("Get-HotFix", ["Id"]); mock("Get-NetFirewallRule", ["DisplayName", "Enabled", "Direction"]); mock("Get-MpComputerStatus"); mock("Get-EventLog", ["LogName:0", "InstanceId", "EntryType", "Newest"]);
CMDLETS["get-localgroupmember"].params = CMDLETS["get-localgroupmember"].params.filter((x) => x.name !== "Name").concat([{ name: "Name" }]);
CMDLETS["get-eventlog"].params = CMDLETS["get-eventlog"].params.filter((x) => x.name !== "Name");
def("Get-WinEvent", ["LogName:0", "FilterHashtable", "MaxEvents", "Oldest!", "ProviderName", "FilterXPath", "Path"], (p, input, ctx) => { if (p.FilterXPath !== undefined) throw new PSError("-FilterXPath is not supported here; use -FilterHashtable.", "NotSupported"); return mockQuery(ctx, "Get-WinEvent", p); }, { open: true });
def("Get-CimInstance", ["ClassName:0", "Filter", "Namespace", "Query"], (p, input, ctx) => mockQuery(ctx, "Get-CimInstance", { ...p, ClassName: undefined, ...(p.ClassName !== undefined ? { CimClass: p.ClassName } : {}) }), { aliases: { class: "ClassName" }, open: true });
CMDLETS["get-wmiobject"] = { ...CMDLETS["get-ciminstance"], name: "Get-WmiObject" };
export const mockCmdletFor = (vfs, name) => { const file = vfs.list("/host/ps").find((f) => f.toLowerCase() === `${name.toLowerCase()}.json`); if (!file) return null; const real = file.slice(0, -5); return { name: real, params: [{ name: "Name", pos: 0 }], open: true, fn: (p, input, ctx) => mockQuery(ctx, real, p) }; };

// the registry is one fixture: { "HKLM:\\Software\\...\\Run": { "Updater": "C:\\Users\\Public\\upd.exe" } }
const regPath = (s) => toStr(s).replace(/^Registry::/i, "").replace(/^HKEY_LOCAL_MACHINE/i, "HKLM:").replace(/^HKEY_CURRENT_USER/i, "HKCU:").replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
function registry(ctx) { const I = ctx.interp; if (!I.registry) { const text = ctx.vfs.read("/host/ps/registry.json"); I.registry = new Map(); if (text) for (const [k, v] of Object.entries(JSON.parse(text))) I.registry.set(regPath(k), { path: k, values: new Map(Object.entries(v).map(([n, x]) => [n.toLowerCase(), { name: n, value: x }])) }); } return I.registry; }
const registryKey = (ctx, path) => registry(ctx).get(regPath(path));
const regObject = (key, names) => { const o = new PSObj("System.Management.Automation.PSCustomObject"); for (const { name, value } of key.values.values()) if (!names || names.some((n) => wildcard(n).test(name))) setProp(o, name, value); setProp(o, "PSPath", `Microsoft.PowerShell.Core\\Registry::${key.path}`); setProp(o, "PSChildName", key.path.split("\\").pop()); o.view = "list"; return o; };
def("Get-ItemProperty", ["Path:0", "Name:1", "LiteralPath"], (p, input, ctx) => asList(p.Path ?? p.LiteralPath ?? input).flatMap((path) => {
  const s = toStr(path);
  if (!/^(HK\w+:|Registry::)/i.test(s)) return resolveOrError(ctx, s).map((a) => fileInfo(ctx.vfs, a));
  const keys = hasWild(s) ? [...registry(ctx).values()].filter((k) => wildcard(regPath(s)).test(regPath(k.path))) : [registryKey(ctx, s)].filter(Boolean);
  if (!keys.length) { ctx.emitError(`Cannot find path '${s}' because it does not exist.`, "PathNotFound"); return []; }
  return keys.map((k) => regObject(k, p.Name === undefined ? null : asList(p.Name).map(toStr)));
}));
def("Get-ItemPropertyValue", ["Path:0", "Name:1"], (p, input, ctx) => { const k = registryKey(ctx, p.Path); if (!k) { ctx.emitError(`Cannot find path '${toStr(p.Path)}' because it does not exist.`, "PathNotFound"); return []; } return asList(p.Name).map((n) => { const v = k.values.get(toStr(n).toLowerCase()); if (!v) { ctx.emitError(`Property ${toStr(n)} does not exist at path ${k.path}.`, "PSArgumentException"); return null; } return v.value; }).filter((x) => x !== null); });
const whatIf = (ctx, p, op, target) => { if (!p.WhatIf) return false; writeHost(ctx, `What if: Performing the operation "${op}" on target "${target}".\n`); return true; };
def("Remove-ItemProperty", ["Path:0", "Name:1", "Force!"], (p, input, ctx) => { const k = registryKey(ctx, p.Path); for (const n of asList(p.Name)) { const name = toStr(n); if (!k || !k.values.has(name.toLowerCase())) { ctx.emitError(`Property ${name} does not exist at path ${toStr(p.Path)}.`, "PSArgumentException"); continue; } if (whatIf(ctx, p, "Remove Property", `Item: ${k.path} Property: ${name}`)) continue; k.values.delete(name.toLowerCase()); } return []; });
const setReg = (p, input, ctx) => { let k = registryKey(ctx, p.Path); if (!k) { k = { path: toStr(p.Path), values: new Map() }; registry(ctx).set(regPath(p.Path), k); } if (whatIf(ctx, p, "Set Property", `Item: ${k.path} Property: ${toStr(p.Name)}`)) return []; k.values.set(toStr(p.Name).toLowerCase(), { name: toStr(p.Name), value: p.Value }); return []; };
def("Set-ItemProperty", ["Path:0", "Name:1", "Value:2", "Type", "Force!"], setReg);
def("New-ItemProperty", ["Path:0", "Name:1", "Value:2", "PropertyType", "Force!"], setReg);

// remediation: these change the mock state so a later Get-* sees the result
const targetsOf = (ctx, name, p, input, field) => {
  if (input) return input; if (p.InputObject !== undefined) return asList(p.InputObject);
  const want = p[field.param] ?? p.Name; const data = mockData(ctx, name);
  const hits = data.filter((o) => matchesValue(getMember(o, field.prop), want));
  if (!hits.length) for (const w of asList(want)) ctx.emitError(field.missing(toStr(w)), "ObjectNotFound", w);
  return hits;
};
const remediate = (cmd, source, field, op, apply) => def(cmd, [`${field.param}:0`, "InputObject", "PassThru!", "Force!", ...(field.extra || [])], (p, input, ctx) => {
  const out = [];
  for (const o of targetsOf(ctx, source, p, input, field)) { if (whatIf(ctx, p, op, field.label(o))) continue; apply(o, ctx, p); if (p.PassThru) out.push(o); }
  return out;
}, { aliases: field.aliases || {} });
const svc = { param: "Name", prop: "Name", missing: (n) => `Cannot find any service with service name '${n}'.`, label: (o) => `${getProp(o, "DisplayName")} (${getProp(o, "Name")})` };
remediate("Stop-Service", "Get-Service", svc, "Stop-Service", (o) => setProp(o, "Status", "Stopped"));
remediate("Start-Service", "Get-Service", svc, "Start-Service", (o) => setProp(o, "Status", "Running"));
remediate("Restart-Service", "Get-Service", svc, "Restart-Service", (o) => setProp(o, "Status", "Running"));
remediate("Set-Service", "Get-Service", { ...svc, extra: ["StartupType", "Status", "DisplayName", "Description"] }, "Set-Service", (o, ctx, p) => { if (p.StartupType !== undefined) setProp(o, "StartType", toStr(p.StartupType)); if (p.Status !== undefined) setProp(o, "Status", toStr(p.Status)); });
const proc = { param: "Id", prop: "Id", extra: ["Name"], missing: (n) => `Cannot find a process with the process identifier ${n}.`, label: (o) => `${getProp(o, "ProcessName")} (${getProp(o, "Id")})` };
def("Stop-Process", ["Id:0", "Name", "InputObject", "PassThru!", "Force!"], (p, input, ctx) => {
  const data = mockData(ctx, "Get-Process"); let targets = input ?? (p.InputObject !== undefined ? asList(p.InputObject) : null);
  if (!targets) { targets = p.Name !== undefined ? data.filter((o) => matchesValue(getMember(o, "ProcessName"), p.Name)) : data.filter((o) => asList(p.Id).some((id) => toNum(id) === toNum(getMember(o, "Id")))); if (!targets.length) for (const w of asList(p.Name ?? p.Id)) ctx.emitError(p.Name !== undefined ? `Cannot find a process with the name "${toStr(w)}". Verify the process name and call the cmdlet again.` : proc.missing(toStr(w)), "ObjectNotFound"); }
  for (const o of targets) { if (whatIf(ctx, p, "Stop-Process", proc.label(o))) continue; const i = data.indexOf(o); if (i >= 0) data.splice(i, 1); }
  return [];
});
const user = { param: "Name", prop: "Name", missing: (n) => `User ${n} was not found.`, label: (o) => getProp(o, "Name") };
remediate("Disable-LocalUser", "Get-LocalUser", user, "Disable local user", (o) => setProp(o, "Enabled", false));
remediate("Enable-LocalUser", "Get-LocalUser", user, "Enable local user", (o) => setProp(o, "Enabled", true));
remediate("Remove-LocalUser", "Get-LocalUser", user, "Remove local user", (o, ctx) => { const d = mockData(ctx, "Get-LocalUser"); d.splice(d.indexOf(o), 1); });
const task = { param: "TaskName", prop: "TaskName", extra: ["TaskPath", "Confirm"], missing: (n) => `No MSFT_ScheduledTask objects found with property 'TaskName' equal to '${n}'.  Verify the value of the property and retry.`, label: (o) => getProp(o, "TaskName") };
remediate("Disable-ScheduledTask", "Get-ScheduledTask", task, "Disable-ScheduledTask", (o) => setProp(o, "State", "Disabled"));
remediate("Enable-ScheduledTask", "Get-ScheduledTask", task, "Enable-ScheduledTask", (o) => setProp(o, "State", "Ready"));
remediate("Unregister-ScheduledTask", "Get-ScheduledTask", task, "Unregister-ScheduledTask", (o, ctx) => { const d = mockData(ctx, "Get-ScheduledTask"); d.splice(d.indexOf(o), 1); });
const rule = { param: "DisplayName", prop: "DisplayName", extra: ["Confirm"], missing: (n) => `No MSFT_NetFirewallRule objects found with property 'DisplayName' equal to '${n}'.  Verify the value of the property and retry.`, label: (o) => getProp(o, "DisplayName") };
remediate("Disable-NetFirewallRule", "Get-NetFirewallRule", rule, "Disable-NetFirewallRule", (o) => setProp(o, "Enabled", "False"));
remediate("Enable-NetFirewallRule", "Get-NetFirewallRule", rule, "Enable-NetFirewallRule", (o) => setProp(o, "Enabled", "True"));
remediate("Remove-NetFirewallRule", "Get-NetFirewallRule", rule, "Remove-NetFirewallRule", (o, ctx) => { const d = mockData(ctx, "Get-NetFirewallRule"); d.splice(d.indexOf(o), 1); });
def("Remove-LocalGroupMember", ["Group:0", "Member:1"], (p, input, ctx) => { const d = mockData(ctx, "Get-LocalGroupMember"); for (const m of asList(p.Member)) { const hit = d.find((o) => equal(getProp(o, "Group"), p.Group) && (wildcard(`*${toStr(m)}`).test(toStr(getProp(o, "Name"))))); if (!hit) { ctx.emitError(`${toStr(m)} is not a member of group ${toStr(p.Group)}.`, "ObjectNotFound"); continue; } if (whatIf(ctx, p, "Remove member", `${toStr(p.Group)}: ${toStr(m)}`)) continue; d.splice(d.indexOf(hit), 1); } return []; });
def("New-NetFirewallRule", ["DisplayName", "Direction", "Action", "RemoteAddress", "LocalPort", "RemotePort", "Protocol", "Enabled", "Profile", "Program", "Name"], (p, input, ctx) => { const o = makeObj([["Name", toStr(p.Name ?? p.DisplayName)], ["DisplayName", toStr(p.DisplayName)], ["Enabled", toStr(p.Enabled ?? "True")], ["Direction", toStr(p.Direction ?? "Inbound")], ["Action", toStr(p.Action ?? "Allow")], ["RemoteAddress", p.RemoteAddress ?? "Any"], ["LocalPort", p.LocalPort ?? "Any"], ["Protocol", toStr(p.Protocol ?? "Any")]], "Mock.Get-NetFirewallRule"); o.view = "list"; if (whatIf(ctx, p, "New-NetFirewallRule", toStr(p.DisplayName))) return []; mockData(ctx, "Get-NetFirewallRule").push(o); return [o]; });

