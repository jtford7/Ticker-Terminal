// Small dependency-free inline-SVG line chart for non-time x-axes (DTE,
// strike price) where lightweight-charts' time-series axis doesn't apply --
// see ChartPanel.jsx for the real time-series candlestick chart. Deliberately
// simple: a handful of series, optional vertical marker line, min/max/mid
// axis labels only.

const WIDTH = 640;
const HEIGHT = 240;
const PAD_LEFT = 44;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;

export default function LineChart({ series, markerX, markerLabel, xFmt = (v) => v, yFmt = (v) => v }) {
  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length === 0) return <div className="empty-state">— n/a</div>;

  const xs = allPoints.map((p) => p.x);
  const ys = allPoints.map((p) => p.y);
  const xMin = Math.min(...xs, markerX ?? Infinity);
  const xMax = Math.max(...xs, markerX ?? -Infinity);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;

  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const sx = (x) => PAD_LEFT + ((x - xMin) / xRange) * plotW;
  const sy = (y) => PAD_TOP + plotH - ((y - yMin) / yRange) * plotH;

  return (
    <svg width="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="linechart">
      {/* y-axis gridlines + labels: min, mid, max */}
      {[yMin, (yMin + yMax) / 2, yMax].map((v, i) => (
        <g key={i}>
          <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={sy(v)} y2={sy(v)} stroke="var(--line)" strokeDasharray="2,3" />
          <text x={PAD_LEFT - 6} y={sy(v) + 3} textAnchor="end" className="linechart-label">
            {yFmt(v)}
          </text>
        </g>
      ))}

      {/* x-axis labels: min, mid, max */}
      {[xMin, (xMin + xMax) / 2, xMax].map((v, i) => (
        <text key={i} x={sx(v)} y={HEIGHT - 8} textAnchor="middle" className="linechart-label">
          {xFmt(v)}
        </text>
      ))}

      {markerX != null && (
        <>
          <line x1={sx(markerX)} x2={sx(markerX)} y1={PAD_TOP} y2={PAD_TOP + plotH} stroke="var(--accent)" strokeDasharray="3,3" />
          {markerLabel && (
            <text x={sx(markerX)} y={PAD_TOP - 4} textAnchor="middle" className="linechart-label linechart-marker-label">
              {markerLabel}
            </text>
          )}
        </>
      )}

      {series.map((s) => (
        <g key={s.name}>
          <polyline
            points={s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
          />
          {s.points.map((p, i) => (
            <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="2.5" fill={s.color} />
          ))}
        </g>
      ))}
    </svg>
  );
}
