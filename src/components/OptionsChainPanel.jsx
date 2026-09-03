import { Fragment, useState } from 'react';
import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { computeAtmIv, computeExpectedMove, describeChainError } from '../lib/optionsChain.js';
import { filterByExpiration } from '../lib/optionsExpirations.js';
import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';
import { probOfProfit } from '../lib/blackScholes.js';
import { probabilityTone } from '../lib/optionsAnalytics.js';

export function fmtIv(v) {
  return v != null ? `${(v * 100).toFixed(1)}%` : null;
}

// Breakeven and the %-distance from the current price to it, in the
// direction that favors the buyer (up for a call, down for a put) -- a
// positive number always means "price needs to move this much further,"
// regardless of side.
function breakevenInfo(contract, price, riskFreeRate, dividendYield) {
  const { side, strike, mid, iv, dte } = contract;
  if (strike == null || mid == null) return { breakeven: null, toBreakevenPct: null, popPct: null };
  const breakeven = side === 'call' ? strike + mid : strike - mid;
  const toBreakevenPct = price ? ((side === 'call' ? breakeven - price : price - breakeven) / price) * 100 : null;
  // "To Breakeven" says how far the stock has to move; PoP says how likely
  // that move is, which is the question a trader is actually asking. See
  // src/lib/blackScholes.js and the Options > Analytics tab for the full
  // probability breakdown (ITM %, touch %, spread PoP).
  const t = dte != null ? dte / 365 : null;
  const popPct = price > 0 && t > 0 && iv > 0 ? probOfProfit(side, breakeven, price, t, iv, riskFreeRate, dividendYield) : null;
  return { breakeven, toBreakevenPct, popPct };
}

// Pure display component -- the chain itself is fetched once, shared across
// the Chain/Volatility/Opportunities/Strategies pages, by the parent (see
// App.jsx's chain-fetch effect) since it's a real metered API call against
// MarketData.app and switching between those pages shouldn't re-fetch it.
export default function OptionsChainPanel({ symbol, active, chain, expiration, loading, error, bias, price, riskFree, dividendYield }) {
  const [side, setSide] = useState(bias === 'PUT' ? 'put' : 'call');

  if (!active) return null;

  const contracts = filterByExpiration(chain?.contracts, expiration);
  const targetDte = contracts[0]?.dte ?? null;
  const atmIv = computeAtmIv(contracts, price);
  const expectedMove = computeExpectedMove(price, atmIv, targetDte);
  const emPct = price && expectedMove != null ? (expectedMove / price) * 100 : null;

  const rows = contracts
    .filter((c) => c.side === side && c.strike != null)
    .sort((a, b) => b.strike - a.strike)
    .map((c) => ({ contract: c, ...breakevenInfo(c, price, riskFree?.rate, dividendYield ?? 0) }));
  const dividerIndex = price != null ? rows.findIndex((r) => r.contract.strike <= price) : -1;

  return (
    <Panel title="Live Options Chain" loading={loading} areaClass="area-full">
      {error ? (
        <div className="empty-state">— n/a ({describeChainError(error)})</div>
      ) : !chain ? (
        <div className="empty-state">{loading ? 'Loading chain…' : 'No chain data yet.'}</div>
      ) : contracts.length === 0 ? (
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
            label="Expected Move"
            value={expectedMove != null ? `±${fmtPrice(expectedMove)} (${fmtPct(emPct)})` : null}
            title={`One-sigma expected move = price × ATM IV × √(DTE/365) -- roughly a ~68% confidence range for where ${symbol} lands by expiration, derived from real implied volatility rather than the ATR-based heuristic above.`}
          />

          <div className="chain-side-toggle">
            <button type="button" className={side === 'call' ? 'active' : ''} onClick={() => setSide('call')}>
              Call
            </button>
            <button type="button" className={side === 'put' ? 'active' : ''} onClick={() => setSide('put')}>
              Put
            </button>
          </div>

          {rows.length === 0 ? (
            <div className="empty-state">— n/a (no {side} strikes at this expiration)</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Strike</th>
                    <th className="right">Breakeven</th>
                    <th className="right">To Breakeven</th>
                    <th
                      className="right"
                      title="Probability of profit: the chance this contract finishes past its breakeven (strike ± premium) at expiration, from Black-Scholes using the contract's own implied volatility. See Options > Analytics for ITM and touch probabilities."
                    >
                      PoP %
                    </th>
                    <th className="right">IV</th>
                    <th className="right">OI</th>
                    <th className="right">Ask</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <Fragment key={r.contract.optionSymbol}>
                      {i === dividerIndex && (
                        <tr className="chain-price-divider">
                          <td colSpan={7}>Share price: {fmtPrice(price)}</td>
                        </tr>
                      )}
                      <tr>
                        <td className="num">{fmtPrice(r.contract.strike)}</td>
                        <td className="right num">{r.breakeven != null ? fmtPrice(r.breakeven) : <span className="na">n/a</span>}</td>
                        <td className={`right num ${r.toBreakevenPct != null ? colorClassForSign(-r.toBreakevenPct) : ''}`}>
                          {r.toBreakevenPct != null ? fmtPct(r.toBreakevenPct) : <span className="na">n/a</span>}
                        </td>
                        <td className={`right num ${probabilityTone(r.popPct)}`}>
                          {r.popPct != null ? `${r.popPct.toFixed(1)}%` : <span className="na">n/a</span>}
                        </td>
                        <td className="right num">{fmtIv(r.contract.iv) ?? <span className="na">n/a</span>}</td>
                        <td className="right num">{r.contract.openInterest ?? <span className="na">n/a</span>}</td>
                        <td className="right num">{fmtPrice(r.contract.ask) ?? <span className="na">n/a</span>}</td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="footnote" style={{ marginTop: 10 }}>
            Real market data from MarketData.app — actual strikes, ask price, open interest, and implied volatility,
            not a heuristic. Breakeven = strike {side === 'call' ? '+' : '−'} option mid price; "To Breakeven" is how
            far the stock still needs to move in your favor to get there; "PoP %" is how likely that move is, from
            Black-Scholes at each contract's own implied volatility (Options &gt; Analytics breaks that down further
            into in-the-money and touch probabilities, and prices multi-leg spreads). Still informational
            only: this shows what's on the chain right now, not a recommendation to trade it, and prices move
            continuously while a real chain doesn't refresh here until you reload this page.
          </p>
        </>
      )}
    </Panel>
  );
}
