import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import Skeleton from "../common/Skeleton";
import "./Partners.css";

// Derives 1–2 character initials from a username for the avatar fallback.
function getInitials(username) {
  if (!username) return "?";
  const words = username.split(/[\s._-]+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return username.slice(0, 2).toUpperCase();
}

export default function Partners() {
  const { isLoggedIn, isPartner } = useAuth();

  const [partners, setPartners] = useState([]);
  const [stats, setStats] = useState({ partner_count: 0, course_count: 0, lesson_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Tracks which partner card is currently expanded (by partner id).
  const [expandedId, setExpandedId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchPartners() {
      try {
        const res = await fetch("/api/partners");
        if (!res.ok) throw new Error(`Failed to load partners (${res.status})`);
        const data = await res.json();
        if (active) {
          setPartners(data.partners || []);
          setStats(data.stats || { partner_count: 0, course_count: 0, lesson_count: 0 });
        }
      } catch (err) {
        console.error("Error fetching partners:", err);
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchPartners();
    return () => { active = false; };
  }, []);

  // Client-side search: filter partners by name, bio, or course titles.
  const filtered = searchTerm.trim()
    ? partners.filter((p) => {
        const term = searchTerm.toLowerCase();
        if (p.username?.toLowerCase().includes(term)) return true;
        if (p.bio?.toLowerCase().includes(term)) return true;
        return p.courses?.some((c) => c.title?.toLowerCase().includes(term));
      })
    : partners;

  // Collapse the expanded card if it gets filtered out by a search change.
  useEffect(() => {
    if (expandedId && !filtered.some((p) => p.id === expandedId)) {
      setExpandedId(null);
    }
  }, [filtered, expandedId]);

  // Toggle a card open/closed; only one can be expanded at a time.
  function toggleExpand(partnerId) {
    setExpandedId((prev) => (prev === partnerId ? null : partnerId));
  }

  // CTA destination depends on auth state.
  function getCtaProps() {
    if (!isLoggedIn) return { to: "/register?accountType=partner", label: "Become a Partner →" };
    if (!isPartner) return { to: "/billing", label: "Become a Partner →" };
    return null; // Partners don't see the CTA
  }

  const ctaProps = getCtaProps();

  return (
    <section className="partners-page" aria-label="Partner Hub">
      {/* Left sidebar with page header, search, stats, and CTA */}
      <aside className="partners-sidebar">
        <p className="partners-kicker">Community</p>
        <h1 className="partners-title">Partner{"\n"}Educators</h1>
        <p className="partners-description">
          Courses built by traders &amp; educators in the Stocked community.
        </p>

        {/* Search input */}
        <div className="partners-search-wrap">
          <span className="partners-search-icon" aria-hidden="true">🔍</span>
          <input
            className="partners-search-input"
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search partners or courses"
          />
        </div>

        {/* Aggregate stats */}
        <div className="partners-stats">
          <div className="partners-stat">
            <span className="partners-stat-value partners-stat-value--accent">
              {loading ? "—" : stats.partner_count}
            </span>
            <span className="partners-stat-label">Partners</span>
          </div>
          <div className="partners-stat">
            <span className="partners-stat-value">
              {loading ? "—" : stats.course_count}
            </span>
            <span className="partners-stat-label">Courses</span>
          </div>
        </div>

        {/* "Become a Partner" CTA — hidden for partners */}
        {ctaProps && (
          <div className="partners-cta-wrap">
            <p className="partners-cta-text">Want to share your trading knowledge?</p>
            <Link className="partners-cta-button" to={ctaProps.to}>
              {ctaProps.label}
            </Link>
          </div>
        )}
      </aside>

      {/* Main content area: card grid, loading, error, and empty states */}
      <div className="partners-content">
        {loading && (
          <div className="partners-grid">
            {/* Skeleton cards mimic the collapsed card layout while loading */}
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="partners-card partners-card--skeleton">
                <div className="partners-card-header">
                  <Skeleton width={44} height={44} rounded="50%" />
                  <div style={{ flex: 1 }}>
                    <Skeleton width="60%" height={16} rounded={4} />
                    <Skeleton width="30%" height={12} rounded={4} className="partners-skeleton-gap" />
                  </div>
                </div>
                <Skeleton width="90%" height={12} rounded={4} className="partners-skeleton-gap" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="partners-empty">
            <p className="partners-empty-text">Something went wrong loading partners.</p>
            <button
              className="partners-retry-btn"
              type="button"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="partners-empty">
            {searchTerm.trim() ? (
              <>
                <p className="partners-empty-text">
                  No partners or courses match your search.
                </p>
                <button
                  className="partners-clear-btn"
                  type="button"
                  onClick={() => setSearchTerm("")}
                >
                  Clear search
                </button>
              </>
            ) : (
              <p className="partners-empty-text">
                No partner educators yet. Be the first!
              </p>
            )}
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="partners-grid">
            {filtered.map((partner) => {
              const isExpanded = expandedId === partner.id;
              const courseCount = partner.courses?.length ?? 0;

              return (
                <article
                  key={partner.id}
                  className={`partners-card${isExpanded ? " partners-card--expanded" : ""}`}
                >
                  {/* Clickable card header — toggles the accordion */}
                  <button
                    type="button"
                    className="partners-card-toggle"
                    onClick={() => toggleExpand(partner.id)}
                    aria-expanded={isExpanded}
                    aria-controls={`partner-detail-${partner.id}`}
                  >
                    <div className="partners-card-header">
                      {/* Avatar: profile image with initials fallback */}
                      <div className="partners-avatar">
                        {partner.avatar_url ? (
                          <img
                            src={partner.avatar_url}
                            alt=""
                            className="partners-avatar-img"
                            onError={(e) => {
                              e.target.style.display = "none";
                              e.target.nextElementSibling.style.display = "grid";
                            }}
                          />
                        ) : null}
                        <span
                          className="partners-avatar-initials"
                          style={partner.avatar_url ? { display: "none" } : undefined}
                          aria-hidden="true"
                        >
                          {getInitials(partner.username)}
                        </span>
                      </div>

                      <div className="partners-card-info">
                        <h2 className="partners-card-name">{partner.username}</h2>
                        <p className="partners-card-count">
                          {courseCount} {courseCount === 1 ? "course" : "courses"}
                        </p>
                      </div>

                      {/* Chevron rotates 180° via CSS when expanded */}
                      <span className="partners-card-chevron" aria-hidden="true">▼</span>
                    </div>

                    {/* Bio shown below the header in collapsed state */}
                    {partner.bio && (
                      <p className="partners-card-bio">{partner.bio}</p>
                    )}
                  </button>

                  {/* Animated accordion wrapper: grid-template-rows transitions from 0fr to 1fr */}
                  <div
                    className={`partners-card-expand${isExpanded ? " partners-card-expand--open" : ""}`}
                    id={`partner-detail-${partner.id}`}
                    role="region"
                    aria-hidden={!isExpanded}
                  >
                    <div className="partners-card-expand-inner">
                      <div className="partners-card-detail">
                        {courseCount === 0 ? (
                          <p className="partners-card-no-courses">
                            This partner hasn&apos;t published any courses yet.
                          </p>
                        ) : (
                          <div className="partners-course-grid">
                            {partner.courses.map((course) => (
                              <Link
                                key={course.id}
                                to={`/courses/${course.id}`}
                                className="partners-course-row"
                                tabIndex={isExpanded ? 0 : -1}
                              >
                                <div className="partners-course-info">
                                  <span className="partners-course-title">{course.title}</span>
                                  <span className="partners-course-meta">
                                    {course.lesson_count} {course.lesson_count === 1 ? "lesson" : "lessons"}
                                    {" · "}
                                    <span className={`partners-difficulty partners-difficulty--${course.difficulty}`}>
                                      {course.difficulty
                                        ? course.difficulty.charAt(0).toUpperCase() + course.difficulty.slice(1)
                                        : ""}
                                    </span>
                                  </span>
                                </div>
                                <span className="partners-course-arrow" aria-hidden="true">→</span>
                              </Link>
                            ))}
                          </div>
                        )}

                        <div className="partners-card-footer">
                          <Link
                            to={`/profile/${partner.id}`}
                            className="partners-profile-link"
                            tabIndex={isExpanded ? 0 : -1}
                          >
                            View Full Profile →
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {/* Mobile-only CTA appears below the card list at narrow breakpoints */}
        {!loading && ctaProps && (
          <div className="partners-cta-mobile">
            <p className="partners-cta-text">Want to share your trading knowledge?</p>
            <Link className="partners-cta-button" to={ctaProps.to}>
              {ctaProps.label}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
