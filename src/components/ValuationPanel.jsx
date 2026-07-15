import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { pick, KEYS, metricRoot, seriesAverageExcludingLatest, vsAvgFlag } from '../lib/metrics.js';
import { fmtRatio } from '../lib/format.js';

function FlagBadge({ flag }) {
  if (!flag) return <span className="na">— n/a</span>;
  const cls = flag.expensive === true ? 'red' : flag.expensive === false ? 'green' : 'muted';
  return (
    <span className={cls} title={`${flag.diffPct >= 0 ? '+' : ''}${flag.diffPct.toFixed(1)}% vs 5Y avg`}>
      {flag.label}
    </span>
  );
}

export default function ValuationPanel({ metrics, loading, error }) {
  const m = metricRoot(metrics);

  const pe = pick(m, KEYS.pe);
  const ps = pick(m, KEYS.ps);
  const pfcf = pick(m, KEYS.pfcf);
  const evEbitda = pick(m, KEYS.evEbitda);
  const epsGrowth = pick(m, KEYS.epsGrowth);
  const peg = pe != null && epsGrowth ? pe / epsGrowth : null;

  const peAvg = seriesAverageExcludingLatest(metrics, ['pe', 'peTTM', 'peInclExtraTTM']);
  const psAvg = seriesAverageExcludingLatest(metrics, ['ps', 'psTTM']);

  return (
    <Panel title="VALUATION" loading={loading} areaClass="area-valuation">
      {error && !metrics ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <KVRow label="P/E (TTM)" value={fmtRatio(pe)} title="price / trailing 12M EPS" />
          <KVRow label="P/S (TTM)" value={fmtRatio(ps)} title="price / trailing 12M sales per share" />
          <KVRow label="P/FCF (TTM)" value={fmtRatio(pfcf)} title="price / trailing 12M FCF per share" />
          <KVRow label="EV/EBITDA" value={fmtRatio(evEbitda)} title="enterprise value / EBITDA" />
          <KVRow
            label="PEG"
            value={peg != null ? peg.toFixed(2) : null}
            title="P/E ÷ EPS growth rate (%)"
          />
          <div className="kv-row">
            <span className="kv-label">P/E vs 5Y Avg</span>
            <span className="kv-value">
              <FlagBadge flag={vsAvgFlag(pe, peAvg)} />
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-label">P/S vs 5Y Avg</span>
            <span className="kv-value">
              <FlagBadge flag={vsAvgFlag(ps, psAvg)} />
            </span>
          </div>
        </>
      )}
    </Panel>
  );
}
