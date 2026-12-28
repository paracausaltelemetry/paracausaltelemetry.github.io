// Quantum (/quantum/): what a large quantum computer would break, what takes its place,
// how big that is, and how long there is. No page and no network, so the tests share it.

export const STATES = { broken: "Broken", fine: "Still fine", new: "Made for this" };
export const JOBS = [
  { job: "Agreeing a key", what: "So that two computers can start a private conversation.", old: "RSA, Diffie-Hellman and X25519", state: "broken", now: "ML-KEM", haste: "First. What is sent today can be recorded now and opened later." },
  { job: "Signing", what: "Certificates, updates, documents.", old: "RSA, ECDSA and Ed25519", state: "broken", now: "ML-DSA, or SLH-DSA", haste: "Before such a machine exists. Recording a signature today gains nobody anything, but a root that is meant to last for decades should not wait." },
  { job: "Locking the message itself", what: "Files, disks and web pages.", old: "AES, with a key of 128 bits or more", state: "fine", now: "Keep it", haste: "No change needed. A quantum computer can search for a key in fewer steps, but it is far too slow for that to matter." },
  { job: "Hashing", what: "Fingerprints of files, and part of every signature.", old: "SHA-256", state: "fine", now: "Keep it", haste: "No change needed." }
];
// Bytes sent for one of each: a key to share and what comes back, or a public key and a signature.
export const SIZES = [
  { id: "x25519", job: "Agreeing a key", name: "X25519", parts: [32, 32], state: "broken" }, { id: "mlkem", job: "Agreeing a key", name: "ML-KEM-768", parts: [1184, 1088], state: "new" },
  { id: "ecdsa", job: "Signing", name: "ECDSA, P-256", parts: [64, 64], state: "broken" }, { id: "rsa", job: "Signing", name: "RSA, 2,048 bits", parts: [256, 256], state: "broken" }, { id: "mldsa", job: "Signing", name: "ML-DSA-44", parts: [1312, 2420], state: "new" }, { id: "slh", job: "Signing", name: "SLH-DSA-128s", parts: [32, 7856], state: "new" }
];
// How many physical qubits it is thought to need, by the paper that said so. Each is "fewer than".
export const ESTIMATES = [
  { when: "2019", who: "Gidney and Ekerå", need: 20e6, time: "in 8 hours", href: "https://arxiv.org/abs/1905.09749" }, { when: "May 2025", who: "Gidney", need: 1e6, time: "in under a week", href: "https://arxiv.org/abs/2505.15917" }, { when: "February 2026", who: "Webster and others", need: 1e5, time: "with a newer way of correcting mistakes", href: "https://arxiv.org/abs/2602.11457" }
];
// The most atoms anybody has held still at once, each one able to be a qubit. That is not yet a computer.
export const LARGEST = { when: "June 2026", have: 11000, href: "https://arxiv.org/abs/2606.02715" };

// The dates that the UK's National Cyber Security Centre asks everybody to work to.
export const DATES = [[2028, "Know what you have, and have a plan"], [2031, "The most important things changed over"], [2035, "All of it changed over"]];
// What is sent until you have changed can be recorded, and has to stay secret for as long again.
export const exposed = ({ year, change, secret }) => ({ from: year, safe: year + change, until: year + change + secret });
const years = (n) => `${n} year${n === 1 ? "" : "s"}`;
export const tellExposed = (one) => { const { safe, until } = exposed(one); return `Somebody can record what you send until ${safe}, when you have changed over. The last of it has to stay secret for ${years(one.secret)} after that. So any machine that can break it before ${until} is too early for you. Nobody knows when one will be built.`; };
