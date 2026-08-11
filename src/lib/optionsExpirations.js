// Distinct expirations available in a chain fetch, nearest-first -- used to
// drive the expiration-date toggle shared across the Opportunities,
// Volatility, Strategies, and Chain pages.
export function getAvailableExpirations(contracts) {
  if (!Array.isArray(contracts)) return [];
  const seen = new Map();
  for (const c of contracts) {
    if (c.expiration == null || c.dte == null) continue;
    if (!seen.has(c.expiration)) seen.set(c.expiration, c.dte);
  }
  return Array.from(seen.entries())
    .map(([expiration, dte]) => ({ expiration, dte }))
    .sort((a, b) => a.dte - b.dte);
}

// Contracts for one expiration only -- every page that used to assume a
// single-expiration chain (Opportunities, Strategies, Chain, Volatility's
// ATM IV/smile) now filters the shared multi-expiration chain down to
// whichever expiration is currently selected.
export function filterByExpiration(contracts, expiration) {
  if (!Array.isArray(contracts) || expiration == null) return [];
  return contracts.filter((c) => c.expiration === expiration);
}
