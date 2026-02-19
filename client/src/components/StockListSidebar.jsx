import { useStockData } from '../context/useStockData';

function formatPrice(quote) {
  if (!quote || quote.error || typeof quote.c !== 'number') return '--';
  return `$${quote.c.toFixed(2)}`;
}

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
  const {
    selectedStock,
    stockList,
    quotesCache,
    setSelectedStock,
    loading,
    error
  } = useStockData();

  return (
    <aside className="dashboard-sidebar" aria-label="Stock sidebar">
      <fieldset className="dashboard-panel">
        <legend>Stock List</legend>
        <div className="dashboard-panel-placeholder dashboard-sidebar-search">
          Search stocks... (placeholder)
        </div>
        <div className="dashboard-sidebar-filter-row" aria-hidden="true">
          <span>All</span>
          <span>Watchlist</span>
          <span>ETFs</span>
        </div>
        {error && <p className="dashboard-sidebar-message error">{error}</p>}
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
            stockList.map((stock) => {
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

