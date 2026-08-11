// Ranks live options-chain contracts by a heuristic 0-100 score and a model
// Risk-Adjusted Return (RAR), the same methodology shape as the rest of this
// app's scoring (clamp()'d linear bands documented inline) -- not a
// backtested or validated model. Nothing here existed before; every
// probability/pricing number below is a standard zero-rate Black-Scholes
// approximation (no dividend yield, no risk-free-rate drift), consistent
// with the zero-drift expected-move calc already used in optionsChain.js.

function clamp(v, lo = 0, hi = 100) {
  return Math.min(hi, Math.max(lo, v));
}

// Abramowitz & Stegun 7.1.26 erf approximation (~1e-7 max error) -- good
// enough for a POP estimate, no external stats library needed.
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * ax);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(x) {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

// Zero-rate, zero-dividend Black-Scholes -- d1/d2 with r=0, q=0.
function d1d2(S, K, t, iv) {
  if (!(S > 0) || !(K > 0) || !(t > 0) || !(iv > 0)) return null;
  const d1 = (Math.log(S / K) + 0.5 * iv * iv * t) / (iv * Math.sqrt(t));
  const d2 = d1 - iv * Math.sqrt(t);
  return { d1, d2 };
}

export function blackScholesCall(S, K, t, iv) {
  const d = d1d2(S, K, t, iv);
  if (!d) return null;
  return S * normalCdf(d.d1) - K * normalCdf(d.d2);
}

export function blackScholesPut(S, K, t, iv) {
  const d = d1d2(S, K, t, iv);
  if (!d) return null;
  return K * normalCdf(-d.d2) - S * normalCdf(-d.d1);
}

// P(S_T > threshold) / P(S_T < threshold) under a zero-drift lognormal price
// model -- the building blocks for POP across single contracts and
// multi-leg spreads alike (see optionsStrategies.js).
export function probAbove(threshold, S, t, iv) {
  const d = d1d2(S, threshold, t, iv);
  if (!d) return null;
  return normalCdf(d.d2) * 100;
}

export function probBelow(threshold, S, t, iv) {
  const above = probAbove(threshold, S, t, iv);
  return above == null ? null : 100 - above;
}

// Probability the underlying finishes beyond the contract's breakeven by
// expiration (i.e. probability of profit if held to expiry). This is a
// simplification real traders should not treat as a precise probability --
// it ignores early exit, assignment, and any real-world drift.
export function computePop(side, breakeven, S, t, iv) {
  return side === 'call' ? probAbove(breakeven, S, t, iv) : probBelow(breakeven, S, t, iv);
}

// Model Risk-Adjusted Return: (expected payoff capped at the 1-sigma
// favorable-move target minus premium paid) / premium. The capped payoff is
// the Black-Scholes value of a call/put spread to that target -- long this
// strike, short the target strike -- so it credits partial wins between the
// strike and the target instead of treating anything short of the full
// target as a total loss.
export function computeRar(side, strike, premium, S, t, iv, expectedMove) {
  if (!(premium > 0) || expectedMove == null) return null;
  const target = side === 'call' ? S + expectedMove : S - expectedMove;
  if (target <= 0) return null;
  const cappedPayoff =
    side === 'call'
      ? (blackScholesCall(S, strike, t, iv) ?? 0) - (blackScholesCall(S, target, t, iv) ?? 0)
      : (blackScholesPut(S, strike, t, iv) ?? 0) - (blackScholesPut(S, target, t, iv) ?? 0);
  if (cappedPayoff == null) return null;
  return ((cappedPayoff - premium) / premium) * 100;
}

// "Edge": how cheap/expensive this contract is vs. a fair value repriced
// using the ticker's own realized (historical) volatility instead of the
// market's implied volatility -- a different question from RAR (capped
// upside potential): this asks whether the market is over/underpricing the
// option relative to how much the stock has actually been moving lately.
export function computeEdge(side, strike, mid, S, t, realizedVolPct) {
  if (!(mid > 0) || realizedVolPct == null) return null;
  const hv = realizedVolPct / 100;
  const fairValue = side === 'call' ? blackScholesCall(S, strike, t, hv) : blackScholesPut(S, strike, t, hv);
  if (fairValue == null) return null;
  return ((fairValue - mid) / mid) * 100;
}

const MIN_SCORE_GATE = 38;
const MAX_SPREAD_PCT_GATE = 25;

// Component weights sum to 100 -- each contributes that many points at its
// own max, scaled by a 0-100 sub-score.
const WEIGHTS = {
  liquidity: 30,
  pop: 20,
  breakevenVsMove: 8,
  moneyness: 8,
  theta: 12,
  dte: 7,
  volValuation: 8,
  earningsCrush: 7,
};

function verdictForScore(score, spreadPct) {
  if (spreadPct > MAX_SPREAD_PCT_GATE || score < MIN_SCORE_GATE) return null; // gated out
  if (score >= 70) return 'Strong Candidate';
  if (score >= 50) return 'Tradable';
  return 'Marginal';
}

// Scores one contract. `ctx` carries the stock-level inputs shared by every
// contract in the chain (price, realized vol for IV/HV, days to earnings).
export function scoreOpportunity(contract, ctx) {
  const { price, ivHvRatio, daysToEarnings, realizedVolPct } = ctx;
  const { strike, side, mid, bid, ask, openInterest, volume, iv, theta, dte } = contract;
  if (price == null || strike == null || mid == null || iv == null || dte == null || dte <= 0) return null;

  const t = dte / 365;
  const spreadPct = ask > 0 && bid >= 0 ? ((ask - bid) / mid) * 100 : null;
  const expectedMove = price * iv * Math.sqrt(t);
  const breakeven = side === 'call' ? strike + mid : strike - mid;
  const pop = computePop(side, breakeven, price, t, iv);
  const rar = computeRar(side, strike, mid, price, t, iv, expectedMove);
  const edge = computeEdge(side, strike, mid, price, t, realizedVolPct);

  // -- liquidity (30): spread tightness, open interest, volume --
  const spreadScore = spreadPct != null ? clamp(100 - spreadPct * 3) : 0;
  const oiScore = openInterest != null ? clamp(22 * Math.log10(openInterest + 1)) : 0;
  const volScore = volume != null ? clamp(22 * Math.log10(volume + 1)) : 0;
  const liquidityScore = (spreadScore + oiScore + volScore) / 3;

  // -- model POP (20) --
  const popScore = pop != null ? clamp(pop) : 0;

  // -- breakeven vs expected move (8): reward a breakeven the underlying can
  // plausibly reach within one expected move --
  const breakevenDist = Math.abs(breakeven - price);
  const breakevenScore = expectedMove > 0 ? clamp(100 - (breakevenDist / expectedMove) * 60) : 0;

  // -- moneyness (8): favor near-the-money over deep OTM lottery strikes --
  const moneynessDistPct = (Math.abs(strike - price) / price) * 100;
  const moneynessScore = clamp(100 - moneynessDistPct * 6);

  // -- theta (12): smaller daily decay as a % of premium is better for a
  // long-premium buyer --
  const thetaPctOfPremium = theta != null && mid > 0 ? (Math.abs(theta) / mid) * 100 : null;
  const thetaScore = thetaPctOfPremium != null ? clamp(100 - thetaPctOfPremium * 12) : 50;

  // -- DTE (7): centered on ~35 days -- long enough to be wrong and still
  // recover, short enough that capital isn't tied up forever --
  const dteScore = clamp(100 - Math.abs(dte - 35) * 1.5);

  // -- vol valuation (8): cheap IV relative to this ticker's realized vol
  // favors buying premium --
  const volValuationScore = ivHvRatio != null ? clamp(100 - (ivHvRatio - 1) * 100) : 50;

  // -- earnings/crush (7): a full score if expiration falls before the next
  // print, a penalty if the contract's life spans an earnings-driven IV
  // crush it wasn't necessarily priced to capture --
  const earningsCrushScore = daysToEarnings == null ? 70 : daysToEarnings > dte ? 100 : 30;

  const score =
    (liquidityScore * WEIGHTS.liquidity +
      popScore * WEIGHTS.pop +
      breakevenScore * WEIGHTS.breakevenVsMove +
      moneynessScore * WEIGHTS.moneyness +
      thetaScore * WEIGHTS.theta +
      dteScore * WEIGHTS.dte +
      volValuationScore * WEIGHTS.volValuation +
      earningsCrushScore * WEIGHTS.earningsCrush) /
    100;

  return {
    contract,
    spreadPct,
    expectedMove,
    breakeven,
    breakevenDist,
    pop,
    rar,
    edge,
    score,
    verdict: spreadPct != null ? verdictForScore(score, spreadPct) : null,
    subscores: {
      liquidityScore,
      popScore,
      breakevenScore,
      moneynessScore,
      thetaScore,
      dteScore,
      volValuationScore,
      earningsCrushScore,
    },
  };
}

// Scores every contract, drops anything gated out (spread too wide, score
// too low, or missing the inputs needed to score at all), and sorts by RAR
// descending (falling back to score when RAR can't be computed).
export function rankOpportunities(contracts, ctx) {
  if (!Array.isArray(contracts)) return [];
  return contracts
    .map((c) => scoreOpportunity(c, ctx))
    .filter((r) => r && r.verdict != null)
    .sort((a, b) => (b.rar ?? -Infinity) - (a.rar ?? -Infinity) || b.score - a.score);
}

export { MIN_SCORE_GATE, MAX_SPREAD_PCT_GATE, WEIGHTS };
