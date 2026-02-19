/**
 * @file stocks.mjs
 * @description Batch stock quote routes with a shared in-memory cache.
 * @module routes/stocks
 */

import express from 'express';
import process from 'node:process';

const router = express.Router();

const CACHE_TTL_MS = 5 * 60 * 1000;

// Educational default set
const DEFAULT_EDUCATIONAL_STOCKS = ['SPY', 'AAPL', 'MSFT', 'NVDA', 'GOOGL'];

const quotesCache = {
  quotes: null,
  symbols: null,
  cachedAt: 0,
  expiresAt: 0
};

function isValidSymbol(symbol) {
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
  // Prefer configured symbols first, then fill the remainder from defaults.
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

function hasFreshCache(symbols, now) {
  return (
    quotesCache.quotes &&
    Array.isArray(quotesCache.symbols) &&
    quotesCache.symbols.join(',') === symbols.join(',') &&
    now < quotesCache.expiresAt
  );
}

async function getOrRefreshQuotesCache() {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return {
      status: 'fatal',
      error: 'FINNHUB_API_KEY is not configured'
    };
  }

  const symbols = getTargetSymbols();
  const now = Date.now();

  if (hasFreshCache(symbols, now)) {
    return {
      status: 'ok',
      symbols,
      quotes: quotesCache.quotes,
      cachedAt: quotesCache.cachedAt,
      expiresAt: quotesCache.expiresAt
    };
  }

  const settled = await Promise.allSettled(
    symbols.map(async (symbol) => {
      const quote = await fetchQuote(symbol, apiKey);
      return [symbol, quote];
    })
  );

  const nextQuotes = {};
  let successCount = 0;

  settled.forEach((result, index) => {
    const symbol = symbols[index];
    if (result.status === 'fulfilled') {
      successCount += 1;
      const [resolvedSymbol, quote] = result.value;
      nextQuotes[resolvedSymbol] = quote;
      return;
    }

    const message = result.reason?.message || 'Unknown quote fetch failure';
    nextQuotes[symbol] = {
      error: true,
      message
    };
  });

  if (successCount === 0) {
    return {
      status: 'fatal',
      error: 'Failed to fetch stock quotes for all tracked symbols'
    };
  }

  const cachedAt = now;
  const expiresAt = now + CACHE_TTL_MS;

  quotesCache.quotes = nextQuotes;
  quotesCache.symbols = symbols;
  quotesCache.cachedAt = cachedAt;
  quotesCache.expiresAt = expiresAt;

  return {
    status: 'ok',
    symbols,
    quotes: nextQuotes,
    cachedAt,
    expiresAt
  };
}

/**
 * GET /quotes
 * Returns cached/batched quote data for tracked educational symbols.
 */
router.get('/quotes', async (_req, res) => {
  try {
    const result = await getOrRefreshQuotesCache();
    if (result.status !== 'ok') {
      return res.status(500).json({
        Error: result.error
      });
    }

    return res.status(200).json({
      symbols: result.symbols,
      quotes: result.quotes,
      cachedAt: result.cachedAt,
      expiresAt: result.expiresAt
    });
  } catch (error) {
    return res.status(500).json({
      Error: error.message
    });
  }
});

/**
 * GET /quote/:symbol
 * Convenience endpoint that reads from the same shared batch cache.
 */
router.get('/quote/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol?.toUpperCase();
    if (!isValidSymbol(symbol)) {
      return res.status(400).json({
        Error: 'Incorrect Stock Symbol'
      });
    }

    const result = await getOrRefreshQuotesCache();
    if (result.status !== 'ok') {
      return res.status(500).json({
        Error: result.error
      });
    }

    if (!result.symbols.includes(symbol)) {
      return res.status(404).json({
        Error: `${symbol} is not in the configured educational stock set`,
        symbols: result.symbols
      });
    }

    const quote = result.quotes[symbol];
    if (quote?.error) {
      return res.status(503).json({
        Error: quote.message,
        symbol,
        cachedAt: result.cachedAt,
        expiresAt: result.expiresAt
      });
    }

    return res.status(200).json({
      symbol,
      quote,
      cachedAt: result.cachedAt,
      expiresAt: result.expiresAt
    });
  } catch (error) {
    return res.status(500).json({
      Error: error.message
    });
  }
});

export default router;
