// Signing in (/signing-in/): which way of signing in stops which attack. Each way is a few
// facts about itself, and every square is worked out from those. No page, so the tests share it.
export const KINDS = {
  password: { name: "Password", asks: true, long: "A password" },
  text: { name: "+\u00a0text message", asks: true, second: "typed", number: true, long: "A password and a code by text message" },
  code: { name: "+\u00a0code from an app", asks: true, second: "typed", shared: true, long: "A password and a code from an app" },
  tap: { name: "+\u00a0tap on a phone", asks: true, second: "phone", tap: true, long: "A password and a tap on a phone" },
  number: { name: "+\u00a0number on a phone", asks: true, second: "phone", long: "A password and a number typed on a phone" },
  passkey: { name: "Passkey", bound: true, long: "A passkey" }
};
export const ATTACKS = {
  guess: { name: "Guess it", long: "Guess the password, or try one that was stolen from another site" },
  page: { name: "Fake page", long: "A fake page that collects what you type, to use later" },
  middle: { name: "Live fake page", long: "A fake page that passes on what you type, as you type it" },
  nag: { name: "Keep asking", long: "The thief has your password, and keeps asking until you say yes" },
  sim: { name: "Take your number", long: "The thief has your password, and gets the phone company to move your number to their phone" },
  list: { name: "Rob the site", long: "The thief steals the site's own records of how people sign in" },
  device: { name: "Your computer", long: "A bad program runs on your computer" },
  desk: { name: "Ring the help desk", long: "The thief rings the help desk and says that they are you" }
};
export const ANSWERS = { in: "Gets in", maybe: "Sometimes", out: "Stopped" };

const RULES = {
  guess: ({ asks, second }) => (!asks ? ["out", "There is nothing to guess. The key is a very long random number, and a different one for every site."] : second ? ["out", "They may find the password, but that is only half of it. Change it all the same."] : ["in", "One right guess is enough. People use the same password in many places, so the first thing to try is one from somewhere else."]),
  page: ({ asks, second, tap }) => (!asks ? ["out", "The browser will not use the passkey on another site's page, so there is nothing to collect."] : !second ? ["in", "You type it, they have it, and it works until you change it."] : second === "typed" ? ["out", "The code has run out by the time they use it. They do have your password now."] : tap ? ["maybe", "They have your password now, so they can start asking your phone."] : ["out", "They have your password now, but no way to get the number from their screen to your phone."]),
  middle: ({ bound, second }) => (bound ? ["out", "The browser checks the name of the page, and the passkey is for another one. It does not matter how good the copy is."] : ["in", second === "typed" ? "The code is passed on while it is still good, and the thief keeps the cookie." : second ? "The question on your phone is real, and you did ask to sign in. You say yes, and the thief keeps the cookie." : "They have the password and the cookie at once."]),
  nag: ({ asks, second, tap }) => (!asks ? ["out", "There is no password to have, and the question only comes up on the computer in front of you."] : !second ? ["in", "There is nobody to ask. The password is enough."] : second === "typed" ? ["out", "A code can arrive or not, but nobody can say yes by mistake. They would have to get you to read it out."] : tap ? ["maybe", "It takes one tired yes, at three in the morning."] : ["out", "You would need the number on their screen. If somebody rings and tells you a number to type, that is the thief."]),
  sim: ({ asks, second, number }) => (!asks ? ["out", "No phone number has any part in it."] : !second ? ["in", "They do not even need the number. The password is enough."] : number ? ["in", "The code goes to whoever has the number, and that is now the thief."] : ["out", "The app is on your phone, and does not move with the number."]),
  list: ({ asks, second, shared }) => (!asks ? ["out", "The site only has a public key. It can check an answer, but not make one."] : shared ? ["maybe", "The secret behind your codes may be in the same records. A weak password can be found from its hash."] : second ? ["out", "A weak password can be found from its hash, but the other half is not in the records."] : ["maybe", "The site should only have a hash. If your password is a weak one, or used elsewhere, they will find it."]),
  device: () => ["in", "It waits until you have signed in, then takes the cookie. It does not matter how you got it."],
  desk: () => ["maybe", "If the help desk believes them, they get a new password, a new phone or a new passkey, all their own. Only the help desk's own checks can stop it."]
};
export const outcome = (kind, attack) => { const [result, words] = RULES[attack](KINDS[kind]); return { result, words }; };
export const score = (kind) => Object.keys(ATTACKS).filter((attack) => outcome(kind, attack).result === "out").length;
