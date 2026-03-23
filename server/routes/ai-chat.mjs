import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth, createAuthenticatedClient, getJwtToken } from '../middleware/ensure-auth.mjs';
import { createGeminiService, GeminiServiceError } from '../services/gemini.mjs';

const DEFAULT_WINDOW_MS = 60 * 1000;
const DEFAULT_MAX_MESSAGES = 5;
const EDUCATIONAL_DISCLAIMER = 'This is for educational purposes only. Not financial advice.';

let defaultGeminiService = null;

function formatCurrency(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return null;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(value);
}

export async function getPortfolioContextSummary(userId, options = {}) {
  const supabaseClient = options.supabaseClient || supabase;
  const maxHoldings = Number.isInteger(options.maxHoldings) ? options.maxHoldings : 5;

  // Keep summary short to stay inside the free-tier token budget.
  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('balance, last_valuation')
    .eq('id', userId)
    .maybeSingle();

  const { data: holdings } = await supabaseClient
    .from('portfolios')
    .select('stock_symbol, quantity')
    .eq('user_id', userId)
    .gt('quantity', 0)
    .order('quantity', { ascending: false });

  const activeHoldings = (holdings || []).slice(0, maxHoldings);
  const holdingsSummary = activeHoldings
    .map((holding) => `${holding.stock_symbol} (${Number(holding.quantity) || 0} shares)`)
    .join(', ');
  const cashBalance = formatCurrency(Number(profile?.balance));
  const lastValuation = formatCurrency(Number(profile?.last_valuation));

  if (!holdingsSummary) {
    return 'User has no holdings yet. Encourage starting with sandbox practice.';
  }

  const sections = [
    `Holdings: ${holdingsSummary}.`
  ];

  if (cashBalance) {
    sections.push(`Cash balance: ${cashBalance}.`);
  }

  if (lastValuation) {
    sections.push(`Last portfolio valuation: ${lastValuation}.`);
  }

  return sections.join(' ');
}

export async function getTradeHistoryContextSummary(userId, options = {}) {
  const supabaseClient = options.supabaseClient || supabase;
  const maxTrades = Number.isInteger(options.maxTrades) ? options.maxTrades : 10;

  const { data: trades } = await supabaseClient
    .from('transactions')
    .select('stock_symbol, quantity, price, transaction_type, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(maxTrades);

  if (!trades || trades.length === 0) {
    // Keep this empty when no persisted transactions exist.
    return '';
  }

  // Compact formatting keeps context useful while preserving token budget.
  const compactTrades = trades.map((trade) => {
    const type = trade.transaction_type === 'sell' ? 'Sold' : 'Bought';
    const quantity = Number(trade.quantity) || 0;
    const symbol = trade.stock_symbol || 'UNKNOWN';
    const price = formatCurrency(Number(trade.price));
    const date = typeof trade.created_at === 'string' ? trade.created_at.slice(0, 10) : null;
    const pricePart = price ? ` @ ${price}` : '';
    const datePart = date ? ` (${date})` : '';
    return `${type} ${quantity} ${symbol}${pricePart}${datePart}`;
  });

  return `Recent persisted trades: ${compactTrades.join('; ')}.`;
}

function normalizeConversationHistory(conversationHistory) {
  if (conversationHistory == null) {
    return [];
  }

  if (!Array.isArray(conversationHistory)) {
    return null;
  }

  // Keep accepted roles explicit to avoid passing arbitrary payloads to the model.
  const normalized = [];
  for (const item of conversationHistory) {
    if (!item || typeof item !== 'object') return null;
    if (typeof item.content !== 'string') return null;

    const role = item.role === 'model' ? 'model' : item.role === 'user' ? 'user' : null;
    if (!role) return null;

    const content = item.content.trim();
    if (!content) continue;
    normalized.push({ role, content });
  }

  return normalized;
}

function enforceRateLimit({
  userId,
  nowMs,
  rateLimitStore,
  maxMessages = DEFAULT_MAX_MESSAGES,
  windowMs = DEFAULT_WINDOW_MS
}) {
  const userTimestamps = rateLimitStore.get(userId) || [];
  const windowStart = nowMs - windowMs;
  const recentTimestamps = userTimestamps.filter((timestamp) => timestamp > windowStart);

  // Reject once user has already consumed all allowed requests in the current window.
  if (recentTimestamps.length >= maxMessages) {
    const oldestTimestamp = recentTimestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTimestamp + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      retryAfterSeconds
    };
  }

  recentTimestamps.push(nowMs);
  rateLimitStore.set(userId, recentTimestamps);
  return { allowed: true, retryAfterSeconds: null };
}

export function createAiChatRouter(options = {}) {
  const router = express.Router();
  const geminiService = options.geminiService || null;
  const getPortfolioContext = options.getPortfolioContext || getPortfolioContextSummary;
  const getTradeContext = options.getTradeContext || getTradeHistoryContextSummary;
  const getAuthenticatedClient = options.getAuthenticatedClient || createAuthenticatedClient;
  const rateLimitStore = options.rateLimitStore || new Map();
  const getNow = options.getNow || (() => Date.now());
  const maxMessages = options.maxMessages || DEFAULT_MAX_MESSAGES;
  const windowMs = options.windowMs || DEFAULT_WINDOW_MS;

  router.use(ensureAuth);

  router.post('/chat', async (req, res) => {
    const userId = req.user?.id;
    const { message, conversationHistory } = req.body || {};

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'A non-empty message is required.' });
    }

    const normalizedHistory = normalizeConversationHistory(conversationHistory);
    if (normalizedHistory === null) {
      return res.status(400).json({ error: 'conversationHistory must be an array of { role, content } messages.' });
    }

    const rateLimitResult = enforceRateLimit({
      userId,
      nowMs: getNow(),
      rateLimitStore,
      maxMessages,
      windowMs
    });

    if (!rateLimitResult.allowed) {
      return res.status(429).json({
        error: 'You are sending messages too fast. Please wait a moment.',
        retryAfterSeconds: rateLimitResult.retryAfterSeconds
      });
    }

    try {
      let portfolioContext = 'User has no holdings yet. Encourage starting with sandbox practice.';
      let tradeHistoryContext = '';
      let authenticatedClient = null;
      try {
        const jwt = getJwtToken(req);
        authenticatedClient = getAuthenticatedClient(jwt);
      } catch {
        // Keep chat functional if authenticated client creation fails unexpectedly.
      }
      try {
        portfolioContext = await getPortfolioContext(userId, { supabaseClient: authenticatedClient || undefined });
      } catch {
        // If context fetch fails, continue chat instead of failing the user request.
      }
      try {
        tradeHistoryContext = await getTradeContext(userId, { supabaseClient: authenticatedClient || undefined });
      } catch {
        // If trade context fails, continue chat using only portfolio context.
      }

      const combinedContext = [portfolioContext, tradeHistoryContext]
        .filter((section) => typeof section === 'string' && section.trim().length > 0)
        .join(' ');

      const contextualHistory = [
        {
          role: 'user',
          content: `Server user context: ${combinedContext}`
        },
        ...normalizedHistory
      ];

      if (!geminiService && !defaultGeminiService) {
        defaultGeminiService = createGeminiService();
      }
      const activeGeminiService = geminiService || defaultGeminiService;

      const result = await activeGeminiService.chat({
        message,
        conversationHistory: contextualHistory
      });

      return res.status(200).json({
        reply: result.reply,
        disclaimer: EDUCATIONAL_DISCLAIMER,
        // Include lightweight metadata for future analytics/debugging needs.
        meta: {
          model: result.model || null,
          provider: result.provider || null
        }
      });
    } catch (error) {
      if (error instanceof GeminiServiceError && error.httpStatus === 429) {
        return res.status(429).json({
          error: 'You are sending messages too fast. Please wait a moment.',
          retryAfterSeconds: 10
        });
      }

      return res.status(500).json({
        error: 'Failed to generate mentor response.'
      });
    }
  });

  return router;
}

const aiChatRouter = createAiChatRouter();
export default aiChatRouter;
