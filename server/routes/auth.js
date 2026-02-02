import express  from 'express';

const NodeCache = require("node-cache");

const router = express.Router();

// Create cache instance with standard TTL of 60 seconds
const cache = new NodeCache({ stdTTL: 60, checkperiod: 65 });

const cacheMiddleware = (req, res, next) => {
  const key = req.originalUrl;
  const cachedResponse = cache.get(key);

  if (cachedResponse) {
    console.log(`Cache hit for ${key}`);
    return res.send(cachedResponse);
  } else {
    console.log(`Cache miss for ${key}`);
    res.originalSend = res.send;
    res.send = (body) => {
      cache.set(key, body);
      res.originalSend(body);
    };
    next();
  }
};



router.get('/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;

    if(symbol.length > 0) {
      

    } else if (countries.length === 0) {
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
