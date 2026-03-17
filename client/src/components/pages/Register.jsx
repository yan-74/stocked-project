import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { supabase } from "../../supabaseClient";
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
  const [accountType, setAccountType] = useState("regular");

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

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`
        }
      });
      if (error) throw error;
    } catch (err) {
      setMsg(err?.message || "Failed to sign in with Google.");
      setIsRateLimited(false);
    }
  };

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
    if (!["regular", "partner"].includes(accountType)) {
      setMsg("Please select a valid account type.");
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
      await register(trimmedEmail, pw, username.trim(), accountType);

      setMsg(
        accountType === "partner"
          ? "Partner account created. Check your email to confirm, then log in."
          : "Registered. Check your email to confirm, then log in."
      );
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

            <fieldset className="register-account-type" disabled={loading}>
              <legend className="register-account-type-legend">Account type</legend>

              <label className="register-account-type-option">
                <input
                  type="radio"
                  name="accountType"
                  value="regular"
                  checked={accountType === "regular"}
                  onChange={(e) => setAccountType(e.target.value)}
                />
                <span>Regular user</span>
              </label>

              <label className="register-account-type-option">
                <input
                  type="radio"
                  name="accountType"
                  value="partner"
                  checked={accountType === "partner"}
                  onChange={(e) => setAccountType(e.target.value)}
                />
                <span>Sign up as Partner</span>
              </label>
            </fieldset>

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
                    <div style={{ 
                      marginTop: '0.75rem', 
                      padding: '0.5rem', 
                      backgroundColor: 'rgba(74, 222, 128, 0.1)',
                      borderRadius: '0.25rem',
                      border: '1px solid rgba(74, 222, 128, 0.2)'
                    }}>
                      <strong style={{ color: '#4ade80' }}>💡 Instant alternative:</strong>
                      <br />
                      <span style={{ fontSize: '0.875em' }}>
                        Use <strong>"Continue with Google"</strong> button below — no email limit, instant signup!
                      </span>
                    </div>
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

          <div className="register-divider-with-text">
            <hr className="register-divider" />
            <span className="register-divider-text">or</span>
            <hr className="register-divider" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="register-google-btn"
            disabled={loading}
          >
            <svg className="register-google-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </button>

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
