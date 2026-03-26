import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from '../../supabaseClient';

const WELCOME_MESSAGE =
  "Hi! I'm Stocky, your personal finance mentor. Ask me anything about stocks, risk management, or trading strategy fundamentals.";
const EDUCATIONAL_DISCLAIMER = 'For educational purposes only. Not financial advice.';
const MAX_HISTORY_MESSAGES = 20;
const DEFAULT_RATE_LIMIT_COOLDOWN_SECONDS = 10;

function buildConversationHistoryForApi(messages) {
  // Keep only user/model messages and trim history to protect token budget.
  return messages
    .filter((message) => (message.role === 'user' || message.role === 'model') && !message.isError)
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) => ({
      role: message.role,
      content: message.content
    }));
}

function mapErrorToFeedback(error) {
  if (error?.status === 429) {
    return {
      message: "You're sending messages too fast. Please wait a moment.",
      type: 'rate_limit',
      canRetry: false
    };
  }

  if (error?.status === 401) {
    return {
      message: 'Your session expired. Please log in again to continue chatting with Stocky.',
      type: 'auth',
      canRetry: false
    };
  }

  if (error?.status >= 500) {
    return {
      message: "I'm having trouble responding right now. Please try again.",
      type: 'server',
      canRetry: true
    };
  }

  if (String(error?.message || '').toLowerCase().includes('failed to fetch')) {
    return {
      message: "Can't connect to the mentor. Check your connection.",
      type: 'network',
      canRetry: true
    };
  }

  return {
    message: "Sorry, I'm having trouble right now. Try again in a moment.",
    type: 'generic',
    canRetry: false
  };
}

function StockyAvatar() {
  return (
    <span className="ai-mentor-avatar" aria-hidden="true">
      <svg
        className="ai-mentor-avatar-svg"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        {/* Friendly smiling robot avatar with Stocked dark/green palette (no orange). */}
        <rect x="12" y="18" width="40" height="32" rx="11" fill="#1C2730" stroke="#DCEEE3" strokeWidth="3" />
        <rect x="22" y="25" width="20" height="12" rx="6" fill="#DCEEE3" />
        <circle cx="28" cy="31" r="2.6" fill="#11161C" />
        <circle cx="36" cy="31" r="2.6" fill="#11161C" />
        <path d="M24 41C25.8 44.1 28.6 45.5 32 45.5C35.4 45.5 38.2 44.1 40 41" stroke="#DCEEE3" strokeWidth="3.2" strokeLinecap="round" />

        <rect x="26" y="10" width="12" height="6" rx="3" fill="#38A169" />
        <line x1="32" y1="8" x2="32" y2="5" stroke="#DCEEE3" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="4" r="2.5" fill="#4ADE80" />

        <rect x="7" y="28" width="6" height="12" rx="3" fill="#1C2730" stroke="#DCEEE3" strokeWidth="2.4" />
        <rect x="51" y="28" width="6" height="12" rx="3" fill="#1C2730" stroke="#DCEEE3" strokeWidth="2.4" />
      </svg>
    </span>
  );
}

function MarkdownMessage({ content }) {
  return (
    <div className="ai-mentor-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Keep links safe and readable inside chat bubbles.
          a: ({ ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default function AiMentorChat({ isOpen, onClose }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0);
  const [lastUserMessage, setLastUserMessage] = useState('');
  const scrollAnchorRef = useRef(null);

  const hasMessages = messages.length > 0;

  // Keep session chat state in memory while the app is open.
  const visibleMessages = useMemo(() => {
    if (hasMessages) return messages;
    return [{ role: 'model', content: WELCOME_MESSAGE }];
  }, [hasMessages, messages]);

  useEffect(() => {
    if (!isOpen) return undefined;

    // Escape key gives users a quick close behavior across pages.
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    scrollAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isOpen, visibleMessages, isResponding]);

  useEffect(() => {
    if (!rateLimitCountdown) return undefined;

    const timer = window.setInterval(() => {
      setRateLimitCountdown((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [rateLimitCountdown]);

  const sendMessage = async ({ messageText, isRetry = false }) => {
    const trimmedMessage = messageText.trim();
    if (!trimmedMessage || isResponding || rateLimitCountdown > 0) return;

    if (!isRetry) {
      setDraft('');
      setLastUserMessage(trimmedMessage);
      setMessages((previous) => [...previous, { role: 'user', content: trimmedMessage }]);
    }

    setIsResponding(true);

    // Keep a stable snapshot that includes the current user message.
    const historySnapshot = isRetry
      ? messages
      : [...messages, { role: 'user', content: trimmedMessage }];

    let parsedPayload = {};
    try {
      // Pull the latest access token right before the request to avoid stale auth headers.
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        throw sessionError;
      }

      const accessToken = data?.session?.access_token;
      if (!accessToken) {
        const authError = new Error('Missing access token');
        authError.status = 401;
        throw authError;
      }

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          message: trimmedMessage,
          conversationHistory: buildConversationHistoryForApi(historySnapshot)
        })
      });

      try {
        parsedPayload = await response.json();
      } catch {
        parsedPayload = {};
      }

      if (!response.ok) {
        const requestError = new Error(parsedPayload?.error || 'Failed to generate mentor response.');
        requestError.status = response.status;
        requestError.retryAfterSeconds = parsedPayload?.retryAfterSeconds;
        throw requestError;
      }

      const reply = typeof parsedPayload?.reply === 'string' ? parsedPayload.reply.trim() : '';
      if (!reply) {
        throw new Error('Empty mentor response');
      }

      setRateLimitCountdown(0);
      setMessages((previous) => [...previous, { role: 'model', content: reply }]);
    } catch (error) {
      const feedback = mapErrorToFeedback(error);
      const retryAfterSeconds = Number(error?.retryAfterSeconds);

      if (feedback.type === 'rate_limit') {
        setRateLimitCountdown(
          Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
            ? retryAfterSeconds
            : DEFAULT_RATE_LIMIT_COOLDOWN_SECONDS
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: 'model',
          content: feedback.message,
          isError: true,
          errorType: feedback.type,
          canRetry: feedback.canRetry
        }
      ]);
    } finally {
      setIsResponding(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    await sendMessage({ messageText: draft, isRetry: false });
  };

  const handleRetry = async () => {
    if (!lastUserMessage || isResponding || rateLimitCountdown > 0) return;
    await sendMessage({ messageText: lastUserMessage, isRetry: true });
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className={`ai-mentor-overlay${isOpen ? ' is-open' : ''}`}
      onClick={handleBackdropClick}
      aria-hidden={isOpen ? 'false' : 'true'}
    >
      <section className="ai-mentor-modal" role="dialog" aria-modal="true" aria-label="Stocked Mentor chat">
        <header className="ai-mentor-header">
          <h2 className="ai-mentor-title">Stocky</h2>
          <button
            type="button"
            className="ai-mentor-close"
            onClick={onClose}
            aria-label="Close mentor chat"
          >
            <svg
              className="ai-mentor-close-icon"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M5 5L15 15" />
              <path d="M15 5L5 15" />
            </svg>
          </button>
        </header>

        <div className="ai-mentor-messages" aria-live="polite">
          {visibleMessages.map((message, index) => {
            const isModelMessage = message.role === 'model';

            return (
              <article
                key={`${message.role}-${index}`}
                className={`ai-mentor-message-row${isModelMessage ? ' is-model' : ' is-user'}`}
              >
                {isModelMessage ? <StockyAvatar /> : null}
                <div className={`ai-mentor-message ai-mentor-message-${message.role}${message.isError ? ' ai-mentor-message-error' : ''}`}>
                  {isModelMessage ? <MarkdownMessage content={message.content} /> : message.content}
                  {message.errorType === 'rate_limit' && rateLimitCountdown > 0 ? (
                    <p className="ai-mentor-error-meta">Try again in {rateLimitCountdown}s</p>
                  ) : null}
                  {message.canRetry ? (
                    <button
                      type="button"
                      className="ai-mentor-retry"
                      onClick={handleRetry}
                      disabled={isResponding || rateLimitCountdown > 0}
                    >
                      Retry
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}

          {isResponding ? (
            <article className="ai-mentor-message-row is-model">
              <StockyAvatar />
              <div className="ai-mentor-message ai-mentor-message-model ai-mentor-message-loading">
                Stocky is thinking...
              </div>
            </article>
          ) : null}
          <div ref={scrollAnchorRef} />
        </div>

        <form className="ai-mentor-form" onSubmit={handleSubmit} autoComplete="off">
          <label htmlFor="ai-mentor-input" className="ai-mentor-input-label">
            Message Stocky
          </label>
          <div className="ai-mentor-input-row">
            <input
              id="ai-mentor-input"
              name="ai-mentor-message"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about trading concepts..."
              className="ai-mentor-input"
              autoComplete="new-password"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={isResponding || rateLimitCountdown > 0}
            />
            <button
              type="submit"
              className="ai-mentor-send"
              disabled={!draft.trim() || isResponding || rateLimitCountdown > 0}
            >
              Send
            </button>
          </div>
        </form>
        <p className="ai-mentor-disclaimer">{EDUCATIONAL_DISCLAIMER}</p>
      </section>
    </div>
  );
}
