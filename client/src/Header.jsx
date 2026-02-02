import { NavLink } from "react-router-dom"
import './Header.css'

function Header() {
  return (
    <nav>
      <p><strong>📈Stocked</strong></p>
      <NavLink to="/">Dashboard </NavLink>
      <NavLink to="/courses">Courses </NavLink>
      <NavLink to="/">Portfolio </NavLink>
      <NavLink to="/">Sandbox </NavLink>
      <NavLink to="/">About Us </NavLink>
    </nav>
  );
}

export default Header;
