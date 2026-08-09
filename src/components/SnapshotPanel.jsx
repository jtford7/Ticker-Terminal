import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { useFlashOnChange } from '../lib/useFlashOnChange.js';
import { pick, KEYS, metricRoot } from '../lib/metrics.js';
import {
  fmtPrice,
  fmtPct,
  fmtMarketCapFromMillions,
  fmtSharesFromMillions,
  fmtVolume,
  fmtVolumeFromMillions,
  fmtNum,
  colorClassForSign,
} from '../lib/format.js';

export default function SnapshotPanel({ quote, profile, metrics, latestVolume, loading, error }) {
  const m = metricRoot(metrics);
  const beta = pick(m, KEYS.beta);
  const week52High = pick(m, KEYS.week52High);
  const week52Low = pick(m, KEYS.week52Low);
  const avgVolume10D = pick(m, KEYS.avgVolume10D);
  const priceFlash = useFlashOnChange(quote?.c);

  return (
    <Panel title="SNAPSHOT" loading={loading} areaClass="area-snapshot">
      {error && !quote ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <div className="kv-row">
            <span className="kv-label">Last</span>
            <span
              key={priceFlash.tickId}
              className={`kv-value num-lg ${colorClassForSign(quote?.dp)} ${priceFlash.direction ? `flash-${priceFlash.direction}` : ''}`}
            >
              {fmtPrice(quote?.c) ?? <span className="na">— n/a</span>}
            </span>
          </div>
          <KVRow
            label="Change"
            value={
              quote?.d != null && quote?.dp != null
                ? `${quote.d >= 0 ? '+' : ''}${quote.d.toFixed(2)} (${fmtPct(quote.dp)})`
                : null
            }
            colorClass={colorClassForSign(quote?.dp)}
            title="last − previous close"
          />
          <KVRow
            label="Day Range"
            value={quote?.l != null && quote?.h != null ? `${fmtPrice(quote.l)} — ${fmtPrice(quote.h)}` : null}
          />
          <KVRow label="Prev Close" value={fmtPrice(quote?.pc)} />
          <KVRow
            label="52W Range"
            value={week52Low != null && week52High != null ? `${fmtPrice(week52Low)} — ${fmtPrice(week52High)}` : null}
          />
          {week52Low != null && week52High != null && quote?.c != null && week52High > week52Low && (
            <div className="range-track">
              <span
                className="range-marker"
                style={{ left: `${Math.max(0, Math.min(100, ((quote.c - week52Low) / (week52High - week52Low)) * 100))}%` }}
              />
            </div>
          )}
          <KVRow label="Market Cap" value={fmtMarketCapFromMillions(profile?.marketCapitalization)} />
          <KVRow label="Shares Out" value={fmtSharesFromMillions(profile?.shareOutstanding)} />
          <KVRow label="Volume" value={fmtVolume(latestVolume)} title="latest session volume" />
          <KVRow label="Avg Vol (10D)" value={fmtVolumeFromMillions(avgVolume10D)} />
          <KVRow label="Beta" value={fmtNum(beta)} title="5Y monthly beta vs S&P 500" />
          <KVRow label="Industry" value={profile?.finnhubIndustry} />
        </>
      )}
    </Panel>
  );
}
