import './Courses.css'
import { useNavigate } from "react-router-dom"


function Courses() {
  let navigate = useNavigate();
  return (
    <>
      <h2>Available Courses</h2>
      <div>
        <div className="course-block">
          <h3>Stock Market Fundamentals</h3>
          <button onClick={() => navigate("/course1")}>Course 1</button>
        </div>
        <div className="course-block">
          <h3>Reading Stock Charts</h3>
        </div>
      </div>
    </>
  )
}

export default Courses
