import './Course.css'
import { useParams, Link } from "react-router-dom";
import courses from "../../data/course-data.js";


function Course() {

  //get courseId from route (eg. courses/2)
  const { courseId } = useParams();
  const course = courses[courseId];

  if (!course) {
    return <h2>Course not found</h2>;
  }

  //TEMPORARY, REPLACE WITH DATABASE LATER
  const completedLessons = []; 
  const progress = (completedLessons.length / course.lessons.length) * 100;

  return (
    <section className="course-page" aria-label="Course page">
      <header className="course-header">
        <Link className="course-back-link" to="/courses">← Back to Courses</Link>
        <h1 className="course-title">{course.title}</h1>

        <div className="course-progress" aria-label="Course progress">
          <div className="course-progress-meta">
            <span>Course Progress</span>
            <strong>{progress.toFixed(0)}%</strong>
          </div>
          <div className="course-progress-track" aria-hidden="true">
            <span className="course-progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </header>

      <section className="course-lessons" aria-label="Lessons list">
        <h2 className="course-section-title">Lessons</h2>
        <ol className="course-lesson-list">
          {course.lessons.map((lesson, index) => (
            <li key={lesson.id} className="course-lesson-item">
              <span className="course-lesson-index">{index + 1}</span>
              <div className="course-lesson-content">
                <h3 className="course-lesson-title">{lesson.title}</h3>
                <Link className="course-lesson-link" to={`/courses/${courseId}/${lesson.id}`}>
                  Open lesson →
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}

export default Course;
