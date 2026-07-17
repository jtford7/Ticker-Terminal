import { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries } from 'lightweight-charts';
import Panel from './Panel.jsx';
import { candlesToChartSeries } from '../lib/chartData.js';

export default function ChartPanel({ candles, loading, error }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);

  // Chart instance is created once and mutated imperatively thereafter --
  // lightweight-charts owns its own canvas rendering outside React, so this
  // mirrors the library's own usage pattern rather than fighting it with
  // React state per candle.
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: '#12140f' },
        textColor: '#7a8070',
        fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#2a2e24' },
        horzLines: { color: '#2a2e24' },
      },
      timeScale: { borderColor: '#2a2e24' },
      rightPriceScale: { borderColor: '#2a2e24' },
      height: 320,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#00d964',
      downColor: '#ff4136',
      borderUpColor: '#00d964',
      borderDownColor: '#ff4136',
      wickUpColor: '#00d964',
      wickDownColor: '#ff4136',
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) chart.applyOptions({ width });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!seriesRef.current) return;
    seriesRef.current.setData(candlesToChartSeries(candles));
    chartRef.current?.timeScale().fitContent();
  }, [candles]);

  return (
    <Panel title="PRICE CHART (DAILY)" loading={loading} areaClass="area-chart">
      {error && !candles ? (
        <div className="empty-state">— n/a (source unavailable)</div>
      ) : (
        <div ref={containerRef} className="chart-container" />
      )}
      <p className="footnote">Daily candles via this app's Yahoo Finance proxy. Informational only.</p>
    </Panel>
  );
}
