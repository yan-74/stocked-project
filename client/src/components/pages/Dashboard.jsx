import './Dashboard.css'
import { useStockData } from '../../context/useStockData'
import StockListSidebar from '../StockListSidebar'

function Dashboard() {
  const { selectedStock } = useStockData()

  return (
    <section className="dashboard-page" aria-label="Dashboard">
      <StockListSidebar />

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
