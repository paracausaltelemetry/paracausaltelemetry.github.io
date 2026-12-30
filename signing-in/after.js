// Signing in (/signing-in/): something has been stolen. How long does it go on working, and
// what puts a stop to it? The lengths are the ones that Windows and Microsoft Entra ID come
// with, and a company can change most of them. No page, so the tests share it.
export const MINUTE = 1 / 60, DAY = 24, NEVER = Infinity;
export const BEFORE = {
  nopass: { name: "Signed in without a password", is: "r.lopez used a passkey, or a face or finger at the computer." },
  listen: { name: "Apps that listen", is: "Outlook, SharePoint and Teams can be told at once that something has changed." },
  bound: { name: "Tokens tied to the computer", is: "Token protection is on, so a token only works together with a key in this computer's chip." },
  guard: { name: "Credential Guard", is: "Windows keeps some secrets where not even an administrator's programs can reach. New company computers often have it on." }
};
export const SINCE = {
  change: { name: "r.lopez changes the password", short: "changing the password" },
  reset: { name: "An admin resets it, twice", short: "a reset" },
  revoke: { name: "Revoke the sessions", short: "revoking the sessions" },
  disable: { name: "Disable the account", short: "disabling the account" },
  krbtgt: { name: "Reset krbtgt, twice", short: "resetting krbtgt" }
};
const GONE = 0, MOMENT = 5 * MINUTE;

/* What each one is, how long it lasts if nobody does anything, what ends it sooner, and why the rest does not. */
export const STOLEN = {
  password: {
    name: "The password", where: "Typed into a fake page, or reused",
    lasts: () => [NEVER, "It works until somebody changes it. Where a second step is asked for, it is only half of what they need."],
    ends: { change: () => [MOMENT, "A domain controller may take the old one for five more minutes, by way of NTLM."], reset: () => [GONE, "It is done twice, as a domain controller remembers the one before."], disable: () => [GONE, "Nobody can sign in to this account, whatever they know."] },
    not: { revoke: "This ends what is open now. With the password, the thief can sign in again.", krbtgt: "This is the domain's key, not r.lopez's." }
  },
  nt: {
    name: "The hash that Windows keeps", where: "Memory of a computer where r.lopez is signed in",
    lasts: ({ guard }) => (guard ? [null, "It never left the computer. Credential Guard keeps it out of reach."] : [NEVER, "On the office network it is as good as the password, and lasts just as long."]),
    ends: { change: () => [MOMENT, "A new password has a new hash. The old one may be taken for five more minutes."], reset: () => [GONE, "A new password has a new hash. The second reset makes the domain controller forget the old one."], disable: () => [GONE, "Nobody can sign in to this account, whatever they have."] },
    not: { revoke: "This is for Microsoft Entra ID. The office network has not heard of it.", krbtgt: "The hash is r.lopez's. The thief can use it to get a new ticket." }
  },
  tgt: {
    name: "A ticket to get tickets (TGT)", where: "Memory of the same computer",
    lasts: ({ guard }) => (guard ? [null, "It never left the computer. Credential Guard keeps it out of reach."] : [7 * DAY, "It is good for ten hours, and can be renewed for seven days."]),
    ends: { disable: () => [20 * MINUTE, "Once a ticket is 20 minutes old, the domain controller looks at the account before it gives out another."], krbtgt: () => [10, "The second reset ends it. That comes ten hours after the first, if you wait as Microsoft says."] },
    not: { change: "It is sealed with the domain's key, not with r.lopez's. A new password does not touch it.", reset: "It is sealed with the domain's key, not with r.lopez's. A new password does not touch it.", revoke: "This is for Microsoft Entra ID. The office network has not heard of it." }
  },
  st: {
    name: "A ticket for one server", where: "Memory of the same computer",
    lasts: () => [10, "The server opens it by itself and asks nobody, until it runs out. Credential Guard does not cover these."], ends: {},
    not: Object.fromEntries(["change", "reset", "revoke", "disable", "krbtgt"].map((id) => [id, "The server opens it by itself and asks nobody. It runs out after ten hours, and not before."]))
  },
  access: {
    name: "An access token", where: "An app's files or memory",
    lasts: ({ listen }) => (listen ? [28, "An app that listens gets one that lasts for up to 28 hours, as it can be called back."] : [1.5, "Between 60 and 90 minutes. Whatever it opens does not ask if anything has changed."]),
    ends: Object.fromEntries(["change", "reset", "revoke", "disable"].map((id) => [id, ({ listen }) => (listen ? [MOMENT, "The app is told, and stops taking it within minutes."] : null)])),
    not: { ...Object.fromEntries(["change", "reset", "revoke", "disable"].map((id) => [id, "Nobody tells the app. It goes on taking the token until it runs out."])), krbtgt: "This is for the office network. Microsoft Entra ID does not use it." }
  },
  refresh: {
    name: "A refresh token", where: "An app's files or memory",
    lasts: ({ bound }) => (bound ? [null, "It only works together with a key in this computer's chip, so a copy is no use."] : [NEVER, "It lasts for 90 days, and each use gives a fresh one. A thief who keeps using it never runs out."]),
    ends: { change: ({ nopass }) => (nopass ? null : [GONE, "It was given for the old password, so it goes with it."]), reset: () => [GONE, "A reset in the Entra admin center takes these back."], revoke: () => [GONE, "This is what the button is for."], disable: () => [GONE, "No new tokens are given for an account that is disabled."] },
    not: { change: "It was not given for a password, so a new password does not touch it. Revoke the sessions.", krbtgt: "This is for the office network. Microsoft Entra ID does not use it." }
  },
  cookie: {
    name: "The browser's sign-in cookie", where: "The browser's files, or a live fake page",
    lasts: () => [NEVER, "Microsoft Entra ID asks again after 90 days without use. A thief who keeps using it is not asked."],
    ends: { change: ({ nopass }) => (nopass ? null : [GONE, "It was given for the old password, so it goes with it."]), reset: ({ nopass }) => (nopass ? null : [GONE, "It was given for the old password, so it goes with it."]), revoke: () => [GONE, "This is what the button is for."], disable: () => [GONE, "Microsoft Entra ID looks at the account, and it is disabled."] },
    not: { change: "It was not given for a password, so a new password does not touch it. Revoke the sessions.", reset: "It was not given for a password, so a reset does not touch it. Revoke the sessions.", krbtgt: "This is for the office network. Microsoft Entra ID does not use it." }
  },
  site: {
    name: "Another site's own cookie", where: "The browser's files, or a live fake page", unsure: true,
    lasts: () => [NEVER, "As long as that site likes: an hour, a month or a year. Microsoft Entra ID cannot take it back."], ends: {},
    not: Object.fromEntries(["change", "reset", "revoke", "disable", "krbtgt"].map((id) => [id, "Only the site itself can end it. Sign out there, or have it end every session."]))
  },
  krbtgt: {
    name: "The domain's own key (krbtgt)", where: "A domain controller, or a copy of its database",
    lasts: () => [NEVER, "The thief can write a ticket for anybody, with any end date. This is no longer about r.lopez."],
    ends: { krbtgt: () => [10, "The second reset ends it. Microsoft says to wait ten hours after the first, so that everybody's tickets run out by themselves."] },
    not: Object.fromEntries(["change", "reset", "revoke", "disable"].map((id) => [id, "It can write tickets for anybody, so nothing that is done to one account helps."]))
  }
};

// How long one stolen thing still works, and the one reason that decides it.
export const until = (id, before = new Set(), since = new Set()) => {
  const one = STOLEN[id], set = Object.fromEntries(Object.keys(BEFORE).map((key) => [key, before.has(key)])); let [hours, why] = one.lasts(set), by = null; if (hours === null) return { hours, why, by, unsure: false };
  for (const act of Object.keys(SINCE)) { if (!since.has(act)) continue; const end = one.ends[act]?.(set); if (end && end[0] < hours) { [hours, why] = end; by = act; } }
  return { hours, why, by, unsure: Boolean(one.unsure) && hours === NEVER };
};
// Why one button did nothing for it, or nothing if it did.
export const useless = (id, act, before = new Set()) => { const set = Object.fromEntries(Object.keys(BEFORE).map((key) => [key, before.has(key)])); return STOLEN[id].lasts(set)[0] === null || STOLEN[id].ends[act]?.(set) ? null : STOLEN[id].not[act]; };
export const standing = (hours, before, since) => Object.keys(STOLEN).filter((id) => { const { hours: left } = until(id, before, since); return left !== null && left > hours; });
export const inWords = (hours) => { if (hours === null) return "Never got away"; if (hours === NEVER) return "No end"; if (!hours) return "Stops now"; const said = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`; if (hours < 1) return said(Math.round(hours * 60), "minute"); if (hours > 48) return said(Math.round(hours / DAY), "day"); return hours === 1.5 ? "90 minutes" : said(hours, "hour"); };
// The line under the bars is not even: each mark is a good deal further off than the one before.
export const MARKS = [[MOMENT, "5 minutes"], [1, "1 hour"], [DAY, "1 day"], [7 * DAY, "7 days"], [90 * DAY, "90 days"]];
const LEAST = Math.log(MINUTE), MOST = Math.log(365 * DAY);
export const along = (hours) => (hours === NEVER ? 1 : hours <= MINUTE ? 0 : Math.min(1, (Math.log(hours) - LEAST) / (MOST - LEAST)));

export const summary = (before, since) => {
  const day = standing(DAY, before, since), got = Object.keys(STOLEN).filter((id) => until(id, before, since).hours !== null).length; const all = Object.keys(SINCE).every((act) => since.has(act));
  if (all) return "You have pressed everything. Tomorrow one of these still works: another site's own cookie."; if (!since.size) return `Nobody has done anything yet. Tomorrow ${day.length} of the ${got} still work.`;
  return day.length ? `Tomorrow ${day.length} of the ${got} still ${day.length === 1 ? "works" : "work"}.` : "Tomorrow none of them work.";
};
