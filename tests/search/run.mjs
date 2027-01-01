import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { commandItems, prepare, searchEntries, vocabularyOf } from "../../js/command-palette.js";

/*
 * The site-wide Ctrl+K search, run against the committed indexes: that the
 * right page comes first, that no section crowds out the rest, and that a
 * typing mistake still finds something. Run: node tests/search/run.mjs
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const INDEXES = ["writeups/search.json", "talks/index.json", "threat-actors/index.json", "links/index.json", "field-guides/index.json", "cpts/index.json", "observer/index.json", "breakpoint/index.json", "outbreaks/index.json", "space-desk/index.json", "internet-weather/index.json", "bitboard/index.json", "packets/index.json", "certificates/index.json", "quantum/index.json", "linux/index.json", "windows/index.json", "signing-in/index.json", "signals/index.json", "vms-and-containers/index.json", "active-directory/index.json", "dns/index.json", "cloud/index.json", "web-pages/index.json"];

let failures = 0;
let checks = 0;
const expect = (name, ok) => { checks += 1; if (!ok) { failures += 1; console.error(`  failed: ${name}`); } };

const entries = [...prepare(commandItems, 0), ...INDEXES.flatMap((path, i) => prepare(read(path).entries, i + 1))];
const known = vocabularyOf(entries);
const search = (query) => searchEntries(entries, query, known);
const top = (query) => search(query).items[0]?.href;

// The page each search is really after.
for (const [query, href] of [
  ["T1059", "/observer/?id=ref-windows-cmd-exe-and-batch-execution"], ["4688", "/observer/?id=evt-4688"], ["event 7045", "/observer/?id=evt-7045"], ["port 445", "/observer/?id=port-445"],
  ["Night shift", "/breakpoint/#py-01"], ["operation heatmap", "/activity/"], ["cpts", "/cpts/"], ["  Blue ", "/writeups/thm/red/thm-blue/"], ["bauxite", "/threat-actors/bauxite/"], ["splunk", "/field-guides/splunk/"], ["purdue model", "/field-guides/ics/#the-purdue-model"], ["ics", "/field-guides/ics/"],
  ["iloveyou", "/outbreaks/#iloveyou"], ["malware museum", "/outbreaks/"], ["outbreaks", "/outbreaks/"],
  ["space desk", "/space-desk/"], ["satellites", "/space-desk/"], ["luch", "/space-desk/#luch-5x"], ["ka-sat", "/space-desk/#ka-sat"],
  ["internet weather", "/internet-weather/"], ["outage", "/internet-weather/#outages"], ["attack map", "/internet-weather/"], ["route hijacks", "/internet-weather/#routes"], ["dshield", "/internet-weather/#scans"],
  ["bitboard", "/bitboard/"], ["subnet calculator", "/bitboard/#subnet"], ["subnet mask", "/bitboard/#subnet"], ["vlsm", "/bitboard/#split"], ["range to cidr", "/bitboard/#range"], ["epoch", "/bitboard/#time"], ["filetime", "/bitboard/#time"], ["chmod", "/bitboard/#mode"], ["binary", "/bitboard/#number"], ["url encoding", "/bitboard/#text"],
  ["packets", "/packets/"], ["encapsulation", "/packets/#labels"], ["osi model", "/packets/#labels"], ["packet decoder", "/packets/#read-own"], ["mtu", "/packets/#fit"], ["path mtu", "/packets/#fit"], ["tcp header", "/packets/#read-syn-tcp"], ["ipv4 header", "/packets/#read-http-ip"], ["client hello", "/packets/#read-hello-tls"], ["what does a vpn hide", "/packets/#read-vpn"], ["website fingerprinting", "/packets/"], ["what does https hide", "/packets/"], ["ethernet frame", "/packets/#read-http-ethernet"],
  ["certificates", "/certificates/"], ["pki", "/certificates/"], ["x509", "/certificates/"], ["revoked certificate", "/certificates/#figure"], ["ocsp", "/certificates/#ask"], ["crlite", "/certificates/#list"], ["47 days", "/certificates/#date"], ["expired certificate", "/certificates/#cost"], ["certificate outage", "/certificates/#cost"], ["certificate decoder", "/certificates/#read-own"], ["csr", "/certificates/#read-own"],
  ["quantum", "/quantum/"], ["qubit", "/quantum/"], ["qkd", "/quantum/#left-out"], ["shor", "/quantum/#figure"], ["grover", "/quantum/#rhythm"], ["q-day", "/quantum/#slips"], ["harvest now decrypt later", "/quantum/#kept"], ["x25519mlkem768", "/quantum/#kept"], ["ml-kem", "/quantum/#new"], ["pqc", "/quantum/#do"], ["post-quantum cryptography", "/quantum/#do"],
  ["linux", "/linux/"], ["inside linux", "/linux/"], ["daemons", "/linux/#running"], ["zombie process", "/linux/#running"], ["linux file system", "/linux/#files"], ["inode", "/linux/#files"], ["how linux logging works", "/linux/#logs"], ["linux commands", "/linux/#tools"],
  ["windows", "/windows/"], ["inside windows", "/windows/"], ["svchost", "/windows/#running"], ["session 0", "/windows/#running"], ["ntfs permissions", "/windows/#files"], ["trustedinstaller", "/windows/#files"], ["how windows logging works", "/windows/#logs"], ["windows commands", "/windows/#tools"],
  ["signing in", "/signing-in/"], ["passkey", "/signing-in/#follow-passkey"], ["webauthn", "/signing-in/#follow-passkey"], ["totp", "/signing-in/#follow-code"], ["aitm", "/signing-in/#follow-code-middle"], ["sign in with google", "/signing-in/#follow-other"], ["how kerberos works", "/signing-in/#follow-windows"], ["how ntlm works", "/signing-in/#follow-ntlm"], ["sim swap", "/signing-in/#stops"], ["stolen token", "/signing-in/#after"], ["jwt decoder", "/signing-in/#read-own"], ["cookie reader", "/signing-in/#read-cookie"],
  ["invisible signals", "/signals/"], ["radio spectrum", "/signals/"], ["gps jamming", "/signals/#gps-jammed"], ["gps spoofing", "/signals/#gps-faked"], ["1090 mhz", "/signals/#dial-aircraft"], ["ads-b decoder", "/signals/#read-place"], ["ais decoder", "/signals/#read-ship"], ["key fob", "/signals/#dial-keys"], ["imsi catcher", "/signals/#dial-phones"], ["badge cloning", "/signals/#dial-badge"], ["tetra", "/signals/#dial-tetra"], ["pocsag", "/signals/#dial-pagers"], ["uwb", "/signals/#dial-uwb"], ["random mac address", "/signals/#carry"], ["beacon frame", "/signals/#read-network"],
  ["containers", "/vms-and-containers/"], ["hypervisor", "/vms-and-containers/#vm"], ["virtual machine", "/vms-and-containers/"], ["gvisor", "/vms-and-containers/#side-guarded"], ["firecracker", "/vms-and-containers/#side-small"], ["wsl 2", "/vms-and-containers/#side-laptop"], ["extended page tables", "/vms-and-containers/#vm-reach"], ["seccomp", "/vms-and-containers/#container-docker"], ["cgroups", "/vms-and-containers/#container-docker"], ["privileged container", "/vms-and-containers/#container-privileged"], ["image layers", "/vms-and-containers/#image-written"], ["image digest", "/vms-and-containers/#image-written"], ["vm escape", "/vms-and-containers/#out"],
  ["active directory", "/active-directory/"], ["organisational unit", "/active-directory/#list"], ["machine account quota", "/active-directory/#list"], ["which group policy wins", "/active-directory/#rules-ws-0412"], ["block inheritance", "/active-directory/#rules-ws-0412"], ["domain password policy", "/active-directory/#rules-dc1-password"], ["ad replication", "/active-directory/#copies-leaver"], ["pdc emulator", "/active-directory/#copies-leaver"], ["rodc", "/active-directory/#copies-stolen"], ["security boundary", "/active-directory/#others"], ["attack path", "/active-directory/#way"], ["tier 0", "/active-directory/#way"],
  ["dns", "/dns/"], ["dns lookup", "/dns/"], ["root server", "/dns/#server-names"], ["glue record", "/dns/#server-names"], ["secondary dns", "/dns/#how-many"], ["dns hijacking", "/dns/"], ["lame delegation", "/dns/#hidden-faults"], ["mpic", "/dns/#tries"], ["dnssec", "/dns/#signatures"], ["rrsig", "/dns/#signatures"],
  ["cloud", "/cloud/"], ["the cloud", "/cloud/"], ["cloud security", "/cloud/"], ["iam policy explained", "/cloud/#live"], ["aws managed policies", "/cloud/#live"], ["policy drift", "/cloud/#live"], ["wildcard permissions", "/cloud/#the-star"], ["fail-safe defaults", "/cloud/#two-ways"], ["least privilege", "/cloud/#the-list"], ["policy size limit", "/cloud/#the-list"], ["notaction", "/cloud/#everything-except"], ["poweruseraccess", "/cloud/#everything-except"], ["iam privilege escalation", "/cloud/#reach"], ["data perimeter", "/cloud/#certain"], ["service control policy", "/cloud/#certain"], ["zelkova", "/cloud/#certain"],
  ["web page", "/web-pages/"], ["how a web page works", "/web-pages/"], ["browser security", "/web-pages/"], ["waterfall", "/web-pages/#load"], ["client side validation", "/web-pages/#checks"], ["same origin policy", "/web-pages/#sites"], ["cors", "/web-pages/#sites"], ["samesite cookie", "/web-pages/#sites"], ["clickjacking", "/web-pages/#sites"], ["subresource integrity", "/web-pages/#let"], ["magecart", "/web-pages/#let"], ["security headers", "/web-pages/#says"], ["content security policy", "/web-pages/#says"], ["csp", "/web-pages/#says"]
]) expect(`"${query}" finds ${href}, not ${top(query)}`, top(query) === href);

// Everything Observer and Breakpoint hold can be reached by its own name.
const everything = [...read("observer/index.json").entries, ...read("breakpoint/index.json").entries];
const lost = everything.filter((item) => !search(item.label).items.some((found) => found.label === item.label));
expect(`every reference and level is found by its name (not: ${lost.slice(0, 5).map((item) => item.label).join("; ")})`, !lost.length);
expect("every Observer entry is in the index", read("observer/index.json").entries.length === read("observer/data/catalog.json").entries.length);

// Typing mistakes: a letter missing, wrong, extra or swapped. Numbers are never guessed at.
for (const [typed, meant] of [["nmpa", "nmap"], ["mimkatz", "mimikatz"], ["kerberosting", "kerberoasting"], ["wireshrak", "wireshark"], ["pasword spraying", "password spraying"]]) {
  const { items, instead } = search(typed); expect(`"${typed}" shows "${meant}", not "${instead}"`, instead === meant && items.length > 0);
}
for (const query of ["99999", "t9999", "10.10.10.5", "zzzzqqqq"]) expect(`"${query}" finds nothing and is not changed`, !search(query).items.length && search(query).instead === null);
expect("a search that works is left as typed", ["nmap", "t1059", "persistence"].every((query) => search(query).instead === null));
expect("nothing is corrected before the indexes arrive", searchEntries(prepare(commandItems, 0), "nmpa").instead === null);

// One section never fills the list while others have something to show, and no page is listed twice.
for (const query of ["smb", "powershell", "persistence", "windows", "python"]) {
  const { items } = search(query); const sections = new Set(items.map((item) => item.href.split("/")[1])); const pages = new Set(items.map((item) => item.href));
  expect(`"${query}" shows several sections (${[...sections].join(", ")})`, items.length === 9 && sections.size >= 3 && pages.size === items.length);
}
expect("an empty search lists the site's own pages", search("").items.length === commandItems.length && commandItems.every((item) => item.href.startsWith("/")));

console.log(`Search: ${entries.length} entries, ${checks} checks, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
