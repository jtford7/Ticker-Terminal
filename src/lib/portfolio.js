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
