import { GRADE_RANK } from './gradeDisplay.js';

const STORAGE_KEY = 'tt_grade_history_v1';
const MAX_ENTRIES_PER_TICKER = 90;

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

// Records one snapshot per ticker per day -- if today's entry already
// exists (e.g. the watchlist was rescanned), it's updated in place rather
// than appended, so intra-day rescans don't create fake "changes."
export function recordSnapshot(ticker, { score, letter }) {
  if (letter == null) return;
  const history = loadHistory();
  const entries = history[ticker] || [];
  const today = todayStr();
  const last = entries[entries.length - 1];

  if (last && last.date === today) {
    last.score = score;
    last.letter = letter;
  } else {
    entries.push({ date: today, score, letter });
    if (entries.length > MAX_ENTRIES_PER_TICKER) {
      entries.splice(0, entries.length - MAX_ENTRIES_PER_TICKER);
    }
  }

  history[ticker] = entries;
  saveHistory(history);
}

export function getTickerHistory(ticker) {
  const history = loadHistory();
  return history[ticker] || [];
}

// Compares the two most recent distinct-day snapshots for a ticker.
// direction is null if there's fewer than 2 snapshots (nothing to compare).
export function computeMover(ticker) {
  const entries = getTickerHistory(ticker);
  if (entries.length === 0) {
    return { ticker, current: null, previous: null, direction: null };
  }
  const current = entries[entries.length - 1];
  const previous = entries.length > 1 ? entries[entries.length - 2] : null;

  let direction = null;
  if (previous) {
    const fromRank = GRADE_RANK[previous.letter] ?? 0;
    const toRank = GRADE_RANK[current.letter] ?? 0;
    direction = toRank > fromRank ? 'up' : toRank < fromRank ? 'down' : 'same';
  }

  return { ticker, current, previous, direction };
}

export function computeMovers(tickers) {
  return tickers
    .map(computeMover)
    .sort((a, b) => {
      // Actual changes first (up/down), then stable, then no-history --
      // most-recently-changed within each group.
      const rank = (m) => (m.direction === 'up' || m.direction === 'down' ? 0 : m.direction === 'same' ? 1 : 2);
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
      return (b.current?.date || '').localeCompare(a.current?.date || '');
    });
}
