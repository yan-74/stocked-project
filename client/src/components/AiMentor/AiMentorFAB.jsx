export default function AiMentorFAB({ onClick }) {
  return (
    <button
      type="button"
      className="ai-mentor-fab"
      onClick={onClick}
      aria-label="Open Stocked Mentor chat"
      title="Chat with Stocky"
    >
      {/* Inline SVG keeps the icon local and lightweight. */}
      <svg
        className="ai-mentor-fab-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M7 19.5c-2.2 0-4-1.8-4-4v-8c0-2.2 1.8-4 4-4h10c2.2 0 4 1.8 4 4v8c0 2.2-1.8 4-4 4h-4l-4 3v-3z" />
        <path d="M8 9h8" />
        <path d="M8 13h5" />
      </svg>
    </button>
  );
}
