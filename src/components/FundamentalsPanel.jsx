import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { pick, KEYS, metricRoot } from '../lib/metrics.js';
import { computeEdgarFundamentals, fmtFiscalPeriodEnd } from '../lib/edgar.js';
import { fmtPct, fmtLargeNumber, colorClassForSign } from '../lib/format.js';

export default function FundamentalsPanel({ metrics, edgar, loading, error }) {
  const m = metricRoot(metrics);

  const revenueGrowth = pick(m, KEYS.revenueGrowth);
  const grossMargin = pick(m, KEYS.grossMargin);
  const operatingMargin = pick(m, KEYS.operatingMargin);
  const netMargin = pick(m, KEYS.netMargin);
  const roe = pick(m, KEYS.roe);
  const debtEquity = pick(m, KEYS.debtEquity);

  // Finnhub's free tier usually doesn't include raw FCF/capex (gated behind
  // its paid Fundamentals add-on) -- fall back to SEC EDGAR's most recent
  // annual (10-K) figures when Finnhub doesn't have them, labeled distinctly
  // since it's annual, not Finnhub's usual TTM convention.
  const fcfFinnhub = pick(m, KEYS.freeCashFlow);
  const capexIntensityFinnhub = pick(m, KEYS.capexIntensity);
  const edgarFundamentals = computeEdgarFundamentals(edgar);
  const fcf = fcfFinnhub ?? edgarFundamentals.fcf;
  const fcfIsEdgar = fcfFinnhub == null && edgarFundamentals.fcf != null;
  const capexIntensity = capexIntensityFinnhub ?? edgarFundamentals.capexIntensity;
  const capexIntensityIsEdgar = capexIntensityFinnhub == null && edgarFundamentals.capexIntensity != null;
  const edgarYear = edgarFundamentals.fiscalYear;
  const edgarPeriodEnd = fmtFiscalPeriodEnd(edgarFundamentals.fiscalYearEnd);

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
          <KVRow
            label={fcfIsEdgar ? `Free Cash Flow (FY${edgarYear ?? '?'}, SEC)` : 'Free Cash Flow'}
            value={fcf != null ? `$${fmtLargeNumber(fcf)}` : null}
            title={
              fcfIsEdgar
                ? `operating cash flow − capex, most recent 10-K (SEC EDGAR)${
                    edgarPeriodEnd ? ` -- fiscal year ended ${edgarPeriodEnd}` : ''
                  } -- annual, not TTM; Finnhub free tier doesn't include this figure at all`
                : 'operating cash flow − capex'
            }
          />
          <KVRow
            label={capexIntensityIsEdgar ? `Capex Intensity (FY${edgarYear ?? '?'}, SEC)` : 'Capex Intensity'}
            value={fmtPct(capexIntensity)}
            title={
              capexIntensityIsEdgar
                ? `capex / revenue, most recent 10-K (SEC EDGAR)${
                    edgarPeriodEnd ? ` -- fiscal year ended ${edgarPeriodEnd}` : ''
                  } -- annual, not TTM; Finnhub free tier doesn't include this figure at all`
                : 'capex / revenue'
            }
          />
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
