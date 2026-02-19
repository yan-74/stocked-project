// client/src/auth/AuthDebug.jsx

import { useState } from "react";
import { useAuth } from "./useAuth";

export default function AuthDebug() {
  const { user, session, initializing, isLoggedIn, login, register, logout } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  const onRegister = async () => {
    setMsg("");
    try {
      await register(email, password);
      setMsg("Register OK. (If email confirmations are ON, you may need to confirm before login.)");
    } catch (e) {
      setMsg(e.message);
    }
  };

  const onLogin = async () => {
    setMsg("");
    try {
      await login(email, password);
      setMsg("Login OK.");
    } catch (e) {
      setMsg(e.message);
    }
  };

  const onLogout = async () => {
    setMsg("");
    try {
      await logout();
      setMsg("Logout OK.");
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (
    <div style={{ padding: 16, fontFamily: "sans-serif" }}>
      <h2>Auth Debug</h2>

      <div style={{ display: "grid", gap: 6 }}>
        <div>initializing: {String(initializing)}</div>
        <div>isLoggedIn: {String(isLoggedIn)}</div>
        <div>user: {user ? user.email : "null"}</div>
        <div>session: {session ? "present" : "null"}</div>
      </div>

      <hr />

      <div style={{ display: "grid", gap: 8, maxWidth: 360 }}>
        <input
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          placeholder="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button onClick={onRegister}>Register</button>
        <button onClick={onLogin}>Login</button>
        <button onClick={onLogout}>Logout</button>

        <div>{msg}</div>
      </div>
    </div>
  );
}
