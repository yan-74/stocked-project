import './Dashboard.css'
import { useAuth } from '../../auth/useAuth'
import StockListSidebar from '../StockListSidebar'
import StockInfoPanel from '../StockInfoPanel'
import PriceChartSection from '../PriceChartSection'
import StockStatsBar from '../StockStatsBar'
import CtaBanner from '../CtaBanner'

function Dashboard() {
  const { isLoggedIn } = useAuth();

  return (
    <section className="dashboard-page" aria-label="Dashboard">
      <StockListSidebar />

      <main className="dashboard-main" aria-label="Stock details area">
        <StockInfoPanel />
        <PriceChartSection />

        {isLoggedIn ? (
          <>
            <p className="dashboard-stats-note">
              Open, high, and low values reflect the latest daily quote snapshot.
            </p>
            <StockStatsBar />
          </>
        ) : (
          <CtaBanner />
        )}
      </main>
    </section>
  )
}

export default Dashboard
