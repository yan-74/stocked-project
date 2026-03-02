import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

function normalizeSymbol(input) {
  if (typeof input !== 'string') return '';
  return input.trim().toUpperCase();
}

function isValidSymbol(symbol) {
  // Allows common ticker formats like BRK.B while rejecting unsafe input.
  return /^[A-Z0-9.-]{1,10}$/.test(symbol);
}

async function ensureAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid auth token' });
    }
    req.user = data.user;
    return next();
  } catch (authError) {
    return res.status(500).json({ error: 'Auth verification failed' });
  }
}

router.use(ensureAuth);

router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('watchlist')
      .select('symbol, created_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.status(200).json({ watchlist: data || [] });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to fetch watchlist' });
  }
});

router.post('/:symbol', async (req, res) => {
  const symbol = normalizeSymbol(req.params.symbol);
  if (!isValidSymbol(symbol)) {
    return res.status(400).json({ error: 'Invalid stock symbol' });
  }

  try {
    const { data, error } = await supabase
      .from('watchlist')
      .upsert(
        {
          user_id: req.user.id,
          symbol
        },
        {
          onConflict: 'user_id,symbol',
          ignoreDuplicates: false
        }
      )
      .select('id, user_id, symbol, created_at')
      .single();

    if (error) throw error;
    return res.status(201).json({ watchlistItem: data });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to add watchlist symbol' });
  }
});

router.delete('/:symbol', async (req, res) => {
  const symbol = normalizeSymbol(req.params.symbol);
  if (!isValidSymbol(symbol)) {
    return res.status(400).json({ error: 'Invalid stock symbol' });
  }

  try {
    const { data, error } = await supabase
      .from('watchlist')
      .delete()
      .eq('user_id', req.user.id)
      .eq('symbol', symbol)
      .select('symbol')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: 'Symbol is not in watchlist' });
    }

    return res.status(200).json({ message: 'Removed from watchlist', symbol: data.symbol });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to remove watchlist symbol' });
  }
});

export default router;
