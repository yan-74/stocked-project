import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { validatePassword } from "../../auth/passwordRules";
import PasswordField from "../common/PasswordField";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");

  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const pwError = useMemo(() => validatePassword(pw), [pw]);

  const canSubmit = useMemo(() => {
    const e = email.trim();
    if (!e || !isValidEmail(e)) return false;
    if (!pw || !confirm) return false;
    if (pw !== confirm) return false;
    if (pwError) return false;
    return true;
  }, [email, pw, confirm, pwError]);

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
      await register(trimmedEmail, pw);

      setMsg("Registered. Check your email to confirm, then log in.");
    } catch (err) {
      setMsg(err?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: 16, maxWidth: 420 }}>
      <h2>Register</h2>

      <form onSubmit={onSubmit} style={{ display: "grid", gap: 10 }}>
        <input
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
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
          <div style={{ fontSize: 12, opacity: 0.9 }}>
            <span style={{ marginRight: 8 }}>{pw === confirm ? "✅" : "✗"}</span>
            Passwords match
          </div>
        )}

        <button type="submit" disabled={loading || !canSubmit}>
          {loading ? "Registering..." : "Register"}
        </button>

        {msg && <div>{msg}</div>}

        {!msg && pwError && (
          <div style={{ fontSize: 12, opacity: 0.85 }}>{pwError}</div>
        )}
      </form>

      <div style={{ marginTop: 12 }}>
        Already have an account? <Link to="/login">Login</Link>
      </div>
    </div>
  );
}
