// How a web page works (/web-pages/): a page runs on the visitor's own computer, so the visitor can
// change it. What a made-up shop's page asks for, what was changed before it was sent, and what the
// shop does with it, worked out by running the shop's rules on the request. It has no page, so
// tests/web-pages/run.mjs checks it.

const PRICE = 9, POINTS = 100, HAVE = 40, MINE = 1042, ORDERS = [1040, 1049]; // pounds, points for a free mug, points you have, your order, the orders there are
export const CHECKS = [
  { id: "price", name: "Looks up the price itself", what: "and pays no heed to the one that was sent" },
  { id: "amount", name: "Checks the number", what: "a whole one, from 1 to 20" },
  { id: "points", name: "Counts your points itself", what: `you have ${HAVE}, and a mug takes ${POINTS}` },
  { id: "owner", name: "Asks whose order it is", what: "and shows you only your own" },
  { id: "role", name: "Asks if you may do that", what: "only the shop's own staff may" }
];
// A request is one of three kinds. `fields` are the parts that a page fills in.
export const KINDS = {
  buy: { line: () => "POST /buy", fields: [["item", "mug", true], ["number", "2"], ["price", "9.00"], ["points", "no"]] },
  order: { line: (f) => `GET /orders/${f.order}`, fields: [["order", String(MINE)]] },
  remove: { line: () => "DELETE /mugs/7", fields: [] }
};
/** What was changed. `page` is what the page itself does about it, for somebody who does not reach behind it. */
export const TRIES = [
  { id: "price", kind: "buy", name: "The price", set: { price: "0.01" }, needs: "price", page: "You cannot see it. The price is in a hidden box of the form, and is sent back with your order." },
  { id: "number", kind: "buy", name: "The number", set: { number: "-3" }, needs: "amount", page: "The box lets you type nothing below 1." },
  { id: "points", kind: "buy", name: "The points", set: { points: "yes" }, needs: "points", page: `The button "Pay with points" is grey, as you have too few.` },
  { id: "order", kind: "order", name: "The address", set: { order: String(MINE + 1) }, needs: "owner", page: "There is a link to your own order, and none to anybody else's." },
  { id: "remove", kind: "remove", name: "A hidden button", set: {}, needs: "role", page: `The button "Take this mug off the shop" is left out of the page for customers.` },
  { id: "none", kind: "buy", name: "Nothing", set: {}, needs: null, page: "Nothing was changed. This is an honest order." }
];
export const TRY = Object.fromEntries(TRIES.map((one) => [one.id, one]));
export const request = (id, more = {}) => ({ kind: TRY[id].kind, fields: { ...Object.fromEntries(KINDS[TRY[id].kind].fields.map(([name, value]) => [name, value])), ...TRY[id].set, ...more } });
/** The fields that are not as the page would have sent them. */
export const changed = ({ kind, fields }) => (kind === "remove" ? ["line"] : KINDS[kind].fields.filter(([name, value]) => fields[name].trim() !== value && !(name === "number" && honest(fields[name]))).map(([name]) => name));
const honest = (text) => /^\d{1,2}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 20;
const number = (text) => (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text.trim()) ? Number(text) : NaN);
const money = (n) => `£${Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** What the shop does with a request. `wrong` is true when the visitor gets what they should not have. */
export const serve = ({ kind, fields }, on) => {
  const no = (title, say) => ({ answer: "Refused", title, say, wrong: false, lines: [] });
  if (kind === "remove") return on.has("role") ? no("The shop says no", "It knows from your cookie that you are a customer, and customers may not do this. That the button was hidden had nothing to do with it.") : { answer: "Done", title: "The mug is gone from the shop", say: "The shop did as it was asked, and never looked at who was asking. A button that is left out of a page is hidden, not locked.", wrong: true, lines: [["Mug", "taken off the shop"]] };
  if (kind === "order") {
    const id = number(fields.order), there = Number.isInteger(id) && id >= ORDERS[0] && id <= ORDERS[1], mine = id === MINE;
    if (!there) return no("There is no such order", "Nothing was found under that number.");
    if (mine) return { answer: "Shown", title: "Your own order", say: "It is yours, so this is how it should be.", wrong: false, lines: [["Order", id], ["For", "you"], ["Two mugs", money(18)]] };
    return on.has("owner") ? no("There is no such order, for you", "The shop looked at whose order it is. It does not even say that there is one.") : { answer: "Shown", title: "Somebody else's order", say: "One more than your own number, and there is another customer's name, address and order. Nobody had to break in. With all the numbers, one after the other, you would have all the customers.", wrong: true, lines: [["Order", id], ["For", "another customer"], ["Their name, address and order", "all there"]] };
  }
  const many = number(fields.number), asked = number(fields.price), free = fields.points.trim().toLowerCase() === "yes";
  if (on.has("amount") && !(Number.isInteger(many) && many >= 1 && many <= 20)) return no("The shop says no", "The number has to be a whole one, from 1 to 20. The page says so too, but only the shop's own check counts.");
  if (Number.isNaN(many)) return { answer: "Breaks", title: "The shop's program falls over", say: "It was given a word where it needed a number, and nobody had thought of that.", wrong: true, lines: [["Error", "500"]] };
  if (free && on.has("points") && HAVE < POINTS * many) return no("The shop says no", `It keeps the count of your points itself. There are ${HAVE}, and this takes ${(POINTS * many).toLocaleString("en-GB")}.`);
  if (!free && !on.has("price") && Number.isNaN(asked)) return { answer: "Breaks", title: "The shop's program falls over", say: "It was given a word where it needed a price, and nobody had thought of that.", wrong: true, lines: [["Error", "500"]] };
  const each = free ? 0 : on.has("price") ? PRICE : asked, total = Math.round(each * many * 100) / 100, due = Math.round(PRICE * many * 100) / 100, sane = Number.isInteger(many) && many >= 1 && many <= 20;
  const lines = [[`${many} ${many === 1 ? "mug" : "mugs"}, at ${free ? `${POINTS} points` : `${each < 0 ? "-" : ""}${money(each)}`}`, free ? "free" : `${total < 0 ? "-" : ""}${money(total)}`], ["You pay", total < 0 ? `-${money(total)}` : money(total)]];
  if (free) { const rest = HAVE - POINTS * many; return { answer: "Sold", title: rest < 0 ? `You have ${rest.toLocaleString("en-GB")} points` : rest > HAVE ? "The shop gives you points" : "Paid with points", say: rest < 0 ? "The page knew that you had too few, and the shop did not count. The mugs are free." : "A number below nothing turns a payment into a gift.", wrong: rest !== HAVE, lines: [...lines, ["Points left", rest.toLocaleString("en-GB")]] }; }
  if (total < 0) return { answer: "Sold", title: `The shop pays you ${money(total)}`, say: "A number below nothing turns the sum round. Each part of the sum was right.", wrong: true, lines };
  if (sane && total === due) return { answer: "Sold", title: many === 2 && asked === PRICE ? "An honest order" : `You pay ${money(total)}`, say: asked === PRICE ? "The shop's sum and the page's sum are the same." : "You may send any price you like. The shop never reads it.", wrong: false, lines };
  if (total > due) return { answer: "Sold", title: `You pay ${money(total)}`, say: "You have changed it to your own cost. The shop takes what it is given.", wrong: false, lines };
  return { answer: "Sold", title: sane ? `${many === 1 ? "A mug" : `${many} mugs`} for ${money(total)}` : `The shop sells ${many} mugs`, say: total < due ? "The price came from the page, and the page was in your hands. The shop believed it." : "The shop never looked at the number. Whoever packs it will have to ring you.", wrong: true, lines };
};
/** The first check that would have stopped it, when it got through. */
export const missing = (asked, on) => (serve(asked, on).wrong ? CHECKS.find((one) => !on.has(one.id) && !serve(asked, new Set([...on, one.id])).wrong) ?? null : null);
