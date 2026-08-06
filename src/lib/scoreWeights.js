// User-tunable weights for the Composite Score. Previously these were
// hardcoded constants in scoring.js -- anyone who disagreed with the
// defaults had no way to change them short of editing source. Now they're
// stored per-browser (same pattern as the API key) and read by every call
// site that computes a grade (Terminal, Compare, Screener), so the whole
// app stays consistent with whatever the user has set.
const STORAGE_KEY = 'tt_score_weights_v1';

// Mirrors the original hardcoded values from scoring.js.
export const DEFAULT_GRADE_WEIGHTS = { quality: 0.3, value: 0.25, momentum: 0.25, macro: 0.2 };
export const DEFAULT_VALUE_GROUP_WEIGHTS = { multipleVsHistory: 0.6, growthCashAdjusted: 0.4 };

const DEFAULTS = {
  grade: DEFAULT_GRADE_WEIGHTS,
  valueGroups: DEFAULT_VALUE_GROUP_WEIGHTS,
};

export function loadScoreWeights() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return {
      grade: { ...DEFAULT_GRADE_WEIGHTS, ...(parsed.grade || {}) },
      valueGroups: { ...DEFAULT_VALUE_GROUP_WEIGHTS, ...(parsed.valueGroups || {}) },
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveScoreWeights(weights) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(weights));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

export function isDefaultScoreWeights(weights) {
  return (
    JSON.stringify(weights.grade) === JSON.stringify(DEFAULT_GRADE_WEIGHTS) &&
    JSON.stringify(weights.valueGroups) === JSON.stringify(DEFAULT_VALUE_GROUP_WEIGHTS)
  );
}
