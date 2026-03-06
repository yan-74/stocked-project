import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import candlestickLogo from "./assets/Icons/candlestick-logo.png";
import { STREAK_REFRESH_EVENT } from "./utils/streakRefresh";
import "./Header.css";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/courses", label: "Learn" },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/sandbox", label: "Sandbox" },
  { to: "/about", label: "About Us" },
];

function getAvatarInitials(user) {
  const metadataName =
    user?.user_metadata?.username ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    "";
  const fallbackName = user?.email ? user.email.split("@")[0] : "";
  const source = (metadataName || fallbackName).trim();

  if (!source) return "U";

  const words = source
    .split(/[\s._-]+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

function navLinkClass({ isActive }) {
  return `app-nav-link${isActive ? " active" : ""}`;
}

function authLinkClass(baseClass) {
  return ({ isActive }) => `${baseClass}${isActive ? " active" : ""}`;
}

export default function Header() {
  const { isLoggedIn, logout, user, session } = useAuth();
  const initials = getAvatarInitials(user);
  const [streak, setStreak] = useState(0);
  const [streakLoading, setStreakLoading] = useState(false);

  useEffect(() => {
    let active = true;

    const loadStreak = async () => {
      if (!isLoggedIn || !user?.id || !session?.access_token) {
        if (active) {
          setStreak(0);
          setStreakLoading(false);
        }
        return;
      }

      setStreakLoading(true);
      try {
        const response = await fetch(`/api/user-info/${encodeURIComponent(user.id)}/streak`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to load streak (${response.status})`);
        }

        const data = await response.json();
        if (active) {
          setStreak(Number(data.current_streak) || 0);
        }
      } catch (error) {
        console.error("Failed to fetch streak:", error);
        if (active) {
          setStreak(0);
        }
      } finally {
        if (active) {
          setStreakLoading(false);
        }
      }
    };

    loadStreak();

    const handleStreakRefresh = () => {
      void loadStreak();
    };

    window.addEventListener(STREAK_REFRESH_EVENT, handleStreakRefresh);

    return () => {
      active = false;
      window.removeEventListener(STREAK_REFRESH_EVENT, handleStreakRefresh);
    };
  }, [isLoggedIn, session?.access_token, user?.id]);

  return (
    <header className="app-header">
      <nav className="app-nav" aria-label="Primary">
        <NavLink to="/" className="app-logo" end>
          <img src={candlestickLogo} alt="" style={{ width: 28, height: 28 }} />
          <strong>Stocked</strong>
        </NavLink>

        <div className="app-nav-links">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLinkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="app-nav-actions">
        {isLoggedIn ? (
          <>
            <div className="streak-pill" aria-label="Current streak">
              🔥 Streak: {streakLoading ? "..." : streak}
            </div>
            <div className="avatar-circle" aria-label="User avatar initials">
              {initials}
            </div>
            <NavLink to="/profile" className={authLinkClass("profile-link")}>
              Profile
            </NavLink>
            <button type="button" className="btn-outline" onClick={logout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={authLinkClass("btn-outline")}>
              Log In
            </NavLink>
            <NavLink to="/register" className={authLinkClass("btn-primary")}>
              Register
            </NavLink>
          </>
        )}
        </div>
      </nav>
    </header>
  );
}
