import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  loading: false,
  error: ''
};

function renderPanel({ authOverrides = {}, stockOverrides = {} } = {}) {
  render(
    <AuthContext.Provider value={{ ...BASE_AUTH, ...authOverrides }}>
      <StockDataContext.Provider value={{ ...BASE_STOCK_DATA, ...stockOverrides }}>
        <StockInfoPanel />
      </StockDataContext.Provider>
    </AuthContext.Provider>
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
    expect(screen.getByText('☆ Bookmark')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practice Trade' })).toBeEnabled();
  });

  it('hides actions and uses simplified legend for logged-out users', () => {
    renderPanel({ authOverrides: { isLoggedIn: false } });

    expect(screen.getByText('Stock Info')).toBeInTheDocument();
    expect(screen.queryByText('☆ Bookmark')).not.toBeInTheDocument();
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
});
