import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex, search, findById } from "../../js/observer/search.js?v=ow26";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dataRoot = resolve(ROOT, "observer", "data");
const catalogDocument = JSON.parse(readFileSync(resolve(dataRoot, "catalog.json"), "utf8"));
const catalogue = catalogDocument.entries;
const index = buildIndex(catalogue);
const shardFiles = readdirSync(resolve(dataRoot, "shards")).filter((file) => file.endsWith(".json"));
const shardDocuments = shardFiles.map((file) => JSON.parse(readFileSync(resolve(dataRoot, "shards", file), "utf8")));
const full = shardDocuments.flatMap((document) => document.entries);

let passed = 0;
const failures = [];
const test = (name, fn) => { try { fn(); passed += 1; } catch (error) { failures.push({ name, message: error.message }); } };
const assert = (condition, message = "assertion failed") => { if (!condition) throw new Error(message); };
const results = (query, options = {}) => search(index, query, { limit: 12, ...options }).results.map((hit) => hit.entry);
const ids = (query) => results(query).map((entry) => entry.id);

test("catalogue publishes schema v5 with contextual implementations and the expected record counts", () => {
  assert(catalogDocument.schemaVersion === 5, `expected schema v5, got ${catalogDocument.schemaVersion}`);
  assert(catalogue.length === 707, `expected 707 entries, got ${catalogue.length}`);
  assert(new Set(catalogue.map((entry) => entry.id)).size === catalogue.length, "duplicate catalogue id");
  assert(catalogue.every((entry) => entry.section && Array.isArray(entry.platforms) && entry.identifiers), "structured fields missing");
  const expected = { services: 83, ports: 247, attacks: 137, artefacts: 51, "tool-hunting": 1, operational: 188 };
  for (const [section, count] of Object.entries(expected)) {
    assert(catalogue.filter((entry) => entry.section === section).length === count, `${section} count mismatch`);
  }
});

test("shards resolve every catalogue record exactly once", () => {
  assert(shardDocuments.every((document) => document.schemaVersion === 5), "a shard is not schema v5");
  assert(full.length === catalogue.length, `catalogue ${catalogue.length}, shards ${full.length}`);
  assert(new Set(full.map((entry) => entry.id)).size === full.length, "duplicate shard id");
  for (const meta of catalogue) assert(findById(full, meta.id), `missing ${meta.id}`);
});

const exactFixtures = [
  ["PsExec", "ref-windows-psexec"],
  ["psexce", "ref-windows-psexec"],
  ["Evil Maid attack", "attack-evil-maid"],
  ["NTDS.dit", "artefact-ntds-dit"],
  ["NTTDS.dit", "artefact-ntds-dit"],
  ["/etc/shadow", "artefact-etc-shadow"],
  ["49152-65535", "port-49152-65535"],
  ["BGP", "service-bgp"],
  ["Kerberos", "service-kerberos"],
  ["4625", "evt-4625"],
  ["T1110", "attack-brute-force-and-password-guessing"],
  ["T1003", "attack-lsass-credential-dumping"],
  ["T1059", "ref-windows-cmd-exe-and-batch-execution"],
  ["T1078", "tech-t1078"],
  ["valid accounts", "tech-t1078"],
  ["T1027", "tech-t1027"],
  ["T1546.008", "reg-ifeo"],
  ["sticky keys", "reg-ifeo"],
  ["bitsadmin", "persist-bits"],
  ["prefetch", "art-prefetch"],
  ["shimcache", "art-shimcache"],
  ["SRUDB", "art-srum"],
  ["jump lists", "art-lnk-jumplists"],
  ["ShellBags", "art-shellbags"],
  ["UserAssist", "art-userassist"],
  ["Userinit", "reg-winlogon"],
  ["AppInit_DLLs", "reg-appinit"],
  ["procmon", "ref-windows-process-monitor"],
  ["Process Explorer", "ref-windows-process-explorer"],
  ["autorunsc", "ref-windows-autoruns-and-autorunsc"],
  ["KQL", "ref-detection-hunting-kql-for-detection-and-hunting"],
  ["Splunk", "ref-detection-hunting-splunk-spl-for-detection-and-hunting"],
  ["Sigma", "ref-detection-hunting-sigma-rules"],
  ["Sysmon", "ref-windows-sysmon-architecture-configuration-and-event-model"],
  ["auditpol", "ref-windows-windows-event-logs-and-audit-policy"],
  ["Shadow Credentials", "attack-shadow-credentials"],
  ["Terraform state", "artefact-terraform-state-files"],
  ["AWS IMDS", "service-aws-ec2-instance-metadata-service"],
  ["PST", "artefact-pst-ost-and-mbox-email-stores"],
  ["JWT", "attack-jwt-forgery-and-algorithm-confusion"],
  ["/var/www/html", "service-http"],
  ["Cobalt Strike", "tool-hunt-cobalt-strike"],
  ["CS Beacon", "tool-hunt-cobalt-strike"],
  ["802.1X RADIUS", "service-radius"],
  ["SMB session setup", "service-smb"],
  ["Winlogon LSASS", "attack-lsass-credential-dumping"],
  ["Mimikatz", "attack-lsass-credential-dumping"],
  ["Rubeus", "attack-kerberoasting"],
  ["Impacket psexec", "attack-windows-service-execution"],
  ["Responder", "attack-llmnr-nbt-ns-poisoning"],
  ["sqlmap", "attack-sql-injection"],
  ["Evilginx", "attack-adversary-in-the-middle-phishing-and-cookie-theft"],
  ["Pacu", "attack-cloud-iam-policy-abuse"],
  ["sc.exe", "attack-windows-service-execution"],
  ["sudo abuse", "attack-sudo-abuse"],
  ["NOPASSWD", "attack-sudo-abuse"],
  ["Linux privilege escalation", "attack-sudo-abuse"],
  ["Mac infostealer", "attack-mac-password-stealers"],
  ["fake password window", "attack-mac-password-stealers"],
  ["PamStealer", "attack-mac-password-stealers"],
  ["T1548.001", "attack-setuid-file-abuse"],
  ["SUID", "attack-setuid-file-abuse"],
  ["T1014", "attack-kernel-module-rootkit"],
  ["Linux rootkit", "attack-kernel-module-rootkit"],
  ["tainted kernel", "attack-kernel-module-rootkit"],
  ["T1685.006", "attack-linux-log-tampering"],
  ["wtmp", "attack-linux-log-tampering"],
  ["T1543.002", "attack-rogue-systemd-service"],
  ["systemd persistence", "attack-rogue-systemd-service"],
  ["T1546.004", "attack-shell-startup-file-persistence"],
  [".bashrc", "attack-shell-startup-file-persistence"],
  ["T1574.006", "attack-ld-preload-library-hijacking"],
  ["LD_PRELOAD", "attack-ld-preload-library-hijacking"],
  ["perfctl", "attack-ld-preload-library-hijacking"],
  ["T1553.001", "attack-gatekeeper-bypass"],
  ["Gatekeeper", "attack-gatekeeper-bypass"],
  ["T1548.006", "attack-mac-privacy-permission-abuse"],
  ["TCC", "attack-mac-privacy-permission-abuse"],
  ["Full Disk Access", "attack-mac-privacy-permission-abuse"],
  ["T1547.015", "attack-mac-login-item-persistence"],
  ["login item", "attack-mac-login-item-persistence"],
  ["T1546.016", "attack-fake-mac-installers"],
  ["fake Mac app", "attack-fake-mac-installers"],
  ["MacSync", "attack-mac-password-stealers"],
  ["T1566", "attack-phishing"],
  ["T1003.006", "attack-dcsync"],
  ["audit.log", "ref-linux-auditd-and-linux-auditing"],
  ["journalctl", "ref-linux-journalctl-and-linux-logging"],
  ["kworker", "ref-linux-linux-process-utilities-ps-top-and-lsof"],
  ["WMIC", "ref-windows-wmi-and-wmic"],
  ["Wireshark", "ref-network-telemetry-packet-capture-and-wireshark"],
  ["conn.log", "ref-network-telemetry-zeek"],
  ["TCP_DENIED", "ref-network-telemetry-proxy-and-secure-web-gateway-logs"],
  ["SigninLogs", "ref-cloud-saas-email-microsoft-365-and-entra-telemetry"],
  ["AzureActivity", "ref-cloud-saas-email-azure-logging-and-defender-for-cloud"],
  ["CreateServiceAccountKey", "ref-cloud-saas-email-google-cloud-audit-logs"],
  ["GitHub Actions", "ref-containers-devsecops-ci-cd-pipeline-telemetry"],
  ["YARA", "ref-detection-hunting-yara-rules"]
];
for (const [query, expected] of exactFixtures) {
  test(`ranking leads with ${expected} for ${query}`, () => assert(ids(query)[0] === expected, `${ids(query)[0]} ranked first`));
}

test("numeric port lookup leads with the port and its service", () => {
  const ranked = ids("22");
  assert(ranked[0] === "port-22", `expected port-22 first, got ${ranked[0]}`);
  assert(ranked[1] === "service-ssh", `expected service-ssh second, got ${ranked[1]}`);
});

test("expanded identifiers lead with the intended paired resources", () => {
  const kafka = ids("9092");
  assert(kafka[0] === "port-9092", "expected port-9092 first, got " + kafka[0]);
  assert(kafka[1] === "service-apache-kafka", "expected Kafka second, got " + kafka[1]);
  const secrets = ids("Kubernetes Secrets");
  assert(secrets[0] === "artefact-kubernetes-secrets-objects", "expected Kubernetes Secrets artefact first, got " + secrets[0]);
  assert(secrets[1] === "attack-kubernetes-secrets-theft", "expected Kubernetes Secrets theft second, got " + secrets[1]);
  const profinet = ids("PROFINET");
  assert(profinet[0] === "service-profinet", "expected PROFINET service first, got " + profinet[0]);
  assert(profinet[1] === "port-34962-34964", "expected PROFINET range second, got " + profinet[1]);
});

test("section and platform projections support Observer filters", () => {
  const services = catalogue.filter((entry) => entry.section === "services");
  const windows = catalogue.filter((entry) => entry.platforms.includes("windows"));
  assert(services.length === 83, "service filter count mismatch");
  assert(windows.length > 30, "Windows platform coverage too small");
  assert(services.some((entry) => entry.id === "service-ssh"), "SSH missing from services");
});

test("typed library relationships resolve", () => {
  const ids = new Set(full.map((entry) => entry.id));
  for (const entry of full) {
    for (const values of Object.values(entry.relationships || {})) {
      for (const related of values) assert(ids.has(related.id), `${entry.id}: broken relationship ${related.id}`);
    }
  }
});

test("no catalogue entry links out to a retired section", () => {
  const serialised = JSON.stringify(catalogDocument) + JSON.stringify(shardDocuments);
  assert(!serialised.includes("/blue-team/"), "a catalogue entry still links into the retired Blue Team tree");
});

test("every library result carries visible location guidance", () => {
  for (const entry of full.filter((item) => ["services", "ports", "attacks", "artefacts"].includes(item.section))) {
    assert(entry.locationGuide?.items?.length, `${entry.id}: missing location items`);
    assert(entry.identifiers?.paths?.length, `${entry.id}: missing searchable location identifiers`);
  }
});

test("Cobalt Strike field guide connects to related evidence", () => {
  const guide = findById(full, "tool-hunt-cobalt-strike");
  assert(guide, "Cobalt Strike field guide missing");
  const related = new Set((guide.relationships?.learn || []).map((entry) => entry.id));
  for (const id of ["attack-c2-beaconing", "attack-process-injection", "service-http", "service-dns"]) {
    assert(related.has(id), `Cobalt Strike missing ${id}`);
  }
});

test("PsExec exposes its related attack articles", () => {
  const psexec = findById(full, "ref-windows-psexec");
  const related = new Set((psexec.relationships?.attacks || []).map((entry) => entry.id));
  for (const id of ["attack-windows-service-execution", "attack-smb-and-admin-share-lateral-movement", "attack-pass-the-hash"]) {
    assert(related.has(id), `PsExec missing ${id}`);
  }
});

const portEntries = full.filter((entry) => entry.kind === "port");

test("every port page says something of its own", () => {
  const seen = new Map();
  for (const entry of portEntries) {
    for (const line of [entry.summary, entry.significance, entry.caveats, ...entry.triage]) {
      assert(line?.length > 20, `${entry.id}: a line is missing or too short`);
      const owner = seen.get(line);
      assert(!owner || owner === entry.id, `${entry.id} and ${owner} share "${line}"`);
      seen.set(line, entry.id);
    }
    assert(entry.triage.length === 3, `${entry.id}: needs three checks`);
    assert(!/[\u2013\u2014]/.test(JSON.stringify(entry)), `${entry.id}: has a long dash`);
  }
});

test("every port page names a source and a current technique", () => {
  for (const entry of portEntries) {
    assert(entry.sources.length && entry.sources.every((source) => source.label && source.url.startsWith("https://")), `${entry.id}: needs a source`);
    assert(entry.attack.length, `${entry.id}: needs an ATT&CK technique`);
  }
});

test("a port is found by its number, inside a short range too", () => {
  for (const port of ["23", "9100", "11434", "20256", "34980", "54321"]) assert(ids(port)[0] === `port-${port}`, `${port} gave ${ids(port)[0]}`);
  assert(ids("5007")[0] === "port-5006-5007", `5007 gave ${ids("5007")[0]}`);
  assert(ids("1090")[0] === "port-1089-1091", `1090 gave ${ids("1090")[0]}`);
});

test("every port Internet weather can name has a page", () => {
  const { ports } = JSON.parse(readFileSync(resolve(ROOT, "internet-weather", "content", "ports.json"), "utf8"));
  const known = new Set(portEntries.flatMap((entry) => entry.identifiers.ports));
  const missing = Object.keys(ports).filter((port) => !known.has(port));
  assert(!missing.length, `no page for ${missing.join(", ")}`);
});

test("a link to a port uses the port's own title", () => {
  const titles = new Map(portEntries.map((entry) => [entry.id, entry.title]));
  for (const entry of full) for (const link of Object.values(entry.relationships || {}).flat()) {
    if (titles.has(link.id)) assert(link.title === titles.get(link.id), `${entry.id} calls ${link.id} "${link.title}"`);
  }
});

const { techniques } = JSON.parse(readFileSync(resolve(ROOT, "data", "attack.json"), "utf8"));

test("no Observer page shows raw link code", () => {
  for (const entry of full) assert(!/\]\(https?:/.test(JSON.stringify([entry.summary, entry.significance, entry.triage, entry.caveats, entry.stop])), `${entry.id}: has a markdown link in its text`);
});

test("every rewritten page says something of its own", () => {
  // Tools and logs written in observer/content/references show one of three things.
  const references = full.filter((entry) => entry.section === "operational" && !["event", "sysmon"].includes(entry.kind));
  assert(references.length === 64, `expected 64 tool, log, registry, trace and technique pages, got ${references.length}`);
  for (const entry of references) {
    assert([entry.walk, entry.inside, entry.record].filter(Boolean).length === 1, `${entry.id}: has no sample to read`);
    assert(entry.examples?.length && entry.examples.every((example) => example.type && example.label && example.code), `${entry.id}: has no commands`);
    assert(entry.sources.length, `${entry.id}: needs a source`);
    for (const field of entry.record?.fields || []) assert(field.note, `${entry.id}: ${field.name} is not explained`);
  }
  const rewritten = full.filter((entry) => entry.walk || entry.inside || references.includes(entry));
  for (const entry of full) {
    if (entry.kind === "attack" || entry.kind === "service") assert(entry.walk, `${entry.id}: has no walk-through`);
    if (entry.section === "artefacts") assert(entry.inside && entry.opened, `${entry.id}: does not show what is inside`);
  }
  const seen = new Map();
  for (const entry of rewritten) {
    for (const line of [entry.summary, entry.significance, ...[entry.caveats].flat(), ...entry.triage, ...entry.stop, ...(entry.walk?.steps || entry.inside?.parts || []).map((part) => part.text)]) {
      const owner = seen.get(line);
      assert(!owner || owner === entry.id, `${entry.id} and ${owner} share "${line}"`);
      seen.set(line, entry.id);
    }
    assert(!/[\u2013\u2014]/.test(JSON.stringify([entry.walk, entry.inside, entry.opened, entry.record])), `${entry.id}: has a long dash`);
    for (const step of entry.walk?.steps || []) assert(entry.walk.places[step.from] && entry.walk.places[step.to] && Boolean(step.log) !== Boolean(step.quiet), `${entry.id}: "${step.label}" is not finished`);
  }
});

const events = full.filter((entry) => ["event", "sysmon"].includes(entry.kind));

test("every event page shows a record, and says something of its own", () => {
  const seen = new Map();
  for (const entry of events) {
    assert(entry.record, `${entry.id}: does not show the record`);
    const { fields } = entry.record;
    assert(fields.length || entry.record.then, `${entry.id}: the record is empty`);
    for (const line of [entry.summary, entry.significance, entry.caveats, ...entry.triage]) {
      assert(line?.length > 20, `${entry.id}: a line is missing or too short`);
      const owner = seen.get(line);
      assert(!owner || owner === entry.id, `${entry.id} and ${owner} share "${line}"`);
      seen.set(line, entry.id);
    }
    assert(entry.triage.length === 3, `${entry.id}: needs three checks`);
    assert(entry.sources.length, `${entry.id}: needs a source`);
    assert(!/[\u2013\u2014]/.test(JSON.stringify(entry)), `${entry.id}: has a long dash`);
    for (const field of fields) assert(field.note, `${entry.id}: ${field.name} is not explained`);
  }
});

test("an event is found by its number", () => {
  for (const number of ["4624", "4688", "4720", "4768", "4776", "5136", "4104", "7045", "4698", "1102", "1116"]) assert(ids(number)[0].endsWith(`-${number}`), `${number} gave ${ids(number)[0]}`);
  for (const number of [1, 3, 10, 22, 25]) assert(ids(`Sysmon ${number}`)[0] === `sysmon-${number}`, `Sysmon ${number} gave ${ids(`Sysmon ${number}`)[0]}`);
});

test("a Sentinel query only names columns that SecurityEvent has", () => {
  for (const entry of full) for (const { type, code } of entry.examples || []) {
    if (type === "kql" && /^SecurityEvent/.test(code)) assert(!/TicketEncryptionType\s*(==|in\b)/.test(code), `${entry.id}: read TicketEncryptionType from EventData first`);
  }
});

test("ATT&CK techniques in Observer are current and carry MITRE's name", () => {
  for (const entry of full) for (const { id, name, url } of entry.attack || []) {
    assert(techniques[id], `${entry.id}: ${id} is not a current ATT&CK number`);
    const parent = id.includes(".") ? `${techniques[id.split(".")[0]][0]}: ` : "";
    assert(name === parent + techniques[id][0], `${entry.id}: ${id} should be "${parent}${techniques[id][0]}", not "${name}"`);
    assert(url === `https://attack.mitre.org/techniques/${id.replace(".", "/")}/`, `${entry.id}: ${id} has the wrong address`);
  }
});

test("ATT&CK numbers elsewhere on the site are current", () => {
  const files = (folder) => readdirSync(resolve(ROOT, folder), { withFileTypes: true }).flatMap((item) => item.isDirectory() ? files(`${folder}/${item.name}`) : [`${folder}/${item.name}`]);
  for (const file of ["threat-actors/content", "cpts/content", "field-guides/content", "breakpoint/content"].flatMap(files).filter((name) => /\.(json|md)$/.test(name))) {
    for (const id of readFileSync(resolve(ROOT, file), "utf8").match(/\bT[01]\d{3}(?:\.\d{3})?\b/g) || []) assert(techniques[id], `${file}: ${id} is not a current ATT&CK number`);
  }
});

test("the address of a page that was folded into another one still works", () => {
  const former = catalogue.flatMap((entry) => (entry.former || []).map((old) => [old, entry.id]));
  assert(former.length === 27 && new Set(former.map(([old]) => old)).size === 27, `expected 27 old addresses, got ${former.length}`);
  for (const [old] of former) assert(!findById(full, old), `${old} is still a page`);
  const text = JSON.stringify(full.map((entry) => entry.relationships || {}));
  for (const [old] of former) assert(!text.includes(`"${old}"`), `a page still links to ${old}`);
});

test("a replaced ATT&CK number still finds its page", () => {
  for (const [old, page] of [["T1562.001", "attack-log-clearing-and-defence-impairment"], ["T1070.001", "attack-log-clearing-and-defence-impairment"]]) assert(ids(old)[0] === page, `${old} gave ${ids(old)[0]}`);
});

console.log(`\nObserver platform tests: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.error(`  FAIL ${failure.name}\n       ${failure.message}`);
if (failures.length) process.exit(1);
