import './Courses.css'
import courses from '../../data/course-data.js'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import LoginPrompt from '../common/LoginPrompt'
import { useProgress } from '../../hooks/useProgress';
import { ProgressBar } from '../../components/ProgressBar';

/**
 * Display labels used to tag course cards by level in the Learn grid.
 * The index cycles through these values as cards are rendered.
 * @type {string[]}
 */
const DIFFICULTY = ['Beginner', 'Intermediate', 'Advanced']

/**
 * Learn page component.
 * Renders continue-learning content, course cards with lesson shortcuts,
 * and right-side placeholder progress panels matching the mockup layout.
 *
 * @returns {JSX.Element} Learn/Courses page UI.
 */
function Courses() {
  const { isLoggedIn } = useAuth();
  const { allCourseProgress, loading } = useProgress(null);

  /*useEffect(() => {
    // This ensures all course progress is fetched when the component mounts
    if (!allCourseProgress && !loading && !error) {
      console.log('Fetching all course progress...');
    }
  }, [allCourseProgress, loading, error]);*/

  /**
   * Placeholder continue-learning source.
   * Uses the first available course and lesson until real progress is wired.
   */
  const continueCourse = courses[0]
  const continueLesson = continueCourse?.lessons?.[0]

  return (
    <section className="courses-page" aria-label="Courses page">
      {!isLoggedIn && <LoginPrompt pageName="the courses" />}
      <div className="courses-layout">
        <main className="courses-main" aria-label="Course content">
          <header className="courses-header">
            <h2 className="courses-title">Learn</h2>
            <p className="courses-subtitle">Continue your path or jump into any course.</p>
          </header>

          <section className="courses-panel courses-continue" aria-label="Continue learning">
            <p className="courses-panel-label">Continue Learning (Placeholder)</p>
            <p className="courses-status">● IN PROGRESS</p>
            <p className="courses-small-copy">{continueCourse?.title || 'Course'} </p>
            <h3 className="courses-continue-title">{continueLesson?.title || 'Lesson'}</h3>
            <div className="courses-continue-actions">
              <Link to={`/courses/${continueCourse?.id || 0}/${continueLesson?.id || '0-1'}`} className="courses-primary-btn">
                ▶ Resume
              </Link>
              <Link to={`/courses/${continueCourse?.id || 0}`} className="courses-secondary-btn">
                View Course
              </Link>
            </div>
          </section>

          <section aria-label="All courses">
            <h3 className="courses-section-title">All Courses</h3>
            <div className="courses-grid">
              {loading || !allCourseProgress ? (
                <p>Loading courses...</p>
              ) : (
                courses.map((course, index) => (
                  <article key={course.id} className="courses-panel courses-card">
                    <p className="courses-panel-label">{DIFFICULTY[index % DIFFICULTY.length]}</p>
                    <Link className="courses-course-link" to={`/courses/${course.id}`}>
                      {course.title}
                    </Link>

                    <div style={{ margin: '1rem 0' }}>
                      <ProgressBar
                        percent={allCourseProgress[index]?.progress_pct ?? 0}
                        label="Course Progress"
                      />
                    </div>

                    <div className="courses-lesson-shortcuts" aria-label={`${course.title} lesson shortcuts`}>
                      {course.lessons.map((lesson) => (
                        <Link
                          key={lesson.id}
                          className="courses-lesson-link"
                          to={`/courses/${course.id}/${lesson.id}`}
                        >
                          {lesson.title}
                        </Link>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        </main>

        <aside className="courses-sidebar" aria-label="Progress and stats">
          <section className="courses-panel">
            <p className="courses-panel-label">Progress</p>
            <p className="courses-progress-number">0% (Placeholder)</p>
            <p className="courses-small-copy">0 of 0 lessons (Placeholder)</p>
          </section>

          <section className="courses-panel">
            <p className="courses-panel-label">Achievements (Placeholder)</p>
            <div className="courses-achievements-row" aria-label="Achievements placeholders">
              <span>🎉</span>
              <span>🔥</span>
              <span>📊</span>
              <span>🛡️</span>
              <span>⚡</span>
            </div>
          </section>

          <section className="courses-panel">
            <p className="courses-panel-label">Practice Stats (Placeholder)</p>
            <p className="courses-stat-line"><span>Trades</span><strong>0</strong></p>
            <p className="courses-stat-line"><span>Win Rate</span><strong>0%</strong></p>
            <p className="courses-stat-line"><span>Time</span><strong>0h 0m</strong></p>
          </section>

          <section className="courses-panel courses-sandbox-card">
            <p className="courses-sandbox-title">Sandbox Mode</p>
            <Link to="/sandbox" className="courses-sandbox-btn">Open Sandbox</Link>
          </section>
        </aside>
      </div>
    </section>
  )
}

export default Courses;
