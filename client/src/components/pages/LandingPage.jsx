import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import "./LandingPage.css";

const FEATURE_HIGHLIGHTS = [
  {
    icon: "CR",
    title: "Guided Trading Courses",
    description:
      "Build your market foundation with structured lessons designed for beginner-to-advanced learners.",
  },
  {
    icon: "SB",
    title: "Practice Trading Sandbox",
    description:
      "Apply concepts in a risk-free simulator and test ideas without exposing real capital.",
  },
  {
    icon: "PF",
    title: "Portfolio Tracking",
    description:
      "Monitor your virtual positions, performance changes, and allocation habits as you improve.",
  },
  {
    icon: "RT",
    title: "Real-Time Market Data",
    description:
      "Learn with live quote context so your practice sessions stay connected to actual market movement.",
  },
];

export default function LandingPage() {
  const { isLoggedIn } = useAuth();
  const featureSectionRef = useRef(null);

  // Keep CTA behavior auth-aware so logged-in users continue directly to the app.
  const primaryCta = isLoggedIn
    ? { to: "/dashboard", label: "Go to Dashboard ->" }
    : { to: "/register", label: "Sign Up Free ->" };

  useEffect(() => {
    const section = featureSectionRef.current;
    if (!section) return undefined;

    const cards = section.querySelectorAll(".landing-feature-card");
    // Respect reduced-motion settings by showing cards without reveal animation.
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      cards.forEach((card) => card.classList.add("is-visible"));
      return undefined;
    }

    // Reveal each card when it enters the viewport, then stop observing it.
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.2,
        rootMargin: "0px 0px -40px 0px",
      }
    );

    cards.forEach((card) => observer.observe(card));

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <section className="landing-page" aria-label="Landing page">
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

      <section
        ref={featureSectionRef}
        className="landing-features"
        aria-label="Feature highlights"
      >
        <div className="landing-features-header">
          <p className="landing-features-kicker">What You Can Do</p>
          <h2 className="landing-features-title">Everything You Need to Start Trading</h2>
        </div>

        <div className="landing-features-grid">
          {FEATURE_HIGHLIGHTS.map((feature, index) => (
            <article
              key={feature.title}
              className="landing-feature-card"
              style={{ transitionDelay: `${index * 80}ms` }}
            >
              <span className="landing-feature-icon" aria-hidden="true">
                {feature.icon}
              </span>
              <h3 className="landing-feature-title">{feature.title}</h3>
              <p className="landing-feature-description">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
