import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtPrice, fmtPct } from '../lib/format.js';
import { signalColorClass, scoreColorClass } from '../lib/gradeDisplay.js';

const BIAS_LABEL = { CALL: 'CALL LEAN', PUT: 'PUT LEAN', NEUTRAL: 'NEUTRAL' };
const BIAS_SIGNAL_CLASS = { CALL: 'BUY', PUT: 'SELL', NEUTRAL: 'HOLD' };

function convictionColorClass(label) {
  if (label === 'HIGH') return 'green';
  if (label === 'MEDIUM') return 'amber';
  if (label === 'LOW') return 'red';
  return 'muted';
}

export default function OptionsLeanPanel({ lean, loading }) {
  const { bias, conviction, technicalLean, financialLean, moneyness, expiration } = lean || {};
  const ti = technicalLean?.inputs || {};

  return (
    <Panel title="OPTIONS LEAN" loading={loading} areaClass="area-options">
      {!bias ? (
        <div className="empty-state">— n/a (need Technicals or a Composite Grade for this ticker first)</div>
      ) : (
        <>
          <div className="kv-row">
            <span className="kv-label">Direction</span>
            <span
              className={`kv-value ${signalColorClass(BIAS_SIGNAL_CLASS[bias])}`}
              title="50% short-term technicals (moving averages, MACD, RSI, today's move) blended with 50% long-term financials (the existing Quality + Value scores) -- >=55 call lean, <=45 put lean, in between neutral."
            >
              {BIAS_LABEL[bias]}
            </span>
          </div>
          <KVRow
            label="Conviction"
            value={conviction?.label}
            colorClass={convictionColorClass(conviction?.label)}
            title="How far the blended lean score sits from the 50 (neutral) midpoint -- not a probability."
          />

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">SHORT-TERM TECHNICALS ({technicalLean?.inputCount ?? 0}/{technicalLean?.maxInputs ?? 4})</span>
            <KVRow
              label="Moving Averages"
              value={ti.maScore != null ? Math.round(ti.maScore) : null}
              colorClass={scoreColorClass(ti.maScore)}
              title="35% of the technical leg: clamp(50 + %-above-50D×3) and clamp(50 + %-above-200D×2), averaged -- same formulas as the Composite Score's Momentum sub-score."
            />
            <KVRow
              label="MACD (12,26,9)"
              value={
                ti.macdScore != null
                  ? `${Math.round(ti.macdScore)}${ti.macdExpanding == null ? '' : ti.macdExpanding ? ' (expanding)' : ' (contracting)'}`
                  : null
              }
              colorClass={scoreColorClass(ti.macdScore)}
              title="30% of the technical leg: histogram (12/26-day EMA spread minus its own 9-day EMA signal line) as a % of price, scaled into a 0-100 score. Positive & expanding = upward momentum accelerating; negative & expanding = downward momentum accelerating; contracting = the two averages converging, i.e. momentum fading either way."
            />
            <KVRow
              label="RSI (14)"
              value={ti.rsi14 != null ? `${Math.round(ti.rsi14)}${ti.rsiExtreme ? ` (${ti.rsiExtreme})` : ''}` : null}
              colorClass={scoreColorClass(ti.rsiScore)}
              title="20% of the technical leg, used directly as a 0-100 score (>50 favors calls, <50 favors puts). Above 70 or below 30 is flagged overbought/oversold -- a caution on reversal risk, not a sign flip."
            />
            <KVRow
              label="Today's Move"
              value={fmtPct(ti.todayChangePct)}
              colorClass={scoreColorClass(ti.dayMoveScore)}
              title="15% of the technical leg: today's % change in the underlying (there's no live options price feed in this app, so the underlying's own day move stands in for the option's move). A single day is noisy, hence the smaller weight."
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">
              LONG-TERM FINANCIALS ({financialLean?.inputCount ?? 0}/{financialLean?.maxInputs ?? 2})
            </span>
            <p className="footnote" style={{ marginTop: 0, marginBottom: 4 }}>
              The same Quality and Value scores shown in the Composite Score panel, averaged equally -- not a
              separate fundamentals model.
            </p>
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">SUGGESTED STRIKE BAND</span>
            {moneyness ? (
              <>
                <KVRow
                  label={bias === 'NEUTRAL' ? 'Near-the-money' : `${bias === 'CALL' ? 'OTM Call' : 'OTM Put'} range`}
                  value={`${fmtPrice(moneyness.strikeLow)} — ${fmtPrice(moneyness.strikeHigh)}`}
                  title="1.5x the ticker's 14-day ATR%, clamped to a 3-20% offset band and split 0.6x-1.4x around that midpoint -- a volatility-scaled rule of thumb, not a delta or probability from a real options chain (no options-chain data source is used anywhere in this app)."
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
            Built entirely from data already in this app — no options-chain data source (real strikes, open
            interest, implied volatility) is used anywhere. Direction blends short-term technicals (moving
            averages, MACD, RSI, today's move) 50/50 with long-term financials (the Composite Score's Quality +
            Value) — each missing input is dropped and the rest re-weighted, same convention as the Composite
            Score. The strike band and expiration window are documented rules of thumb, not backtested.
            Informational only — not a trade recommendation, not financial advice, and not a substitute for your
            own research or a real options chain.
          </p>
        </>
      )}
    </Panel>
  );
}
