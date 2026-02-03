import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";
import Dashboard from "./pages/Dashboard";
import Courses from "./pages/Courses";
import Course from "./pages/Course";
import IrtVisualizer from "./components/Visualizers/Irt-Visualizer.jsx";
import AuthDebug from "./auth/AuthDebug";

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<Courses />} />
          <Route path="course1" element={<Course />} />
          <Route path="auth-debug" element={<AuthDebug />} />
        </Route>
      </Routes>

      {/* Global component outside routing */}
      <IrtVisualizer symbol="AAPL" />
    </>
  );
}