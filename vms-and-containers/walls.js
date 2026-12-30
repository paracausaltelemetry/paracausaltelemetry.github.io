// In a container: an ordinary program, and the eight walls that make a container of it. What
// the program sees and what somebody who takes it over can do are worked out from the walls
// that are up. No page in here.

/** `in` is what the shop sees with the wall [down, up], and `out` is what
    the computer sees. A line that starts with ` is just what a tool would show. */
export const WALLS = [
  { id: "programs", name: "Its own programs", real: "PID namespace", in: [["`1 systemd", "`812 sshd", "`2210 payroll", "`4127 shop"], ["`1 shop"]], out: [["`4127 shop"], ["`4127 shop"]],
    about: "The shop believes that it is process 1, and alone. The computer sees it in the same list as everything else." },
  { id: "files", name: "Its own files", real: "Mount namespace", in: [["`/etc", "`/home", "`/srv/payroll", "`/srv/shop"], ["`/app/shop.py", "and the rest of its image"]], out: [["`/srv/shop"], ["an ordinary folder, deep in Docker's own"]],
    about: "The image is all that it can see. On the computer, those files are in an ordinary folder, and an administrator can open it." },
  { id: "network", name: "Its own network", real: "Network namespace", in: [["`192.0.2.10", "the computer's own address"], ["`172.17.0.2", "an address of its own"]], out: [["`192.0.2.10"], ["a pretend cable, to", "`172.17.0.2"]],
    about: "It has a network card of its own, that is not real. It can still talk to other containers on the same Docker network." },
  { id: "name", name: "Its own name", real: "UTS namespace", in: [["`web1"], ["`3f9c1e07ab52"]], out: [["`web1"], ["`web1"]],
    about: "The least of the walls. Docker names each container after its number, which is worth knowing when that name turns up in a log." },
  { id: "powers", name: "Fewer powers", real: "Capabilities", in: [["all 41 of root's powers", "every device"], ["14 of root's 41 powers", "a few harmless devices"]], out: [["lets it do anything"], ["says no to the other 27"]],
    about: "Linux cuts what root can do into 41 pieces. Docker leaves 14. Loading a driver, setting the clock and mounting a disk are not among them." },
  { id: "requests", name: "Fewer requests", real: "Seccomp", in: [["any of 300 and more requests"], ["all but about 44 of them"]], out: [["answers them all"], ["checks each one first"]],
    about: "The less of the kernel it can talk to, the fewer holes it can reach. Docker does this by itself. Kubernetes only does if you ask it to." },
  { id: "users", name: "Its own users", real: "User namespace", in: [["`root"], ["`root"]], out: [["`root"], ["`user 231072"]],
    about: "Inside, it is root. Outside, it is nobody in particular. So if it gets out, it gets out as nobody. Docker leaves this off unless you turn it on." },
  { id: "share", name: "Its share", real: "Cgroups", in: [["all 32 GB of memory"], ["512 MB of memory"]], out: [["whatever is left"], ["31.5 GB for everybody else"]],
    about: "Without a limit, one container can use up the memory of the whole computer. Docker sets none unless you do." }
];
const ids = WALLS.map(({ id }) => id), all = new Set(ids);
export const PRESETS = [
  { id: "program", name: "An ordinary program", up: [] },
  { id: "docker", name: "As Docker comes", up: ["programs", "files", "network", "name", "powers", "requests"] },
  { id: "privileged", name: "Privileged", up: ["programs", "files", "network", "name"] },
  { id: "full", name: "Every wall", up: ids }
];
export const preset = (up) => PRESETS.find((one) => one.up.length === up.size && one.up.every((id) => up.has(id)))?.id ?? null;

/** Which walls stand in the way of each thing, for somebody who has taken over the shop as root. */
export const CAN = [
  { id: "stop", ask: "Stop the payroll's program?", by: ["programs", "users"], any: true, no: "It cannot even see it.", yes: () => "It is in the list, and root may stop anything." },
  { id: "read", ask: "Read the payroll's files?", test: (up) => !up.has("users") && (!up.has("files") || !up.has("powers")), by: ["files", "powers", "users"], no: "They are not in its image.", yes: (up) => (up.has("files") ? "It cannot see them, but it may mount the computer's disk and look there." : "They are there to be read.") },
  { id: "address", ask: "Pose as the computer on the network?", by: ["network"], any: true, no: "It has an address of its own.", yes: () => "It has the computer's own address, and every port." },
  { id: "driver", ask: "Put a driver in the kernel?", by: ["powers", "users"], any: true, no: "That power is not one of those it has.", yes: () => "After that it is the kernel, and no wall matters." },
  { id: "corners", ask: "Try the kernel's odd corners?", by: ["requests"], any: true, no: "Many of the requests that it has little use for are refused.", yes: () => "Little-used requests are where many holes have been found." },
  { id: "memory", ask: "Use up all the memory?", by: ["share"], any: true, no: "It is stopped when it reaches its share.", yes: () => "Nothing holds it back, and everything else on the computer goes short." },
  { id: "hole", ask: "Use a hole in the kernel?", test: () => true, by: [], yes: () => "There is one kernel for everybody, and no wall here changes that. Keep it up to date, or give the shop a VM." }
];
/** Can it? A thing with `any` is stopped by any one of its walls. */
export const can = (one, up) => (one.test ? one.test(up) : !one.by.some((id) => up.has(id)));
export const why = (one, up) => (can(one, up) ? one.yes?.(up) ?? "" : one.id === "read" && up.has("users") && !up.has("files") ? "It can see them, but outside it is nobody, and may not open them." : one.id === "stop" && !up.has("programs") ? "It can see it, but outside it is nobody, and may not stop it." : one.id === "driver" && !up.has("powers") ? "It has the power, but only inside its own walls." : one.no);
export const open = (up) => CAN.filter((one) => can(one, up)).length;
/** One line on what the thing now is. */
export function verdict(up) {
  if (!up.size) return "An ordinary program, like any other";
  if (up.size === all.size) return "As good as a container gets";
  if (!up.has("powers") && !up.has("users")) return up.has("programs") && up.has("files") ? "It looks like a container, but root in here is root out there" : "A program with a few walls around it";
  return up.has("programs") && up.has("files") ? "What most people mean by a container" : "Not quite a container yet";
}
