// What somebody watching the line sees of our own page loads: the sizes of the sealed pieces, each way.
// The middle step of measure-lengths.py, which says how to run it. Takes 60 of the pages that were
// fetched, one at a time over HTTP/2 as a browser asks for them, and writes wire.jsonl beside them.
import http2 from "node:http2";
import tls from "node:tls";
import net from "node:net";
import { Duplex } from "node:stream";
import { readFileSync, writeFileSync } from "node:fs";

const HOST = "www.nhs.uk", MANY = 60, folder = process.argv[2];
const fetched = readFileSync(`${folder}/log.jsonl`, "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter(([, status]) => status === 200).map(([path]) => path);
// They were fetched in a shuffled order, so these are as good as picked at random.
const paths = fetched.filter((_, i) => i % Math.floor(fetched.length / MANY) === 0).slice(0, MANY);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

// Splits a stream of bytes into TLS records by reading the five bytes in the clear at the front of each.
const counter = (out) => { let held = Buffer.alloc(0); return (chunk) => { held = Buffer.concat([held, chunk]); while (held.length >= 5) { const size = held.readUInt16BE(3); if (held.length < 5 + size) break; out.push([held[0], size]); held = held.subarray(5 + size); } }; };

const load = (path) => new Promise((done, fail) => {
  const down = [], up = [], seeDown = counter(down), seeUp = counter(up), line = net.connect(443, HOST);
  const tap = new Duplex({ read() { line.resume(); }, write(chunk, _, next) { seeUp(chunk); line.write(chunk, next); }, final(next) { line.end(next); } });
  line.on("data", (chunk) => { seeDown(chunk); if (!tap.push(chunk)) line.pause(); }); line.on("end", () => tap.push(null)); line.on("error", fail);
  const session = http2.connect(`https://${HOST}`, { createConnection: () => tls.connect({ socket: tap, servername: HOST, ALPNProtocols: ["h2"] }) });
  session.on("error", fail);
  const ask = session.request({ ":path": path, "user-agent": UA, accept: "text/html", "accept-encoding": "gzip, deflate, br, zstd" });
  let body = 0, head; const before = () => down.length;
  let mark = 0; ask.on("response", (h) => { head = h; mark = before(); });
  ask.on("data", (d) => { body += d.length; });
  ask.on("end", () => { const tlsv = session.socket?.getProtocol?.(); session.close(); setTimeout(() => done({ path, status: head[":status"], encoding: head["content-encoding"], length: Number(head["content-length"]) || null, body, tls: tlsv, mark, down, up }), 50); });
  ask.end();
});

const lines = [];
for (const path of paths) { lines.push(JSON.stringify(await load(path))); await new Promise((r) => setTimeout(r, 400)); }
writeFileSync(`${folder}/wire.jsonl`, `${lines.join("\n")}\n`);
process.exit(0);
