import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import Skeleton from "../common/Skeleton";
import "./ResetPasswordRequest.css";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function ResetPasswordRequest() {
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);

  useEffect(() => {
    const prefill = location.state?.prefillEmail;
    if (prefill) setEmail(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trimmedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setMsg("Please enter a valid email.");
      return;
    }

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });

      if (error) throw error;

      setMsg("If that email exists, we sent a password reset link. Check your inbox.");
      setIsRateLimited(false);
    } catch (err) {
      const errorMessage = err?.message || "Failed to send reset email.";
      
      // Check if it's a rate limit error
      if (errorMessage.toLowerCase().includes("rate limit") || 
          (errorMessage.toLowerCase().includes("email") && errorMessage.toLowerCase().includes("limit"))) {
        setIsRateLimited(true);
      } else {
        setMsg(errorMessage);
        setIsRateLimited(false);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reset-password-request-page">
      <div className="reset-password-request-container">
        <div className="reset-password-request-card">
          <h2 className="reset-password-request-title">Reset Password</h2>
          <p className="reset-password-request-subtitle">
            Enter your email address and we'll send you a link to reset your password.
          </p>

          <form onSubmit={onSubmit} className="reset-password-request-form">
            <input
              placeholder="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
            />

            <button type="submit" disabled={loading} className="reset-password-request-submit-btn">
              {loading ? (
                <span className="reset-password-request-submit-skeleton-wrap" aria-live="polite">
                  <span className="reset-password-request-submit-sr-only">Sending...</span>
                  <Skeleton className="reset-password-request-submit-skeleton" height={16} width="5.4rem" />
                </span>
              ) : (
                "Send reset link"
              )}
            </button>

            {(msg || isRateLimited) && (
              <div className={`reset-password-request-message ${
                isRateLimited ? "error" : 
                (msg.includes("Failed") || msg.includes("valid") ? "error" : "success")
              }`}>
                {isRateLimited ? (
                  <>
                    <strong>⚠️ Email service rate limit exceeded.</strong>
                    <br />
                    Our authentication service has reached its hourly email limit. 
                    Please check back in approximately 1 hour.
                    <br />
                    <small style={{ opacity: 0.8, fontSize: '0.8em' }}>
                      Alternatively, try <Link to="/login" style={{ color: '#4ade80', textDecoration: 'underline' }}>logging in</Link> or <Link to="/register" style={{ color: '#4ade80', textDecoration: 'underline' }}>sign up with Google</Link> instead.
                    </small>
                  </>
                ) : (
                  msg
                )}
              </div>
            )}
          </form>

          <hr className="reset-password-request-divider" />
          <div className="reset-password-request-links">
            <div className="reset-password-request-link">
              <Link to="/login">Back to login</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
