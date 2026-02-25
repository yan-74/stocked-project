import './Dashboard.css'
import StockListSidebar from '../StockListSidebar'
import StockInfoPanel from '../StockInfoPanel'
import PriceChartSection from '../PriceChartSection'
import StockStatsBar from '../StockStatsBar'

// Dashboard is intentionally "layout + composition" only:
// - Left column updates selected symbol in StockDataContext
// - Right column reads from the same context and rerenders in sync
// Keeping data logic out of this file makes panel-level testing simpler.
function Dashboard() {
  return (
    <section className="dashboard-page" aria-label="Dashboard">
      {/* Left column drives selected symbol for all right-side panels via StockDataContext. */}
      <StockListSidebar />

      <main className="dashboard-main" aria-label="Stock details area">
        <StockInfoPanel />
        <PriceChartSection />

        <p className="dashboard-stats-note">
          Open, high, and low values reflect the latest daily quote snapshot.
        </p>
        <StockStatsBar />
      </main>
    </section>
  )
}

export default Dashboard
