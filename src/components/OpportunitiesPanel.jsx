import { useMemo, useState } from 'react';
import Panel from './Panel.jsx';
import { rankOpportunities } from '../lib/optionsOpportunities.js';
import { describeChainError } from '../lib/optionsChain.js';
import { fmtPrice, fmtPct } from '../lib/format.js';

function fmtIv(v) {
  return v != null ? `${(v * 100).toFixed(1)}%` : null;
}

function verdictClass(verdict) {
  if (verdict === 'Strong Candidate') return 'verdict-up';
  if (verdict === 'Tradable') return 'verdict-mixed';
  return 'verdict-down';
}

const DTE_BUCKETS = [
  ['any', 'Any', () => true],
  ['0-14', '0-14d', (dte) => dte <= 14],
  ['15-45', '15-45d', (dte) => dte > 14 && dte <= 45],
  ['46+', '46d+', (dte) => dte > 45],
];

export default function OpportunitiesPanel({ symbol, chain, loading, error, price, ivHvRatio, realizedVolPct, daysToEarnings }) {
  const [sideFilter, setSideFilter] = useState('any');
  const [dteFilter, setDteFilter] = useState('any');
  const [minScore, setMinScore] = useState(0);

  const ranked = useMemo(() => {
    if (!chain?.contracts) return [];
    return rankOpportunities(chain.contracts, { price, ivHvRatio, realizedVolPct, daysToEarnings });
  }, [chain, price, ivHvRatio, realizedVolPct, daysToEarnings]);

  const dteBucketFn = DTE_BUCKETS.find(([key]) => key === dteFilter)?.[2] ?? (() => true);
  const filtered = ranked.filter(
    (r) =>
      (sideFilter === 'any' || r.contract.side === sideFilter) &&
      dteBucketFn(r.contract.dte) &&
      r.score >= minScore
  );

  return (
    <Panel title="Top Opportunities" loading={loading} areaClass="area-full">
      {error === 'options_chain_unconfigured' ? (
        <div className="empty-state">
          — n/a (MARKETDATA_TOKEN isn't configured on the server, so real chain data isn't available)
        </div>
      ) : error ? (
        <div className="empty-state">— n/a ({describeChainError(error)})</div>
      ) : !chain && !loading ? (
        <div className="empty-state">No chain data yet.</div>
      ) : (
        <>
          <p className="footnote" style={{ marginTop: 0 }}>
            Scored 0-100 on liquidity (30), model POP (20), breakeven vs. expected move (8), moneyness (8), theta
            (12), DTE (7), IV-vs-realized-vol (8), and earnings/crush risk (7). Gated to spread ≤25% and score ≥38,
            then ranked by RAR: (expected payoff capped at the 1σ favorable-move target − premium) / premium.
            Edge compares the contract's price to a fair value repriced with this ticker's own realized vol instead
            of market IV. Heuristic, informational only -- not a recommendation.
          </p>

          <div className="opportunities-filters">
            <label>
              Side
              <select value={sideFilter} onChange={(e) => setSideFilter(e.target.value)}>
                <option value="any">Any</option>
                <option value="call">Call</option>
                <option value="put">Put</option>
              </select>
            </label>
            <label>
              DTE
              <select value={dteFilter} onChange={(e) => setDteFilter(e.target.value)}>
                {DTE_BUCKETS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Min Score
              <select value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
                {[0, 38, 50, 60, 70].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
              {filtered.length} of {ranked.length} shown
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              — n/a (no contracts cleared the quality gate at this DTE, or none match the current filters)
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th className="right">Strike</th>
                    <th className="right">Expiry</th>
                    <th className="right">DTE</th>
                    <th className="right">Mid</th>
                    <th className="right">Spread</th>
                    <th className="right">OI</th>
                    <th className="right">IV</th>
                    <th className="right">Δ</th>
                    <th className="right">Θ/Day</th>
                    <th className="right">POP</th>
                    <th className="right">BE Dist</th>
                    <th className="right">Exp Move</th>
                    <th className="right">RAR</th>
                    <th className="right">Edge</th>
                    <th className="right">Score</th>
                    <th className="right">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const c = r.contract;
                    const beDistPct = price ? (r.breakevenDist / price) * 100 : null;
                    return (
                      <tr key={c.optionSymbol}>
                        <td>
                          <span className={`side-pill ${c.side}`}>{c.side?.toUpperCase()}</span>
                        </td>
                        <td className="right num">{fmtPrice(c.strike)}</td>
                        <td className="right num">{c.expiration}</td>
                        <td className="right num">{c.dte}</td>
                        <td className="right num">{fmtPrice(c.mid)}</td>
                        <td className={`right num ${r.spreadPct != null && r.spreadPct > 20 ? 'red' : ''}`}>
                          {r.spreadPct != null ? `${r.spreadPct.toFixed(1)}%` : <span className="na">n/a</span>}
                        </td>
                        <td className="right num">{c.openInterest ?? <span className="na">n/a</span>}</td>
                        <td className="right num">{fmtIv(c.iv) ?? <span className="na">n/a</span>}</td>
                        <td className="right num">{c.delta != null ? c.delta.toFixed(2) : <span className="na">n/a</span>}</td>
                        <td className="right num">{c.theta != null ? c.theta.toFixed(2) : <span className="na">n/a</span>}</td>
                        <td className="right num green">{r.pop != null ? `${r.pop.toFixed(0)}%` : <span className="na">n/a</span>}</td>
                        <td className="right num">{beDistPct != null ? fmtPct(beDistPct) : <span className="na">n/a</span>}</td>
                        <td className="right num">{r.expectedMove != null ? fmtPrice(r.expectedMove) : <span className="na">n/a</span>}</td>
                        <td className={`right num ${colorForSigned(r.rar)}`}>
                          {r.rar != null ? fmtPct(r.rar) : <span className="na">n/a</span>}
                        </td>
                        <td className={`right num ${colorForSigned(r.edge)}`}>
                          {r.edge != null ? fmtPct(r.edge) : <span className="na">n/a</span>}
                        </td>
                        <td className="right num" style={{ fontWeight: 700 }}>
                          {Math.round(r.score)}
                        </td>
                        <td className="right">
                          <span className={`verdict ${verdictClass(r.verdict)}`}>{r.verdict}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

function colorForSigned(v) {
  if (v == null) return '';
  return v >= 0 ? 'green' : 'red';
}
