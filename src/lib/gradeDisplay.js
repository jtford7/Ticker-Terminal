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
