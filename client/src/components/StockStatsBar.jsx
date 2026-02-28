import { useStockData } from '../context/useStockData';
import Skeleton from './common/Skeleton';

const STAT_ITEMS = [
  { key: 'o', label: 'Open' },
  { key: 'h', label: 'High' },
  { key: 'l', label: 'Low' }
];

function formatPrice(value) {
  if (typeof value !== 'number') return '--';
  return `$${value.toFixed(2)}`;
}

export default function StockStatsBar() {
  const { selectedStock, quotesCache, loading } = useStockData();
  const quote = quotesCache[selectedStock];
  const hasQuoteError = Boolean(quote?.error);

  return (
    <div className="stock-stats-section">
      <div className="dashboard-stats-row" aria-label="Stock daily stats">
        {STAT_ITEMS.map((item) => {
          // Reads raw OHLC fields from the currently selected symbol quote.
          const rawValue = quote?.[item.key];
          // Keep card layout stable during load/errors by rendering placeholders.
          const formattedValue = hasQuoteError ? '--' : formatPrice(rawValue);
          const isMissing = formattedValue === '--';

          return (
            <fieldset key={item.key} className="dashboard-panel dashboard-stat-card">
              <legend>{item.label}</legend>
              {loading ? (
                <div className="stock-stats-skeleton-wrap">
                  <Skeleton className="stock-stats-skeleton-value" height={24} width="5.2rem" />
                </div>
              ) : (
                <p className={`stock-stats-value ${isMissing ? 'missing' : ''}`}>{formattedValue}</p>
              )}
            </fieldset>
          );
        })}
      </div>

      {hasQuoteError && (
        <p className="stock-stats-error" role="status">
          {quote.message || 'Daily stock stats are currently unavailable.'}
        </p>
      )}
    </div>
  );
}
