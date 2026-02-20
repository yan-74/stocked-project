import React from 'react';
import './ProgressBar.css';

export function ProgressBar({ percent = 0, label }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));

  return (
    <div className="progress-bar-container">
      {label && <div className="progress-bar-label">{label}</div>}
      <div className="progress-bar-track">
        <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="progress-bar-percent">{pct}%</div>
    </div>
  );
}

export default ProgressBar;
