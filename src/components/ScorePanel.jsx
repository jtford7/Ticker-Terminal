import Panel from './Panel.jsx';
import { GRADE_WEIGHTS } from '../lib/scoring.js';
import { scoreColorClass, gradeColorClass, computeSignal, signalColorClass } from '../lib/gradeDisplay.js';
import { fmtPct, fmtNum } from '../lib/format.js';

function ScoreTile({ label, score, sublabel, na }) {
  return (
    <div className="score-tile">
      <span className="kv-label">{label}</span>
      {na ? (
        <span className="na score-tile-value">n/a</span>
      ) : (
        <span className={`score-tile-value ${scoreColorClass(score)}`}>
          {score != null ? Math.round(score) : <span className="na">n/a</span>}
        </span>
      )}
      {sublabel && <span className="score-tile-sub muted">{sublabel}</span>}
    </div>
  );
}

function InputRow({ label, value, title }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="kv-row">
      <span className="kv-label">{label}</span>
      <span className="kv-value num" title={title}>
        {value}
      </span>
    </div>
  );
}

export default function ScorePanel({ quality, value, momentum, macro, grade, loading, fredKeySet }) {
  return (
    <Panel title="COMPOSITE SCORE" loading={loading} areaClass="area-score">
      <div className="score-strip">
        <div className="score-main-row">
          <div className="score-grade-box">
            <span className="kv-label">Overall Grade</span>
            <span className={`score-grade ${gradeColorClass(grade?.letter)}`} title="weighted blend of the four scores below">
              {grade?.letter ?? <span className="na">n/a</span>}
            </span>
            {grade?.score != null && <span className="muted num">{Math.round(grade.score)}/100</span>}
            {grade?.letter && (
              <span
                className={`score-signal ${signalColorClass(computeSignal(grade.letter))}`}
                title="Grade relabeled: A+/A → BUY, B/C → HOLD, D/F → SELL. Not a separate model or recommendation -- informational only."
              >
                {computeSignal(grade.letter)}
              </span>
            )}
          </div>

          <div className="score-tiles">
            <ScoreTile
              label={`Quality (${Math.round(GRADE_WEIGHTS.quality * 100)}%)`}
              score={quality?.score}
            />
            <ScoreTile
              label={`Value (${Math.round(GRADE_WEIGHTS.value * 100)}%)`}
              score={value?.score}
            />
            <ScoreTile
              label={`Momentum (${Math.round(GRADE_WEIGHTS.momentum * 100)}%)`}
              score={momentum?.score}
            />
            <ScoreTile
              label={`Macro (${Math.round(GRADE_WEIGHTS.macro * 100)}%)`}
              score={macro?.score}
              sublabel={macro?.regime}
              na={!fredKeySet}
            />
          </div>

          <div className="score-breakdown">
          <div>
            <span className="cyan sub-header">QUALITY INPUTS</span>
            <InputRow label="Rev Growth" value={fmtPct(quality?.inputs?.revenueGrowth)} title="score = clamp(growth×2 + 50)" />
            <InputRow label="Net Margin" value={fmtPct(quality?.inputs?.netMargin)} title="score = clamp(margin×3 + 30)" />
            <InputRow label="ROE" value={fmtPct(quality?.inputs?.roe)} title="score = clamp(ROE×2 + 30)" />
            <InputRow
              label="Debt/Equity"
              value={fmtNum(quality?.inputs?.debtEquity)}
              title="score = clamp(100 − D/E×30)"
            />
          </div>
          <div>
            <span className="cyan sub-header">VALUE INPUTS</span>
            <InputRow label="P/E" value={value?.inputs?.pe != null ? `${value.inputs.pe.toFixed(1)}x` : null} title="score = clamp(50 − % vs 5Y avg)" />
            <InputRow label="P/S" value={value?.inputs?.ps != null ? `${value.inputs.ps.toFixed(1)}x` : null} title="score = clamp(50 − % vs 5Y avg)" />
            <InputRow label="PEG" value={value?.inputs?.peg != null ? value.inputs.peg.toFixed(2) : null} title="score = clamp(100 − (PEG−1)×40)" />
            <InputRow
              label="P/FCF"
              value={value?.inputs?.pfcf != null ? `${value.inputs.pfcf.toFixed(1)}x` : null}
              title="score = clamp(100 − (P/FCF−15)×3)"
            />
          </div>
          <div>
            <span className="cyan sub-header">MOMENTUM INPUTS</span>
            <InputRow label="Trend" value={momentum?.inputs?.trendVerdict} />
            <InputRow
              label="RS vs SPY"
              value={fmtPct(momentum?.inputs?.rsVsSpy)}
              title="score = clamp(50 + RS×2)"
            />
            <InputRow
              label="vs 50D MA"
              value={fmtPct(momentum?.inputs?.pctAboveMA50)}
              title="score = clamp(50 + %×3)"
            />
            <InputRow
              label="vs 200D MA"
              value={fmtPct(momentum?.inputs?.pctAboveMA200)}
              title="score = clamp(50 + %×2)"
            />
          </div>
          <div>
            <span className="cyan sub-header">MACRO INPUTS</span>
            {fredKeySet ? (
              <>
                <InputRow
                  label="Fed Funds Δ6mo"
                  value={macro?.inputs?.fedFundsChange6mo != null ? `${macro.inputs.fedFundsChange6mo >= 0 ? '+' : ''}${macro.inputs.fedFundsChange6mo.toFixed(2)}pp` : null}
                  title="score = clamp(50 − Δ×40)"
                />
                <InputRow
                  label="CPI YoY"
                  value={fmtPct(macro?.inputs?.cpiYoy)}
                  title="score = clamp(100 − |YoY−2%|×15)"
                />
                <InputRow
                  label="Unemployment Δ6mo"
                  value={macro?.inputs?.unemploymentChange6mo != null ? `${macro.inputs.unemploymentChange6mo >= 0 ? '+' : ''}${macro.inputs.unemploymentChange6mo.toFixed(2)}pp` : null}
                  title="score = clamp(50 − Δ×50)"
                />
                <InputRow
                  label="10Y-2Y Spread"
                  value={macro?.inputs?.yieldCurveSpread != null ? `${macro.inputs.yieldCurveSpread.toFixed(2)}pp` : null}
                  title="score = clamp(50 + spread×25)"
                />
              </>
            ) : (
              <p className="footnote">Set a free FRED API key (gear icon) to include the macro regime in the grade.</p>
            )}
          </div>
          </div>
        </div>

        <p className="footnote">
          Heuristic scoring across data already in this app, not a validated model — weights: Quality{' '}
          {Math.round(GRADE_WEIGHTS.quality * 100)}% · Value {Math.round(GRADE_WEIGHTS.value * 100)}% · Momentum{' '}
          {Math.round(GRADE_WEIGHTS.momentum * 100)}% · Macro {Math.round(GRADE_WEIGHTS.macro * 100)}%. Missing
          inputs are excluded and the rest re-weighted. The BUY/HOLD/SELL signal is that same Grade relabeled
          (A+/A → BUY, B/C → HOLD, D/F → SELL) — it is not a separate model, and carries the same limitations as the
          Grade itself. Informational only — not a trade recommendation, and not financial advice.
        </p>
      </div>
    </Panel>
  );
}
