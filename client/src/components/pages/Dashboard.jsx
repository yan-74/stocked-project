import './Dashboard.css'
import { useStockData } from '../../context/useStockData'

function formatPrice(quote) {
  if (!quote || quote.error || typeof quote.c !== 'number') return '--'
  return `$${quote.c.toFixed(2)}`
}

function formatChange(quote) {
  if (!quote || quote.error) return '--'
  const hasDollar = typeof quote.d === 'number'
  const hasPercent = typeof quote.dp === 'number'
  if (!hasDollar && !hasPercent) return '--'

  const dollarPart = hasDollar ? `${quote.d >= 0 ? '+' : ''}${quote.d.toFixed(2)}` : '--'
  const percentPart = hasPercent ? `${quote.dp >= 0 ? '+' : ''}${quote.dp.toFixed(2)}%` : '--'
  return `${dollarPart} (${percentPart})`
}

function getChangeClass(quote) {
  if (!quote || quote.error || typeof quote.d !== 'number') return 'neutral'
  return quote.d >= 0 ? 'positive' : 'negative'
}

function Dashboard() {
  const {
    selectedStock,
    stockList,
    quotesCache,
    setSelectedStock,
    loading,
    error
  } = useStockData()

  return (
    <section className="dashboard-page" aria-label="Dashboard">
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
            {loading && stockList.length === 0 ? (
              <div className="dashboard-panel-placeholder dashboard-list-item">Loading stocks...</div>
            ) : (
              stockList.map((stock) => {
                const quote = quotesCache[stock.ticker]
                const changeClass = getChangeClass(quote)
                return (
                  <button
                    type="button"
                    key={stock.ticker}
                    className={`dashboard-list-item-button ${selectedStock === stock.ticker ? 'selected' : ''}`}
                    onClick={() => setSelectedStock(stock.ticker)}
                    aria-pressed={selectedStock === stock.ticker}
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
                )
              })
            )}
          </div>
        </fieldset>
      </aside>

      <main className="dashboard-main" aria-label="Stock details area">
        <fieldset className="dashboard-panel">
          <legend>Stock Info + Actions</legend>
          <div className="dashboard-panel-placeholder">
            Selected stock: {selectedStock}
          </div>
        </fieldset>

        <fieldset className="dashboard-panel">
          <legend>Price Chart</legend>
          <div className="dashboard-panel-placeholder dashboard-chart-placeholder">
            Stock Price Chart Area (placeholder)
          </div>
        </fieldset>

        <p className="dashboard-stats-note">
          Open, high, and low values represent the current trading day.
        </p>
        <div className="dashboard-stats-row" aria-label="Stock stats placeholders">
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>Open (Day)</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>High (Day)</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>Low (Day)</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>Volume</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
        </div>
      </main>
    </section>
  )
}

export default Dashboard
