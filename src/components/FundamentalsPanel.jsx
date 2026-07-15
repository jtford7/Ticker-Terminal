import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { pick, KEYS, metricRoot } from '../lib/metrics.js';
import { fmtPct, fmtLargeNumber, colorClassForSign } from '../lib/format.js';

export default function FundamentalsPanel({ metrics, loading, error }) {
  const m = metricRoot(metrics);

  const revenueGrowth = pick(m, KEYS.revenueGrowth);
  const grossMargin = pick(m, KEYS.grossMargin);
  const operatingMargin = pick(m, KEYS.operatingMargin);
  const netMargin = pick(m, KEYS.netMargin);
  const fcf = pick(m, KEYS.freeCashFlow);
  const capexIntensity = pick(m, KEYS.capexIntensity);
  const roe = pick(m, KEYS.roe);
  const debtEquity = pick(m, KEYS.debtEquity);

  return (
    <Panel title="FUNDAMENTALS" loading={loading} areaClass="area-fundamentals">
      {error && !metrics ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <KVRow
            label="Revenue Growth"
            value={fmtPct(revenueGrowth)}
            colorClass={colorClassForSign(revenueGrowth)}
            title="TTM revenue vs prior-year TTM"
          />
          <KVRow label="Gross Margin" value={fmtPct(grossMargin)} title="gross profit / revenue" />
          <KVRow label="Operating Margin" value={fmtPct(operatingMargin)} title="operating income / revenue" />
          <KVRow label="Net Margin" value={fmtPct(netMargin)} title="net income / revenue" />
          <KVRow label="Free Cash Flow" value={fcf != null ? `$${fmtLargeNumber(fcf)}` : null} title="operating cash flow − capex" />
          <KVRow label="Capex Intensity" value={fmtPct(capexIntensity)} title="capex / revenue" />
          <KVRow
            label="ROE"
            value={fmtPct(roe)}
            colorClass={colorClassForSign(roe)}
            title="net income / shareholder equity"
          />
          <KVRow label="Debt / Equity" value={debtEquity != null ? debtEquity.toFixed(2) : null} title="total debt / total equity" />
        </>
      )}
    </Panel>
  );
}
