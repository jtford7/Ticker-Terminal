const STORAGE_KEY = 'tt_compare_tickers_v1';
export const MAX_COMPARE = 5;

export function loadCompareTickers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

export function saveCompareTickers(tickers) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickers.slice(0, MAX_COMPARE)));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

// Returns the updated list so callers (e.g. the quick-add button in Header)
// don't need a separate read after writing.
export function addToCompare(ticker) {
  const clean = ticker.trim().toUpperCase();
  const current = loadCompareTickers();
  if (!clean || current.includes(clean) || current.length >= MAX_COMPARE) return current;
  const next = [...current, clean];
  saveCompareTickers(next);
  return next;
}
