import process from 'node:process';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { TRADING_MENTOR_SYSTEM_PROMPT } from '../config/trading-mentor-prompt.mjs';

const DEFAULT_MODEL_NAME = 'gemini-2.5-flash';

// Custom error type keeps API-friendly metadata for route handlers.
export class GeminiServiceError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = options.code || 'GEMINI_API_ERROR';
    this.httpStatus = options.httpStatus || 500;
    this.details = options.details || null;
    this.cause = options.cause || null;
  }
}

function buildGeminiHistory(conversationHistory = []) {
  if (!Array.isArray(conversationHistory) || conversationHistory.length === 0) {
    return [];
  }

  return conversationHistory
    .filter((entry) => entry && typeof entry.content === 'string')
    .map((entry) => ({
      // Gemini supports "user" and "model" roles for chat history.
      role: entry.role === 'model' ? 'model' : 'user',
      parts: [{ text: entry.content.trim() }]
    }))
    .filter((entry) => entry.parts[0].text.length > 0);
}

function mapGeminiError(error) {
  const message = String(error?.message || 'Gemini API request failed');
  const normalizedMessage = message.toLowerCase();

  // Surface rate limits with a dedicated status/code so callers can respond properly.
  if (
    normalizedMessage.includes('429') ||
    normalizedMessage.includes('rate limit') ||
    normalizedMessage.includes('quota')
  ) {
    return new GeminiServiceError('Gemini rate limit reached. Please try again shortly.', {
      code: 'GEMINI_RATE_LIMIT',
      httpStatus: 429,
      details: message,
      cause: error
    });
  }

  // Treat key/auth-related failures as configuration/authentication issues.
  if (
    normalizedMessage.includes('api key') ||
    normalizedMessage.includes('permission') ||
    normalizedMessage.includes('unauthorized') ||
    normalizedMessage.includes('403')
  ) {
    return new GeminiServiceError('Gemini authentication failed. Check GEMINI_API_KEY.', {
      code: 'GEMINI_AUTH_ERROR',
      httpStatus: 401,
      details: message,
      cause: error
    });
  }

  return new GeminiServiceError('Gemini request failed due to an upstream error.', {
    code: 'GEMINI_API_ERROR',
    httpStatus: 500,
    details: message,
    cause: error
  });
}

function createModel({ apiKey, modelName, genAiFactory = (key) => new GoogleGenerativeAI(key) }) {

  if (!apiKey) {
    throw new GeminiServiceError('GEMINI_API_KEY is required to call Gemini.', {
      code: 'GEMINI_CONFIG_ERROR',
      httpStatus: 500
    });
  }

  // Injecting factory enables deterministic tests without the live SDK client.
  const genAi = genAiFactory(apiKey);
  return genAi.getGenerativeModel({
    model: modelName,
    // System instruction defines Stocky's behavior and safety guardrails per request.
    systemInstruction: TRADING_MENTOR_SYSTEM_PROMPT
  });
}

export function createGeminiService(options = {}) {
  // Use nullish coalescing so explicit empty strings do not silently fall back.
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  // Allow env-based model pinning for quick migrations without code edits.
  const modelName = options.modelName ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL_NAME;
  // Model injection keeps unit tests fast and deterministic without live API calls.
  const model = options.model || createModel({
    apiKey,
    modelName,
    genAiFactory: options.genAiFactory
  });

  return {
    async chat({ message, conversationHistory = [] } = {}) {
      const trimmedMessage = typeof message === 'string' ? message.trim() : '';

      if (!trimmedMessage) {
        throw new GeminiServiceError('A non-empty message is required.', {
          code: 'GEMINI_VALIDATION_ERROR',
          httpStatus: 400
        });
      }

      try {
        const history = buildGeminiHistory(conversationHistory);
        const session = model.startChat({ history });
        const result = await session.sendMessage(trimmedMessage);
        const replyText = result?.response?.text?.().trim();

        if (!replyText) {
          throw new GeminiServiceError('Gemini returned an empty response.', {
            code: 'GEMINI_EMPTY_RESPONSE',
            httpStatus: 502
          });
        }

        return {
          // Keep payload extensible for future metadata/disclaimer fields.
          reply: replyText,
          model: modelName,
          provider: 'google-gemini',
          usage: result?.response?.usageMetadata || null,
          finishReason: result?.response?.candidates?.[0]?.finishReason || null
        };
      } catch (error) {
        if (error instanceof GeminiServiceError) {
          throw error;
        }

        throw mapGeminiError(error);
      }
    }
  };
}

export async function testGeminiConnection(options = {}) {
  // Lightweight health check to confirm API connectivity from the server.
  const service = options.service || createGeminiService(options);
  return service.chat({
    message: options.message || 'Hello from Stocked server. Please reply with one sentence.'
  });
}
