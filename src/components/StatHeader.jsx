import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';

function StatTile({ label, value, sub, valueClass }) {
  return (
    <div className="stat-tile">
      <span className="kv-label">{label}</span>
      <span className={`stat-tile-value ${valueClass || ''}`}>{value ?? <span className="na">n/a</span>}</span>
      {sub && <span className="stat-tile-sub muted">{sub}</span>}
    </div>
  );
}

export default function StatHeader({
  price,
  todayChangePct,
  atmIv,
  ivHvRatio,
  realizedVol,
  nextEarningsLabel,
  vixLevel,
  spyChangePct,
  treasury10y,
  week52High,
}) {
  return (
    <div className="stat-header">
      <StatTile
        label="Price"
        value={price != null ? fmtPrice(price) : null}
        sub={todayChangePct != null ? `${fmtPct(todayChangePct)} today` : null}
        valueClass="mono"
      />
      <StatTile
        label="ATM IV"
        value={atmIv != null ? `${atmIv.toFixed(1)}%` : null}
        sub={ivHvRatio != null ? `IV/HV ${ivHvRatio.toFixed(2)}` : 'Visit Chain to load'}
        valueClass="mono"
      />
      <StatTile
        label="Realized Vol (20D)"
        value={realizedVol != null ? `${realizedVol.toFixed(1)}%` : null}
        sub="Annualized, daily closes"
        valueClass="mono"
      />
      <StatTile label="Next Earnings" value={nextEarningsLabel} valueClass="mono" />
      <StatTile
        label="VIX"
        value={vixLevel != null ? vixLevel.toFixed(1) : null}
        sub={vixLevel != null ? (vixLevel < 20 ? 'Low-vol regime' : vixLevel < 30 ? 'Elevated' : 'High-vol regime') : null}
        valueClass="mono"
      />
      <StatTile
        label="10Y Yield"
        value={treasury10y != null ? `${treasury10y.toFixed(2)}%` : null}
        sub={spyChangePct != null ? <span className={colorClassForSign(spyChangePct)}>S&amp;P {fmtPct(spyChangePct)}</span> : null}
        valueClass="mono"
      />
      <StatTile
        label="52W High"
        value={week52High != null ? fmtPrice(week52High) : null}
        valueClass="mono"
      />
    </div>
  );
}
