import { useEffect, useState } from 'react';
import IrtVisualizer from '../Visualizers/Irt-Visualizer';
import BuySellForm from '../Trading-Hub/BuySell';
import { useAuth } from '../../auth/useAuth';
import LoginPrompt from '../common/LoginPrompt';
import './Sandbox.css';

const STOCK_OPTIONS = ['AAPL', 'GOOGL', 'MSFT', 'NVDA', 'SPY'];
const TIMEFRAME_OPTIONS = [
  { value: '1m', label: '1 minute' },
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
  const [selectedSymbol, setSelectedSymbol] = useState('GOOGL');
  const [selectedTimeframe, setSelectedTimeframe] = useState('1m');
  const [hoveredSymbol, setHoveredSymbol] = useState(null);
  const [balance, setBalance] = useState(0);
  const [netWorth, setNetWorth] = useState(0);
  const [shareCount, setShareCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(false);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [statsError, setStatsError] = useState(null);
  const [sharesError, setSharesError] = useState(null);
  const { user, isLoggedIn } = useAuth();

  const displaySymbol = hoveredSymbol || selectedSymbol;

  const userId = user?.id || null;

  /**
   * Fetches core account metrics for the signed-in user.
   * Metrics include available balance and overall net worth.
   */
  useEffect(() => {
    if (!userId) {
      setBalance(0);
      setNetWorth(0);
      setStatsError('Sign in to view account stats.');
      return undefined;
    }

    let cancelled = false;

    async function fetchCoreStats() {
      setStatsLoading(true);

      try {
        const [balanceResponse, netWorthResponse] = await Promise.all([
          fetch(`/api/user-info/${encodeURIComponent(userId)}/balance`),
          fetch(`/api/user-info/${encodeURIComponent(userId)}/networth`),
        ]);

        const [balanceJson, netWorthJson] = await Promise.all([
          balanceResponse.json(),
          netWorthResponse.json(),
        ]);

        if (!balanceResponse.ok) {
          throw new Error(balanceJson?.Error || 'Failed to load balance');
        }

        if (!netWorthResponse.ok) {
          throw new Error(netWorthJson?.Error || 'Failed to load net worth');
        }

        if (cancelled) return;
        setBalance(Number(balanceJson.balance) || 0);
        setNetWorth(Number(netWorthJson.net_worth) || 0);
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
  }, [userId]);

  /**
   * Fetches owned share count for the currently displayed symbol.
   * The symbol follows hover state first, then selected trade symbol.
   */
  useEffect(() => {
    if (!userId) {
      setShareCount(0);
      setSharesError('Sign in to view owned shares.');
      return undefined;
    }

    let cancelled = false;

    async function fetchShares() {
      setSharesLoading(true);

      try {
        const response = await fetch(
          `/api/user-info/${encodeURIComponent(userId)}/shares/${encodeURIComponent(displaySymbol)}`
        );
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.Error || 'Failed to load shares');
        }

        if (cancelled) return;
        setShareCount(Number(payload.shares) || 0);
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

    const onTradeComplete = () => {
      fetchShares();
    };
    window.addEventListener('sandbox-trade-complete', onTradeComplete);

    return () => {
      cancelled = true;
      window.removeEventListener('sandbox-trade-complete', onTradeComplete);
    };
  }, [displaySymbol, userId]);

  return (
    <section className="sandbox-page">
      {!isLoggedIn && <LoginPrompt pageName="Sandbox" />}
      <div className="sandbox-card">
        <header className="sandbox-top-row">
          <div className="sandbox-title-wrap">
            <h1 className="sandbox-title">Sandbox</h1>
            <p className="sandbox-subtitle">
              Practice buy and sell decisions with virtual funds, switch between chart timeframes,
              and track your account balance, net worth, and symbol holdings in real time before
              placing a trade.
            </p>
          </div>

          <aside className="sandbox-account-panel" aria-label="Account overview">
            <h2 className="sandbox-account-title">Account</h2>
            <p className="sandbox-account-item">
              <span>Net worth</span>
              <strong>{statsLoading ? 'Loading...' : currencyFormatter.format(netWorth)}</strong>
            </p>
            <p className="sandbox-account-item">
              <span>Balance</span>
              <strong>{statsLoading ? 'Loading...' : currencyFormatter.format(balance)}</strong>
            </p>
            <p className="sandbox-account-item">
              <span>{displaySymbol} shares</span>
              <strong>{sharesLoading ? 'Loading...' : sharesFormatter.format(shareCount)}</strong>
            </p>
            {(statsError || sharesError) && (
              <p className="sandbox-account-error">{statsError || sharesError}</p>
            )}
          </aside>
        </header>

        <div className="sandbox-stock-toggle" role="tablist" aria-label="Stock symbols">
          {STOCK_OPTIONS.map((symbol) => {
            const isActive = symbol === selectedSymbol;
            return (
              <button
                key={symbol}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`sandbox-stock-button${isActive ? ' active' : ''}`}
                onClick={() => setSelectedSymbol(symbol)}
                onMouseEnter={() => setHoveredSymbol(symbol)}
                onMouseLeave={() => setHoveredSymbol(null)}
              >
                {symbol}
              </button>
            );
          })}
        </div>

        <p className="sandbox-selected-stock">
          Trading: {selectedSymbol}
          {hoveredSymbol ? ` • Hovering: ${hoveredSymbol}` : ''}
        </p>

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
          <IrtVisualizer symbol={selectedSymbol} timeframe={selectedTimeframe} />
        </div>
        <div className="sandbox-trade-wrap">
          <BuySellForm symbol={selectedSymbol} />
        </div>
      </div>
    </section>
  );
}

export default Sandbox;
