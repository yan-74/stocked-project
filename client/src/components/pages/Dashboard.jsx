import { useState } from 'react'
import './Dashboard.css'
import { useAuth } from '../../auth/useAuth'
import { useStockData } from '../../context/useStockData'
import StockListSidebar from '../StockListSidebar'
import StockInfoPanel from '../StockInfoPanel'
import IrtVisualizer from '../Visualizers/Irt-Visualizer'
import StockStatsBar from '../StockStatsBar'
import CtaBanner from '../CtaBanner'

const TIMEFRAME_OPTIONS = [
  { value: '1m',  label: '1 min',  refreshMs: 60 * 1000 },
  { value: '5m',  label: '5 min',  refreshMs: 5 * 60 * 1000 },
  { value: '15m', label: '15 min', refreshMs: 15 * 60 * 1000 },
  { value: '30m', label: '30 min', refreshMs: 30 * 60 * 1000 }
]

function Dashboard() {
  const { isLoggedIn } = useAuth();
  const { selectedStock, updateRefreshInterval } = useStockData();
  const [selectedTimeframe, setSelectedTimeframe] = useState('1m');

  const activeOption = TIMEFRAME_OPTIONS.find((o) => o.value === selectedTimeframe) || TIMEFRAME_OPTIONS[0];

  function handleTimeframeChange(option) {
    setSelectedTimeframe(option.value);
    updateRefreshInterval(option.refreshMs);
  }

  return (
    <section className="dashboard-page" aria-label="Dashboard">
      <StockListSidebar />

      <main className="dashboard-main" aria-label="Stock details area">
        <StockInfoPanel />

        <fieldset className="dashboard-panel dashboard-chart-wrap">
          <legend>Price Chart</legend>

          <div className="dashboard-refresh-controls" role="tablist" aria-label="Chart timeframe">
            {TIMEFRAME_OPTIONS.map((option) => {
              const isActive = option.value === selectedTimeframe;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`dashboard-refresh-button${isActive ? ' active' : ''}`}
                  onClick={() => handleTimeframeChange(option)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="dashboard-chart-surface">
            <IrtVisualizer
              symbol={selectedStock}
              timeframe={selectedTimeframe}
              refreshInterval={activeOption.refreshMs}
            />
          </div>
        </fieldset>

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
