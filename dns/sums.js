// The sums behind the two charts. Every one assumes that operators fail, or turn, independently.
export const allGone = (chance, count) => chance ** count;
export const anyTurned = (chance, count) => 1 - (1 - chance) ** count;
const choose = (n, k) => { let out = 1; for (let i = 1; i <= k; i++) out = (out * (n - k + i)) / i; return out; };
/** A certificate company looks once from its main place, and from `remote` others, of which `spare` may disagree. */
export function fooled(share, remote = 0, spare = 0) {
  let agree = 0;
  for (let k = remote - spare; k <= remote; k++) agree += choose(remote, k) * share ** k * (1 - share) ** (remote - k);
  return share * agree;
}
