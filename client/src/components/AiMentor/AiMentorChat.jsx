import { useEffect, useMemo, useRef, useState } from 'react';

const WELCOME_MESSAGE =
  "Hi! I'm Stocky, your trading mentor. Ask me anything about stocks, risk management, or trading strategy fundamentals.";

function StockyAvatar() {
  return (
    <span className="ai-mentor-avatar" aria-hidden="true">
      <svg
        className="ai-mentor-avatar-svg"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        <circle cx="16" cy="16" r="14" fill="url(#stockyAvatarFill)" />
        <circle cx="11.5" cy="13" r="1.4" fill="#DDEBFF" />
        <circle cx="20.5" cy="13" r="1.4" fill="#DDEBFF" />
        <path d="M10.5 18.5C11.8 20.2 13.8 21.2 16 21.2C18.2 21.2 20.2 20.2 21.5 18.5" stroke="#DDEBFF" strokeWidth="1.8" strokeLinecap="round" />
        <defs>
          <linearGradient id="stockyAvatarFill" x1="6" y1="5" x2="26" y2="27" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4F8BFF" />
            <stop offset="1" stopColor="#335FCC" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

export default function AiMentorChat({ isOpen, onClose }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [isResponding, setIsResponding] = useState(false);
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

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedDraft = draft.trim();
    if (!trimmedDraft || isResponding) return;

    setDraft('');
    setMessages((previous) => [...previous, { role: 'user', content: trimmedDraft }]);
    setIsResponding(true);

    // Temporary mock mentor response until API integration step is connected.
    window.setTimeout(() => {
      setMessages((previous) => [
        ...previous,
        {
          role: 'model',
          content: 'Great question. In the next step, this chat will call the backend mentor endpoint in real time.'
        }
      ]);
      setIsResponding(false);
    }, 550);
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
          <h2 className="ai-mentor-title">Stocked Mentor</h2>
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
                <div className={`ai-mentor-message ai-mentor-message-${message.role}`}>
                  {message.content}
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

        <form className="ai-mentor-form" onSubmit={handleSubmit}>
          <label htmlFor="ai-mentor-input" className="ai-mentor-input-label">
            Message Stocky
          </label>
          <div className="ai-mentor-input-row">
            <input
              id="ai-mentor-input"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about trading concepts..."
              className="ai-mentor-input"
              disabled={isResponding}
            />
            <button type="submit" className="ai-mentor-send" disabled={!draft.trim() || isResponding}>
              Send
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
