import './Courses.css'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import LoginPrompt from '../common/LoginPrompt'
import Skeleton from '../common/Skeleton'
import { useProgress } from '../../hooks/useProgress';
import { ProgressBar } from '../../components/ProgressBar';
import {
  fetchCourseAccessStatus,
  getAccessStatusLabel,
  hasApprovedAccess,
  isPartnerCourseAccessEnabled,
} from '../../utils/courseAccess';

function formatDifficultyLabel(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return 'Beginner';
  }

  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/**
 * Learn page component.
 * Renders continue-learning content, course cards with lesson shortcuts,
 * and right-side placeholder progress panels matching the mockup layout.
 *
 * @returns {JSX.Element} Learn/Courses page UI.
 */
function Courses() {
  const { isLoggedIn, isPartner, roleLoaded, session } = useAuth();
  const { allCourseProgress, loading } = useProgress(null);
  const courseSkeletonCards = Array.from({ length: 4 }, (_, index) => index);

  const [courses, setCourses] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [communityAccessByCourse, setCommunityAccessByCourse] = useState({});
  const accessFeatureEnabled = isPartnerCourseAccessEnabled();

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
          const all = json.courses ?? [];
          //official courses should appear before community ones for continue-learning logic
          all.sort((a, b) => {
            if (a.source === b.source) return Number(a.id) - Number(b.id);
            if (a.source === 'official') return -1;
            if (b.source === 'official') return 1;
            return 0;
          });
          setCourses(all);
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
   * Find the furthest uncompleted course and its first uncompleted lesson.
   * If all courses are completed, returns the last course for display.
   */
  const getContinueLearning = () => {
    if (courses.length === 0) return { course: null, lesson: null, allComplete: false };

    // Find the first course that is not 100% complete
    for (const course of courses) {
      const progress = progressByCourseId.get(Number(course.id));
      if (!progress || progress.progress_pct < 100) {
        // Find first uncompleted lesson in this course
        const firstIncompleteLesson = course.lessons.find(lesson => {
          const lessonProgress = progress?.lessons?.find(l => l.lesson_id === lesson.id);
          return !lessonProgress || lessonProgress.progress_pct < 100;
        });
        return {
          course,
          lesson: firstIncompleteLesson || course.lessons[0],
          allComplete: false
        };
      }
    }

    // All courses are complete - show the last course
    const lastCourse = courses[courses.length - 1];
    return {
      course: lastCourse,
      lesson: lastCourse.lessons[lastCourse.lessons.length - 1],
      allComplete: true
    };
  };

  const { course: continueCourse, lesson: continueLesson, allComplete } = getContinueLearning();
  const officialCourses = courses.filter((course) => course.source === 'official');
  const communityCourses = courses.filter((course) => course.source === 'community');
  const isRegularLearnerView = isLoggedIn && roleLoaded && !isPartner;
  const communityCoursesToRender = isRegularLearnerView
    ? communityCourses.filter((course) => hasApprovedAccess(communityAccessByCourse[Number(course.id)]))
    : communityCourses;

  useEffect(() => {
    if (!accessFeatureEnabled) {
      setCommunityAccessByCourse({});
      return;
    }

    const communityCourseIds = courses
      .filter((course) => course.source === 'community')
      .map((course) => Number(course.id));

    if (communityCourseIds.length === 0) {
      setCommunityAccessByCourse({});
      return;
    }

    if (!isLoggedIn || !session?.access_token) {
      const lockedMap = Object.fromEntries(
        communityCourseIds.map((courseId) => [courseId, 'not_requested'])
      );
      setCommunityAccessByCourse(lockedMap);
      return;
    }

    let active = true;

    async function fetchCommunityAccess() {
      try {
        const results = await Promise.all(
          communityCourseIds.map(async (courseId) => {
            try {
              const access = await fetchCourseAccessStatus({
                courseId,
                accessToken: session.access_token,
              });

              return [courseId, access.status];
            } catch (error) {
              console.error(`Failed to fetch community access for course ${courseId}`, error);
              return [courseId, 'not_requested'];
            }
          })
        );

        if (active) {
          setCommunityAccessByCourse(Object.fromEntries(results));
        }
      } catch (error) {
        console.error('Failed to fetch community course access map', error);
      }
    }

    fetchCommunityAccess();

    return () => {
      active = false;
    };
  }, [accessFeatureEnabled, courses, isLoggedIn, session?.access_token]);

  function canOpenLessonsForCourse(course) {
    if (!accessFeatureEnabled) {
      return true;
    }

    if (course.source !== 'community') {
      return true;
    }

    return hasApprovedAccess(communityAccessByCourse[Number(course.id)]);
  }

  function getCommunityAccessStatus(course) {
    if (!accessFeatureEnabled) {
      return 'approved';
    }

    if (course.source !== 'community') {
      return 'approved';
    }

    return communityAccessByCourse[Number(course.id)] ?? 'not_requested';
  }

  const canResumeContinue = continueCourse ? canOpenLessonsForCourse(continueCourse) : false;

  const renderCourseGroup = ({
    source,
    title,
    description,
    coursesToRender,
  }) => {
    if (coursesToRender.length === 0) {
      return null;
    }

    const groupClassName = `courses-group courses-group--${source}`;
    const gridClassName = `courses-group-grid courses-group-grid--${source}`;

    return (
      <section className={groupClassName} aria-label={title}>
        <div className="courses-group-header">
          <div>
            <div className="courses-group-title-row">
              <h4 className="courses-section-subtitle">{title}</h4>
              <span className="courses-group-count">
                {coursesToRender.length} {coursesToRender.length === 1 ? 'course' : 'courses'}
              </span>
            </div>
            <p className="courses-group-copy">{description}</p>
          </div>
        </div>

        <div className={gridClassName}>
          {coursesToRender.map((course) => (
            <article
              key={course.id}
              className={`courses-card courses-card--${source}`}
            >
              <div className="courses-card-meta">
                <p className="courses-panel-label">{formatDifficultyLabel(course.difficulty)}</p>
                <div className="courses-card-meta-badges">
                  <p className={`courses-source-label courses-source-label--${source}`}>
                    {source === 'community' ? 'Community' : 'Official'}
                  </p>
                  {accessFeatureEnabled && source === 'community' ? (
                    <p className={`courses-access-label courses-access-label--${getCommunityAccessStatus(course)}`}>
                      {getAccessStatusLabel(getCommunityAccessStatus(course))}
                    </p>
                  ) : null}
                </div>
              </div>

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
                {canOpenLessonsForCourse(course)
                  ? course.lessons.map((lesson) => (
                      <Link
                        key={lesson.id}
                        className="courses-lesson-link"
                        to={`/courses/${course.id}/${lesson.id}`}
                      >
                        {lesson.title}
                      </Link>
                    ))
                  : (
                    <>
                      {course.lessons.map((lesson) => (
                        <span key={lesson.id} className="courses-lesson-link courses-lesson-link--locked">
                          {lesson.title}
                        </span>
                      ))}
                      <p className="courses-lesson-lock-note">
                        Preview only until access is approved ({getAccessStatusLabel(getCommunityAccessStatus(course))}).
                      </p>
                    </>
                  )}
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  };

  return (
    <section className="courses-page" aria-label="Courses page">
      {!isLoggedIn && <LoginPrompt pageName="the courses" />}

      {/* Header sits above the two-column grid so main + sidebar align horizontally. */}
      <header className="courses-header">
        <div>
          <h2 className="courses-title">Learn</h2>
          <p className="courses-subtitle">Continue your path or jump into any course.</p>
        </div>
        {isLoggedIn && roleLoaded && isPartner ? (
          <Link to="/courses/create" className="courses-primary-btn courses-author-btn">
            Create Course
          </Link>
        ) : null}
      </header>

      <div className="courses-layout">
        <main className="courses-main" aria-label="Course content">
          <section className="courses-panel courses-continue" aria-label="Continue learning">
            <p className="courses-panel-label">Continue Learning</p>
            {allComplete ? (
              <>
                <p className="courses-status" style={{ color: '#4ade80' }}>● COMPLETED</p>
                <h3 className="courses-continue-title" style={{ fontSize: '1.5rem', marginTop: '1rem' }}>
                  All courses are completed! 🎉
                </h3>
                <p className="courses-small-copy" style={{ marginTop: '0.5rem' }}>
                  Stay tuned for more or feel free to revisit older ones.
                </p>
                <div className="courses-continue-actions">
                  <Link to="/courses" className="courses-secondary-btn">
                    Browse Courses
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="courses-status" style={{ color: '#fbbf24' }}>● IN PROGRESS</p>
                {continueCourse?.source && (
                  <span className={`courses-source-label courses-source-label--${continueCourse.source}`}>
                    {continueCourse.source === 'community' ? 'Community' : 'Official'}
                  </span>
                )}
                <p className="courses-small-copy">{continueCourse?.title || 'Course'} </p>
                <h3 className="courses-continue-title">{continueLesson?.title || 'Lesson'}</h3>
                {continueCourse?.source === 'community' && !canResumeContinue ? (
                  <p className="courses-lesson-lock-note" style={{ marginBottom: '0.45rem' }}>
                    Access Status: {getAccessStatusLabel(getCommunityAccessStatus(continueCourse))}
                  </p>
                ) : null}
                <div className="courses-continue-actions">
                  {canResumeContinue ? (
                    <Link to={`/courses/${continueCourse?.id || 0}/${continueLesson?.id || '0-1'}`} className="courses-primary-btn">
                      ▶ Resume
                    </Link>
                  ) : (
                    <Link to={`/courses/${continueCourse?.id || 0}`} className="courses-primary-btn">
                      Preview Course
                    </Link>
                  )}
                  <Link to={`/courses/${continueCourse?.id || 0}`} className="courses-secondary-btn">
                    View Course
                  </Link>
                </div>
              </>
            )}
          </section>

          <section aria-label="All courses">
            <h3 className="courses-section-title">All Courses</h3>
            {catalogLoading || isLoggedIn && loading ? (
              <div className="courses-grid">
                {courseSkeletonCards.map((index) => (
                  <article key={`courses-skeleton-${index}`} className="courses-card">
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
              </div>
            ) : (
              <div className="courses-groups">
                {renderCourseGroup({
                  source: 'official',
                  title: 'Official Courses',
                  description: 'Structured lessons curated by Stocked to guide your learning path from fundamentals to advanced setups.',
                  coursesToRender: officialCourses,
                })}
                {renderCourseGroup({
                  source: 'community',
                  title: isRegularLearnerView ? "Partner's Courses" : 'Community Courses',
                  description: isRegularLearnerView
                    ? 'Courses created by partners that you requested and were approved to access.'
                    : 'Explore user-made lessons, fresh perspectives, and experimental topics shared by the community.',
                  coursesToRender: communityCoursesToRender,
                })}
              </div>
            )}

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
                {(() => {
                  // Calculate total lessons and completed lessons across all courses
                  let totalLessons = 0;
                  let completedLessons = 0;

                  (allCourseProgress ?? []).forEach(courseProgress => {
                    (courseProgress.lessons ?? []).forEach(lesson => {
                      totalLessons++;
                      if (lesson.progress_pct === 100) {
                        completedLessons++;
                      }
                    });
                  });

                  const overallProgress = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);

                  return (
                    <>
                      <p className="courses-progress-number">{overallProgress}%</p>
                      <p className="courses-small-copy">{completedLessons} of {totalLessons} lessons</p>
                    </>
                  );
                })()}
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
