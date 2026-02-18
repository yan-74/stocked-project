import './Course.css'
import { useParams, Link } from "react-router-dom";
import courses from "../../data/course-data.js";


function Course() {

  //get courseId from route (eg. courses/2)
  const { courseId } = useParams();
  const course = courses[courseId];

  if (!course) {
    return <h2>Course not found</h2>;
  }

  //TEMPORARY, REPLACE WITH DATABASE LATER
  const completedLessons = []; 
  const progress = (completedLessons.length / course.lessons.length) * 100;

  return (
    <>
      <h1>{course.title}</h1>
      <Link to="/courses">← Back to Courses</Link>
      <p>Course Progress: {progress.toFixed(0)}%</p>

      <h3>Lessons</h3>
      {course.lessons.map(lesson => (
        <div key={lesson.id}>
          <Link to={`/courses/${courseId}/${lesson.id}`}>
            <h4>{lesson.title}</h4>
          </Link>
        </div>
      ))}
    </>
  );
}

export default Course;
