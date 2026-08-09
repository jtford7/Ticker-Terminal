import Panel from './Panel.jsx';
import { GRADE_WEIGHTS, isFinancialSector } from '../lib/scoring.js';
import { scoreColorClass, gradeColorClass, computeSignal, signalColorClass } from '../lib/gradeDisplay.js';
import { fmtPct, fmtNum } from '../lib/format.js';

function ScoreTile({ label, score, sublabel, na, inputCount, maxInputs }) {
  const lowConfidence = !na && inputCount != null && maxInputs != null && inputCount <= 1 && inputCount < maxInputs;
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
      {!na && score != null && (
        <span className="score-bar-track">
          <span className="score-bar-fill" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
        </span>
      )}
      {sublabel && <span className="score-tile-sub muted">{sublabel}</span>}
      {!na && inputCount != null && maxInputs != null && (
        <span
          className={`score-tile-sub ${lowConfidence ? 'amber' : 'muted'}`}
          title={
            lowConfidence
              ? `Only ${inputCount} of ${maxInputs} inputs available for this ticker -- treat this score as low-confidence, not a full read`
              : `${inputCount} of ${maxInputs} inputs available`
          }
        >
          {inputCount}/{maxInputs} inputs
        </span>
      )}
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

export default function ScorePanel({
  quality,
  value,
  momentum,
  macro,
  grade,
  loading,
  fredKeySet,
  weights,
  sector,
}) {
  const W = weights?.grade || GRADE_WEIGHTS;
  const valueSplitPct = Math.round((value?.groupWeights?.multipleVsHistory ?? 0.6) * 100);
  const financial = isFinancialSector(sector);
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
              label={`Quality (${Math.round(W.quality * 100)}%)`}
              score={quality?.score}
              inputCount={quality?.inputCount}
              maxInputs={quality?.maxInputs}
            />
            <ScoreTile
              label={`Value (${Math.round(W.value * 100)}%)`}
              score={value?.score}
              inputCount={value?.inputCount}
              maxInputs={value?.maxInputs}
            />
            <ScoreTile
              label={`Momentum (${Math.round(W.momentum * 100)}%)`}
              score={momentum?.score}
              inputCount={momentum?.inputCount}
              maxInputs={momentum?.maxInputs}
            />
            <ScoreTile
              label={`Macro (${Math.round(W.macro * 100)}%)`}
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
              value={
                quality?.inputs?.debtEquityExcluded
                  ? `${fmtNum(quality.inputs.debtEquity)} (excluded)`
                  : fmtNum(quality?.inputs?.debtEquity)
              }
              title={
                quality?.inputs?.debtEquityExcluded
                  ? 'Excluded from the Quality score for financials — banks/insurers carry deposits and reserves as debt by design, so a high D/E here reflects the business model, not balance-sheet risk.'
                  : 'score = clamp(100 − D/E×30)'
              }
            />
            {financial && (
              <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                Financial sector — Debt/Equity excluded as structurally distorted.
              </p>
            )}
          </div>
          <div>
            <span className="cyan sub-header">VALUE INPUTS</span>
            <p className="footnote" style={{ marginTop: 0, marginBottom: 4 }}>
              {valueSplitPct}% P/E &amp; P/S vs 5Y avg · {100 - valueSplitPct}% PEG &amp; P/FCF
            </p>
            <InputRow
              label="P/E"
              value={
                value?.inputs?.pe != null
                  ? `${value.inputs.pe.toFixed(1)}x (5Y avg ${
                      value.inputs.peAvg != null ? `${value.inputs.peAvg.toFixed(1)}x` : 'n/a'
                    }${value.inputs.peDiffPct != null ? `, ${value.inputs.peDiffPct >= 0 ? '+' : ''}${value.inputs.peDiffPct.toFixed(0)}%` : ''})`
                  : null
              }
              title="current multiple vs this ticker's own trailing 5Y average, NOT vs price level or 52-week range -- part of the 60%-weighted 'multiple vs history' half of Value: score = clamp(50 − % vs 5Y avg). 5Y avg 'n/a' means Finnhub's free tier didn't return enough annual history for this ticker, so P/E is excluded from the Value score entirely."
            />
            <InputRow
              label="P/S"
              value={
                value?.inputs?.ps != null
                  ? `${value.inputs.ps.toFixed(1)}x (5Y avg ${
                      value.inputs.psAvg != null ? `${value.inputs.psAvg.toFixed(1)}x` : 'n/a'
                    }${value.inputs.psDiffPct != null ? `, ${value.inputs.psDiffPct >= 0 ? '+' : ''}${value.inputs.psDiffPct.toFixed(0)}%` : ''})`
                  : null
              }
              title="current multiple vs this ticker's own trailing 5Y average -- part of the 60%-weighted 'multiple vs history' half of Value: score = clamp(50 − % vs 5Y avg). 5Y avg 'n/a' means Finnhub's free tier didn't return enough annual history for this ticker, so P/S is excluded from the Value score entirely."
            />
            <InputRow
              label="PEG"
              value={value?.inputs?.peg != null ? value.inputs.peg.toFixed(2) : null}
              title={`part of the 40%-weighted 'growth/cash-adjusted' half of Value: score = clamp(100 − (PEG−1)×40); PEG needs positive EPS growth${value?.inputs?.epsGrowth != null ? ` (currently ${value.inputs.epsGrowth.toFixed(1)}%)` : ' (unavailable for this ticker)'} -- a shrinking/negative growth rate makes PEG excluded rather than a misleading ratio`}
            />
            <InputRow
              label="P/FCF"
              value={
                value?.inputs?.pfcfExcluded
                  ? `${value.inputs.pfcf.toFixed(1)}x (excluded)`
                  : value?.inputs?.pfcf != null
                    ? `${value.inputs.pfcf.toFixed(1)}x`
                    : null
              }
              title={
                value?.inputs?.pfcfExcluded
                  ? "Excluded from the Value score for financials — a bank's cash flow moves with loan/deposit balances, not the capex-vs-earnings story P/FCF is built to read."
                  : `part of the ${100 - valueSplitPct}%-weighted 'growth/cash-adjusted' half of Value: score = clamp(100 − (P/FCF−15)×3). Negative P/FCF (e.g. a heavy-capex build-out year) is excluded rather than scored as cheap/expensive.`
              }
            />
            {financial && (
              <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                Financial sector — P/FCF excluded as structurally distorted.
              </p>
            )}
            {value?.inputCount != null && value.inputCount < value.maxInputs && (
              <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                Value score uses {value.inputCount} of {value.maxInputs} inputs for this ticker — treat it as
                lower-confidence than a full read.
              </p>
            )}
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
          {Math.round(W.quality * 100)}% · Value {Math.round(W.value * 100)}% · Momentum{' '}
          {Math.round(W.momentum * 100)}% · Macro {Math.round(W.macro * 100)}%. Missing
          inputs are excluded and the rest re-weighted — an "N/4 inputs" note under a tile flags when a score is
          resting on only one input and should be read with less confidence. <strong>Value measures earnings/sales
          multiples against the stock's own 5-year average, not price level</strong> — a stock at a 52-week low can
          still show a low Value score if its multiple hasn't compressed as much as its price has (or if GAAP
          earnings are temporarily depressed by heavy capex, inflating the multiple). Within Value, P/E and P/S vs
          their 5Y average carry {valueSplitPct}% of the weight and PEG/P/FCF carry {100 - valueSplitPct}% — PEG and
          P/FCF both react to the same underlying earnings/cash-flow compression, so weighting them below the
          multiple-vs-history pair keeps one story from being counted twice. <strong>All of these weights are
          editable</strong> in Settings (gear icon) — they're judgment calls, not backtested. For financials,
          Debt/Equity and P/FCF are excluded outright as structurally distorted. The BUY/HOLD/SELL signal is
          that same Grade relabeled (A+/A → BUY, B/C → HOLD, D/F → SELL) — it is not a separate model, and carries
          the same limitations as the Grade itself. Informational only — not a trade recommendation, and not
          financial advice.
        </p>
      </div>
    </Panel>
  );
}
