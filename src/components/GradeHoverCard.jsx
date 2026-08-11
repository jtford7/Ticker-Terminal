import { scoreColorClass, gradeColorClass } from '../lib/gradeDisplay.js';

const ROWS = [
  ['Quality', 'quality'],
  ['Value', 'value'],
  ['Momentum', 'momentum'],
  ['Macro', 'macro'],
];

export default function GradeHoverCard({ quality, value, momentum, macro, grade, weights, fredKeySet, style, onMouseEnter, onMouseLeave }) {
  const scores = { quality: quality?.score, value: value?.score, momentum: momentum?.score, macro: fredKeySet ? macro?.score : null };

  return (
    <div className="grade-hover-card" style={style} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
      <div className="grade-hover-header">
        <span className={`grade-hover-letter ${gradeColorClass(grade?.letter)}`}>{grade?.letter ?? 'n/a'}</span>
        <span className="muted">{grade?.score != null ? `${Math.round(grade.score)}/100` : 'n/a'}</span>
      </div>
      {ROWS.map(([label, key]) => {
        const score = scores[key];
        const weightPct = Math.round((weights?.[key] ?? 0) * 100);
        return (
          <div className="grade-hover-row" key={key}>
            <span className="grade-hover-label">{label}</span>
            <span className="grade-hover-bar-track">
              <span
                className={`grade-hover-bar-fill ${scoreColorClass(score)}`}
                style={{ width: `${Math.max(0, Math.min(100, score ?? 0))}%` }}
              />
            </span>
            <span className={`grade-hover-score num ${scoreColorClass(score)}`}>
              {score != null ? Math.round(score) : <span className="na">n/a</span>}
            </span>
            <span className="grade-hover-weight muted num">{weightPct}%</span>
          </div>
        );
      })}
      <p className="footnote" style={{ marginTop: 6, marginBottom: 0 }}>
        Grade = weighted blend of the four scores above (weight shown on the right). Missing scores are dropped and
        the rest re-weighted. Edit weights in Settings (gear icon).
      </p>
    </div>
  );
}
