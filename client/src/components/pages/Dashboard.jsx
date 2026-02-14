import './Dashboard.css'

function Dashboard() {
  return (
    <section className="dashboard-page" aria-label="Dashboard">
      <aside className="dashboard-sidebar" aria-label="Stock sidebar">
        <div className="dashboard-panel-placeholder">
          Stock List + Search + Filters (placeholder)
        </div>
      </aside>

      <main className="dashboard-main" aria-label="Stock details area">
        <div className="dashboard-panel-placeholder">
          Stock Info (placeholder)
        </div>
        <div className="dashboard-panel-placeholder dashboard-chart-placeholder">
          Price Chart (placeholder)
        </div>
        <div className="dashboard-stats-row" aria-label="Stock stats placeholders">
          <div className="dashboard-panel-placeholder">Open</div>
          <div className="dashboard-panel-placeholder">High</div>
          <div className="dashboard-panel-placeholder">Low</div>
          <div className="dashboard-panel-placeholder">Volume</div>
        </div>
      </main>
    </section>
  )
}

export default Dashboard
