import supabase from '../config/supabase.mjs';
import { getLiveQuotePrice } from './quote-price.mjs';

function getUtcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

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
 * Persists one per-day valuation snapshot for a user (upsert by user/date).
 * @param {{userId: string, holdingsValue: number, cashBalance: number, snapshotDate?: string, client?: any}} params
 * Snapshot write parameters.
 * @returns {Promise<{user_id: string, snapshot_date: string, total_value: number, holdings_value: number, cash_balance: number}>}
 * Saved snapshot payload.
 */
export async function upsertPortfolioValuationSnapshot(params) {
  const userId = params?.userId;
  const holdingsValue = Number(params?.holdingsValue) || 0;
  const cashBalance = Number(params?.cashBalance) || 0;
  const snapshotDate = params?.snapshotDate || getUtcDateString();
  const dbClient = params?.client || supabase;

  if (!userId) {
    throw new PortfolioValuationError('Missing userId parameter', 400);
  }

  const totalValue = holdingsValue + cashBalance;

  const { data, error } = await dbClient
    .from('portfolio_valuation_history')
    .upsert(
      {
        user_id: userId,
        snapshot_date: snapshotDate,
        total_value: totalValue,
        holdings_value: holdingsValue,
        cash_balance: cashBalance,
      },
      {
        onConflict: 'user_id,snapshot_date',
      }
    )
    .select('user_id, snapshot_date, total_value, holdings_value, cash_balance')
    .maybeSingle();

  if (error) {
    throw new PortfolioValuationError(error.message, 500);
  }

  if (!data) {
    throw new PortfolioValuationError('Snapshot write returned no data', 500);
  }

  return {
    user_id: data.user_id,
    snapshot_date: data.snapshot_date,
    total_value: Number(data.total_value) || 0,
    holdings_value: Number(data.holdings_value) || 0,
    cash_balance: Number(data.cash_balance) || 0,
  };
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
    .select('id, balance')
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
    const currentPrice = await getLiveQuotePrice(row.stock_symbol);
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

  await upsertPortfolioValuationSnapshot({
    userId,
    holdingsValue: totalValuation,
    cashBalance: Number(profileData.balance) || 0,
  });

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
