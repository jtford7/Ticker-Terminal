// Risk-free-rate-aware Black-Scholes, plus the probability primitives the
// Options > Analytics tab is built on (probability of finishing ITM,
// probability of profit past a breakeven, probability of finishing beyond
// an arbitrary price target, and probability of *touching* that target at
// any point before expiration).
//
// Why this exists next to the zero-rate helpers already in
// optionsOpportunities.js: those deliberately assume r = 0 and feed the
// heuristic Opportunities/Strategies scores, where a couple of points of
// drift wouldn't change a ranking. The Analytics tab publishes raw
// probabilities that a trader will compare directly against Thinkorswim /
// OptionStrat, and those platforms discount at a real short rate -- with
// r = 0 a 6-month 5%-OTM call's "Prob ITM" comes out ~1.5-2 points low,
// which is exactly the magnitude the comparison is meant to catch. So the
// analytics path carries r through, and the pre-existing scoring path is
// left alone (changing it would silently move every score on the
// Opportunities and Strategies tabs).
//
// No external stats/quant dependency: erf below is the standard
// Abramowitz & Stegun 7.1.26 rational approximation (~1.5e-7 max absolute
// error), which is three orders of magnitude tighter than the ~1-2% match
// this is judged against.

// Short-rate default when FRED isn't configured (no key) or hasn't loaded.
// A 3-month T-bill is the conventional discount rate for listed options;
// 4.5% is roughly where it has sat recently. Overridden by the live DGS3MO
// reading whenever the macro snapshot is available -- see
// resolveRiskFreeRate() in optionsAnalytics.js.
export const RISK_FREE_RATE_FALLBACK = 0.045;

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

// d1/d2 with a live short rate and (optionally) a continuous dividend
// yield. Every caller below guards on this returning null rather than
// producing NaN for a degenerate input (expired contract, zero IV, a
// contract whose IV came back missing from the chain).
export function d1d2(S, K, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  if (!(S > 0) || !(K > 0) || !(t > 0) || !(iv > 0)) return null;
  const vt = iv * Math.sqrt(t);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * iv * iv) * t) / vt;
  return { d1, d2: d1 - vt, vt };
}

export function bsPrice(side, S, K, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  const d = d1d2(S, K, t, iv, r, q);
  if (!d) return null;
  const df = Math.exp(-r * t);
  const dq = Math.exp(-q * t);
  return side === 'call'
    ? S * dq * normalCdf(d.d1) - K * df * normalCdf(d.d2)
    : K * df * normalCdf(-d.d2) - S * dq * normalCdf(-d.d1);
}

// --- terminal-distribution probabilities (where the stock *finishes*) ---

// P(S_T > threshold) as a percentage, under the risk-neutral lognormal
// distribution. N(d2) is exactly the "Prob OTM" / "Prob ITM" number
// Thinkorswim shows for a call at that strike, which is why the analytics
// table can be compared against it directly.
export function probFinishAbove(threshold, S, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  const d = d1d2(S, threshold, t, iv, r, q);
  if (!d) return null;
  return normalCdf(d.d2) * 100;
}

export function probFinishBelow(threshold, S, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  const above = probFinishAbove(threshold, S, t, iv, r, q);
  return above == null ? null : 100 - above;
}

// Probability the contract expires in the money: above the strike for a
// call, below it for a put. Distinct from probability of *profit*, which
// has to clear the premium paid as well -- see probOfProfit().
export function probItm(side, S, K, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  return side === 'call' ? probFinishAbove(K, S, t, iv, r, q) : probFinishBelow(K, S, t, iv, r, q);
}

// Probability of profit for a single long contract held to expiration:
// the stock has to clear the breakeven (strike ± premium), not just the
// strike. Ignores early exit and assignment, same caveat as everywhere
// else in this app.
export function probOfProfit(side, breakeven, S, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  return side === 'call' ? probFinishAbove(breakeven, S, t, iv, r, q) : probFinishBelow(breakeven, S, t, iv, r, q);
}

// --- first-passage probability (whether the stock ever *touches*) ---

// Probability the underlying trades through `barrier` at any time between
// now and expiration, rather than merely finishing beyond it. Closed-form
// first-passage probability for geometric Brownian motion with log-drift
// nu = r - q - sigma^2/2:
//
//   up   (B > S), a = ln(B/S) > 0:
//     N((-a + nu*T) / (sigma*sqrt(T))) + e^(2*nu*a/sigma^2) * N((-a - nu*T) / (sigma*sqrt(T)))
//   down (B < S), a = ln(B/S) < 0:
//     N(( a - nu*T) / (sigma*sqrt(T))) + e^(2*nu*a/sigma^2) * N(( a + nu*T) / (sigma*sqrt(T)))
//
// With near-zero drift this collapses to the familiar "touch is about
// twice finish" rule of thumb; the exact form is used here because that
// approximation drifts badly for long-dated or high-IV cases. This is the
// number Thinkorswim labels "Prob Touch".
export function probTouch(barrier, S, t, iv, r = RISK_FREE_RATE_FALLBACK, q = 0) {
  if (!(S > 0) || !(barrier > 0) || !(t > 0) || !(iv > 0)) return null;
  if (barrier === S) return 100;
  const a = Math.log(barrier / S);
  const nu = r - q - 0.5 * iv * iv;
  const sigT = iv * Math.sqrt(t);
  const exponent = (2 * nu * a) / (iv * iv);
  // e^exponent overflows to Infinity for extreme drift/vol combinations;
  // the whole expression is a probability, so clamp rather than emit NaN.
  const reflect = Math.exp(Math.min(exponent, 700));
  const p =
    a > 0
      ? normalCdf((-a + nu * t) / sigT) + reflect * normalCdf((-a - nu * t) / sigT)
      : normalCdf((a - nu * t) / sigT) + reflect * normalCdf((a + nu * t) / sigT);
  return Math.min(100, Math.max(0, p * 100));
}
