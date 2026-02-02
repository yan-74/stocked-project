import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from './Layout'
import Dashboard from './pages/Dashboard'
import Courses from './pages/Courses'

export default function App(){
  return(
    <Router>
      <Routes>
        <Route path="/" element={<Layout/>}>
          <Route index element={<Dashboard/>} />
          <Route path="courses" element={<Courses/>} />
        </Route>
      </Routes>
    </Router>
  )
}