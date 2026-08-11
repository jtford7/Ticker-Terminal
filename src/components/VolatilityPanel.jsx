import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import LineChart from './LineChart.jsx';
import { computeAtmIv, computeExpectedMove, describeChainError } from '../lib/optionsChain.js';
import { filterByExpiration } from '../lib/optionsExpirations.js';
import { computeTermStructure, computeSmile } from '../lib/volatilitySurface.js';
import { fmtIv } from './OptionsChainPanel.jsx';
import { fmtPrice, fmtPct } from '../lib/format.js';

export default function VolatilityPanel({ symbol, chain, expiration, loading, error, price, realizedVol }) {
  const contracts = filterByExpiration(chain?.contracts, expiration);
  const targetDte = contracts[0]?.dte ?? null;
  const atmIv = computeAtmIv(contracts, price);
  const atmIvPct = atmIv != null ? atmIv * 100 : null;
  const expectedMove = computeExpectedMove(price, atmIv, targetDte);
  const emPct = price && expectedMove != null ? (expectedMove / price) * 100 : null;
  const ivHvRatio = atmIvPct != null && realizedVol ? atmIvPct / realizedVol : null;

  // The shared chain (see App.jsx) already spans every expiration, so both
  // charts come straight out of it -- no separate fetch needed here anymore.
  const termStructure = chain ? computeTermStructure(chain.contracts, price) : [];
  const smile = chain ? computeSmile(contracts, price) : null;

  return (
    <Panel title="Volatility" loading={loading} areaClass="area-full">
      {error === 'options_chain_unconfigured' ? (
        <div className="empty-state">
          — n/a (MARKETDATA_TOKEN isn't configured on the server, so real chain-implied volatility isn't available)
        </div>
      ) : error ? (
        <div className="empty-state">— n/a ({describeChainError(error)})</div>
      ) : !chain && !loading ? (
        <div className="empty-state">No chain data yet.</div>
      ) : contracts.length === 0 && !loading ? (
        <div className="empty-state">
          — n/a (no contracts matched — {symbol} may not have listed options at this expiration)
        </div>
      ) : (
        <>
          <KVRow
            label={`ATM IV (~${targetDte}d)`}
            value={fmtIv(atmIv)}
            title="Average implied volatility of the call and put at the strike closest to the current price."
          />
          <KVRow
            label="Realized Vol (20D)"
            value={realizedVol != null ? `${realizedVol.toFixed(1)}%` : null}
            title="Annualized standard deviation of daily log returns over the trailing 20 sessions."
          />
          <KVRow
            label="IV / HV Ratio"
            value={ivHvRatio != null ? ivHvRatio.toFixed(2) : null}
            colorClass={ivHvRatio != null ? (ivHvRatio > 1.15 ? 'amber' : ivHvRatio < 0.85 ? 'cyan' : '') : ''}
            title="ATM IV divided by realized (historical) volatility. Above ~1.15 means options are pricing in more movement than the stock has actually shown recently; below ~0.85 means the opposite."
          />
          <KVRow
            label="Expected Move"
            value={expectedMove != null ? `±${fmtPrice(expectedMove)} (${fmtPct(emPct)})` : null}
            title={`One-sigma expected move = price × ATM IV × √(DTE/365), a ~68% confidence range for where ${symbol} lands by expiration.`}
          />

          <div className="volatility-charts" style={{ marginTop: 10 }}>
            <div>
              <span className="cyan sub-header">IV TERM STRUCTURE</span>
              {termStructure.length < 2 ? (
                <div className="empty-state">— n/a (not enough expirations returned)</div>
              ) : (
                <LineChart
                  series={[{ name: 'ATM IV', color: 'var(--accent)', points: termStructure.map((p) => ({ x: p.dte, y: p.atmIv })) }]}
                  markerX={targetDte}
                  markerLabel={targetDte != null ? `${targetDte}d` : null}
                  xFmt={(v) => `${Math.round(v)}d`}
                  yFmt={(v) => `${v.toFixed(0)}%`}
                />
              )}
            </div>
            <div>
              <span className="cyan sub-header">IV SMILE ({smile?.expiration ?? expiration ?? 'selected expiry'})</span>
              {!smile || (smile.calls.length < 2 && smile.puts.length < 2) ? (
                <div className="empty-state">— n/a (not enough strikes at this expiration)</div>
              ) : (
                <>
                  <LineChart
                    series={[
                      { name: 'Calls', color: 'var(--cyan)', points: smile.calls },
                      { name: 'Puts', color: 'var(--red)', points: smile.puts },
                    ]}
                    markerX={price}
                    markerLabel={price != null ? fmtPrice(price) : null}
                    xFmt={(v) => fmtPrice(v)}
                    yFmt={(v) => `${v.toFixed(0)}%`}
                  />
                  <div className="volatility-chart-legend">
                    <span>
                      <span className="swatch" style={{ background: 'var(--cyan)' }} /> Calls
                    </span>
                    <span>
                      <span className="swatch" style={{ background: 'var(--red)' }} /> Puts
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
