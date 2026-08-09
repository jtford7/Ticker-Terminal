// Same pattern as gradeHistory.js -- one snapshot per ticker per day,
// recorded client-side whenever a ticker with a computed Options Lean is
// viewed in the Terminal tab (there's no bulk Screener-style scan for this,
// so history only accumulates for tickers you've actually looked at).

const STORAGE_KEY = 'tt_options_lean_history_v1';
const MAX_ENTRIES_PER_TICKER = 90;

const BIAS_RANK = { PUT: 1, NEUTRAL: 2, CALL: 3 };

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveHistory(history) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

// Updates today's entry in place rather than appending if it already exists
// (e.g. re-loading the same ticker later the same day), so re-viewing a
// ticker doesn't fabricate a "change."
export function recordOptionsLeanSnapshot(ticker, { score, bias, conviction }) {
  if (bias == null) return;
  const history = loadHistory();
  const entries = history[ticker] || [];
  const today = todayStr();
  const last = entries[entries.length - 1];

  if (last && last.date === today) {
    last.score = score;
    last.bias = bias;
    last.conviction = conviction;
  } else {
    entries.push({ date: today, score, bias, conviction });
    if (entries.length > MAX_ENTRIES_PER_TICKER) {
      entries.splice(0, entries.length - MAX_ENTRIES_PER_TICKER);
    }
  }

  history[ticker] = entries;
  saveHistory(history);
}

export function getOptionsLeanHistory(ticker) {
  const history = loadHistory();
  return history[ticker] || [];
}

// Compares the two most recent distinct-day snapshots for a ticker.
// direction is null if there's fewer than 2 snapshots.
export function computeOptionsLeanMover(ticker) {
  const entries = getOptionsLeanHistory(ticker);
  if (entries.length === 0) {
    return { ticker, current: null, previous: null, direction: null };
  }
  const current = entries[entries.length - 1];
  const previous = entries.length > 1 ? entries[entries.length - 2] : null;

  let direction = null;
  if (previous) {
    const fromRank = BIAS_RANK[previous.bias] ?? 0;
    const toRank = BIAS_RANK[current.bias] ?? 0;
    direction = toRank > fromRank ? 'up' : toRank < fromRank ? 'down' : 'same';
  }

  return { ticker, current, previous, direction };
}

// All tickers with any recorded history -- not scoped to the watchlist,
// since this is driven by what you've viewed in the Terminal tab, not a
// bulk scan.
export function computeOptionsLeanMovers() {
  const tickers = Object.keys(loadHistory());
  return tickers
    .map(computeOptionsLeanMover)
    .sort((a, b) => {
      const rank = (m) => (m.direction === 'up' || m.direction === 'down' ? 0 : m.direction === 'same' ? 1 : 2);
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
      return (b.current?.date || '').localeCompare(a.current?.date || '');
    });
}
