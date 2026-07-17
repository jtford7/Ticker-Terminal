import { SP500_COMPANIES } from '../data/sp500.js';

// Same-sector S&P 500 names for the Peer Comparison panel (BBG's "RV"
// function, roughly) -- only covers S&P 500 constituents since that's the
// only ticker universe with sector data available client-side without an
// extra fetch. Order is whatever order the sector's members appear in
// sp500.js, not ranked by market cap -- getting a true market-cap
// ranking would need fetching every peer's profile before picking which
// ones to show, defeating the point of keeping this cheap.
export function findPeers(ticker, limit = 5) {
  const entry = SP500_COMPANIES.find((c) => c.ticker === ticker);
  if (!entry) return [];
  return SP500_COMPANIES.filter((c) => c.sector === entry.sector && c.ticker !== ticker)
    .slice(0, limit)
    .map((c) => c.ticker);
}
