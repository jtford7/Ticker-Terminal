export default function RecentlyViewedStrip({ tickers, current, onOpenTicker }) {
  if (!tickers || tickers.length === 0) return null;

  return (
    <div className="recently-viewed">
      <span className="muted recently-viewed-label">RECENTLY VIEWED:</span>
      {tickers.map((ticker) => (
        <button
          key={ticker}
          type="button"
          className={`recently-viewed-chip ${ticker === current ? 'active' : ''}`}
          onClick={() => onOpenTicker?.(ticker)}
        >
          {ticker}
        </button>
      ))}
    </div>
  );
}
