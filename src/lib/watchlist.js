const STORAGE_KEY = 'tt_watchlist_v1';

export function loadWatchlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchlist(tickers) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickers));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

export function addToWatchlist(tickers, ticker) {
  const clean = ticker.trim().toUpperCase();
  if (!clean || tickers.includes(clean)) return tickers;
  return [...tickers, clean];
}

export function removeFromWatchlist(tickers, ticker) {
  return tickers.filter((t) => t !== ticker);
}
