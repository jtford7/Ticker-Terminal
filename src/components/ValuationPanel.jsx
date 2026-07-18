import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { pick, KEYS, metricRoot, seriesAverageExcludingLatest, vsAvgFlag, computePeg } from '../lib/metrics.js';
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
  const pb = pick(m, KEYS.pb);
  const pfcf = pick(m, KEYS.pfcf);
  const evEbitda = pick(m, KEYS.evEbitda);
  const epsGrowth = pick(m, KEYS.epsGrowth);
  const peg = computePeg(pe, epsGrowth);

  const peAvg = seriesAverageExcludingLatest(metrics, ['pe', 'peTTM', 'peInclExtraTTM']);
  const psAvg = seriesAverageExcludingLatest(metrics, ['ps', 'psTTM']);

  // A negative multiple (net loss, negative FCF, or negative EBITDA) isn't a
  // "cheap" signal -- it's not meaningful. Show "NM" rather than a
  // confusing negative ratio, distinct from a true n/a (missing data).
  const isPositiveNum = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const notMeaningfulText = (v) => (v != null && !isPositiveNum(v) ? 'NM' : undefined);

  return (
    <Panel title="VALUATION" loading={loading} areaClass="area-valuation">
      {error && !metrics ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <KVRow
            label="P/E (TTM)"
            value={isPositiveNum(pe) ? fmtRatio(pe) : null}
            naText={notMeaningfulText(pe)}
            title="price / trailing 12M EPS — NM if net loss"
          />
          <KVRow label="P/S (TTM)" value={fmtRatio(ps)} title="price / trailing 12M sales per share" />
          <KVRow
            label="P/B"
            value={isPositiveNum(pb) ? fmtRatio(pb) : null}
            naText={notMeaningfulText(pb)}
            title="price / book value per share — NM if book value negative"
          />
          <KVRow
            label="P/FCF (TTM)"
            value={isPositiveNum(pfcf) ? fmtRatio(pfcf) : null}
            naText={notMeaningfulText(pfcf)}
            title="price / trailing 12M FCF per share — NM if FCF negative"
          />
          <KVRow
            label="EV/EBITDA"
            value={isPositiveNum(evEbitda) ? fmtRatio(evEbitda) : null}
            naText={notMeaningfulText(evEbitda)}
            title="enterprise value / EBITDA — NM if EBITDA negative"
          />
          <KVRow
            label="PEG"
            value={peg != null ? peg.toFixed(2) : null}
            naText={pe != null && epsGrowth != null && peg == null ? 'NM' : undefined}
            title="P/E ÷ EPS growth rate (%) — NM unless both P/E and growth are positive"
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
