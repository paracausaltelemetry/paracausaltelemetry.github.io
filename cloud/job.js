// The cloud (/cloud/): which parts are yours to look after, in four ways of running the same
// shop, and who mends it when one of them goes wrong. The layers go from your data at the top to
// the building at the bottom, and yours are always the ones at the top. No page in here, so
// tests/cloud/run.mjs can check it against Microsoft's own table.

export const LAYERS = [
  { id: "data", name: "Your data", wrong: "somebody deletes it all" },
  { id: "people", name: "Accounts and rights", wrong: "a password is stolen" },
  { id: "settings", name: "Settings", wrong: "a file is left open to everybody" },
  { id: "code", name: "The program", wrong: "there is a hole in the code" },
  { id: "runtime", name: "What runs it", wrong: "there is a hole in the web server" },
  { id: "system", name: "Operating system", wrong: "it needs an update" },
  { id: "split", name: "Hypervisor", wrong: "one customer can reach another" },
  { id: "machine", name: "Computers and disks", wrong: "a disk dies" },
  { id: "building", name: "The building", wrong: "it burns down" }
];
/** How many layers are yours, counted from the top. */
export const WAYS = [
  { id: "room", name: "Your own room", what: "computers you bought", yours: 9 },
  { id: "rented", name: "A rented server", what: "you log on to it and look after it", yours: 6 },
  { id: "code", name: "Only your code", what: "you hand it over, and they run it", yours: 4 },
  { id: "whole", name: "A finished program", what: "you only sign in", yours: 3 }
];
export const isYours = (way, layer) => LAYERS.findIndex((one) => one.id === layer) < WAYS.find((one) => one.id === way).yours;

/** What happens when a layer fails: what you do where it is yours, what they do where it is theirs, and what is left for you in any case. */
export const TROUBLE = {
  building: {
    title: "The building burns down", yours: "You need another place to go, and a copy that was not in the same room.", theirs: "They have other buildings. Whether your shop is in one of those as well is up to you, and it costs more.",
    real: "In March 2021 a fire destroyed a data centre of OVH in Strasbourg. Some of its customers turned out to have nowhere else to go."
  },
  machine: { title: "A disk dies", yours: "You buy another one and put the copy back.", theirs: "They change it, and most of the time you never hear of it. Your server may still stop for a while, so do not have only one." },
  split: { title: "A flaw in the hypervisor", yours: "You wait for the maker, and then update every computer.", theirs: "They mend it on all of theirs. At most you are told that your server will restart.", more: ["/vms-and-containers/", "What a hypervisor does"] },
  system: { title: "The operating system needs an update", yours: "You do it, on every server. A rented one starts as a copy of some older day, and nobody updates it unless you do.", theirs: "They do it. You never see the system at all." },
  runtime: { title: "A hole in the web server", yours: "You update the web server, the language and the database, as well as the system.", theirs: "They update it, unless you have asked them not to. One day they drop old versions, and then your code has to follow." },
  code: { title: "A hole in the code", yours: "You mend it. What you took from others and built in is yours as well, however little of it you wrote.", theirs: "Whoever makes the program mends it, for all its customers at once." },
  settings: { title: "A file is left open to everybody", yours: "It is a setting, and settings are yours wherever it runs. Nobody rings you up about it.", real: "Toyota left the whereabouts of 2.15 million customers' cars open to the internet from 2013 to 2023, because of how its cloud was set up.", more: ["/cloud/#open-file", "How a file is left open"] },
  people: { title: "A password is stolen", yours: "Whoever has it gets in by the front door, and nothing of theirs is broken. Who may sign in, with which second step, is always yours.", real: "In 2024 about 165 customers of Snowflake were warned that stolen passwords had been used, or could be. The accounts that were broken into had no second step.", more: ["/cloud/#stolen-code", "What a stolen key opens"] },
  data: { title: "Somebody deletes it all", yours: "They guard it against a broken disk. They do not guard it against you, or against somebody with your password. Keep a copy that the same account cannot touch.", real: "In 2014 somebody got into Code Spaces' account and deleted most of what it had, copies included. It closed down. In 2024 a blank box in Google's own tool deleted the systems of a pension fund, UniSuper. Copies kept elsewhere helped to bring them back." }
};

/** One or two lines for each way: whose job it is, and what they do. */
export const answer = (layer) => {
  const one = TROUBLE[layer], mine = WAYS.filter((way) => isYours(way.id, layer)), them = WAYS.filter((way) => !isYours(way.id, layer));
  const names = (ways) => ways.map((way, k) => (k ? way.name[0].toLowerCase() + way.name.slice(1) : way.name)).join(", ").replace(/, ([^,]*)$/, " and $1");
  return { title: one.title, verdict: !them.length ? "Yours, whichever you choose." : mine.length === 1 ? "Yours only if the computers are." : `Yours in ${mine.length} of the 4.`, parts: [{ yours: true, who: them.length ? names(mine) : "All four", text: one.yours }, them.length && { yours: false, who: names(them), text: one.theirs }].filter(Boolean), real: one.real ?? "", more: one.more ?? null };
};
