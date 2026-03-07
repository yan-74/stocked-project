import { useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { useStockData } from '../context/useStockData';
import { NavLink } from "react-router-dom";
import Skeleton from './common/Skeleton';


// Formatting helpers are kept local because this component controls
// how missing/partial quote states should read to users.
function formatPrice(price) {
  if (typeof price !== 'number') return '--';
  return `$${price.toFixed(2)}`;
}

function formatSigned(value) {
  if (typeof value !== 'number') return '--';
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
}

function formatChange(quote) {
  if (!quote || quote.error) return '--';

  const dollarPart = formatSigned(quote.d);
  const percentPart = `${formatSigned(quote.dp)}%`;

  if (dollarPart === '--' && percentPart === '--%') return '--';
  return `${dollarPart} (${percentPart})`;
}

function getChangeClass(quote) {
  if (!quote || quote.error || typeof quote.d !== 'number') return 'neutral';
  return quote.d >= 0 ? 'positive' : 'negative';
}

export default function StockInfoPanel() {
  const {
    selectedStock,
    stockList,
    quotesCache,
    loading,
    watchlistLoading,
    watchlistError,
    isWatchlisted,
    toggleWatchlistSymbol
  } = useStockData();
  const { isLoggedIn } = useAuth();
  const [bookmarkPending, setBookmarkPending] = useState(false);

  // Fallback object protects render path if stock metadata is temporarily missing.
  const stock =
    stockList.find((item) => item.ticker === selectedStock) || {
      ticker: selectedStock,
      name: selectedStock
    };
  const quote = quotesCache[selectedStock];
  const isBookmarked = isWatchlisted(selectedStock);
  // Quote is looked up from context cache populated by the batch endpoint.
  const hasValidQuote = Boolean(quote) && !quote.error && typeof quote.c === 'number';
  const isQuoteError = Boolean(quote?.error);
  const showMissingDataHelper = !loading && !hasValidQuote && !isQuoteError;

  async function handleBookmarkToggle() {
    if (!isLoggedIn || bookmarkPending || watchlistLoading) return;
    setBookmarkPending(true);
    try {
      await toggleWatchlistSymbol(selectedStock);
    } finally {
      setBookmarkPending(false);
    }
  }

  return (
    <fieldset className="dashboard-panel stock-info-panel" aria-label="Stock Info Panel">
      <legend>{isLoggedIn ? 'Stock Info + Actions' : 'Stock Info'}</legend>

      <div className="stock-info-header">
        <div className="stock-info-meta">
          {loading ? (
            <>
              <Skeleton className="stock-info-skeleton-ticker" height={26} width="4.6rem" />
              <Skeleton className="stock-info-skeleton-name" height={12} width="7.5rem" />
            </>
          ) : (
            <>
              <strong className="stock-info-ticker">{stock.ticker}</strong>
              <span className="stock-info-name">{stock.name}</span>
            </>
          )}
        </div>
        <div className="stock-info-quote" aria-live="polite">
          {loading ? (
            <>
              <Skeleton className="stock-info-skeleton-price" height={28} width="6.4rem" />
              <Skeleton className="stock-info-skeleton-change" height={20} width="6.1rem" rounded="999px" />
            </>
          ) : (
            <>
              <p className={`stock-info-price ${getChangeClass(quote) === 'positive' ? 'glow-green' : getChangeClass(quote) === 'negative' ? 'glow-red' : ''}`}>
                {formatPrice(quote?.c)}
              </p>
              <p className={`stock-info-change dashboard-change ${getChangeClass(quote)}`}>
                {formatChange(quote)}
              </p>
            </>
          )}
        </div>
      </div>

      {showMissingDataHelper && <p className="stock-info-helper">Data unavailable. Values shown as --.</p>}

      {isLoggedIn && (
        <div className="stock-info-actions">
          {loading ? (
            <>
              <Skeleton className="stock-info-skeleton-bookmark" height={30} width="7.2rem" />
              <Skeleton className="stock-info-skeleton-trade" height={32} width="8.2rem" rounded="0.42rem" />
            </>
          ) : (
            <>
              <button
                type="button"
                className={`stock-info-bookmark-button ${isBookmarked ? 'active' : ''}`}
                aria-pressed={isBookmarked}
                onClick={handleBookmarkToggle}
                disabled={bookmarkPending || watchlistLoading}
              >
                <span aria-hidden="true">{isBookmarked ? '★' : '☆'}</span>{' '}
                {isBookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>
              <button type="button" className="stock-info-trade-button">
                {/* Navigation is declarative so this button remains test-friendly. */}
                <NavLink to={`/sandbox`}>
                  Practice Trade
                </NavLink>
              </button>
            </>
          )}
        </div>
      )}

      {isQuoteError && (
        <p className="stock-info-error" role="status">
          {quote.message || 'Quote data is currently unavailable.'}
        </p>
      )}

      {isLoggedIn && watchlistError && (
        <p className="stock-info-error" role="status">
          {watchlistError}
        </p>
      )}
    </fieldset>
  );
}
