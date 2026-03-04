/**
 * @file transactions.mjs
 * @description Express router for handling buy/sell stock transactions and updating Supabase tables.
 * @module routes/transactions
 */

import express from 'express';
import process from 'node:process';
import { cache60 } from '../middleware/cache-60.mjs';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

// All transaction routes require a verified JWT.
router.use(ensureAuth);

const inFlightPriceRequests = new Map();

function logInfo(message) {
  console.info(`[transactions] ${message}`);
}

function logWarn(message) {
  console.warn(`[transactions] ${message}`);
}

function logError(message) {
  console.error(`[transactions] ${message}`);
}

async function fetchLivePrice(symbol) {
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  const cacheKey = `/api/stock/${normalizedSymbol}`;
  const cachedPrice = cache60.get(cacheKey);

  if (cachedPrice !== undefined) {
    logInfo(`price cache hit symbol=${normalizedSymbol} price=${cachedPrice}`);
    return cachedPrice;
  }

  const existingRequest = inFlightPriceRequests.get(cacheKey);
  if (existingRequest) {
    logInfo(`price request deduped symbol=${normalizedSymbol}`);
    return existingRequest;
  }

  const requestPromise = (async () => {
  logInfo(`price fetch start symbol=${normalizedSymbol}`);
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    throw new Error('FINNHUB_API_KEY is not configured');
  }

  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(normalizedSymbol)}&token=${apiKey}`;
  const response = await fetch(url);
  if (response.ok === false) {
    throw new Error(`Finnhub API returned status ${response.status}`);
  }

  const quote = await response.json();
  const price = Number(quote?.c);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Invalid stock price returned by market data API');
  }

  cache60.set(cacheKey, price);
  logInfo(`price fetch success symbol=${normalizedSymbol} price=${price}`);

  return price;
  })();

  inFlightPriceRequests.set(cacheKey, requestPromise);

  try {
    return await requestPromise;
  } finally {
    inFlightPriceRequests.delete(cacheKey);
  }
}

async function syncProfileLastValuation(userId) {
  logInfo(`profile baseline sync start user=${userId}`);
  const { data: portfolioRows, error: portfolioError } = await supabase
    .from('portfolios')
    .select('last_valuation')
    .eq('user_id', userId);

  if (portfolioError) throw portfolioError;

  const totalBaseline = (portfolioRows || []).reduce(
    (sum, row) => sum + (Number(row.last_valuation) || 0),
    0
  );

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ last_valuation: totalBaseline })
    .eq('id', userId);

  if (profileError) throw profileError;

  logInfo(`profile baseline sync complete user=${userId} totalBaseline=${totalBaseline}`);
}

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
    const symbol = String(req.params.symbol || '').toUpperCase();
    

    const quant = Number(req.body.quant);
    const user_id = req.user.id;

    logInfo(`buy start user=${user_id} symbol=${symbol} quant=${quant}`);

    if (symbol.length < 1 || symbol.length > 5 || !Number.isFinite(quant) || quant < 1 || quant > 1000000) {
      logWarn(`buy invalid parameters user=${user_id} symbol=${symbol} quant=${quant}`);
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      const price = await fetchLivePrice(symbol);
      const {data, error} = await supabase.from('profiles')
        .select('balance')
        .eq('id', user_id)
        .single();
      if(error) throw error;
      const user_balance = Number(data.balance);
      const transaction_costs = quant * price;
      logInfo(`buy priced user=${user_id} symbol=${symbol} price=${price} cost=${transaction_costs} balance=${user_balance}`);
      const hasSufficientBalance = Number.isFinite(user_balance) && user_balance + Number.EPSILON >= transaction_costs;
      if (hasSufficientBalance) {
        const { data: portfolioRow, error: portfolioError } = await supabase
          .from('portfolios')
          .select('quantity, last_valuation')
          .eq('user_id', user_id)
          .eq('stock_symbol', symbol)
          .maybeSingle();
        if (portfolioError) throw portfolioError;

        if (portfolioRow) {
          const currentBaseline = Number(portfolioRow.last_valuation) || 0;
          logInfo(`buy update holding user=${user_id} symbol=${symbol} prevQty=${portfolioRow.quantity} addQty=${quant} prevBaseline=${currentBaseline}`);

          await supabase
            .from('portfolios')
            .update({
              quantity: portfolioRow.quantity + quant,
              last_valuation: currentBaseline + transaction_costs
            })
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        } else {
          logInfo(`buy create holding user=${user_id} symbol=${symbol} qty=${quant} baseline=${transaction_costs}`);
          await supabase
            .from('portfolios')
            .insert({
              user_id,
              stock_symbol: symbol,
              quantity: quant,
              last_valuation: transaction_costs
            });
        }
        
        await supabase.from('profiles')
          .update({
            balance: user_balance - transaction_costs
          })
          .eq('id', user_id);

        logInfo(`buy balance updated user=${user_id} previous=${user_balance} next=${user_balance - transaction_costs}`);

        await syncProfileLastValuation(user_id);

        logInfo(`buy success user=${user_id} symbol=${symbol} quant=${quant}`);

        return res.status(200).json({
          Message: `Bought ${quant} of ${symbol} for $${transaction_costs} at $${price} per share`
        });
      } else {
        logWarn(`buy insufficient balance user=${user_id} symbol=${symbol} required=${transaction_costs} balance=${user_balance}`);
        throw new Error("Insufficient User Balance");
      }
    }
  } catch (error) {
    logError(`buy failed user=${req.user?.id || 'unknown'} symbol=${req.params?.symbol || 'unknown'} error=${error.message}`);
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
    const symbol = String(req.params.symbol || '').toUpperCase();

    //TODO Validate these paramters
    const quant = Number(req.body.quant);
    const user_id = req.user.id;

    logInfo(`sell start user=${user_id} symbol=${symbol} quant=${quant}`);

    if (symbol.length < 1 || symbol.length > 5 || !Number.isFinite(quant) || quant < 1 || quant > 1000000) {
      logWarn(`sell invalid parameters user=${user_id} symbol=${symbol} quant=${quant}`);
      return res.status(404).json({
        Error: 'Error in Parameters'
      });
    } else {
      const price = await fetchLivePrice(symbol);
      const {data: bal_data, error: bal_error } = await supabase.from('profiles')
        .select('balance')
        .eq('id', user_id)
        .single();
      if(bal_error) throw new Error("Error In Fetching user balance");
      const user_balance = bal_data.balance;
      logInfo(`sell priced user=${user_id} symbol=${symbol} price=${price} balance=${user_balance}`);

      const {data: quant_data, error: quant_error} = await supabase.from('portfolios')
        .select('quantity, last_valuation')
        .eq('stock_symbol', symbol)
        .eq('user_id', user_id)
        .single();
      //Usually happens when no stocks
      if(quant_error) throw new Error("Error In Fetching user stock quantity, you may not own any of this stock");
      
      const user_stock_quantity = quant_data.quantity;
      const user_stock_baseline = Number(quant_data.last_valuation) || 0;
      logInfo(`sell holdings loaded user=${user_id} symbol=${symbol} qty=${user_stock_quantity} baseline=${user_stock_baseline}`);

      if (user_stock_quantity >= quant) {
        const remainingQuantity = user_stock_quantity - quant;
        const baselinePerShare = user_stock_quantity > 0 ? user_stock_baseline / user_stock_quantity : 0;
        const remainingBaseline = Math.max(0, user_stock_baseline - baselinePerShare * quant);
        logInfo(`sell computed user=${user_id} symbol=${symbol} sellQty=${quant} remainingQty=${remainingQuantity} remainingBaseline=${remainingBaseline}`);

        if (remainingQuantity === 0) {
          logInfo(`sell delete holding user=${user_id} symbol=${symbol}`);
          await supabase.from('portfolios')
            .delete()
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        } else {
          logInfo(`sell update holding user=${user_id} symbol=${symbol} remainingQty=${remainingQuantity}`);
          await supabase.from('portfolios')
            .update({
              stock_symbol: symbol,
              quantity: remainingQuantity,
              last_valuation: remainingBaseline
            })
            .eq('user_id', user_id)
            .eq('stock_symbol', symbol);
        }
        await supabase.from('profiles')
          .update({
            balance: user_balance + price * quant
          })
          .eq('id', user_id);

        logInfo(`sell balance updated user=${user_id} previous=${user_balance} next=${user_balance + price * quant}`);

        await syncProfileLastValuation(user_id);

        logInfo(`sell success user=${user_id} symbol=${symbol} quant=${quant}`);

        return res.status(200).json({
          Message: `Sold ${quant} of ${symbol} for $${quant * price} at $${price} per share.`
        });
      }
      else {
        logWarn(`sell insufficient shares user=${user_id} symbol=${symbol} requested=${quant} available=${user_stock_quantity}`);
        return res.status(400).json({
          Error: `You do not own this many stocks, you only have ${user_stock_quantity} share(s) of ${symbol}.`
        });
      }
    }
  } catch (error) {
    logError(`sell failed user=${req.user?.id || 'unknown'} symbol=${req.params?.symbol || 'unknown'} error=${error.message}`);
    return res.status(500).json({
      Error: error.message
    });
  }
});

export default router;
