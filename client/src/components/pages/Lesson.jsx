import './Lesson.css'
import { useState } from 'react'
import { useParams, Link } from "react-router-dom";
import parse from 'html-react-parser';
import courses from "../../data/course-data.js";
import BTViz from '../Visualizers/BT-Visualizer.jsx'
import CommentSection from '../CommentSection.jsx'


function Lesson() {

  //get courseId & lessonId from route (eg. courses/2)
  const { courseId, lessonId } = useParams();
  const course = courses[courseId];
  const lesson = course.lessons.find(l => l.id === lessonId);

  //list useState that represents list of answers
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({}); 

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
  };

  return (
    <>
      <h1>{lesson.title}</h1>
      <Link to={`/courses/${courseId}`}>← Back to {course.title}</Link>
      {lesson.sections.map((section, index) => (
        <div key={index}>
          <h2>{section.heading}</h2>

          {/*Only display image if section has one*/}
          {section.image && <img src={section.image} alt={section.heading}></img>}
          {section.paragraphs.map((paragraph, pIndex) => (
            <p key={pIndex}>{parse(paragraph)}</p>
          ))}

          {section.list && (
            <ul>
              {section.list.map((item, lIndex) => (
                <li key={lIndex}>{parse(item)}</li>
              ))}
            </ul>
          )}

          <hr></hr>
        </div>
      ))}

      {lesson.exercises && lesson.exercises.map((exercise) => (
        <div key={exercise.id}>
          <h3>{exercise.title}</h3>

          {exercise.data && <BTViz data={exercise.data}/>}
          <br></br>

          <form onSubmit={(e) => {
            e.preventDefault();
            handleExerciseSubmit(exercise.id);
          }}>
            <fieldset>
              <legend>{parse(exercise.legend)}</legend>

              {/* MULTIPLE CHOICE QUESTION */}
              {exercise.type === 'multiple-choice' && (
                <ul>
                  {exercise.options.map((option, oIndex) => (
                    <li key={oIndex}>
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
              <button type="submit">Answer</button>
            </fieldset>
          </form>

          {/* Display result message */}
          {results && results[exercise.id] && <p>{results[exercise.id]}</p>}
        </div>
      ))}
      <br/>
      <CommentSection />
    </>

  );
}

export default Lesson;
