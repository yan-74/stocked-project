import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import candlestickLogo from "./assets/Icons/candlestick-logo.png";
import { supabase } from "./supabaseClient";
import { STREAK_REFRESH_EVENT } from "./utils/streakRefresh";
import "./Header.css";

const NAV_ITEMS = [
  // Dashboard now lives on its own route; root is the landing page.
  { to: "/dashboard", label: "Dashboard", end: true },
  { to: "/courses", label: "Learn" },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/sandbox", label: "Sandbox" },
  { to: "/partners", label: "Partners" },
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

function formatLastActiveDate(dateString) {
  if (!dateString) {
    return "No activity yet";
  }

  const parsed = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function Header() {
  const { isLoggedIn, isPartner, roleLoaded, logout, user, session } = useAuth();
  const initials = getAvatarInitials(user);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [streak, setStreak] = useState(0);
  const [streakLoading, setStreakLoading] = useState(false);
  const [lastActiveDate, setLastActiveDate] = useState(null);
  const [isStreakPopoverOpen, setIsStreakPopoverOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const streakPopoverRef = useRef(null);
  const showLearnLink = !isLoggedIn || (roleLoaded && !isPartner);
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.to === "/courses") {
      return showLearnLink;
    }
    return true;
  });

  useEffect(() => {
    let active = true;

    const loadAvatar = async () => {
      const metadataAvatar = (
        user?.user_metadata?.avatar_url ||
        user?.user_metadata?.picture ||
        ""
      ).trim();

      if (!isLoggedIn || !user?.id) {
        if (active) {
          setAvatarUrl("");
        }
        return;
      }

      if (metadataAvatar && active) {
        setAvatarUrl(metadataAvatar);
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (active) {
          const profileAvatar = typeof data?.avatar_url === "string" ? data.avatar_url.trim() : "";
          setAvatarUrl(profileAvatar || metadataAvatar);
        }
      } catch (error) {
        console.error("Failed to fetch avatar:", error);
        if (active && !metadataAvatar) {
          setAvatarUrl("");
        }
      }
    };

    void loadAvatar();

    return () => {
      active = false;
    };
  }, [isLoggedIn, user?.id, user?.user_metadata?.avatar_url, user?.user_metadata?.picture]);

  useEffect(() => {
    let active = true;

    const loadStreak = async () => {
      if (!isLoggedIn || !user?.id || !session?.access_token) {
        if (active) {
          setStreak(0);
          setLastActiveDate(null);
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
          setLastActiveDate(data.last_active_date ?? null);
        }
      } catch (error) {
        console.error("Failed to fetch streak:", error);
        if (active) {
          setStreak(0);
          setLastActiveDate(null);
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

  useEffect(() => {
    if (!isLoggedIn) {
      setIsStreakPopoverOpen(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isStreakPopoverOpen) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (!streakPopoverRef.current?.contains(event.target)) {
        setIsStreakPopoverOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsStreakPopoverOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isStreakPopoverOpen]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);


  return (
    <header className="app-header">
      <nav className="app-nav" aria-label="Primary">
        <NavLink to="/" className="app-logo" end>
          <img src={candlestickLogo} alt="" style={{ width: 28, height: 28 }} />
          <strong>Stocked</strong>
        </NavLink>

        <div className="app-nav-links">
          {visibleNavItems.map((item) => (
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
            <div className="streak-popover-wrap" ref={streakPopoverRef}>
              <button
                type="button"
                className={`streak-pill streak-pill-button${isStreakPopoverOpen ? " open" : ""}`}
                aria-label="Current streak"
                aria-expanded={isStreakPopoverOpen}
                aria-haspopup="dialog"
                onClick={() => setIsStreakPopoverOpen((open) => !open)}
              >
                <span className="streak-pill-flame" aria-hidden="true">🔥</span>
                <span className="streak-pill-copy">
                  <span className="streak-pill-label">Streak</span>
                  {streakLoading ? (
                    <span className="streak-pill-loading" aria-hidden="true" />
                  ) : (
                    <span className="streak-pill-value-group">
                      <span className="streak-pill-value">{streak}</span>
                      <span className="streak-pill-unit">{streak === 1 ? "DAY" : "DAYS"}</span>
                    </span>
                  )}
                </span>
              </button>
              {isStreakPopoverOpen && (
                <div className="streak-popover" role="dialog" aria-label="Streak details">
                  <p className="streak-popover-title">Streak Details</p>
                  <p className="streak-popover-row">
                    <span>Current streak</span>
                    <strong>{streakLoading ? "..." : streak}</strong>
                  </p>
                  <p className="streak-popover-row">
                    <span>Last active</span>
                    <strong>{streakLoading ? "Loading..." : formatLastActiveDate(lastActiveDate)}</strong>
                  </p>
                  <p className="streak-popover-help">
                    Your streak grows when you log in, complete lesson activity, or make a practice trade.
                  </p>
                </div>
              )}
            </div>
            <NavLink
              to="/profile"
              className="avatar-link"
              aria-label="Go to profile"
              title="Profile"
            >
              <div className="avatar-circle" aria-label={avatarUrl ? "User profile image" : "User avatar initials"}>
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    className="avatar-image"
                    onError={() => setAvatarUrl("")}
                  />
                ) : (
                  initials
                )}
              </div>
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

        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open mobile menu"
          aria-expanded={isMobileMenuOpen}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </nav>

      {isMobileMenuOpen && (
        <div className="mobile-menu-backdrop" onClick={closeMobileMenu} aria-hidden="true" />
      )}

      <div 
        className={`mobile-menu-drawer ${isMobileMenuOpen ? "open" : ""}`}
        role="dialog"
        aria-label="Navigation Menu"
        aria-modal="true"
      >
        <div className="mobile-menu-header">
          <span className="mobile-menu-title">Menu</span>
          <button 
            type="button" 
            className="mobile-menu-close" 
            onClick={closeMobileMenu}
            aria-label="Close menu"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        
        <div className="mobile-menu-content">
          <div className="mobile-nav-links">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
                onClick={closeMobileMenu}
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="mobile-nav-actions">
            {isLoggedIn ? (
              <>
                <div className="streak-popover-wrap">
                  <button
                    type="button"
                    className="streak-pill streak-pill-button"
                    aria-label="Current streak"
                  >
                    <span className="streak-pill-flame" aria-hidden="true">🔥</span>
                    <span className="streak-pill-copy">
                      <span className="streak-pill-label">Streak</span>
                      {streakLoading ? (
                        <span className="streak-pill-loading" aria-hidden="true" />
                      ) : (
                        <span className="streak-pill-value-group">
                          <span className="streak-pill-value">{streak}</span>
                          <span className="streak-pill-unit">{streak === 1 ? "DAY" : "DAYS"}</span>
                        </span>
                      )}
                    </span>
                  </button>
                  <p className="mobile-last-active">
                    Last active: {streakLoading ? "..." : formatLastActiveDate(lastActiveDate)}
                  </p>
                </div>

                <NavLink
                  to="/profile"
                  className="mobile-avatar-link"
                  onClick={closeMobileMenu}
                >
                  <div className="avatar-circle" aria-label={avatarUrl ? "User profile image" : "User avatar initials"}>
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Profile"
                        className="avatar-image"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <span>Profile</span>
                </NavLink>

                <button type="button" className="btn-outline mobile-logout-btn" onClick={() => { logout(); closeMobileMenu(); }}>
                  Logout
                </button>
              </>
            ) : (
              <div className="mobile-auth-buttons">
                <NavLink to="/login" className={authLinkClass("btn-outline")} onClick={closeMobileMenu}>
                  Log In
                </NavLink>
                <NavLink to="/register" className={authLinkClass("btn-primary")} onClick={closeMobileMenu}>
                  Register
                </NavLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
