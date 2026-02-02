import express  from 'express';
import process from 'node:process';

const cacheMiddleware = require('./middleware/cache');
const router = express.Router();
process.loadEnvFile('../.env');


router.get('/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const apiKey = process.env.FINNHUB_API_KEY;

    const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`;
    const res = await fetch(url);

    if (res.ok) {
        const data = await res.json();
        return res.send({data, time: new Date()}, 200)
    }
    else {
      return res.status(404).json({
        Error: 'Incorrect Stock Symbol'
      });
    }
  } catch  (error) {
    return res.status(500).json({
      Error : error.message
    });
  }
});

export default router;