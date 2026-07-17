// Manually curated snapshot of the largest US-listed companies by market
// cap, used to seed the ticker tape's WebSocket subscription list --
// Finnhub's free-tier real-time trade feed caps out at 50 concurrent
// symbols (see README), so this needs to be a fixed list rather than
// derived live. Like src/data/sp500.js, this is a point-in-time snapshot
// that will drift as rankings shift -- exact ordering doesn't matter for a
// scrolling tape, only that the names are reliably large caps.
//
// Intentionally 49, not 50: the Terminal tab's loaded ticker also rides
// this same shared WebSocket connection for live pricing (see
// src/lib/liveQuotes.js), so one slot is reserved for whatever ticker
// you're actively looking at -- guarantees the combined subscription count
// never exceeds the free-tier cap, even if that ticker isn't in this list.
export const TOP_50_TICKERS = [
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'MSFT', name: 'Microsoft' },
  { ticker: 'NVDA', name: 'Nvidia' },
  { ticker: 'GOOGL', name: 'Alphabet' },
  { ticker: 'AMZN', name: 'Amazon' },
  { ticker: 'META', name: 'Meta Platforms' },
  { ticker: 'AVGO', name: 'Broadcom' },
  { ticker: 'TSLA', name: 'Tesla' },
  { ticker: 'BRK.B', name: 'Berkshire Hathaway' },
  { ticker: 'WMT', name: 'Walmart' },
  { ticker: 'JPM', name: 'JPMorgan Chase' },
  { ticker: 'LLY', name: 'Eli Lilly' },
  { ticker: 'V', name: 'Visa' },
  { ticker: 'ORCL', name: 'Oracle' },
  { ticker: 'MA', name: 'Mastercard' },
  { ticker: 'NFLX', name: 'Netflix' },
  { ticker: 'XOM', name: 'Exxon Mobil' },
  { ticker: 'COST', name: 'Costco' },
  { ticker: 'PG', name: 'Procter & Gamble' },
  { ticker: 'JNJ', name: 'Johnson & Johnson' },
  { ticker: 'HD', name: 'Home Depot' },
  { ticker: 'ABBV', name: 'AbbVie' },
  { ticker: 'BAC', name: 'Bank of America' },
  { ticker: 'KO', name: 'Coca-Cola' },
  { ticker: 'PLTR', name: 'Palantir' },
  { ticker: 'UNH', name: 'UnitedHealth' },
  { ticker: 'CVX', name: 'Chevron' },
  { ticker: 'TMUS', name: 'T-Mobile US' },
  { ticker: 'CRM', name: 'Salesforce' },
  { ticker: 'WFC', name: 'Wells Fargo' },
  { ticker: 'MCD', name: "McDonald's" },
  { ticker: 'CSCO', name: 'Cisco' },
  { ticker: 'ABT', name: 'Abbott Laboratories' },
  { ticker: 'IBM', name: 'IBM' },
  { ticker: 'GE', name: 'GE Aerospace' },
  { ticker: 'AXP', name: 'American Express' },
  { ticker: 'MRK', name: 'Merck' },
  { ticker: 'PEP', name: 'PepsiCo' },
  { ticker: 'LIN', name: 'Linde' },
  { ticker: 'NOW', name: 'ServiceNow' },
  { ticker: 'DIS', name: 'Disney' },
  { ticker: 'ACN', name: 'Accenture' },
  { ticker: 'ADBE', name: 'Adobe' },
  { ticker: 'TXN', name: 'Texas Instruments' },
  { ticker: 'PM', name: 'Philip Morris International' },
  { ticker: 'VZ', name: 'Verizon' },
  { ticker: 'AMD', name: 'Advanced Micro Devices' },
  { ticker: 'QCOM', name: 'Qualcomm' },
  { ticker: 'INTU', name: 'Intuit' },
];
