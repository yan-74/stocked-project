import './Courses.css'
//import Course from './Course.jsx'
import courses from '../../data/course-data.js'
import { Link } from 'react-router-dom'
//import { useState } from 'react'


function Courses() {
  /*
  //list useState that represents list of answers
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({}); // State to store result messages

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
    const res = await fetch('http://localhost:3000/api/question/check-answer', {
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
  };*/

  return (
    <>
      <h2>Available Courses</h2>
      <div>
        { courses.map((course) => (
          <div key={course.id}>
            <Link to={`/course/${course.id}`}>
              <h3>{course.title}</h3>
            </Link>
          </div>
          /*<Course
            key={index}
            title={course.title}
            sections={course.sections}
            exercises={course.exercises}
            onSubmit={handleExerciseSubmit}
            onChange={handleExerciseChange}
            results={results} // Pass result messages
          />*/
        ))}
      </div>
    </>
  )
}

export default Courses
