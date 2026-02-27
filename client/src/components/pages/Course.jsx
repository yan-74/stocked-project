import './Course.css'
import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from 'react';
import { ProgressBar } from '../../components/ProgressBar';
import { useProgress } from '../../hooks/useProgress';
import Skeleton from '../common/Skeleton';


function Course() {

  // get courseId from route (eg. courses/2)
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [courseLoading, setCourseLoading] = useState(true);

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

  //progress functions for this course
  const { courseProgress, loading } = useProgress(courseId);

  if (courseLoading) {
    return <h2>Loading course...</h2>;
  }

  if (!course) {
    return <h2>Course not found</h2>;
  }

  return (
    <section className="course-page" aria-label="Course page">
      <header className="course-header">
        <Link className="course-back-link" to="/courses">← Back to Courses</Link>
        <h1 className="course-title">{course.title}</h1>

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
                    <Link className="course-lesson-link" to={`/courses/${courseId}/${lesson.id}`}>
                      Open lesson →
                    </Link>
                    <div style={{ margin: '0.5rem 0' }}>
                      {loading ? (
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
