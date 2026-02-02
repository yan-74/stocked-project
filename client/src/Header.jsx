import { NavLink } from "react-router-dom"
import './Header.css'

function Header() {
  return (
    <nav>
      <p><strong>📈Stocked</strong></p>
      <NavLink to="/">Dashboard</NavLink>
      <NavLink to="/courses">Courses</NavLink>
      <NavLink to="/portfolio">Portfolio</NavLink>
      <NavLink to="/sandbox">Sandbox</NavLink>
      <NavLink to="/about">About Us</NavLink>
    </nav>
  );
}

export default Header;
