import './Courses.css'
import Course from './Course.jsx'
import courses from '../data/course-data.js'
import BTViz from '../components/Visualizers/BT-Visualizer.jsx'
import { useNavigate } from "react-router-dom"


function Courses() {
  //TEMPORARY FUNCTIONS, NEED TO ADD FETCH FOR ANSWER VALIDATION LATER
  const handleExerciseSubmit = (e) => {
    e.preventDefault();
    console.log('Exercise submitted');
  };

  const handleExerciseChange = (e) => {
    console.log('Selected answer:', e.target.value);
  };

  let navigate = useNavigate();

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
          ></Course>
        ))}
      </div>
    </>
  )
}

export default Courses
