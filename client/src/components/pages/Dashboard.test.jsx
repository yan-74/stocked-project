import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../../auth/authContext';
import { StockDataProvider } from '../../context/StockDataContext';
import Dashboard from './Dashboard';

const chartMocks = vi.hoisted(() => {
  const setData = vi.fn();
  const applySeriesOptions = vi.fn();
  const setVisibleLogicalRange = vi.fn();
  const fitContent = vi.fn();
  const applyChartOptions = vi.fn();
  const resize = vi.fn();
  const remove = vi.fn();

  const chart = {
    addSeries: vi.fn(() => ({
      setData,
      applyOptions: applySeriesOptions
    })),
    applyOptions: applyChartOptions,
    timeScale: vi.fn(() => ({
      setVisibleLogicalRange,
      fitContent
    })),
    resize,
    remove
  };

  return {
    createChart: vi.fn(() => chart)
  };
});

vi.mock('lightweight-charts', () => ({
  AreaSeries: {},
  BaselineSeries: {},
  createChart: chartMocks.createChart
}));

const AUTH_LOGGED_OUT = {
  session: null,
  user: null,
  initializing: false,
  isLoggedIn: false,
  register: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn()
};

const SUCCESS_PAYLOAD = {
  symbols: ['AAPL', 'NVDA', 'MSFT', 'GOOGL', 'SPY'],
  quotes: {
    AAPL: { c: 190.25, d: 1.2, dp: 0.63, h: 191, l: 188, o: 189, pc: 189.05, t: 1700000000 },
    NVDA: { c: 820.4, d: -3.8, dp: -0.46, h: 830, l: 815, o: 824, pc: 824.2, t: 1700000001 },
    MSFT: { c: 418.5, d: 2.1, dp: 0.5, h: 420, l: 415, o: 416, pc: 416.4, t: 1700000002 },
    GOOGL: { c: 156.7, d: 0.4, dp: 0.26, h: 157, l: 154, o: 155, pc: 156.3, t: 1700000003 },
    SPY: { c: 513.2, d: -1.1, dp: -0.21, h: 515, l: 511, o: 514, pc: 514.3, t: 1700000004 }
  },
  cachedAt: 1700000000000,
  expiresAt: 1700000300000
};

function renderDashboard() {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={AUTH_LOGGED_OUT}>
        <StockDataProvider>
          <Dashboard />
        </StockDataProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Dashboard stock info integration', () => {
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SUCCESS_PAYLOAD
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('updates StockInfoPanel when a different sidebar stock is selected', async () => {
    renderDashboard();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    const panel = screen.getByLabelText('Stock Info Panel');
    const panelQueries = within(panel);

    expect(panelQueries.getByText('AAPL')).toBeInTheDocument();
    expect(panelQueries.getByText('$190.25')).toBeInTheDocument();
    expect(panelQueries.getByText('+1.20 (+0.63%)')).toBeInTheDocument();
    const quotesCallCount = globalThis.fetch.mock.calls
      .filter(([url]) => String(url).includes('/api/stocks/quotes')).length;
    expect(quotesCallCount).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: /NVDA/i }));

    await waitFor(() => {
      expect(panelQueries.getByText('NVDA')).toBeInTheDocument();
      expect(panelQueries.getByText('NVIDIA')).toBeInTheDocument();
      expect(panelQueries.getByText('$820.40')).toBeInTheDocument();
      expect(panelQueries.getByText('-3.80 (-0.46%)')).toBeInTheDocument();
    });

    const finalQuotesCallCount = globalThis.fetch.mock.calls
      .filter(([url]) => String(url).includes('/api/stocks/quotes')).length;
    expect(finalQuotesCallCount).toBe(1);
  });
});
