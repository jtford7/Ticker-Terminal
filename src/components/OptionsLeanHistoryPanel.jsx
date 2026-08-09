import Panel from './Panel.jsx';
import { computeOptionsLeanMovers, getOptionsLeanHistory } from '../lib/optionsLeanHistory.js';
import { OPTIONS_LEAN_HORIZONS } from '../lib/optionsLean.js';
import { signalColorClass } from '../lib/gradeDisplay.js';

const BIAS_LABEL = { CALL: 'CALL', PUT: 'PUT', NEUTRAL: 'NEUTRAL' };
const BIAS_SIGNAL_CLASS = { CALL: 'BUY', PUT: 'SELL', NEUTRAL: 'HOLD' };

function DirectionCell({ direction }) {
  if (direction === 'up') return <span className="green">▲ MORE BULLISH</span>;
  if (direction === 'down') return <span className="red">▼ MORE BEARISH</span>;
  if (direction === 'same') return <span className="muted">– STABLE</span>;
  return <span className="na">n/a</span>;
}

function BiasCell({ bias }) {
  if (!bias) return <span className="na">n/a</span>;
  return <span className={signalColorClass(BIAS_SIGNAL_CLASS[bias])}>{BIAS_LABEL[bias]}</span>;
}

export default function OptionsLeanHistoryPanel({ loadedSymbol, horizon, onOpenTicker }) {
  const movers = computeOptionsLeanMovers(horizon);
  const currentTickerHistory = loadedSymbol ? getOptionsLeanHistory(loadedSymbol, horizon) : [];
  const recentForTicker = currentTickerHistory.slice(-10).reverse();
  const horizonLabel = OPTIONS_LEAN_HORIZONS[horizon]?.label ?? horizon;

  return (
    <Panel title={`OPTIONS LEAN — TRACKING (${horizonLabel})`} loading={false} areaClass="area-full">
      {loadedSymbol && (
        <div style={{ marginBottom: 14 }}>
          <span className="cyan sub-header">
            {loadedSymbol} — RECENT SNAPSHOTS ({horizonLabel})
          </span>
          {recentForTicker.length === 0 ? (
            <div className="empty-state">
              No {horizonLabel} history yet for {loadedSymbol} — a snapshot is recorded automatically each day this
              ticker's Options Lean is computed above.
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Lean</th>
                    <th className="right">Score</th>
                    <th>Conviction</th>
                  </tr>
                </thead>
                <tbody>
                  {recentForTicker.map((entry) => (
                    <tr key={entry.date}>
                      <td className="muted">{entry.date}</td>
                      <td>
                        <BiasCell bias={entry.bias} />
                      </td>
                      <td className="right num">{entry.score != null ? Math.round(entry.score) : <span className="na">n/a</span>}</td>
                      <td className="muted">{entry.conviction ?? <span className="na">n/a</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <span className="cyan sub-header">ALL TRACKED TICKERS</span>
      {movers.length === 0 ? (
        <div className="empty-state">
          No Options Lean history recorded yet. Load a ticker in the Terminal tab — a snapshot is recorded
          automatically each day its Options Lean is computed, and trends appear once a ticker has been viewed on
          two different days.
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Current Lean</th>
                <th className="right">Score</th>
                <th>As Of</th>
                <th>Previous Lean</th>
                <th className="right">Score</th>
                <th>As Of</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {movers.map((m) => (
                <tr key={m.ticker} onClick={() => onOpenTicker?.(m.ticker)} style={{ cursor: 'pointer' }}>
                  <td>{m.ticker}</td>
                  <td>
                    <BiasCell bias={m.current?.bias} />
                  </td>
                  <td className="right num">
                    {m.current?.score != null ? Math.round(m.current.score) : <span className="na">n/a</span>}
                  </td>
                  <td className="muted">{m.current?.date ?? '—'}</td>
                  <td>
                    <BiasCell bias={m.previous?.bias} />
                  </td>
                  <td className="right num">
                    {m.previous?.score != null ? Math.round(m.previous.score) : <span className="na">n/a</span>}
                  </td>
                  <td className="muted">{m.previous?.date ?? '—'}</td>
                  <td>
                    <DirectionCell direction={m.direction} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="footnote">
        Recorded in this browser only — one snapshot per ticker per day, taken whenever that ticker's Options Lean
        is computed in the Terminal tab (there's no bulk background scan for this, unlike the Composite Grade).
        Click a row to open that ticker in the Terminal tab. Same limitations as the Options Lean panel above apply
        to every snapshot here — informational only, not a trade recommendation.
      </p>
    </Panel>
  );
}
