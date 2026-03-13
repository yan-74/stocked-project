import express from 'express';
import { ensureAuth } from '../middleware/ensure-auth.mjs';
import { createGeminiService, GeminiServiceError } from '../services/gemini.mjs';

const DEFAULT_WINDOW_MS = 60 * 1000;
const DEFAULT_MAX_MESSAGES = 5;
const EDUCATIONAL_DISCLAIMER = 'This is for educational purposes only. Not financial advice.';

// Shared service instance for runtime requests (tests can inject a mock service).
const defaultGeminiService = createGeminiService();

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
  const geminiService = options.geminiService || defaultGeminiService;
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
      const result = await geminiService.chat({
        message,
        conversationHistory: normalizedHistory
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
