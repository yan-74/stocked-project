import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StockDataContext } from './stockDataContextValue';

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Used to avoid initial-loading flicker on background refresh.
  const hasLoadedOnceRef = useRef(false);
  // Protects against state updates after unmount in async flows.
  const isMountedRef = useRef(true);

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

  useEffect(() => {
    isMountedRef.current = true;
    // Immediate initial fetch so dashboard has data as soon as possible.
    fetchBatchQuotes();

    // Frontend refresh cadence mirrors server cache TTL for consistent freshness.
    const intervalId = setInterval(() => {
      fetchBatchQuotes({ background: true });
    }, REFRESH_INTERVAL_MS);

    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, [fetchBatchQuotes]);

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
      loading,
      error
    };
  }, [selectedStock, stockList, quotesCache, historyCache, isStale, cachedAt, expiresAt, loading, error]);

  return <StockDataContext.Provider value={value}>{children}</StockDataContext.Provider>;
}

