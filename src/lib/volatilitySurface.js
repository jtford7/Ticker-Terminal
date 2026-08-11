import { computeAtmIv } from './optionsChain.js';

// Groups a multi-expiration chain fetch into one ATM-IV point per
// expiration (the term structure) -- assumes `contracts` spans more than
// one expiration, i.e. came from a chain fetch with no `dte`/`expiration`
// filter.
export function computeTermStructure(contracts, price) {
  if (!Array.isArray(contracts) || price == null) return [];
  const byExpiration = new Map();
  for (const c of contracts) {
    if (c.expiration == null || c.dte == null) continue;
    if (!byExpiration.has(c.expiration)) byExpiration.set(c.expiration, []);
    byExpiration.get(c.expiration).push(c);
  }
  const points = [];
  for (const [expiration, group] of byExpiration) {
    const atmIv = computeAtmIv(group, price);
    if (atmIv == null) continue;
    const dte = group[0].dte;
    const expectedMovePct = (price * atmIv * Math.sqrt(dte / 365) * 2) / price; // ~2-sigma range as a %, rough visual cue only
    points.push({ expiration, dte, atmIv: atmIv * 100, expectedMovePct: expectedMovePct * 100 });
  }
  return points.sort((a, b) => a.dte - b.dte);
}

// IV by strike (calls and puts separately) at the nearest (front)
// expiration in the chain -- the IV "smile".
export function computeSmile(contracts, price) {
  if (!Array.isArray(contracts) || contracts.length === 0) return { expiration: null, dte: null, calls: [], puts: [] };
  const minDte = Math.min(...contracts.map((c) => c.dte).filter((v) => v != null));
  const front = contracts.filter((c) => c.dte === minDte && c.iv != null && c.strike != null);
  const calls = front
    .filter((c) => c.side === 'call')
    .map((c) => ({ x: c.strike, y: c.iv * 100 }))
    .sort((a, b) => a.x - b.x);
  const puts = front
    .filter((c) => c.side === 'put')
    .map((c) => ({ x: c.strike, y: c.iv * 100 }))
    .sort((a, b) => a.x - b.x);
  return { expiration: front[0]?.expiration ?? null, dte: minDte, calls, puts };
}
