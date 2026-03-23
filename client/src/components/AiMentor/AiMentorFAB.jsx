export default function AiMentorFAB({ onClick }) {
  return (
    <button
      type="button"
      className="ai-mentor-fab"
      onClick={onClick}
      aria-label="Open Stocked Mentor chat"
      title="Chat with Stocky"
    >
      {/* Reuse Stocky's robot styling so FAB matches chat avatar identity. */}
      <svg
        className="ai-mentor-fab-icon"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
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
    </button>
  );
}
