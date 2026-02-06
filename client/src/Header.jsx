import { NavLink } from "react-router-dom"
import { useAuth } from "./auth/useAuth";
import './Header.css'

export default function Header() {
  const { isLoggedIn, logout } = useAuth();

  return (
    <header>
      <nav>
        <p><strong>📈Stocked</strong></p>
        <NavLink to="/">Dashboard </NavLink>
        <NavLink to="/courses">Courses </NavLink>
        <NavLink to="/portfolio">Portfolio </NavLink>
        <NavLink to="/sandbox">Sandbox </NavLink>
        <NavLink to="/about">About Us </NavLink>

        {isLoggedIn ? (
          <>
            <NavLink to="/profile">Profile</NavLink>
            <button onClick={logout}>Logout</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Login</NavLink>
            <NavLink to="/register">Register</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}

