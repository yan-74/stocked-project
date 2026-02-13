import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";

import Dashboard from "./pages/Dashboard";
import Courses from "./pages/Courses";
import Course from "./pages/Course";
import Portfolio from "./pages/Portfolio";
import Sandbox from "./pages/Sandbox";
import About from "./pages/About";
import Profile from "./pages/Profile";

// import AuthDebug from "./auth/AuthDebug";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./auth/ProtectedRoute";

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          {/* Public routes */}
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<Courses />} />
          <Route path="course1" element={<Course />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="sandbox" element={<Sandbox />} />
          <Route path="about" element={<About />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}