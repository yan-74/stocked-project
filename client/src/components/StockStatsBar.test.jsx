import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StockStatsBar from './StockStatsBar';
import { StockDataContext } from '../context/stockDataContextValue';

const BASE_STOCK_DATA = {
  selectedStock: 'AAPL',
  stockList: [{ ticker: 'AAPL', name: 'Apple' }],
  quotesCache: {
    AAPL: { o: 189.05, h: 191.2, l: 188.45 }
  },
  setSelectedStock: vi.fn(),
  loading: false,
  error: ''
};

function renderStatsBar(stockOverrides = {}) {
  render(
    <StockDataContext.Provider value={{ ...BASE_STOCK_DATA, ...stockOverrides }}>
      <StockStatsBar />
    </StockDataContext.Provider>
  );
}

function ReactiveStatsHarness() {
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
          AAPL: { o: 189.05, h: 191.2, l: 188.45 },
          NVDA: { o: 824, h: 830.4, l: 815.6 }
        }
      }}
    >
      <StockStatsBar />
      <button type="button" onClick={() => setSelectedStock('NVDA')}>
        Select NVDA
      </button>
    </StockDataContext.Provider>
  );
}

describe('StockStatsBar', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Open, High, and Low labels', () => {
    renderStatsBar();

    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('formats quote values as currency', () => {
    renderStatsBar();

    expect(screen.getByText('$189.05')).toBeInTheDocument();
    expect(screen.getByText('$191.20')).toBeInTheDocument();
    expect(screen.getByText('$188.45')).toBeInTheDocument();
  });

  it('shows -- when quote data is missing', () => {
    renderStatsBar({
      quotesCache: {}
    });

    expect(screen.getAllByText('--')).toHaveLength(3);
  });

  it('shows -- while loading', () => {
    renderStatsBar({
      loading: true
    });

    expect(document.querySelectorAll('.stock-stats-skeleton-value')).toHaveLength(3);
    expect(screen.queryByText('--')).not.toBeInTheDocument();
  });

  it('shows quote error message and -- placeholders when quote fails', () => {
    renderStatsBar({
      quotesCache: {
        AAPL: { error: true, message: 'Stats temporarily unavailable' }
      }
    });

    expect(screen.getAllByText('--')).toHaveLength(3);
    expect(screen.getByText('Stats temporarily unavailable')).toBeInTheDocument();
  });

  it('updates values reactively when selected stock changes', () => {
    render(<ReactiveStatsHarness />);

    expect(screen.getByText('$189.05')).toBeInTheDocument();
    expect(screen.getByText('$191.20')).toBeInTheDocument();
    expect(screen.getByText('$188.45')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Select NVDA' }));

    expect(screen.getByText('$824.00')).toBeInTheDocument();
    expect(screen.getByText('$830.40')).toBeInTheDocument();
    expect(screen.getByText('$815.60')).toBeInTheDocument();
  });
});
