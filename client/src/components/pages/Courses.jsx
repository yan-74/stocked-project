import './Courses.css'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import LoginPrompt from '../common/LoginPrompt'
import Skeleton from '../common/Skeleton'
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
  const courseSkeletonCards = Array.from({ length: 4 }, (_, index) => index);

  const [courses, setCourses] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  //fetch courses data once on mount
  useEffect(() => {
    //isMounted used as a guard if component unmounts (user navigates away) before fetch finishes
    let isMounted = true;
    async function fetchCatalog(){
      setCatalogLoading(true);
      try{
        const res = await fetch('/api/courses');
        if(!res.ok) { throw new Error (`${res.status} ${res.statusText}`)};

        const json = await res.json();
        //only setCourses if component is currently mounted
        if(isMounted){
          setCourses(json.courses ?? []);
        }
      }
      catch(error){
        console.error('Failed to fetch courses catalog', error);
        if (isMounted) {
          setCourses([]);
        }
      }
      finally {
        if (isMounted) {
          setCatalogLoading(false);
        }
      }
    }

    fetchCatalog();
    //cleanup function that sets isMounted to false
    return () => {
      isMounted = false;
    };
  }, []);

  //map courseProgress to courseIds
  const progressByCourseId = new Map(
    (allCourseProgress ?? []).map((progress) => [Number(progress.course_id), progress])
  );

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
              {catalogLoading || isLoggedIn && loading ? (
                <>
                  {courseSkeletonCards.map((index) => (
                    <article key={`courses-skeleton-${index}`} className="courses-panel courses-card">
                      <Skeleton className="courses-skeleton-label" height={12} width="5rem" />
                      <Skeleton className="courses-skeleton-title" height={28} width="58%" />
                      <Skeleton className="courses-skeleton-progress" height={10} width="100%" rounded="999px" />
                      <div className="courses-lesson-shortcuts" aria-hidden="true">
                        <Skeleton className="courses-skeleton-lesson" height={36} width="100%" />
                        <Skeleton className="courses-skeleton-lesson" height={36} width="100%" />
                        <Skeleton className="courses-skeleton-lesson" height={36} width="100%" />
                      </div>
                    </article>
                  ))}
                </>
              ) : (
                courses.map((course, index) => (
                  <article key={course.id} className="courses-panel courses-card">
                    <p className="courses-panel-label">{DIFFICULTY[index % DIFFICULTY.length]}</p>
                    <Link className="courses-course-link" to={`/courses/${course.id}`}>
                      {course.title}
                    </Link>

                    <div style={{ margin: '1rem 0' }}>
                      <ProgressBar
                        percent={progressByCourseId.get(Number(course.id))?.progress_pct ?? 0}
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
            {loading ? (
              <>
                <Skeleton className="courses-sidebar-skeleton-number" height={36} width="52%" />
                <Skeleton className="courses-sidebar-skeleton-line" height={12} width="72%" />
              </>
            ) : (
              <>
                <p className="courses-progress-number">0% (Placeholder)</p>
                <p className="courses-small-copy">0 of 0 lessons (Placeholder)</p>
              </>
            )}
          </section>

          <section className="courses-panel">
            <p className="courses-panel-label">Achievements (Placeholder)</p>
            {loading ? (
              <div className="courses-achievements-row" aria-hidden="true">
                {Array.from({ length: 5 }, (_, iconIndex) => (
                  <span key={`courses-achievement-skeleton-${iconIndex}`}>
                    <Skeleton className="courses-achievement-skeleton" height={20} width="1.2rem" />
                  </span>
                ))}
              </div>
            ) : (
              <div className="courses-achievements-row" aria-label="Achievements placeholders">
                <span>🎉</span>
                <span>🔥</span>
                <span>📊</span>
                <span>🛡️</span>
                <span>⚡</span>
              </div>
            )}
          </section>

          <section className="courses-panel">
            <p className="courses-panel-label">Practice Stats (Placeholder)</p>
            {loading ? (
              <>
                <p className="courses-stat-line">
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="42%" />
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="18%" />
                </p>
                <p className="courses-stat-line">
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="40%" />
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="20%" />
                </p>
                <p className="courses-stat-line">
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="32%" />
                  <Skeleton className="courses-sidebar-skeleton-line" height={12} width="26%" />
                </p>
              </>
            ) : (
              <>
                <p className="courses-stat-line"><span>Trades</span><strong>0</strong></p>
                <p className="courses-stat-line"><span>Win Rate</span><strong>0%</strong></p>
                <p className="courses-stat-line"><span>Time</span><strong>0h 0m</strong></p>
              </>
            )}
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
