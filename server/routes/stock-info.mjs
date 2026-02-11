/**
 * @file stock-info.mjs
 * @description Express router for fetching real-time stock quotes from Finnhub API.
 * @module routes/stock-info
 */

import express from 'express';
import process from 'node:process';
import cacheMiddleware from '../middleware/cache-60.mjs';

const router = express.Router();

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
