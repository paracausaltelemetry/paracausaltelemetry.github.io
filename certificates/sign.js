// Certificates (/certificates/): signing, with real RSA keys. RSA is used here because
// opening the signature gives back the hash that was signed, so there is something to
// see. The sums are RFC 8017's. No page and no network, so the tests share it.
import { hex, letters } from "./der.js?v=ct13";
import { sha256 } from "./make.js?v=ct13";

const HOW = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const whole = (text) => BigInt(`0x${hex(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))}`);
export const newSeal = async () => { const pair = await crypto.subtle.generateKey({ ...HOW, modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1) }, true, ["sign", "verify"]); const { n, e } = await crypto.subtle.exportKey("jwk", pair.publicKey); return { secret: pair.privateKey, open: pair.publicKey, n: whole(n), e: whole(e) }; };
export const hashOf = (text) => sha256(letters(text));
export const stamp = async (text, key) => new Uint8Array(await crypto.subtle.sign(HOW, key.secret, letters(text)));
export const holds = (text, signature, key) => crypto.subtle.verify(HOW, key.open, signature, letters(text));

// The signature to the power of e, keeping only what is left over after dividing by n.
const power = (base, by, over) => { let out = 1n, b = base % over; for (let left = by; left; left >>= 1n) { if (left & 1n) out = out * b % over; b = b * b % over; } return out; };
// What a signature of this kind must open to: 0, 1, a row of 255s, a 0, then "SHA-256" and the hash.
const BEFORE = "3031300d060960864801650304020105000420";
export const unseal = (signature, key) => {
  const text = power(BigInt(`0x${hex(signature)}`), key.e, key.n).toString(16).padStart(signature.length * 2, "0"); const bytes = Uint8Array.from(text.match(/../g), (pair) => parseInt(pair, 16));
  return { bytes, fits: new RegExp(`^0001(ff){8,}00${BEFORE}[0-9a-f]{64}$`).test(text), hash: bytes.slice(-32) };
};
export const bitsOf = (bytes) => Array.from(bytes).flatMap((b) => Array.from({ length: 8 }, (_, i) => b >> (7 - i) & 1));
export const apart = (a, b) => { const other = bitsOf(b); return bitsOf(a).map((bit, i) => bit !== other[i]); };
// Changes one letter, somewhere near the middle, to the next one along.
export const nudge = (text) => { const spots = [...text].map((c, i) => (/[a-y0-8]/i.test(c) ? i : -1)).filter((i) => i >= 0); if (!spots.length) return `${text}.`; const at = spots[spots.length >> 1]; return text.slice(0, at) + String.fromCharCode(text.charCodeAt(at) + 1) + text.slice(at + 1); };
