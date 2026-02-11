import express  from 'express';
import cacheMiddleware from '../middleware/cache-60.mjs';
import supabase from '../config/supabase.mjs';

const router = express.Router();


router.get('/buy/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const quant = req.body.quant;
    const price = req.body.price;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO Buying Logic -- Updating Tables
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
    const { symbol } = req.params;
    const quant = req.body.quant;
    const price = req.body.price;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
        return res.status(404).json({
          Error: 'Error in Parameters'
        });
      } else {
        //TODO Selling Logic -- Updating Tables
        return res.status(200).json({
          Message: `Sold ${quant} of ${symbol} at price ${price}`
        });
      }
    } catch  (error) {
      return res.status(500).json({
        Error : error.message
      });
  }
});

export default router;
