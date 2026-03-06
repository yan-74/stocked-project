import { useEffect, useState } from "react";
import "./BadgeNotification.css";
import achievementSound from "../assets/Sounds/Xbox 360 Achievement_ Notification.mp3";

export default function BadgeNotification({ badge, onClose }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Play sound
    const audio = new Audio(achievementSound);
    audio.volume = 0.5;
    audio.play().catch(err => console.log("Audio play failed:", err));

    // Slide in
    setTimeout(() => setIsVisible(true), 10);

    // Slide out after 4 seconds
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 500); // Wait for slide-out animation
    }, 4000);

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`badge-notification ${isVisible ? "visible" : ""}`}>
      <div className="badge-notification-content">
        <div className="badge-notification-icon">
          <img src={badge.img} alt={badge.label} />
        </div>
        <div className="badge-notification-text">
          <div className="badge-notification-title">🎉 Badge Unlocked!</div>
          <div className="badge-notification-badge-name">{badge.label}</div>
          <div className="badge-notification-description">{badge.description}</div>
        </div>
      </div>
    </div>
  );
}