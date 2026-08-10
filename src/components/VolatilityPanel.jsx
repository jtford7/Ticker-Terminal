import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { computeAtmIv, computeExpectedMove } from '../lib/optionsChain.js';
import { fmtIv } from './OptionsChainPanel.jsx';
import { fmtPrice, fmtPct } from '../lib/format.js';

export default function VolatilityPanel({ symbol, chain, loading, error, price, targetDte, realizedVol }) {
  const contracts = chain?.contracts || [];
  const atmIv = computeAtmIv(contracts, price);
  const atmIvPct = atmIv != null ? atmIv * 100 : null;
  const expectedMove = computeExpectedMove(price, atmIv, targetDte);
  const emPct = price && expectedMove != null ? (expectedMove / price) * 100 : null;
  const ivHvRatio = atmIvPct != null && realizedVol ? atmIvPct / realizedVol : null;

  return (
    <Panel title="Volatility" loading={loading} areaClass="area-full">
      {error === 'options_chain_unconfigured' ? (
        <div className="empty-state">
          — n/a (MARKETDATA_TOKEN isn't configured on the server, so real chain-implied volatility isn't available)
        </div>
      ) : error ? (
        <div className="empty-state">— n/a (source unavailable: {error})</div>
      ) : !chain && !loading ? (
        <div className="empty-state">No chain data yet.</div>
      ) : contracts.length === 0 && !loading ? (
        <div className="empty-state">
          — n/a (no contracts matched — {symbol} may not have listed options at ~{targetDte} DTE)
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
          <p className="footnote" style={{ marginTop: 10 }}>
            IV term structure (across expirations) and the IV smile (across strikes) are next up for this page --
            today this only shows a single-expiration snapshot at the horizon selected above.
          </p>
        </>
      )}
    </Panel>
  );
}
