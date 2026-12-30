// In a VM: what happens when the shop's virtual machine does something. The memory is a real
// sum: two tables, one after the other, as the processor does it. No page in here.

export const PAGES = 24; // the real computer's memory, in pages
const OWN = 8; // how many of them each VM believes that it has
/** The hypervisor's tables: for each page that a VM knows of, the real page it is. -1 is not handed out yet. */
export const TABLES = { shop: [5, 12, 3, 19, 8, 14, -1, -1], payroll: [9, 2, 17, 6, 21, 11, 15, 20] };
const KEPT = [0, 1]; // the hypervisor's own
/** The shop's Linux has a table as well: for each page of the shop's program, the VM's page. */
export const PROGRAM = [2, 4, 5, 6];

export const owner = (page, tables = TABLES) => (KEPT.includes(page) ? "hypervisor" : Object.keys(tables).find((id) => tables[id].includes(page)) ?? "free");
/** Where a page that the shop's Linux names really is: a real page, "not yet" or "none". */
export const real = (page, tables = TABLES) => { if (!Number.isInteger(page) || page < 0 || page >= OWN) return "none"; const at = tables.shop[page]; return at < 0 ? "not yet" : at; };
/** The hypervisor hands out the first real page that nobody has. */
export function give(page, tables = TABLES) {
  if (real(page, tables) !== "not yet") return { tables, page: null };
  for (let at = 0; at < PAGES; at += 1) if (owner(at, tables) === "free") { const shop = [...tables.shop]; shop[page] = at; return { tables: { ...tables, shop }, page: at }; }
  return { tables, page: null };
}

/** The four things a computer is made of, and who has what of them. */
export const PARTS = [
  { id: "processor", name: "Processor", vm: "Two of them", mid: "Steps aside", real: "The real one" },
  { id: "memory", name: "Memory", vm: "Its own, from page 0", mid: "A table", real: "24 pages, for everybody" },
  { id: "disk", name: "Disk", vm: "A disk", mid: "A pretend disk", real: "One file: shop.vmdk" },
  { id: "network", name: "Network", vm: "A network card", mid: "A pretend switch", real: "The cable" }
];

/*
 * What the shop's VM can do. `down` is the column it goes down, and `stops` is where the VM
 * is held for a moment while the hypervisor does something for it. `ends` is where it lands:
 * "real", "mid" (the hypervisor answers by itself) or "payroll". `shows` is what the memory does.
 */
export const ACTS = [
  { id: "sum", name: "Add two numbers", part: "processor", stops: false, ends: "real", title: "Straight on the real processor",
    steps: ["The shop's program adds two numbers.", "The real processor does it, at close to full speed. The hypervisor is not asked, and does not know."],
    so: "This is why a VM is hardly slower than a real computer. Most of what programs do is this." },
  { id: "read", name: "Read its own memory", part: "memory", stops: false, ends: "real", shows: "read", title: "Two tables, one after the other",
    steps: ["The shop asks for its own page 0.", "Its Linux has a table that says: that is page 2.", "Linux believes that page 2 is real. The processor looks it up in the hypervisor's table, which says: page 3.", "The processor reads both tables by itself, so nothing has to stop."],
    so: "A VM only ever sees numbers that the hypervisor has given it." },
  { id: "more", name: "Use a new piece of memory", part: "memory", stops: true, ends: "real", shows: "more", title: "The hypervisor hands out one more page",
    steps: ["The shop writes to a page that it has not used before. Its Linux calls it page 6.", "The hypervisor's table has nothing for page 6 yet, so the processor stops the VM.", "The hypervisor finds a page that nobody has, writes it in the table, and lets the VM go on."],
    so: "The VM never notices. It is also how a server can promise its VMs more memory than it has." },
  { id: "reach", name: "Reach for payroll's memory", part: "memory", stops: true, ends: "mid", shows: "reach", title: "There is no number for it",
    steps: ["Somebody has broken into the shop, and runs its Linux as well. They can write any number they like in its table.", "Every number is still looked up in the hypervisor's table. It has the shop's pages, and nothing about anybody else's."],
    so: "This table is the wall. To get past it, they would need a hole in the hypervisor or in the processor." },
  { id: "ask", name: "Ask what processor it has", part: "processor", stops: true, ends: "mid", title: "The hypervisor answers instead",
    steps: ["The shop's Linux asks the processor what it is.", "The processor stops the VM and hands the question to the hypervisor.", "The hypervisor may answer as it likes. Most of them also say that there is a hypervisor, and which one."],
    so: "Some malware asks this too, and lies low if the answer looks like a VM, in case somebody is watching." },
  { id: "save", name: "Save a file", part: "disk", stops: true, ends: "real", title: "A disk that is only a file",
    steps: ["The shop's Linux writes to its disk.", "There is no disk. The hypervisor stops the VM and takes the data.", "It writes it into one large file on the real disk."],
    so: "Copy that file and you have the whole disk, without ever signing in to the VM. Encrypt it, and the VM is gone." },
  { id: "send", name: "Send payroll a message", part: "network", stops: true, ends: "payroll", title: "It never touches a cable",
    steps: ["The shop's Linux hands a message to its network card.", "There is no card. The hypervisor takes it and gives it to a pretend switch.", "Payroll's VM is on the same switch, so it goes straight there."],
    so: "A sensor on the real network never sees it. If you want to know what VMs say to each other, look on the pretend switch." },
  { id: "copy", name: "Be copied", part: "disk", stops: true, ends: "real", shows: "copy", title: "A whole computer, in a few files",
    steps: ["Somebody with a login to the hypervisor takes a snapshot, to go back to if an update goes wrong.", "The hypervisor holds the VM still for a moment.", "It writes down the disk and, if it is asked to, the memory as well: shop.vmdk and shop.vmem."],
    so: "Whatever was in memory is now in a file, passwords and keys as well. Nothing inside the VM saw it happen." }
];
