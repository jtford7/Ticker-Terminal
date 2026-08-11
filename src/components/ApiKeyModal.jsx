import { useState } from 'react';
import {
  DEFAULT_GRADE_WEIGHTS,
  DEFAULT_VALUE_GROUP_WEIGHTS,
  loadScoreWeights,
} from '../lib/scoreWeights.js';

const GRADE_FIELDS = [
  ['quality', 'Quality'],
  ['value', 'Value'],
  ['momentum', 'Momentum'],
  ['macro', 'Macro'],
];

function pctOf(w) {
  return Math.round(w * 100);
}

export default function ApiKeyModal({ initialKey, initialFredKey, initialMarketDataKey, initialWeights, onSave, onClose }) {
  const [value, setValue] = useState(initialKey || '');
  const [fredValue, setFredValue] = useState(initialFredKey || '');
  const [marketDataValue, setMarketDataValue] = useState(initialMarketDataKey || '');
  // Held as whole percents in the form -- easier to reason about than 0-1
  // floats, and converted back on save.
  const [gradePct, setGradePct] = useState(() => {
    const w = initialWeights?.grade || loadScoreWeights().grade;
    return Object.fromEntries(GRADE_FIELDS.map(([k]) => [k, pctOf(w[k])]));
  });
  const [multiplePct, setMultiplePct] = useState(() =>
    pctOf((initialWeights?.valueGroups || loadScoreWeights().valueGroups).multipleVsHistory)
  );

  const gradeTotal = GRADE_FIELDS.reduce((sum, [k]) => sum + (Number(gradePct[k]) || 0), 0);

  function resetWeights() {
    setGradePct(Object.fromEntries(GRADE_FIELDS.map(([k]) => [k, pctOf(DEFAULT_GRADE_WEIGHTS[k])])));
    setMultiplePct(pctOf(DEFAULT_VALUE_GROUP_WEIGHTS.multipleVsHistory));
  }

  function handleSubmit(e) {
    e.preventDefault();
    // Normalize rather than reject a total that isn't exactly 100 -- the
    // grade math re-weights by total anyway, so 30/30/30/30 just means
    // "equal", not an error the user has to hand-fix.
    const total = gradeTotal > 0 ? gradeTotal : 1;
    const grade = Object.fromEntries(
      GRADE_FIELDS.map(([k]) => [k, (Number(gradePct[k]) || 0) / total])
    );
    const mv = Math.min(100, Math.max(0, Number(multiplePct) || 0)) / 100;
    onSave(value.trim(), fredValue.trim(), marketDataValue.trim(), {
      grade,
      valueGroups: { multipleVsHistory: mv, growthCashAdjusted: 1 - mv },
    });
  }

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={handleSubmit}>
        <h2>▸ Settings</h2>
        <p>
          Stored in this browser's localStorage only, never sent anywhere but the relevant
          provider (and our own candle/macro proxy, which relays your key without storing it).
          Sharing this with others? Each person should get their own free key and enter it in
          their own browser — that's what keeps everyone's portfolio, watchlist, and API usage
          separate, no account or login needed.
        </p>
        <div className="modal-field">
          <label htmlFor="api-key-input">Finnhub API Key (required)</label>
          <input
            id="api-key-input"
            type="text"
            autoFocus
            spellCheck={false}
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. c9abc1234defgh5678ijkl"
          />
          <p className="footnote">
            Free key at{' '}
            <a href="https://finnhub.io/register" target="_blank" rel="noreferrer">
              finnhub.io/register
            </a>{' '}
            (email + verify, no card needed). Powers quotes, fundamentals, valuation, earnings, news.
          </p>
        </div>
        <div className="modal-field">
          <label htmlFor="fred-key-input">FRED API Key (optional)</label>
          <input
            id="fred-key-input"
            type="text"
            spellCheck={false}
            autoComplete="off"
            value={fredValue}
            onChange={(e) => setFredValue(e.target.value)}
            placeholder="e.g. abcd1234ef567890abcd1234ef567890"
          />
          <p className="footnote">
            Free key at{' '}
            <a href="https://fred.stlouisfed.org/docs/api/api_key.html" target="_blank" rel="noreferrer">
              fred.stlouisfed.org/docs/api/api_key.html
            </a>{' '}
            (free account, instant key). Adds the Macro sub-score to Composite Score (rates, CPI,
            unemployment, yield curve). Grade still works without it, just re-weighted over the other three.
          </p>
        </div>
        <div className="modal-field">
          <label htmlFor="marketdata-key-input">MarketData.app API Key (optional)</label>
          <input
            id="marketdata-key-input"
            type="text"
            spellCheck={false}
            autoComplete="off"
            value={marketDataValue}
            onChange={(e) => setMarketDataValue(e.target.value)}
            placeholder="e.g. WlZ3TjJhQmNkZWZnaGlqa2xt..."
          />
          <p className="footnote">
            Free key at{' '}
            <a href="https://www.marketdata.app/" target="_blank" rel="noreferrer">
              marketdata.app
            </a>{' '}
            (100 requests/day free). Powers the real options chain -- Opportunities, Volatility,
            Strategies, and Chain pages all need this to show anything beyond the heuristic Options
            Lean read. Sent with each chain request and used in place of this deployment's own key,
            if one is even configured -- nothing is required from the site owner for this to work.
          </p>
        </div>
        <div className="modal-field">
          <label>Composite Score weights</label>
          <p className="footnote" style={{ marginTop: 0 }}>
            These are judgment-call heuristics, not a backtested model — if you weight things
            differently, change them here rather than taking the defaults on faith. Applies
            everywhere a grade is shown (Terminal, Screener, Compare).
          </p>
          <div className="weight-grid">
            {GRADE_FIELDS.map(([key, label]) => (
              <div className="weight-field" key={key}>
                <label htmlFor={`w-${key}`}>{label}</label>
                <input
                  id={`w-${key}`}
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={gradePct[key]}
                  onChange={(e) => setGradePct((prev) => ({ ...prev, [key]: e.target.value }))}
                />
                <span className="muted">%</span>
              </div>
            ))}
          </div>
          <p className="footnote">
            Total {gradeTotal}%{' '}
            {gradeTotal !== 100 && (
              <span className="amber">— will be normalized to 100% on save (relative sizes kept).</span>
            )}
          </p>

          <div className="weight-field" style={{ marginTop: 8 }}>
            <label htmlFor="w-value-split">Value: P/E &amp; P/S vs 5Y avg</label>
            <input
              id="w-value-split"
              type="number"
              min="0"
              max="100"
              step="1"
              value={multiplePct}
              onChange={(e) => setMultiplePct(e.target.value)}
            />
            <span className="muted">% (PEG &amp; P/FCF get the rest)</span>
          </div>
          <p className="footnote">
            PEG and P/FCF both react to the same underlying earnings/cash-flow compression, so the
            default leans on the multiple-vs-history pair to keep one story from counting twice.
            Raise this if you want cheapness-vs-own-history to dominate; lower it to punish weak
            growth/cash generation harder.
          </p>
          <button type="button" onClick={resetWeights}>
            Reset weights to defaults
          </button>
        </div>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="amber">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
