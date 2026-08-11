import { useState } from 'react';
import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import LineChart from './LineChart.jsx';
import { computeAtmIv, computeExpectedMove, fetchOptionsChain, describeChainError, DEFAULT_MIN_OPEN_INTEREST, DEFAULT_MIN_VOLUME } from '../lib/optionsChain.js';
import { computeTermStructure, computeSmile } from '../lib/volatilitySurface.js';
import { fmtIv } from './OptionsChainPanel.jsx';
import { fmtPrice, fmtPct } from '../lib/format.js';

const SURFACE_STRIKE_LIMIT = 12;

export default function VolatilityPanel({ symbol, chain, loading, error, price, targetDte, realizedVol }) {
  const [surface, setSurface] = useState(null);
  const [surfaceLoading, setSurfaceLoading] = useState(false);
  const [surfaceError, setSurfaceError] = useState(null);

  const contracts = chain?.contracts || [];
  const atmIv = computeAtmIv(contracts, price);
  const atmIvPct = atmIv != null ? atmIv * 100 : null;
  const expectedMove = computeExpectedMove(price, atmIv, targetDte);
  const emPct = price && expectedMove != null ? (expectedMove / price) * 100 : null;
  const ivHvRatio = atmIvPct != null && realizedVol ? atmIvPct / realizedVol : null;

  async function loadSurface() {
    setSurfaceLoading(true);
    setSurfaceError(null);
    try {
      // No dte/expiration filter -- this pulls every expiration MarketData.app
      // has for the symbol in one request, which is why it's a separate
      // on-demand button rather than something fetched automatically like
      // the single-expiration chain above.
      const json = await fetchOptionsChain(symbol, {
        strikeLimit: SURFACE_STRIKE_LIMIT,
        minOpenInterest: DEFAULT_MIN_OPEN_INTEREST,
        minVolume: DEFAULT_MIN_VOLUME,
      });
      setSurface(json);
    } catch (err) {
      setSurfaceError(err?.message || 'options_chain_error');
    } finally {
      setSurfaceLoading(false);
    }
  }

  const termStructure = surface ? computeTermStructure(surface.contracts, price) : [];
  const smile = surface ? computeSmile(surface.contracts, price) : null;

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

          <div style={{ marginTop: 10 }}>
            {!surface ? (
              <>
                <button type="button" onClick={loadSurface} disabled={surfaceLoading}>
                  {surfaceLoading ? 'Loading…' : 'Load Term Structure & Smile'}
                </button>
                <p className="footnote" style={{ marginTop: 6, marginBottom: 0 }}>
                  Pulls every expiration for {symbol} in one extra request -- not fetched automatically since it
                  costs more against your MarketData.app credits than the single-expiration data above.
                </p>
                {surfaceError && (
                  <p className="footnote red" style={{ marginTop: 6, marginBottom: 0 }}>
                    — n/a ({describeChainError(surfaceError)})
                  </p>
                )}
              </>
            ) : (
              <div className="volatility-charts">
                <div>
                  <span className="cyan sub-header">IV TERM STRUCTURE</span>
                  {termStructure.length < 2 ? (
                    <div className="empty-state">— n/a (not enough expirations returned)</div>
                  ) : (
                    <LineChart
                      series={[{ name: 'ATM IV', color: 'var(--accent)', points: termStructure.map((p) => ({ x: p.dte, y: p.atmIv })) }]}
                      xFmt={(v) => `${Math.round(v)}d`}
                      yFmt={(v) => `${v.toFixed(0)}%`}
                    />
                  )}
                </div>
                <div>
                  <span className="cyan sub-header">IV SMILE ({smile?.expiration ?? 'front expiry'})</span>
                  {!smile || (smile.calls.length < 2 && smile.puts.length < 2) ? (
                    <div className="empty-state">— n/a (not enough strikes at the front expiration)</div>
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
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
