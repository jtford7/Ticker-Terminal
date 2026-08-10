import { useEffect, useState } from 'react';
import Panel from './Panel.jsx';
import { getMarketNews } from '../lib/finnhub.js';
import { fmtDateTime } from '../lib/format.js';

const REFRESH_MS = 5 * 60 * 1000;

// General market headlines, not tied to whatever ticker is loaded (see
// CatalystsPanel for the ticker-specific news list) -- refreshes on its own
// timer since it's meant to sit ambiently on screen like a real wire,
// rather than only updating when you happen to load a new ticker.
export default function MarketWirePanel({ apiKey }) {
  const [headlines, setHeadlines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    if (!apiKey) return undefined;
    let cancelled = false;

    function load(opts) {
      setLoading(true);
      getMarketNews(apiKey, opts)
        .then((d) => {
          if (cancelled) return;
          const sorted = Array.isArray(d) ? [...d].sort((a, b) => b.datetime - a.datetime).slice(0, 10) : [];
          setHeadlines(sorted);
          setError(false);
          setUpdatedAt(new Date());
        })
        .catch(() => {
          if (!cancelled) setError(true);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    load();
    const interval = setInterval(() => load({ bypassCache: true }), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [apiKey]);

  if (!apiKey) return null;

  return (
    <Panel title="Market Wire" loading={loading && headlines.length === 0} areaClass="area-wire">
      {error && headlines.length === 0 ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : headlines.length === 0 ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <div className="wire-scroll">
          {headlines.map((h) => (
            <div className="headline" key={h.id}>
              <div>
                <span className="headline-time">{fmtDateTime(h.datetime * 1000)}</span>
                <span className="headline-source">{h.source}</span>
              </div>
              <a className="headline-title" href={h.url} target="_blank" rel="noreferrer">
                {h.headline}
              </a>
            </div>
          ))}
        </div>
      )}
      {updatedAt && (
        <p className="footnote">
          General market headlines, not specific to a loaded ticker. Refreshes every 5 minutes -- last updated{' '}
          {fmtDateTime(updatedAt)}.
        </p>
      )}
    </Panel>
  );
}
