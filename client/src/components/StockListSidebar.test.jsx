import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../auth/authContext';
import { StockDataProvider } from '../context/StockDataContext';
import { useStockData } from '../context/useStockData';
import StockListSidebar from './StockListSidebar';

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

const AUTH_LOGGED_IN = {
  session: { access_token: 'token-1' },
  user: { id: 'user-1' },
  initializing: false,
  isLoggedIn: true,
  register: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn()
};

function SelectedTickerProbe() {
  const { selectedStock } = useStockData();
  return <p data-testid="selected-probe">{selectedStock}</p>;
}

function renderSidebarWithProvider(authValue = AUTH_LOGGED_OUT) {
  render(
    <AuthContext.Provider value={authValue}>
      <StockDataProvider>
        <StockListSidebar />
        <SelectedTickerProbe />
      </StockDataProvider>
    </AuthContext.Provider>
  );
}

describe('StockListSidebar', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SUCCESS_PAYLOAD
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders one stock row per stock after load', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    const stockButtons = screen.getAllByRole('button', { pressed: true }).concat(
      screen.getAllByRole('button', { pressed: false })
    );

    expect(stockButtons).toHaveLength(5);
  });

  it('renders skeleton rows while stock data is loading', () => {
    let resolveFetch;
    globalThis.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    renderSidebarWithProvider();

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getAllByText('Loading stock list...')).toHaveLength(1);
    expect(document.querySelectorAll('.dashboard-list-item-skeleton')).toHaveLength(5);

    resolveFetch({
      ok: true,
      json: async () => SUCCESS_PAYLOAD
    });
  });

  it('clicking a stock updates selected state', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /NVDA/i }));
    expect(screen.getByTestId('selected-probe')).toHaveTextContent('NVDA');
  });

  it('selected stock receives selected CSS class', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    const aaplButton = screen.getByRole('button', { name: /AAPL/i });
    expect(aaplButton).toHaveClass('selected');

    fireEvent.click(screen.getByRole('button', { name: /MSFT/i }));
    const msftButton = screen.getByRole('button', { name: /MSFT/i });

    expect(msftButton).toHaveClass('selected');
    expect(aaplButton).not.toHaveClass('selected');
  });

  it('selected stock row exposes current semantics for accessibility', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    const aaplButton = screen.getByRole('button', { name: /AAPL/i });
    expect(aaplButton).toHaveAttribute('aria-current', 'true');

    fireEvent.click(screen.getByRole('button', { name: /SPY/i }));
    const spyButton = screen.getByRole('button', { name: /SPY/i });

    expect(spyButton).toHaveAttribute('aria-current', 'true');
    expect(aaplButton).not.toHaveAttribute('aria-current');
  });

  it('typing AAPL filters list to Apple only', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Search stocks...'), {
      target: { value: 'AAPL' }
    });

    expect(screen.getByRole('button', { name: /AAPL/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /NVDA/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /MSFT/i })).not.toBeInTheDocument();
  });

  it('typing micro matches Microsoft by company name', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Search stocks...'), {
      target: { value: 'micro' }
    });

    expect(screen.getByRole('button', { name: /MSFT/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /AAPL/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /GOOGL/i })).not.toBeInTheDocument();
  });

  it('clearing search input restores full stock list', async () => {
    renderSidebarWithProvider();

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search stocks...');

    fireEvent.change(searchInput, {
      target: { value: 'AAPL' }
    });
    expect(screen.queryByRole('button', { name: /NVDA/i })).not.toBeInTheDocument();

    fireEvent.change(searchInput, {
      target: { value: '' }
    });

    const stockButtons = screen.getAllByRole('button', { pressed: true }).concat(
      screen.getAllByRole('button', { pressed: false })
    );
    expect(stockButtons).toHaveLength(5);
  });

  it('watchlist tab filters to bookmarked stocks for logged-in users', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => SUCCESS_PAYLOAD
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ watchlist: [{ symbol: 'NVDA' }, { symbol: 'SPY' }] })
      });

    renderSidebarWithProvider(AUTH_LOGGED_IN);

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Watchlist' }));

    expect(screen.getByRole('button', { name: /NVDA/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /SPY/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /AAPL/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /MSFT/i })).not.toBeInTheDocument();
  });

  it('watchlist tab shows empty-state message when no bookmarks exist', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => SUCCESS_PAYLOAD
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ watchlist: [] })
      });

    renderSidebarWithProvider(AUTH_LOGGED_IN);

    await waitFor(() => {
      expect(screen.queryByText('Loading stock list...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Watchlist' }));
    expect(screen.getByText('No bookmarked stocks yet.')).toBeInTheDocument();
  });
});

