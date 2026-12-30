// Signing in (/signing-in/): the real things that pass between you and a site: a salted
// hash, a code from an app, a passkey's signature and a signed token. All of them are made
// here, by the visitor's own browser, each time. No page and no network, so the tests share it.
const subtle = () => globalThis.crypto.subtle;
export const letters = (text) => new TextEncoder().encode(text);
export const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const url64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const un64 = (text) => { const clean = text.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, ""); if (!/^[A-Za-z0-9+/]*$/.test(clean) || clean.length % 4 === 1) throw new Error("Not base64"); return Uint8Array.from(atob(clean), (c) => c.charCodeAt(0)); };
export const sha256 = async (bytes) => new Uint8Array(await subtle().digest("SHA-256", bytes));

/* ---------- passwords and codes ---------- */
export const ROUNDS = 600000; // what OWASP asks of PBKDF2 with SHA-256
export const hashed = async (password, salt, rounds = ROUNDS) => { const key = await subtle().importKey("raw", letters(password), "PBKDF2", false, ["deriveBits"]); return new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256)); };
export const STEP = 30; // seconds that one code lasts
export const stepAt = (when) => Math.floor(when.getTime() / 1000 / STEP);
// RFC 4226 and RFC 6238: an HMAC of the number of half minutes since 1970, cut down to six digits.
export const codeAt = async (secret, when, digits = 6) => {
  const count = new Uint8Array(8); new DataView(count.buffer).setBigUint64(0, BigInt(stepAt(when))); const key = await subtle().importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]); const mac = new Uint8Array(await subtle().sign("HMAC", key, count)); const at = mac[19] & 15;
  return String((((mac[at] & 127) << 24) | (mac[at + 1] << 16) | (mac[at + 2] << 8) | mac[at + 3]) % 10 ** digits).padStart(digits, "0");
};

/* ---------- keys that sign ---------- */
const HOW = { name: "ECDSA", namedCurve: "P-256" }, BY = { name: "ECDSA", hash: "SHA-256" };
export const newKey = async () => { const pair = await subtle().generateKey(HOW, true, ["sign", "verify"]); return { secret: pair.privateKey, open: pair.publicKey, raw: new Uint8Array(await subtle().exportKey("raw", pair.publicKey)) }; };
export const sign = async (bytes, key) => new Uint8Array(await subtle().sign(BY, key.secret, bytes));
export const holds = (bytes, signature, key) => subtle().verify(BY, key.open, signature, bytes);

// A passkey belongs to a name. It may be used on that name and on anything that ends in it, over HTTPS, and nowhere else.
export const mayUse = (name, address) => { let url; try { url = new URL(address); } catch { return false; } return url.protocol === "https:" && (url.hostname === name || url.hostname.endsWith(`.${name}`)); };
// What a passkey signs (WebAuthn): the site's name, hashed, and what the browser says it is looking at.
export const answer = async (key, { name, origin, challenge }) => {
  if (!mayUse(name, origin)) return null; const says = JSON.stringify({ type: "webauthn.get", challenge: url64(challenge), origin, crossOrigin: false });
  const about = new Uint8Array(37); about.set(await sha256(letters(name))); about[32] = 0x05; // somebody was there, and unlocked it
  const all = new Uint8Array(69); all.set(about); all.set(await sha256(letters(says)), 37); return { says, about, signature: await sign(all, key) };
};
// And how the site checks it, with the public key it was given when the passkey was made.
export const accepts = async (reply, key, { name, origin, challenge }) => {
  const said = JSON.parse(reply.says); if (said.type !== "webauthn.get" || said.origin !== origin || said.challenge !== url64(challenge)) return false; if (hex(reply.about.slice(0, 32)) !== hex(await sha256(letters(name))) || !(reply.about[32] & 1)) return false;
  const all = new Uint8Array(69); all.set(reply.about); all.set(await sha256(letters(reply.says)), 37); return holds(all, reply.signature, key);
};

/* ---------- tokens ---------- */
export const token = async (claims, key, head = {}) => { const top = `${url64(letters(JSON.stringify({ alg: "ES256", typ: "JWT", ...head })))}.${url64(letters(JSON.stringify(claims)))}`; return `${top}.${head.alg === "none" ? "" : url64(await sign(letters(top), key))}`; };
export const tokenHolds = (text, key) => { const cut = text.lastIndexOf("."); return holds(letters(text.slice(0, cut)), un64(text.slice(cut + 1)), key); };

/* ---------- the made-up people and places ---------- */
export const SITE = { host: "mail.example.com", origin: "https://mail.example.com", passkeyFor: "example.com" }, FAKE = { host: "mail.example.net", origin: "https://mail.example.net" };
export const IDP = { host: "id.example.com", origin: "https://id.example.com" }, NOTES = { host: "notes.example.org", origin: "https://notes.example.org" }; export const WHO = "r.lopez", MAIL = "r.lopez@example.com", PASSWORD = "otter-piano-winter";

export const makeWorld = async (now = new Date(), { rounds = ROUNDS } = {}) => {
  const salt = random(16), secret = random(20), passkey = await newKey(), signer = await newKey(), seconds = Math.floor(now.getTime() / 1000), verifier = url64(random(32)), client = "notes-web", sub = url64(random(12));
  const claims = { iss: IDP.origin, sub, aud: client, exp: seconds + 3600, iat: seconds, auth_time: seconds, nonce: url64(random(12)), amr: ["pwd", "otp"], name: "R. Lopez", email: MAIL }; const kid = url64(random(6));
  return {
    now, salt, rounds, secret, passkey, signer, client, kid, hash: await hashed(PASSWORD, salt, rounds), code: await codeAt(secret, now), number: String(10 + (random(1)[0] % 90)), challenge: random(32), cookie: url64(random(32)), notesCookie: url64(random(32)), idCookie: url64(random(32)),
    nonce: hex(random(8)), once: url64(random(24)), state: url64(random(12)), verifier, puzzle: url64(await sha256(letters(verifier))), claims, idToken: await token(claims, signer, { kid }),
    accessToken: await token({ iss: IDP.origin, sub, aud: "https://api.example.com", azp: client, scp: "files.read profile", exp: seconds + 4500, nbf: seconds, iat: seconds, jti: url64(random(12)) }, signer, { kid, typ: "at+jwt" })
  };
};
