import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StockDataContext } from './stockDataContextValue';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const DEFAULT_STOCK_LIST = [
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'NVDA', name: 'NVIDIA' },
  { ticker: 'MSFT', name: 'Microsoft' },
  { ticker: 'GOOGL', name: 'Alphabet' },
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust' }
];

export function StockDataProvider({ children }) {
  const [selectedStock, setSelectedStock] = useState('AAPL');
  const [stockList, setStockList] = useState(DEFAULT_STOCK_LIST);
  const [quotesCache, setQuotesCache] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const hasLoadedOnceRef = useRef(false);
  const isMountedRef = useRef(true);

  const fetchBatchQuotes = useCallback(async ({ background = false } = {}) => {
    if (!isMountedRef.current) return;

    if (!background || !hasLoadedOnceRef.current) {
      setLoading(true);
    }

    try {
      const response = await fetch('/api/stocks/quotes');
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.Error || 'Failed to load stock quotes');
      }

      const nextQuotes = payload?.quotes && typeof payload.quotes === 'object' ? payload.quotes : {};
      if (!isMountedRef.current) return;
      setQuotesCache(nextQuotes);

      if (Array.isArray(payload?.symbols) && payload.symbols.length > 0) {
        const symbolNameMap = new Map(DEFAULT_STOCK_LIST.map((stock) => [stock.ticker, stock.name]));
        const nextStockList = payload.symbols.map((symbol) => ({
          ticker: symbol,
          name: symbolNameMap.get(symbol) || symbol
        }));
        if (!isMountedRef.current) return;
        setStockList(nextStockList);
      }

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
    fetchBatchQuotes();

    const intervalId = setInterval(() => {
      fetchBatchQuotes({ background: true });
    }, REFRESH_INTERVAL_MS);

    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, [fetchBatchQuotes]);

  const value = useMemo(() => {
    return {
      selectedStock,
      stockList,
      quotesCache,
      setSelectedStock,
      loading,
      error
    };
  }, [selectedStock, stockList, quotesCache, loading, error]);

  return <StockDataContext.Provider value={value}>{children}</StockDataContext.Provider>;
}

