// Side by side: two apps on one computer, eight ways to keep them apart. Each way is a stack
// of layers, and what the two apps share is worked out from it, never written in. No page in
// here, so the builder and the tests share it. Every claim has a source in the builder.

/** What each kind of layer is, whoever makes it. */
export const KINDS = {
  app: "An app. Say that somebody breaks into the shop: the question is what stops them from reaching the payroll.",
  files: "The files, tools and libraries that an app needs. In a container they come in its image.",
  guard: "A kernel written as an ordinary program. It answers the app itself, and asks the real one for very little.",
  kernel: "The heart of an operating system. It hands out the processor and memory, and every app asks it for everything else: files, the network, the time.",
  hypervisor: "A thin layer that runs whole operating systems beside each other, and gives each a pretend computer.",
  desktop: "The operating system that you see when you switch the computer on.",
  iron: "The processor, the memory, the disk and the network card."
};

/** Layers from the top down. Each part is [name, how many columns it is under, more about it]. */
export const WAYS = [
  {
    id: "none", name: "No walls", group: "On one Linux", cols: ["Shop", "Payroll"],
    what: "Two programs on one server, the way it was always done.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["One set of files", 2, "Update a library for one app, and you have updated it for the other."]], ["kernel", ["Linux", 2]], ["iron", ["The computer", 2]]],
    wall: "Both run on the same files and the same kernel. Only their accounts keep them apart, so it matters that each has one of its own.",
    seen: "Every program and every file, in both.", good: "Things that trust each other."
  },
  {
    id: "containers", name: "Containers", group: "On one Linux", cols: ["Shop", "Payroll"],
    what: "Each app brings its own files, and is shown only its own part of the computer. Docker and Kubernetes work this way.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["Its image", 1], ["Its image", 1]], ["kernel", ["Linux", 2, "One kernel, answering both. The walls around a container are kept up by it, so a hole in it is a hole in all of them."]], ["iron", ["The computer", 2]]],
    wall: "It answers more than 300 kinds of request, from both of them. A hole in any one that a container may still use can be the way across.",
    seen: "Every program in both containers, in one list. One security tool on the computer can watch them all.", good: "Many copies of your own apps."
  },
  {
    id: "guarded", name: "Guarded containers", group: "On one Linux", cols: ["Shop", "Payroll"],
    what: "Each container talks to a stand-in for the kernel. Google's gVisor is the best-known one.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["Its image", 1], ["Its image", 1]], ["guard", ["gVisor", 1], ["gVisor", 1]], ["kernel", ["Linux", 2, "Still shared, but only gVisor talks to it, and only about a few things."]], ["iron", ["The computer", 2]]],
    wall: "The shop never talks to it. gVisor does, and asks for far less, so there is much less to find a hole in.",
    seen: "One program for each, and little of what goes on inside.", good: "Other people's code, where a whole VM is too much. Some apps run slower."
  },
  {
    id: "vms", name: "Virtual machines", group: "On a hypervisor", cols: ["Shop", "Payroll"],
    what: "Each app has a whole pretend computer, with an operating system of its own. VMware ESXi, Hyper-V and KVM do this, and so does most of the cloud.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["Its files", 1], ["Its files", 1]], ["kernel", ["Linux", 1], ["Windows", 1, "It does not have to be the same system. Containers have no choice, as they borrow the kernel that is there."]], ["hypervisor", ["Hypervisor", 2]], ["iron", ["The computer", 2]]],
    wall: "It is asked for far less than a kernel is, so there is less to find a hole in. When there is a hole, though, every VM on it is at risk.",
    seen: "One running VM for each. What goes on inside does not show, so each one needs a security tool of its own.", good: "Different systems, and people who do not trust each other."
  },
  {
    id: "small", name: "Containers in small VMs", group: "On a hypervisor", cols: ["Shop", "Payroll"],
    what: "Used like a container, built like a VM. AWS runs each Lambda function this way, on Firecracker. Kata Containers does it for Kubernetes.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["Its image", 1], ["Its image", 1]], ["kernel", ["Small Linux", 1, "Just enough of one to run a container. Firecracker can start one in less than an eighth of a second."], ["Small Linux", 1]], ["hypervisor", ["Hypervisor", 2, "Often KVM, which is a part of Linux."]], ["iron", ["The computer", 2]]],
    wall: "A hole in Linux only opens the small Linux that the shop has to itself.",
    seen: "One small VM for each, and nothing of what goes on inside.", good: "Running code for strangers, many at a time."
  },
  {
    id: "desktop", name: "A VM in a window", group: "On your own computer", cols: ["Shop", "Payroll"],
    what: "The hypervisor is a program on your desktop, such as VirtualBox or VMware Workstation.",
    rows: [["app", ["Shop", 1], ["Payroll", 1]], ["files", ["Its files", 1], ["Its files", 1]], ["kernel", ["Linux", 1], ["Linux", 1]], ["hypervisor", ["VirtualBox", 2]], ["desktop", ["Windows or macOS", 2, "If this is broken into, so are all the VMs that run on it."]], ["iron", ["The computer", 2]]],
    wall: "The same kind of wall as on a server, but with your whole desktop next to it. Shared folders and a shared clipboard are doors that people leave open.",
    seen: "One program for each.", good: "Trying things out. Looking at a suspicious file, with the shared folders turned off."
  },
  {
    id: "laptop", name: "Docker on a laptop", group: "On your own computer", cols: ["Shop", "Payroll", "Your own programs"],
    what: "These containers need a Linux kernel, and Windows and macOS do not have one. So Docker Desktop runs a small VM that you do not see, and puts them all in it.",
    rows: [["app", ["Shop", 1], ["Payroll", 1], ["Your programs", 1]], ["files", ["Its image", 1], ["Its image", 1], ["Your files", 1]], ["kernel", ["Linux", 2, "In a VM that you never see. On Windows it is WSL 2."], ["Windows", 1]], ["hypervisor", ["Hypervisor", 3]], ["iron", ["The computer", 3]]],
    wall: "Between the two containers it is still one shared kernel. The hypervisor stands between them and your own programs, except for any folder of yours that you share with them.",
    seen: "One VM. Not which containers are in it.", good: "Building and trying containers."
  },
  {
    id: "windows", name: "Windows itself", group: "On your own computer", cols: ["Windows", "The secure side"],
    what: "Windows can run on a hypervisor too, with a second, tiny system beside it. On many work computers with Windows 11, it does.",
    rows: [["app", ["Your programs", 1], ["Credential Guard", 1, "It looks after what Windows remembers of your password, for signing in to other computers."]], ["kernel", ["Windows", 1], ["Secure kernel", 1]], ["hypervisor", ["Hyper-V", 2]], ["iron", ["The computer", 2]]],
    wall: "An administrator of Windows can do anything to Windows, and still not read what is on the other side. That is what stops the oldest way of stealing passwords from memory.",
    seen: "Windows, and a process called LsaIso that nobody can look into.", good: "Keeping secrets from a computer that has been broken into."
  }
];

/** Where each part of a row starts and ends, counted in columns. */
export const spans = (row) => { let at = 0; return row.slice(1).map(([name, wide, more]) => ({ kind: row[0], name, wide, more, from: at, to: (at += wide) - 1 })); };
/** The first layer, from the top, that the first two columns both stand on: the wall between them. */
export function between(way) {
  for (const row of way.rows) for (const one of spans(row)) if (one.from === 0 && one.to >= 1) return one;
  return null;
}
/** Everything the two share, top first. */
export const shared = (way) => way.rows.flatMap(spans).filter((one) => one.from === 0 && one.to >= 1);
/** What has to start before one more app can: every kernel, or stand-in for one, that it does not share. */
export function starts(way) {
  if (way.id === "windows") return null; // the second side is not another app
  const own = way.rows.map((row) => spans(row)[0]).filter((one) => one.to === 0 && ["kernel", "guard"].includes(one.kind));
  if (!own.length) return "Only the app. The rest is running already.";
  return own[0].kind === "guard" ? "gVisor, then the app." : /^Small/.test(own[0].name) ? "A small Linux, then the app." : "A whole operating system, then the app.";
}
