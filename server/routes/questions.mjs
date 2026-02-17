import express  from 'express';
import courses from '../../client/src/data/course-data.js'

const router = express.Router();

router.post('/check-answer', async (req, res) => {
  const { exerciseId, answer } = req.body;

  if(!answer || !exerciseId){
    return res.status(400).json(
      {error: "Missing data"}
    );
  }

  //find correct answer based on exerciseId
  let correctAnswer;
  for(const course of courses){
    for(const lesson of course.lessons){
      //if course has no exercises, skip
      if (!Array.isArray(lesson.exercises)) continue;
      for(const exercise of lesson.exercises){
        if(exercise.id === exerciseId){
          correctAnswer = exercise.correctAnswer;
          break;
        }
      }
    }
  }

  if (!correctAnswer) {
    return res.status(400).json({ error: "Exercise not found" });
  }
  
  if(answer === correctAnswer){
    res.json({ message: 'correct!' });
  } else{
    res.json({ message: 'incorrect!' });
  }
});

export default router;