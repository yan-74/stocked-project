import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth, createAuthenticatedClient, getJwtToken } from '../middleware/ensure-auth.mjs';
import { getLiveQuotePrice } from '../services/quote-price.mjs';
import { upsertPortfolioValuationSnapshot } from '../services/portfolio-valuations.mjs';

const router = express.Router();

// All user-info routes require a valid JWT so users can only access their own data.
router.use(ensureAuth);

/**
 * Validates stock ticker symbol format.
 * @param {string} symbol - Stock ticker symbol.
 * @returns {boolean} True when symbol is 1-5 alphabetic characters.
 */
function isValidSymbol(symbol) {
	return typeof symbol === 'string' && /^[a-z]{1,5}$/i.test(symbol);
}

function parseHistoryMonths(rawMonths) {
	const parsed = Number.parseInt(String(rawMonths ?? ''), 10);
	if (!Number.isFinite(parsed)) return 6;
	return Math.min(Math.max(parsed, 1), 60);
}

function getHistoryStartDateIso(months) {
	const now = new Date();
	const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
	return start.toISOString().slice(0, 10);
}

function toHistoryPoint(row) {
	return {
		time: row.snapshot_date,
		value: Number(row.total_value) || 0,
		holdings_value: Number(row.holdings_value) || 0,
		cash_balance: Number(row.cash_balance) || 0,
	};
}

function bucketHistoryRows(rows, bucket) {
	if (bucket !== 'month') {
		return rows.map(toHistoryPoint);
	}

	const byMonth = new Map();
	for (const row of rows) {
		const key = String(row.snapshot_date).slice(0, 7);
		byMonth.set(key, row);
	}

	return [...byMonth.entries()]
		.sort((a, b) => a[0].localeCompare(b[0]))
		.map(([, row]) => ({
			time: `${String(row.snapshot_date).slice(0, 7)}-01`,
			value: Number(row.total_value) || 0,
			holdings_value: Number(row.holdings_value) || 0,
			cash_balance: Number(row.cash_balance) || 0,
		}));
}

/**
 * Fetches the latest market price for a stock symbol via shared quote service.
 * @param {string} symbol - Stock ticker symbol.
 * @returns {Promise<number>} Current stock price.
 * @throws {Error} When upstream fetch fails or returns invalid price data.
 */
async function fetchCurrentPrice(symbol) {
	return getLiveQuotePrice(symbol);
}

/**
 * Builds detailed holdings with live prices and per-symbol valuation.
 * @param {import('express').Request} req - Express request object.
 * @param {string} userId - Auth user id.
 * @param {object} authClient - Authenticated Supabase client with JWT.
 * @returns {Promise<Array<{symbol: string, shares: number, current_price: number, total_valuation: number, last_valuation: number, gain_loss: number, gain_loss_percent: number}>>}
 */
async function getDetailedHoldings(req, userId, authClient) {
	const { data: portfolioData, error: portfolioError } = await authClient
		.from('portfolios')
		.select('stock_symbol, quantity, last_valuation')
		.eq('user_id', userId);

	if (portfolioError) throw portfolioError;

	const holdings = (portfolioData || []).map((row) => ({
		symbol: row.stock_symbol,
		shares: Number(row.quantity) || 0,
		lastValuation: Number(row.last_valuation) || 0
	}));

	const symbols = [...new Set(holdings.map((row) => row.symbol))];

	if (symbols.length === 0) {
		return [];
	}

	const symbolPrices = await Promise.all(
		symbols.map(async (symbol) => [symbol, await fetchCurrentPrice(symbol)])
	);

	const priceMap = new Map(symbolPrices);

	return holdings
		.map((holding) => {
			const currentPrice = Number(priceMap.get(holding.symbol)) || 0;
			const totalValuation = currentPrice * holding.shares;
			const gainLoss = totalValuation - holding.lastValuation;
			const gainLossPercent = holding.lastValuation > 0 ? (gainLoss / holding.lastValuation) * 100 : 0;

			return {
				symbol: holding.symbol,
				shares: holding.shares,
				current_price: currentPrice,
				total_valuation: totalValuation,
				last_valuation: holding.lastValuation,
				gain_loss: gainLoss,
				gain_loss_percent: gainLossPercent
			};
		})
		.sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/**
 * GET /:userId/streak
 * Returns the authenticated user's current streak snapshot.
 */
router.get('/:userId/streak', async (req, res) => {
	try {
		const { userId } = req.params;
		const authUserId = req.user?.id;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		if (!authUserId || authUserId !== userId) {
			return res.status(403).json({ Error: 'Forbidden' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data, error } = await authClient
			.from('profiles')
			.select('current_streak, last_active_date')
			.eq('id', userId)
			.maybeSingle();

		if (error) throw error;
		if (!data) {
			return res.status(404).json({ Error: 'User not found' });
		}

		return res.status(200).json({
			user_id: userId,
			current_streak: Number(data.current_streak) || 0,
			last_active_date: data.last_active_date ?? null
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/valuation-history
 * Returns portfolio valuation history points for charting.
 */
router.get('/:userId/valuation-history', async (req, res) => {
	try {
		const { userId } = req.params;
		const authUserId = req.user?.id;
		const months = parseHistoryMonths(req.query?.months);
		const bucket = req.query?.bucket === 'month' ? 'month' : 'day';

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		if (!authUserId || authUserId !== userId) {
			return res.status(403).json({ Error: 'Forbidden' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);
		const startDateIso = getHistoryStartDateIso(months);

		const { data, error } = await authClient
			.from('portfolio_valuation_history')
			.select('snapshot_date, total_value, holdings_value, cash_balance')
			.eq('user_id', userId)
			.gte('snapshot_date', startDateIso)
			.order('snapshot_date', { ascending: true });

		if (error) throw error;

		return res.status(200).json({
			user_id: userId,
			months,
			bucket,
			points: bucketHistoryRows(data || [], bucket)
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/balance
 * Returns a user's current virtual balance.
 */
router.get('/:userId/balance', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data, error } = await authClient
			.from('profiles')
			.select('balance, starting_capital')
			.eq('id', userId)
			.maybeSingle();

		if (error) throw error;
		if (!data) {
			return res.status(404).json({ Error: 'User not found' });
		}

		return res.status(200).json({
			user_id: userId,
			balance: Number(data.balance) || 0,
			starting_capital: Number(data.starting_capital) || 100000
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/shares/:symbol
 * Returns how many shares of a specific symbol the user owns.
 */
router.get('/:userId/shares/:symbol', async (req, res) => {
	try {
		const { userId, symbol } = req.params;
		const normalizedSymbol = symbol?.toUpperCase();

		if (!userId || !isValidSymbol(normalizedSymbol)) {
			return res.status(400).json({ Error: 'Invalid userId or stock symbol' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data, error } = await authClient
			.from('portfolios')
			.select('quantity, last_valuation')
			.eq('user_id', userId)
			.eq('stock_symbol', normalizedSymbol)
			.maybeSingle();

		if (error) throw error;

		return res.status(200).json({
			user_id: userId,
			symbol: normalizedSymbol,
			shares: data ? Number(data.quantity) : 0,
			last_valuation: data ? Number(data.last_valuation) || 0 : 0
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/networth
 * Returns a user's total net worth (cash balance + market value of holdings).
 */
router.get('/:userId/networth', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const [{ data: profileData, error: profileError }, { data: portfolioData, error: portfolioError }] = await Promise.all([
			authClient.from('profiles').select('balance').eq('id', userId).maybeSingle(),
			authClient.from('portfolios').select('stock_symbol, quantity').eq('user_id', userId)
		]);

		if (profileError) throw profileError;
		if (portfolioError) throw portfolioError;
		if (!profileData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		const holdings = (portfolioData || []).map((row) => ({
			symbol: row.stock_symbol,
			quantity: Number(row.quantity) || 0
		}));

		const uniqueSymbols = [...new Set(holdings.map((row) => row.symbol))];
		const symbolPrices = await Promise.all(
			uniqueSymbols.map(async (symbol) => [symbol, await fetchCurrentPrice(symbol)])
		);
		const priceMap = new Map(symbolPrices);

		const holdingsValue = holdings.reduce((sum, row) => sum + (priceMap.get(row.symbol) || 0) * row.quantity, 0);
		const balance = Number(profileData.balance) || 0;

		return res.status(200).json({
			user_id: userId,
			balance,
			holdings_value: holdingsValue,
			net_worth: balance + holdingsValue
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/holdings
 * Returns a user's holdings with shares and current market valuation.
 */
router.get('/:userId/holdings', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data: profileData, error: profileError } = await authClient
			.from('profiles')
			.select('id')
			.eq('id', userId)
			.maybeSingle();

		if (profileError) throw profileError;
		if (!profileData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		const detailedHoldings = await getDetailedHoldings(req, userId, authClient);

		return res.status(200).json({
			user_id: userId,
			holdings: detailedHoldings
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * POST /:userId/last-valuation/refresh
 * Recalculates holdings valuation and persists it as last_valuation.
 */
router.post('/:userId/last-valuation/refresh', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data: profileData, error: profileError } = await authClient
			.from('profiles')
			.select('id')
			.eq('id', userId)
			.maybeSingle();

		if (profileError) throw profileError;
		if (!profileData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		const detailedHoldings = await getDetailedHoldings(req, userId, authClient);
		const refreshedValuation = detailedHoldings.reduce(
			(sum, holding) => sum + (Number(holding.total_valuation) || 0),
			0
		);

		const { data: updateData, error: updateError } = await authClient
			.from('profiles')
			.update({ last_valuation: refreshedValuation })
			.eq('id', userId)
			.select('last_valuation, balance')
			.maybeSingle();

		if (updateError) throw updateError;
		if (!updateData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		await upsertPortfolioValuationSnapshot({
			userId,
			holdingsValue: refreshedValuation,
			cashBalance: Number(updateData.balance) || 0,
			client: authClient,
		});

		return res.status(200).json({
			user_id: userId,
			last_valuation: Number(updateData.last_valuation)
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * GET /:userId/last-valuation
 * Returns a user's latest saved portfolio valuation.
 */
router.get('/:userId/last-valuation', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data, error } = await authClient
			.from('profiles')
			.select('last_valuation')
			.eq('id', userId)
			.maybeSingle();

		if (error) throw error;
		if (!data) {
			return res.status(404).json({ Error: 'User not found' });
		}

		return res.status(200).json({
			user_id: userId,
			last_valuation: data.last_valuation == null ? null : Number(data.last_valuation)
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * POST /:userId/last-valuation
 * Updates a user's latest saved portfolio valuation.
 */
router.post('/:userId/last-valuation', async (req, res) => {
	try {
		const { userId } = req.params;
		const parsedValuation = Number(req.body?.last_valuation);

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		if (!Number.isFinite(parsedValuation)) {
			return res.status(400).json({ Error: 'Invalid last_valuation value' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		const { data, error } = await authClient
			.from('profiles')
			.update({ last_valuation: parsedValuation })
			.eq('id', userId)
			.select('last_valuation, balance')
			.maybeSingle();

		if (error) throw error;
		if (!data) {
			return res.status(404).json({ Error: 'User not found' });
		}

		await upsertPortfolioValuationSnapshot({
			userId,
			holdingsValue: Number(data.last_valuation) || 0,
			cashBalance: Number(data.balance) || 0,
			client: authClient,
		});

		return res.status(200).json({
			user_id: userId,
			last_valuation: Number(data.last_valuation)
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

/**
 * POST /:userId/reset-balance
 * Resets user's balance to 100000 and removes all portfolio holdings.
 * This is a destructive operation typically used to restart sandbox trading.
 */
router.post('/:userId/reset-balance', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const jwt = getJwtToken(req);
		const authClient = createAuthenticatedClient(jwt);

		// Verify user exists
		const { data: profileData, error: profileError } = await authClient
			.from('profiles')
			.select('id')
			.eq('id', userId)
			.maybeSingle();

		if (profileError) throw profileError;
		if (!profileData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		// Delete all portfolio holdings for this user
		const { error: deletePortfolioError } = await authClient
			.from('portfolios')
			.delete()
			.eq('user_id', userId);

		if (deletePortfolioError) throw deletePortfolioError;

		// Reset balance to 100000 and clear last_valuation
		const { data: updateData, error: updateError } = await authClient
			.from('profiles')
			.update({ 
				balance: 100000,
				last_valuation: 0
			})
			.eq('id', userId)
			.select('balance, last_valuation')
			.maybeSingle();

		if (updateError) throw updateError;
		if (!updateData) {
			return res.status(404).json({ Error: 'User not found' });
		}

		await upsertPortfolioValuationSnapshot({
			userId,
			holdingsValue: Number(updateData.last_valuation) || 0,
			cashBalance: Number(updateData.balance) || 0,
			client: authClient,
		});

		return res.status(200).json({
			user_id: userId,
			balance: Number(updateData.balance),
			last_valuation: Number(updateData.last_valuation),
			message: 'Balance reset successfully'
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

export default router;