// Runs the worked examples in Breakpoint's levels and manual, and writes what
// they print underneath, so an example can never show the wrong output.
//
//   ```python run                          runs it and adds "It prints:"
//   ```python run stdin="27,72"            typed input, one line per comma
//   ```bash run args="alice,30"            script arguments
//   ```python run fails                    must stop with an error, which is shown
//   ```file names.txt                      a file the examples after it can read
import { RUNNERS } from "../../breakpoint/engine/check.js?v=bp10";
import { FENCE, attrs } from "./breakpoint-fences.mjs";

const block = (kind, text) => `\`\`\`${kind}\n${text.replace(/\n+$/, "")}\n\`\`\``;
const list = (text) => (text === undefined ? [] : text.split(","));
const code = (items) => items.map((item) => `\`${item}\``).join(", then ");

export function runExamples(markdown, where) {
  const files = {};
  return markdown.replace(FENCE, (all, ticks, info, body = "") => {
    const { kind, name, opts } = attrs(info);
    if (kind === "file") { files[name] = { text: `${body}\n` }; return `The file \`${name}\` holds:\n\n${block("text", body)}`; }
    if (name !== "run") return all;
    const fail = (why) => { throw new Error(`${where}: the example "${body.split("\n")[0]}" ${why}`); };
    if (!RUNNERS[kind]) fail(`is in an unknown language, ${kind}`);
    const stdin = list(opts.stdin); const args = list(opts.args);
    const r = RUNNERS[kind]({ code: `${body}\n`, files: structuredClone(files), stdin: stdin.map((line) => `${line}\n`).join(""), args });
    if (Boolean(r.error) !== Boolean(opts.fails)) fail(opts.fails ? "should stop with an error" : `failed: ${r.stderr.trim()}`);
    const printed = r.log.map((part) => part.text).join("").trim() ? r.log.map((part) => part.text).join("") : fail("prints nothing");
    const given = stdin.length ? `With ${code(stdin)} typed in, it` : args.length ? `Run with ${args.length === 1 ? "the argument" : "the arguments"} \`${args.join(" ")}\`, it` : "It";
    return `${block(kind, body)}\n\n${given} ${opts.fails ? "stops with" : "prints"}:\n\n${block("text", printed)}`;
  });
}
