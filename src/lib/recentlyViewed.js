const STORAGE_KEY = 'tt_recently_viewed_v1';
const MAX_ENTRIES = 10;

export function loadRecentlyViewed() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Most-recent-first, deduped (re-viewing a ticker moves it to the front
// rather than appearing twice). Returns the updated list so callers can
// update their own state without a second read.
export function recordRecentlyViewed(ticker) {
  const clean = ticker.trim().toUpperCase();
  if (!clean) return loadRecentlyViewed();
  const next = [clean, ...loadRecentlyViewed().filter((t) => t !== clean)].slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* localStorage unavailable, ignore */
  }
  return next;
}
