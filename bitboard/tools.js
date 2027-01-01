// Bitboard's five converters: numbers, text, sizes, dates and file permissions. The sums are in
// model.js: this only draws. Nothing typed here is sent anywhere, and the text is kept out of the
// address of the page too.
import * as m from "./model.js?v=bb17";

export const $ = (id) => document.getElementById(id);
export const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false) continue; else if (key === "class") node.className = value; else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v); else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else if (key in node && !key.startsWith("aria")) node[key] = value; else node.setAttribute(key, value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false)); return node;
};
const fill = (place, ...inside) => place.replaceChildren(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false));
const now = () => BigInt(Date.now()) * 1_000_000n;

/* ---------- answers, and copying one ---------- */
let quiet = 0;
async function copy(node, value, name) {
  const say = $("copied"); clearTimeout(quiet); for (const one of document.querySelectorAll(".is-copied")) one.classList.remove("is-copied");
  try { await navigator.clipboard.writeText(value); } catch { say.textContent = "Copying is blocked here. Select the text instead."; return; }
  node.classList.add("is-copied"); say.textContent = `Copied the ${name}.`; quiet = setTimeout(() => { say.textContent = ""; node.classList.remove("is-copied"); }, 1800);
}
export const button = (text, name, kind, exact = text) => { const node = h("button", { type: "button", class: kind, "aria-label": `Copy the ${name}: ${text.length > 200 ? `${text.slice(0, 200)}, cut short` : text}`, onclick: () => copy(node, exact, name) }, text); return node; };
const small = (name) => (/^(ISO|FILETIME|URL|Base64|IPv|PowerShell)/.test(name) ? name : `${name[0].toLowerCase()}${name.slice(1)}`);
// Each row is a name and a value, with what to copy when that is not what is shown.
export const answers = (id, rows) => fill($(id), rows.filter(Boolean).map(([name, value, exact]) => h("div", {}, h("dt", {}, name), h("dd", {}, button(value, small(name), "cut-copy", exact)))));

/* ---------- what the five have in common ---------- */
class Tool {
  constructor(id, draw, hash) { Object.assign(this, { id, draw, hash }); this.box = $(`${id}-typed`); this.said = $(`${id}-said`); this.figure = this.box.closest(".cut-tool"); this.box.addEventListener("input", () => this.show()); }
  // Draws, or says what is wrong and dims what is out of date.
  show(quietly) {
    fit(this.box);
    try { this.draw(this); this.figure.classList.remove("is-stuck"); } catch (error) { if (!(error instanceof m.Misread)) throw error; this.figure.classList.add("is-stuck"); fill(this.said, error.message); return; }
    if (!quietly) this.changed?.(`#${this.id}${this.hash ? `=${encodeURIComponent(this.hash(this)).replace(/%(2F|3A|2C|40)/g, (code) => decodeURIComponent(code))}` : ""}`);
  }
  put(words) { this.box.value = words; }
  open(words) { this.opened?.(words); this.put(words); this.show(true); }
}
const fit = (box) => { if (box.tagName === "INPUT") box.style.width = `${Math.max(5, box.value.length + 1)}ch`; };
const see = (words, onclick) => h("button", { type: "button", class: "cut-see", onclick }, words);
// Cells in a row are one stop for the Tab key, and arrows move along them.
const rove = (box, ...lists) => { for (const list of lists) list.forEach((one, i) => { one.tabIndex = i ? -1 : 0; }); box.onkeydown = (event) => { for (const list of lists) { const from = list.indexOf(document.activeElement), to = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: list.length - 1 }[event.key]; if (to === undefined || from < 0) continue; event.preventDefault(); const next = list[Math.max(0, Math.min(list.length - 1, to))]; for (const one of list) one.tabIndex = one === next ? 0 : -1; next.focus(); return; } }; };

/* ---------- numbers ---------- */
// One number, four ways. Hex sits on top of its bits, octal hangs under them, and decimal is what
// they add up to. Pointing at any part lights what it is made of.
const PART = ".cut-digit, .cut-trio, .cut-cell, .cut-term";
const FORM = { decimal: (f) => f.decimal, hex: (f) => f.hex.replace(/^0x0+(?=.)/, "0x"), binary: (f) => `0b${f.binary.replaceAll(" ", "").replace(/^0+(?=.)/, "")}`, octal: (f) => f.octal };
const number = new Tool("number", (v) => {
  const words = v.box.value, marked = /^\s*-?0[xbo]/i.test(words), read = m.readNumber(words, marked || ($("number-base").value === "decimal" && !/^[\s\d,_-]+$/.test(words)) ? undefined : $("number-base").value);
  const value = v.value = read.value, width = Math.max(read.width, v.wide ?? 16); $("number-base").value = read.base; $("number-width").value = width;
  const f = m.numberForms(value, width), four = m.cut(value, width, 4), three = m.cut(value, width, 3), sum = m.terms(value, width);
  const others = read.below ? [] : m.otherBases(words, read.base).filter((one) => one.value !== value);
  fill(v.said, read.below ? `It is kept as ${m.commas(value)}, which has the same bits.` : others.length ? `The same digits would be ${m.series(others.map((one) => `${m.commas(one.value)} in ${one.base}`), "or")}.` : "");
  if (v.made?.width !== width) v.build(width, four, three);
  v.made.cells.forEach((cell, i) => { const on = Boolean(value >> BigInt(width - 1 - i) & 1n); cell.setAttribute("aria-pressed", String(on)); cell.lastChild.textContent = on ? "1" : "0"; });
  for (const [nodes, all, each, name] of [[v.made.digits, four, 4, "Hex"], [v.made.trios, three, 3, "Octal"]]) nodes.forEach((node, i) => { node.lastChild.textContent = all[i].digit; node.about = m.aboutDigit(all[i], each); node.setAttribute("aria-label", `${name} digit ${node.about}`); if (each === 3) fill(node.firstChild, h("s", {}, "0".repeat(all[i].short)), all[i].bits); });
  fill($("number-sum"), sum.flatMap((one, i) => [i ? h("span", {}, "+") : null, span(h("span", { class: `cut-term${one.more ? " is-more" : ""}` }, one.text), one)]), h("span", { class: "cut-total" }, sum.length ? "= " : "", h("strong", {}, m.commas(value))));
  v.follow(v.held?.isConnected ? v.held : null);
  answers("number-sums", [["Decimal", m.commas(value), f.decimal], ["Hex", f.hex], ["Binary", f.binary, f.binary.replaceAll(" ", "")], ["Octal", f.octal], f.negative && ["With a sign", m.commas(f.signed), f.signed], width > 8 && ["Bytes in memory", f.little], width === 32 && ["As an IPv4 address", m.write4(value)], f.character?.length === 1 && ["As a character", f.character]]);
}, (v) => ($("number-base").value === "decimal" || /^0[xbo]/i.test(v.box.value.trim()) ? v.box.value.trim() : FORM[$("number-base").value](m.numberForms(v.value, Number($("number-width").value)))));
const span = (node, { low, high }) => { node.dataset.low = low; node.dataset.high = high; return node; };
Object.assign(number, {
  opened() { $("number-base").value = "decimal"; this.wide = undefined; },
  change(value) { this.put(FORM[$("number-base").value](m.numberForms(value, Number($("number-width").value)))); this.show(); },
  build(width, four, three) {
    const cells = Array.from({ length: width }, (_, i) => { const bit = width - 1 - i; return span(h("button", { type: "button", class: "cut-cell", "aria-label": `Bit ${bit}, worth ${bit < 40 ? m.commas(2 ** bit) : `2 to the power ${bit}`}`, onclick: () => { this.held = null; this.change(this.value ^ (1n << BigInt(bit))); this.follow(cells[i]); } }, h("small", {}, width <= 16 ? 2 ** bit : bit), h("b")), { low: bit, high: bit }); });
    const digits = four.map((one) => span(h("button", { type: "button", class: "cut-digit", "aria-pressed": "false", onclick: (event) => this.hold(event.currentTarget) }, h("b")), one));
    const trios = three.map((one) => span(h("button", { type: "button", class: "cut-trio", "aria-pressed": "false", style: { "--n": one.high - one.low + 1 }, onclick: (event) => this.hold(event.currentTarget) }, h("small", { "aria-hidden": "true" }), h("b")), one));
    const bases = $("number-bases"); bases.dataset.bits = width; bases.style.setProperty("--cells", width); this.held = null;
    const quads = digits.map((digit, i) => h("div", { class: "cut-quad" }, digit, h("div", {}, cells.slice(i * 4, i * 4 + 4))));
    fill($("number-quads"), quads); fill($("number-trios"), trios); rove($("number-quads"), cells, digits); rove($("number-trios"), trios);
    this.made = { width, cells, digits, trios };
  },
  follow(part) {
    const low = Number(part?.dataset.low), high = Number(part?.dataset.high), bit = part && !part.matches(".cut-digit, .cut-trio"), bases = $("number-bases");
    for (const one of bases.querySelectorAll("[data-low]")) one.classList.toggle("is-lit", Boolean(part) && (one === part || (Number(one.dataset.low) <= high && Number(one.dataset.high) >= low && (bit || one.matches(".cut-cell, .cut-term")))));
    bases.classList.toggle("is-following", Boolean(part) && !bit);
    $("number-key").textContent = part ? (low === high && bit ? m.aboutBit(this.value, low) : part.about ?? "") : `Over each bit is ${Number($("number-width").value) <= 16 ? "what it is worth" : "its number, counted from the right"}. Press one to turn it over, or a digit to see the bits it is made of.`;
  },
  hold(part) { this.held = this.held === part ? null : part; for (const one of $("number-bases").querySelectorAll(".cut-digit, .cut-trio")) one.setAttribute("aria-pressed", String(one === this.held)); this.follow(this.held); }
});
{
  const bases = $("number-bases"), rest = () => number.follow(number.held?.isConnected ? number.held : null);
  bases.addEventListener("pointerover", (event) => { if (event.pointerType !== "mouse") return; const part = event.target.closest(PART); if (part && !part.classList.contains("is-more")) number.follow(part); else rest(); });
  bases.addEventListener("pointerleave", rest); bases.addEventListener("focusout", rest);
  bases.addEventListener("focusin", (event) => { if (event.target.matches(":focus-visible")) number.follow(event.target.closest(PART)); });
  // The same digits in the other base, or the same number when they mean nothing there.
  $("number-base").addEventListener("change", ({ target }) => { const digits = number.box.value.trim().replace(/^0[xbo]/i, ""); let same = true; try { m.readNumber(digits, target.value); } catch { same = false; } number.put(same ? `${{ hex: "0x", binary: "0b", octal: "0o", decimal: "" }[target.value]}${digits}` : FORM[target.value](m.numberForms(number.value, Number($("number-width").value)))); number.show(); });
  $("number-width").addEventListener("change", ({ target }) => { const wide = Number(target.value), least = m.widthFor(number.value); number.wide = Math.max(wide, least); number.show(); if (wide < least) fill(number.said, `${m.commas(number.value)} does not fit in ${wide} bits.`); });
}

/* ---------- text ---------- */
const MOST = 6; // bytes in the drawing: a whole number of threes
const text = new Tool("text", (v) => {
  const form = $("text-form").value, typed = v.box.value, bytes = m.readBytes(typed, form), f = m.textForms(bytes), like = form === "text" && m.looksLike(typed), hash = m.hashIn(typed), plain = f.text ?? "";
  fill(v.said, hash ? `This is as long as a ${hash} hash, and a hash cannot be turned back.` : like ? ["This looks like ", m.FORMS[like], ". ", see(`Read it as ${m.FORMS[like]}`, () => { $("text-form").value = like; v.show(); }), "."] : f.as === "utf-16" ? "It is UTF-16, the two-byte text that Windows and PowerShell use." : f.as === "data" ? "These bytes are not text." : "");
  const letters = m.lettersOf(bytes), called = ["At the start of a three", "One byte later", "Two bytes later"], spelt = m.spellings(bytes);
  fill($("text-tapes"), [0, 1, 2].map((lead) => {
    const { bits, sixes } = m.tape(bytes, lead, MOST);
    const tops = Array.from({ length: MOST }, (_, i) => { const one = letters[i - lead], byte = bytes[i - lead]; return h("i", { class: i < lead ? "is-lead" : byte === undefined ? "is-none" : "" }, byte === undefined ? "" : one.letter === " " ? "space" : one.from && one.letter && !/\s/.test(one.letter) ? one.letter : byte.toString(16).toUpperCase().padStart(2, "0")); });
    return h("li", {}, h("p", {}, called[lead]), h("div", { class: "cut-tape", "aria-hidden": "true", style: { "--bytes": MOST } }, h("div", { class: "cut-eights" }, tops), h("div", { class: "cut-tape-bits" }, bits.map((bit) => h("i", { class: bit === null ? "is-none" : "" }, bit === null ? "" : String(bit)))), h("div", { class: "cut-sixes" }, sixes.map((one) => h("i", { class: one.known ? "" : one.some ? "is-shared" : "is-none" }, one.letter)))), spelt[lead].length > 2 ? button(spelt[lead], "spelling", "cut-copy cut-spelling") : h("span", { class: "cut-spelling" }, "Too short to search for"));
  }));
  answers("text-sums", [form !== "text" && f.text !== null && ["Text", plain], ["Base64", f.base64 || "Nothing yet", f.base64], ["Hex", f.hex || "Nothing yet", f.hex], ["URL", f.url || "Nothing yet", f.url], f.powershell && ["PowerShell's Base64", f.powershell], plain && (m.isDefanged(plain) ? ["As a real link", m.refang(plain)] : m.hasLink(plain) && ["Safe to share", m.defang(plain)])]);
}, null);
text.opened = () => { $("text-form").value = "text"; };
$("text-form").addEventListener("change", () => text.show());

/* ---------- sizes ---------- */
const ruler = (bits, power, binary) => { const each = (binary ? 1024 : 1000) ** power * 8, many = Number(bits) / each, step = [1, 2, 2.5, 5, 10].map((n) => n * 10 ** Math.floor(Math.log10(many / 10))).find((n) => many / n <= 10.01) ?? many / 10, marks = []; for (let at = 0; at <= many + step * 1e-6; at += step) marks.push(at); return marks.map((at, i) => h("i", { style: { left: `${(at / many) * 100}%` }, class: i % 2 && marks.length > 7 ? "is-odd" : "" }, h("span", {}, m.commas(Number(at.toPrecision(4)))))); };
const size = new Tool("size", (v) => {
  const { bits, small: little, power } = m.readSize(v.box.value); fit($("size-speed")); if (!bits) throw new m.Misread("That is nothing at all. Try 1.5 GB.");
  const speed = m.readSpeed($("size-speed").value), f = m.sizeForms(bits); let at = Math.min(5, m.bestPower(bits, false)); if (at && bits < 2n * 1000n ** BigInt(at) * 8n) at--;
  fill(v.said, `takes ${m.inWords(Number(bits) / Number(speed.bits))}, if nothing else is using the line.${little ? ` Small letters were read as ${["", "kilo", "mega", "giga", "tera", "peta", "exa"][power]}bytes, not bits.` : ""}`);
  fill($("size-top"), ruler(bits, at, false)); fill($("size-low"), ruler(bits, at, true));
  fill($("size-maker"), h("b", {}, `${m.inUnits(bits, at, false, at ? 1 : 0)} ${m.unitName(at, false)}`), at ? " in thousands, as whoever made the disk counts" : ", either way, below a thousand"); fill($("size-windows"), at ? [h("b", {}, `${m.inUnits(bits, at, true, 1)} ${m.unitName(at, true)}`), ` in 1,024s, which Windows writes as ${m.unitName(at, false).toUpperCase()}`] : "");
  answers("size-sums", [["Bytes", f.bytes, f.bytes.replaceAll(",", "")], ["Bits", f.bits, f.bits.replaceAll(",", "")], ...f.rows.flatMap((r) => [[`In ${m.unitName(r.power, false)}`, r.thousand], [`In ${m.unitName(r.power, true)}`, r.binary]]).filter(([, value]) => value !== "0")]);
}, (v) => `${v.box.value}@${$("size-speed").value}`.replace(/\s+/g, ""));
size.open = (words) => { const [a, b] = words.split("@"); size.put(a); if (b) $("size-speed").value = b; size.show(true); };
$("size-speed").addEventListener("input", () => size.show());

/* ---------- dates ---------- */
const [START, END] = [1580, 2060], across = (year) => Math.max(0, Math.min(1, (year - START) / (END - START)));
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const shown = (moment, timeZone, more) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone, ...more }).format(new Date(Number(moment / 1_000_000n)));
const time = new Tool("time", (v) => {
  const read = m.readMoment(v.box.value, now(), v.clock), { moment } = read, clock = m.CLOCKS.find((one) => one.id === read.clock), others = read.could.filter((id) => id !== read.clock).map((id) => m.CLOCKS.find((one) => one.id === id));
  const here = shown(moment, zone) === shown(moment, "UTC") ? null : `, or ${shown(moment, zone, { weekday: undefined, timeZoneName: "short" })} where you are`;
  fill(v.said, "is ", h("b", {}, `${shown(moment, "UTC")} UTC`), here, clock ? `, if it is ${clock.name}. ` : read.zoned ? ". " : ". It gave no time zone, so this takes it as UTC. ", others.map((one) => ["As ", see(one.name, () => { v.clock = one.id; v.show(); }), ` it would be ${shown(m.readMoment(v.box.value, now(), one.id).moment, "UTC", { weekday: undefined, hour: undefined, minute: undefined, second: undefined })}. `]));
  const year = Number(m.iso(moment).slice(0, 4)) + Number(m.iso(moment).slice(5, 7)) / 12;
  fill($("time-clocks"), m.CLOCKS.map((c) => { const value = String(m.count(c, moment)), [a, b] = [across(c.year), across(year)].sort((p, q) => p - q); return h("li", { class: c.id === read.clock ? "is-read" : "" }, h("span", { class: "cut-clock" }, h("b", {}, c.name), ` ${c.where}`), button(value, c.name, "cut-copy"), h("span", { class: "cut-track", "aria-hidden": "true" }, h("i", { class: c.year < START ? "is-older" : "", style: { left: `${a * 100}%`, width: `${Math.max(0.4, (b - a) * 100)}%` } }), h("em", { class: across(c.year) > 0.5 ? "is-before" : "", style: across(c.year) > 0.5 ? { right: `${(1 - a) * 100}%` } : { left: `${a * 100}%` } }, c.year === 1 ? "from the year 1" : `from ${c.year}`))); }));
  const filetime = m.count(m.CLOCKS.find((c) => c.id === "filetime"), moment), gone = Number(now() - moment) / 1e9;
  answers("time-sums", [["ISO 8601", `${m.iso(moment).replace(" ", "T")}Z`], filetime >= 0n && ["FILETIME in hex", `0x${filetime.toString(16).toUpperCase().padStart(16, "0")}`], ["From now", Math.abs(gone) < 1 ? "Right now" : `${m.inWords(Math.abs(gone))} ${gone > 0 ? "ago" : "from now"}`]]);
}, (v) => v.box.value.trim().replace(/^(\d{4}-\d+-\d+) +(?=\d)/, "$1T"));
time.opened = () => { time.clock = ""; }; time.box.addEventListener("input", () => { time.clock = ""; time.show(); });
$("time-now").addEventListener("click", () => { time.open(m.iso(BigInt(Math.floor(Date.now() / 1000)) * 1_000_000_000n)); time.show(); });

/* ---------- permissions ---------- */
const mode = new Tool("mode", (v) => {
  const value = v.value = m.readMode(v.box.value), folder = $("mode-kind").value === "folder", letters = `${folder ? "d" : "-"}${m.writeMode(value)}`, digits = m.octal(value);
  fill(v.said, m.whoCan(value, folder));
  for (const one of document.querySelectorAll("[data-bit]")) one.setAttribute("aria-pressed", String(Boolean(value & Number(one.dataset.bit))));
  for (const one of document.querySelectorAll("[data-digit]")) one.textContent = String(value >> Number(one.dataset.digit) & 7);
  const can = (from, special, mark) => `${[..."rwx"].filter((_, i) => value & (from >> i)).join("")}${value & special ? mark : ""}`;
  answers("mode-sums", [["Digits", digits], ["As ls shows it", letters], ["To set it", `chmod ${digits} ${folder ? "folder" : "file"}`], ["In symbols", `u=${can(0o400, 0o4000, "s")},g=${can(0o40, 0o2000, "s")},o=${can(4)}${value & 0o1000 ? ",+t" : ""}`]]);
}, (v) => v.box.value.trim());
mode.opened = (words) => { if (/^[-dl]/.test(words.trim())) $("mode-kind").value = words.trim()[0] === "d" ? "folder" : "file"; };
mode.box.addEventListener("input", () => { if (mode.box.value.trim().length === 10) { mode.opened(mode.box.value); mode.show(); } });
$("mode-kind").addEventListener("change", () => mode.show());
for (const one of document.querySelectorAll("[data-bit]")) one.addEventListener("click", () => { mode.put(m.octal(mode.value ^ Number(one.dataset.bit))); mode.show(); });

export const tools = { number, text, size, time, mode };
for (const tool of Object.values(tools)) tool.show(true);
