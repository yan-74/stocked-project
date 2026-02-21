import { useMemo, useState } from 'react';
import { useStockData } from '../context/useStockData';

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

export default function StockListSidebar() {
  // Sidebar reads from shared stock context so all dashboard panels stay synchronized.
  const {
    selectedStock,
    stockList,
    quotesCache,
    setSelectedStock,
    loading,
    error
  } = useStockData();
  const [searchQuery, setSearchQuery] = useState('');

  // Search is client-side on the already loaded top-5 list for instant feedback.
  const filteredStockList = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return stockList;

    return stockList.filter((stock) => {
      const tickerMatch = stock.ticker.toLowerCase().includes(normalizedQuery);
      const companyMatch = stock.name.toLowerCase().includes(normalizedQuery);
      return tickerMatch || companyMatch;
    });
  }, [searchQuery, stockList]);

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
        <div className="dashboard-sidebar-filter-row" aria-hidden="true">
          <span>All</span>
          <span>Watchlist</span>
          <span>ETFs</span>
        </div>
        {error && <p className="dashboard-sidebar-message error">{error}</p>}
        {!loading && filteredStockList.length === 0 && (
          <p className="dashboard-sidebar-message">No stocks match this search.</p>
        )}
        <div className="dashboard-sidebar-list" aria-label="Stock list">
          {loading ? (
            <div
              className="dashboard-panel-placeholder dashboard-list-item"
              role="status"
              aria-live="polite"
            >
              Loading stock list...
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

