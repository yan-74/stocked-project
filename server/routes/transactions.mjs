import express  from 'express';
import cacheMiddleware from '../middleware/cache-60.mjs';
import supabase from '../config/supabase.mjs';

const router = express.Router();


router.get('/buy/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const quant = req.body.quant;
    const price = req.body.price;
    const user_id = req.body.id;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO Test/Verify
      //TODO update transactions table
      const user_balance = await supabase.from('profiles')
                                        .select('balance')
                                        .eq(id, user_id);
      if(user_balance > quant*price) {
        await supabase.from('portfolios')
                      .update({
                        stock_symbol: symbol,
                        quantity: quant
                      });
        return res.status(200).json({
          Message: `Bought ${quant} of ${symbol} at price ${price}`
        });
      }
    }
  } catch (error) {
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
    const user_id = req.body.id;

    if(symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO Test/Verify
      //TODO update transactions table
      const user_balance = await supabase.from('profiles')
                                        .select('balance')
                                        .eq(id, user_id);
      const user_stock_quantity = await supabase.from('portfolios')
                                        .select('quantity')
                                        .eq(stock_symbol, symbol);
      if(user_stock_quantity >= quant) {
        await supabase.from('portfolios')
                      .update({
                        stock_symbol: symbol,
                        quantity: quantity-quant
                      });
        await supabase.from('profiles')
                      .update({
                        balance: user_balance + price * quant
                      });
        return res.status(200).json({
          Message: `Sold ${quant} of ${symbol} for ${price}.`
        });
      }
      else {
        return res.status(400).json({
          Error : `You do not own this many stocks, you only have ${user_stock_quantity} shares of ${symbol}.`
        })
      }
    }
  } catch  (error) {
    return res.status(500).json({
      Error : error.message
    });
  }
});

export default router;
