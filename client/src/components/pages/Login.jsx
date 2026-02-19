import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { useEffect } from "react";
import PasswordField from "../common/PasswordField";

export default function Login() {
  const { login, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // If user was redirected here, this is where they originally tried to go.
  const redirectTo = location.state?.from?.pathname || "/";

  useEffect(() => {
    const prefill = location.state?.prefillEmail;
    const incomingMsg = location.state?.msg;

    if (prefill) setEmail(prefill);
    if (incomingMsg) setMsg(incomingMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    if (!email.trim() || !password) {
      setMsg("Email and password are required.");
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setMsg(err?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  // if already logged in, bounce to dashboard/root instead 
  if (isLoggedIn) {
    navigate("/", { replace: true });
  }

  return (
    <div style={{ padding: 16, maxWidth: 420 }}>
      <h2>Login</h2>

      <form onSubmit={onSubmit} style={{ display: "grid", gap: 10 }}>
        <input
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <PasswordField
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        <button type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>

        {msg && <div>{msg}</div>}
      </form>

      <div style={{ marginTop: 8 }}>
        <Link to="/reset-password-request">Forgot password?</Link>
      </div>

      <div style={{ marginTop: 12 }}>
        No account? <Link to="/register">Register</Link>
      </div>
    </div>
  );
}
