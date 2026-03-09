import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { supabase } from "../../supabaseClient";
import PasswordField from "../common/PasswordField";
import Skeleton from "../common/Skeleton";
import "./Login.css";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function Login() {
  const { login, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // msgKind controls what CTA we show
  // "invalid_password" => show reset link
  // "email_not_found"  => show register link
  // "generic"          => just show message
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState("generic");

  const [loading, setLoading] = useState(false);

  // If user was redirected here, this is where they originally tried to go.
  const redirectTo = location.state?.from?.pathname || "/";

  useEffect(() => {
    const prefill = location.state?.prefillEmail;
    const incomingMsg = location.state?.msg;

    if (prefill) setEmail(prefill);
    if (incomingMsg) {
      setMsg(incomingMsg);
      setMsgKind("generic");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Avoid navigating during render
  useEffect(() => {
    if (isLoggedIn) navigate("/", { replace: true });
  }, [isLoggedIn, navigate]);

  const trimmedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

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
      setMsgKind("generic");
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setMsgKind("generic");

    if (!trimmedEmail || !isValidEmail(trimmedEmail) || !password) {
      setMsg("Please enter a valid email and password.");
      return;
    }

    setLoading(true);
    try {
      await login(trimmedEmail, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // 1) login failed; now we decide what message to show
      // 2) we call server precheck endpoint to differentiate:
      //    - email exists => invalid password
      //    - email missing => suggest register
      try {
        const res = await fetch(
          `/api/auth/email-exists?email=${encodeURIComponent(trimmedEmail)}`
        );

        // we don't blindly res.json() because if route isn't mounted,
        // Express/Vite may return HTML (<!DOCTYPE...>) which causes "not valid JSON".
        const contentType = res.headers.get("content-type") || "";
        const payload = contentType.includes("application/json")
          ? await res.json()
          : null;

        if (!res.ok || !payload || typeof payload.exists !== "boolean") {
          setMsg(err?.message || "Login failed.");
          setMsgKind("generic");
          return;
        }

        if (payload.exists) {
          setMsg("Invalid password.");
          setMsgKind("invalid_password");
        } else {
          setMsg("This email is not registered.");
          setMsgKind("email_not_found");
        }
      } catch (err) {
        setMsg(err?.message || "Login failed.");
        setMsgKind("generic");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-card">
          <h2 className="login-title">Login</h2>

          <form onSubmit={onSubmit} className="login-form">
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />

            <button type="submit" disabled={loading} className="login-submit-btn">
              {loading ? (
                <span className="login-submit-skeleton-wrap" aria-live="polite">
                  <span className="login-submit-sr-only">Logging in...</span>
                  <Skeleton className="login-submit-skeleton" height={16} width="6.2rem" />
                </span>
              ) : (
                "Login"
              )}
            </button>

            {msg && (
              <div className="login-error-container">
                <p className="login-error-message">{msg}</p>

                {msgKind === "invalid_password" && (
                  <p className="login-error-action">
                    <Link
                      to="/reset-password-request"
                      state={{ prefillEmail: trimmedEmail }}
                    >
                      Forgot password?
                    </Link>
                  </p>
                )}

                {msgKind === "email_not_found" && (
                  <p className="login-error-action">
                    <Link
                      to="/register"
                      state={{ prefillEmail: trimmedEmail }}
                    >
                      Create an account
                    </Link>
                  </p>
                )}
              </div>
            )}
          </form>

          <div className="login-divider-with-text">
            <hr className="login-divider" />
            <span className="login-divider-text">or</span>
            <hr className="login-divider" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="login-google-btn"
            disabled={loading}
          >
            <svg className="login-google-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </button>

          {/* Show generic links only if no contextual error is displayed */}
          {!msg && (
            <>
              <hr className="login-divider" />
              <div className="login-links">
                <div className="login-link">
                  <Link
                    to="/reset-password-request"
                    state={{ prefillEmail: trimmedEmail }}
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="login-link">
                  No account?{" "}
                  <Link to="/register" state={{ prefillEmail: trimmedEmail }}>
                    Register
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
