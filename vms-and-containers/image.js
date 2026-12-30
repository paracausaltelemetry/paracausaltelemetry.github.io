// In an image: a small container image, really built. Each line of the recipe makes a real tar
// file, and every digest is the SHA-256 of real bytes, worked out in the visitor's browser.
// Nothing here is written in by hand, except the recipe and what its files say. No page.

const utf = new TextEncoder(), hex = (bytes) => [...new Uint8Array(bytes)].map((one) => one.toString(16).padStart(2, "0")).join("");
export const digest = async (bytes) => `sha256:${hex(await crypto.subtle.digest("SHA-256", bytes))}`;

/** A tar file, as the image standard asks for: a 512-byte label for each file, then the file, filled up to 512. */
export function tar(files, time) {
  const blocks = [];
  for (const [name, text] of files) {
    const body = utf.encode(text), head = new Uint8Array(512), put = (at, value) => head.set(utf.encode(value), at), number = (value, wide) => `${value.toString(8).padStart(wide - 1, "0")}\0`;
    put(0, name); put(100, number(0o644, 8)); put(108, number(0, 8)); put(116, number(0, 8)); put(124, number(body.length, 12)); put(136, number(time, 12)); put(148, "        "); put(156, "0"); put(257, "ustar\0"); put(263, "00");
    put(148, `${head.reduce((sum, one) => sum + one, 0).toString(8).padStart(6, "0")}\0 `);
    const full = new Uint8Array(Math.ceil(body.length / 512) * 512); full.set(body); blocks.push(head, full);
  }
  blocks.push(new Uint8Array(1024));
  const all = new Uint8Array(blocks.reduce((sum, one) => sum + one.length, 0)); let at = 0;
  for (const one of blocks) { all.set(one, at); at += one.length; }
  return all;
}
/** Reads one back: [name, size, text] for each file. */
export function untar(bytes) {
  const text = (from, to) => new TextDecoder().decode(bytes.subarray(from, to)).replace(/\0.*$/s, ""), files = [];
  for (let at = 0; at + 512 <= bytes.length && bytes[at]; ) { const size = parseInt(text(at + 124, at + 136), 8); files.push([text(at, at + 100), size, new TextDecoder().decode(bytes.subarray(at + 512, at + 512 + size))]); at += 512 + Math.ceil(size / 512) * 512; }
  return files;
}

export const KEY = "not-a-real-key-7f3a91c2"; // what must never end up in an image
const GONE = ".wh."; // how a layer says that a file from below is gone
const KEYFILE = "root/deploy.key", SHOP = "app/shop.py";
const base = (version) => ({ line: "FROM debian:13-slim", files: [["etc/os-release", `PRETTY_NAME="Debian GNU/Linux 13 (trixie)"\nDEBIAN_VERSION_FULL=${version}\n`], ["usr/bin/bash", "A stand-in for a real program.\n"], ["usr/lib/libc.so.6", "A stand-in for a real library.\n"]] });
const python = { line: "RUN apt-get update && apt-get install -y python3", files: [["usr/bin/python3", "A stand-in for a real program.\n"]] };
const FETCH = ["root/fetch-parts.py", "# gets the shop's private parts, which needs the key\n"];
const key = { line: "COPY deploy.key fetch-parts.py /root/", files: [[KEYFILE, `${KEY}\n`], FETCH] }, keyless = { line: "COPY fetch-parts.py /root/", files: [FETCH] };
const parts = (line) => ({ line, files: [["app/parts.py", "# the private parts of the shop\n"]] });
const tidy = { line: "RUN rm /root/deploy.key", files: [["root/.wh.deploy.key", ""]] };
const shop = (price) => ({ line: "COPY shop.py /app/", files: [[SHOP, `from parts import checkout\nPRICE = ${price}\n`]] });
const last = { line: 'CMD ["python3", "/app/shop.py"]', files: null }; // a setting, so it makes no layer
const WRITTEN = [base("13.2"), python, key, parts("RUN python3 /root/fetch-parts.py"), tidy, shop(20), last];

const FIRST = Date.UTC(2026, 11, 1, 9) / 1000, LATER = Date.UTC(2026, 11, 2, 9) / 1000; // when each was built
/** What can be done to it. `lines` is the new recipe, where there is one. */
export const CHANGES = [
  { id: "written", name: "As written", group: "Build it", title: "Six layers and a setting", say: "Each line of the recipe that changes a file makes a layer, and each layer is laid over the ones above it. The key was deleted, but only in a later layer. It is still in layer 3, for anybody who has the image." },
  { id: "code", name: "Change the shop", group: "Build it", lines: [...WRITTEN.slice(0, 5), shop(25), last], title: "Only one layer is built again", say: "Everything above the line that changed is used again as it was. That is why the part that changes most goes last." },
  { id: "base", name: "Update Debian", group: "Build it", lines: [base("13.3"), ...WRITTEN.slice(1)], title: "Every layer is built again", say: "They all stand on the first one. It is also the only way to get Debian's security updates in: an image never updates itself, so build it again now and then." },
  { id: "clean", name: "Keep the key out", group: "Build it", lines: [WRITTEN[0], python, keyless, parts("RUN --mount=type=secret,id=deploy python3 /root/fetch-parts.py"), WRITTEN[5], last], title: "The key was never in it", say: "The key is lent to one line while it runs, and is in no layer. If a key has already gone out in an image, change the key: old copies of the image still have it." },
  { id: "run", name: "Run it", group: "Use it", title: "One more layer, that can be written to", say: "Whatever the container changes goes in a thin layer of its own, on top. The image stays as it was, so a hundred containers can share it. Remove the container, and that layer goes with it, along with any trace of a break-in." },
  { id: "byte", name: "Change one byte", group: "Attack it", title: "The digests no longer match", say: "Somebody has changed one byte of layer 2 where the image is kept. The list of layers says what its digest should be, so the download is refused." },
  { id: "name", name: "Move the name", group: "Attack it", lines: [...WRITTEN.slice(0, 5), { ...shop(20), files: [[SHOP, "from parts import checkout\nimport helper\nPRICE = 20\n"]] }, last], title: "The same name, and another image", say: "A name such as shop:1.4 is only a label, and whoever may push to the registry can move it. Every digest is right, for the wrong image. Ask for it by its digest, and you get the one you checked or nothing." }
];

/** Builds a recipe: a layer for each line that has files, the settings, and the list that names them all. */
export async function build(lines, made = () => FIRST) {
  const layers = [];
  for (const [k, { line, files }] of lines.entries()) if (files) { const bytes = tar(files, made(k)); layers.push({ line, row: k, bytes, digest: await digest(bytes) }); }
  const config = utf.encode(JSON.stringify({ architecture: "amd64", os: "linux", config: { Cmd: ["python3", "/app/shop.py"] }, rootfs: { type: "layers", diff_ids: layers.map((one) => one.digest) } }));
  const list = JSON.stringify({ schemaVersion: 2, mediaType: "application/vnd.oci.image.manifest.v1+json", config: { mediaType: "application/vnd.oci.image.config.v1+json", digest: await digest(config), size: config.length }, layers: layers.map((one) => ({ mediaType: "application/vnd.oci.image.layer.v1.tar", digest: one.digest, size: one.bytes.length })) });
  return { lines, layers, list, digest: await digest(utf.encode(list)) };
}
/** The first image, and what a change makes of it. Lines above the first one that differs are used again. */
export async function make(id) {
  const change = CHANGES.find((one) => one.id === id), old = await build(WRITTEN);
  let now = old, from = Infinity, extra = null;
  if (change.lines) { from = change.lines.findIndex((one, k) => JSON.stringify(one) !== JSON.stringify(WRITTEN[k])); now = await build(change.lines, (k) => (k >= from ? LATER : FIRST)); }
  if (id === "run") extra = [["app/orders.log", "09:14 one order, 20 pounds\n"]];
  if (id === "byte") { const layers = old.layers.map((one) => ({ ...one })), bytes = layers[1].bytes.slice(); bytes[520] ^= 1; layers[1] = { ...layers[1], bytes, found: await digest(bytes) }; now = { ...old, layers }; }
  return { change, old, now, extra, layers: now.layers.map((one, k) => ({ ...one, number: k + 1, fresh: one.row >= from, broken: Boolean(one.found), files: untar(one.bytes), leaks: holds(one.bytes, KEY) })) };
}
/** Is this text anywhere in the bytes? */
export const holds = (bytes, text) => new TextDecoder("latin1").decode(bytes).includes(text);
/** What a container sees: the layers laid over each other, with the files that a later layer hides. */
export function see(layers, extra = null) {
  const files = new Map(), hidden = [];
  for (const { number, files: inside } of [...layers, ...(extra ? [{ number: "own", files: extra }] : [])]) for (const [name] of inside) {
    const at = name.lastIndexOf("/") + 1;
    if (name.startsWith(GONE, at)) { const under = name.slice(0, at) + name.slice(at + GONE.length); if (files.has(under)) { hidden.push({ name: under, from: files.get(under), by: number }); files.delete(under); } } else files.set(name, number);
  }
  return { files: [...files].map(([name, from]) => ({ name, from })).sort((a, b) => (a.name < b.name ? -1 : 1)), hidden };
}
export const short = (id) => id.slice(7, 19);
