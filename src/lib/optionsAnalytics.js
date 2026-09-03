// The calculations behind Options > Analytics: per-strike probabilities,
// the "will it reach $X by <expiry>" target readout, and the max
// profit / max loss / reward-to-risk of a user-built vertical spread.
//
// Everything here is driven off the same shared options chain the rest of
// the Options pages use (see App.jsx) plus a live short rate -- no extra
// network calls, so it recomputes instantly as the user drags the target
// slider or picks different legs.
//
// The distinction the whole tab hangs on, since the two get conflated
// constantly:
//   * ITM %   -- probability the contract *finishes* past its strike.
//   * PoP %   -- probability the position *makes money*, i.e. finishes past
//                its breakeven (strike plus the premium you paid).
//   * Touch % -- probability the stock trades through the level at *any*
//                point before expiration, which is what matters if you plan
//                to close early rather than hold to expiry. Always the
//                largest of the three for an out-of-the-money level.

import {
  RISK_FREE_RATE_FALLBACK,
  probFinishAbove,
  probFinishBelow,
  probItm,
  probOfProfit,
  probTouch,
} from './blackScholes.js';

export { RISK_FREE_RATE_FALLBACK };

// FRED's DGS3MO (3-month treasury constant maturity) is the conventional
// short rate for pricing listed options, and is already fetched as part of
// the macro snapshot when a FRED key is configured. Falls back to the
// hardcoded default when there's no key, the series is stale, or the
// reading is implausible -- a bad rate would quietly skew every
// probability on the tab, so it's better to use the documented constant.
export function resolveRiskFreeRate(macroSnapshot) {
  const obs = macroSnapshot?.series?.treasury3m?.observations;
  const latest = Array.isArray(obs) && obs.length > 0 ? obs[0].value : null;
  if (typeof latest !== 'number' || !Number.isFinite(latest) || latest < 0 || latest > 25) {
    return { rate: RISK_FREE_RATE_FALLBACK, source: 'default', asOf: null };
  }
  return { rate: latest / 100, source: 'FRED DGS3MO', asOf: obs[0].date ?? null };
}

// Continuous dividend yield q, as a decimal, from the ticker's annual
// dividend-yield metric (a percentage). Threaded into every probability so
// a dividend payer's numbers line up with Thinkorswim, which discounts the
// forward: a yield of a few percent pulls a call's finish/ITM probability
// down (and a put's up) by more than the 1-2% match tolerance for anything
// beyond the front month, so leaving it at zero -- fine for a non-payer --
// would be the largest single source of drift for a KO or an MO. Returns
// null when the metric is unavailable, so the caller can be honest about
// whether a dividend was actually applied rather than quietly assuming 0%.
export function resolveDividendYield(dividendYieldPct) {
  if (typeof dividendYieldPct !== 'number' || !Number.isFinite(dividendYieldPct)) return null;
  // Guard against a mis-scaled metric (a decimal 0.03 vs a percent 3, or a
  // nonsense >40% reading) rather than skewing every probability with it.
  if (dividendYieldPct < 0 || dividendYieldPct > 40) return null;
  return dividendYieldPct / 100;
}

// Default price target: 5% in whichever direction the loaded lean points,
// rounded to a strike-like increment so the readout opens on a round number
// rather than $247.8135. Neutral defaults to the upside, matching how the
// brief framed the question ("chance to hit $245").
export function defaultTargetPrice(price, bias) {
  if (!(price > 0)) return null;
  const direction = bias === 'PUT' ? -1 : 1;
  const raw = price * (1 + direction * 0.05);
  const step = raw >= 200 ? 5 : raw >= 50 ? 1 : 0.5;
  return Math.round(raw / step) * step;
}

// Slider bounds: ±25% around the current price, wide enough to cover any
// realistic target for a monthly expiration without the slider becoming
// unusably coarse near the money.
export function targetPriceBounds(price) {
  if (!(price > 0)) return null;
  const step = price >= 200 ? 1 : price >= 50 ? 0.5 : 0.1;
  return {
    min: Math.max(step, Math.round((price * 0.75) / step) * step),
    max: Math.round((price * 1.25) / step) * step,
    step,
  };
}

// Green / amber / red banding for any 0-100 probability, so every
// probability column on the tab reads the same way at a glance.
export function probabilityTone(pct) {
  if (pct == null) return '';
  if (pct >= 60) return 'pos';
  if (pct >= 35) return 'amber';
  return 'neg';
}

function breakevenFor(side, strike, premium) {
  if (strike == null || premium == null) return null;
  return side === 'call' ? strike + premium : strike - premium;
}

/**
 * One analytics row per contract: the quoted market plus ITM %, PoP %, and
 * the probability of the stock touching that strike before expiration.
 * Contracts missing the inputs a probability needs (no IV, no mid, an
 * expired tenor) keep their quote columns and carry nulls, which the table
 * renders as "n/a" -- the same "n/a over a guess" convention as the rest of
 * this app.
 */
export function buildAnalyticsRows(contracts, { price, riskFreeRate = RISK_FREE_RATE_FALLBACK, dividendYield = 0, side } = {}) {
  if (!Array.isArray(contracts) || !(price > 0)) return [];
  return contracts
    .filter((c) => c.strike != null && (side == null || c.side === side))
    .map((c) => {
      const t = c.dte != null ? c.dte / 365 : null;
      const premium = c.mid ?? (c.bid != null && c.ask != null ? (c.bid + c.ask) / 2 : null);
      const breakeven = breakevenFor(c.side, c.strike, premium);
      const canPrice = t != null && t > 0 && c.iv > 0;
      return {
        contract: c,
        premium,
        breakeven,
        itmPct: canPrice ? probItm(c.side, price, c.strike, t, c.iv, riskFreeRate, dividendYield) : null,
        popPct: canPrice && breakeven != null ? probOfProfit(c.side, breakeven, price, t, c.iv, riskFreeRate, dividendYield) : null,
        touchPct: canPrice ? probTouch(c.strike, price, t, c.iv, riskFreeRate, dividendYield) : null,
      };
    })
    .sort((a, b) => b.contract.strike - a.contract.strike);
}

/**
 * "Does <symbol> reach $target by <expiration>?" -- the headline readout.
 *
 * IV comes from the chain's ATM implied volatility at the selected
 * expiration (per the brief: good enough, and it's the vol the market is
 * actually pricing that tenor at). A more exact answer would interpolate
 * the smile at the target strike; the difference is well inside the noise
 * of an IV that moves every tick.
 */
export function computeTargetProbability({ price, target, dte, iv, riskFreeRate = RISK_FREE_RATE_FALLBACK, dividendYield = 0 }) {
  if (!(price > 0) || !(target > 0) || !(dte > 0) || !(iv > 0)) return null;
  const t = dte / 365;
  const isUpside = target >= price;
  return {
    target,
    isUpside,
    // Probability of *finishing* beyond the target on expiration day.
    finishPct: isUpside ? probFinishAbove(target, price, t, iv, riskFreeRate, dividendYield) : probFinishBelow(target, price, t, iv, riskFreeRate, dividendYield),
    // Probability of trading through it at any point first -- the relevant
    // one if the plan is to close the position early.
    touchPct: probTouch(target, price, t, iv, riskFreeRate, dividendYield),
    movePct: ((target - price) / price) * 100,
  };
}

export const VERTICAL_LABELS = {
  bull_call: 'Bull Call Spread (debit)',
  bear_call: 'Bear Call Spread (credit)',
  bull_put: 'Bull Put Spread (credit)',
  bear_put: 'Bear Put Spread (debit)',
};

/**
 * Prices a two-leg vertical the user built by picking a long and a short
 * strike, and returns its max profit, max loss, reward-to-risk and
 * combined probability of profit.
 *
 * Both legs must be the same side and same expiration -- a "vertical" is
 * defined that way, and mixing a call with a put or two different expiries
 * silently produces a different structure (a diagonal, a strangle) whose
 * max-loss arithmetic below would be wrong. Rejected with a `reason` the
 * UI shows rather than a number that looks credible and isn't.
 *
 * Per-share figures throughout (multiply by 100 for one contract), priced
 * at each leg's mid: no commissions, no slippage, no early assignment.
 */
export function buildVerticalSpread(longLeg, shortLeg, { price, riskFreeRate = RISK_FREE_RATE_FALLBACK, dividendYield = 0 } = {}) {
  if (!longLeg || !shortLeg) return null;
  if (longLeg.optionSymbol === shortLeg.optionSymbol) return { error: 'Long and short legs must be different strikes.' };
  if (longLeg.side !== shortLeg.side) return { error: 'A vertical spread needs both legs on the same side — two calls or two puts.' };
  if (longLeg.expiration !== shortLeg.expiration) return { error: 'A vertical spread needs both legs at the same expiration.' };

  const width = Math.abs(shortLeg.strike - longLeg.strike);
  if (!(width > 0)) return { error: 'Long and short legs must be different strikes.' };
  if (longLeg.mid == null || shortLeg.mid == null) return { error: 'One of the selected legs has no quoted mid price.' };

  // Net debit (paid) when the long leg costs more than the short leg
  // brings in, net credit (received) otherwise. Which one it is follows
  // from the strikes, not from a user choice.
  const net = longLeg.mid - shortLeg.mid;
  const isCredit = net < 0;
  const netAbs = Math.abs(net);

  // A debit spread risks what you paid and can make the rest of the width;
  // a credit spread keeps what you took in and risks the rest of the width.
  const maxProfit = isCredit ? netAbs : width - netAbs;
  const maxLoss = isCredit ? width - netAbs : netAbs;
  if (!(maxProfit > 0) || !(maxLoss > 0)) {
    return { error: 'These legs price to a spread with no defined profit or loss (the net price exceeds the strike width) — usually a stale or crossed quote.' };
  }

  // Owning the lower strike is the bullish leg on both sides of the chain:
  // long the lower call (bull call debit) or long the lower put against a
  // higher short put (bull put credit).
  const side = longLeg.side;
  const isBullish = longLeg.strike < shortLeg.strike;
  const kind = side === 'call' ? (isBullish ? 'bull_call' : 'bear_call') : isBullish ? 'bull_put' : 'bear_put';

  // Breakeven sits `net` away from whichever strike the payoff starts
  // bending at -- the long strike for a debit spread, the short strike for
  // a credit spread -- moved up for calls and down for puts in every case.
  const anchor = isCredit ? shortLeg.strike : longLeg.strike;
  const breakeven = side === 'call' ? anchor + netAbs : anchor - netAbs;

  // Combined PoP: the position profits when the underlying finishes on the
  // right side of the single breakeven (true for any vertical, since the
  // payoff crosses zero exactly once). Priced off the leg whose IV the
  // breakeven sits nearest.
  const t = longLeg.dte != null ? longLeg.dte / 365 : null;
  const ivLeg = Math.abs(longLeg.strike - breakeven) <= Math.abs(shortLeg.strike - breakeven) ? longLeg : shortLeg;
  const pop =
    t > 0 && ivLeg.iv > 0 && price > 0
      ? isBullish
        ? probFinishAbove(breakeven, price, t, ivLeg.iv, riskFreeRate, dividendYield)
        : probFinishBelow(breakeven, price, t, ivLeg.iv, riskFreeRate, dividendYield)
      : null;

  return {
    kind,
    label: VERTICAL_LABELS[kind],
    side,
    isCredit,
    net: netAbs,
    width,
    maxProfit,
    maxLoss,
    rr: maxProfit / maxLoss,
    breakeven,
    pop,
    expiration: longLeg.expiration,
    dte: longLeg.dte,
    longLeg,
    shortLeg,
  };
}

// Per-share profit/loss of a built vertical at an expiration price S_T.
// Each leg pays its intrinsic value; the position also carries the net
// debit paid (negative) or credit received (positive) up front. Asymptotes
// to +maxProfit on the favorable side and -maxLoss on the other, which the
// payoff chart and the test suite both cross-check against the spread's own
// maxProfit/maxLoss.
export function verticalPayoffAt(spread, priceAtExpiry) {
  if (!spread || spread.error) return null;
  const { side, longLeg, shortLeg, net, isCredit } = spread;
  const intrinsic = (K) => (side === 'call' ? Math.max(priceAtExpiry - K, 0) : Math.max(K - priceAtExpiry, 0));
  const legsValue = intrinsic(longLeg.strike) - intrinsic(shortLeg.strike);
  // Debit spreads pay `net` up front; credit spreads collect it.
  return legsValue + (isCredit ? net : -net);
}

// Sampled payoff curve for the chart: the exact piecewise-linear P/L across
// a price window that always contains both strikes, the breakeven, and the
// current price, so nothing important falls off the edge of the plot. The
// window pads one strike-width beyond the outer strike on each side.
export function spreadPayoffCurve(spread, price, { samples = 96 } = {}) {
  if (!spread || spread.error) return null;
  const strikes = [spread.longLeg.strike, spread.shortLeg.strike];
  const loK = Math.min(...strikes);
  const hiK = Math.max(...strikes);
  const pad = Math.max(spread.width, hiK * 0.04);
  const anchors = [loK - pad, hiK + pad, spread.breakeven, price].filter((v) => v != null && Number.isFinite(v));
  const lo = Math.max(0, Math.min(...anchors));
  const hi = Math.max(...anchors);
  const span = hi - lo || 1;
  const points = [];
  for (let i = 0; i <= samples; i++) {
    const x = lo + (span * i) / samples;
    points.push({ x, y: verticalPayoffAt(spread, x) });
  }
  return { points, lo, hi };
}

// "5:1" style reward-to-risk. Formatted rather than raw so the ratio reads
// the way a trader would say it out loud; sub-1 ratios are shown as
// "1:2.5" instead of "0.4:1" for the same reason.
export function fmtRewardRisk(rr) {
  if (rr == null || !Number.isFinite(rr) || rr <= 0) return null;
  return rr >= 1 ? `${rr.toFixed(rr >= 10 ? 0 : 1)}:1` : `1:${(1 / rr).toFixed(1)}`;
}
