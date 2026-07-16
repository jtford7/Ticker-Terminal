// Published Google Sheets tabs providing broader ticker coverage beyond the
// S&P 500 (NASDAQ/NYSE common stock, sorted by market cap, junk securities
// filtered out -- see /tmp/build_broad_list.py used to generate the source
// data, not checked into this repo). Each tab is published individually
// (File > Share > Publish to web > CSV) and fetched live by
// scripts/scan.mjs during the daily background scan.
//
// This list grows as more batches get published -- add a { name, url }
// entry here and push; no other code changes needed. scan.mjs merges these
// in as price-only entries (no Composite Score grade, since that needs
// Finnhub fundamentals this data doesn't provide).
export const BROAD_SHEETS = [
  {
    name: '01 TSM-KNTK',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=558065716&single=true&output=csv',
  },
  {
    name: '02 BIO-MWA',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=841106654&single=true&output=csv',
  },
  {
    name: '03 IRT-GNL',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=603860312&single=true&output=csv',
  },
  {
    name: '04 NEO-DAKT',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=96419859&single=true&output=csv',
  },
  {
    name: '05 FSCO-GRVY',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=1007866779&single=true&output=csv',
  },
  {
    name: '06 CINT-LCUT',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=1968956699&single=true&output=csv',
  },
  {
    name: '07 WHG-ELTK',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=1268014568&single=true&output=csv',
  },
  {
    name: '08 NCTY-YYAI',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=374715935&single=true&output=csv',
  },
  {
    name: '09 BCDA-WOK',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS7u2PVDGO4fRGjLQijYsR3zHO4oC5imKZ6b_RRQAsIWNktqNadPd95bYFY-V3QZBmRzzy0qp_KII7N/pub?gid=1755993190&single=true&output=csv',
  },
];
