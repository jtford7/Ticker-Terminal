export const GRADE_RANK = { 'A+': 6, A: 5, B: 4, C: 3, D: 2, F: 1 };

export function scoreColorClass(score) {
  if (score == null) return 'muted';
  if (score >= 70) return 'green';
  if (score >= 40) return 'amber';
  return 'red';
}

export function gradeColorClass(letter) {
  if (!letter) return 'muted';
  if (letter === 'A+' || letter === 'A' || letter === 'B') return 'green';
  if (letter === 'C') return 'amber';
  return 'red';
}

// Collapses the letter grade this app already computes down to a
// Buy/Hold/Sell label. Not a separate model or new analysis -- same
// thresholds as gradeColorClass, just relabeled, so it can't disagree with
// the Grade sitting right next to it.
export function computeSignal(letter) {
  if (!letter) return null;
  if (letter === 'A+' || letter === 'A') return 'BUY';
  if (letter === 'B' || letter === 'C') return 'HOLD';
  return 'SELL';
}

export function signalColorClass(signal) {
  if (signal === 'BUY') return 'green';
  if (signal === 'HOLD') return 'amber';
  if (signal === 'SELL') return 'red';
  return 'muted';
}
