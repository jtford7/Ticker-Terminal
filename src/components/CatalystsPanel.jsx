import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtDate, fmtDateTime, fmtLargeNumber, fmtPrice, fmtPct, colorClassForSign, daysBetween } from '../lib/format.js';

const ALL_SECTIONS = ['earnings', 'news', 'analysts', 'target'];

export default function CatalystsPanel({
  earnings,
  news,
  recommendation,
  priceTarget,
  price,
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

  // Finnhub returns periods newest-first; whether this endpoint is even
  // included on the free tier is unconfirmed (see src/lib/finnhub.js), so
  // this degrades to the same "n/a" treatment as any other missing field
  // rather than assuming it'll be there.
  const latestRec = Array.isArray(recommendation) && recommendation.length > 0 ? recommendation[0] : null;
  const recCounts = latestRec
    ? [
        ['Strong Buy', latestRec.strongBuy ?? 0, 'green'],
        ['Buy', latestRec.buy ?? 0, 'green'],
        ['Hold', latestRec.hold ?? 0, 'amber'],
        ['Sell', latestRec.sell ?? 0, 'red'],
        ['Strong Sell', latestRec.strongSell ?? 0, 'red'],
      ]
    : [];
  const recTotal = recCounts.reduce((sum, [, count]) => sum + count, 0);

  const targetMean = priceTarget?.targetMean;
  const targetLow = priceTarget?.targetLow;
  const targetHigh = priceTarget?.targetHigh;
  const upsidePct = targetMean != null && price ? ((targetMean - price) / price) * 100 : null;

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

          {show('analysts') && (
            <div style={{ marginTop: 10 }}>
              <span className="cyan sub-header">ANALYST CONSENSUS</span>
              {recTotal > 0 ? (
                <>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          {recCounts.map(([label]) => (
                            <th key={label} className="right">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          {recCounts.map(([label, count, cls]) => (
                            <td key={label} className={`right num ${cls}`}>
                              {count}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
                    {recTotal} analysts, period {latestRec.period}. Third-party sell-side estimates, not this app's
                    own analysis.
                  </p>
                </>
              ) : (
                <div className="empty-state">
                  — n/a (source unavailable, or not included on Finnhub's free tier)
                </div>
              )}
            </div>
          )}

          {show('target') && (
            <div style={{ marginTop: 10 }}>
              <span className="cyan sub-header">PRICE TARGET</span>
              <KVRow label="Mean Target" value={fmtPrice(targetMean)} />
              <KVRow
                label="Target Range"
                value={targetLow != null && targetHigh != null ? `${fmtPrice(targetLow)} — ${fmtPrice(targetHigh)}` : null}
              />
              <KVRow
                label="Upside/Downside"
                value={fmtPct(upsidePct)}
                colorClass={colorClassForSign(upsidePct)}
                title="(mean target − current price) / current price"
              />
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
