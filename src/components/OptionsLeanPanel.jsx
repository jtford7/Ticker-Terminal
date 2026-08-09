import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtPrice, fmtDate } from '../lib/format.js';
import { signalColorClass } from '../lib/gradeDisplay.js';

const BIAS_LABEL = { CALL: 'CALL LEAN', PUT: 'PUT LEAN', NEUTRAL: 'NEUTRAL' };
const BIAS_SIGNAL_CLASS = { CALL: 'BUY', PUT: 'SELL', NEUTRAL: 'HOLD' };

function convictionColorClass(label) {
  if (label === 'HIGH') return 'green';
  if (label === 'MEDIUM') return 'amber';
  if (label === 'LOW') return 'red';
  return 'muted';
}

export default function OptionsLeanPanel({ lean, loading }) {
  const { bias, conviction, moneyness, expiration } = lean || {};

  return (
    <Panel title="OPTIONS LEAN" loading={loading} areaClass="area-options">
      {!bias ? (
        <div className="empty-state">— n/a (need a Composite Grade for this ticker first)</div>
      ) : (
        <>
          <div className="kv-row">
            <span className="kv-label">Direction</span>
            <span
              className={`kv-value ${signalColorClass(BIAS_SIGNAL_CLASS[bias])}`}
              title="Reuses the Composite Score's Signal (A+/A → BUY → call lean, B/C → HOLD → neutral, D/F → SELL → put lean) -- not a separate model."
            >
              {BIAS_LABEL[bias]}
            </span>
          </div>
          <KVRow
            label="Conviction"
            value={conviction?.label}
            colorClass={convictionColorClass(conviction?.label)}
            title="How far the Composite Score sits from the 50 (neutral) midpoint -- not a probability."
          />

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">SUGGESTED STRIKE BAND</span>
            {moneyness ? (
              <>
                <KVRow
                  label={bias === 'NEUTRAL' ? 'Near-the-money' : `${bias === 'CALL' ? 'OTM Call' : 'OTM Put'} range`}
                  value={`${fmtPrice(moneyness.strikeLow)} — ${fmtPrice(moneyness.strikeHigh)}`}
                  title={`1.5x the ticker's 14-day ATR%, clamped to a 3-20% offset band and split 0.6x-1.4x around that midpoint -- a volatility-scaled rule of thumb, not a delta or probability from a real options chain (no options-chain data source is used anywhere in this app).`}
                />
                <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                  ~{moneyness.lowOffsetPct.toFixed(1)}%–{moneyness.highOffsetPct.toFixed(1)}% out-of-the-money,
                  scaled off this ticker's own realized volatility (ATR%).
                </p>
              </>
            ) : (
              <div className="empty-state">— n/a (need Technicals/ATR% for this ticker first)</div>
            )}
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">EXPIRATION</span>
            {expiration?.mode === 'earnings-aware' ? (
              <>
                <KVRow
                  label="Through earnings"
                  value={`~${expiration.throughEarnings}d out`}
                  title={`Next earnings is in ${expiration.daysToEarnings}d -- an expiration a few days past that captures the earnings move, but implied volatility typically drops sharply right after the print ("IV crush"), which can erode an option's value even on a correct directional call.`}
                />
                {expiration.beforeEarnings != null && (
                  <KVRow
                    label="Before earnings"
                    value={`~${expiration.beforeEarnings}d out`}
                    title="Expires before the print -- avoids earnings-related IV crush entirely, at the cost of missing any earnings-driven move."
                  />
                )}
              </>
            ) : (
              <KVRow
                label="Typical window"
                value={`${expiration.minDte}–${expiration.maxDte}d out`}
                title="No near-term earnings date on file for this ticker -- falls back to a commonly cited 30-45 DTE liquidity/theta window, not derived from this ticker's own data."
              />
            )}
          </div>

          <p className="footnote" style={{ marginTop: 10 }}>
            Built entirely from data already in this app (Composite Grade, ATR% realized volatility, next earnings
            date) — there is no options-chain data source here, so no real strike, open interest, or implied
            volatility is used. Direction reuses the Composite Score's Signal and inherits every one of its
            limitations (unvalidated weights, missing-input degradation). The strike band and expiration window are
            documented rules of thumb, not backtested. Informational only — not a trade recommendation, not
            financial advice, and not a substitute for your own research or a real options chain.
          </p>
        </>
      )}
    </Panel>
  );
}
