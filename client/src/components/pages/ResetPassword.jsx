import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../../auth/useAuth";
import PasswordField from "../common/PasswordField";
import Skeleton from "../common/Skeleton";
import "./ResetPassword.css";

function validatePassword(pw) {
  // simple but strong password rules
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(pw)) return "Password must include an uppercase letter.";
  if (!/[a-z]/.test(pw)) return "Password must include a lowercase letter.";
  if (!/[0-9]/.test(pw)) return "Password must include a number.";
  return "";
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const { isLoggedIn, initializing } = useAuth();

  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const pwError = useMemo(() => validatePassword(newPassword), [newPassword]);

  // If user is already logged in normally (not recovery), you can choose to redirect them.
  // But we *do not* force redirect here because this route might be used during recovery session.
  useEffect(() => {
    if (initializing) return;
    // no-op; just avoiding early redirects
  }, [initializing, isLoggedIn]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    if (!newPassword || !confirm) {
      setMsg("Please enter and confirm your new password.");
      return;
    }

    if (newPassword !== confirm) {
      setMsg("Passwords do not match.");
      return;
    }

    if (pwError) {
      setMsg(pwError);
      return;
    }

    setLoading(true);
    try {
      // This requires a recovery session (user arrived via email link)
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setMsg("Password updated. You can now log in.");

      // sign out to force fresh login (clean + clear)
      await supabase.auth.signOut();

      // redirect after a short moment (or immediately)
      setTimeout(() => navigate("/login", { replace: true }), 600);
    } catch (err) {
      setMsg(err?.message || "Failed to update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reset-password-page">
      <div className="reset-password-container">
        <div className="reset-password-card">
          <h2 className="reset-password-title">Choose a New Password</h2>
          <p className="reset-password-subtitle">
            Enter your new password below. Make sure it's strong and secure.
          </p>

          <form onSubmit={onSubmit} className="reset-password-form">
            <PasswordField
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              showRules={true}
            />

            <PasswordField
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />

            {confirm.length > 0 && (
              <div className={`reset-password-match ${newPassword !== confirm ? "no-match" : ""}`}>
                <span className="reset-password-match-icon">
                  {newPassword === confirm ? "✅" : "✗"}
                </span>
                <span>Passwords match</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="reset-password-submit-btn">
              {loading ? (
                <span className="reset-password-submit-skeleton-wrap" aria-live="polite">
                  <span className="reset-password-submit-sr-only">Updating...</span>
                  <Skeleton className="reset-password-submit-skeleton" height={16} width="5.8rem" />
                </span>
              ) : (
                "Update password"
              )}
            </button>

            {msg && (
              <div className={`reset-password-message ${msg.includes("Failed") || msg.includes("not") ? "error" : "success"}`}>
                {msg}
              </div>
            )}

            {!msg && pwError && (
              <div className="reset-password-message warning">{pwError}</div>
            )}
          </form>

          <hr className="reset-password-divider" />
          <div className="reset-password-links">
            <div className="reset-password-link">
              <Link to="/login">Back to login</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
