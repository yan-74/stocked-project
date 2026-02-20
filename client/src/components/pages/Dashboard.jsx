import './Dashboard.css'
import StockListSidebar from '../StockListSidebar'
import StockInfoPanel from '../StockInfoPanel'
import PriceChartSection from '../PriceChartSection'
import StockStatsBar from '../StockStatsBar'

function Dashboard() {
  return (
    <section className="dashboard-page" aria-label="Dashboard">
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
