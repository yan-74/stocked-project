import process from 'node:process';
import { cache60 } from '../middleware/cache-60.mjs';

const inFlightQuoteRequests = new Map();

function logInfo(message) {
  console.info(`[quote-price] ${message}`);
}

function logWarn(message) {
  console.warn(`[quote-price] ${message}`);
}

function normalizeSymbol(symbol) {
  return String(symbol || '').trim().toUpperCase();
}

/**
 * Fetches a numeric live quote price with shared cache + in-flight dedupe.
 *
 * This intentionally uses a cache key namespace that does not collide with
 * route-response cache entries (e.g. /api/stock/:symbol objects).
 *
 * @param {string} symbol - Stock ticker symbol.
 * @returns {Promise<number>} Positive numeric price.
 * @throws {Error} When API key is missing, request fails, or quote is invalid.
 */
export async function getLiveQuotePrice(symbol) {
  const normalizedSymbol = normalizeSymbol(symbol);
  const cacheKey = `quote-price:${normalizedSymbol}`;
  const cachedPrice = cache60.get(cacheKey);

  if (Number.isFinite(cachedPrice) && cachedPrice > 0) {
    logInfo(`cache hit symbol=${normalizedSymbol} price=${cachedPrice}`);
    return cachedPrice;
  }

  if (cachedPrice !== undefined) {
    logWarn(`cache non-numeric symbol=${normalizedSymbol} type=${typeof cachedPrice}`);
  }

  logInfo(`cache miss symbol=${normalizedSymbol}`);

  const existingRequest = inFlightQuoteRequests.get(cacheKey);
  if (existingRequest) {
    logInfo(`in-flight dedupe symbol=${normalizedSymbol}`);
    return existingRequest;
  }

  const requestPromise = (async () => {
    const apiKey = process.env.FINNHUB_API_KEY;
    if (!apiKey) {
      throw new Error('FINNHUB_API_KEY is not configured');
    }

    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(normalizedSymbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (response.ok === false) {
      throw new Error(`Finnhub API returned status ${response.status}`);
    }

    const quote = await response.json();
    const currentPrice = Number(quote?.c);
    const fallbackPreviousClose = Number(quote?.pc);
    const resolvedPrice = Number.isFinite(currentPrice) && currentPrice > 0
      ? currentPrice
      : fallbackPreviousClose;

    if (!Number.isFinite(resolvedPrice) || resolvedPrice <= 0) {
      throw new Error(`Invalid stock price for ${normalizedSymbol}`);
    }

    cache60.set(cacheKey, resolvedPrice);
    logInfo(`cache set symbol=${normalizedSymbol} price=${resolvedPrice}`);
    return resolvedPrice;
  })();

  inFlightQuoteRequests.set(cacheKey, requestPromise);

  try {
    return await requestPromise;
  } finally {
    inFlightQuoteRequests.delete(cacheKey);
  }
}
