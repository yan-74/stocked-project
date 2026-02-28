import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../auth/authContext';
import StockInfoPanel from './StockInfoPanel';
import { StockDataContext } from '../context/stockDataContextValue';

const BASE_AUTH = {
  session: null,
  user: null,
  initializing: false,
  isLoggedIn: true,
  register: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn()
};

const BASE_STOCK_DATA = {
  selectedStock: 'AAPL',
  stockList: [{ ticker: 'AAPL', name: 'Apple' }],
  quotesCache: {
    AAPL: { c: 190.25, d: 1.2, dp: 0.63, h: 191, l: 188, o: 189, pc: 189.05, t: 1700000000 }
  },
  setSelectedStock: vi.fn(),
  watchlistLoading: false,
  watchlistError: '',
  isWatchlisted: vi.fn(() => false),
  toggleWatchlistSymbol: vi.fn().mockResolvedValue({ ok: true, bookmarked: true }),
  loading: false,
  error: ''
};

function renderPanel({ authOverrides = {}, stockOverrides = {} } = {}) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ ...BASE_AUTH, ...authOverrides }}>
        <StockDataContext.Provider value={{ ...BASE_STOCK_DATA, ...stockOverrides }}>
          <StockInfoPanel />
        </StockDataContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

function ReactiveSelectionHarness() {
  const [selectedStock, setSelectedStock] = useState('AAPL');

  return (
    <MemoryRouter>
      <AuthContext.Provider value={{ ...BASE_AUTH, isLoggedIn: false }}>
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
              AAPL: { c: 190.25, d: 1.2, dp: 0.63 },
              NVDA: { c: 820.4, d: -3.8, dp: -0.46 }
            }
          }}
        >
          <StockInfoPanel />
          <button type="button" onClick={() => setSelectedStock('NVDA')}>
            Select NVDA
          </button>
        </StockDataContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('StockInfoPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders selected stock details and formatted quote values', () => {
    renderPanel();

    expect(screen.getByText('AAPL')).toBeInTheDocument();
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('$190.25')).toBeInTheDocument();
    expect(screen.getByText('+1.20 (+0.63%)')).toBeInTheDocument();
  });

  it('shows logged-in actions and full legend', () => {
    renderPanel();

    expect(screen.getByText('Stock Info + Actions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bookmark/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practice Trade' })).toBeEnabled();
  });

  it('hides actions and uses simplified legend for logged-out users', () => {
    renderPanel({ authOverrides: { isLoggedIn: false } });

    expect(screen.getByText('Stock Info')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bookmark/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Practice Trade' })).not.toBeInTheDocument();
  });

  it('applies negative change styling when quote is down', () => {
    renderPanel({
      stockOverrides: {
        quotesCache: {
          AAPL: { c: 180.1, d: -1.2, dp: -0.5 }
        }
      }
    });

    const changeText = screen.getByText('-1.20 (-0.50%)');
    expect(changeText).toHaveClass('negative');
  });

  it('shows helper copy and fallback values when quote data is missing', () => {
    renderPanel({
      stockOverrides: {
        quotesCache: {}
      }
    });

    expect(screen.getAllByText('--')).toHaveLength(2);
    expect(screen.getByText('Data unavailable. Values shown as --.')).toBeInTheDocument();
  });

  it('does not show missing-data helper while stock data is still loading', () => {
    renderPanel({
      stockOverrides: {
        quotesCache: {},
        loading: true
      }
    });

    expect(screen.queryByText('Data unavailable. Values shown as --.')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.stock-info-skeleton-ticker')).toHaveLength(1);
    expect(document.querySelectorAll('.stock-info-skeleton-price')).toHaveLength(1);
    expect(document.querySelectorAll('.stock-info-skeleton-bookmark')).toHaveLength(1);
  });

  it('shows quote error message and suppresses generic helper when quote fails', () => {
    renderPanel({
      stockOverrides: {
        quotesCache: {
          AAPL: { error: true, message: 'Finnhub rate limit reached' }
        }
      }
    });

    expect(screen.getByText('Finnhub rate limit reached')).toBeInTheDocument();
    expect(screen.queryByText('Data unavailable. Values shown as --.')).not.toBeInTheDocument();
  });

  it('updates rendered quote details when selectedStock changes', () => {
    render(<ReactiveSelectionHarness />);

    expect(screen.getByText('AAPL')).toBeInTheDocument();
    expect(screen.getByText('$190.25')).toBeInTheDocument();
    expect(screen.getByText('+1.20 (+0.63%)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Select NVDA' }));

    expect(screen.getByText('NVDA')).toBeInTheDocument();
    expect(screen.getByText('NVIDIA')).toBeInTheDocument();
    expect(screen.getByText('$820.40')).toBeInTheDocument();

    const downChange = screen.getByText('-3.80 (-0.46%)');
    expect(downChange).toHaveClass('negative');
  });

  it('shows active bookmark state when selected stock is watchlisted', () => {
    renderPanel({
      stockOverrides: {
        isWatchlisted: vi.fn(() => true)
      }
    });

    const bookmarkButton = screen.getByRole('button', { name: /Bookmarked/i });
    expect(bookmarkButton).toHaveAttribute('aria-pressed', 'true');
    expect(bookmarkButton).toHaveClass('active');
  });

  it('calls toggleWatchlistSymbol when bookmark button is clicked', () => {
    const toggleWatchlistSymbol = vi.fn().mockResolvedValue({ ok: true, bookmarked: true });
    renderPanel({
      stockOverrides: {
        toggleWatchlistSymbol
      }
    });

    fireEvent.click(screen.getByRole('button', { name: /Bookmark/i }));
    expect(toggleWatchlistSymbol).toHaveBeenCalledWith('AAPL');
  });

  it('shows watchlist error feedback for logged-in users', () => {
    renderPanel({
      stockOverrides: {
        watchlistError: 'Failed to update watchlist'
      }
    });

    expect(screen.getByText('Failed to update watchlist')).toBeInTheDocument();
  });
});
