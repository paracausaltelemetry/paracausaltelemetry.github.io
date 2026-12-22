// Python modules for reading binary data: struct, zlib (inflate and checksums)
// and contextlib. Kept apart from python-modules.js, which registers them.
import { EXC, PyBytes, PyClass, PyError, PyFloat, PyIter, PyNative, PyObj, PyTuple, isInt, makeExc, norm, raise, toNum, truthy, typeName } from "./python-types.js?v=bp10";
import { advance, call, native, toList } from "./python.js?v=bp10";

const bytesIn = (v) => (v instanceof PyBytes ? v.b : raise("TypeError", `a bytes-like object is required, not '${typeName(v)}'`));

/* ---------- struct ---------- */
const structError = new PyClass("error", [EXC.Exception]);
const bad = (message) => { throw new PyError(makeExc(structError, message)); };
// code: [size, signed]; native sizes are those of 64-bit Linux
const INTS = { b: [1, true], B: [1, false], h: [2, true], H: [2, false], i: [4, true], I: [4, false], l: [4, true], L: [4, false], q: [8, true], Q: [8, false] };
const layout = (spec) => {
  const text = typeof spec === "string" ? spec : String.fromCharCode(...bytesIn(spec)); const order = "<>=!@".includes(text[0]) && text ? text[0] : "@"; const aligned = order === "@";
  const items = []; let offset = 0;
  for (const [, count, code] of text.replace(/^[<>=!@]/, "").replace(/\s+/g, "").matchAll(/(\d*)([\s\S])/g)) {
    const size = "xcs?".includes(code) ? 1 : code === "f" ? 4 : code === "d" ? 8 : aligned && "lL".includes(code) ? 8 : INTS[code]?.[0];
    if (!size) bad("bad char in struct format");
    if (aligned) offset += (size - (offset % size)) % size;
    if (code === "s") { const n = count === "" ? 1 : Number(count); items.push({ code, offset, size: n }); offset += n; continue; }
    for (let i = count === "" ? 1 : Number(count); i > 0; i -= 1) { if (code !== "x") items.push({ code, offset, size }); offset += size; }
  }
  return { little: order !== ">" && order !== "!", items, size: offset };
};
const readItem = (b, at, { code, size }, little) => {
  const part = b.slice(at, at + size);
  if (code === "s" || code === "c") return new PyBytes(part);
  if (code === "?") return part[0] !== 0;
  if (code === "f" || code === "d") { const view = new DataView(part.buffer); return new PyFloat(code === "f" ? view.getFloat32(0, little) : view.getFloat64(0, little)); }
  let n = 0n; for (const x of little ? [...part].reverse() : part) n = (n << 8n) | BigInt(x);
  if (INTS[code][1] && n >> BigInt(size * 8 - 1)) n -= 1n << BigInt(size * 8);
  return norm(n);
};
const unpackAt = (spec, b, at) => new PyTuple(spec.items.map((item) => readItem(b, at + item.offset, item, spec.little)));
const pack = (format, values) => {
  const spec = layout(format); const out = new Uint8Array(spec.size);
  if (values.length !== spec.items.length) bad(`pack expected ${spec.items.length} items for packing (got ${values.length})`);
  spec.items.forEach(({ code, offset, size }, i) => {
    const v = values[i];
    if (code === "s" || code === "c") { out.set(bytesIn(v).slice(0, size), offset); return; }
    if (code === "?") { out[offset] = truthy(v) ? 1 : 0; return; }
    if (code === "f" || code === "d") { const view = new DataView(out.buffer); if (code === "f") view.setFloat32(offset, toNum(v), spec.little); else view.setFloat64(offset, toNum(v), spec.little); return; }
    if (!isInt(v)) bad("required argument is not an integer");
    const bits = BigInt(size * 8); let n = BigInt(v); const signed = INTS[code][1];
    if (n < (signed ? -(1n << (bits - 1n)) : 0n) || n >= 1n << (signed ? bits - 1n : bits)) bad(`'${code}' format requires ${signed ? -(1n << (bits - 1n)) : 0n} <= number <= ${(1n << (signed ? bits - 1n : bits)) - 1n}`);
    n = BigInt.asUintN(Number(bits), n);
    for (let k = 0; k < size; k += 1) { out[offset + (spec.little ? k : size - 1 - k)] = Number(n & 255n); n >>= 8n; }
  });
  return new PyBytes(out);
};
export const structModule = () => ({
  error: structError,
  calcsize: native("calcsize", (f) => layout(f).size),
  pack: native("pack", (f, ...values) => pack(f, values)),
  unpack: native("unpack", (f, data) => { const spec = layout(f); const b = bytesIn(data); if (b.length !== spec.size) bad(`unpack requires a buffer of ${spec.size} bytes`); return unpackAt(spec, b, 0); }),
  unpack_from: native("unpack_from", (f, data, offset = 0) => {
    const spec = layout(f); const b = bytesIn(data); const at = offset < 0 ? offset + b.length : offset;
    if (at + spec.size > b.length) bad(`unpack_from requires a buffer of at least ${at + spec.size} bytes for unpacking ${spec.size} bytes at offset ${at} (actual buffer size is ${b.length})`);
    return unpackAt(spec, b, at);
  }, ["format", "buffer", "offset"]),
  iter_unpack: native("iter_unpack", (f, data) => {
    const spec = layout(f); const b = bytesIn(data); if (!spec.size || b.length % spec.size) bad(`iterative unpacking requires a buffer of a multiple of ${spec.size} bytes`);
    return new PyIter((function* walk() { for (let at = 0; at < b.length; at += spec.size) yield unpackAt(spec, b, at); })(), "unpack_iterator");
  })
});

/* ---------- zlib ---------- */
const zlibError = new PyClass("error", [EXC.Exception]);
const corrupt = (message) => { throw new PyError(makeExc(zlibError, `Error -3 while decompressing data: ${message}`)); };
const LIMIT = 1 << 20; // no level needs more than 1 MiB, and this stops decompression bombs
const LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCES = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const huffman = (lengths) => { // canonical codes, looked up by "length,code"
  const table = new Map(); let code = 0;
  for (let bits = 1; bits <= 15; bits += 1) { lengths.forEach((l, symbol) => { if (l === bits) { table.set((bits << 16) | code, symbol); code += 1; } }); code <<= 1; }
  return table;
};
const inflate = (b) => {
  let at = 0; let hold = 0; let held = 0; const out = [];
  const bits = (n) => { while (held < n) { if (at >= b.length) corrupt("incomplete or truncated stream"); hold |= b[at++] << held; held += 8; } const v = hold & ((1 << n) - 1); hold >>>= n; held -= n; return v; };
  const symbol = (table) => { let code = 0; for (let n = 1; n <= 15; n += 1) { code = (code << 1) | bits(1); const hit = table.get((n << 16) | code); if (hit !== undefined) return hit; } return corrupt("invalid code"); };
  for (let last = 0; !last;) {
    last = bits(1); const kind = bits(2);
    if (kind === 0) {
      hold = 0; held = 0; const size = b[at] | (b[at + 1] << 8); at += 4; if (at + size > b.length) corrupt("invalid stored block lengths");
      for (let i = 0; i < size; i += 1) out.push(b[at++]); continue;
    }
    if (kind === 3) corrupt("invalid block type");
    let literals; let distances;
    if (kind === 1) { literals = huffman(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); distances = huffman(Array(30).fill(5)); }
    else {
      const nl = bits(5) + 257; const nd = bits(5) + 1; const nc = bits(4) + 4; const own = Array(19).fill(0);
      for (let i = 0; i < nc; i += 1) own[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
      const table = huffman(own); const lengths = [];
      while (lengths.length < nl + nd) { const s = symbol(table); if (s < 16) lengths.push(s); else { const v = s === 16 ? lengths.at(-1) : 0; for (let n = s === 16 ? bits(2) + 3 : s === 17 ? bits(3) + 3 : bits(7) + 11; n > 0; n -= 1) lengths.push(v); } }
      literals = huffman(lengths.slice(0, nl)); distances = huffman(lengths.slice(nl));
    }
    for (;;) {
      const s = symbol(literals);
      if (s === 256) break; if (s < 256) { out.push(s); continue; }
      const size = LENGTHS[s - 257] + bits(LENGTH_BITS[s - 257]); const d = symbol(distances); const from = out.length - DISTANCES[d] - bits(d < 2 ? 0 : (d >> 1) - 1);
      if (from < 0) corrupt("invalid distance too far back");
      for (let i = 0; i < size; i += 1) out.push(out[from + i]);
      if (out.length > LIMIT) raise("MemoryError", "the decompressed data is too large for this game");
    }
  }
  return Uint8Array.from(out);
};
const adler = (b) => { let x = 1; let y = 0; for (const c of b) { x = (x + c) % 65521; y = (y + x) % 65521; } return y * 65536 + x; };
export const crc32 = (b) => { let c = 0xffffffff; for (const x of b) { c ^= x; for (let i = 0; i < 8; i += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (c ^ 0xffffffff) >>> 0; };
export const zlibModule = () => ({
  error: zlibError, MAX_WBITS: 15,
  crc32: native("crc32", (data) => crc32(bytesIn(data))), adler32: native("adler32", (data) => adler(bytesIn(data))),
  decompress: native("decompress", (data, wbits = 15) => {
    const b = bytesIn(data); if (wbits < 0) return new PyBytes(inflate(b));
    if (b.length < 2 || (b[0] & 15) !== 8 || (b[0] * 256 + b[1]) % 31) corrupt("incorrect header check");
    const out = inflate(b.slice(2)); const sum = b.slice(-4).reduce((n, x) => n * 256 + x, 0);
    if (sum !== adler(out)) corrupt("incorrect data check"); return new PyBytes(out);
  }, ["data", "wbits"])
});

/* ---------- contextlib ---------- */
class GeneratorManager extends PyObj {
  constructor(iter) { super(); this.type = "_GeneratorContextManager"; this.iter = iter; }
  get(name) {
    if (name === "__enter__") return native(name, () => { const s = advance(this.iter); return s.done ? raise("RuntimeError", "generator didn't yield") : s.value; });
    if (name !== "__exit__") return undefined;
    return native(name, (kind, value) => {
      if (kind === null) { if (!advance(this.iter).done) raise("RuntimeError", "generator didn't stop"); return false; }
      try { this.iter.it.throw(new PyError(value)); } catch (error) { if (error instanceof PyError && error.value === value) return false; throw error; }
      return true;
    });
  }
}
class Suppress extends PyObj {
  constructor(kinds) { super(); this.type = "suppress"; this.kinds = kinds; }
  get(name) { return name === "__enter__" ? native(name, () => null) : name === "__exit__" ? native(name, (kind) => kind !== null && this.kinds.some((k) => kind.isSub(k))) : undefined; }
}
export const contextlibModule = () => ({
  contextmanager: native("contextmanager", (fn) => new PyNative(fn.name, (args, kw) => new GeneratorManager(call(fn, args, kw)))),
  suppress: native("suppress", (...kinds) => new Suppress(kinds.flatMap((k) => (k instanceof PyTuple ? toList(k) : [k]))))
});
