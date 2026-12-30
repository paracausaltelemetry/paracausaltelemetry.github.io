// Getting out: somebody has broken into the shop. Which way out works, for four ways of
// keeping it apart. Each way out goes through the walls, through a door in them, round them,
// or comes from behind. Where it ends is worked out from that. No page in here.

/** `walls` run from the shop outwards. `holds` is what each kind of wall is made of. */
export const HOMES = {
  container: { name: "Container", long: "A container, as Docker comes", walls: [{ id: "container", name: "The container's walls", made: ["runtime", "kernel"] }] },
  guarded: { name: "Guarded", long: "A container behind gVisor", walls: [{ id: "gvisor", name: "gVisor", made: ["gvisor"] }, { id: "container", name: "The container's walls", made: ["kernel"] }] },
  small: { name: "Small VM", long: "A container in a small VM of its own", walls: [{ id: "linux", name: "A small Linux of its own", made: ["runtime", "kernel"] }, { id: "hypervisor", name: "The hypervisor", made: ["hypervisor"] }] },
  vm: { name: "VM", long: "A virtual machine", walls: [{ id: "linux", name: "An operating system of its own", made: ["kernel"] }, { id: "hypervisor", name: "The hypervisor", made: ["hypervisor"] }] }
};
export const ENDS = { out: "Gets out", some: "Depends", in: "Stays in", none: "Not there" };
export const GROUPS = { broken: "Something has a hole in it", door: "Something was left open", round: "There is another way round" };
/** What the shop can end up reaching, in the order they are drawn. */
export const REACH = { computer: "The computer", payroll: "Payroll", company: "The rest of the company" };

/** `road` is how it goes: through the walls, by a door in them, round them, or from behind. */
export const ROADS = [
  { id: "kernel", group: "broken", road: "through", name: "A hole in Linux", asks: "The shop uses a flaw in the kernel that it runs on.", helps: "Update the kernel, and start the computer again. New images do not do it: the kernel is not in the image." },
  { id: "runtime", group: "broken", road: "through", name: "A hole in the container tool", asks: "A flaw in runc, the tool that Docker and Kubernetes use to start a container.", helps: "Update Docker or containerd, which bring runc with them. With users of its own, what gets out is nobody in particular." },
  { id: "hypervisor", group: "broken", road: "through", name: "A hole in the hypervisor", asks: "Often in one of its pretend devices, or in how it hands out memory.", helps: "Update it, even though that means moving or stopping every VM on it. Take away pretend devices that nobody uses." },
  { id: "processor", group: "broken", road: "through", name: "A hole in the processor", asks: "With flaws such as L1TF, one program can work out what another has in memory.", helps: "Updates to the processor's own code and to the kernel. For the most careful: do not let two customers share a core." },
  { id: "powers", group: "door", road: "door", name: "Every power, handed over", asks: "Somebody started it with \"privileged\", often just to make an error go away.", helps: "Find out which one power it needs, and give it that. In Kubernetes, the Baseline standard refuses the rest." },
  { id: "folder", group: "door", road: "door", name: "A shared folder", asks: "A folder of the computer's that can be written to from inside.", helps: "Share it to be read only, and never share a folder that the computer itself runs things from." },
  { id: "controls", group: "door", road: "behind", name: "The controls", asks: "Docker's own socket was put inside a container, or somebody has a login for the hypervisor.", helps: "Never put Docker's socket in a container. Give the hypervisor a network of its own, and accounts that are not the company's usual ones, with a second step to sign in." },
  { id: "network", group: "round", road: "round", name: "The network", asks: "The shop simply connects to the payroll, as any computer could.", helps: "Decide who may talk to whom, and refuse the rest. A wall between programs is not a firewall." },
  { id: "key", group: "round", road: "round", name: "A key left inside", asks: "A password, a cloud key or the cluster's own token, lying in a file or a setting.", helps: "Give it as little as it needs, and for a short time. In the cloud, stop containers from asking for the server's own key." }
];
const HOLE = {
  kernel: { container: "Linux is what holds the walls up, and it is the same one for everybody.", gvisor: "gVisor answers the shop by itself, so most holes in Linux are out of its reach.", linux: "They have all of the shop's own Linux, and nothing more. It has no other tenant." },
  runtime: { container: "The tool runs as root on the computer, so whoever tricks it is root there too.", gvisor: "gVisor comes with a tool of its own, so a hole in runc is not in it. It may have others.", linux: "That tool is inside the VM, and so is whoever gets out of the container." },
  hypervisor: { hypervisor: "They are on the computer itself, with every other VM on it in reach." }
};

/** Which walls a hole opens, from the shop outwards, and where it is held. */
function through(home, id) {
  const { walls } = HOMES[home];
  if (id === "processor") return { result: "some", passed: walls.length, held: null, words: "No wall here is made for this, as they all stand on the same processor. Only bits of memory leak out, slowly, and the flaws that are known have been closed." };
  if (id === "hypervisor" && !walls.some((one) => one.made.includes(id))) return { result: "none", passed: 0, held: walls[0].id, words: "There is no hypervisor between the shop and the payroll. If the computer is itself a VM in a cloud, there is one further out, and it keeps other customers apart." };
  if (id === "runtime" && home === "vm") return { result: "none", passed: 0, held: walls[0].id, words: "There is no container here, so there is no such tool." };
  if (id === "runtime" && home === "guarded") return { result: "none", passed: 0, held: walls[0].id, words: HOLE.runtime.gvisor };
  if (id === "hypervisor") return { result: "out", passed: walls.length, held: null, words: `Most of these need them to be in charge of the shop's own ${home === "small" ? "Linux" : "system"} first. After that, ${HOLE.hypervisor.hypervisor.replace(/^They/, "they")}` };
  const first = walls[0], open = first.made.includes(id);
  if (!open) return { result: "in", passed: 0, held: first.id, words: HOLE[id][first.id] };
  return walls.length === 1 ? { result: "out", passed: 1, held: null, words: HOLE[id][first.id] } : { result: "in", passed: 1, held: walls[1].id, words: HOLE[id][first.id] };
}
const DOOR = {
  powers: { container: ["out", "It may use every device, the computer's disk among them. Docker says so itself: this is not a sandbox any more."], guarded: ["in", "These are powers over gVisor's stand-in only. gVisor itself has none on the computer."], small: ["in", "These are powers over the small VM only, as long as the computer's own devices are not passed on to it."], vm: ["none", "There is no such switch. An administrator inside a VM is an administrator of that VM, and of nothing else."] }
};
/** What happens: { result, words, passed, held, reach }. */
export function outcome(home, id) {
  const road = ROADS.find((one) => one.id === id), { walls } = HOMES[home], inside = home === "vm" || home === "small";
  let told;
  if (road.road === "through") told = through(home, id);
  else if (id === "powers") { const [result, words] = DOOR.powers[home]; told = { result, words, passed: result === "out" ? walls.length : 0, held: result === "out" ? null : home === "small" ? "hypervisor" : walls[0].id }; }
  else if (id === "folder") told = { result: "some", passed: walls.length, held: null, words: "Whatever is in that folder can be changed from inside. If the computer runs something from it, or trusts what it reads there, that is the way out." };
  else if (id === "controls") told = { result: "out", passed: walls.length, held: null, words: inside && home === "vm" ? "Whoever has the hypervisor has every VM on it: they can copy them, change them or encrypt them, all at once, and nothing inside notices." : "Whoever can tell Docker what to start is root on the computer. They need not break any wall: they ask for a new container that has none." };
  else if (id === "network") told = { result: "some", passed: 0, held: null, words: inside ? "Two VMs on one network can talk, like two computers can. What the payroll says to strangers decides the rest." : "Containers on one Docker network can talk to each other. What the payroll says to strangers decides the rest." };
  else told = { result: "out", passed: 0, held: null, words: "A key works from anywhere, so no wall matters. They can use whatever it opens." };
  const reach = told.result === "none" || told.result === "in" ? [] : { network: ["payroll"], key: ["company"], processor: ["payroll"], folder: ["computer"] }[id] ?? ["computer", "payroll"];
  return { ...told, road: road.road, reach };
}
export const kept = (home) => ROADS.filter((one) => ["in", "none"].includes(outcome(home, one.id).result)).length;

/** Ones that really happened, and which way out each was. */
export const REAL = [
  { year: "2026", name: "Januscape", id: "CVE-2026-53359", road: "hypervisor", say: "A flaw in KVM that had been there for about 16 years. It needs VMs to be allowed to run VMs of their own." },
  { year: "2025", name: "Three flaws in ESXi", id: "CVE-2025-22224", road: "hypervisor", say: "Used together, before there was an update, to get from a VM to the hypervisor." },
  { year: "2025", name: "Masked paths in runc", id: "CVE-2025-31133", road: "runtime", say: "The tool could be tricked into hiding the wrong file, and so into opening one of the computer's." },
  { year: "2024", name: "The ESX Admins group", id: "CVE-2024-37085", road: "controls", say: "Anybody who could make a group with that name in the company's domain had every VM. Ransomware gangs did." },
  { year: "2024", name: "Leaky Vessels in runc", id: "CVE-2024-21626", road: "runtime", say: "The tool left a door to the computer's own files open while it started a container." },
  { year: "2024", name: "A hole in Linux's firewall", id: "CVE-2024-1086", road: "kernel", say: "An ordinary account could become root. CISA says that ransomware gangs use it." },
  { year: "2022", name: "Dirty Pipe", id: "CVE-2022-0847", road: "kernel", say: "Any program could write to files that it was only allowed to read." },
  { year: "2019", name: "Writing over runc", id: "CVE-2019-5736", road: "runtime", say: "A container could replace the tool that had started it, and so be root on the computer." },
  { year: "2018", name: "L1TF", id: "CVE-2018-3646", road: "processor", say: "A VM could read memory that other VMs had just used on the same core." },
  { year: "2015", name: "VENOM", id: "CVE-2015-3456", road: "hypervisor", say: "A hole in the pretend floppy disk drive, which was in VMs that had no use for one." }
];
