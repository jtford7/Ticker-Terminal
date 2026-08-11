import Panel from './Panel.jsx';
import { loadWatchlist } from '../lib/watchlist.js';
import { computeMovers } from '../lib/gradeHistory.js';
import { gradeColorClass } from '../lib/gradeDisplay.js';

function DirectionCell({ direction }) {
  if (direction === 'up') return <span className="green">▲ IMPROVED</span>;
  if (direction === 'down') return <span className="red">▼ WORSENED</span>;
  if (direction === 'same') return <span className="muted">– STABLE</span>;
  return <span className="na">n/a</span>;
}

export default function TrendsPanel({ onOpenTicker }) {
  const watchlist = loadWatchlist();
  const movers = computeMovers(watchlist);

  const hasAnyHistory = movers.some((m) => m.current != null);

  return (
    <Panel title="Trends" loading={false} areaClass="area-full">
      {watchlist.length === 0 ? (
        <div className="empty-state">Add tickers to your watchlist in the Screener tab first.</div>
      ) : !hasAnyHistory ? (
        <div className="empty-state">
          No grade history yet. Run a scan in the Screener tab — each scan records a snapshot, and trends appear
          once a ticker has been scanned on two different days.
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ticker</th>
                <th className="right">Current Grade</th>
                <th>As Of</th>
                <th className="right">Previous Grade</th>
                <th>As Of</th>
                <th className="right">Δ Score</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {movers.map((m) => {
                const delta =
                  m.current?.score != null && m.previous?.score != null
                    ? m.current.score - m.previous.score
                    : null;
                return (
                  <tr key={m.ticker} onClick={() => onOpenTicker?.(m.ticker)} style={{ cursor: 'pointer' }}>
                    <td>{m.ticker}</td>
                    <td className={`right ${gradeColorClass(m.current?.letter)}`} style={{ fontWeight: 700 }}>
                      {m.current?.letter ?? <span className="na">n/a</span>}
                    </td>
                    <td className="muted">{m.current?.date ?? '—'}</td>
                    <td className={`right ${gradeColorClass(m.previous?.letter)}`} style={{ fontWeight: 700 }}>
                      {m.previous?.letter ?? <span className="na">n/a</span>}
                    </td>
                    <td className="muted">{m.previous?.date ?? '—'}</td>
                    <td className={`right num ${delta > 0 ? 'pos' : delta < 0 ? 'neg' : ''}`}>
                      {delta != null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}` : <span className="na">n/a</span>}
                    </td>
                    <td>
                      <DirectionCell direction={m.direction} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="footnote">
        Grade history is recorded in this browser each time you scan the Screener — one snapshot per ticker per
        day. Click a row to open it in the Terminal tab.
      </p>
    </Panel>
  );
}
