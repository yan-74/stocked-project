import process from 'node:process';

// Cache TTL aligned with dashboard auto-refresh interval.
const CACHE_TTL_MS = 5 * 60 * 1000;
// Rolling chart history retention used by frontend chart hydration.
const HISTORY_RETENTION_SECONDS = 24 * 60 * 60;
// 24h window sampled at one point per 5 minutes.
const MAX_HISTORY_POINTS = Math.ceil(HISTORY_RETENTION_SECONDS / (5 * 60));
export const STOCKS_REFRESH_INTERVAL_MS = CACHE_TTL_MS;

const DEFAULT_EDUCATIONAL_STOCKS = ['SPY', 'AAPL', 'MSFT', 'NVDA', 'GOOGL'];

// Singleton in-memory state shared by all requests in the same Node process.
const quotesCacheState = {
  quotes: null,
  symbols: null,
  cachedAt: 0,
  expiresAt: 0,
  historyBySymbol: {}
};
// Guards refresh concurrency: all callers await the same in-flight refresh promise.
let refreshInFlightPromise = null;

export function isValidSymbol(symbol) {
  return typeof symbol === 'string' && /^[A-Z]{1,5}$/.test(symbol);
}

function getTargetSymbols() {
  const configured = process.env.EDUCATIONAL_STOCK_SYMBOLS;
  if (!configured) {
    return DEFAULT_EDUCATIONAL_STOCKS;
  }

  const parsed = configured
    .split(',')
    .map((symbol) => symbol.trim().toUpperCase())
    .filter((symbol) => isValidSymbol(symbol));

  const uniqueConfigured = [...new Set(parsed)];
  if (uniqueConfigured.length === 0) {
    return DEFAULT_EDUCATIONAL_STOCKS;
  }

  // Keep this endpoint predictable for Sprint 1: always exactly top 5 symbols.
  const merged = [...new Set([...uniqueConfigured, ...DEFAULT_EDUCATIONAL_STOCKS])];
  return merged.slice(0, 5);
}

async function fetchQuote(symbol, apiKey) {
  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Finnhub API returned status ${response.status} for ${symbol}`);
  }

  const data = await response.json();
  return {
    c: data.c ?? null,
    d: data.d ?? null,
    dp: data.dp ?? null,
    h: data.h ?? null,
    l: data.l ?? null,
    o: data.o ?? null,
    pc: data.pc ?? null,
    t: data.t ?? null
  };
}

function hasFreshCache(symbols, nowMs) {
  // Cache is only considered fresh when symbol set matches exactly.
  // Changing configured symbols should force a refresh even before TTL expiry.
  return (
    quotesCacheState.quotes &&
    Array.isArray(quotesCacheState.symbols) &&
    quotesCacheState.symbols.join(',') === symbols.join(',') &&
    nowMs < quotesCacheState.expiresAt
  );
}

function appendQuoteToHistory(symbol, quote) {
  if (!quote || quote.error || typeof quote.c !== 'number') {
    return;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const sourceSec = typeof quote.t === 'number' && Number.isFinite(quote.t)
    ? quote.t
    : nowSec;
  const bucketSec = Math.floor(sourceSec / 60) * 60;

  const history = quotesCacheState.historyBySymbol[symbol] || [];
  const lastPoint = history[history.length - 1];
  const nextPoint = { time: bucketSec, value: quote.c };

  // Ignore out-of-order ticks to keep history monotonic.
  if (lastPoint && nextPoint.time < lastPoint.time) {
    return;
  }

  let updatedHistory;
  if (lastPoint && lastPoint.time === nextPoint.time) {
    updatedHistory = [...history.slice(0, -1), nextPoint];
  } else {
    updatedHistory = [...history, nextPoint];
  }

  const cutoffSec = bucketSec - HISTORY_RETENTION_SECONDS;
  quotesCacheState.historyBySymbol[symbol] = updatedHistory
    .filter((point) => point.time >= cutoffSec)
    .slice(-MAX_HISTORY_POINTS);
}

function updateHistoryFromQuotes(quotesBySymbol) {
  Object.entries(quotesBySymbol).forEach(([symbol, quote]) => {
    appendQuoteToHistory(symbol, quote);
  });
}

// Route responses should not expose mutable references to cache internals.
function cloneHistoryBySymbol() {
  return Object.fromEntries(
    Object.entries(quotesCacheState.historyBySymbol).map(([symbol, points]) => [
      symbol,
      [...points]
    ])
  );
}

function buildSuccessResponse(symbols, quotes, { isStale = false } = {}) {
  return {
    status: 'ok',
    symbols,
    quotes,
    isStale,
    cachedAt: quotesCacheState.cachedAt,
    expiresAt: quotesCacheState.expiresAt,
    historyBySymbol: cloneHistoryBySymbol()
  };
}

function buildFatalResponse(errorMessage) {
  return {
    status: 'fatal',
    error: errorMessage
  };
}

async function refreshQuotesCache({ force = false } = {}) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return buildFatalResponse('FINNHUB_API_KEY is not configured');
  }

  const symbols = getTargetSymbols();
  const nowMs = Date.now();
  if (!force && hasFreshCache(symbols, nowMs)) {
    return buildSuccessResponse(symbols, quotesCacheState.quotes, { isStale: false });
  }

  // If a refresh is already running, all callers share its result.
  if (refreshInFlightPromise) {
    return refreshInFlightPromise;
  }

  refreshInFlightPromise = (async () => {
    const settled = await Promise.allSettled(
      symbols.map(async (symbol) => {
        const quote = await fetchQuote(symbol, apiKey);
        return [symbol, quote];
      })
    );

    const nextQuotes = {};
    let freshSuccessCount = 0;
    let staleFallbackCount = 0;

    settled.forEach((result, index) => {
      const symbol = symbols[index];
      if (result.status === 'fulfilled') {
        freshSuccessCount += 1;
        const [resolvedSymbol, quote] = result.value;
        nextQuotes[resolvedSymbol] = quote;
        return;
      }

      const message = result.reason?.message || 'Unknown quote fetch failure';
      const cachedQuote = quotesCacheState.quotes?.[symbol];
      // Graceful degradation: keep serving last known good quote if available.
      if (cachedQuote && !cachedQuote.error) {
        staleFallbackCount += 1;
        nextQuotes[symbol] = cachedQuote;
        return;
      }

      nextQuotes[symbol] = {
        error: true,
        message
      };
    });

    if (freshSuccessCount + staleFallbackCount === 0) {
      return buildFatalResponse('Failed to fetch stock quotes for all tracked symbols');
    }

    const refreshedAtMs = Date.now();
    // Mark result stale when any symbol had to reuse cached fallback.
    const isStale = staleFallbackCount > 0;
    quotesCacheState.quotes = nextQuotes;
    quotesCacheState.symbols = symbols;
    quotesCacheState.cachedAt = refreshedAtMs;
    quotesCacheState.expiresAt = refreshedAtMs + CACHE_TTL_MS;
    updateHistoryFromQuotes(nextQuotes);

    return buildSuccessResponse(symbols, nextQuotes, { isStale });
  })();

  try {
    return await refreshInFlightPromise;
  } finally {
    // Always clear in-flight lock, including failure paths.
    refreshInFlightPromise = null;
  }
}

export async function getOrRefreshQuotesCache() {
  return refreshQuotesCache();
}

export async function forceRefreshQuotesCache() {
  return refreshQuotesCache({ force: true });
}

export function __resetStocksCacheForTests() {
  quotesCacheState.quotes = null;
  quotesCacheState.symbols = null;
  quotesCacheState.cachedAt = 0;
  quotesCacheState.expiresAt = 0;
  quotesCacheState.historyBySymbol = {};
  refreshInFlightPromise = null;
}
