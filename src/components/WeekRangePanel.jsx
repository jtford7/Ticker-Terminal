import Panel from './Panel.jsx';
import { fmtPrice } from '../lib/format.js';

export default function WeekRangePanel({ price, low, high, loading, error }) {
  const hasRange = low != null && high != null && price != null && high > low;
  const pct = hasRange ? Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100)) : null;

  return (
    <Panel title="52-Week Range" loading={loading} areaClass="area-week-range">
      {error || !hasRange ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          <div className="week-range-track">
            <div className="week-range-marker" style={{ left: `${pct}%` }} />
          </div>
          <div className="week-range-labels">
            <span className="num">{fmtPrice(low)}</span>
            <span className="num">{fmtPrice(price)}</span>
            <span className="num">{fmtPrice(high)}</span>
          </div>
        </>
      )}
    </Panel>
  );
}
