import express  from 'express';
import process from 'node:process';
import cacheMiddleware from '../middleware/cache-60.mjs';

const router = express.Router();
process.loadEnvFile('../.env');


router.get('/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const apiKey = process.env.FINNHUB_API_KEY;
    const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`;

    console.log(url)
    if(symbol.length < 1 || symbol.length > 5) {
      return res.status(404).json({
        Error: 'Incorrect Stock Symbol'
      });
    } else {
      const response = await fetch(url);
      if (response.ok) {
          const data = await response.json();
          return res.status(200).send(data)
      }
    }
  } catch  (error) {
    return res.status(500).json({
      Error : error.message
    });
  }
});

export default router;