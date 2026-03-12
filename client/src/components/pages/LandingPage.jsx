import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import "./LandingPage.css";

const FEATURE_HIGHLIGHTS = [
  {
    icon: "courses",
    title: "Guided Trading Courses",
    description:
      "Build your market foundation with structured lessons designed for beginner-to-advanced learners.",
  },
  {
    icon: "sandbox",
    title: "Practice Trading Sandbox",
    description:
      "Apply concepts in a risk-free simulator and test ideas without exposing real capital.",
  },
  {
    icon: "portfolio",
    title: "Portfolio Tracking",
    description:
      "Monitor your virtual positions, performance changes, and allocation habits as you improve.",
  },
  {
    icon: "realtime",
    title: "Real-Time Market Data",
    description:
      "Learn with live quote context so your practice sessions stay connected to actual market movement.",
  },
];

function FeatureIcon({ type }) {
  const commonProps = {
    className: "landing-feature-svg",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    focusable: "false",
  };

  // Keep the icon set lightweight and local by using inline SVG glyphs.
  switch (type) {
    case "courses":
      return (
        <svg {...commonProps}>
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v14.5a1.5 1.5 0 0 1-1.5 1.5H6.5A2.5 2.5 0 0 1 4 17.5z" />
          <path d="M7 7h9" />
          <path d="M7 11h9" />
          <path d="M7 15h6" />
        </svg>
      );
    case "sandbox":
      return (
        <svg {...commonProps}>
          <path d="M4 8.5 12 4l8 4.5-8 4.5z" />
          <path d="M4 8.5V15l8 5 8-5V8.5" />
          <path d="M12 13v7" />
        </svg>
      );
    case "portfolio":
      return (
        <svg {...commonProps}>
          <path d="M4 7.5h16" />
          <path d="M6 7.5V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1.5" />
          <rect x="4" y="7.5" width="16" height="12.5" rx="2" />
          <path d="M10 13h4" />
        </svg>
      );
    case "realtime":
      return (
        <svg {...commonProps}>
          <path d="M4 17.5h16" />
          <path d="m6 15 4-4 3 3 5-6" />
          <path d="m15.8 8 2.2.2-.2 2.2" />
        </svg>
      );
    default:
      return null;
  }
}

function CtaArrowIcon() {
  return (
    <svg
      className="landing-cta-arrow"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 10h11" />
      <path d="m11 6 4 4-4 4" />
    </svg>
  );
}

export default function LandingPage() {
  const { isLoggedIn } = useAuth();
  const featureSectionRef = useRef(null);

  // Keep CTA behavior auth-aware so logged-in users continue directly to the app.
  const primaryCta = isLoggedIn
    ? { to: "/dashboard", label: "Go to Dashboard" }
    : { to: "/register", label: "Sign Up Free" };
  // Final CTA keeps a stronger conversion-focused copy while preserving route behavior.
  const finalCta = isLoggedIn
    ? { to: "/dashboard", label: "Go to Dashboard" }
    : { to: "/register", label: "Create Free Account" };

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
            <span>{primaryCta.label}</span>
            <CtaArrowIcon />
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
                <FeatureIcon type={feature.icon} />
              </span>
              <h3 className="landing-feature-title">{feature.title}</h3>
              <p className="landing-feature-description">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-final-cta" aria-label="Final call to action">
        <p className="landing-final-cta-kicker">Ready to Begin?</p>
        <h2 className="landing-final-cta-title">Ready to Start Your Trading Journey?</h2>
        <p className="landing-final-cta-description">
          Join Stocked to learn faster, practice with confidence, and build habits before risking
          real money.
        </p>
        <Link className="landing-final-cta-button" to={finalCta.to}>
          <span>{finalCta.label}</span>
          <CtaArrowIcon />
        </Link>
      </section>
    </section>
  );
}
