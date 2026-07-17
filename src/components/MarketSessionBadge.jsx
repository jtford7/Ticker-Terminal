import { useEffect, useState } from 'react';
import { getMarketSession } from '../lib/marketSession.js';

const LABELS = {
  open: 'OPEN',
  'pre-market': 'PRE-MARKET',
  'after-hours': 'AFTER-HOURS',
  closed: 'CLOSED',
};

const CLASSES = {
  open: 'green',
  'pre-market': 'amber',
  'after-hours': 'amber',
  closed: 'muted',
};

export default function MarketSessionBadge() {
  const [session, setSession] = useState(() => getMarketSession());

  useEffect(() => {
    const interval = setInterval(() => setSession(getMarketSession()), 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className={`market-session ${CLASSES[session]}`}
      title="US market session, Eastern time -- doesn't account for market holidays"
    >
      ● {LABELS[session]}
    </span>
  );
}
