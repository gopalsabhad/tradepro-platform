import { useEffect, useRef } from 'react';
import { createChart, ColorType, CrosshairMode, type IChartApi, type ISeriesApi } from 'lightweight-charts';
import { useMarketData, useSelectedQuote, useChartControls } from '../store/useTradingStore';
import { getDisplaySymbol, isTsxSymbol } from '../lib/symbolRegistry';
import { TIMEFRAMES, formatPrice, formatVolume } from '../lib/constants';
import type { Timeframe } from '../types/trading';

export function PriceChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const { selectedSymbol, timeframe, setTimeframe } = useChartControls();
  const quote = useSelectedQuote();
  const { candles, version } = useMarketData();

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#161b22' },
        textColor: '#8b949e',
        fontFamily: 'JetBrains Mono, monospace',
      },
      grid: {
        vertLines: { color: '#21262d' },
        horzLines: { color: '#21262d' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#30363d' },
      timeScale: { borderColor: '#30363d', timeVisible: true, secondsVisible: false },
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderUpColor: '#26a69a',
      borderDownColor: '#ef5350',
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a55',
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.85, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || candles.length === 0) return;

    candleSeriesRef.current.setData(
      candles.map((c) => ({
        time: c.time as unknown as import('lightweight-charts').Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeriesRef.current.setData(
      candles.map((c) => ({
        time: c.time as unknown as import('lightweight-charts').Time,
        value: c.volume,
        color: c.close >= c.open ? '#26a69a44' : '#ef535044',
      }))
    );

    chartRef.current?.timeScale().fitContent();
  }, [candles, selectedSymbol, timeframe, version]);

  const isPositive = (quote?.changePercent ?? 0) >= 0;

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">
                {getDisplaySymbol(selectedSymbol)}
                {isTsxSymbol(selectedSymbol) && (
                  <span className="ml-2 text-xs font-normal text-red-400">TSX · CAD</span>
                )}
              </h1>
              <span className={`text-lg font-mono ${isPositive ? 'text-accent-buy' : 'text-accent-sell'}`}>
                {quote ? formatPrice(quote.price, selectedSymbol) : '—'}
              </span>
              <span className={`text-sm font-mono ${isPositive ? 'text-accent-buy' : 'text-accent-sell'}`}>
                {quote ? `${isPositive ? '+' : ''}${quote.changePercent.toFixed(2)}%` : ''}
              </span>
            </div>
            <div className="flex gap-4 text-[11px] text-gray-500 mt-0.5">
              <span>O {quote ? formatPrice(quote.open24h, selectedSymbol) : '—'}</span>
              <span>H {quote ? formatPrice(quote.high24h, selectedSymbol) : '—'}</span>
              <span>L {quote ? formatPrice(quote.low24h, selectedSymbol) : '—'}</span>
              <span>Vol {quote ? formatVolume(quote.volume24h) : '—'}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf as Timeframe)}
              className={`px-2.5 py-1 text-xs rounded font-medium transition-colors ${
                timeframe === tf
                  ? 'bg-accent-primary/20 text-accent-primary'
                  : 'text-gray-400 hover:text-white hover:bg-surface-overlay'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  );
}
