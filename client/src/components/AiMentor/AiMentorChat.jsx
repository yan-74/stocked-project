import { useEffect, useMemo, useRef, useState } from 'react';

const WELCOME_MESSAGE =
  "Hi! I'm Stocky, your trading mentor. Ask me anything about stocks, risk management, or trading strategy fundamentals.";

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
            ×
          </button>
        </header>

        <div className="ai-mentor-messages" aria-live="polite">
          {visibleMessages.map((message, index) => (
            <article
              key={`${message.role}-${index}`}
              className={`ai-mentor-message ai-mentor-message-${message.role}`}
            >
              {message.content}
            </article>
          ))}

          {isResponding ? (
            <article className="ai-mentor-message ai-mentor-message-model ai-mentor-message-loading">
              Stocky is thinking...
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
