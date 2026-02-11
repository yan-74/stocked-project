import express  from 'express';
import process from 'node:process';
import cacheMiddleware from '../middleware/cache-60.mjs';

const router = express.Router();


router.get('/buy/:symbol/:quant', cacheMiddleware, async (req, res) => {
  try {
    const { symbol, quant, price } = req.params;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO Buying Logic
      
      return res.status(200).json({
        Message: `Bought ${quant} of ${symbol} at price ${price}`
      });
    }
  } catch  (error) {
    return res.status(500).json({
      Error : error.message
    });
  }
});

router.get('/sell/:symbol/:quant', cacheMiddleware, async (req, res) => {
  try {
    const { symbol, quant } = req.params;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
        return res.status(404).json({
          Error: 'Error in Parameters'
        });
      } else {
        //TODO Selling Logic

        return res.status(200).json({
          Message: `Bought ${quant} of ${symbol} at price ${price}`
        });
      }
    } catch  (error) {
      return res.status(500).json({
        Error : error.message
      });
  }
});

export default router;
