import { useEffect, useState } from 'react';
import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fetchOptionsChain, computeAtmIv, computeExpectedMove, selectCandidateContracts } from '../lib/optionsChain.js';
import { fmtPrice, fmtPct } from '../lib/format.js';

const DEFAULT_MIN_OPEN_INTEREST = 100;
const DEFAULT_MIN_VOLUME = 10;
const STRIKE_LIMIT = 20;

function fmtIv(v) {
  return v != null ? `${(v * 100).toFixed(1)}%` : null;
}

// Real options-chain data from MarketData.app (server/marketdata.js), fetched
// only while this tab is actually open -- unlike every other panel in the
// Options tab, this costs a real API call against a paid token, so it's not
// fetched alongside the rest of the Terminal tab's data on every ticker load.
export default function OptionsChainPanel({ symbol, active, bias, price, targetDte }) {
  const [chain, setChain] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!active || !symbol || !targetDte) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchOptionsChain(symbol, {
      dte: targetDte,
      strikeLimit: STRIKE_LIMIT,
      minOpenInterest: DEFAULT_MIN_OPEN_INTEREST,
      minVolume: DEFAULT_MIN_VOLUME,
    })
      .then((json) => {
        if (!cancelled) setChain(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'options_chain_error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, symbol, targetDte]);

  if (!active) return null;

  const contracts = chain?.contracts || [];
  const atmIv = computeAtmIv(contracts, price);
  const expectedMove = computeExpectedMove(price, atmIv, targetDte);
  const emPct = price && expectedMove != null ? (expectedMove / price) * 100 : null;
  const candidates = selectCandidateContracts(contracts, { bias, price, expectedMove });

  return (
    <Panel title="LIVE OPTIONS CHAIN" loading={loading} areaClass="area-full">
      {error === 'options_chain_unconfigured' ? (
        <div className="empty-state">
          — n/a (MARKETDATA_TOKEN isn't configured on the server, so real chain data isn't available; the Options
          Lean panel above still works off stock-market data alone)
        </div>
      ) : error ? (
        <div className="empty-state">— n/a (source unavailable: {error})</div>
      ) : !chain ? (
        <div className="empty-state">{loading ? 'Loading chain…' : 'No chain data yet.'}</div>
      ) : contracts.length === 0 ? (
        <div className="empty-state">
          — n/a (no contracts matched — {symbol} may not have listed options, or none met the min open interest /
          volume liquidity floor at ~{targetDte} DTE)
        </div>
      ) : (
        <>
          <KVRow
            label={`ATM IV (~${targetDte}d)`}
            value={fmtIv(atmIv)}
            title="Average implied volatility of the call and put at the strike closest to the current price, in the expiration this app is currently suggesting -- real IV, from the chain, not a stand-in."
          />
          <KVRow
            label="Expected Move"
            value={expectedMove != null ? `±${fmtPrice(expectedMove)} (${fmtPct(emPct)})` : null}
            title={`One-sigma expected move = price × ATM IV × √(DTE/365) -- roughly a ~68% confidence range for where ${symbol} lands by expiration, derived from real implied volatility rather than the ATR-based heuristic above.`}
          />

          <div style={{ marginTop: 10 }}>
            <span className="cyan sub-header">
              CANDIDATE CONTRACTS
              {bias === 'CALL' ? ' — CALLS' : bias === 'PUT' ? ' — PUTS' : ' — NEAR THE MONEY'}
            </span>
            <p className="footnote" style={{ marginTop: 0, marginBottom: 4 }}>
              Closest strikes to price ± 0.5× expected move, already filtered server-side to ≥{DEFAULT_MIN_OPEN_INTEREST} open
              interest and ≥{DEFAULT_MIN_VOLUME} volume.
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Strike</th>
                    <th>Side</th>
                    <th className="right">Bid</th>
                    <th className="right">Mid</th>
                    <th className="right">Ask</th>
                    <th className="right">IV</th>
                    <th className="right">Delta</th>
                    <th className="right">OI</th>
                    <th className="right">Vol</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c.optionSymbol}>
                      <td className="num">{fmtPrice(c.strike)}</td>
                      <td>{c.side}</td>
                      <td className="right num">{fmtPrice(c.bid)}</td>
                      <td className="right num">{fmtPrice(c.mid)}</td>
                      <td className="right num">{fmtPrice(c.ask)}</td>
                      <td className="right num">{fmtIv(c.iv) ?? <span className="na">n/a</span>}</td>
                      <td className="right num">{c.delta != null ? c.delta.toFixed(3) : <span className="na">n/a</span>}</td>
                      <td className="right num">{c.openInterest ?? <span className="na">n/a</span>}</td>
                      <td className="right num">{c.volume ?? <span className="na">n/a</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="footnote" style={{ marginTop: 10 }}>
            Real market data from MarketData.app — actual strikes, bid/ask, volume, open interest, implied
            volatility, and greeks, not a heuristic. Still informational only: this shows what's on the chain right
            now, not a recommendation to trade it, and prices move continuously while a real chain doesn't refresh
            here until you reload this tab.
          </p>
        </>
      )}
    </Panel>
  );
}
