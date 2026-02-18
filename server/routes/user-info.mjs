import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

function isValidSymbol(symbol) {
	return typeof symbol === 'string' && /^[a-z]{1,5}$/i.test(symbol);
}

async function fetchCurrentPrice(req, symbol) {
	const stockResponse = await fetch(`${req.protocol}://${req.get('host')}/api/stock/${encodeURIComponent(symbol)}`);

	if (!stockResponse.ok) {
		throw new Error(`Unable to fetch price for ${symbol}`);
	}

	const stockJson = await stockResponse.json();
	const currentPrice = Number(stockJson?.c);

	if (!Number.isFinite(currentPrice)) {
		throw new Error(`Invalid stock price for ${symbol}`);
	}

	return currentPrice;
}

router.get('/:userId/balance', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const { data, error } = await supabase
			.from('profiles')
			.select('balance')
			.eq('id', userId)
			.maybeSingle();

		if (error) throw error;
		if (!data) {
			return res.status(404).json({ Error: 'User not found' });
		}

		return res.status(200).json({
			user_id: userId,
			balance: Number(data.balance) || 0
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

router.get('/:userId/shares/:symbol', async (req, res) => {
	try {
		const { userId, symbol } = req.params;
		const normalizedSymbol = symbol?.toUpperCase();

		if (!userId || !isValidSymbol(normalizedSymbol)) {
			return res.status(400).json({ Error: 'Invalid userId or stock symbol' });
		}

		const { data, error } = await supabase
			.from('portfolios')
			.select('quantity')
			.eq('user_id', userId)
			.eq('stock_symbol', normalizedSymbol)
			.maybeSingle();

		if (error) throw error;

		return res.status(200).json({
			user_id: userId,
			symbol: normalizedSymbol,
			shares: data ? Number(data.quantity) : 0
		});
	} catch (error) {
		return res.status(500).json({ Error: error.message });
	}
});

router.get('/:userId/networth', async (req, res) => {
	try {
		const { userId } = req.params;

		if (!userId) {
			return res.status(400).json({ Error: 'Missing userId parameter' });
		}

		const [{ data: profileData, error: profileError }, { data: portfolioData, error: portfolioError }] = await Promise.all([
			supabase.from('profiles').select('balance').eq('id', userId).maybeSingle(),
			supabase.from('portfolios').select('stock_symbol, quantity').eq('user_id', userId)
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
			uniqueSymbols.map(async (symbol) => [symbol, await fetchCurrentPrice(req, symbol)])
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

export default router;