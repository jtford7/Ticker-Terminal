// Builds and grades vertical spreads and iron condors from a single-
// expiration options chain. Like optionsOpportunities.js, this is a new
// heuristic model -- nothing here existed in the codebase before. Pricing
// uses each leg's own mid price (no slippage/commission modeling) and POP
// uses the zero-drift lognormal model from optionsOpportunities.js.

import { probAbove, probBelow, blackScholesCall, blackScholesPut } from './optionsOpportunities.js';

function clamp(v, lo = 0, hi = 100) {
  return Math.min(hi, Math.max(lo, v));
}

const MAX_SPREAD_PCT_GATE = 25;
const MIN_SCORE_GATE = 35;

function legSpreadPct(leg) {
  if (leg.mid == null || leg.mid <= 0 || leg.bid == null || leg.ask == null) return null;
  return ((leg.ask - leg.bid) / leg.mid) * 100;
}

function legLiquidityOk(leg) {
  const spreadPct = legSpreadPct(leg);
  return spreadPct == null || spreadPct <= MAX_SPREAD_PCT_GATE;
}

function scoreStrategy({ pop, rr, edge, longLeg, shortLeg }) {
  // -- POP (45): the single biggest driver of whether a defined-risk trade
  // actually works out --
  const popScore = pop != null ? clamp(pop) : 50;

  // -- reward:risk (25): normalized so ~1.0 R/R lands mid-scale, better
  // ratios score higher, capped so an extreme long-shot ratio on a near-zero
  // POP trade doesn't dominate --
  const rrScore = rr != null ? clamp(rr * 40) : 30;

  // -- liquidity (20): average of both legs' bid/ask spread tightness --
  const legs = [longLeg, shortLeg].filter(Boolean);
  const spreadPcts = legs.map(legSpreadPct).filter((v) => v != null);
  const liquidityScore = spreadPcts.length > 0 ? clamp(100 - (spreadPcts.reduce((a, b) => a + b, 0) / spreadPcts.length) * 3) : 50;

  // -- edge (10): priced fairness vs. realized-vol fair value --
  const edgeScore = edge != null ? clamp(50 + edge) : 50;

  return (popScore * 45 + rrScore * 25 + liquidityScore * 20 + edgeScore * 10) / 100;
}

function edgeVsRealizedVol(kind, legs, S, t, realizedVolPct) {
  if (realizedVolPct == null) return null;
  const hv = realizedVolPct / 100;
  const priceLeg = (leg, useHv) => {
    const iv = useHv ? hv : leg.iv;
    return leg.side === 'call' ? blackScholesCall(S, leg.strike, t, iv) : blackScholesPut(S, leg.strike, t, iv);
  };
  const marketNet = legs.reduce((sum, leg) => sum + (leg.direction === 'long' ? -leg.mid : leg.mid), 0);
  const fairNet = legs.reduce((sum, leg) => {
    const fv = priceLeg(leg, true);
    if (fv == null) return sum;
    return sum + (leg.direction === 'long' ? -fv : fv);
  }, 0);
  if (!Number.isFinite(marketNet) || !Number.isFinite(fairNet) || fairNet === 0) return null;
  // Positive = the market's net price is more favorable to us (higher
  // credit or lower debit) than the realized-vol fair value suggests.
  return ((marketNet - fairNet) / Math.abs(fairNet)) * 100;
}

function buildVertical({ kind, longLeg, shortLeg, S, t, realizedVolPct }) {
  if (!legLiquidityOk(longLeg) || !legLiquidityOk(shortLeg)) return null;
  const width = Math.abs(shortLeg.strike - longLeg.strike);
  if (width <= 0) return null;

  const isCredit = kind === 'bull_put' || kind === 'bear_call';
  const netMid = isCredit ? shortLeg.mid - longLeg.mid : longLeg.mid - shortLeg.mid;
  if (!(netMid > 0)) return null;

  const maxProfit = isCredit ? netMid : width - netMid;
  const maxLoss = isCredit ? width - netMid : netMid;
  if (!(maxProfit > 0) || !(maxLoss > 0)) return null;

  let breakeven;
  let pop;
  if (kind === 'bull_call') {
    breakeven = longLeg.strike + netMid;
    pop = probAbove(breakeven, S, t, longLeg.iv);
  } else if (kind === 'bear_put') {
    breakeven = longLeg.strike - netMid;
    pop = probBelow(breakeven, S, t, longLeg.iv);
  } else if (kind === 'bull_put') {
    breakeven = shortLeg.strike - netMid;
    pop = probAbove(breakeven, S, t, shortLeg.iv);
  } else {
    // bear_call
    breakeven = shortLeg.strike + netMid;
    pop = probBelow(breakeven, S, t, shortLeg.iv);
  }

  const rr = maxProfit / maxLoss;
  const legsWithDirection = [
    { ...longLeg, direction: 'long' },
    { ...shortLeg, direction: 'short' },
  ];
  const edge = edgeVsRealizedVol(kind, legsWithDirection, S, t, realizedVolPct);
  const score = scoreStrategy({ pop, rr, edge, longLeg, shortLeg });

  return {
    kind,
    legs: legsWithDirection,
    isCredit,
    netMid,
    width,
    maxProfit,
    maxLoss,
    breakeven,
    pop,
    rr,
    edge,
    score,
    expiration: longLeg.expiration,
    dte: longLeg.dte,
    verdict: legLiquidityOk(longLeg) && legLiquidityOk(shortLeg) && score >= MIN_SCORE_GATE ? verdictForScore(score) : null,
  };
}

function verdictForScore(score) {
  if (score >= 70) return 'Strong Candidate';
  if (score >= 50) return 'Tradable';
  return 'Marginal';
}

const STRATEGY_LABELS = {
  bull_call: 'Bull Call Spread',
  bear_put: 'Bear Put Spread',
  bull_put: 'Bull Put Spread',
  bear_call: 'Bear Call Spread',
};

// Generates every reasonably-spaced vertical (both directions, debit and
// credit) from the calls and puts in a single-expiration chain. `maxWidth`
// bounds how far apart the two legs can be so this doesn't explode
// combinatorially on a wide chain.
export function generateVerticals(contracts, ctx, { maxPairsPerKind = 6 } = {}) {
  const { price, realizedVolPct } = ctx;
  if (!Array.isArray(contracts) || price == null) return [];

  const calls = contracts.filter((c) => c.side === 'call' && c.strike != null && c.mid != null && c.dte != null).sort((a, b) => a.strike - b.strike);
  const puts = contracts.filter((c) => c.side === 'put' && c.strike != null && c.mid != null && c.dte != null).sort((a, b) => a.strike - b.strike);

  const out = [];

  function addPairs(sorted, kindLower, kindUpper) {
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length && j <= i + maxPairsPerKind; j++) {
        const lower = sorted[i];
        const upper = sorted[j];
        const t = lower.dte / 365;
        if (!(t > 0)) continue;

        const bullResult = buildVertical({ kind: kindLower, longLeg: lower, shortLeg: upper, S: price, t, realizedVolPct });
        if (bullResult) out.push(bullResult);

        const bearResult = buildVertical({ kind: kindUpper, longLeg: upper, shortLeg: lower, S: price, t, realizedVolPct });
        if (bearResult) out.push(bearResult);
      }
    }
  }

  addPairs(calls, 'bull_call', 'bear_call');
  addPairs(puts, 'bull_put', 'bear_put');

  return out.filter((r) => r.verdict != null).sort((a, b) => b.score - a.score);
}

// Combines the single best-scoring bull put spread and bear call spread
// (both below/above price respectively) into an iron condor, if both exist.
export function buildIronCondor(verticals) {
  const bestPut = verticals.find((v) => v.kind === 'bull_put');
  const bestCall = verticals.find((v) => v.kind === 'bear_call');
  if (!bestPut || !bestCall) return null;

  const totalCredit = bestPut.netMid + bestCall.netMid;
  const maxLoss = Math.max(bestPut.maxLoss, bestCall.maxLoss) - Math.min(bestPut.netMid, bestCall.netMid);
  const maxProfit = totalCredit;
  const rr = maxLoss > 0 ? maxProfit / maxLoss : null;
  // POP the underlying stays between both breakevens.
  const pop =
    bestPut.pop != null && bestCall.pop != null
      ? clamp(100 - (100 - bestPut.pop) - (100 - bestCall.pop))
      : null;
  const edgeParts = [bestPut.edge, bestCall.edge].filter((v) => v != null);
  const edge = edgeParts.length > 0 ? edgeParts.reduce((a, b) => a + b, 0) / edgeParts.length : null;
  const score = scoreStrategy({ pop, rr, edge });

  return {
    kind: 'iron_condor',
    puts: bestPut,
    calls: bestCall,
    totalCredit,
    maxProfit,
    maxLoss: maxLoss > 0 ? maxLoss : null,
    rr,
    pop,
    score,
    expiration: bestPut.expiration,
    dte: bestPut.dte,
    verdict: maxLoss > 0 && score >= MIN_SCORE_GATE ? verdictForScore(score) : null,
  };
}

export { STRATEGY_LABELS, MAX_SPREAD_PCT_GATE, MIN_SCORE_GATE };
