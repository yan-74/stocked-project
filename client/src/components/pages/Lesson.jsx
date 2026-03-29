import './Lesson.css'
import { useState, useEffect } from 'react'
import { useParams, Link } from "react-router-dom";
import parse from 'html-react-parser';
import BTViz from '../Visualizers/BT-Visualizer.jsx'
import CommentSection from '../CommentSection.jsx'
import { useProgress } from '../../hooks/useProgress';
import { useBadges } from '../../context/BadgeContext';
import Skeleton from '../common/Skeleton';
import { useAuth } from '../../auth/useAuth';

function LessonLoadingSkeleton() {
  return (
    <section className="lesson-page" aria-label="Lesson page">
      <header className="lesson-header" role="status" aria-live="polite">
        <span className="lesson-loading-sr-only">Loading lesson...</span>
        <Skeleton className="lesson-loading-back-link" height={14} width="12rem" />
        <Skeleton className="lesson-loading-title" height={34} width="50%" />
      </header>

      <section className="lesson-content" aria-label="Loading lesson content">
        {Array.from({ length: 2 }, (_, sectionIndex) => (
          <article key={`lesson-loading-section-${sectionIndex}`} className="lesson-section-card">
            <Skeleton className="lesson-loading-section-heading" height={26} width="35%" />
            <Skeleton className="lesson-loading-section-line" height={12} width="100%" />
            <Skeleton className="lesson-loading-section-line" height={12} width="92%" />
            <Skeleton className="lesson-loading-section-line" height={12} width="78%" />
          </article>
        ))}
      </section>

      <section className="lesson-exercise-card" aria-label="Loading exercises">
        <Skeleton className="lesson-loading-exercise-title" height={24} width="40%" />
        <Skeleton className="lesson-loading-chart" height={220} width="100%" rounded="0.45rem" />
        <Skeleton className="lesson-loading-option" height={20} width="52%" />
        <Skeleton className="lesson-loading-option" height={20} width="46%" />
        <Skeleton className="lesson-loading-option" height={20} width="49%" />
        <Skeleton className="lesson-loading-answer-button" height={38} width="6rem" rounded="0.35rem" />
      </section>

      <div className="lesson-comments-wrap" aria-label="Loading comments">
        <Skeleton className="lesson-loading-comments-title" height={22} width="9rem" />
        <Skeleton className="lesson-loading-comments-line" height={12} width="100%" />
        <Skeleton className="lesson-loading-comments-line" height={12} width="95%" />
      </div>
    </section>
  );
}

function Lesson() {

  //get courseId & lessonId from route (eg. courses/2)
  const { courseId, lessonId } = useParams();
  const [lesson, setLesson] = useState(null);
  const [courseTitle, setCourseTitle] = useState('Course');
  const [lessonLoading, setLessonLoading] = useState(true);
  const [lessonError, setLessonError] = useState('');

  //list useState that represents list of answers
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({}); 

  const { markExerciseComplete, markLessonVisited } = useProgress(courseId);
  const { checkAndAwardBadges } = useBadges();
  const { session } = useAuth();

  //fetch lesson data when courseId and lessonId change
  useEffect(() => {
    //isMounted used as a guard if component unmounts (user navigates away) before fetch finishes
    let isMounted = true;
    async function fetchLesson(){
      setLessonLoading(true);
      try{
        const headers = {};
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }

        const res = await fetch(`/api/courses/${courseId}/lessons/${lessonId}`, { headers });
        if(!res.ok) {
          if (res.status === 401) {
            throw new Error('Sign in and request access to open this partner lesson.');
          }
          if (res.status === 403) {
            throw new Error('Preview only: your access request must be approved before opening this lesson.');
          }
          throw new Error (`${res.status} ${res.statusText}`)
        };

        const json = await res.json();
        //only setLesson if component is currently mounted
        if(isMounted){
          setLesson(json.lesson ?? null);
          setCourseTitle(json.lesson.course_title ?? 'Course');
          setLessonError('');
        }
      }
      catch(error){
        console.error('Failed to fetch lesson', error);
        if (isMounted) {
          setLesson(null);
          setCourseTitle('Course');
          setLessonError(error.message || 'Lesson not found');
        }
      }
      finally {
        if (isMounted) {
          setLessonLoading(false);
        }
      }
    }

    fetchLesson();
    //cleanup function that sets isMounted to false
    return () => {
      isMounted = false;
    };
  }, [courseId, lessonId, session?.access_token]);

  // Mark lesson as visited when successfully loaded (for course progress)
  // Only for specific lessons that use visit-based tracking:
  // - Course 1: all lessons
  // - Course 2: only "Equilibrium" lesson
  useEffect(() => {
    if (!lessonLoading && lesson && lessonId && markLessonVisited) {
      const shouldTrackVisit = 
        (courseId === '1') || // Course 1: all lessons tracked by visit
        (courseId === '2' && lesson.title === 'Equilibrium'); // Course 2: only Equilibrium
      
      if (shouldTrackVisit) {
        markLessonVisited(lessonId).then(() => {
          // Check for newly earned badges after visiting lesson
          if (checkAndAwardBadges) {
            checkAndAwardBadges().catch(err => {
              console.warn('Failed to check badges after visit', err);
            });
          }
        }).catch(err => {
          console.warn('Failed to mark lesson as visited', err);
        });
      }
    }
  }, [lessonLoading, lesson, lessonId, courseId, markLessonVisited, checkAndAwardBadges]);

  if (lessonLoading) {
    return <LessonLoadingSkeleton />;
  }

  if (!lesson) {
    return (
      <section className="lesson-page" aria-label="Lesson unavailable">
        <header className="lesson-header">
          <Link className="lesson-back-link" to={`/courses/${courseId}`}>← Back to Course</Link>
          <h1 className="lesson-title">Lesson unavailable</h1>
        </header>
        <p>{lessonError || 'Lesson not found'}</p>
      </section>
    );
  }

  //all other answers unchanged, just update answer based on exercise id
  const handleExerciseChange = (exerciseId, value) => {
    setAnswers(prev => ({
      ...prev,
      [exerciseId]: value
    }));
  };

  const handleExerciseSubmit = async (exerciseId) => {
    const answer = answers[exerciseId];
    //send answer to backend to check if correct
    const res = await fetch('/api/question/check-answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ exerciseId, answer })
    });
    const data = await res.json();
    setResults(prev => ({
      ...prev,
      [exerciseId]: data.message // Store the result message
    }));

    // If correct, notify progress service so the exercise is marked complete
    try {
      if (data.message === 'correct!') {
        await markExerciseComplete(exerciseId);
        // Check for newly earned badges after completing exercise
        await checkAndAwardBadges();
      }
    } catch (err) {
      // non-fatal: show a console warning and keep the result shown
      console.warn('Failed to mark exercise complete', err);
    }
  };

  const contentBlocks = Array.isArray(lesson.content) ? lesson.content : [];

  return (
    <section className="lesson-page" aria-label="Lesson page">
      <header className="lesson-header">
        <Link className="lesson-back-link" to={`/courses/${courseId}`}>← Back to {courseTitle}</Link>
        <h1 className="lesson-title">{lesson.title}</h1>
      </header>

      <section className="lesson-content" aria-label="Lesson content">
        {contentBlocks.map((block, index) => {
          const blockType = String(block?.type ?? '').toLowerCase();

          if (blockType === 'exercise') {
            const exercise = block?.content ?? {};
            const exerciseType = String(exercise.type ?? '').toLowerCase().replaceAll('_', '-');
            const resultMessage = results?.[exercise.id];
            const normalizedResult = String(resultMessage || '').toLowerCase();
            const resultState = normalizedResult.includes('incorrect')
              ? 'error'
              : normalizedResult.includes('correct')
                ? 'success'
                : '';

            return (
              <section key={`exercise-${exercise.id ?? index}`} className="lesson-exercise-card">
                <h3 className="lesson-exercise-title">{exercise.title}</h3>

                {Array.isArray(exercise.data) && exercise.data.length > 0 && <BTViz data={exercise.data} />}

                <form className="lesson-exercise-form" onSubmit={(e) => {
                  e.preventDefault();
                  handleExerciseSubmit(exercise.id);
                }}>
                  <fieldset className="lesson-exercise-fieldset">
                    <legend>{parse(exercise.legend || '')}</legend>

                    {(exerciseType === 'multiple-choice' || exerciseType === 'multi-choice') && (
                      <ul className="lesson-options-list">
                        {(exercise.options ?? []).map((option, oIndex) => (
                          <li key={oIndex} className="lesson-option-item">
                            <input
                              id={`exercise-${exercise.id}-opt-${oIndex}`}
                              type="radio"
                              name={`exercise-${exercise.id}`}
                              value={option.value}
                              onChange={(e) => handleExerciseChange(exercise.id, e.target.value)}
                              checked={answers[exercise.id] === option.value}
                            />
                            <label htmlFor={`exercise-${exercise.id}-opt-${oIndex}`}>{option.label}</label>
                          </li>
                        ))}
                      </ul>
                    )}

                    {exerciseType === 'true-false' && (
                      <ul className="lesson-options-list">
                        {['true', 'false'].map((val) => (
                          <li key={val} className="lesson-option-item">
                            <input
                              id={`exercise-${exercise.id}-tf-${val}`}
                              type="radio"
                              name={`exercise-${exercise.id}`}
                              value={val}
                              onChange={(e) => handleExerciseChange(exercise.id, e.target.value)}
                              checked={answers[exercise.id] === val}
                              aria-checked={answers[exercise.id] === val}
                            />
                            <label htmlFor={`exercise-${exercise.id}-tf-${val}`}>{val === 'true' ? 'True' : 'False'}</label>
                          </li>
                        ))}
                      </ul>
                    )}

                    {exerciseType === 'short-answer' && (
                      <div className="lesson-short-answer">
                        <label htmlFor={`exercise-${exercise.id}-short`} className="sr-only">Answer</label>
                        <input
                          id={`exercise-${exercise.id}-short`}
                          type="text"
                          value={answers[exercise.id] || ''}
                          onChange={(e) => handleExerciseChange(exercise.id, e.target.value)}
                          className="create-course-input"
                          placeholder="Type your answer here"
                        />
                      </div>
                    )}

                    <button className="lesson-submit-btn" type="submit">Answer</button>
                  </fieldset>
                </form>

                {resultMessage && (
                  <p className={`lesson-result-message${resultState ? ` ${resultState}` : ''}`}>
                    {resultMessage}
                  </p>
                )}
              </section>
            );
          }

          if (blockType === 'image') {
            const heading = block?.heading ?? 'Lesson image';
            if (typeof block?.content !== 'string' || !block.content.trim()) return null;

            return (
              <article key={`image-${index}`} className="lesson-section-card">
                {heading ? <h2 className="lesson-section-heading">{heading}</h2> : null}
                <img className="lesson-section-image" src={block.content} alt={heading}></img>
              </article>
            );
          }

          if (blockType === 'paragraph') {
            if (typeof block?.content !== 'string' || !block.content.trim()) return null;

            return (
              <article key={`paragraph-${index}`} className="lesson-section-card">
                {block?.heading ? <h2 className="lesson-section-heading">{block.heading}</h2> : null}
                <p className="lesson-section-paragraph">{parse(block.content)}</p>
              </article>
            );
          }

          if (blockType === 'list') {
            const items = Array.isArray(block?.content) ? block.content : [];
            if (items.length === 0) return null;

            return (
              <article key={`list-${index}`} className="lesson-section-card">
                {block?.heading ? <h2 className="lesson-section-heading">{block.heading}</h2> : null}
                <ul className="lesson-section-list">
                  {items.map((item, itemIndex) => (
                    <li key={itemIndex}>{parse(item)}</li>
                  ))}
                </ul>
              </article>
            );
          }

          return null;
        })}
      </section>

      <div className="lesson-comments-wrap">
      {/* Pass lesson.id so each lesson renders an isolated comment thread. */}
      <CommentSection lessonId={lesson.id} />
      </div>
    </section>

  );
}

export default Lesson;
