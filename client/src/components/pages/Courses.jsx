import './Courses.css'
import courses from '../../data/course-data.js'
import { Link } from 'react-router-dom'

function Courses() {
  return (
    <section className="courses-page" aria-label="Courses page">
      <header className="courses-header">
        <h2 className="courses-title">Available Courses</h2>
        <p className="courses-subtitle">Pick a course or jump directly to a lesson.</p>
      </header>

      <div className="courses-table-wrap">
        <table className="courses-table">
          <thead>
            <tr>
              {courses.map((course) => (
                <th key={course.id} scope="col" className="courses-col-head">
                  <Link className="courses-course-link" to={`/courses/${course.id}`}>
                    {course.title}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            <tr>
              {courses.map((course) => (
                <td key={course.id} className="courses-lessons-cell">
                  <ul className="courses-lessons-list" aria-label={`${course.title} lessons`}>
                    {course.lessons.map((lesson) => (
                      <li key={lesson.id}>
                        <Link
                          className="courses-lesson-link"
                          to={`/courses/${course.id}/${lesson.id}`}
                        >
                          {lesson.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default Courses;
