import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StockDataProvider } from './StockDataContext';
import { useStockData } from './useStockData';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const SUCCESS_PAYLOAD = {
  symbols: ['AAPL', 'NVDA', 'MSFT', 'GOOGL', 'SPY'],
  quotes: {
    AAPL: { c: 190.25, d: 1.2, dp: 0.63, h: 191, l: 188, o: 189, pc: 189.05, t: 1700000000 },
    NVDA: { c: 820.4, d: -3.8, dp: -0.46, h: 830, l: 815, o: 824, pc: 824.2, t: 1700000001 },
    MSFT: { c: 418.5, d: 2.1, dp: 0.5, h: 420, l: 415, o: 416, pc: 416.4, t: 1700000002 },
    GOOGL: { c: 156.7, d: 0.4, dp: 0.26, h: 157, l: 154, o: 155, pc: 156.3, t: 1700000003 },
    SPY: { c: 513.2, d: -1.1, dp: -0.21, h: 515, l: 511, o: 514, pc: 514.3, t: 1700000004 }
  },
  history: {
    AAPL: [{ time: 1700000000, value: 190.25 }],
    NVDA: [{ time: 1700000000, value: 820.4 }]
  },
  isStale: false,
  cachedAt: 1700000000000,
  expiresAt: 1700000300000
};

function TestConsumer() {
  const {
    selectedStock,
    setSelectedStock,
    stockList,
    quotesCache,
    historyCache,
    isStale,
    cachedAt,
    expiresAt,
    loading,
    error
  } = useStockData();

  return (
    <div>
      <p data-testid="selected-stock">{selectedStock}</p>
      <p data-testid="loading">{String(loading)}</p>
      <p data-testid="error">{error}</p>
      <p data-testid="stock-list-count">{stockList.length}</p>
      <p data-testid="has-aapl-quote">{String(Boolean(quotesCache.AAPL))}</p>
      <p data-testid="has-aapl-history">{String(Boolean(historyCache.AAPL?.length))}</p>
      <p data-testid="is-stale">{String(isStale)}</p>
      <p data-testid="cached-at">{String(cachedAt)}</p>
      <p data-testid="expires-at">{String(expiresAt)}</p>
      <button type="button" onClick={() => setSelectedStock('NVDA')}>
        Select NVDA
      </button>
    </div>
  );
}

function renderWithProvider() {
  render(
    <StockDataProvider>
      <TestConsumer />
    </StockDataProvider>
  );
}

describe('StockDataProvider', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SUCCESS_PAYLOAD
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('defaults selectedStock to AAPL and loads quotes cache on mount', async () => {
    renderWithProvider();

    expect(screen.getByTestId('selected-stock')).toHaveTextContent('AAPL');
    expect(screen.getByTestId('loading')).toHaveTextContent('true');

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(screen.getByTestId('stock-list-count')).toHaveTextContent('5');
    expect(screen.getByTestId('has-aapl-quote')).toHaveTextContent('true');
    expect(screen.getByTestId('has-aapl-history')).toHaveTextContent('true');
    expect(screen.getByTestId('is-stale')).toHaveTextContent('false');
    expect(screen.getByTestId('cached-at')).toHaveTextContent('1700000000000');
    expect(screen.getByTestId('expires-at')).toHaveTextContent('1700000300000');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it('stores stale metadata from server payload when returned', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ...SUCCESS_PAYLOAD, isStale: true })
    });

    renderWithProvider();

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(screen.getByTestId('is-stale')).toHaveTextContent('true');
  });

  it('sets error when batch fetch fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ Error: 'batch failed' })
    });

    renderWithProvider();

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('batch failed');
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
  });

  it('does not trigger a new API call when selectedStock changes', async () => {
    renderWithProvider();

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Select NVDA' }));

    expect(screen.getByTestId('selected-stock')).toHaveTextContent('NVDA');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it('auto-refreshes every 5 minutes', async () => {
    vi.useFakeTimers();
    renderWithProvider();

    await act(async () => {
      await Promise.resolve();
    });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
      await Promise.resolve();
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

