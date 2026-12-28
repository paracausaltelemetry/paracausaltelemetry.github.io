// Quantum (/quantum/): sharing a key one photon at a time, so that anybody who listens
// leaves a mark (Bennett and Brassard, 1984). A photon is an arrow too, and a filter asks
// it one question. No page and no network, so the tests share it.

export const FILTERS = ["+", "×"]; const TILT = [0, 45];
// The way a bit is sent: along the filter for 0, and across it for 1.
export const angle = (filter, bit) => TILT[filter] + bit * 90;
// The chance that a photon at this angle shows 0 through this filter: how far it lies along it, squared.
export const chance = (degrees, filter) => { const along = Math.cos((degrees - TILT[filter]) * Math.PI / 180) ** 2; return along < 1e-12 ? 0 : along > 1 - 1e-12 ? 1 : along; };
const coin = (random) => (random() < 0.5 ? 0 : 1); const see = (degrees, filter, random) => (random() < chance(degrees, filter) ? 0 : 1);

export const photon = (listening, random = Math.random) => {
  const bit = coin(random), filter = coin(random); let on = angle(filter, bit); let spy = null; if (listening) { const with_ = coin(random), saw = see(on, with_, random); spy = { filter: with_, saw }; on = angle(with_, saw); }
  const theirs = coin(random), saw = see(on, theirs, random); const kept = theirs === filter; return { bit, filter, sent: angle(filter, bit), spy, arrives: on, theirs, saw, kept, wrong: kept && saw !== bit };
};
export const send = (count, listening, random = Math.random) => Array.from({ length: count }, () => photon(listening, random));
export const tally = (all) => { const kept = all.filter((one) => one.kept); return { sent: all.length, kept: kept.length, wrong: kept.filter((one) => one.wrong).length, key: kept.map((one) => one.bit).join(""), theirs: kept.map((one) => one.saw).join("") }; };
// A listener picks the wrong filter half the time, and half of those come out wrong: one in four.
export const SPOILT = 0.25; export const caught = (compared) => 1 - (1 - SPOILT) ** compared;
export const tellPhoton = (one) => {
  const how = (filter) => (filter ? "slanted" : "upright"); const parts = [`You send a ${one.bit} through the ${how(one.filter)} filter.`];
  if (one.spy) parts.push(one.spy.filter === one.filter ? `The listener happens to use the same filter, reads ${one.spy.saw}, and sends on an exact copy. Nobody can tell.` : `The listener uses the ${how(one.spy.filter)} one. The photon lies halfway between its two answers, so it shows ${one.spy.saw} by chance, and what goes on from here is no longer what you sent.`);
  if (!one.kept) parts.push(`The other end uses the ${how(one.theirs)} filter, which is not the one you used, so you both throw this one away.`); else if (one.wrong) parts.push(`The other end uses the same filter as you and should see ${one.bit}. It sees ${one.saw}. Somebody has been listening.`); else parts.push(`The other end uses the same filter as you and sees ${one.saw}. You both keep it.`); return parts.join(" ");
};
