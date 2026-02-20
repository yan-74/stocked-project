import { NavLink } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import candlestickLogo from "./assets/Icons/candlestick-logo.png";
import "./Header.css";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/courses", label: "Learn" },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/sandbox", label: "Sandbox" },
  { to: "/about", label: "About Us" },
];

const TEMP_STREAK = 0;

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
  const { isLoggedIn, logout, user } = useAuth();
  const initials = getAvatarInitials(user);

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
              🔥 Streak: {TEMP_STREAK}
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
              Sign Up Free
            </NavLink>
          </>
        )}
        </div>
      </nav>
    </header>
  );
}
