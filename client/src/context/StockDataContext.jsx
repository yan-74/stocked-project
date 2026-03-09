import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StockDataContext } from './stockDataContextValue';
import { useAuth } from '../auth/useAuth';

const REFRESH_INTERVAL_STORAGE_KEY = 'stocked.dashboard.refreshIntervalMs';
const ALLOWED_REFRESH_INTERVALS_MS = [60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000, 30 * 60 * 1000];
// Keep client refresh in lockstep with server cache TTL.
// This avoids excessive polling while still refreshing right when cache expires.
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

// Human-friendly fallback labels used before/without dynamic symbol config.
const DEFAULT_STOCK_LIST = [
  { ticker: 'AAPL', name: 'Apple', type: 'stock' },
  { ticker: 'NVDA', name: 'NVIDIA', type: 'stock' },
  { ticker: 'MSFT', name: 'Microsoft', type: 'stock' },
  { ticker: 'GOOGL', name: 'Alphabet', type: 'stock' },
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', type: 'etf' }
];

export function StockDataProvider({ children }) {
  const { isLoggedIn, session } = useAuth();
  const [refreshIntervalMs, setRefreshIntervalMs] = useState(() => {
    if (typeof window === 'undefined') return REFRESH_INTERVAL_MS;

    const rawValue = window.localStorage.getItem(REFRESH_INTERVAL_STORAGE_KEY);
    const parsed = Number(rawValue);
    return ALLOWED_REFRESH_INTERVALS_MS.includes(parsed) ? parsed : REFRESH_INTERVAL_MS;
  });
  // Symbol currently selected in Dashboard.
  const [selectedStock, setSelectedStock] = useState('AAPL');
  // Rendered list in sidebar. Starts from defaults; may be replaced by backend symbols.
  const [stockList, setStockList] = useState(DEFAULT_STOCK_LIST);
  // Quote snapshot map keyed by ticker (AAPL, NVDA, ...).
  const [quotesCache, setQuotesCache] = useState({});
  // Rolling chart points map keyed by ticker.
  const [historyCache, setHistoryCache] = useState({});
  // Marks when server response reused stale data due to refresh failures.
  const [isStale, setIsStale] = useState(false);
  // Cache metadata from backend to display freshness/debug if needed.
  const [cachedAt, setCachedAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [watchlistSymbols, setWatchlistSymbols] = useState([]);
  const [watchlistLoading, setWatchlistLoading] = useState(false);
  const [watchlistError, setWatchlistError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Used to avoid initial-loading flicker on background refresh.
  const hasLoadedOnceRef = useRef(false);
  // Protects against state updates after unmount in async flows.
  const isMountedRef = useRef(true);
  const watchlistSymbolsRef = useRef([]);

  useEffect(() => {
    watchlistSymbolsRef.current = watchlistSymbols;
  }, [watchlistSymbols]);

  const fetchBatchQuotes = useCallback(async ({ background = false } = {}) => {
    if (!isMountedRef.current) return;

    // Keep initial load explicit, but avoid flicker during background refreshes.
    if (!background || !hasLoadedOnceRef.current) {
      setLoading(true);
    }

    try {
      // Single batch call serves all tracked symbols.
      const response = await fetch('/api/stocks/quotes');
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.Error || 'Failed to load stock quotes');
      }

      const nextQuotes = payload?.quotes && typeof payload.quotes === 'object' ? payload.quotes : {};
      const nextHistory = payload?.history && typeof payload.history === 'object' ? payload.history : {};
      if (!isMountedRef.current) return;
      setQuotesCache(nextQuotes);
      setHistoryCache(nextHistory);
      setIsStale(Boolean(payload?.isStale));
      setCachedAt(typeof payload?.cachedAt === 'number' ? payload.cachedAt : 0);
      setExpiresAt(typeof payload?.expiresAt === 'number' ? payload.expiresAt : 0);

      if (Array.isArray(payload?.symbols) && payload.symbols.length > 0) {
        const symbolMetaMap = new Map(DEFAULT_STOCK_LIST.map((stock) => [stock.ticker, stock]));
        const nextStockList = payload.symbols.map((symbol) => {
          const meta = symbolMetaMap.get(symbol);
          return {
            ticker: symbol,
            name: meta?.name || symbol,
            type: meta?.type || 'stock'
          };
        });
        if (!isMountedRef.current) return;
        setStockList(nextStockList);
      }

      // Clear previous network errors once a valid batch response is received.
      setError('');
      hasLoadedOnceRef.current = true;
    } catch (requestError) {
      if (!isMountedRef.current) return;
      setError(requestError.message || 'Failed to load stock quotes');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const fetchWatchlist = useCallback(async () => {
    const token = session?.access_token;
    if (!isLoggedIn || !token || !isMountedRef.current) return;

    setWatchlistLoading(true);
    try {
      const response = await fetch('/api/watchlist', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Failed to load watchlist');
      }

      const normalizedSymbols = Array.isArray(payload?.watchlist)
        ? payload.watchlist
            .map((row) => (typeof row?.symbol === 'string' ? row.symbol.trim().toUpperCase() : ''))
            .filter(Boolean)
        : [];

      if (!isMountedRef.current) return;
      setWatchlistSymbols(normalizedSymbols);
      setWatchlistError('');
    } catch (requestError) {
      if (!isMountedRef.current) return;
      setWatchlistError(requestError.message || 'Failed to load watchlist');
    } finally {
      if (isMountedRef.current) {
        setWatchlistLoading(false);
      }
    }
  }, [isLoggedIn, session?.access_token]);

  const toggleWatchlistSymbol = useCallback(
    async (rawSymbol) => {
      const token = session?.access_token;
      const symbol = typeof rawSymbol === 'string' ? rawSymbol.trim().toUpperCase() : '';
      if (!isLoggedIn || !token || !symbol) return { ok: false, reason: 'unauthenticated_or_invalid' };

      const previousSymbols = watchlistSymbolsRef.current;
      const wasBookmarked = previousSymbols.includes(symbol);
      const nextSymbols = wasBookmarked
        ? previousSymbols.filter((entry) => entry !== symbol)
        : [...previousSymbols, symbol];

      setWatchlistSymbols(nextSymbols);
      setWatchlistError('');

      try {
        const response = await fetch(`/api/watchlist/${encodeURIComponent(symbol)}`, {
          method: wasBookmarked ? 'DELETE' : 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || 'Failed to update watchlist');
        }

        return { ok: true, bookmarked: !wasBookmarked };
      } catch (requestError) {
        if (isMountedRef.current) {
          // Roll back optimistic change if network/server update fails.
          setWatchlistSymbols(previousSymbols);
          setWatchlistError(requestError.message || 'Failed to update watchlist');
        }
        return { ok: false, reason: 'request_failed' };
      }
    },
    [isLoggedIn, session?.access_token]
  );

  const isWatchlisted = useCallback(
    (rawSymbol) => {
      const symbol = typeof rawSymbol === 'string' ? rawSymbol.trim().toUpperCase() : '';
      return symbol ? watchlistSymbols.includes(symbol) : false;
    },
    [watchlistSymbols]
  );

  const updateRefreshInterval = useCallback((nextIntervalMs) => {
    const normalizedInterval = Number(nextIntervalMs);
    if (!ALLOWED_REFRESH_INTERVALS_MS.includes(normalizedInterval)) {
      return;
    }

    setRefreshIntervalMs(normalizedInterval);

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(REFRESH_INTERVAL_STORAGE_KEY, String(normalizedInterval));
    }

    // Apply new cadence immediately so users see the effect right after toggling.
    fetchBatchQuotes({ background: true });
  }, [fetchBatchQuotes]);

  useEffect(() => {
    isMountedRef.current = true;
    // Immediate initial fetch so dashboard has data as soon as possible.
    fetchBatchQuotes();

    // Frontend refresh cadence follows user-selected quote refresh frequency.
    const intervalId = setInterval(() => {
      fetchBatchQuotes({ background: true });
    }, refreshIntervalMs);

    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, [fetchBatchQuotes, refreshIntervalMs]);

  useEffect(() => {
    if (!isLoggedIn) {
      setWatchlistSymbols([]);
      setWatchlistError('');
      setWatchlistLoading(false);
      return;
    }
    fetchWatchlist();
  }, [isLoggedIn, fetchWatchlist]);

  // Memoized context value prevents unnecessary rerenders in consumers.
  const value = useMemo(() => {
    return {
      selectedStock,
      stockList,
      quotesCache,
      historyCache,
      setSelectedStock,
      isStale,
      cachedAt,
      expiresAt,
      watchlistSymbols,
      watchlistLoading,
      watchlistError,
      fetchWatchlist,
      toggleWatchlistSymbol,
      isWatchlisted,
      refreshIntervalMs,
      updateRefreshInterval,
      fetchBatchQuotes,
      loading,
      error
    };
  }, [
    selectedStock,
    stockList,
    quotesCache,
    historyCache,
    isStale,
    cachedAt,
    expiresAt,
    watchlistSymbols,
    watchlistLoading,
    watchlistError,
    fetchWatchlist,
    toggleWatchlistSymbol,
    isWatchlisted,
    refreshIntervalMs,
    updateRefreshInterval,
    fetchBatchQuotes,
    loading,
    error
  ]);

  return <StockDataContext.Provider value={value}>{children}</StockDataContext.Provider>;
}

