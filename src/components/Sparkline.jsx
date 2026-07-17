const WIDTH = 64;
const HEIGHT = 20;

// Inline SVG trend line, not a real chart -- deliberately tiny/dependency-
// free for a table cell. See ChartPanel.jsx for the real candlestick chart.
export default function Sparkline({ values }) {
  if (!Array.isArray(values) || values.length < 2) {
    return <span className="na">n/a</span>;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = WIDTH / (values.length - 1);

  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(HEIGHT - ((v - min) / range) * HEIGHT).toFixed(1)}`)
    .join(' ');

  const up = values[values.length - 1] >= values[0];

  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="sparkline" aria-hidden="true">
      <polyline points={points} fill="none" stroke={up ? 'var(--green)' : 'var(--red)'} strokeWidth="1.5" />
    </svg>
  );
}
