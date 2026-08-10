import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';

const VERDICT_META = {
  UPTREND: { cls: 'verdict-up', text: 'UPTREND' },
  DOWNTREND: { cls: 'verdict-down', text: 'DOWNTREND' },
  MIXED: { cls: 'verdict-mixed', text: 'MIXED' },
};

export default function TechnicalsPanel({ technicals, loading, error }) {
  const t = technicals;

  return (
    <Panel title="Technicals" loading={loading} areaClass="area-technicals">
      {error && !t ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>MA</th>
                  <th className="right">Value</th>
                  <th className="right">% Above/Below</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['9D', t?.ma9, t?.pctAboveMA9],
                  ['20D', t?.ma20, t?.pctAboveMA20],
                  ['50D', t?.ma50, t?.pctAboveMA50],
                  ['200D', t?.ma200, t?.pctAboveMA200],
                ].map(([label, ma, pct]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td className="right num">{fmtPrice(ma) ?? <span className="na">n/a</span>}</td>
                    <td
                      className={`right num ${colorClassForSign(pct)}`}
                      title="(last − MA) / MA × 100"
                    >
                      {fmtPct(pct) ?? <span className="na">n/a</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead>
                <tr>
                  <th>Return</th>
                  <th className="right">1M</th>
                  <th className="right">3M</th>
                  <th className="right">6M</th>
                  <th className="right">12M</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Price</td>
                  {[t?.ret1m, t?.ret3m, t?.ret6m, t?.ret12m].map((r, i) => (
                    <td key={i} className={`right num ${colorClassForSign(r)}`} title="close-to-close % change">
                      {fmtPct(r) ?? <span className="na">n/a</span>}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <KVRow
            label="CAGR"
            value={fmtPct(t?.cagr)}
            colorClass={colorClassForSign(t?.cagr)}
            title="annualized price growth over the ~2y candle history this app fetches -- price CAGR, not revenue/earnings CAGR"
          />
          <KVRow
            label="RS vs SPY (3M)"
            value={fmtPct(t?.rsVsSpy)}
            colorClass={colorClassForSign(t?.rsVsSpy)}
            title="stock 3M return − SPY 3M return"
          />
          <KVRow label="ATR % (14D)" value={fmtPct(t?.atrPct, 2)} title="14-day average true range / last close × 100" />
          <KVRow
            label="Dist from 52W High"
            value={fmtPct(t?.distFrom52wHigh)}
            colorClass={colorClassForSign(t?.distFrom52wHigh)}
            title="(last − 52W high) / 52W high × 100"
          />

          <div style={{ marginTop: 10 }}>
            {t?.trendVerdict ? (
              <span className={`verdict ${VERDICT_META[t.trendVerdict]?.cls || ''}`}>
                {VERDICT_META[t.trendVerdict]?.text || t.trendVerdict}
              </span>
            ) : (
              <span className="na">— n/a (insufficient history)</span>
            )}
            <div className="verdict-inputs">
              rule: above 200D + above 50D + RS&gt;0 → UPTREND · below 200D → DOWNTREND · else MIXED
              <br />
              inputs — 200D:{' '}
              {t?.trendInputs?.aboveMA200 == null ? 'n/a' : t.trendInputs.aboveMA200 ? 'above' : 'below'} · 50D:{' '}
              {t?.trendInputs?.aboveMA50 == null ? 'n/a' : t.trendInputs.aboveMA50 ? 'above' : 'below'} · RS:{' '}
              {t?.trendInputs?.rsPositive == null ? 'n/a' : t.trendInputs.rsPositive ? 'positive' : 'negative'}
            </div>
          </div>
          <p className="footnote">Informational only. Not a trade recommendation.</p>
        </>
      )}
    </Panel>
  );
}
