import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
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
