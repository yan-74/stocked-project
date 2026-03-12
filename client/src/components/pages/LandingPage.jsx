import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import "./LandingPage.css";

export default function LandingPage() {
  const { isLoggedIn } = useAuth();

  // Keep shell copy intentionally simple so later landing issues can expand it.
  const primaryCta = isLoggedIn
    ? { to: "/dashboard", label: "Go to Dashboard" }
    : { to: "/register", label: "Sign Up Free" };

  return (
    <section className="landing-page" aria-label="Landing page">
      <div className="landing-shell">
        <p className="landing-eyebrow">Welcome to Stocked</p>
        <h1 className="landing-title">Learn trading without risking real money.</h1>
        <p className="landing-subtitle">
          Explore the platform, review courses, and practice in a safe environment.
        </p>

        <div className="landing-actions">
          <Link className="landing-btn landing-btn-primary" to={primaryCta.to}>
            {primaryCta.label}
          </Link>
          <Link className="landing-btn landing-btn-secondary" to="/courses">
            Start Learning
          </Link>
        </div>
      </div>
    </section>
  );
}
