import './Course.css'
import { useParams, Link } from "react-router-dom";
import courses from "../../data/course-data.js";
import { ProgressBar } from '../../components/ProgressBar';
import { useProgress } from '../../hooks/useProgress';


function Course() {

  // get courseId from route (eg. courses/2)
  const { courseId } = useParams();
  const course = courses[courseId];

  //progress functions for this course
  const { courseProgress, loading } = useProgress(courseId);

  if (!course) {
    return <h2>Course not found</h2>;
  }

  return (
    <section className="course-page" aria-label="Course page">
      <header className="course-header">
        <Link className="course-back-link" to="/courses">← Back to Courses</Link>
        <h1 className="course-title">{course.title}</h1>

        <div className="course-progress" aria-label="Course progress">
          <div style={{ margin: '1rem 0' }}>
            {loading ? (
              <ProgressBar percent={0} label="Loading..." />
            ) : (
              <ProgressBar percent={courseProgress?.progress_pct ?? 0} label="Course Progress" />
            )}
          </div>
        </div>
      </header>

      <section className="course-lessons" aria-label="Lessons list">
        <h2 className="course-section-title">Lessons</h2>
        <ol className="course-lesson-list">
          {course.lessons.map((lesson, index) => {
            const lessonInfo = courseProgress?.lessons?.find(l => l.lesson_id === lesson.id) || null;
            return (
              <li key={lesson.id} className="course-lesson-item">
                <span className="course-lesson-index">{index + 1}</span>
                <div className="course-lesson-content">
                  <h3 className="course-lesson-title">{lesson.title}</h3>
                  <Link className="course-lesson-link" to={`/courses/${courseId}/${lesson.id}`}>
                    Open lesson →
                  </Link>
                  <div style={{ margin: '0.5rem 0' }}>
                    <ProgressBar
                      percent={lessonInfo?.progress_pct ?? 0}
                      label={`${lessonInfo?.completed_exercises ?? 0}/${lessonInfo?.exercise_count ?? 0}`}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </section>
  );
}

export default Course;
