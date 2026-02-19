import { useEffect, useRef } from 'react';
import { BaselineSeries, createChart } from 'lightweight-charts';
import { useStockData } from '../context/useStockData';

const PERIOD_OPTIONS = ['1D', '1W', '1M', '3M', '1Y'];
const ACTIVE_PERIOD = '1M';
const INITIAL_VISIBLE_BARS = 64;

function getQuoteTimestamp(quote) {
  if (typeof quote?.t === 'number' && Number.isFinite(quote.t)) return quote.t;
  return Math.floor(Date.now() / 1000);
}

function buildInitialHistory(quote) {
  const timestampSec = getQuoteTimestamp(quote);
  const points = [];

  if (typeof quote.pc === 'number') {
    points.push({
      time: timestampSec - 24 * 60 * 60,
      value: quote.pc
    });
  }

  if (typeof quote.o === 'number') {
    points.push({
      time: timestampSec - 6 * 60 * 60,
      value: quote.o
    });
  }

  points.push({
    time: timestampSec,
    value: quote.c
  });

  return points;
}

function appendLiveQuote(history, quote) {
  if (!quote || quote.error || typeof quote.c !== 'number') return history;

  if (history.length === 0) {
    return buildInitialHistory(quote);
  }

  const timestampSec = getQuoteTimestamp(quote);
  const nextPoint = { time: timestampSec, value: quote.c };
  const updated = [...history];
  const last = updated[updated.length - 1];

  if (last && last.time === nextPoint.time) {
    if (last.value === nextPoint.value) return history;
    updated[updated.length - 1] = nextPoint;
  } else {
    updated.push(nextPoint);
  }

  return updated.slice(-120);
}

export default function PriceChartSection() {
  const { selectedStock, quotesCache, loading } = useStockData();
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const historyBySymbolRef = useRef({});

  const quote = quotesCache[selectedStock];
  const hasValidQuote = Boolean(quote) && !quote.error && typeof quote.c === 'number';
  const isQuoteError = Boolean(quote?.error);
  const showMissingDataHelper = !loading && !hasValidQuote && !isQuoteError;

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 220,
      layout: {
        background: { color: '#050b1f' },
        textColor: '#9ca3af'
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' }
      },
      rightPriceScale: {
        borderColor: 'rgba(156, 163, 175, 0.22)'
      },
      timeScale: {
        borderColor: 'rgba(156, 163, 175, 0.22)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 0,
        barSpacing: 8,
        minBarSpacing: 4,
        fixLeftEdge: true,
        lockVisibleTimeRangeOnResize: true
      },
      crosshair: {
        vertLine: {
          color: 'rgba(34, 197, 94, 0.35)'
        },
        horzLine: {
          color: 'rgba(34, 197, 94, 0.35)'
        }
      }
    });

    const baselineSeries = chart.addSeries(BaselineSeries, {
      baseValue: {
        type: 'price',
        price: 100
      },
      topLineColor: '#22c55e',
      topFillColor1: 'rgba(34, 197, 94, 0.32)',
      topFillColor2: 'rgba(34, 197, 94, 0.03)',
      bottomLineColor: '#ef4444',
      bottomFillColor1: 'rgba(239, 68, 68, 0.24)',
      bottomFillColor2: 'rgba(239, 68, 68, 0.03)',
      lineWidth: 2
    });

    chartRef.current = chart;
    seriesRef.current = baselineSeries;

    const resizeChart = () => {
      if (!chartContainerRef.current) return;
      chart.applyOptions({ width: chartContainerRef.current.clientWidth });
    };

    const resizeObserver = new ResizeObserver(resizeChart);
    resizeObserver.observe(chartContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hasValidQuote) {
      const existingHistory = historyBySymbolRef.current[selectedStock] || [];
      historyBySymbolRef.current[selectedStock] = appendLiveQuote(existingHistory, quote);
    }
  }, [selectedStock, quote, hasValidQuote]);

  useEffect(() => {
    if (!seriesRef.current || !chartRef.current) return;
    const chartData = historyBySymbolRef.current[selectedStock] || [];

    if (chartData.length === 0) {
      seriesRef.current.setData([]);
      return;
    }

    const basePrice =
      typeof quote?.pc === 'number' ? quote.pc : chartData[0].value;

    seriesRef.current.applyOptions({
      baseValue: {
        type: 'price',
        price: basePrice
      }
    });
    seriesRef.current.setData(chartData);

    const visibleBars = Math.max(INITIAL_VISIBLE_BARS, chartData.length + 12);
    chartRef.current.timeScale().setVisibleLogicalRange({
      from: -0.5,
      to: visibleBars
    });
  }, [selectedStock, quote?.pc, quote?.c, quote?.t, hasValidQuote]);

  return (
    <fieldset className="dashboard-panel price-chart-panel" aria-label="Price Chart Section">
      <legend>Price Chart</legend>

      <div className="price-chart-periods" aria-label="Price chart periods">
        {PERIOD_OPTIONS.map((period) => (
          <button
            key={period}
            type="button"
            className={`price-chart-period-button ${ACTIVE_PERIOD === period ? 'active' : ''}`}
            aria-pressed={ACTIVE_PERIOD === period}
          >
            {period}
          </button>
        ))}
      </div>

      <div className="price-chart-content">
        <div className="price-chart-canvas-wrap" role="img" aria-label={`${selectedStock} price chart`}>
          <div ref={chartContainerRef} className="price-chart-canvas" />
        </div>
      </div>

      {showMissingDataHelper && (
        <p className="price-chart-helper">Price data unavailable. Values shown as --.</p>
      )}
      {isQuoteError && (
        <p className="price-chart-error" role="status">
          {quote.message || 'Price data is currently unavailable.'}
        </p>
      )}
    </fieldset>
  );
}
