// The cloud (/cloud/): what is written down. Ten things that a thief does in a little over an
// hour, and where each of them leaves a line: in the history that every account has, in a trail
// that you set up, in the network's log, or as an alarm. Where is worked out from what each log
// takes in, which region, and whether it was still running. No page in here, so
// tests/cloud/run.mjs can check every combination.

/* kind: "account" is a call that changes or lists things, "file" one that touches a file,
   "traffic" goes over your network, and "inside" never leaves a server or a database. */
export const EVENTS = [
  { id: "who", time: "08:02", name: "Asks whose key it is", real: "GetCallerIdentity", kind: "account", note: "The first thing that nearly everybody does with a key they found." },
  { id: "buckets", time: "08:03", name: "Looks which buckets there are", real: "ListBuckets", kind: "account", note: "It changes nothing, and is written down all the same." },
  { id: "list", time: "08:05", name: "Looks which orders there are", real: "ListObjects", kind: "file", note: "From here on it is about files. No log takes those unless you ask for them, and pay for them." },
  { id: "copy", time: "08:07", name: "Copies 40,000 orders", real: "GetObject", kind: "file", alarm: "files", note: "This is the theft, and the history of the account says nothing about it. Without file events nobody can say which orders were taken." },
  { id: "stop", time: "08:31", name: "Stops your trail", real: "StopLogging", kind: "account", alarm: "account", note: "That it was stopped is written down. What came after it is not, in that trail. The history cannot be stopped by anybody." },
  { id: "user", time: "08:34", name: "Makes a new user with a key", real: "CreateUser", kind: "account", alarm: "account", note: "Users belong to no region, and the history files them under Northern Virginia. Look there as well." },
  { id: "servers", time: "08:40", name: "Starts 30 servers in São Paulo", real: "RunInstances", kind: "account", alarm: "account", note: "The history is kept for each region by itself. If you only look at your own, you will not see this until the bill comes." },
  { id: "work", time: "08:52", name: "The servers work for a stranger", real: "traffic to 203.0.113.99", kind: "traffic", alarm: "traffic", note: "Who talked to whom, when, and how much. Never what was said." },
  { id: "keys", time: "09:05", name: "Gets the web server's own keys", real: "169.254.169.254", kind: "inside", note: "A server asks for its keys without leaving the building, and the network's log leaves that address out. Only the web server's own log shows the odd request that caused it." },
  { id: "table", time: "09:12", name: "Reads the customers in the database", real: "SELECT", kind: "inside", note: "What is asked inside a database is known to the database alone. It has a log for that, and it is off until you turn it on." }
];
export const PLACES = [
  { id: "history", name: "The account's history", short: "History", what: "always there, for 90 days" },
  { id: "trail", name: "Your trail", short: "Trail", what: "kept for as long as you say" },
  { id: "network", name: "The network's log", short: "Network", what: "who talked to whom" },
  { id: "alarm", name: "An alarm", short: "Alarm", what: "somebody is told" }
];
export const SWITCHES = [
  { id: "trail", name: "A trail", what: "every region, kept for a year" }, { id: "files", name: "File events in it", what: "off unless you ask" }, { id: "above", name: "Out of reach", what: "run by the company above" },
  { id: "network", name: "The network's log", what: "flow logs, in every region" }, { id: "alarm", name: "Alarms", what: "GuardDuty, in every region" }
];
export const WHEN = [["week", "That same week"], ["late", "Four months later"]];

/** Two of them only make sense with a trail, so they come with one and go with it. */
export const flip = (on, id) => { const next = new Set(on); if (next.has(id)) { next.delete(id); if (id === "trail") { next.delete("files"); next.delete("above"); } } else { next.add(id); if (id === "files" || id === "above") next.add("trail"); } return next; };

/** Where one thing that the thief did can be found, on the day that you look. */
export const where = (event, on, when) => {
  const one = EVENTS.find((e) => e.id === event), stopped = EVENTS.findIndex((e) => e.id === "stop"), before = EVENTS.indexOf(one) <= stopped, late = when === "late";
  return {
    history: one.kind === "account" && !late,
    trail: on.has("trail") && (before || on.has("above")) && (one.kind === "account" || (one.kind === "file" && on.has("files"))),
    network: on.has("network") && one.kind === "traffic",
    alarm: on.has("alarm") && !late && Boolean(one.alarm) && (one.alarm !== "files" || on.has("files"))
  };
};
export const found = (on, when) => EVENTS.filter((one) => Object.values(where(one.id, on, when)).some(Boolean)).map((one) => one.id);
const MANY = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const words = (on, when) => {
  const got = new Set(found(on, when)), many = got.size, title = `${MANY[many]} of the ten can be found`, late = when === "late", trail = on.has("trail"), cut = trail && late && !on.has("above");
  const say = !many ? "The history goes back 90 days, and nothing else was kept. You know that something happened, and not what."
    : late && !trail ? "All that is left is who talked to whom. Who made the new user, and which orders went, nobody can say any more."
      : cut ? `${got.has("copy") ? "You know which orders were taken. But the trail" : "The trail"} ends where the thief stopped it, and the history that went on without it is gone by now.`
        : !got.has("copy") ? "You can see who came in, and what they changed in the account. That they took the orders, you cannot see."
          : !got.has("work") ? "You know which orders were taken, and with whose key. What the new servers did is still missing." : "This is as good as it gets from outside. The last two only show on the server itself, and in the database.";
  return { title, say, many };
};
/** What to say about one line of it. */
export const about = (event, on, when) => {
  const one = EVENTS.find((e) => e.id === event), at = where(event, on, when), places = PLACES.filter((place) => at[place.id]).map((place) => place.name[0].toLowerCase() + place.name.slice(1)), log = places.filter((name) => name !== "an alarm"), rings = at.alarm;
  const stop = event === "stop" && on.has("above") ? " Here it was refused, as the trail belongs to the company above, and even that was written down." : "";
  return { title: one.name, real: one.real, where: !places.length ? "Nowhere" : `${log.length ? `In ${log.join(" and in ")}` : ""}${rings ? `${log.length ? ", and it" : "It"} may raise an alarm` : ""}`, note: one.note + stop };
};
