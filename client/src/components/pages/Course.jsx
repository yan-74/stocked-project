import './Course.css'
import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from 'react';
import { ProgressBar } from '../../components/ProgressBar';
import { useProgress } from '../../hooks/useProgress';
import Skeleton from '../common/Skeleton';
import { useAuth } from '../../auth/useAuth';
import {
  fetchCourseAccessStatus,
  getAccessStatusLabel,
  hasApprovedAccess,
  isPartnerCourseAccessEnabled,
  requestCourseAccess,
} from '../../utils/courseAccess';


function CourseLoadingSkeleton() {
  return (
    <section className="course-page" aria-label="Course page">
      <header className="course-header course-header-loading" role="status" aria-live="polite">
        <span className="course-loading-sr-only">Loading course...</span>
        <Skeleton className="course-loading-back-link" height={14} width="9rem" />
        <Skeleton className="course-loading-title" height={34} width="45%" />
        <div className="course-progress-loading">
          <Skeleton className="course-progress-skeleton-label" height={12} width="7rem" />
          <Skeleton className="course-progress-skeleton-track" height={8} width="100%" rounded="999px" />
        </div>
        <section className="course-lessons" aria-label="Loading lessons">
          <Skeleton className="course-loading-section-title" height={24} width="7rem" />
          <ol className="course-lesson-list">
            {Array.from({ length: 3 }, (_, index) => (
              <li key={`course-loading-lesson-${index}`} className="course-lesson-item">
                <Skeleton className="course-loading-lesson-index" height={34} width={34} rounded="999px" />
                <div className="course-lesson-content">
                  <Skeleton className="course-loading-lesson-title" height={18} width="42%" />
                  <Skeleton className="course-loading-lesson-link" height={14} width="7.5rem" />
                  <div className="course-lesson-progress-loading">
                    <Skeleton className="course-lesson-progress-skeleton-label" height={12} width="5rem" />
                    <Skeleton
                      className="course-lesson-progress-skeleton-track"
                      height={8}
                      width="100%"
                      rounded="999px"
                    />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </header>
    </section>
  );
}

function Course() {

  // get courseId from route (eg. courses/2)
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [accessStatus, setAccessStatus] = useState('not_requested');
  const [accessLoading, setAccessLoading] = useState(false);
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [accessMessage, setAccessMessage] = useState('');
  const { session, isLoggedIn } = useAuth();

  //fetch courses data when courseId changes
  useEffect(() => {
    //isMounted used as a guard if component unmounts (user navigates away) before fetch finishes
    let isMounted = true;
    async function fetchCourse(){
      setCourseLoading(true);
      try{
        const res = await fetch(`/api/courses/${courseId}`);
        if(!res.ok) { throw new Error (`${res.status} ${res.statusText}`)};

        const json = await res.json();
        //only setCourse if component is currently mounted
        if(isMounted){
          setCourse(json.course ?? null);
        }
      }
      catch(error){
        console.error('Failed to fetch course', error);
        if (isMounted) {
          setCourse(null);
        }
      }
      finally {
        if (isMounted) {
          setCourseLoading(false);
        }
      }
    }

    fetchCourse();
    //cleanup function that sets isMounted to false
    return () => {
      isMounted = false;
    };
  }, [courseId]);

  //fetch course ownership to determine if user can edit this course (if they are the author)
  useEffect(() => {
    if (!isLoggedIn || !session?.access_token || !courseId) {
      setCanEdit(false);
      return;
    }

    let isMounted = true;

    async function fetchOwnership() {
      try {
        const res = await fetch('/api/create-course/my-courses', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        if (!res.ok) {
          throw new Error('Failed to fetch authored courses');
        }
        //checks if current course is in the list of courses returned from the API (courses authored by the user)
        const json = await res.json();
        const ownsCourse = (json.courses ?? []).some(
          (ownedCourse) => Number(ownedCourse.id) === Number(courseId)
        );

        if (isMounted) {
          setCanEdit(ownsCourse);
        }
      } catch (error) {
        console.error('Failed to check course ownership', error);
        if (isMounted) {
          setCanEdit(false);
        }
      } 
    }
    fetchOwnership();

    return () => {
      isMounted = false;
    };
  }, [courseId, isLoggedIn, session?.access_token]);

  //progress functions for this course
  const { courseProgress, loading } = useProgress(courseId);

  const isCommunityCourse = course?.source === 'community';
  const accessFeatureEnabled = isPartnerCourseAccessEnabled();
  const canOpenLessons = !accessFeatureEnabled || canEdit || !isCommunityCourse || hasApprovedAccess(accessStatus);

  useEffect(() => {
    if (!accessFeatureEnabled || !course || !isCommunityCourse || canEdit) {
      setAccessStatus('approved');
      setAccessLoading(false);
      return;
    }

    if (!isLoggedIn || !session?.access_token) {
      setAccessStatus('not_requested');
      setAccessLoading(false);
      return;
    }

    let active = true;
    setAccessLoading(true);

    async function loadStatus() {
      try {
        const statusPayload = await fetchCourseAccessStatus({
          courseId,
          accessToken: session.access_token,
        });

        if (active) {
          setAccessStatus(statusPayload.status);
          setAccessMessage('');
        }
      } catch (error) {
        console.error('Failed to fetch course access status', error);
        if (active) {
          setAccessStatus('not_requested');
        }
      } finally {
        if (active) {
          setAccessLoading(false);
        }
      }
    }

    loadStatus();

    return () => {
      active = false;
    };
  }, [accessFeatureEnabled, canEdit, course, courseId, isCommunityCourse, isLoggedIn, session?.access_token]);

  async function handleRequestAccess() {
    if (!session?.access_token) {
      setAccessMessage('Sign in to request access.');
      return;
    }

    setRequestSubmitting(true);
    setAccessMessage('');

    try {
      const request = await requestCourseAccess({
        courseId,
        accessToken: session.access_token,
      });

      setAccessStatus(request?.status ?? 'requested');
      setAccessMessage('Access request submitted. Waiting for partner approval.');
    } catch (error) {
      console.error('Failed to request access', error);
      setAccessMessage(error.message || 'Failed to request access. Please try again.');
    } finally {
      setRequestSubmitting(false);
    }
  }

  if (courseLoading) {
    return <CourseLoadingSkeleton />;
  }

  if (!course) {
    return <h2>Course not found</h2>;
  }

  return (
    <section className="course-page" aria-label="Course page">
      <header className="course-header">
        <div className="course-header-actions">
          <Link className="course-back-link" to="/courses">← Back to Courses</Link>
          {canEdit ? (
            <Link className="course-edit-link" to={`/courses/${courseId}/edit`}>
              Edit Course
            </Link>
          ) : null}
        </div>
        <h1 className="course-title">{course.title}</h1>
        {course.source && (
          <p className="course-source-label">
            {course.source === 'community' ? 'Community Course' : 'Official Course'}
          </p>
        )}

        {accessFeatureEnabled && isCommunityCourse && !canOpenLessons ? (
          <div className="course-access-panel" role="status" aria-live="polite">
            <p className="course-access-note">
              Preview only — request access from this partner to unlock lessons and progress tracking.
            </p>
            <p className="course-access-status-label">
              Access Status: <span>{getAccessStatusLabel(accessStatus)}</span>
            </p>
            {isLoggedIn ? (
              (accessStatus === 'not_requested' || accessStatus === 'denied' || accessStatus === 'revoked') ? (
                <button
                  type="button"
                  className="course-request-btn"
                  onClick={handleRequestAccess}
                  disabled={requestSubmitting}
                >
                  {requestSubmitting
                    ? 'Submitting...'
                    : accessStatus === 'not_requested'
                      ? 'Request Access'
                      : 'Request Again'}
                </button>
              ) : null
            ) : (
              <Link className="course-request-login-link" to="/login">
                Sign in to request access
              </Link>
            )}
            {accessMessage ? <p className="course-access-feedback">{accessMessage}</p> : null}
          </div>
        ) : null}

        <div style={{ margin: '1rem 0' }}>
          {loading ? (
            <div className="course-progress-loading" role="status" aria-live="polite">
              <span className="course-loading-sr-only">Loading course progress...</span>
              <Skeleton className="course-progress-skeleton-label" height={12} width="7rem" />
              <Skeleton className="course-progress-skeleton-track" height={8} width="100%" rounded="999px" />
            </div>
          ) : (
            <ProgressBar percent={courseProgress?.progress_pct ?? 0} label="Course Progress" />
          )}
        </div>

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
                    {canOpenLessons ? (
                      <Link className="course-lesson-link" to={`/courses/${courseId}/${lesson.id}`}>
                        Open lesson →
                      </Link>
                    ) : (
                      <span className="course-lesson-link course-lesson-link--locked">
                        Preview only
                      </span>
                    )}
                    <div style={{ margin: '0.5rem 0' }}>
                      {accessLoading ? (
                        <p className="course-access-inline-note">Checking access...</p>
                      ) : !canOpenLessons ? (
                        <p className="course-access-inline-note">Progress unlocks after approval.</p>
                      ) : loading ? (
                        <div className="course-lesson-progress-loading" role="status" aria-live="polite">
                          <span className="course-loading-sr-only">
                            Loading lesson progress for {lesson.title}...
                          </span>
                          <Skeleton className="course-lesson-progress-skeleton-label" height={12} width="5rem" />
                          <Skeleton
                            className="course-lesson-progress-skeleton-track"
                            height={8}
                            width="100%"
                            rounded="999px"
                          />
                        </div>
                      ) : (
                        <ProgressBar
                          percent={lessonInfo?.progress_pct ?? 0}
                          label={`${lessonInfo?.completed_exercises ?? 0}/${lessonInfo?.exercise_count ?? 0}`}
                        />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </header>
    </section>
  );
}

export default Course;
