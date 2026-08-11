import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtDate, fmtDateTime, fmtLargeNumber, daysBetween } from '../lib/format.js';

const ALL_SECTIONS = ['earnings', 'news'];

// Analyst consensus (recommendation-trends) and price target used to have
// their own sections here, but both consistently 403 on Finnhub's free
// tier -- dropped rather than shown as permanent n/a. If you're on a paid
// Finnhub plan and want them back, see git history for the removed code.
export default function CatalystsPanel({
  earnings,
  news,
  loading,
  error,
  sections = ALL_SECTIONS,
  title = 'Catalysts',
  areaClass = 'area-catalysts',
}) {
  const show = (section) => sections.includes(section);
  const nextEarnings = earnings?.earningsCalendar?.[0] || null;
  const dte = nextEarnings ? daysBetween(new Date(), nextEarnings.date) : null;

  const headlines = Array.isArray(news)
    ? [...news].sort((a, b) => b.datetime - a.datetime).slice(0, 8)
    : [];

  return (
    <Panel title={title} loading={loading} areaClass={areaClass}>
      {error && !earnings && !news ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <>
          {show('earnings') && (
            <>
              <KVRow
                label="Next Earnings"
                value={nextEarnings ? `${fmtDate(nextEarnings.date)}${dte != null ? ` (${dte}d)` : ''}` : null}
              />
              <KVRow label="EPS Estimate" value={nextEarnings?.epsEstimate != null ? `$${nextEarnings.epsEstimate.toFixed(2)}` : null} />
              <KVRow
                label="Revenue Estimate"
                value={nextEarnings?.revenueEstimate != null ? `$${fmtLargeNumber(nextEarnings.revenueEstimate)}` : null}
              />
            </>
          )}

          {show('news') && (
            <div style={{ marginTop: show('earnings') ? 10 : 0 }}>
              {headlines.length === 0 ? (
                <div className="empty-state">— n/a (source unavailable)</div>
              ) : (
                headlines.map((h) => (
                  <div className="headline" key={h.id}>
                    <div>
                      <span className="headline-time">{fmtDateTime(h.datetime * 1000)}</span>
                      <span className="headline-source">{h.source}</span>
                    </div>
                    <a className="headline-title" href={h.url} target="_blank" rel="noreferrer">
                      {h.headline}
                    </a>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
