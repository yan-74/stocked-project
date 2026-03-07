import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { validatePassword } from "../../auth/passwordRules";
import { validateUsername } from "../../auth/usernameValidator";
import PasswordField from "../common/PasswordField";
import Skeleton from "../common/Skeleton";
import "./Register.css";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [username, setUsername] = useState("");

  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const pwError = useMemo(() => validatePassword(pw), [pw]);
  const usernameError = useMemo(() => {
    if (!username.trim()) return null;
    return validateUsername(username);
  }, [username]);

  const canSubmit = useMemo(() => {
    const e = email.trim();
    if (!e || !isValidEmail(e)) return false;
    if (!pw || !confirm) return false;
    if (pw !== confirm) return false;
    if (pwError) return false;
    if (usernameError) return false;
    return true;
  }, [email, pw, confirm, pwError, usernameError]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setMsg("Please enter a valid email.");
      return;
    }
    if (!pw || !confirm) {
      setMsg("Password and confirm password are required.");
      return;
    }
    if (pw !== confirm) {
      setMsg("Passwords do not match.");
      return;
    }
    if (pwError) {
      setMsg(pwError);
      return;
    }

    setLoading(true);
    try {
      // Validate username before hitting the server
      const usernameError = validateUsername(username);
      if (usernameError) {
        setMsg(usernameError);
        setLoading(false);
        return;
      }
      // 1) precheck email exists (server-side, reliable)
      const res = await fetch(`/api/auth/email-exists?email=${encodeURIComponent(trimmedEmail)}`);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error || "Failed to verify email.");
      }

      if (json.exists) {
        // Redirect to login with helpful message + prefilled email
        navigate("/login", {
          replace: true,
          state: {
            prefillEmail: trimmedEmail,
            msg: "This email is already registered. Please log in instead.",
          },
        });
        return;
      }

      // 2) create account
      await register(trimmedEmail, pw, username.trim());

      setMsg("Registered. Check your email to confirm, then log in.");
    } catch (err) {
      const errorMessage = err?.message || "Registration failed.";
      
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
    <div className="register-page">
      <div className="register-container">
        <div className="register-card">
          <h2 className="register-title">Register</h2>

          <form onSubmit={onSubmit} className="register-form">
            <div className="register-field-wrapper">
              <input
                placeholder="Username (3-20 characters)"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                disabled={loading}
                maxLength={20}
              />
              {username.length > 0 && (
                <div className="register-char-counter">
                  {username.length}/20
                </div>
              )}
            </div>

            {usernameError && (
              <div className="register-field-error">
                {usernameError}
              </div>
            )}

            <input
              placeholder="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
            />

            <PasswordField
              placeholder="Password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="new-password"
              showRules={true}
            />

            <PasswordField
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />

            {confirm.length > 0 && (
              <div className={`register-password-match ${pw !== confirm ? "no-match" : ""}`}>
                <span className="register-password-match-icon">
                  {pw === confirm ? "✅" : "✗"}
                </span>
                <span>Passwords match</span>
              </div>
            )}

            <button type="submit" disabled={loading || !canSubmit} className="register-submit-btn">
              {loading ? (
                <span className="register-submit-skeleton-wrap" aria-live="polite">
                  <span className="register-submit-sr-only">Registering...</span>
                  <Skeleton className="register-submit-skeleton" height={16} width="7rem" />
                </span>
              ) : (
                "Register"
              )}
            </button>

            {(msg || isRateLimited) && (
              <div className={`register-message ${
                isRateLimited ? "error" : 
                (msg.includes("failed") || msg.includes("required") ? "error" : "success")
              }`}>
                {isRateLimited ? (
                  <>
                    <strong>⚠️ Email service rate limit exceeded.</strong>
                    <br />
                    Our authentication service has reached its hourly email limit. 
                    Please check back in approximately 1 hour.
                    <br />
                    <small style={{ opacity: 0.8, fontSize: '0.8em' }}>
                      Alternatively, you can try logging in if you already have an account.
                    </small>
                  </>
                ) : (
                  msg
                )}
              </div>
            )}

            {!msg && pwError && (
              <div className="register-message warning">{pwError}</div>
            )}
          </form>

          <hr className="register-divider" />
          <div className="register-links">
            <div className="register-link">
              Already have an account? <Link to="/login">Login</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
