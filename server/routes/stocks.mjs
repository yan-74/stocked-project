/**
 * @file stocks.mjs
 * @description Batch stock quote routes with a shared in-memory cache.
 * @module routes/stocks
 */

import express from 'express';
import { getOrRefreshQuotesCache, isValidSymbol } from '../services/stocks-cache.mjs';

const router = express.Router();

/**
 * GET /quotes
 * Returns cached/batched quote data for tracked educational symbols.
 */
router.get('/quotes', async (_req, res) => {
  try {
    // Service handles TTL checks + in-flight dedupe + stale fallback behavior.
    const result = await getOrRefreshQuotesCache();
    if (result.status !== 'ok') {
      return res.status(500).json({
        Error: result.error
      });
    }

    return res.status(200).json({
      // Active top-5 symbols after config + fallback merge.
      symbols: result.symbols,
      // Quote snapshot keyed by symbol.
      quotes: result.quotes,
      // Shared rolling history for chart hydration.
      history: result.historyBySymbol || {},
      // True when one or more symbols were served from stale cache.
      isStale: Boolean(result.isStale),
      // Metadata allows frontend/UI to reason about freshness.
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
    // Service marks per-symbol failures with { error, message }.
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
      isStale: Boolean(result.isStale),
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
