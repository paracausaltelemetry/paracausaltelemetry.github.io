// Signing in (/signing-in/): seven ways to prove who you are, step by step, each of them
// also with somebody in the middle. A step says who sends what to whom, and what everybody
// holds after it. Whether the thief gets in is worked out from what they hold, never
// written in. No page and no network, so the tests share it.
import { FAKE, IDP, MAIL, NOTES, PASSWORD, SITE, WHO, accepts, answer, hashed, hex, mayUse, stepAt, tokenHolds } from "./make.js?v=si12";

export const PARTIES = { phone: "Phone", you: "You", thief: "Fake site", site: "Web site", notes: "Notes", idp: "Example ID", server: "File server", dc: "Domain controller" };
export const WAYS = { password: "A password", code: "Password and code", push: "Password and phone", passkey: "A passkey", other: "Another account", windows: "Windows (Kerberos)", ntlm: "Windows (NTLM)" };

// Everything that somebody can hold. `after` is its line in the view of what a theft is worth, and `opens` lets whoever has it in.
export const THINGS = {
  password: { name: "Password", is: "Something you know. Anybody who learns it can use it from anywhere, and you would not notice.", after: "password" },
  hash: { name: "Hash of it", is: "A scramble of the password that cannot be turned back. A weak password can still be found, by trying many and comparing." },
  seed: { name: "Code secret", is: "What the codes are worked out from. The phone and the site have the same one, so a thief who copies it from either can make your codes too." },
  code: { name: "Code", is: "Six digits that are good once, for about half a minute." },
  phoneKey: { name: "Phone's key", is: "Signs your answer. It never leaves the phone." },
  phoneOpen: { name: "Phone's public key", is: "Checks what the phone signs. It cannot sign anything, so it is no use to a thief." },
  private: { name: "Private key", is: "The passkey itself. It is never shown, typed or sent. It stays on this computer, or in the password manager that keeps your devices in step." },
  public: { name: "Public key", is: "Checks what the passkey signs. A thief who steals the site's whole list of these can sign in to nothing." },
  cookie: { name: "Cookie", is: "A long random number. Whoever sends it is you, as far as the site can tell. There is no password or code to get past.", after: "site", opens: true },
  idCookie: { name: "Example ID's cookie", is: "Shows Example ID that you have signed in. It opens every site that trusts Example ID, without asking you again.", after: "cookie", opens: true },
  notesCookie: { name: "Notes' cookie", is: "Notes' own. Signing out of Example ID does not end it.", after: "site", opens: true },
  once: { name: "One-time code", is: "Swapped for tokens straight away. It works once, and only for whoever can solve the puzzle that went with it." },
  idToken: { name: "ID token", is: "Says who you are, how you signed in and when, signed by Example ID. It is meant for Notes and nobody else." },
  accessToken: { name: "Access token", is: "Opens one thing, for about an hour. Whoever has it can use it, and the thing it opens does not ask who is asking.", after: "access" },
  keys: { name: "Keys from your password", is: "Worked out from the password and kept in memory while you are signed in. On the office network they are as good as the password.", after: "nt" },
  tgt: { name: "Ticket to get tickets", is: "The TGT. It is sealed with a key that only domain controllers have. You carry it, and cannot open or change it.", after: "tgt" },
  ticket: { name: "Ticket for FS01", is: "Sealed with FS01's own key, so it is no use at any other computer. FS01 opens it by itself and asks nobody.", after: "st" },
  all: { name: "Everybody's keys", is: "A domain controller has the keys of every account. Whoever can copy them is everybody." },
  krbtgt: { name: "krbtgt's key", is: "Seals every ticket to get tickets. With it a thief can write their own, for anybody.", after: "krbtgt" },
  own: { name: "FS01's key", is: "Opens the tickets that are for FS01. A thief who has it can write some too, for FS01 only." },
  session: { name: "Session on FS01", is: "FS01 now treats whoever is on this connection as r.lopez.", opens: true }
};

const STAYS = "Stays where it is", cut = (text, n = 40) => (text.length > n ? `${text.slice(0, n)}…` : text);
// Six digits are read more easily in two halves.
export const halves = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;
const step = (from, to, short, title, words, { shows = [], gets = {}, log = null, read = null } = {}) => ({ from, to, short, title, words, shows, gets, log, read });
const cookieLine = (value) => `Set-Cookie: __Host-session=${cut(value, 16)}; Secure; HttpOnly; SameSite=Lax; Path=/`;

/* ---------- the parts that several ways share ---------- */
const LINK = step("thief", "you", "The page", "You follow a link in an email", "It leads to mail.example.net. The fake site fetches the real page and passes it to you as you look. It has a padlock too: its certificate is real, and is for its own name.", { shows: [["Where you are", FAKE.origin], ["Where you should be", SITE.origin]] });
const typed = (words) => step("you", "thief", "Password", "You type your password", words, { shows: [["Password", PASSWORD]], gets: { thief: ["password"] } });
const passed = step("thief", "site", "Password", "It is passed on", "A program does this at once. To the real site it looks like you, signing in from somewhere new.", { shows: [["Password", PASSWORD]] });
const ended = (what = "a cookie") => step("thief", "you", "Sent away", "You notice nothing", `You are sent on to the real site, or to an error page. The thief has ${what}, and can use it from their own computer for as long as it is accepted.`);
const given = (world, words) => step("site", "you", "Cookie", "You get a cookie", words, { shows: [["In the answer", cookieLine(world.cookie)]], gets: { you: ["cookie"] }, read: "cookie" });
const taken = (world) => step("site", "thief", "Cookie", "The thief gets the cookie", "The site gives it to whoever has just signed in. That was the fake site.", { shows: [["In the answer", cookieLine(world.cookie)]], gets: { thief: ["cookie"] }, read: "cookie" });

/* ---------- the seven ---------- */
const TELL = {
  password: {
    async plain(world) {
      const again = await hashed(PASSWORD, world.salt, world.rounds);
      return { parties: ["you", "site"], start: { you: ["password"], site: ["hash"] }, steps: [
        step("site", "you", "The page", "You open your mail", "Your browser asks for mail.example.com and checks that the certificate is for that name. Everything from here on is sealed on the way.", { shows: [["Where you are", SITE.origin]] }),
        step("you", "site", "Password", "You type your password", "It is sealed on the way, but the site at the other end sees it just as you typed it.", { shows: [["Name", MAIL], ["Password", PASSWORD]] }),
        step("site", "site", "Check it", "The site checks it", `It should never have kept your password, only a salted hash. It does the same sum on what you typed, ${String(world.rounds).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} rounds of it, and compares.`, { shows: [["Salt", hex(world.salt)], ["The hash it kept", cut(hex(world.hash))], ["The hash of what you typed", `${cut(hex(again))} (${hex(again) === hex(world.hash) ? "the same" : "different"})`]] }),
        given(world, "It is a long random number, and your browser keeps it. From now on this is who you are. The password is not asked for again."),
        step("you", "site", "Cookie", "The cookie does the rest", "Your browser sends it with every page you open. Whoever has it is you, as far as the site can tell.", { shows: [["With each page", `Cookie: __Host-session=${cut(world.cookie, 16)}`]] })
      ] };
    },
    async middle(world) {
      return { parties: ["you", "thief", "site"], start: { you: ["password"], site: ["hash"] }, steps: [LINK, typed("It is sealed on the way, but the site at the other end is the fake one. The thief can now read it."), passed, taken(world), ended("your password and a cookie")] };
    }
  },
  code: {
    async plain(world) {
      return { parties: ["phone", "you", "site"], start: { phone: ["seed"], you: ["password"], site: ["hash", "seed"] }, steps: [
        step("you", "site", "Password", "First, your password", "It is checked against the hash, as always. This time that is only half of it.", { shows: [["Password", PASSWORD]] }),
        step("site", "you", "Code?", "The site asks for a code", "It shares a secret with your phone, from the day you scanned a square pattern to set this up."),
        step("phone", "phone", "Work it out", "Your phone works it out", "It needs only the secret and the time. There is no message and no signal, and the number changes every 30 seconds.", { shows: [["Secret", STAYS, "sealed"], ["Half minutes since 1970", String(stepAt(world.now))], ["Code", halves(world.code)]] }),
        step("you", "site", "Code", "You type it in", "The phone has sent nothing. You read six digits and type them on the computer.", { shows: [["Code", halves(world.code)]], gets: { site: ["code"] } }),
        step("site", "site", "Check it", "The site does the same sum", "Its own copy of the secret and its own clock should give the same six digits. A code works once, for about half a minute."),
        given(world, "The code is used up. The cookie is what counts from here, just as with a password alone.")
      ] };
    },
    async middle(world) {
      return { parties: ["phone", "you", "thief", "site"], start: { phone: ["seed"], you: ["password"], site: ["hash", "seed"] }, steps: [
        LINK, typed("The fake site can read it. It is only half of what the thief needs, so the page goes on."), passed,
        step("thief", "you", "Code?", "The fake site asks for a code", "The real site asked it for one, so it asks you. The page looks just as it always does."),
        step("you", "thief", "Code", "You type the code", "Your phone worked it out as usual. It cannot see which page you are about to type it into.", { shows: [["Code", halves(world.code)]], gets: { thief: ["code"] } }),
        step("thief", "site", "Code", "It is passed on in time", "The code is good for half a minute, and this takes a moment. The real site sees the right password and the right code.", { shows: [["Code", halves(world.code)]] }),
        taken(world), ended("your password and a cookie")
      ] };
    }
  },
  push: {
    async plain(world) {
      return { parties: ["phone", "you", "site"], start: { phone: ["phoneKey"], you: ["password"], site: ["hash", "phoneOpen"] }, steps: [
        step("you", "site", "Password", "First, your password", "It is checked against the hash, as always.", { shows: [["Password", PASSWORD]] }),
        step("site", "you", "Number", "The page shows a number", "You will have to type it on your phone. That stops people saying yes to a question they never asked for.", { shows: [["Number", world.number]] }),
        step("site", "phone", "Is it you?", "Your phone asks", "The app says what is being opened, and often from where. Read it before you answer."),
        step("phone", "site", "Yes", "You type the number and say yes", "You unlock the phone, and it signs your answer with a key that never leaves it.", { shows: [["Number", world.number], ["Signed with the phone's key", STAYS, "sealed"]] }),
        given(world, "The site has your password and a yes from your phone, and gives the cookie to the browser that asked.")
      ] };
    },
    async middle(world) {
      return { parties: ["phone", "you", "thief", "site"], start: { phone: ["phoneKey"], you: ["password"], site: ["hash", "phoneOpen"] }, steps: [
        LINK, typed("The fake site can read it, and signs in with it straight away."), passed,
        step("thief", "you", "Number", "The fake page shows the number", "It is the right one. The real site gave it to the fake one a moment ago.", { shows: [["Number", world.number]] }),
        step("site", "phone", "Is it you?", "Your phone asks", "The question is real, and comes from the real site. It may name a place where you are not. This is the moment to notice."),
        step("phone", "site", "Yes", "You type the number and say yes", "You did ask to sign in, and the number is right, so why not? What you allowed is somebody else's sign-in.", { shows: [["Number", world.number]] }),
        taken(world), ended("your password and a cookie")
      ] };
    }
  },
  passkey: {
    async plain(world) {
      const { host, origin, passkeyFor: name } = SITE, reply = await answer(world.passkey, { name, origin, challenge: world.challenge }), good = await accepts(reply, world.passkey, { name, origin, challenge: world.challenge });
      return { parties: ["you", "site"], start: { you: ["private"], site: ["public"] }, steps: [
        step("site", "you", "Question", "The site sends a random number", "There is a new one each time, so an old answer is no use to anybody.", { shows: [["Number to sign", cut(hex(world.challenge))]] }),
        step("you", "you", "Which key?", "Your browser looks for the key", `A passkey belongs to a name. This one is for ${name}, and the page is at ${host}, so it fits.`, { shows: [["Where you are", origin], ["The passkey is for", name]] }),
        step("you", "you", "Unlock it", "You unlock it", "With a finger, your face or a PIN. That stays on this computer. All it does is let the key be used."),
        step("you", "site", "Signature", "The answer is signed", "The private key signs the number, together with the address that your browser was looking at. The key itself is not sent.", { shows: [["What is signed", reply.says], ["Signature", cut(hex(reply.signature))]] }),
        step("site", "site", "Check it", "The site checks it", "It uses the public key that it was given when you made the passkey.", { shows: [["The number it sent", "Yes", "words"], ["Its own address", "Yes", "words"], ["The signature", good ? "It holds" : "It does not hold", "words"]] }),
        given(world, "There was nothing to type and nothing to remember. Even so, the cookie is the same as with any other way in.")
      ] };
    },
    async middle(world) {
      const fits = mayUse(SITE.passkeyFor, FAKE.origin);
      return { parties: ["you", "thief", "site"], start: { you: ["private"], site: ["public"] }, steps: [
        LINK,
        step("site", "thief", "Question", "The real site sends its number", "The fake site has asked to sign in as you.", { shows: [["Number to sign", cut(hex(world.challenge))]] }),
        step("thief", "you", "Question", "It is passed on to you", "The fake page asks your browser to sign it with your passkey."),
        step("you", "you", "Which key?", fits ? "The key fits" : "There is no key for this name", "The page is at mail.example.net, and your passkey is for example.com. Your browser does not even offer it. You did not have to notice anything.", { shows: [["Where you are", FAKE.origin], ["The passkey is for", SITE.passkeyFor], ["May it be used here?", fits ? "Yes" : "No", "words"]] }),
        step("you", "thief", "Nothing", "There is nothing to pass on", "You have no password to type and no code to read out. The fake page may now ask you to sign in some other way, so a site is only as safe as the weakest way it still allows.")
      ] };
    }
  },
  other: {
    async plain(world) {
      const good = await tokenHolds(world.idToken, world.signer);
      return { parties: ["you", "notes", "idp"], start: { you: ["password"], idp: ["hash"] }, steps: [
        step("you", "notes", "Sign in", "You choose Example ID", "Notes has no password of yours. It asks somebody that it trusts instead."),
        step("notes", "you", "Go there", "Notes sends you over", "Your browser takes a message to Example ID: who is asking, for what, and a puzzle that only Notes will be able to solve.", { shows: [["The address", `${IDP.origin}/authorize?response_type=code&client_id=${world.client}&scope=openid+profile&redirect_uri=${encodeURIComponent(`${NOTES.origin}/back`)}&state=${world.state}&nonce=${world.claims.nonce}&code_challenge=${cut(world.puzzle, 12)}&code_challenge_method=S256`]] }),
        step("you", "idp", "Sign in", "You sign in there", "With a password and a code, or a passkey. Notes never sees any of it. If you have a cookie from earlier, this is over before you see it.", { gets: { you: ["idCookie"] } }),
        step("idp", "you", "One-time code", "You are sent back with a code", "It comes by way of your browser, where others might see it. So it works only once, and is no use by itself.", { shows: [["The address", `${NOTES.origin}/back?code=${cut(world.once, 16)}&state=${world.state}`]] }),
        step("you", "notes", "One-time code", "Your browser hands it over", "Notes checks that the state is the one it sent, so that nobody can slip you a code of theirs.", { gets: { notes: ["once"] } }),
        step("notes", "idp", "Swap it", "Notes swaps the code", "This goes from server to server. Notes sends the answer to its puzzle too, so a stolen code is worth nothing without it.", { shows: [["The answer", cut(world.verifier, 24)], ["Its hash, which was the puzzle", cut(world.puzzle, 24)]] }),
        step("idp", "notes", "Tokens", "Notes gets two tokens", "The ID token says who you are. The access token opens one thing, for about an hour.", { shows: [["ID token", cut(world.idToken, 60)], ["Access token", cut(world.accessToken, 60)]], gets: { notes: ["idToken", "accessToken"] }, read: "id" }),
        step("notes", "notes", "Check it", "Notes reads the ID token", "Is it signed by Example ID, written for Notes, still in date, and the answer to this request?", { shows: [["Written by", world.claims.iss], ["Written for", world.claims.aud], ["The signature", good ? "It holds" : "It does not hold", "words"]] }),
        step("notes", "you", "Cookie", "Notes gives you its own cookie", "You now have two, one from each. Signing out of one does not always sign you out of the other.", { shows: [["In the answer", cookieLine(world.notesCookie)]], gets: { you: ["notesCookie"] }, read: "cookie" })
      ] };
    },
    async middle(world) {
      return { parties: ["phone", "you", "thief", "idp"], start: { phone: ["seed"], you: ["password"], idp: ["hash", "seed"] }, steps: [
        step("thief", "you", "The page", "You are asked to open a shared file", "The link leads to id.example.net. It shows the page of Example ID, passed on from the real one as you look.", { shows: [["Where you are", "https://id.example.net"], ["Where you should be", IDP.origin]] }),
        step("you", "thief", "Password, code", "You sign in", "Both go to the fake site, and it can read them.", { shows: [["Password", PASSWORD], ["Code", halves(world.code)]], gets: { thief: ["password", "code"] } }),
        step("thief", "idp", "Password, code", "They are passed on", "Example ID sees the right password and the right code.", { shows: [["Code", halves(world.code)]] }),
        step("idp", "thief", "Cookie", "The thief gets Example ID's cookie", "This one is worth more. It opens every site where you sign in with Example ID, and none of them will ask you.", { shows: [["In the answer", cookieLine(world.idCookie)]], gets: { thief: ["idCookie"] }, read: "cookie" }),
        ended("your password and the cookie")
      ] };
    }
  },
  windows: {
    async plain() {
      return { parties: ["you", "server", "dc"], start: { you: ["password"], server: ["own"], dc: ["all", "krbtgt"] }, steps: [
        step("you", "you", "Make keys", "Your password is turned into keys", "Windows does this as you sign in, and keeps the keys in memory. The password itself is not sent to anybody.", { shows: [["Name", `CORP\\${WHO}`], ["Your key", STAYS, "sealed"]], gets: { you: ["keys"] } }),
        step("you", "dc", "The time", "You prove that you have the key", "The computer sends the time, sealed with your key. The domain controller has the same key, so it can open it. The two clocks may differ by five minutes at most.", { shows: [["The time now", "Sealed with your key", "sealed"]], log: ["evt-4768", "4768, on the domain controller"] }),
        step("dc", "you", "First ticket", "You get a ticket to get tickets", "It is good for ten hours. It is sealed with a key that only domain controllers have, so you carry it but cannot read it.", { shows: [["Who you are, and your groups", "Sealed with krbtgt's key", "sealed"], ["A key for this session", "Sealed with your key", "sealed"]], gets: { you: ["tgt"] } }),
        step("you", "dc", "For FS01?", "You open a shared folder", "The computer shows its ticket and asks for one for FS01. There is no password to type, and nothing for you to do.", { shows: [["Wanted", "cifs/FS01.corp.example.com"], ["The ticket from before", "Sealed with krbtgt's key", "sealed"]], log: ["evt-4769", "4769, on the domain controller"] }),
        step("dc", "you", "Its ticket", "You get a ticket for FS01", "Only FS01 can open it. The domain controller does not ask whether you may use FS01: that is for FS01 to say.", { shows: [["Who you are, and your groups", "Sealed with FS01's key", "sealed"]], gets: { you: ["ticket"] } }),
        step("you", "server", "Its ticket", "You show it to FS01", "FS01 opens it with its own key, reads who you are, and asks nobody. That is quick. It is also why a ticket goes on working until it runs out.", { shows: [["Who you are, and your groups", "FS01 can open this", "words"]], log: ["evt-4624", "4624, on FS01"] }),
        step("server", "you", "The folder", "The folder opens", "For up to ten hours you can go back to FS01 with the same ticket.", { gets: { you: ["session"] } })
      ] };
    },
    async middle() {
      return { parties: ["you", "thief", "dc"], start: { you: ["password", "keys", "tgt"], dc: ["all", "krbtgt"] }, steps: [
        step("thief", "you", "A link", "Something points at the thief's computer", "It could be a document, a shortcut or a web page. Windows sees a shared folder on a computer called FILES9, and tries to sign you in to it.", { shows: [["The folder", "\\\\FILES9\\plans"]] }),
        step("you", "dc", "For FILES9?", "The computer asks for a ticket", "It always asks by name.", { shows: [["Wanted", "cifs/FILES9"]] }),
        step("dc", "you", "No", "There is no such computer", "The domain has no key for that name, so it cannot make a ticket.", { shows: [["The answer", "KDC_ERR_S_PRINCIPAL_UNKNOWN"]] }),
        step("you", "thief", "Nothing", "The thief gets no ticket", "A Kerberos ticket says which computer it is for, so it is hard to pass on. But if NTLM is still allowed, Windows may now try that instead.")
      ] };
    }
  },
  ntlm: {
    async plain(world) {
      return { parties: ["you", "server", "dc"], start: { you: ["password"], dc: ["all"] }, steps: [
        step("you", "you", "Make a hash", "Your password is turned into a hash", "It is a quick one with no salt, and it stays in memory while you are signed in. NTLM never needs the password again.", { shows: [["The hash", STAYS, "sealed"]], gets: { you: ["keys"] } }),
        step("you", "server", "Name", "You say who you are", "The name goes to FS01 as it is.", { shows: [["Name", `CORP\\${WHO}`]] }),
        step("server", "you", "Question", "FS01 sends a random number", "It is eight bytes long, and new each time.", { shows: [["The number", world.nonce]] }),
        step("you", "server", "Answer", "You send an answer", "It is worked out from the number and the hash. Anybody who has the hash can do this sum. They do not need the password.", { shows: [["The answer", "Worked out with the hash", "sealed"]] }),
        step("server", "dc", "Is it right?", "FS01 cannot tell", "It has no copy of your hash. It sends the name, the number and the answer to a domain controller."),
        step("dc", "server", "Yes", "The domain controller can", "It has your hash, does the same sum and says yes.", { log: ["evt-4776", "4776, on the domain controller"] }),
        step("server", "you", "The folder", "The folder opens", "At no point did FS01 have to prove that it is FS01.", { gets: { you: ["session"] }, log: ["evt-4624", "4624, on FS01"] })
      ] };
    },
    async middle(world) {
      return { parties: ["you", "thief", "server", "dc"], start: { you: ["password", "keys"], dc: ["all"] }, steps: [
        step("thief", "you", "A link", "Something points at the thief's computer", "It could be a document, a shortcut or a web page. Windows tries to sign you in, and you see nothing of it."),
        step("you", "thief", "Name", "You say who you are", "The thief opens a connection to FS01, and gives your name.", { shows: [["Name", `CORP\\${WHO}`]] }),
        step("server", "thief", "Question", "FS01 sends its number", "FS01 believes that it is talking to you.", { shows: [["The number", world.nonce]] }),
        step("thief", "you", "Question", "The thief asks you the same", "Your computer cannot tell where the number came from.", { shows: [["The number", world.nonce]] }),
        step("you", "thief", "Answer", "You send the right answer", "The thief cannot read your hash from it, and does not have to.", { shows: [["The answer", "Worked out with the hash", "sealed"]] }),
        step("thief", "server", "Answer", "It is passed on", "FS01 asks the domain controller, and the domain controller says that it is right. It is.", { log: ["evt-4776", "4776, on the domain controller"] }),
        step("server", "thief", "The folder", "The thief is signed in as you", "FS01 can stop this by asking for signed messages, as the thief cannot sign them. Windows 11 at work asks for that since version 24H2. A Windows file server has to be told to.", { gets: { thief: ["session"] }, log: ["evt-4624", "4624, on FS01"] })
      ] };
    }
  }
};

// The thief's own machine is a web site in some of them and a computer in the others.
const nameOf = (id, way) => (id === "thief" && (way === "windows" || way === "ntlm") ? "The thief" : PARTIES[id]);
export const follow = async (way, middle, world) => {
  const told = await TELL[way][middle ? "middle" : "plain"](world), holds = Object.fromEntries(told.parties.map((id) => [id, [...(told.start[id] ?? [])]]));
  const steps = told.steps.map((one) => { for (const [who, things] of Object.entries(one.gets)) for (const thing of things) if (!holds[who].includes(thing)) holds[who].push(thing); return { ...one, holds: Object.fromEntries(Object.entries(holds).map(([who, things]) => [who, [...things]])) }; });
  const isIn = (who) => (holds[who] ?? []).some((thing) => THINGS[thing].opens);
  return { parties: told.parties.map((id) => [id, nameOf(id, way)]), start: told.start, steps, you: isIn("you"), thief: isIn("thief") };
};

const ENDS = {
  password: ["You are in, and the cookie is what keeps you in", "The thief is in, with your password as well"], code: ["You are in", "The thief is in, code or no code"], push: ["You are in", "The thief is in, and you said yes"], passkey: ["You are in, with nothing typed", "Nobody gets in"],
  other: ["You are in, and Notes never saw your password", "The thief is in, everywhere that you use Example ID"], windows: ["You are in, and the password went nowhere", "Nobody gets in, this time"], ntlm: ["You are in", "The thief is in, without ever knowing your password"]
};
export const ending = (way, middle) => ENDS[way][middle ? 1 : 0];
