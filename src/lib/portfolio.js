export const STORAGE_KEY = 'tt_portfolio_v1';
export const OPTION_CONTRACT_MULTIPLIER = 100;

export function loadPositions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePositions(positions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

export function newPositionId() {
  return `pos_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isOption(position) {
  return position.type === 'call' || position.type === 'put';
}

export function breakeven(position) {
  const strike = Number(position.strike);
  const cost = Number(position.costBasis);
  if (!Number.isFinite(strike) || !Number.isFinite(cost)) return null;
  return position.type === 'call' ? strike + cost : strike - cost;
}

export function daysToExpiration(position) {
  if (!position.expiration) return null;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const exp = new Date(`${position.expiration}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((exp.getTime() - today.getTime()) / MS_PER_DAY);
}

export function positionCostTotal(position) {
  const qty = Number(position.qty);
  const cost = Number(position.costBasis);
  if (!Number.isFinite(qty) || !Number.isFinite(cost)) return null;
  return isOption(position) ? qty * OPTION_CONTRACT_MULTIPLIER * cost : qty * cost;
}

export function positionValueTotal(position, livePrice) {
  if (isOption(position)) return null; // out of scope for v1 (no live option marks)
  const qty = Number(position.qty);
  if (!Number.isFinite(qty) || !Number.isFinite(livePrice)) return null;
  return qty * livePrice;
}

export function positionPnl(position, livePrice) {
  const cost = positionCostTotal(position);
  const value = positionValueTotal(position, livePrice);
  if (cost == null || value == null) return { pnlDollar: null, pnlPct: null };
  const pnlDollar = value - cost;
  const pnlPct = cost !== 0 ? (pnlDollar / cost) * 100 : null;
  return { pnlDollar, pnlPct };
}

export function uniqueTickers(positions) {
  return [...new Set(positions.map((p) => p.ticker.toUpperCase()))];
}

// Concentration thresholds. These are conventional rules of thumb, not
// derived from anything -- a single name over ~20% of a portfolio is
// commonly flagged as concentrated, over ~35% as heavily so. Surfaced as a
// warning rather than a prescription, since a deliberate concentrated bet
// is a legitimate strategy and this app has no idea what the user intends.
export const CONCENTRATION_WARN_PCT = 20;
export const CONCENTRATION_HIGH_PCT = 35;

/**
 * Per-ticker share of total portfolio cost basis. Uses cost basis rather
 * than market value so it still works for every position -- market value
 * needs a live quote for each ticker, which may be missing/rate-limited,
 * and a concentration read that silently drops unpriced rows would be
 * worse than one measured consistently at cost.
 *
 * @returns {{ byTicker: Record<string, {cost:number, pct:number}>, total:number }}
 */
export function computeConcentration(positions) {
  const byTicker = {};
  let total = 0;
  for (const p of positions) {
    const cost = positionCostTotal(p);
    if (cost == null) continue;
    const t = p.ticker.toUpperCase();
    byTicker[t] = { cost: (byTicker[t]?.cost || 0) + cost, pct: 0 };
    total += cost;
  }
  if (total > 0) {
    for (const t of Object.keys(byTicker)) {
      byTicker[t].pct = (byTicker[t].cost / total) * 100;
    }
  }
  return { byTicker, total };
}

export function concentrationClass(pct) {
  if (pct == null) return '';
  if (pct >= CONCENTRATION_HIGH_PCT) return 'red';
  if (pct >= CONCENTRATION_WARN_PCT) return 'amber';
  return '';
}
