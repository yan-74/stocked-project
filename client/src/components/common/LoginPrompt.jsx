import { Link } from "react-router-dom";
import "./LoginPrompt.css";

export default function LoginPrompt({ pageName = "this page" }) {
  return (
    <div className="login-prompt-overlay">
      <div className="login-prompt-blur" />
      <div className="login-prompt-content">
        <div className="login-prompt-icon">🔒</div>
        <h2 className="login-prompt-title">Authentication Required</h2>
        <p className="login-prompt-message">
          You need to be logged in to access {pageName}.
        </p>
        <Link to="/login" className="login-prompt-button">
          Log In
        </Link>
        <p className="login-prompt-register">
          Don't have an account?{" "}
          <Link to="/register" className="login-prompt-register-link">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
