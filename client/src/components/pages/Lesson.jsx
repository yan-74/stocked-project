import './Lesson.css'
import { useState, useEffect } from 'react'
import { useParams, Link } from "react-router-dom";
import parse from 'html-react-parser';
import BTViz from '../Visualizers/BT-Visualizer.jsx'
import CommentSection from '../CommentSection.jsx'
import { useProgress } from '../../hooks/useProgress';
import { useBadges } from '../../context/BadgeContext';


function Lesson() {

  //get courseId & lessonId from route (eg. courses/2)
  const { courseId, lessonId } = useParams();
  const [lesson, setLesson] = useState(null);
  const [courseTitle, setCourseTitle] = useState('Course');
  const [lessonLoading, setLessonLoading] = useState(true);

  //list useState that represents list of answers
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({}); 

  const { markExerciseComplete, markLessonVisited } = useProgress(courseId);
  const { checkAndAwardBadges } = useBadges();

  //fetch lesson data when courseId and lessonId change
  useEffect(() => {
    //isMounted used as a guard if component unmounts (user navigates away) before fetch finishes
    let isMounted = true;
    async function fetchLesson(){
      setLessonLoading(true);
      try{
        const res = await fetch(`/api/courses/${courseId}/lessons/${lessonId}`);
        if(!res.ok) { throw new Error (`${res.status} ${res.statusText}`)};

        const json = await res.json();
        //only setLesson if component is currently mounted
        if(isMounted){
          setLesson(json.lesson ?? null);
          setCourseTitle(json.lesson.course_title ?? 'Course');
        }
      }
      catch(error){
        console.error('Failed to fetch lesson', error);
        if (isMounted) {
          setLesson(null);
          setCourseTitle('Course');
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
  }, [courseId, lessonId]);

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
    return <h2>Loading lesson...</h2>;
  }

  if (!lesson) {
    return <h2>Lesson not found</h2>;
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

  return (
    <section className="lesson-page" aria-label="Lesson page">
      <header className="lesson-header">
        <Link className="lesson-back-link" to={`/courses/${courseId}`}>← Back to {courseTitle}</Link>
        <h1 className="lesson-title">{lesson.title}</h1>
      </header>

      <section className="lesson-content" aria-label="Lesson content">
      {(lesson.sections ?? []).map((section, index) => (
        <article key={index} className="lesson-section-card">
          <h2 className="lesson-section-heading">{section.heading}</h2>

          {/*Only display image if section has one*/}
          {section.image && <img className="lesson-section-image" src={section.image} alt={section.heading}></img>}
          {section.paragraphs.map((paragraph, pIndex) => (
            <p className="lesson-section-paragraph" key={pIndex}>{parse(paragraph)}</p>
          ))}

          {section.list && (
            <ul className="lesson-section-list">
              {section.list.map((item, lIndex) => (
                <li key={lIndex}>{parse(item)}</li>
              ))}
            </ul>
          )}

        </article>
      ))}
      </section>

      {lesson.exercises && lesson.exercises.map((exercise) => (
        <section key={exercise.id} className="lesson-exercise-card">
          <h3 className="lesson-exercise-title">{exercise.title}</h3>

          {(() => {
            const resultMessage = results?.[exercise.id];
            const normalizedResult = String(resultMessage || '').toLowerCase();
            const resultState = normalizedResult.includes('incorrect')
              ? 'error'
              : normalizedResult.includes('correct')
                ? 'success'
                : '';

            return (
              <>

          {exercise.data && <BTViz data={exercise.data}/>}

          <form className="lesson-exercise-form" onSubmit={(e) => {
            e.preventDefault();
            handleExerciseSubmit(exercise.id);
          }}>
            <fieldset className="lesson-exercise-fieldset">
              <legend>{parse(exercise.legend || '')}</legend>

              {/* MULTIPLE CHOICE QUESTION */}
              {exercise.type === 'multiple-choice' && (
                <ul className="lesson-options-list">
                  {(exercise.options ?? []).map((option, oIndex) => (
                    <li key={oIndex} className="lesson-option-item">
                      <input
                        type="radio"
                        name={`exercise-${exercise.id}`}
                        value={option.value}
                        onChange={(e) => handleExerciseChange(exercise.id, e.target.value)}
                      />
                      <label>{option.label}</label>
                    </li>
                  ))}
                </ul>
              )}
              <button className="lesson-submit-btn" type="submit">Answer</button>
            </fieldset>
          </form>

          {/* Display result message */}
          {resultMessage && (
            <p className={`lesson-result-message${resultState ? ` ${resultState}` : ''}`}>
              {resultMessage}
            </p>
          )}
              </>
            );
          })()}
        </section>
      ))}
      <div className="lesson-comments-wrap">
      {/* Pass lesson.id so each lesson renders an isolated comment thread. */}
      <CommentSection lessonId={lesson.id} />
      </div>
    </section>

  );
}

export default Lesson;
