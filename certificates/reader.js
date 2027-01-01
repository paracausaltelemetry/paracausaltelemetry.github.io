// Certificates' reader: takes one apart, field by field. The reading and the words are in read.js, and
// this only draws. What is pasted stays in this browser and out of the address.
import { Misread, colons, day, describe, fate, listed, notices, open, plural, signedBy, unpaste } from "./read.js?v=ct16";

export const $ = (id) => document.getElementById(id);
export const h = (tag, props = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value === undefined || value === false) continue; else if (key === "class") node.className = value; else if (key.startsWith("on")) node.addEventListener(key.slice(2), value); else node.setAttribute(key, value === true ? "" : value);
  node.append(...inside.flat(3).filter((one) => one !== null && one !== undefined && one !== false)); return node;
};

let latest = 0; // reading takes a moment, and only the last one asked for is shown
async function show(c, above) {
  const turn = latest += 1;
  const now = new Date(), cert = c.kind === "certificate"; let print = ""; try { print = colons(new Uint8Array(await crypto.subtle.digest("SHA-256", c.bytes))); } catch { /* only on a page without https */ }
  const joined = above ? await signedBy(c, above) : null;
  if (turn !== latest) return;
  const row = (field) => h("details", {}, h("summary", {}, h("span", {}, field.name), h("span", {}, field.value)), h("p", {}, field.about), field.value.length > 60 ? h("code", {}, field.value) : null);
  $("read-out").replaceChildren(...[
    h("p", { class: "lapse-who" }, h("b", {}, c.ca || !c.names.length ? c.name : listed(c.names.length > 6 ? [...c.names.slice(0, 5), plural(c.names.length - 5, "more name")] : c.names)), cert ? ` vouched for by ${c.selfmade ? "itself" : c.issuer}, from ${day(c.from)} to ${day(c.to)}.` : ", a request that no authority has signed yet."),
    cert && !c.ca ? h("p", {}, fate(c, now)) : null,
    ...notices(c, now).map((one) => h("p", { class: one.watch ? "is-watch" : "" }, one.text)),
    joined === null ? null : h("p", {}, joined ? "The next one you pasted did sign it." : "The next one you pasted did not sign it."),
    h("div", { class: "lapse-fields" }, describe(c).flatMap((part) => part.fields).map(row), print ? row({ name: "SHA-256 fingerprint", value: print, about: "A hash of the whole file. It is not written inside. Two copies with the same one are the same certificate." }) : null)
  ].filter(Boolean));
}
export function reader() {
  const box = $("read-text"), which = $("read-which"), note = (text) => { $("read-note").textContent = text; $("read-note").hidden = !text; $("read-out").classList.toggle("is-stuck", Boolean(text)); };
  const own = () => { if (!box.value.trim()) { note("Paste a certificate to begin. It usually starts with -----BEGIN CERTIFICATE-----."); return; } try { const all = unpaste(box.value).map(open); note(""); void show(all[0], all[1]); } catch (error) { if (!(error instanceof Misread)) throw error; note(error.message); } };
  const example = async () => { try { const got = await fetch(new URL("slipped.pem?v=ct16", import.meta.url)); if (!got.ok) throw new Error("no answer"); const text = await got.text(); if (which.value === "own") return; note(""); await show(open(unpaste(text)[0])); } catch { if (which.value !== "own") note("The example did not arrive. You can still paste one."); } };
  const turn = () => { const mine = which.value === "own"; $("read-paste").hidden = !mine; if (mine) { own(); box.focus(); } else void example(); };
  which.addEventListener("change", turn); box.addEventListener("input", own); if (location.hash === "#read-own") which.value = "own"; if (which.value === "own") { $("read-paste").hidden = false; own(); } else void example();
}
