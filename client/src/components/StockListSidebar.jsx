import { useMemo, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { useStockData } from '../context/useStockData';
import Skeleton from './common/Skeleton';

// Finnhub quote payload can contain missing values during outages/partial failures.
// Sidebar displays a stable fallback (`--`) so the list remains usable.
function formatPrice(quote) {
  if (!quote || quote.error || typeof quote.c !== 'number') return '--';
  return `$${quote.c.toFixed(2)}`;
}

// Change is displayed as "$delta (percent%)" and should degrade gracefully
// if one of the fields is unavailable.
function formatChange(quote) {
  if (!quote || quote.error) return '--';
  const hasDollar = typeof quote.d === 'number';
  const hasPercent = typeof quote.dp === 'number';
  if (!hasDollar && !hasPercent) return '--';

  const dollarPart = hasDollar ? `${quote.d >= 0 ? '+' : ''}${quote.d.toFixed(2)}` : '--';
  const percentPart = hasPercent ? `${quote.dp >= 0 ? '+' : ''}${quote.dp.toFixed(2)}%` : '--';
  return `${dollarPart} (${percentPart})`;
}

function getChangeClass(quote) {
  if (!quote || quote.error || typeof quote.d !== 'number') return 'neutral';
  return quote.d >= 0 ? 'positive' : 'negative';
}

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'watchlist', label: 'Watchlist' },
  { key: 'etfs', label: 'ETFs' }
];
const SIDEBAR_SKELETON_ROWS = 5;

export default function StockListSidebar() {
  const {
    selectedStock,
    stockList,
    quotesCache,
    watchlistSymbols,
    watchlistError,
    setSelectedStock,
    loading,
    error
  } = useStockData();
  const { isLoggedIn } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const filteredStockList = useMemo(() => {
    let list = stockList;

    if (isLoggedIn && activeTab === 'watchlist') {
      const watchlistSet = new Set(watchlistSymbols);
      list = stockList.filter((stock) => watchlistSet.has(stock.ticker));
    } else if (isLoggedIn && activeTab === 'etfs') {
      list = stockList.filter((stock) => stock.type === 'etf');
    }

    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return list;

    return list.filter((stock) => {
      const tickerMatch = stock.ticker.toLowerCase().includes(normalizedQuery);
      const companyMatch = stock.name.toLowerCase().includes(normalizedQuery);
      return tickerMatch || companyMatch;
    });
  }, [searchQuery, stockList, isLoggedIn, activeTab, watchlistSymbols]);

  const emptyMessage = useMemo(() => {
    if (loading || filteredStockList.length > 0) return null;
    if (isLoggedIn && activeTab === 'watchlist') return 'No bookmarked stocks yet.';
    if (searchQuery.trim()) return 'No stocks match this search.';
    return 'No stocks available.';
  }, [loading, filteredStockList.length, isLoggedIn, activeTab, searchQuery]);

  return (
    <aside className="dashboard-sidebar" aria-label="Stock sidebar">
      <fieldset className="dashboard-panel">
        <legend>Stock List</legend>
        <div className="dashboard-sidebar-search">
          <label className="dashboard-sr-only" htmlFor="stock-search-input">
            Search stocks
          </label>
          <div className="dashboard-sidebar-search-input-wrap">
            <span className="dashboard-search-icon" aria-hidden="true" />
            <input
              id="stock-search-input"
              className="dashboard-sidebar-search-input"
              type="search"
              placeholder="Search stocks..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
        </div>
        {isLoggedIn ? (
          <div className="dashboard-sidebar-filter-row" role="tablist" aria-label="Stock filter">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                className={`dashboard-filter-tab ${activeTab === tab.key ? 'active' : ''}`}
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="dashboard-sidebar-filter-row">
            <span className="dashboard-filter-label">WATCHLIST</span>
          </div>
        )}
        {error && <p className="dashboard-sidebar-message error">{error}</p>}
        {isLoggedIn && watchlistError && activeTab === 'watchlist' && (
          <p className="dashboard-sidebar-message error">{watchlistError}</p>
        )}
        {emptyMessage && (
          <p className="dashboard-sidebar-message">{emptyMessage}</p>
        )}
        <div className="dashboard-sidebar-list" aria-label="Stock list">
          {loading ? (
            <div className="dashboard-sidebar-loading" role="status" aria-live="polite">
              <span className="dashboard-sr-only">Loading stock list...</span>
              {Array.from({ length: SIDEBAR_SKELETON_ROWS }).map((_, index) => (
                <div key={`sidebar-skeleton-${index}`} className="dashboard-list-item-skeleton">
                  <div className="dashboard-list-item-left">
                    <Skeleton height={14} width="2.9rem" />
                    <Skeleton height={12} width="5.9rem" />
                  </div>
                  <div className="dashboard-list-item-right">
                    <Skeleton height={14} width="3.3rem" />
                    <Skeleton height={12} width="4.8rem" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            filteredStockList.map((stock) => {
              // Sidebar reads from already-fetched cache; selecting a stock does not trigger API calls.
              const quote = quotesCache[stock.ticker];
              const changeClass = getChangeClass(quote);
              const isSelected = selectedStock === stock.ticker;
              return (
                <button
                  type="button"
                  key={stock.ticker}
                  className={`dashboard-list-item-button ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedStock(stock.ticker)}
                  aria-pressed={isSelected}
                  aria-current={isSelected ? 'true' : undefined}
                >
                  <div className="dashboard-list-item-left">
                    <strong>{stock.ticker}</strong>
                    <span>{stock.name}</span>
                  </div>
                  <div className="dashboard-list-item-right">
                    <strong>{formatPrice(quote)}</strong>
                    <span className={`dashboard-change ${changeClass}`}>{formatChange(quote)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </fieldset>
    </aside>
  );
}

