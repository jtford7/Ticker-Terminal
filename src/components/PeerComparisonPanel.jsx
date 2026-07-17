import Panel from './Panel.jsx';
import { scoreColorClass } from '../lib/gradeDisplay.js';

export default function PeerComparisonPanel({ peers, loading, onOpenTicker }) {
  const hasPeers = Array.isArray(peers) && peers.length > 0;

  return (
    <Panel title="PEER COMPARISON" loading={loading} areaClass="area-peers">
      {!hasPeers ? (
        <div className="empty-state">— n/a (sector data only available for S&amp;P 500 constituents)</div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th className="right">P/E</th>
                  <th className="right">P/S</th>
                  <th className="right">PEG</th>
                  <th className="right">Value Score</th>
                </tr>
              </thead>
              <tbody>
                {peers.map((p) => (
                  <tr key={p.ticker} onClick={() => onOpenTicker?.(p.ticker)} style={{ cursor: 'pointer' }}>
                    <td>{p.ticker}</td>
                    <td className="right num">{p.pe != null ? `${p.pe.toFixed(1)}x` : <span className="na">n/a</span>}</td>
                    <td className="right num">{p.ps != null ? `${p.ps.toFixed(1)}x` : <span className="na">n/a</span>}</td>
                    <td className="right num">{p.peg != null ? p.peg.toFixed(2) : <span className="na">n/a</span>}</td>
                    <td className={`right num ${scoreColorClass(p.score)}`}>
                      {p.score != null ? Math.round(p.score) : <span className="na">n/a</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">
            Same-sector S&amp;P 500 names (up to 5, file order — not ranked by market cap, since that
            needs a fetch we'd rather not spend just to sort a peer list). Value Score is the same
            formula as the Composite Score's Value sub-score. Click a row to open it in the Terminal tab
            for live price and the rest of its data. On a fresh page load with the ticker tape expanded,
            this can take up to a minute to populate — it shares Finnhub's free-tier rate limit with the
            tape's ~49-symbol feed, so this queues behind that until the tape's own seed clears; it's
            faster on later loads once that's cached, or with the tape minimized.
          </p>
        </>
      )}
    </Panel>
  );
}
