import { spreadPayoffCurve } from '../lib/optionsAnalytics.js';
import { fmtPrice } from '../lib/format.js';

// Profit/loss-at-expiration diagram for a built vertical -- the OptionStrat-
// style picture that turns the max-profit / max-loss / breakeven numbers
// into a shape you can read at a glance: green where the position makes
// money, red where it loses, a dashed breakeven, and a marker at the
// current price so you can see which side of the line the stock sits on
// today. Purpose-built rather than reusing LineChart because that one dots
// every vertex and has no zero baseline or two-color fill, which are the
// whole point here.
const WIDTH = 640;
const HEIGHT = 220;
const PAD_LEFT = 52;
const PAD_RIGHT = 16;
const PAD_TOP = 18;
const PAD_BOTTOM = 30;

export default function SpreadPayoffChart({ spread, price }) {
  const curve = spreadPayoffCurve(spread, price);
  if (!curve || curve.points.length === 0) return null;

  const { points, lo, hi } = curve;
  const ys = points.map((p) => p.y);
  // Symmetric-ish y-window with a little headroom so the flat max-profit and
  // max-loss shelves don't sit flush against the frame.
  const yMax = Math.max(...ys, 0) * 1.15 || 1;
  const yMin = Math.min(...ys, 0) * 1.15 || -1;
  const xRange = hi - lo || 1;
  const yRange = yMax - yMin || 1;

  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const sx = (x) => PAD_LEFT + ((x - lo) / xRange) * plotW;
  const sy = (y) => PAD_TOP + plotH - ((y - yMin) / yRange) * plotH;

  const zeroY = sy(0);
  const linePts = points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');

  // Split the filled area at the breakeven so profit shades green and loss
  // shades red. A vertical's payoff crosses zero exactly once, so a single
  // split point is enough; fall back to the geometric breakeven if it sits
  // inside the plotted window.
  const be = spread.breakeven;
  const beIn = be != null && be >= lo && be <= hi;
  const beX = beIn ? sx(be) : null;

  // Profit polygon: the payoff line over the region where P/L is positive,
  // closed back along the zero baseline; loss polygon likewise where it's
  // negative. A vertical crosses zero once, so each is a single contiguous
  // run of samples.
  const areaFor = (wantProfit) => {
    const seg = points.filter((p) => (wantProfit ? p.y >= 0 : p.y <= 0));
    if (seg.length < 2) return null;
    const top = seg.map((p) => `${sx(p.x)},${sy(p.y)}`);
    const baseRight = `${sx(seg[seg.length - 1].x)},${zeroY}`;
    const baseLeft = `${sx(seg[0].x)},${zeroY}`;
    return `${top.join(' ')} ${baseRight} ${baseLeft}`;
  };
  const profitArea = areaFor(true);
  const lossArea = areaFor(false);

  return (
    <svg width="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="payoff-chart" role="img" aria-label="Spread profit and loss at expiration">
      {profitArea && <polygon points={profitArea} fill="var(--green)" opacity="0.16" />}
      {lossArea && <polygon points={lossArea} fill="var(--red)" opacity="0.16" />}

      {/* zero P/L baseline */}
      <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={zeroY} y2={zeroY} stroke="var(--line-strong)" />
      <text x={PAD_LEFT - 6} y={zeroY + 3} textAnchor="end" className="linechart-label">$0</text>

      {/* max profit / max loss reference labels at the frame edges */}
      <text x={PAD_LEFT - 6} y={sy(yMax) + 9} textAnchor="end" className="linechart-label pos">
        +{fmtPrice(spread.maxProfit)}
      </text>
      <text x={PAD_LEFT - 6} y={sy(yMin) - 2} textAnchor="end" className="linechart-label neg">
        −{fmtPrice(spread.maxLoss)}
      </text>

      {/* breakeven */}
      {beX != null && (
        <>
          <line x1={beX} x2={beX} y1={PAD_TOP} y2={PAD_TOP + plotH} stroke="var(--muted)" strokeDasharray="3,3" />
          <text x={beX} y={PAD_TOP - 4} textAnchor="middle" className="linechart-label">
            BE {fmtPrice(spread.breakeven)}
          </text>
        </>
      )}

      {/* current price */}
      {price != null && price >= lo && price <= hi && (
        <>
          <line x1={sx(price)} x2={sx(price)} y1={PAD_TOP} y2={PAD_TOP + plotH} stroke="var(--accent)" strokeDasharray="2,2" />
          <text x={sx(price)} y={HEIGHT - 9} textAnchor="middle" className="linechart-label linechart-marker-label">
            {fmtPrice(price)}
          </text>
        </>
      )}

      {/* x-axis price labels: ends only, so they never collide with the
          centered current-price marker */}
      <text x={sx(lo)} y={HEIGHT - 9} textAnchor="start" className="linechart-label">{fmtPrice(lo)}</text>
      <text x={sx(hi)} y={HEIGHT - 9} textAnchor="end" className="linechart-label">{fmtPrice(hi)}</text>

      <polyline points={linePts} fill="none" stroke="var(--text)" strokeWidth="2" />
    </svg>
  );
}
