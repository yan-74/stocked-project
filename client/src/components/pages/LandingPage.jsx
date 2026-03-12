import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import "./LandingPage.css";

export default function LandingPage() {
  const { isLoggedIn } = useAuth();

  // Keep CTA behavior auth-aware so logged-in users continue directly to the app.
  const primaryCta = isLoggedIn
    ? { to: "/dashboard", label: "Go to Dashboard ->" }
    : { to: "/register", label: "Sign Up Free ->" };

  return (
    <section className="landing-page" aria-label="Landing page hero">
      {/* Decorative blur layers create the premium editorial atmosphere behind hero content. */}
      <div className="landing-glow landing-glow-left" aria-hidden="true" />
      <div className="landing-glow landing-glow-right" aria-hidden="true" />

      <div className="landing-shell">
        <p className="landing-eyebrow">Stocked Learning Platform</p>
        <h1 className="landing-title">Learn Trading Without the Risk</h1>
        <p className="landing-subtitle">
          Practice with real market data, build confidence through guided lessons, and grow your
          skills before ever using real money.
        </p>

        <div className="landing-actions">
          <Link className="landing-btn landing-btn-primary" to={primaryCta.to}>
            {primaryCta.label}
          </Link>
          <Link className="landing-btn landing-btn-secondary" to="/courses">
            Explore Courses
          </Link>
        </div>
      </div>
    </section>
  );
}
