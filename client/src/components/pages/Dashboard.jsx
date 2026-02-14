import './Dashboard.css'

function Dashboard() {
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
          <div className="dashboard-sidebar-list" aria-label="Stock list placeholders">
            <div className="dashboard-panel-placeholder dashboard-list-item">AAPL - Apple</div>
            <div className="dashboard-panel-placeholder dashboard-list-item">NVDA - NVIDIA</div>
            <div className="dashboard-panel-placeholder dashboard-list-item">MSFT - Microsoft</div>
            <div className="dashboard-panel-placeholder dashboard-list-item">GOOGL - Alphabet</div>
            <div className="dashboard-panel-placeholder dashboard-list-item">SPY - S&P 500</div>
          </div>
        </fieldset>
      </aside>

      <main className="dashboard-main" aria-label="Stock details area">
        <fieldset className="dashboard-panel">
          <legend>Stock Info + Actions</legend>
          <div className="dashboard-panel-placeholder">
            Ticker, company name, price, daily change, and actions (placeholder)
          </div>
        </fieldset>

        <fieldset className="dashboard-panel">
          <legend>Price Chart</legend>
          <div className="dashboard-chart-toolbar" aria-hidden="true">
            <span>1D</span>
            <span>1W</span>
            <span className="is-active">1M</span>
            <span>3M</span>
            <span>1Y</span>
          </div>
          <div className="dashboard-panel-placeholder dashboard-chart-placeholder">
            Stock Price Chart Area (placeholder)
          </div>
        </fieldset>

        <div className="dashboard-stats-row" aria-label="Stock stats placeholders">
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>Open</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>High</legend>
            <div className="dashboard-panel-placeholder">Value placeholder</div>
          </fieldset>
          <fieldset className="dashboard-panel dashboard-stat-card">
            <legend>Low</legend>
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
