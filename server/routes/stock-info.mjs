/**
 * @file stock-info.mjs
 * @description Express router for fetching real-time stock quotes from Finnhub API.
 * @module routes/stock-info
 */

import express from 'express';
import process from 'node:process';
import cacheMiddleware, { cache60 } from '../middleware/cache-60.mjs';
import supabase from '../config/supabase.mjs';

const router = express.Router();
const inFlightQuoteRequests = new Map();

async function fetchQuotePrice(symbol) {
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  const cacheKey = `/api/stock/${normalizedSymbol}`;
  const cachedQuote = cache60.get(cacheKey);

  if (cachedQuote !== undefined) {
    return cachedQuote;
  }

  const existingRequest = inFlightQuoteRequests.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const requestPromise = (async () => {
    const apiKey = process.env.FINNHUB_API_KEY;
    if (!apiKey) {
      throw new Error('FINNHUB_API_KEY is not configured');
    }

    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(normalizedSymbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Finnhub API returned status ${response.status}`);
    }

    const data = await response.json();
    const currentPrice = Number(data?.c);

    if (!Number.isFinite(currentPrice)) {
      throw new Error(`Invalid stock price for ${normalizedSymbol}`);
    }

    cache60.set(cacheKey, currentPrice);

    return currentPrice;
  })();

  inFlightQuoteRequests.set(cacheKey, requestPromise);

  try {
    return await requestPromise;
  } finally {
    inFlightQuoteRequests.delete(cacheKey);
  }
}

/**
 * POST /portfolio-valuations/:userId/refresh
 * Updates portfolios.last_valuation for each user holding and profiles.last_valuation total.
 */
router.post('/portfolio-valuations/:userId/refresh', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ Error: 'Missing userId parameter' });
    }

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profileData) {
      return res.status(404).json({ Error: 'User not found' });
    }

    const { data: portfolioRows, error: portfolioError } = await supabase
      .from('portfolios')
      .select('id, stock_symbol, quantity')
      .eq('user_id', userId);

    if (portfolioError) throw portfolioError;

    const rows = portfolioRows || [];
    let totalValuation = 0;

    await Promise.all(
      rows.map(async (row) => {
        const shares = Number(row.quantity) || 0;
        const currentPrice = await fetchQuotePrice(row.stock_symbol);
        const rowValuation = shares * currentPrice;
        totalValuation += rowValuation;

        const { error: updatePortfolioError } = await supabase
          .from('portfolios')
          .update({ last_valuation: rowValuation })
          .eq('id', row.id)
          .eq('user_id', userId);

        if (updatePortfolioError) throw updatePortfolioError;
      })
    );

    const { data: updatedProfile, error: updateProfileError } = await supabase
      .from('profiles')
      .update({ last_valuation: totalValuation })
      .eq('id', userId)
      .select('last_valuation')
      .maybeSingle();

    if (updateProfileError) throw updateProfileError;
    if (!updatedProfile) {
      return res.status(404).json({ Error: 'User not found' });
    }

    return res.status(200).json({
      user_id: userId,
      holdings_updated: rows.length,
      last_valuation: Number(updatedProfile.last_valuation) || 0,
    });
  } catch (error) {
    return res.status(500).json({ Error: error.message });
  }
});

/**
 * GET /:symbol
 * Fetches real-time quote for a given stock symbol from Finnhub API.
 * @param {string} symbol - Stock ticker symbol (1-5 chars)
 * @returns {object} 200 - Finnhub quote data
 * @returns {object} 404 - Incorrect Stock Symbol
 * @returns {object} 500 - Internal server error
 */
router.get('/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const apiKey = process.env.FINNHUB_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        Error: 'FINNHUB_API_KEY is not configured'
      });
    }

    if(symbol.length < 1 || symbol.length > 5) {
      return res.status(400).json({
        Error: 'Incorrect Stock Symbol'
      });
    }

    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      return res.status(response.status).json({
        Error: `Finnhub API returned status ${response.status}`
      });
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch  (error) {
    return res.status(500).json({
      Error: error.message
    });
  }
});

export default router;
