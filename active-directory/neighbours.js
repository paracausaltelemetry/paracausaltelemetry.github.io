// Active Directory (/active-directory/): other domains, another company and the cloud. If one of
// them is taken over, what falls with it? Worked out from who trusts whom. No page in here, so
// tests/active-directory/run.mjs can check it.
export const PLACES = [
  { id: "corp", name: "corp.example", what: "Head office and the branch", forest: "ours" },
  { id: "factory", name: "factory.corp.example", what: "The factory, a domain of its own", forest: "ours" },
  { id: "partner", name: "partner.example", what: "Another company", forest: "theirs" },
  { id: "cloud", name: "The cloud", what: "Microsoft Entra ID: mail and files", forest: null }
];
export const PLACE = Object.fromEntries(PLACES.map((one) => [one.id, one]));
export const TRUSTS = [["ours", "corp.example trusts them"], ["theirs", "They trust corp.example"], ["both", "Both ways"], ["none", "Neither"]];
export const CLOUD = [["same", "Accounts copied from the list"], ["apart", "Accounts made in the cloud"]];
export const BACK = [["on", "Yes"], ["off", "No"]];
export const START = { trust: "ours", cloud: "same", back: "on" };
export const RESULTS = { taken: "Taken over", all: "Falls with it", some: "Partly open", none: "Not touched" };

/** Does one place let in people from the other? */
export const lets = (place, from, { trust }) => {
  const a = PLACE[place].forest, b = PLACE[from].forest;
  if (!a || !b) return false; if (a === b) return true;
  return a === "ours" ? trust === "ours" || trust === "both" : trust === "theirs" || trust === "both";
};
/** What becomes of one place when another has been taken over. */
export const falls = (taken, place, how = START) => {
  if (taken === place) return { result: "taken", say: "Somebody is an administrator here who should not be." };
  const a = PLACE[place], b = PLACE[taken];
  if (a.forest && a.forest === b.forest) return { result: "all", say: "The two are one forest, and an administrator of any domain in it can become one of all of it. A domain is a way to share out the work. It is not a wall." };
  if (a.forest && b.forest) return lets(place, taken, how)
    ? { result: "some", say: `${place === "partner" ? "They trust" : "It trusts"} ${b.forest === "ours" ? "corp.example" : b.name}, so people from there are let in where somebody gave them something, and most can read this list too. A filter turns away any who claim to be one of ${place === "partner" ? "theirs" : "ours"}.` }
    : { result: "none", say: `${place === "partner" ? "They do" : "It does"} not trust ${b.forest === "ours" ? "corp.example" : b.name}, so nobody from there is let in.` };
  if (place === "cloud") return b.forest !== "ours" ? { result: "none", say: "Its accounts do not come from there." } : how.cloud === "same"
    ? { result: "all", say: "The people who run the cloud are accounts on the list. Whoever has the list sets one of them a new password, and is an administrator of the cloud, unless signing in there takes a second step." }
    : { result: "some", say: "Everybody's ordinary account is a copy of one on the list, so their mail and files can be opened. The people who run the cloud are not on the list, and are safe." };
  if (a.forest !== "ours") return { result: "none", say: "It has nothing to do with this cloud." };
  if (place === "factory") return { result: "none", say: "Its accounts are not copied to the cloud, so nothing comes back from there." };
  return how.back === "on" ? { result: "some", say: "New passwords set in the cloud are copied back to the list, so they can sign in here as any of the staff. Protected accounts, such as adm.wong, are left out of that." } : { result: "none", say: "Nothing comes back from the cloud. If the cloud also looks after the office computers, it can run programs on those." };
};
export const after = (taken, how = START) => Object.fromEntries(PLACES.map((one) => [one.id, falls(taken, one.id, how)]));
/** The trust between the two companies, said both ways round. */
export const trustWords = ({ trust }) => ({
  ours: "corp.example trusts partner.example. So their people can be let in here. It does not work the other way.",
  theirs: "partner.example trusts corp.example. So our people can be let in there. It does not work the other way.",
  both: "Each trusts the other. So people can be let in, in both directions.", none: "Neither trusts the other, which is how two forests start out."
})[trust];
