import { useEffect, useState } from 'react';
import IrtVisualizer from '../Visualizers/Irt-Visualizer';
import StockListSidebar from '../StockListSidebar';
import BuySellForm from '../Trading-Hub/BuySell';
import { useAuth } from '../../auth/useAuth';
import { useStockData } from '../../context/useStockData';
import LoginPrompt from '../common/LoginPrompt';
import Skeleton from '../common/Skeleton';
import './Dashboard.css';
import './Sandbox.css';

const TIMEFRAME_OPTIONS = [
  { value: '1m', label: '1 minute' },
  { value: '5m', label: '5 minutes' },
  { value: '15m', label: '15 minutes' },
  { value: '30m', label: '30 minutes' },
  { value: '1h', label: '1 hour' },
  { value: '1d', label: '1 day' }
];

const currencyFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 2,
});

const sharesFormatter = new Intl.NumberFormat('en-CA', {
  maximumFractionDigits: 4,
});

/**
 * Sandbox trading page.
 * Renders stock selection, account overview stats, live chart, and buy/sell actions.
 *
 * @returns {JSX.Element} Sandbox page UI.
 */
function Sandbox() {
  const [selectedTimeframe, setSelectedTimeframe] = useState('1m');
  const [balance, setBalance] = useState(0);
  const [shareCount, setShareCount] = useState(0);
  const [costBasis, setCostBasis] = useState(0);
  const [statsLoading, setStatsLoading] = useState(false);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [statsError, setStatsError] = useState(null);
  const [sharesError, setSharesError] = useState(null);
  const { user, isLoggedIn, session } = useAuth();
  const { selectedStock, quotesCache, fetchBatchQuotes } = useStockData();

  const quote = quotesCache[selectedStock];
  const currentPrice = typeof quote?.c === 'number' ? quote.c : 0;
  const changeValue = typeof quote?.d === 'number' ? quote.d : null;
  const changePercent = typeof quote?.dp === 'number' ? quote.dp : null;
  const changeClass = changeValue == null ? 'neutral' : changeValue >= 0 ? 'positive' : 'negative';

  const userId = user?.id || null;

  /**
   * Fetches core account metrics for the signed-in user.
   * Metrics include available balance and overall net worth.
   */
  useEffect(() => {
    if (!userId) {
      setBalance(0);
      setStatsError('Sign in to view account stats.');
      return undefined;
    }

    let cancelled = false;

    async function fetchCoreStats() {
      setStatsLoading(true);

      try {
        const token = session?.access_token;
        const balanceResponse = await fetch(
          `/api/user-info/${encodeURIComponent(userId)}/balance`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
        const balanceJson = await balanceResponse.json();

        if (!balanceResponse.ok) {
          throw new Error(balanceJson?.Error || 'Failed to load balance');
        }

        if (cancelled) return;
        setBalance(Number(balanceJson.balance) || 0);
        setStatsError(null);
      } catch (error) {
        if (!cancelled) {
          setStatsError(error.message || 'Unable to load account stats');
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false);
        }
      }
    }

    fetchCoreStats();

    const interval = setInterval(fetchCoreStats, 30000);
    const onTradeComplete = () => {
      fetchCoreStats();
    };
    window.addEventListener('sandbox-trade-complete', onTradeComplete);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('sandbox-trade-complete', onTradeComplete);
    };
  }, [userId, session?.access_token]);

  useEffect(() => {
    if (!userId) {
      setShareCount(0);
      setCostBasis(0);
      setSharesError('Sign in to view owned shares.');
      return undefined;
    }

    let cancelled = false;

    async function fetchShares() {
      setSharesLoading(true);

      try {
        const token = session?.access_token;
        const response = await fetch(
          `/api/user-info/${encodeURIComponent(userId)}/shares/${encodeURIComponent(selectedStock)}`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.Error || 'Failed to load shares');
        }

        if (cancelled) return;
        setShareCount(Number(payload.shares) || 0);
        setCostBasis(Number(payload.last_valuation) || 0);
        setSharesError(null);
      } catch (error) {
        if (!cancelled) {
          setSharesError(error.message || 'Unable to load shares');
        }
      } finally {
        if (!cancelled) {
          setSharesLoading(false);
        }
      }
    }

    fetchShares();

    const interval = setInterval(fetchShares, 30000);
    const onTradeComplete = () => {
      fetchShares();
    };
    window.addEventListener('sandbox-trade-complete', onTradeComplete);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('sandbox-trade-complete', onTradeComplete);
    };
  }, [selectedStock, userId, session?.access_token]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchBatchQuotes({ background: true });
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchBatchQuotes]);

  return (
    <section className="sandbox-page">
      {!isLoggedIn && <LoginPrompt pageName="Sandbox" />}
      <StockListSidebar />

      <div className="sandbox-main">
        <header className="sandbox-main-header">
          <div className="sandbox-title-wrap">
            <h1 className="sandbox-title">Practice Trading</h1>
            <p className="sandbox-subtitle">Trade with virtual funds, monitor live movement, and place risk-free practice orders.</p>
          </div>

          <div className="sandbox-cash-wrap" aria-label="Cash balance">
            <span className="sandbox-cash-label">Cash Balance</span>
            {statsLoading ? (
              <Skeleton className="sandbox-cash-skeleton" height={30} width="8.8rem" />
            ) : (
              <strong className="sandbox-cash-value">{currencyFormatter.format(balance)}</strong>
            )}
            {statsError && <span className="sandbox-cash-error">{statsError}</span>}
          </div>
        </header>

        <div className="sandbox-content-grid">
          <div className="sandbox-card sandbox-chart-card">
            <div className="sandbox-selected-stock">{selectedStock}</div>
            <div className="sandbox-price-row">
              <p className="sandbox-live-price">{currentPrice ? `$${currentPrice.toFixed(2)}` : '--'}</p>
              <p className={`sandbox-live-change ${changeClass}`}>
                {changeValue == null || changePercent == null
                  ? '--'
                  : `${changeValue >= 0 ? '+' : ''}${changeValue.toFixed(2)} (${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%)`}
              </p>
            </div>

            <div className="sandbox-timeframe-toggle" role="tablist" aria-label="Chart timeframe">
              {TIMEFRAME_OPTIONS.map((option) => {
                const isActive = option.value === selectedTimeframe;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`sandbox-timeframe-button${isActive ? ' active' : ''}`}
                    onClick={() => setSelectedTimeframe(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="sandbox-chart-wrap">
              <IrtVisualizer symbol={selectedStock} timeframe={selectedTimeframe} />
            </div>
          </div>

          <aside className="sandbox-card sandbox-order-card">
            <div className="sandbox-stats-row">
              <div className="sandbox-stat-pill">
                <span className="sandbox-stat-label">Shares</span>
                {sharesLoading
                  ? <Skeleton height={22} width="3.5rem" />
                  : <span className="sandbox-stat-value accent">{sharesFormatter.format(shareCount)}</span>}
              </div>
              <div className="sandbox-stat-pill">
                <span className="sandbox-stat-label">Share Value</span>
                {sharesLoading
                  ? <Skeleton height={22} width="4.5rem" />
                  : <span className="sandbox-stat-value accent">{currencyFormatter.format(shareCount * currentPrice)}</span>}
              </div>
              <div className="sandbox-stat-pill">
                <span className="sandbox-stat-label">Gain / Loss</span>
                {sharesLoading
                  ? <Skeleton height={22} width="5rem" />
                  : (() => {
                      const marketValue = shareCount * currentPrice;
                      const gainLoss = marketValue - costBasis;
                      const gainPct = costBasis > 0 ? (gainLoss / costBasis) * 100 : 0;
                      const sign = gainLoss >= 0 ? '+' : '';
                      const cls = gainLoss === 0 ? 'neutral' : gainLoss > 0 ? 'positive' : 'negative';
                      return (
                        <span className={`sandbox-stat-value ${cls}`}>
                          {sign}{currencyFormatter.format(gainLoss)} ({sign}{gainPct.toFixed(2)}%)
                        </span>
                      );
                    })()}
              </div>
            </div>
            {sharesError && <p className="sandbox-held-shares-error">{sharesError}</p>}
            <h2 className="sandbox-order-title">Place Order</h2>
            <BuySellForm
              symbol={selectedStock}
              pricePerShare={currentPrice}
              sharesFormatter={sharesFormatter}
              heldShares={shareCount}
              availableBalance={balance}
            />
          </aside>
        </div>
      </div>
    </section>
  );
}

export default Sandbox;
