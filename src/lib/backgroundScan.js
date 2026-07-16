// Background data published by GitHub Actions (scripts/scan.mjs), served
// live by the server's /api/screener-cache and /api/price-cache routes.
// See .github/workflows/daily-scan.yml and price-ping.yml.

export async function getBackgroundScreenerCache() {
  const res = await fetch('/api/screener-cache');
  if (!res.ok) throw new Error(`background_screener_http_${res.status}`);
  return res.json(); // { generatedAt, results }
}

export async function getBackgroundPriceCache() {
  const res = await fetch('/api/price-cache');
  if (!res.ok) throw new Error(`background_price_http_${res.status}`);
  return res.json(); // { generatedAt, prices }
}

// Two separate freshness clocks per result:
// - scannedAt: when the full Quality/Value/Momentum/Macro grade was last
//   computed. Drives the Screener's 24h incremental-rescan staleness check.
// - priceUpdatedAt: when the quote was last refreshed, which can happen
//   more often (a 30-min price-ping background scan, or the Terminal tab's
//   auto-refresh) without recomputing the whole grade.
// A background result only overwrites a local one if it's actually newer,
// so this is safe to call repeatedly (e.g. on every Screener mount)
// without clobbering fresher local/manual data.
export function mergeBackgroundData(localResults, screenerCache, priceCache) {
  const merged = { ...localResults };

  if (screenerCache?.results) {
    for (const [ticker, bg] of Object.entries(screenerCache.results)) {
      const local = merged[ticker];
      const localScannedAt = local?.scannedAt || 0;
      if (bg.scannedAt && bg.scannedAt > localScannedAt) {
        merged[ticker] = { ...bg, priceUpdatedAt: bg.scannedAt, loading: false, error: false };
      }
    }
  }

  if (priceCache?.prices && priceCache.generatedAt) {
    const priceTimestamp = new Date(priceCache.generatedAt).getTime();
    for (const [ticker, price] of Object.entries(priceCache.prices)) {
      const current = merged[ticker] || {};
      const currentPriceTimestamp = current.priceUpdatedAt || 0;
      if (Number.isFinite(priceTimestamp) && priceTimestamp > currentPriceTimestamp) {
        merged[ticker] = {
          ...current,
          quote: { ...(current.quote || {}), ...price },
          priceUpdatedAt: priceTimestamp,
          loading: false,
          error: false,
        };
      }
    }
  }

  return merged;
}
