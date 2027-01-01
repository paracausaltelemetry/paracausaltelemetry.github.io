import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ACTS, PARTS } from "../vms-and-containers/guest.js";
import { CHANGES } from "../vms-and-containers/image.js";
import { ENDS, GROUPS, HOMES, REAL, ROADS, outcome } from "../vms-and-containers/out.js";
import { WAYS } from "../vms-and-containers/stacks.js";
import { PRESETS, verdict } from "../vms-and-containers/walls.js";
import { renderFooter, renderHeader } from "./lib/site-shell.mjs";
import { SHARE_IMAGE } from "./lib/share-image.mjs";

/*
 * VMs and containers (/vms-and-containers/): what stands between two apps on one computer.
 * Eight ways to keep them apart, what happens in a virtual machine, the eight walls that make
 * a container, an image built for real in the browser, and which way out works. stacks.js,
 * guest.js, walls.js, image.js and out.js hold the rules and the words: none of them has a
 * page, so the tests can check them. containers-page.js draws. This writes
 * vms-and-containers/index.html and index.json, the Ctrl+K entries. Run
 * `node scripts/build-vms-and-containers.mjs`; CI runs it with --check and fails if the
 * committed output is stale.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://paracausaltelemetry.com", PATH = "/vms-and-containers/";
const V = "vc10"; // the page's scripts name it too

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Must stay byte-identical to the other pages' inline theme script: the CSP allows it by hash.
const themeScript = /const themeScript = `(.+)`;/.exec(readFileSync(resolve(ROOT, "scripts/build-signing-in.mjs"), "utf8"))[1].replaceAll("\\\\", "\\");

const TABS = [["side", "Side by side"], ["vm", "In a VM"], ["container", "In a container"], ["image", "In an image"], ["out", "Getting out"]];

/* ---------- parts ---------- */
const view = (id, title, inside) => `<section class="vc-view" data-view="${id}" aria-labelledby="vc-title-${id}" hidden>
            <h2 class="visually-hidden" id="vc-title-${id}">${title}</h2>
            ${inside}
          </section>`;
const BANDS = [["vm", "What the shop's VM sees"], ["mid", "The hypervisor"], ["real", "The real computer"]];
const SQUARES = { vm: "pages", mid: "table", real: "real" };
const cell = (row, one) => `<div class="vc-cell" data-cell="${row}-${one.id}"><h4>${one.name}</h4><p${row === "real" && one.id === "disk" ? ' data-part="files"' : ""}>${one[row]}</p>${one.id === "memory" ? `<div class="vc-squares" data-part="${SQUARES[row]}" aria-hidden="true"></div>` : ""}</div>`;

const VIEWS = [
  view("side", "Side by side", `<div class="vc-choices" data-part="ways"></div>
            <div class="vc-side">
              <div>
                <div class="vc-stack" data-part="stack"><svg data-part="lines" aria-hidden="true"></svg></div>
                <p class="vc-layer" data-part="layer" role="status"></p>
              </div>
              <div>
                <h3 class="vc-title" data-part="name">${WAYS[1].name}</h3>
                <p class="vc-what" data-part="what"></p>
                <dl class="vc-facts" data-part="facts"></dl>
              </div>
            </div>`),
  view("vm", "In a VM", `<div class="vc-guest">
              <div class="vc-list"><h3>What does the VM do?</h3><div data-part="acts" role="group" aria-label="What the VM does"></div></div>
              <div class="vc-drawing" data-part="drawing">
                <svg data-part="lines" aria-hidden="true"></svg>
                ${BANDS.map(([row, name]) => `<div class="vc-band is-${row}"><h3>${name}</h3><div>${PARTS.map((one) => cell(row, one)).join("")}</div></div>`).join("\n                ")}
                <div class="vc-other" data-part="payroll"><b>Payroll's VM</b></div>
                <ul class="vc-key"><li class="is-shop">The shop's</li><li class="is-payroll">Payroll's</li><li class="is-hypervisor">The hypervisor's</li><li class="is-free">Nobody's</li></ul>
              </div>
              <div class="vc-story" aria-live="polite">
                <div>
                  <p class="vc-stops" data-part="stops"></p>
                  <h3 class="vc-title" data-part="title">${ACTS[1].title}</h3>
                  <ol class="vc-steps" data-part="steps"></ol>
                </div>
                <div>
                  <div class="vc-try" data-part="try" hidden><label for="vc-number">The number they write<b data-part="told"></b></label><input type="range" id="vc-number" data-part="number" min="0" max="15" step="1" value="2"><p data-part="found"></p></div>
                  <p class="vc-so" data-part="so"></p>
                </div>
              </div>
            </div>`),
  view("container", "In a container", `<div class="vc-presets" data-part="presets" role="group" aria-label="Which walls are up"></div>
            <div class="vc-boxed">
              <div>
                <div class="vc-heads" aria-hidden="true"><span>What the shop sees</span><span>The wall</span><span>What the computer sees</span></div>
                <ul class="vc-wall" data-part="wall"></ul>
                <p class="vc-floor">One Linux kernel, under both sides</p>
                <p class="vc-about-wall" data-part="about" role="status"></p>
              </div>
              <div>
                <h3 class="vc-title" data-part="verdict">${verdict(new Set(PRESETS[1].up))}</h3>
                <p class="vc-what">Somebody has broken into the shop, which runs as root. Can they:</p>
                <dl class="vc-can" data-part="can"></dl>
              </div>
            </div>`),
  view("image", "In an image", `<div class="vc-choices" data-part="changes"></div>
            <div class="vc-image">
              <div class="vc-say" aria-live="polite"><h3 class="vc-title" data-part="title">${CHANGES[0].title}</h3><p data-part="say"></p></div>
              <div>
                <h3>The recipe, and what each line makes</h3>
                <ol class="vc-layers" data-part="layers"></ol>
                <p class="vc-name" data-part="name"></p>
              </div>
              <div>
                <h3>What the container sees</h3>
                <ul class="vc-seen" data-part="seen"></ul>
                <p class="vc-point">Really built, in your browser, each time you change it. Each code is the start of the SHA-256 of real bytes. The files are small stand-ins, and the key is not a real one.</p>
              </div>
            </div>`),
  view("out", "Getting out", `<div class="vc-out-of">
              <div>
                <h3>Somebody has broken into the shop. What is their way out?</h3>
                <div data-part="grid"><table class="vc-grid"><thead><tr><td></td>${Object.entries(HOMES).map(([id, one]) => `<th scope="col" id="vc-to-${id}" data-head="${id}"><span>${one.name}</span></th>`).join("")}</tr></thead>${Object.entries(GROUPS).map(([group, name]) => `<tbody><tr class="vc-group"><th scope="colgroup" id="vc-by-${group}" colspan="${Object.keys(HOMES).length + 1}">${name}</th></tr>${ROADS.filter((one) => one.group === group).map((road) => `<tr><th scope="row" id="vc-way-${road.id}" headers="vc-by-${group}" data-head="${road.id}">${road.name}</th>${Object.entries(HOMES).map(([home, { name: called }]) => { const { result } = outcome(home, road.id); return `<td headers="vc-to-${home} vc-by-${group} vc-way-${road.id}"><button type="button" class="is-${result}" data-home="${home}" data-road="${road.id}" aria-pressed="false" aria-label="${esc(`${road.name}, ${called}: ${ENDS[result]}`)}"></button></td>`; }).join("")}</tr>`).join("")}</tbody>`).join("")}</table></div>
                <ul class="vc-marks">${Object.entries(ENDS).map(([id, name]) => `<li class="is-${id}">${name}</li>`).join("")}</ul>
              </div>
              <div class="vc-escape">
                <div class="vc-map" data-part="drawing"><svg data-part="lines" aria-hidden="true"></svg></div>
                <div class="vc-told" aria-live="polite">
                  <h3 class="vc-end" data-part="title">${ROADS[0].name}</h3>
                  <p class="vc-home" data-part="home"></p>
                  <p data-part="asks"></p>
                  <p data-part="words"></p>
                  <p class="vc-helps"><b>What helps</b><span data-part="helps"></span></p>
                </div>
              </div>
              <p class="vc-point">A wall stops somebody who has to break through it. It does nothing about what was handed over, or about a way round. Most of the ways out that work everywhere are of that kind.</p>
            </div>`)
];

/* ---------- under the desk ---------- */
const observer = (id, name) => `<a href="/observer/?id=${id}">${name}</a>`;
const WORDS = [
  ["Image", "A container's files, packed up and never changed again. The recipe for one is often a Dockerfile."],
  ["Container", "A program started from an image, with walls around it. You can start a hundred from one image."],
  ["Virtual machine (VM), or guest", "A pretend computer, with an operating system of its own."],
  ["Hypervisor", "What runs the VMs and keeps them apart. ESXi, Hyper-V, KVM and Xen are the ones you will meet."],
  ["Host, or node", "The computer that VMs or containers run on. It may itself be a VM in somebody's cloud."],
  ["Registry", "Where images are kept and fetched from, such as Docker Hub."],
  ["runc and containerd", "What Docker and Kubernetes use underneath. runc puts the walls up and starts the program, then leaves."],
  ["Kubernetes", `It decides which computer runs which container, and starts another when one stops. It has <a href="/field-guides/kubernetes/">its own guide</a>.`]
];
const HAPPENED = REAL.map((one) => [one.name, `${one.year}, <a href="/watchfloor/?cve=${one.id}">${one.id}</a>`, one.say, `<a href="${PATH}#out-${{ hypervisor: "vm", processor: "vm", controls: "vm" }[one.road] ?? "container"}-${one.road}">${ROADS.find(({ id }) => id === one.road).name}</a>`]);
const DO = [
  ["Do not run as root inside", "Many escapes need it, and few apps do.", "Name a user in the recipe. In Kubernetes, the Restricted standard insists on it."],
  ["Hand over nothing", "Privileged, Docker's socket and a folder that can be written to each undo the walls.", "Look for all three in what you run today. If something needs a power, give it that one."],
  ["Turn on the walls that are off", "Docker sets no limit on memory, and does not give a container users of its own.", "Set a memory limit on everything. Turn on user namespaces: they are ready to use in Kubernetes 1.36."],
  ["Build again, and by digest", "An image never updates itself, and its name can be moved.", "Build every image again often, even if nothing of yours has changed. Name the one it starts from by its digest."],
  ["Update what is under the images", "The kernel and runc are the computer's, not the image's.", "Restart into the new kernel. Check that runc is 1.2.8, 1.3.3 or later."],
  ["Give strangers' code a VM", "One shared kernel is a thin wall for that.", "Firecracker or Kata Containers. gVisor, where a VM is too much."],
  ["Treat the hypervisor as the most important computer you have", "One login has every VM, and security tools have little or no view of it.", "A network and accounts of its own, a second step to sign in, and its logs sent somewhere else."],
  ["Keep backups that the hypervisor cannot reach", "Ransomware gangs go for the VMs' disks, then for the backups.", "At least one copy that cannot be changed, under other accounts."]
];
const WATCH = [
  ["A container that starts with every power, or with the computer's disk in it", "Somebody is on the way out.", `${observer("attack-container-escape", "Container escape")} and ${observer("attack-container-runtime-socket-abuse", "Docker's socket")}`],
  ["An image that nobody here built", "Often a miner. Now and then, something quieter.", `${observer("attack-poisoned-container-images", "Poisoned images")} and ${observer("attack-cryptojacking", "cryptojacking")}`],
  ["Port 2375 open to anybody", "Docker's controls, with no password.", observer("port-2375", "Port 2375")],
  ["A new copy or snapshot of a domain controller", "Everybody's passwords, in a file.", `${observer("artefact-vm-snapshots-and-disk-images", "VM snapshots")} and ${observer("attack-ntdsdit-theft", "theft of NTDS.dit")}`],
  ["VMs that all stop at once", "Ransomware has to stop them before it can encrypt their disks.", `<a href="/threat-actors/scattered-spider/">Scattered Spider</a> does it this way`],
  ["A VM that nobody asked for", "A place to work where the security tool on the computer cannot see.", observer("port-902", "Port 902, ESXi")]
];
const DOCKER = "https://docs.docker.com", MAN = "https://man7.org/linux/man-pages/man7", LEARN = "https://learn.microsoft.com/en-us", KUBE = "https://kubernetes.io/docs", OCI = "https://github.com/opencontainers/image-spec/blob/main", KATA = "https://github.com/kata-containers/kata-containers/blob/main/docs", MITRE = "https://attack.mitre.org/techniques", RUNC = "https://github.com/opencontainers/runc/security/advisories", NVD = "https://nvd.nist.gov/vuln/detail";
const SOURCES = [
  ["What a container is, next to a VM (Docker)", `${DOCKER}/get-started/docker-concepts/the-basics/what-is-a-container/`], ["Containers and VMs (Microsoft)", `${LEARN}/virtualization/windowscontainers/about/containers-vs-vm`], ["Windows containers, two kinds", `${LEARN}/virtualization/windowscontainers/manage-containers/hyperv-container`],
  ["Docker Desktop and its VM", `${DOCKER}/desktop/features/wsl/`], ["Docker Desktop, on a Mac as well", `${DOCKER}/desktop/features/vmm/`], ["WSL 2 (Microsoft)", `${LEARN}/windows/wsl/about`],
  ["gVisor, and what it keeps away from", "https://gvisor.dev/docs/architecture_guide/security/"], ["gVisor, with every power", "https://gvisor.dev/docs/tutorials/docker-in-gvisor/"], ["Kata Containers", "https://katacontainers.io/"], ["Kata, and privileged containers", `${KATA}/Limitations.md`], ["Firecracker", "https://firecracker-microvm.github.io/"], ["Firecracker and Lambda (AWS)", "https://aws.amazon.com/blogs/aws/firecracker-lightweight-virtualization-for-serverless-computing/"], ["When to use a sandbox (Google)", "https://docs.cloud.google.com/kubernetes-engine/docs/concepts/sandbox-pods"],
  ["How Hyper-V is built", `${LEARN}/windows-server/virtualization/hyper-v/architecture`], ["How QEMU and KVM keep guests in", "https://www.qemu.org/docs/master/system/security.html"], ["Two tables for memory (Linux)", "https://docs.kernel.org/virt/kvm/x86/mmu.html"], ["When a VM stops for the hypervisor (Linux)", "https://docs.kernel.org/virt/kvm/api.html"], ["Asking whether there is a hypervisor", `${LEARN}/virtualization/hyper-v-on-windows/tlfs/feature-discovery`], ["Malware that asks (MITRE ATT&amp;CK)", `${MITRE}/T1497/001/`], ["The switch inside Hyper-V", `${LEARN}/windows-server/virtualization/hyper-v/virtual-switch`], ["Snapshots, with memory or without", `${LEARN}/windows-server/virtualization/hyper-v/checkpoints`], ["Reading the memory of a VMware VM", "https://volatility3.readthedocs.io/en/latest/volatility3.framework.layers.vmware.html"],
  ["Virtualization-based security", `${LEARN}/windows-hardware/design/device-experiences/oem-vbs`], ["Credential Guard", `${LEARN}/windows/security/identity-protection/credential-guard/`],
  ["Namespaces (Linux)", `${MAN}/namespaces.7.html`], ["Capabilities (Linux)", `${MAN}/capabilities.7.html`], ["Cgroups (Linux)", `${MAN}/cgroups.7.html`], ["User namespaces (Linux)", `${MAN}/user_namespaces.7.html`], ["How Docker keeps containers apart", `${DOCKER}/engine/security/`], ["The 14 powers that Docker leaves", `${DOCKER}/engine/containers/run/`], ["The requests that Docker refuses", `${DOCKER}/engine/security/seccomp/`], ["Docker and users of its own", `${DOCKER}/engine/security/userns-remap/`], ["Limits, and that there are none", `${DOCKER}/engine/containers/resource_constraints/`], ["What privileged does", `${DOCKER}/reference/cli/docker/container/run/`], ["Docker's names and addresses", `${DOCKER}/engine/network/`], ["Docker's own socket", `${DOCKER}/engine/security/protect-access/`], ["Shared folders", `${DOCKER}/engine/storage/bind-mounts/`],
  ["Requests refused in Kubernetes", `${KUBE}/tutorials/security/seccomp/`], ["Users of its own in Kubernetes", `${KUBE}/concepts/workloads/pods/user-namespaces/`], ["Baseline and Restricted (Kubernetes)", `${KUBE}/concepts/security/pod-security-standards/`], ["A server's own key, in AWS", "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-options.html"],
  ["What a layer is (OCI)", `${OCI}/layer.md`], ["The list of layers (OCI)", `${OCI}/manifest.md`], ["How layers lie over each other (Linux)", "https://docs.kernel.org/filesystems/overlayfs.html"], ["Which layers are built again", `${DOCKER}/build/cache/`], ["Names, digests and good habits", `${DOCKER}/build/building/best-practices/`], ["Lending a key to one line", `${DOCKER}/build/building/secrets/`],
  ["Escape to the host (MITRE ATT&amp;CK)", `${MITRE}/T1611/`], ["Januscape (2026)", "https://github.com/V4bel/Januscape"], ["CVE-2026-53359", `${NVD}/CVE-2026-53359`], ["CVE-2025-22224, in ESXi", `${NVD}/CVE-2025-22224`], ["runc, 2025", `${RUNC}/GHSA-9493-h29p-rfm2`], ["runc, 2024", `${RUNC}/GHSA-xr7r-f8xq-vfvv`], ["runc, 2019", "https://github.com/advisories/GHSA-gxmr-w5mj-v8hh"], ["CVE-2024-1086, in Linux", `${NVD}/CVE-2024-1086`], ["Dirty Pipe (2022)", "https://dirtypipe.cm4all.com/"], ["L1TF (Linux)", "https://docs.kernel.org/admin-guide/hw-vuln/l1tf.html"], ["VENOM (2015)", "https://www.crowdstrike.com/en-us/blog/venom-vulnerability-details/"], ["Flaws that are being used (CISA)", "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"],
  ["The ESX Admins group (Microsoft)", "https://www.microsoft.com/en-us/security/blog/2024/07/29/ransomware-operators-exploit-esxi-hypervisor-vulnerability-for-mass-encryption/"], ["From help desk to hypervisor (Google)", "https://cloud.google.com/blog/topics/threat-intelligence/defending-vsphere-from-unc3944"], ["Keeping a Hyper-V server safe", `${LEARN}/windows-server/virtualization/hyper-v/plan/plan-hyper-v-security-in-windows-server`], ["Hiding in a VM (MITRE ATT&amp;CK)", `${MITRE}/T1564/006/`]
];

const url = `${SITE}${PATH}`;
const description = "What stands between two apps on one computer. Compare containers and virtual machines, build a container wall by wall, open a real image, and see which ways out work.";
const heading = "VMs and containers: what keeps two apps apart on one computer";
const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: "VMs and containers", description, url, applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true, image: SHARE_IMAGE };
const table = (heads, rows, kind = "") => `<table class="vc-table${kind}"><thead><tr>${heads.map((one) => `<th scope="col">${one}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...rest]) => `<tr><th scope="row">${name}</th>${rest.map((one) => `<td>${one}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${heading} | Paracausal Telemetry</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index,follow" />
    <meta name="theme-color" content="#0a0b0c" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Paracausal Telemetry" />
    <meta property="og:title" content="${heading}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />
    <link rel="icon" type="image/svg+xml" href="/src/favicon.svg?v=5" />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/geist-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/src/fonts/space-grotesk-var.woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css?v=276fa973-site17" />
    <link rel="stylesheet" href="${PATH}containers.css?v=${V}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <script>${themeScript}</script>
    <a class="skip-to-content" href="#apart">Skip to the drawings</a>
    <div class="page-shell">
      ${renderHeader({ label: "VMs and containers", current: "" })}
      <main class="vc-main">
        <nav class="learn-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">VMs and containers</span></nav>
        <div class="vc" id="apart">
          <header class="vc-intro">
            <h1>VMs and containers<span class="signal-stop">.</span></h1>
            <p>A web shop and a payroll run on one computer. Somebody breaks into the shop. What stands between them and the payroll?</p>
          </header>
          <nav class="vc-tabs" aria-label="VMs and containers">${TABS.map(([id, name]) => `<a href="${PATH}#${id}" data-go="${id}">${name}</a>`).join("")}</nav>
          <noscript><p class="vc-note">The drawings need JavaScript. The tables below do not.</p></noscript>
          ${VIEWS.join("\n          ")}
        </div>
        <section class="vc-below" aria-labelledby="vc-words">
          <h2 id="vc-words">The words</h2>
          ${table(["Word", "What it is"], WORDS)}
        </section>
        <section class="vc-below" aria-labelledby="vc-real">
          <h2 id="vc-real">Ones that really happened</h2>
          ${table(["Name", "When", "What it was", "The way out"], HAPPENED, " is-four")}
        </section>
        <section class="vc-below" aria-labelledby="vc-do">
          <h2 id="vc-do">What to do about yours</h2>
          ${table(["Do this", "Because", "How"], DO)}
        </section>
        <section class="vc-below" aria-labelledby="vc-watch">
          <h2 id="vc-watch">What to watch for</h2>
          ${table(["If you see", "It may mean", "More about it"], WATCH)}
        </section>
        <section class="vc-below" aria-labelledby="vc-private">
          <h2 id="vc-private">What is real here</h2>
          <p>The shop, the payroll and the computer are made up. The numbers of powers and requests are Docker's own on ordinary PC hardware, and Podman and Kubernetes differ a little. The memory is a small one, but the two tables work as they do in a real processor. Nothing you do here is sent anywhere.</p>
          <details class="vc-sources"><summary>Sources</summary><ul>${SOURCES.map(([label, href]) => `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul></details>
        </section>
      </main>
      ${renderFooter()}
    </div>
    <script type="module" src="${PATH}containers-page.js?v=${V}"></script>
  </body>
</html>
`;

const entry = (label, detail, id, terms) => ({ label, type: "VMs and containers", detail, href: `${PATH}${id ? `#${id}` : ""}`, terms });
const entries = [
  entry("VMs and containers", "What keeps two apps apart on one computer, drawn", "", ["containers", "container", "docker", "virtual machine", "virtual machines", "vm", "vms", "hypervisor", "hypervisors", "virtualisation", "virtualization", "containers vs vms", "podman"]),
  ...WAYS.filter((one) => one.id !== "none").map((one) => entry(`${one.name}, side by side`, one.what.split(". ")[0].replace(/\.$/, ""), `side-${one.id}`, { containers: ["shared kernel", "docker engine"], guarded: ["gvisor", "runsc", "sandboxed container"], vms: ["type 1 hypervisor", "esxi", "kvm", "hyper-v", "proxmox", "xen"], small: ["firecracker", "kata containers", "microvm", "lambda"], desktop: ["type 2 hypervisor", "virtualbox", "vmware workstation"], laptop: ["docker desktop", "wsl 2", "wsl"], windows: ["vbs", "virtualization-based security", "credential guard", "lsaiso", "secure kernel", "hvci"] }[one.id])),
  entry("What a hypervisor does", "Pick something for a VM to do, and see who does it", "vm", ["how a hypervisor works", "vm exit", "vmexit", "guest", "vt-x", "amd-v", "trap and emulate"]),
  entry("How a VM's memory is kept apart", "Two tables, one after the other", "vm-reach", ["ept", "extended page tables", "nested page tables", "slat", "second level address translation", "guest physical address"]),
  entry("A VM is a few files", "What a snapshot holds, and who can copy it", "vm-copy", ["vmdk", "vmem", "vhdx", "vm snapshot", "checkpoint"]),
  entry("How malware tells that it is in a VM", "It asks the processor, and the hypervisor answers", "vm-ask", ["cpuid", "vm detection", "sandbox evasion", "anti-vm", "hypervisor bit"]),
  entry("Build a container, wall by wall", "Eight switches, and what each one stops", "container-docker", ["namespaces", "namespace", "cgroups", "cgroup", "seccomp", "capabilities", "linux capabilities", "pid namespace", "user namespace", "how containers work"]),
  entry("What privileged takes away", "The walls that go when a container is given every power", "container-privileged", ["privileged container", "--privileged", "cap_sys_admin"]),
  entry("What is inside a container image", "Layers and digests, really built in your browser", "image-written", ["docker image", "image layers", "dockerfile", "oci image", "overlayfs", "image digest", "secret in image"]),
  entry("Image names and digests", "Why shop:1.4 can become another image", "image-name", ["image tag", "mutable tag", "pin by digest", "registry"]),
  entry("Ways out of a container or a VM", "Nine ways, and which walls hold", "out", ["container breakout", "vm escape", "container security", "docker security", "leaky vessels", "runc", "dirty pipe", "januscape", "venom", "l1tf", "esxi ransomware"])
];

let stale = false;
for (const [file, content] of [["vms-and-containers/index.html", page], ["vms-and-containers/index.json", `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`]]) {
  const path = resolve(ROOT, file);
  const old = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (old === content) continue;
  if (CHECK) { console.error(`STALE ${file}: run node scripts/build-vms-and-containers.mjs`); stale = true; } else { writeFileSync(path, content); console.log(`wrote ${file}`); }
}
if (stale) process.exit(1);
console.log(`VMs and containers: ${WAYS.length} ways, ${ACTS.length} things a VM does, ${PRESETS.length} sets of walls, ${CHANGES.length} images and ${ROADS.length} ways out${CHECK ? ", up to date" : ""}`);
