import process from 'node:process';
import supabase from '../config/supabase.mjs';
import { cache60 } from '../middleware/cache-60.mjs';

/**
 * Error wrapper for portfolio valuation refresh operations.
 */
export class PortfolioValuationError extends Error {
  /**
   * @param {string} message - Human-readable error message.
   * @param {number} [status=500] - HTTP status code aligned with API error responses.
   */
  constructor(message, status = 500) {
    super(message);
    this.name = 'PortfolioValuationError';
    this.status = status;
  }
}

/**
 * Fetches a symbol quote price, with 60s cache and previous-close fallback.
 * @param {string} symbol - Stock ticker symbol.
 * @returns {Promise<number>} Resolved positive market price.
 * @throws {PortfolioValuationError} When API config, upstream call, or price data is invalid.
 */
async function fetchQuotePrice(symbol) {
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  const cacheKey = `portfolio-quote:${normalizedSymbol}`;
  const cachedPrice = cache60.get(cacheKey);
  if (Number.isFinite(cachedPrice) && cachedPrice > 0) {
    return cachedPrice;
  }

  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    throw new PortfolioValuationError('FINNHUB_API_KEY is not configured', 500);
  }

  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(normalizedSymbol)}&token=${apiKey}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new PortfolioValuationError(`Finnhub API returned status ${response.status}`, 500);
  }

  const data = await response.json();
  const currentPrice = Number(data?.c);
  const fallbackPreviousClose = Number(data?.pc);
  const resolvedPrice = Number.isFinite(currentPrice) && currentPrice > 0
    ? currentPrice
    : fallbackPreviousClose;

  if (!Number.isFinite(resolvedPrice) || resolvedPrice <= 0) {
    throw new PortfolioValuationError(`Invalid stock price for ${normalizedSymbol}`, 500);
  }

  cache60.set(cacheKey, resolvedPrice);
  return resolvedPrice;
}

/**
 * Recomputes and persists per-holding and profile-level last valuation for one user.
 * @param {string} userId - Auth user id.
 * @returns {Promise<{user_id: string, holdings_updated: number, last_valuation: number}>}
 * Refresh summary for the updated user.
 * @throws {PortfolioValuationError} When user lookup, quote fetch, or DB updates fail.
 */
export async function refreshUserPortfolioValuations(userId) {
  if (!userId) {
    throw new PortfolioValuationError('Missing userId parameter', 400);
  }

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (profileError) throw new PortfolioValuationError(profileError.message, 500);
  if (!profileData) {
    throw new PortfolioValuationError('User not found', 404);
  }

  const { data: portfolioRows, error: portfolioError } = await supabase
    .from('portfolios')
    .select('id, stock_symbol, quantity')
    .eq('user_id', userId);

  if (portfolioError) throw new PortfolioValuationError(portfolioError.message, 500);

  const rows = portfolioRows || [];
  let totalValuation = 0;

  for (const row of rows) {
    const shares = Number(row.quantity) || 0;
    const currentPrice = await fetchQuotePrice(row.stock_symbol);
    const rowValuation = shares * currentPrice;
    totalValuation += rowValuation;

    const { error: updatePortfolioError } = await supabase
      .from('portfolios')
      .update({ last_valuation: rowValuation })
      .eq('id', row.id)
      .eq('user_id', userId);

    if (updatePortfolioError) {
      throw new PortfolioValuationError(updatePortfolioError.message, 500);
    }
  }

  const { data: updatedProfile, error: updateProfileError } = await supabase
    .from('profiles')
    .update({ last_valuation: totalValuation })
    .eq('id', userId)
    .select('last_valuation')
    .maybeSingle();

  if (updateProfileError) throw new PortfolioValuationError(updateProfileError.message, 500);
  if (!updatedProfile) {
    throw new PortfolioValuationError('User not found', 404);
  }

  return {
    user_id: userId,
    holdings_updated: rows.length,
    last_valuation: Number(updatedProfile.last_valuation) || 0,
  };
}

/**
 * Refreshes portfolio valuations for all users in the profiles table.
 * @returns {Promise<{scannedUsers: number, refreshedUsers: number, failures: Array<{userId: string, message: string}>}>}
 * Batch refresh summary with per-user failure details.
 * @throws {PortfolioValuationError} When the initial user list query fails.
 */
export async function refreshAllPortfolioValuations() {
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id');

  if (profilesError) {
    throw new PortfolioValuationError(profilesError.message, 500);
  }

  const userIds = (profiles || []).map((profile) => profile.id);

  let refreshedCount = 0;
  const failures = [];

  for (const userId of userIds) {
    try {
      await refreshUserPortfolioValuations(userId);
      refreshedCount += 1;
    } catch (error) {
      failures.push({
        userId,
        message: error?.message || 'Unknown refresh error',
      });
    }
  }

  return {
    scannedUsers: (profiles || []).length,
    refreshedUsers: refreshedCount,
    failures,
  };
}
