import { useEffect, useRef } from 'react';
import { BaselineSeries, createChart } from 'lightweight-charts';
import { useStockData } from '../context/useStockData';

const PERIOD_OPTIONS = ['1D', '1W', '1M', '3M', '1Y'];
const ACTIVE_PERIOD = null;
const PERIOD_PLACEHOLDER_TOOLTIP = 'Placeholder, feature is coming.';
const INITIAL_VISIBLE_BARS = 64;
const MIN_CHART_HEIGHT = 260;
const CHART_FONT_SIZE = 11;
const HISTORY_STORAGE_KEY = 'dashboard_price_history_v3';
const HISTORY_RETENTION_SECONDS = 48 * 60 * 60;
const MAX_HISTORY_POINTS = 576;

function normalizePoint(point) {
  const time = Number(point?.time);
  const value = Number(point?.value);
  if (!Number.isFinite(time) || !Number.isFinite(value)) return null;
  return { time, value };
}

function sanitizeHistoryPoints(points) {
  const nowSec = Math.floor(Date.now() / 1000);
  const earliestAllowedTime = nowSec - HISTORY_RETENTION_SECONDS;

  const cleaned = points
    .map(normalizePoint)
    .filter(Boolean)
    .filter((point) => point.time >= earliestAllowedTime)
    .sort((a, b) => a.time - b.time);

  if (cleaned.length === 0) return [];

  const deduped = [];
  cleaned.forEach((point) => {
    const lastPoint = deduped[deduped.length - 1];
    if (lastPoint && lastPoint.time === point.time) {
      deduped[deduped.length - 1] = point;
    } else {
      deduped.push(point);
    }
  });

  return deduped.slice(-MAX_HISTORY_POINTS);
}

function sanitizeHistoryMap(rawHistory) {
  if (!rawHistory || typeof rawHistory !== 'object') return {};

  const nextHistory = {};
  Object.entries(rawHistory).forEach(([symbol, points]) => {
    if (!Array.isArray(points)) return;
    const cleaned = sanitizeHistoryPoints(points);
    if (cleaned.length === 0) return;
    nextHistory[symbol] = cleaned;
  });

  return nextHistory;
}

function normalizeServerHistoryPoints(rawPoints) {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) return [];

  const localAdjustedPoints = rawPoints
    .map(normalizePoint)
    .filter(Boolean)
    .map((point) => ({
      time: toChartLocalTimestamp(point.time),
      value: point.value
    }));

  return sanitizeHistoryPoints(localAdjustedPoints);
}

function areHistoryEqual(left, right) {
  if (left === right) return true;
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  if (left.length !== right.length) return false;

  for (let index = 0; index < left.length; index += 1) {
    if (left[index].time !== right[index].time || left[index].value !== right[index].value) {
      return false;
    }
  }

  return true;
}

function readPersistedHistory() {
  if (typeof window === 'undefined') return {};

  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeHistoryMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

function persistHistory(historyBySymbol) {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyBySymbol));
  } catch {
    // Ignore storage failures to keep chart rendering resilient.
  }
}

function toChartLocalTimestamp(epochSeconds) {
  const date = new Date(epochSeconds * 1000);
  return epochSeconds - date.getTimezoneOffset() * 60;
}

function getQuoteSourceTimestamp(quote) {
  if (typeof quote?.t === 'number' && Number.isFinite(quote.t)) {
    return quote.t;
  }
  return Math.floor(Date.now() / 1000);
}

function getLivePointTimestamp(receivedAtSec, quote) {
  const baseSeconds = Number.isFinite(receivedAtSec)
    ? receivedAtSec
    : getQuoteSourceTimestamp(quote);
  const minuteBucketSeconds = Math.floor(baseSeconds / 60) * 60;
  return toChartLocalTimestamp(minuteBucketSeconds);
}

function buildInitialHistory(quote, pointTimestampSec) {
  return [{
    time: pointTimestampSec,
    value: quote.c
  }];
}

function inspectQuoteUpdate(history, quote, receivedAtSec) {
  if (!quote || quote.error || typeof quote.c !== 'number') {
    return {
      action: 'invalid',
      nextPoint: null
    };
  }

  const timestampSec = getLivePointTimestamp(receivedAtSec, quote);
  const nextPoint = { time: timestampSec, value: quote.c };

  if (history.length === 0) {
    return {
      action: 'seeded',
      nextPoint
    };
  }

  const last = history[history.length - 1];

  // Ignore stale ticks to keep time values strictly non-decreasing.
  if (last && nextPoint.time < last.time) {
    return {
      action: 'skipped_stale',
      nextPoint
    };
  }

  if (last && last.time === nextPoint.time) {
    return {
      action: last.value === nextPoint.value ? 'skipped_duplicate' : 'updated_same_timestamp',
      nextPoint
    };
  }

  return {
    action: 'appended',
    nextPoint
  };
}

function appendLiveQuote(history, quote) {
  const receivedAtSec = Math.floor(Date.now() / 1000);
  const { action, nextPoint } = inspectQuoteUpdate(history, quote, receivedAtSec);

  if (action === 'invalid' || action === 'skipped_stale' || action === 'skipped_duplicate') {
    return { history, action };
  }

  if (action === 'seeded') {
    return {
      history: buildInitialHistory(quote, nextPoint.time),
      action
    };
  }

  const updated = [...history];
  if (action === 'updated_same_timestamp') {
    updated[updated.length - 1] = nextPoint;
  } else {
    updated.push(nextPoint);
  }

  const timestampSec = nextPoint.time;
  const earliestAllowedTime = timestampSec - HISTORY_RETENTION_SECONDS;
  return {
    history: updated.filter((point) => point.time >= earliestAllowedTime).slice(-MAX_HISTORY_POINTS),
    action
  };
}

function getChartViewport(element) {
  return {
    width: Math.max(element?.clientWidth || 0, 1),
    height: Math.max(element?.clientHeight || 0, MIN_CHART_HEIGHT)
  };
}

function formatSourceTimestamp(rawEpochSeconds) {
  if (!Number.isFinite(rawEpochSeconds)) return '--';
  const date = new Date(rawEpochSeconds * 1000);
  const local = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const utc = date.toISOString().slice(11, 16);
  return `${local} local (${utc} UTC)`;
}

export default function PriceChartSection() {
  const { selectedStock, quotesCache, historyCache, loading, error } = useStockData();
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const historyBySymbolRef = useRef(null);

  if (historyBySymbolRef.current === null) {
    historyBySymbolRef.current = readPersistedHistory();
  }

  const quote = quotesCache[selectedStock];
  const serverHistoryForSelected = normalizeServerHistoryPoints(historyCache?.[selectedStock]);
  const localHistoryForSelected = historyBySymbolRef.current[selectedStock] || [];
  const hasRenderableHistory = serverHistoryForSelected.length > 0 || localHistoryForSelected.length > 0;
  const hasValidQuote = Boolean(quote) && !quote.error && typeof quote.c === 'number';
  const isQuoteError = Boolean(quote?.error);
  const showMissingDataHelper = !loading && !hasValidQuote && !isQuoteError && !hasRenderableHistory;

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const initialViewport = getChartViewport(chartContainerRef.current);

    const chart = createChart(chartContainerRef.current, {
      width: initialViewport.width,
      height: initialViewport.height,
      layout: {
        background: { color: '#050b1f' },
        textColor: '#9ca3af',
        fontSize: CHART_FONT_SIZE
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' }
      },
      rightPriceScale: {
        borderColor: 'rgba(156, 163, 175, 0.22)',
        minimumWidth: 42
      },
      timeScale: {
        borderColor: 'rgba(156, 163, 175, 0.22)',
        timeVisible: true,
        secondsVisible: false,
        minimumHeight: 16,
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
      const viewport = getChartViewport(chartContainerRef.current);
      chart.applyOptions({
        width: viewport.width,
        height: viewport.height
      });
    };

    const resizeObserver = new ResizeObserver(resizeChart);
    resizeObserver.observe(chartContainerRef.current);
    requestAnimationFrame(resizeChart);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hasValidQuote) {
      const serverHistory = normalizeServerHistoryPoints(historyCache?.[selectedStock]);
      const localHistory = historyBySymbolRef.current[selectedStock] || [];
      const baseHistory = serverHistory.length > 0 ? serverHistory : localHistory;
      const { history: nextHistory } = appendLiveQuote(baseHistory, quote);

      if (!areHistoryEqual(nextHistory, localHistory)) {
        historyBySymbolRef.current = {
          ...historyBySymbolRef.current,
          [selectedStock]: nextHistory
        };
        persistHistory(historyBySymbolRef.current);
      }
    }
  }, [selectedStock, quote, hasValidQuote, historyCache]);

  useEffect(() => {
    if (!seriesRef.current || !chartRef.current) return;
    const localHistory = historyBySymbolRef.current[selectedStock] || [];
    const serverHistory = normalizeServerHistoryPoints(historyCache?.[selectedStock]);
    const chartData = serverHistory.length > 0 ? serverHistory : localHistory;

    if (serverHistory.length > 0 && !areHistoryEqual(serverHistory, localHistory)) {
      historyBySymbolRef.current = {
        ...historyBySymbolRef.current,
        [selectedStock]: serverHistory
      };
      persistHistory(historyBySymbolRef.current);
    }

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
  }, [selectedStock, quote?.pc, quote?.c, quote?.t, hasValidQuote, historyCache]);

  return (
    <fieldset className="dashboard-panel price-chart-panel" aria-label="Price Chart Section">
      <legend>Price Chart</legend>

      <div className="price-chart-periods" aria-label="Price chart periods">
        {PERIOD_OPTIONS.map((period) => (
          <button
            key={period}
            type="button"
            className={`price-chart-period-button ${ACTIVE_PERIOD === period ? 'active' : ''}`}
            aria-pressed={false}
            title={PERIOD_PLACEHOLDER_TOOLTIP}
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

      <p className={`price-chart-status ${error || isQuoteError ? 'error' : ''}`} role="status" aria-live="polite">
        {loading
          ? 'Waiting for quote refresh...'
          : error
            ? `Refresh error: ${error}`
            : isQuoteError
              ? quote.message || 'Quote source unavailable.'
              : hasValidQuote
                ? `Latest quote source time: ${formatSourceTimestamp(quote.t)}`
                : 'No quote data yet.'}
      </p>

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
