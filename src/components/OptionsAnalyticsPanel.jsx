import { Fragment, useEffect, useMemo, useState } from 'react';
import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { computeAtmIv, describeChainError } from '../lib/optionsChain.js';
import { filterByExpiration } from '../lib/optionsExpirations.js';
import { fmtIv } from './OptionsChainPanel.jsx';
import SpreadPayoffChart from './SpreadPayoffChart.jsx';
import { fmtPrice, fmtPct, fmtNum } from '../lib/format.js';
import {
  IV_HISTORY_SAMPLES,
  computeIvRank,
  describeIvRegime,
  fetchIvHistory,
  ivRankTone,
  loadCachedIvHistory,
  saveIvHistory,
} from '../lib/ivRank.js';
import {
  buildAnalyticsRows,
  buildVerticalSpread,
  computeTargetProbability,
  defaultTargetPrice,
  fmtRewardRisk,
  probabilityTone,
  targetPriceBounds,
} from '../lib/optionsAnalytics.js';

function fmtProbability(pct) {
  return pct != null ? `${pct.toFixed(1)}%` : null;
}

function ProbCell({ pct }) {
  if (pct == null) return <td className="right num"><span className="na">n/a</span></td>;
  return <td className={`right num ${probabilityTone(pct)}`}>{pct.toFixed(1)}%</td>;
}

// Options > Analytics. Everything below is computed from the shared chain
// already fetched by App.jsx plus a short rate, with one exception: the
// 52-week IV history behind IV Rank has no free source (see ivRank.js), so
// it's fetched only when the user asks for it.
export default function OptionsAnalyticsPanel({
  symbol,
  chain,
  expiration,
  loading,
  error,
  price,
  bias,
  marketDataKey,
  riskFree,
  dividendYield,
}) {
  const [side, setSide] = useState(bias === 'PUT' ? 'put' : 'call');
  const [target, setTarget] = useState(null);
  const [longSymbol, setLongSymbol] = useState(null);
  const [shortSymbol, setShortSymbol] = useState(null);

  const [ivHistory, setIvHistory] = useState(null);
  const [ivLoading, setIvLoading] = useState(false);
  const [ivProgress, setIvProgress] = useState(0);
  const [ivError, setIvError] = useState(null);

  const rate = riskFree?.rate;
  const q = dividendYield ?? 0;
  const contracts = useMemo(() => filterByExpiration(chain?.contracts, expiration), [chain, expiration]);
  const dte = contracts[0]?.dte ?? null;
  const atmIv = useMemo(() => computeAtmIv(contracts, price), [contracts, price]);

  // A cached same-day history means IV Rank is on screen the moment the tab
  // opens for a ticker already looked at today -- no button, no requests.
  useEffect(() => {
    setIvHistory(symbol ? loadCachedIvHistory(symbol) : null);
    setIvError(null);
    setIvProgress(0);
  }, [symbol]);

  // Target price re-defaults per ticker and then stays wherever the user
  // drags it -- a target carried over from the last symbol would be
  // meaningless. Cleared on symbol change (App blanks the quote at the same
  // moment, so `price` is null here) and filled in by the second effect as
  // soon as the new ticker's price lands.
  useEffect(() => {
    setTarget(defaultTargetPrice(price, bias));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);
  useEffect(() => {
    if (target == null && price != null) setTarget(defaultTargetPrice(price, bias));
  }, [price, bias, target]);

  // Legs are specific contracts, so a different expiration (or side)
  // invalidates them rather than silently building a spread across expiries.
  useEffect(() => {
    setLongSymbol(null);
    setShortSymbol(null);
  }, [symbol, expiration, side]);

  async function loadIvHistory() {
    if (!symbol || ivLoading) return;
    setIvLoading(true);
    setIvError(null);
    setIvProgress(0);
    try {
      const history = await fetchIvHistory(symbol, {
        marketDataKey,
        onProgress: (done) => setIvProgress(done),
      });
      if (history.length < 4) {
        setIvError(`Only ${history.length} of ${IV_HISTORY_SAMPLES} historical samples came back — not enough to rank against.`);
        setIvHistory(null);
      } else {
        setIvHistory(history);
        saveIvHistory(symbol, history);
      }
    } catch (err) {
      setIvError(describeChainError(err?.message) || 'Could not load IV history.');
    } finally {
      setIvLoading(false);
    }
  }

  const rows = useMemo(
    () => buildAnalyticsRows(contracts, { price, riskFreeRate: rate, dividendYield: q, side }),
    [contracts, price, rate, q, side]
  );
  const bySymbol = useMemo(() => new Map(contracts.map((c) => [c.optionSymbol, c])), [contracts]);
  const spread = useMemo(() => {
    const longLeg = longSymbol ? bySymbol.get(longSymbol) : null;
    const shortLeg = shortSymbol ? bySymbol.get(shortSymbol) : null;
    if (!longLeg || !shortLeg) return null;
    return buildVerticalSpread(longLeg, shortLeg, { price, riskFreeRate: rate, dividendYield: q });
  }, [longSymbol, shortSymbol, bySymbol, price, rate, q]);

  const dividerIndex = price != null ? rows.findIndex((r) => r.contract.strike <= price) : -1;
  const ivRank = computeIvRank(atmIv, ivHistory ?? []);
  const regime = describeIvRegime(ivRank?.rank);
  const targetProb = computeTargetProbability({ price, target, dte, iv: atmIv, riskFreeRate: rate, dividendYield: q });
  const bounds = targetPriceBounds(price);

  function toggleLeg(setter, current, optionSymbol) {
    setter(current === optionSymbol ? null : optionSymbol);
  }

  return (
    <Panel title="Options Analytics" loading={loading} areaClass="area-full">
      {error ? (
        <div className="empty-state">— n/a ({describeChainError(error)})</div>
      ) : !chain && !loading ? (
        <div className="empty-state">No chain data yet.</div>
      ) : contracts.length === 0 && !loading ? (
        <div className="empty-state">
          — n/a (no contracts matched — {symbol} may not have listed options at this expiration)
        </div>
      ) : (
        <>
          {/* ---------- IV Rank ---------- */}
          <span className="cyan sub-header">IMPLIED VOLATILITY RANK</span>
          <div className="iv-rank-block">
            <div className="iv-rank-headline">
              <span className={`iv-rank-value ${ivRankTone(ivRank?.rank)}`}>
                {ivRank ? `IV Rank: ${ivRank.rank.toFixed(0)}%` : 'IV Rank: n/a'}
              </span>
              {regime && <span className={`iv-rank-badge ${regime.tone}`}>{regime.label}</span>}
            </div>
            {ivRank ? (
              <>
                <p className="footnote" style={{ marginTop: 0 }}>{regime?.note}</p>
                <KVRow
                  label="IV Percentile"
                  value={`${ivRank.percentile.toFixed(0)}%`}
                  title="Share of the sampled trailing-year sessions whose ATM IV was below today's. Unlike IV Rank, a single outlier spike doesn't distort it — a low rank next to a high percentile means the 52-week range is being set by one unusual day."
                />
                <KVRow
                  label="Current ATM IV"
                  value={fmtIv(atmIv)}
                  title="Average implied volatility of the call and put at the strike closest to the current price, at the selected expiration."
                />
                <KVRow
                  label="52-Week IV Range"
                  value={`${fmtIv(ivRank.min)} – ${fmtIv(ivRank.max)}`}
                  title={`Low and high of ${ivRank.samples} sampled trailing-year ATM IV readings (plus today's), each taken from a historical ~30-day chain.`}
                />
                <div className="iv-rank-track" title="Today's ATM IV inside its own 52-week range">
                  <div className="iv-rank-fill" style={{ width: `${ivRank.rank}%` }} />
                </div>
                <p className="footnote">
                  Ranked against {ivRank.samples} fortnightly samples of this ticker's own trailing-year ATM IV, cached for
                  today. <button type="button" className="link-button" onClick={loadIvHistory} disabled={ivLoading}>
                    Refresh
                  </button>{' '}
                  to re-sample ({IV_HISTORY_SAMPLES} metered MarketData.app requests).
                </p>
              </>
            ) : (
              <>
                <p className="footnote" style={{ marginTop: 0 }}>
                  MarketData.app has no IV-history endpoint, so a 52-week range has to be rebuilt by re-requesting the chain
                  for past sessions — {IV_HISTORY_SAMPLES} metered requests, one per fortnightly sample. That's charged to your
                  key, so it runs only when you ask for it. Cached for the rest of the day once loaded.
                </p>
                <button type="button" className="amber" onClick={loadIvHistory} disabled={ivLoading || !symbol}>
                  {ivLoading ? `Sampling… ${ivProgress}/${IV_HISTORY_SAMPLES}` : `Load 52-week IV history (${IV_HISTORY_SAMPLES} requests)`}
                </button>
                {ivError && <p className="footnote red">{ivError}</p>}
              </>
            )}
          </div>

          {/* ---------- probability of hitting a price target ---------- */}
          <span className="cyan sub-header" style={{ marginTop: 16 }}>
            PROBABILITY TO PRICE TARGET
          </span>
          {!bounds || dte == null ? (
            <div className="empty-state">— n/a (needs a live price and an expiration)</div>
          ) : (
            <div className="target-block">
              <div className="target-controls">
                <label htmlFor="target-price-slider">Price target</label>
                <input
                  id="target-price-slider"
                  type="range"
                  min={bounds.min}
                  max={bounds.max}
                  step={bounds.step}
                  value={target ?? price}
                  onChange={(e) => setTarget(Number(e.target.value))}
                />
                <input
                  type="number"
                  className="target-number"
                  min={bounds.min}
                  max={bounds.max}
                  step={bounds.step}
                  value={target ?? ''}
                  onChange={(e) => setTarget(e.target.value === '' ? null : Number(e.target.value))}
                  aria-label="Price target"
                />
              </div>
              {targetProb ? (
                <>
                  <p className="target-headline">
                    <strong>{symbol}</strong> has a{' '}
                    <span className={probabilityTone(targetProb.finishPct)}>{targetProb.finishPct.toFixed(0)}%</span> chance to
                    finish {targetProb.isUpside ? 'above' : 'below'} <strong>{fmtPrice(target)}</strong> by{' '}
                    <strong>{expiration}</strong> ({dte}d).
                  </p>
                  <KVRow
                    label={`Finishes ${targetProb.isUpside ? 'above' : 'below'} ${fmtPrice(target)}`}
                    value={fmtProbability(targetProb.finishPct)}
                    colorClass={probabilityTone(targetProb.finishPct)}
                    title="Probability the stock closes beyond your target on expiration day, from Black-Scholes with the chain's ATM implied volatility. This is the number to use if you intend to hold to expiration."
                  />
                  <KVRow
                    label={`Touches ${fmtPrice(target)} at any point`}
                    value={fmtProbability(targetProb.touchPct)}
                    colorClass={probabilityTone(targetProb.touchPct)}
                    title="Probability the stock trades through your target at least once before expiration, not just where it lands on the final day. Roughly double the finish probability, and the relevant one if you plan to close the position early."
                  />
                  <KVRow
                    label="Move required"
                    value={fmtPct(targetProb.movePct)}
                    title="How far the target sits from the current price."
                  />
                </>
              ) : (
                <div className="empty-state">— n/a (needs implied volatility at this expiration)</div>
              )}
            </div>
          )}

          {/* ---------- per-strike probabilities ---------- */}
          <span className="cyan sub-header" style={{ marginTop: 16 }}>
            STRIKE PROBABILITIES ({expiration ?? 'selected expiry'})
          </span>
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
            <div className="table-scroll table-scroll-tall">
              <table className="strike-prob-table">
                <thead>
                  <tr>
                    <th>Strike</th>
                    <th className="right">Bid</th>
                    <th className="right">Ask</th>
                    <th className="right">IV</th>
                    <th className="right" title="Probability this position finishes past its breakeven (strike ± premium) — i.e. actually makes money, not just finishes in the money.">
                      PoP %
                    </th>
                    <th className="right" title="Probability the contract finishes in the money (past the strike), ignoring the premium paid. Matches the 'Prob ITM' column in Thinkorswim.">
                      ITM %
                    </th>
                    <th className="right" title="Probability the stock trades through this strike at any point before expiration, not just where it closes on the final day.">
                      Touch %
                    </th>
                    <th className="right">Legs</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const sym = r.contract.optionSymbol;
                    return (
                      <Fragment key={sym}>
                        {i === dividerIndex && (
                          <tr className="chain-price-divider">
                            <td colSpan={8}>Share price: {fmtPrice(price)}</td>
                          </tr>
                        )}
                        <tr className={longSymbol === sym || shortSymbol === sym ? 'leg-selected' : ''}>
                          <td className="num">{fmtPrice(r.contract.strike)}</td>
                          <td className="right num">{fmtPrice(r.contract.bid) ?? <span className="na">n/a</span>}</td>
                          <td className="right num">{fmtPrice(r.contract.ask) ?? <span className="na">n/a</span>}</td>
                          <td className="right num">{fmtIv(r.contract.iv) ?? <span className="na">n/a</span>}</td>
                          <ProbCell pct={r.popPct} />
                          <ProbCell pct={r.itmPct} />
                          <ProbCell pct={r.touchPct} />
                          <td className="right">
                            <div className="leg-picker">
                              <button
                                type="button"
                                className={longSymbol === sym ? 'active' : ''}
                                title="Use this strike as the long (bought) leg"
                                onClick={() => toggleLeg(setLongSymbol, longSymbol, sym)}
                              >
                                Long
                              </button>
                              <button
                                type="button"
                                className={shortSymbol === sym ? 'active' : ''}
                                title="Use this strike as the short (sold) leg"
                                onClick={() => toggleLeg(setShortSymbol, shortSymbol, sym)}
                              >
                                Short
                              </button>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ---------- user-built vertical spread ---------- */}
          <span className="cyan sub-header" style={{ marginTop: 16 }}>
            VERTICAL SPREAD BUILDER
          </span>
          {!spread ? (
            <div className="empty-state">
              Pick a <strong>Long</strong> and a <strong>Short</strong> strike above to price a vertical spread.
            </div>
          ) : spread.error ? (
            <div className="empty-state">— {spread.error}</div>
          ) : (
            <>
              <div className="spread-headline">
                <span className="spread-kind">{spread.label}</span>
                <span className="spread-rr">{fmtRewardRisk(spread.rr)} reward-to-risk</span>
              </div>
              <SpreadPayoffChart spread={spread} price={price} />
              <KVRow
                label="Legs"
                value={`Long ${fmtPrice(spread.longLeg.strike)} ${spread.side} / Short ${fmtPrice(spread.shortLeg.strike)} ${spread.side}`}
                title="Both legs at the same expiration, priced at each leg's mid."
              />
              <KVRow
                label={spread.isCredit ? 'Net credit received' : 'Net debit paid'}
                value={`${fmtPrice(spread.net)} / share (${fmtPrice(spread.net * 100)} per contract)`}
                title="Difference between the two legs' mid prices. A credit spread is paid to you up front; a debit spread costs you up front."
              />
              <KVRow
                label="Max profit"
                value={`${fmtPrice(spread.maxProfit)} / share (${fmtPrice(spread.maxProfit * 100)} per contract)`}
                colorClass="pos"
                title={
                  spread.isCredit
                    ? 'The full credit received, kept if the spread expires worthless.'
                    : 'Strike width minus the debit paid — the most the spread can be worth at expiration, less what it cost.'
                }
              />
              <KVRow
                label="Max loss"
                value={`${fmtPrice(spread.maxLoss)} / share (${fmtPrice(spread.maxLoss * 100)} per contract)`}
                colorClass="neg"
                title={
                  spread.isCredit
                    ? 'Strike width minus the credit received — the most you can lose if the spread finishes fully against you.'
                    : 'The debit paid, which is all a debit spread can lose.'
                }
              />
              <KVRow
                label="Reward / risk"
                value={`${fmtRewardRisk(spread.rr)} (${fmtNum(spread.rr)}×)`}
                colorClass={spread.rr >= 1 ? 'pos' : ''}
                title="Max profit divided by max loss. A high ratio usually comes with a low probability of profit — read the two together, never separately."
              />
              <KVRow
                label="Breakeven"
                value={fmtPrice(spread.breakeven)}
                title="Where the spread's payoff crosses zero at expiration."
              />
              <KVRow
                label="Combined PoP"
                value={fmtProbability(spread.pop)}
                colorClass={probabilityTone(spread.pop)}
                title="Probability the underlying finishes on the profitable side of the spread's breakeven at expiration. A vertical's payoff crosses zero exactly once, so this single number is the whole probability of profit."
              />
              <KVRow label="Strike width" value={fmtPrice(spread.width)} />
            </>
          )}

          <p className="footnote" style={{ marginTop: 12 }}>
            Probabilities are Black-Scholes at a{' '}
            {riskFree ? `${(riskFree.rate * 100).toFixed(2)}% risk-free rate (${riskFree.source})` : 'default risk-free rate'}
            {dividendYield != null ? ` and a ${(dividendYield * 100).toFixed(2)}% dividend yield` : ''}, using each
            contract's own implied volatility from the live chain and calendar days to expiration — the same model and
            inputs Thinkorswim and OptionStrat use, so these should line up with them closely. They are
            model outputs, not forecasts: dividends are modeled as a continuous yield rather than discrete
            ex-dividend dates, and they assume no early exercise or assignment, no drift beyond the risk-free rate,
            and that implied volatility is a correct estimate of future volatility. Spread pricing uses each leg's
            mid with no commissions or slippage — a real fill will be worse. Informational only, not a
            recommendation to trade.
          </p>
        </>
      )}
    </Panel>
  );
}
