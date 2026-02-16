/**
 * @file transactions.mjs
 * @description Express router for handling buy/sell stock transactions and updating Supabase tables.
 * @module routes/transactions
 */

import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

/**
 * GET /buy/:symbol
 * Handles buying a stock for a user. Validates parameters, checks balance, updates portfolios.
 * @param {string} symbol - Stock ticker symbol (1-5 chars)
 * @param {number} quant - Quantity to buy (1-1,000,000)
 * @param {number} price - Price per share
 * @param {string} user_id - User ID
 * @returns {object} 200 - Success message
 * @returns {object} 404 - Parameter error
 * @returns {object} 500 - Internal server error
 */
router.post('/buy/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    //TODO Validate these paramters
    const quant = req.body.quant;
    const user_id = req.body.id;

    const price_data = await fetch(`http://localhost:3000/api/stock/${symbol}`);
    const price_json = await price_data.json();
    const price = price_json.c;

    if (symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO update transactions table
      const {data, error} = await supabase.from('profiles')
        .select('balance')
        .eq('id', user_id)
        .single();
      if(error) throw error;
      const user_balance = data.balance;
      const transaction_costs = quant * price;
      if (user_balance > transaction_costs) {
        const { data: portfolioRow, error: portfolioError } = await supabase
          .from('portfolios')
          .select('quantity')
          .eq('user_id', user_id)
          .eq('stock_symbol', symbol)
          .maybeSingle();
        if (portfolioError) throw portfolioError;

        if (portfolioRow) {
          await supabase
            .from('portfolios')
            .update({
              quantity: portfolioRow.quantity + quant
            })
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        } else {
          await supabase
            .from('portfolios')
            .insert({
              user_id,
              stock_symbol: symbol,
              quantity: quant
            });
        }
        
        await supabase.from('profiles')
          .update({
            balance: user_balance - transaction_costs
          })
          .eq('id', user_id);
        return res.status(200).json({
          Message: `Bought ${quant} of ${symbol} for $${transaction_costs} at $${price} per share`
        });
      } else {
        throw new Error("Insufficient User Balance");
      }
    }
  } catch (error) {
    return res.status(500).json({
      Error: error.message
    });
  }
});

/**
 * GET /sell/:symbol/:quant
 * Handles selling a stock for a user. Validates parameters, checks holdings, updates portfolios and balance.
 * @param {string} symbol - Stock ticker symbol (1-5 chars)
 * @param {number} quant - Quantity to sell (1-1,000,000)
 * @param {number} price - Price per share
 * @param {string} user_id - User ID
 * @returns {object} 200 - Success message
 * @returns {object} 404 - Parameter error
 * @returns {object} 400 - Not enough shares error
 * @returns {object} 500 - Internal server error
 */
router.post('/sell/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;

    //TODO Validate these paramters
    const quant = req.body.quant;
    const user_id = req.body.id;

    const price_data = await fetch(`http://localhost:3000/api/stock/${symbol}`);
    const price_json = await price_data.json();
    const price = price_json.c;

    if (symbol.length < 1 || symbol.length > 5 || quant < 1 || quant > 1000000) {
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      //TODO update transactions table
      //TODO validate money > purchase
      const {data: bal_data, error: bal_error } = await supabase.from('profiles')
        .select('balance')
        .eq('id', user_id)
        .single();
      if(bal_error) throw new Error("Error In Fetching user balance");
      const user_balance = bal_data.balance;

      const {data: quant_data, error: quant_error} = await supabase.from('portfolios')
        .select('quantity')
        .eq('stock_symbol', symbol)
        .single();
      //Usually happens when no stocks
      if(quant_error) throw new Error("Error In Fetching user stock quantity, you may not own that many of this stock");
      
      const user_stock_quantity = quant_data.quantity;
      console.log(user_stock_quantity);

      if (user_stock_quantity >= quant) {
        const remainingQuantity = user_stock_quantity - quant;

        if (remainingQuantity === 0) {
          await supabase.from('portfolios')
            .delete()
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        } else {
          await supabase.from('portfolios')
            .update({
              stock_symbol: symbol,
              quantity: remainingQuantity
            })
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        }
        await supabase.from('profiles')
          .update({
            balance: user_balance + price * quant
          })
          .eq('id', user_id);
        return res.status(200).json({
          Message: `Sold ${quant} of ${symbol} for $${quant * price} at $${price} per share.`
        });
      }
      else {
        return res.status(400).json({
          Error: `You do not own this many stocks, you only have ${user_stock_quantity} share(s) of ${symbol}.`
        });
      }
    }
  } catch (error) {
    return res.status(500).json({
      Error: error.message
    });
  }
});

export default router;
