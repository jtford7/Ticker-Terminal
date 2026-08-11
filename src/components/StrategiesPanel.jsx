import { useMemo } from 'react';
import Panel from './Panel.jsx';
import { generateVerticals, buildIronCondor, STRATEGY_LABELS } from '../lib/optionsStrategies.js';
import { describeChainError } from '../lib/optionsChain.js';
import { filterByExpiration } from '../lib/optionsExpirations.js';
import { fmtPrice, fmtPct } from '../lib/format.js';

function verdictClass(verdict) {
  if (verdict === 'Strong Candidate') return 'verdict-up';
  if (verdict === 'Tradable') return 'verdict-mixed';
  return 'verdict-down';
}

function VerticalCard({ vertical }) {
  if (!vertical) return null;
  const { kind, legs, netMid, maxProfit, maxLoss, breakeven, pop, width, expiration, dte, isCredit } = vertical;
  const [longLeg, shortLeg] = legs;
  return (
    <div className="panel strategy-card">
      <div className="strategy-card-title">{STRATEGY_LABELS[kind]}</div>
      <div className="strategy-card-legs">
        {isCredit ? 'Short' : 'Long'} {shortLeg.side} {fmtPrice(shortLeg.strike)} / {isCredit ? 'long' : 'short'}{' '}
        {longLeg.side} {fmtPrice(longLeg.strike)}
      </div>
      <div className="kv-row">
        <span className="kv-label">Width</span>
        <span className="kv-value num">{fmtPrice(width)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Expiry</span>
        <span className="kv-value num">
          {expiration} · DTE {dte}
        </span>
      </div>
      <div className="kv-row">
        <span className="kv-label">{isCredit ? 'Credit' : 'Debit'}</span>
        <span className="kv-value num">{fmtPrice(netMid)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Max Profit</span>
        <span className="kv-value num green">{fmtPrice(maxProfit)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Max Loss</span>
        <span className="kv-value num red">{fmtPrice(maxLoss)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Breakeven</span>
        <span className="kv-value num">{fmtPrice(breakeven)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">~POP</span>
        <span className="kv-value num green">{pop != null ? `${pop.toFixed(0)}%` : <span className="na">n/a</span>}</span>
      </div>
    </div>
  );
}

function IronCondorCard({ condor }) {
  if (!condor) return null;
  const { puts, calls, totalCredit, maxProfit, maxLoss, pop, expiration, dte } = condor;
  return (
    <div className="panel strategy-card">
      <div className="strategy-card-title">Iron Condor</div>
      <div className="strategy-card-legs">
        Puts: short {fmtPrice(puts.legs[1].strike)} / long {fmtPrice(puts.legs[0].strike)}
        <br />
        Calls: short {fmtPrice(calls.legs[1].strike)} / long {fmtPrice(calls.legs[0].strike)}
      </div>
      <div className="kv-row">
        <span className="kv-label">Expiry</span>
        <span className="kv-value num">
          {expiration} · DTE {dte}
        </span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Total Credit</span>
        <span className="kv-value num">{fmtPrice(totalCredit)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Max Profit</span>
        <span className="kv-value num green">{fmtPrice(maxProfit)}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">Max Loss</span>
        <span className="kv-value num red">{maxLoss != null ? fmtPrice(maxLoss) : <span className="na">n/a</span>}</span>
      </div>
      <div className="kv-row">
        <span className="kv-label">~POP</span>
        <span className="kv-value num green">{pop != null ? `${pop.toFixed(0)}%` : <span className="na">n/a</span>}</span>
      </div>
      <p className="footnote" style={{ marginTop: 6, marginBottom: 0 }}>
        Combined bull-put + bear-call
      </p>
    </div>
  );
}

export default function StrategiesPanel({ chain, expiration, loading, error, price, realizedVolPct }) {
  const verticals = useMemo(() => {
    const contracts = filterByExpiration(chain?.contracts, expiration);
    if (contracts.length === 0) return [];
    return generateVerticals(contracts, { price, realizedVolPct });
  }, [chain, expiration, price, realizedVolPct]);

  const condor = useMemo(() => buildIronCondor(verticals), [verticals]);
  const bestBullPut = verticals.find((v) => v.kind === 'bull_put');
  const bestBearCall = verticals.find((v) => v.kind === 'bear_call');

  if (error === 'options_chain_unconfigured') {
    return (
      <Panel title="Strategies" loading={loading} areaClass="area-full">
        <div className="empty-state">
          — n/a (MARKETDATA_TOKEN isn't configured on the server, so real chain data isn't available)
        </div>
      </Panel>
    );
  }
  if (error) {
    return (
      <Panel title="Strategies" loading={loading} areaClass="area-full">
        <div className="empty-state">— n/a ({describeChainError(error)})</div>
      </Panel>
    );
  }
  if (!chain && !loading) {
    return (
      <Panel title="Strategies" loading={loading} areaClass="area-full">
        <div className="empty-state">No chain data yet.</div>
      </Panel>
    );
  }

  return (
    <>
      <div className="strategy-cards">
        <VerticalCard vertical={bestBullPut} />
        <VerticalCard vertical={bestBearCall} />
        <IronCondorCard condor={condor} />
      </div>

      <Panel title="Graded Strategies" loading={loading} areaClass="area-full">
        <p className="footnote" style={{ marginTop: 0 }}>
          Debit/credit verticals and iron condors built from the same chain as Opportunities, scored on POP (45),
          reward:risk (25), leg liquidity (20), and realized-vol edge (10). Gated to legs with spread ≤25% and
          score ≥35. Heuristic, informational only -- not a recommendation.
        </p>
        {verticals.length === 0 ? (
          <div className="empty-state">— n/a (no verticals cleared the quality gate at this DTE)</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th className="right">Expiry</th>
                  <th className="right">DTE</th>
                  <th>Legs</th>
                  <th className="right">Debit/Credit</th>
                  <th className="right">Max Profit</th>
                  <th className="right">Max Loss</th>
                  <th className="right">Breakeven</th>
                  <th className="right">POP</th>
                  <th className="right">R/R</th>
                  <th className="right">Edge</th>
                  <th className="right">Score</th>
                </tr>
              </thead>
              <tbody>
                {verticals.slice(0, 30).map((v, i) => {
                  const [longLeg, shortLeg] = v.legs;
                  return (
                    <tr key={`${v.kind}-${longLeg.optionSymbol}-${shortLeg.optionSymbol}-${i}`}>
                      <td>{STRATEGY_LABELS[v.kind]}</td>
                      <td className="right num">{v.expiration}</td>
                      <td className="right num">{v.dte}</td>
                      <td className="num">
                        {longLeg.side} {fmtPrice(longLeg.strike)}/{fmtPrice(shortLeg.strike)}
                      </td>
                      <td className={`right num ${v.isCredit ? 'green' : 'red'}`}>
                        {v.isCredit ? '+' : '-'}
                        {fmtPrice(v.netMid)}
                      </td>
                      <td className="right num green">{fmtPrice(v.maxProfit)}</td>
                      <td className="right num red">{fmtPrice(v.maxLoss)}</td>
                      <td className="right num">{fmtPrice(v.breakeven)}</td>
                      <td className="right num">{v.pop != null ? `${v.pop.toFixed(0)}%` : <span className="na">n/a</span>}</td>
                      <td className="right num">{v.rr != null ? v.rr.toFixed(2) : <span className="na">n/a</span>}</td>
                      <td className={`right num ${v.edge != null ? (v.edge >= 0 ? 'green' : 'red') : ''}`}>
                        {v.edge != null ? fmtPct(v.edge) : <span className="na">n/a</span>}
                      </td>
                      <td className="right">
                        <span className={`verdict ${verdictClass(v.verdict)}`}>{Math.round(v.score)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
