const QUICK_TICKERS = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META'];

export default function QuickSearchStrip({ current, onOpenTicker }) {
  return (
    <div className="recently-viewed">
      <span className="muted recently-viewed-label">QUICK SEARCH:</span>
      {QUICK_TICKERS.map((ticker) => (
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
