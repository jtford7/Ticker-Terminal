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

function ShortTermInputs({ ti }) {
  return (
    <>
      <KVRow
        label="Moving Averages"
        value={ti.maScore != null ? Math.round(ti.maScore) : null}
        colorClass={scoreColorClass(ti.maScore)}
        title="25% of the technical leg: clamp(50 + %-above-50D×3) and clamp(50 + %-above-200D×2), averaged."
      />
      <KVRow
        label="MACD (12,26,9)"
        value={
          ti.macdScore != null
            ? `${Math.round(ti.macdScore)}${ti.macdExpanding == null ? '' : ti.macdExpanding ? ' (expanding)' : ' (contracting)'}`
            : null
        }
        colorClass={scoreColorClass(ti.macdScore)}
        title="25% of the technical leg: histogram (12/26-day EMA spread minus its own 9-day EMA signal line), expressed in units of this ticker's own 14-day ATR. Positive & expanding = upward momentum accelerating; negative & expanding = downward momentum accelerating; contracting = the two averages converging, i.e. momentum fading either way."
      />
      <KVRow
        label="RSI (14)"
        value={ti.rsi14 != null ? `${Math.round(ti.rsi14)}${ti.rsiExtreme ? ` (${ti.rsiExtreme})` : ''}` : null}
        colorClass={scoreColorClass(ti.rsiScore)}
        title="15% of the technical leg, used directly as a 0-100 score (>50 favors calls, <50 favors puts). Above 70 or below 30 is flagged overbought/oversold -- a caution on reversal risk, not a sign flip."
      />
      <KVRow
        label="RS vs SPY (3M)"
        value={fmtPct(ti.rsVsSpy)}
        colorClass={scoreColorClass(ti.rsScore)}
        title="20% of the technical leg: this ticker's 3M return minus SPY's 3M return."
      />
      <KVRow
        label="Today's Move"
        value={fmtPct(ti.todayChangePct)}
        colorClass={scoreColorClass(ti.dayMoveScore)}
        title="15% of the technical leg: today's % change in the underlying, expressed in units of this ticker's own ATR% (there's no live options price feed in this app, so the underlying's own day move stands in for the option's move). A single day is noisy, hence the smaller weight."
      />
    </>
  );
}

function MediumTermInputs({ ti }) {
  return (
    <>
      <KVRow
        label="vs 200D MA"
        value={ti.ma200Score != null ? Math.round(ti.ma200Score) : null}
        colorClass={scoreColorClass(ti.ma200Score)}
        title="30% of the technical leg: clamp(50 + %-above-200D-MA×2). The 14-day RSI/MACD/day-move used at the short horizon are dropped here -- they say nothing useful about a 180-day view."
      />
      <KVRow
        label="RS vs SPY (6M)"
        value={fmtPct(ti.rsVsSpy6m)}
        colorClass={scoreColorClass(ti.rs6mScore)}
        title="50% of the technical leg (dominant): this ticker's 6M return minus SPY's 6M return -- is this the stronger asset over roughly this horizon."
      />
      <KVRow
        label="6M Return"
        value={fmtPct(ti.ret6m)}
        colorClass={scoreColorClass(ti.ret6mScore)}
        title="20% of the technical leg: this ticker's own trailing 6M return, clamp(50 + return×1), as a trend-magnitude read."
      />
    </>
  );
}

function LongTermInputs({ ti }) {
  return (
    <>
      <KVRow
        label="vs 200D MA"
        value={ti.ma200Score != null ? Math.round(ti.ma200Score) : null}
        colorClass={scoreColorClass(ti.ma200Score)}
        title="30% of the technical leg: clamp(50 + %-above-200D-MA×2)."
      />
      <KVRow
        label="RS vs SPY (12M)"
        value={fmtPct(ti.rsVsSpy12m)}
        colorClass={scoreColorClass(ti.rs12mScore)}
        title="50% of the technical leg (dominant): this ticker's 12M return minus SPY's 12M return."
      />
      <KVRow
        label="CAGR"
        value={fmtPct(ti.cagr)}
        colorClass={scoreColorClass(ti.cagrScore)}
        title="20% of the technical leg: annualized price growth over the ~2y candle window this app fetches, clamp(50 + CAGR×1), as a trend-magnitude read."
      />
    </>
  );
}

const TECHNICAL_INPUTS_BY_HORIZON = { short: ShortTermInputs, medium: MediumTermInputs, long: LongTermInputs };

export default function OptionsLeanPanel({ lean, loading }) {
  const { bias, conviction, technicalLean, financialLean, moneyness, expiration, horizon, label, dte, technicalWeight, financialWeight } =
    lean || {};
  const ti = technicalLean?.inputs || {};
  const TechnicalInputs = TECHNICAL_INPUTS_BY_HORIZON[horizon] || ShortTermInputs;
  const techPct = technicalWeight != null ? Math.round(technicalWeight * 100) : null;
  const finPct = financialWeight != null ? Math.round(financialWeight * 100) : null;

  return (
    <Panel title={`OPTIONS LEAN — ${label ?? ''}`} loading={loading} areaClass="area-full">
      {!bias ? (
        <div className="empty-state">— n/a (need Technicals or a Composite Grade for this ticker first)</div>
      ) : (
        <>
          <div className="kv-row">
            <span className="kv-label">Direction</span>
            <span
              className={`kv-value ${signalColorClass(BIAS_SIGNAL_CLASS[bias])}`}
              title={`${techPct}% technicals blended with ${finPct}% long-term financials (Quality + Value) -- >=55 call lean, <=45 put lean, in between neutral. Weighting shifts toward financials at longer horizons.`}
            >
              {BIAS_LABEL[bias]}
            </span>
          </div>
          <KVRow
            label="Conviction"
            value={conviction?.label}
            colorClass={convictionColorClass(conviction?.label)}
            title="How far the blended lean score sits from the 50 (neutral) midpoint -- not a probability of the trade working out."
          />

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">
              {label?.toUpperCase()} TECHNICALS ({technicalLean?.inputCount ?? 0}/{technicalLean?.maxInputs ?? 0}) — {techPct}% of blend
            </span>
            <TechnicalInputs ti={ti} />
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">
              LONG-TERM FINANCIALS ({financialLean?.inputCount ?? 0}/{financialLean?.maxInputs ?? 2}) — {finPct}% of blend
            </span>
            <p className="footnote" style={{ marginTop: 0, marginBottom: 4 }}>
              The same Quality and Value scores shown in the Composite Score panel, averaged equally -- not a
              separate fundamentals model, and not horizon-specific (there's no "30-day version" of a company's
              margins or valuation).
            </p>
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">SUGGESTED STRIKE BAND (~{dte}D)</span>
            {moneyness ? (
              <>
                <KVRow
                  label={bias === 'NEUTRAL' ? 'Near-the-money' : `${bias === 'CALL' ? 'OTM Call' : 'OTM Put'} range`}
                  value={`${fmtPrice(moneyness.strikeLow)} — ${fmtPrice(moneyness.strikeHigh)}`}
                  title="1.5x the ticker's 14-day ATR%, scaled by √(DTE/14) so the band widens with time, clamped to a 3-100% offset and split 0.6x-1.4x around that midpoint -- a volatility-scaled rule of thumb, not a delta or probability from a real options chain. See the Live Options Chain panel below for a real, IV-based expected move instead."
                />
                <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                  ~{moneyness.lowOffsetPct.toFixed(1)}%–{moneyness.highOffsetPct.toFixed(1)}% out-of-the-money,
                  scaled off this ticker's own realized volatility (ATR%) and this horizon's {dte}-day window.
                </p>
              </>
            ) : (
              <div className="empty-state">— n/a (need Technicals/ATR% for this ticker first)</div>
            )}
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">EXPIRATION</span>
            <KVRow label={`${label} window`} value={`~${expiration?.dte}d out`} title={`Fixed to this horizon's DTE (${dte} days).`} />
            {expiration?.earningsWithinWindow && (
              <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                Next earnings in {expiration.daysToEarnings}d, inside this window — expect roughly{' '}
                {expiration.approxEarningsCount} earnings print{expiration.approxEarningsCount === 1 ? '' : 's'}{' '}
                (and the implied-volatility swings around each) before this expiration.
                {horizon === 'short' &&
                  ' At this horizon a single print dominates the risk -- consider an expiration on either side of the date if you want to avoid or specifically capture it.'}
              </p>
            )}
          </div>

          <p className="footnote" style={{ marginTop: 10 }}>
            Built entirely from data already in this app — <strong>no options-chain data source (real strikes,
            open interest, implied volatility, skew, put/call ratio) is used in this score</strong> (the Live
            Options Chain panel below shows real chain data separately, but it isn't blended in here). Direction
            blends this horizon's technicals ({techPct}%) with long-term financials ({finPct}%) — each missing
            input is dropped and the rest re-weighted, same convention as the Composite Score. The strike band is a
            volatility-scaled rule of thumb (ATR-based, time-scaled, not implied-volatility- or
            expected-move-based), not backtested. Informational only — not a trade recommendation, not financial
            advice, and not a substitute for your own research or a real options chain.
          </p>
        </>
      )}
    </Panel>
  );
}
