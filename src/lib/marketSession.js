// US equity market session from US Eastern time, regardless of the
// viewer's own timezone. Standard NYSE/NASDAQ hours only -- doesn't
// account for market holidays (a fixed holiday calendar needs yearly
// upkeep for a fairly small payoff here, so "closed" is close enough on
// those days rather than exactly right).
export function getMarketSession(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour12: false,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;

  if (get('weekday') === 'Sat' || get('weekday') === 'Sun') return 'closed';

  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const minutesSinceMidnight = hour * 60 + minute;

  if (minutesSinceMidnight >= 4 * 60 && minutesSinceMidnight < 9 * 60 + 30) return 'pre-market';
  if (minutesSinceMidnight >= 9 * 60 + 30 && minutesSinceMidnight < 16 * 60) return 'open';
  if (minutesSinceMidnight >= 16 * 60 && minutesSinceMidnight < 20 * 60) return 'after-hours';
  return 'closed';
}
