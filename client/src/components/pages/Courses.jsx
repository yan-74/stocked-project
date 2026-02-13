import './Courses.css'
import Course from './Course.jsx'
import courses from '../../data/course-data.js'
//import { useNavigate } from "react-router-dom"
import { useState } from 'react'


function Courses() {
  //list useState that represents list of answers
  const [answers, setAnswers] = useState({})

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
    const data = await res.json()
    console.log(data.message);
  };

  return (
    <>
      <h2>Available Courses</h2>
      <div>
        { courses.map((course, index) => (
          <Course
            key={index}
            title={course.title}
            sections={course.sections}
            exercises={course.exercises}
            onSubmit={handleExerciseSubmit}
            onChange={handleExerciseChange}
          />
        ))}
      </div>
    </>
  )
}

export default Courses
