import { useEffect, useState } from "react";
import { useAuth } from "../../auth/useAuth";
import Skeleton from "../common/Skeleton";
import PortfolioValuationChart from "../Visualizers/PortfolioValuationChart";
import "./Portfolio.css";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatPercent(value) {
  return `${(Number(value) || 0).toFixed(2)}%`;
}

function formatSignedCurrency(value) {
  const amount = Number(value) || 0;
  const sign = amount >= 0 ? "+" : "";
  return `${sign}${formatCurrency(amount)}`;
}

async function fetchJson(url, extraHeaders = {}) {
  const response = await fetch(url, { headers: extraHeaders });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload?.Error || "Failed to load portfolio data");
  }

  return payload;
}

function Portfolio() {
  const { user, isLoggedIn, session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [historyBucket, setHistoryBucket] = useState("month");
  const [summary, setSummary] = useState({ totalValue: 0, cashBalance: 0, lastValuation: null, startingCapital: 100000 });
  const [holdings, setHoldings] = useState([]);
  const [valuationHistory, setValuationHistory] = useState([]);

  useEffect(() => {
    if (!isLoggedIn || !user?.id) {
      setLoading(false);
      setHistoryLoading(false);
      setError("");
      setHistoryError("");
      setHoldings([]);
      setValuationHistory([]);
      return;
    }

    let isActive = true;

    const loadPortfolio = async () => {
      try {
        setLoading(true);
        setError("");
        setHistoryError("");

        const authHeaders = session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {};

        const [balanceData, networthData, holdingsData, lastValuationData] = await Promise.all([
          fetchJson(`/api/user-info/${encodeURIComponent(user.id)}/balance`, authHeaders),
          fetchJson(`/api/user-info/${encodeURIComponent(user.id)}/networth`, authHeaders),
          fetchJson(`/api/user-info/${encodeURIComponent(user.id)}/holdings`, authHeaders),
          fetchJson(`/api/user-info/${encodeURIComponent(user.id)}/last-valuation`, authHeaders),
        ]);

        if (!isActive) return;

        setSummary({
          totalValue: Number(networthData?.net_worth) || 0,
          cashBalance: Number(balanceData?.balance) || 0,
          startingCapital: Number(balanceData?.starting_capital) || 100000,
          lastValuation:
            lastValuationData?.last_valuation == null
              ? null
              : Number(lastValuationData.last_valuation),
        });
        setHoldings(Array.isArray(holdingsData?.holdings) ? holdingsData.holdings : []);
      } catch (loadError) {
        if (!isActive) return;
        setError(loadError?.message || "Unable to load portfolio");
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    loadPortfolio();

    return () => {
      isActive = false;
    };
  }, [isLoggedIn, user?.id, session?.access_token]);

  useEffect(() => {
    if (!isLoggedIn || !user?.id) {
      setHistoryLoading(false);
      setHistoryError("");
      setValuationHistory([]);
      return;
    }

    let isActive = true;

    const loadHistory = async () => {
      try {
        setHistoryLoading(true);
        setHistoryError("");

        const authHeaders = session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {};

        const historyData = await fetchJson(
          `/api/user-info/${encodeURIComponent(user.id)}/valuation-history?months=6&bucket=${encodeURIComponent(historyBucket)}`,
          authHeaders,
        );

        if (!isActive) return;
        setValuationHistory(Array.isArray(historyData?.points) ? historyData.points : []);
      } catch (historyLoadError) {
        if (!isActive) return;
        setValuationHistory([]);
        setHistoryError(historyLoadError?.message || "Unable to load valuation history");
      } finally {
        if (isActive) {
          setHistoryLoading(false);
        }
      }
    };

    loadHistory();

    return () => {
      isActive = false;
    };
  }, [isLoggedIn, user?.id, session?.access_token, historyBucket]);

  const currentHoldingsValuation = holdings.reduce(
    (sum, holding) => sum + (Number(holding.total_valuation) || 0),
    0,
  );

  const baselineValuation = summary.lastValuation == null ? 0 : Number(summary.lastValuation);
  const gainSinceLastLogin = currentHoldingsValuation - baselineValuation;
  const holdingsWithMetrics = holdings.map((holding) => {
    const rowTotal = Number(holding.total_valuation) || 0;
    const rowPercent = currentHoldingsValuation > 0 ? (rowTotal / currentHoldingsValuation) * 100 : 0;

    return {
      ...holding,
      rowTotal,
      rowPercent,
    };
  });
  const portfolioSkeletonRows = Array.from({ length: 4 }, (_, index) => index);

  return (
    <div className="portfolio-page">
      <div className="portfolio-shell">
        <header className="portfolio-header">
          <h1 className="portfolio-title">My Portfolio</h1>
          <p className="portfolio-subtitle">Track your practice trading performance</p>
        </header>

        {!isLoggedIn ? (
          <section className="portfolio-empty-state">
            <p>Log in to view your portfolio.</p>
          </section>
        ) : (
          <>
            <section className="portfolio-summary-grid">
              <article className="portfolio-summary-card">
                <p className="portfolio-summary-label">Total Value</p>
                {loading ? (
                  <Skeleton className="portfolio-summary-skeleton-value" height={30} width="8.8rem" />
                ) : (
                  <p className="portfolio-summary-value">{formatCurrency(summary.totalValue)}</p>
                )}
              </article>

              <article className="portfolio-summary-card">
                <p className="portfolio-summary-label">Cash Balance</p>
                {loading ? (
                  <Skeleton className="portfolio-summary-skeleton-value" height={30} width="8.2rem" />
                ) : (
                  <p className="portfolio-summary-value">{formatCurrency(summary.cashBalance)}</p>
                )}
                <p className="portfolio-summary-note">Available to trade</p>
              </article>
            </section>

            <section className="portfolio-gain-card" aria-label="Gain since last login">
              <p className="portfolio-summary-label">Gain Since Last Login</p>
              {loading ? (
                <Skeleton className="portfolio-gain-skeleton-value" height={28} width="10rem" />
              ) : (
                <p className={`portfolio-gain-value ${gainSinceLastLogin >= 0 ? "positive" : "negative"}`}>
                  {gainSinceLastLogin >= 0 ? "+" : ""}
                  {formatCurrency(gainSinceLastLogin)}
                </p>
              )}
              <p className="portfolio-summary-note">
                Compared to saved valuation {formatCurrency(baselineValuation)}
              </p>
            </section>

            <PortfolioValuationChart
              points={valuationHistory}
              loading={historyLoading}
              error={historyError}
              startingCapital={summary.startingCapital}
              bucket={historyBucket}
              onBucketChange={setHistoryBucket}
            />

            <section className="portfolio-holdings-card">
              <h2 className="portfolio-holdings-title">Holdings</h2>

              <div className="portfolio-table-wrap">
                <table className="portfolio-table" aria-label="Portfolio holdings">
                  <thead>
                    <tr>
                      <th scope="col">Symbol</th>
                      <th scope="col">Shares</th>
                      <th scope="col">Current Price</th>
                      <th scope="col">Total Valuation</th>
                      <th scope="col">Portfolio %</th>
                      <th scope="col">Gain/Loss</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <>
                        {portfolioSkeletonRows.map((rowIndex) => (
                          <tr key={`portfolio-skeleton-${rowIndex}`} className="portfolio-row-skeleton">
                            <td data-label="Symbol"><Skeleton height={14} width="3.2rem" /></td>
                            <td data-label="Shares"><Skeleton height={14} width="2.4rem" /></td>
                            <td data-label="Current Price"><Skeleton height={14} width="5.8rem" /></td>
                            <td data-label="Total Valuation"><Skeleton height={14} width="6.7rem" /></td>
                            <td data-label="Portfolio %"><Skeleton height={14} width="4.1rem" /></td>
                            <td data-label="Gain/Loss"><Skeleton height={14} width="8.6rem" /></td>
                          </tr>
                        ))}
                      </>
                    )}

                    {!loading && error && (
                      <tr>
                        <td colSpan={6} className="portfolio-table-message portfolio-table-error">{error}</td>
                      </tr>
                    )}

                    {!loading && !error && holdings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="portfolio-table-message">No holdings yet.</td>
                      </tr>
                    )}

                    {!loading && !error && holdingsWithMetrics.map((holding) => (
                      <tr key={holding.symbol}>
                        <td data-label="Symbol" className="portfolio-cell-symbol">{holding.symbol}</td>
                        <td data-label="Shares">{Number(holding.shares) || 0}</td>
                        <td data-label="Current Price">{formatCurrency(holding.current_price)}</td>
                        <td data-label="Total Valuation">{formatCurrency(holding.rowTotal)}</td>
                        <td data-label="Portfolio %">{formatPercent(holding.rowPercent)}</td>
                        <td data-label="Gain/Loss" className={holding.gain_loss >= 0 ? "portfolio-cell-gain positive" : "portfolio-cell-gain negative"}>
                          {formatSignedCurrency(holding.gain_loss)} ({formatPercent(holding.gain_loss_percent)})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default Portfolio;
