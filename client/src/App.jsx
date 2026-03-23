import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";

import Dashboard from "./components/pages/Dashboard";
import LandingPage from "./components/pages/LandingPage";
import Courses from "./components/pages/Courses";
import Course from "./components/pages/Course";
import Lesson from "./components/pages/Lesson";
import Portfolio from "./components/pages/Portfolio";
import Sandbox from "./components/pages/Sandbox";
import About from "./components/pages/About";
import Profile from "./components/pages/Profile";
import CreateCourse from "./components/pages/CreateCourse";
import ResetPasswordRequest from "./components/pages/ResetPasswordRequest";
import ResetPassword from "./components/pages/ResetPassword";

// import AuthDebug from "./auth/AuthDebug";

import Login from "./components/pages/Login";
import Register from "./components/pages/Register";
import ProtectedRoute from "./auth/ProtectedRoute";
import { StockDataProvider } from "./context/StockDataContext";
import { BadgeProvider } from "./context/BadgeContext";
import { VizOptionsProvider } from "./context/vizOptionsContext.jsx";

export default function App() {
  return (
    <BadgeProvider>
      <VizOptionsProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          {/* Public routes */}
          {/* Render the marketing landing shell at the root route. */}
          <Route index element={<LandingPage />} />
          {/* Keep the existing dashboard experience under /dashboard. */}
          <Route
            path="dashboard"
            element={(
              <StockDataProvider>
                <Dashboard />
              </StockDataProvider>
            )}
          />

          <Route path="courses" element={<Courses />} />
          <Route path="courses/:courseId" element={<Course />} />
          <Route path="courses/:courseId/:lessonId" element={<Lesson />} />

          <Route path="portfolio" element={<Portfolio />} />
          <Route
            path="sandbox"
            element={(
              <StockDataProvider>
                <Sandbox />
              </StockDataProvider>
            )}
          />
          <Route path="about" element={<About />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="reset-password-request" element={<ResetPasswordRequest />} />
          <Route path="reset-password" element={<ResetPassword />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="courses/create" element={<CreateCourse />} />
            <Route path="courses/:courseId/edit" element={<CreateCourse />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>
      </Routes>
      </VizOptionsProvider>
    </BadgeProvider>
  );
}