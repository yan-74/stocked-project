import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PriceChartSection from './PriceChartSection';
import { StockDataContext } from '../context/stockDataContextValue';

const chartMocks = vi.hoisted(() => {
  const setData = vi.fn();
  const applySeriesOptions = vi.fn();
  const setVisibleLogicalRange = vi.fn();
  const applyChartOptions = vi.fn();
  const remove = vi.fn();

  const timeScale = {
    setVisibleLogicalRange
  };

  const series = {
    setData,
    applyOptions: applySeriesOptions
  };

  const chart = {
    addSeries: vi.fn(() => series),
    applyOptions: applyChartOptions,
    timeScale: vi.fn(() => timeScale),
    remove
  };

  const createChart = vi.fn(() => chart);

  return {
    createChart,
    setData,
    applySeriesOptions,
    setVisibleLogicalRange,
    applyChartOptions,
    remove
  };
});

vi.mock('lightweight-charts', () => ({
  BaselineSeries: {},
  createChart: chartMocks.createChart
}));

const BASE_STOCK_DATA = {
  selectedStock: 'AAPL',
  stockList: [{ ticker: 'AAPL', name: 'Apple' }],
  quotesCache: {
    AAPL: { c: 190.25, d: 1.2, dp: 0.63, h: 191, l: 188, o: 189, pc: 189.05, t: 1700000000 }
  },
  historyCache: {},
  setSelectedStock: vi.fn(),
  loading: false,
  error: ''
};

function renderChart(stockOverrides = {}) {
  render(
    <StockDataContext.Provider value={{ ...BASE_STOCK_DATA, ...stockOverrides }}>
      <PriceChartSection />
    </StockDataContext.Provider>
  );
}

function ChartSwitchHarness() {
  const [selectedStock, setSelectedStock] = useState('AAPL');

  return (
    <StockDataContext.Provider
      value={{
        ...BASE_STOCK_DATA,
        selectedStock,
        setSelectedStock,
        stockList: [
          { ticker: 'AAPL', name: 'Apple' },
          { ticker: 'NVDA', name: 'NVIDIA' }
        ],
        quotesCache: {
          AAPL: { c: 190.25, o: 189, pc: 189.05, t: 1700000000 },
          NVDA: { c: 820.4, o: 824, pc: 824.2, t: 1700000300 }
        }
      }}
    >
      <PriceChartSection />
      <button type="button" onClick={() => setSelectedStock('NVDA')}>
        Select NVDA
      </button>
    </StockDataContext.Provider>
  );
}

describe('PriceChartSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('renders all period buttons with no default active state', () => {
    renderChart();

    expect(screen.getByRole('button', { name: '1D' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '1W' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows helper text when quote is missing and not loading', () => {
    renderChart({ quotesCache: {} });
    expect(screen.getByText('Price data unavailable. Values shown as --.')).toBeInTheDocument();
  });

  it('shows quote error and suppresses generic helper', () => {
    renderChart({
      quotesCache: {
        AAPL: { error: true, message: 'Finnhub rate limit reached' }
      }
    });

    expect(screen.getAllByText('Finnhub rate limit reached')).toHaveLength(2);
    expect(screen.queryByText('Price data unavailable. Values shown as --.')).not.toBeInTheDocument();
  });

  it('builds chart and applies left-anchored viewport options', async () => {
    renderChart();

    await waitFor(() => {
      expect(chartMocks.createChart).toHaveBeenCalledTimes(1);
      expect(chartMocks.setData).toHaveBeenCalled();
    });

    const [, chartOptions] = chartMocks.createChart.mock.calls[0];
    expect(chartOptions.timeScale.fixLeftEdge).toBe(true);
    expect(chartOptions.timeScale.barSpacing).toBe(8);
    expect(chartOptions.timeScale.lockVisibleTimeRangeOnResize).toBe(true);

    expect(chartMocks.setVisibleLogicalRange).toHaveBeenCalledWith({
      from: -0.5,
      to: 64
    });
  });

  it('reuses persisted history from localStorage when available', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const localAdjustedNow = nowSec - new Date(nowSec * 1000).getTimezoneOffset() * 60;
    localStorage.setItem(
      'dashboard_price_history_v3',
      JSON.stringify({
        AAPL: [{ time: localAdjustedNow - 3600, value: 188.12 }]
      })
    );

    renderChart({
      quotesCache: {
        AAPL: { c: 190.25, o: 189, pc: 189.05, t: nowSec }
      }
    });

    await waitFor(() => {
      expect(chartMocks.setData).toHaveBeenCalled();
    });

    const chartData = chartMocks.setData.mock.calls.at(-1)[0];
    expect(chartData.some((point) => point.value === 188.12)).toBe(true);
    expect(chartData.some((point) => point.value === 190.25)).toBe(true);
  });

  it('prefers server-shared history over local persisted history', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const localAdjustedNow = nowSec - new Date(nowSec * 1000).getTimezoneOffset() * 60;
    localStorage.setItem(
      'dashboard_price_history_v3',
      JSON.stringify({
        AAPL: [{ time: localAdjustedNow - 3600, value: 111.11 }]
      })
    );

    renderChart({
      quotesCache: {
        AAPL: { c: 190.25, o: 189, pc: 189.05, t: nowSec }
      },
      historyCache: {
        AAPL: [{ time: nowSec - 600, value: 250.55 }]
      }
    });

    await waitFor(() => {
      expect(chartMocks.setData).toHaveBeenCalled();
    });

    const chartData = chartMocks.setData.mock.calls.at(-1)[0];
    expect(chartData.some((point) => point.value === 250.55)).toBe(true);
    expect(chartData.some((point) => point.value === 111.11)).toBe(false);
  });

  it('updates chart data when selected stock changes', async () => {
    render(<ChartSwitchHarness />);

    await waitFor(() => {
      expect(chartMocks.setData).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Select NVDA' }));

    await waitFor(() => {
      const latestSeriesData = chartMocks.setData.mock.calls.at(-1)[0];
      expect(latestSeriesData.some((point) => point.value === 820.4)).toBe(true);
    });
  });
});
