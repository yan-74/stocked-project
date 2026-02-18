import './Courses.css'
import courses from '../../data/course-data.js'
import { Link } from 'react-router-dom'

function Courses() {
  return (
    <>
      <h2>Available Courses</h2>
      <div>
        { courses.map((course) => (
          <div key={course.id}>
            <Link to={`/courses/${course.id}`}>
              <h3>{course.title}</h3>
            </Link>
          </div>
        ))}
      </div>
    </>
  )
}

export default Courses;
