<<<<<<< HEAD
import express from 'express';
=======
import express  from 'express';
>>>>>>> 03e3f32 (Modify questions route to verify correct answers from db)
import supabase from '../config/supabase.mjs';

const router = express.Router();

router.post('/check-answer', async (req, res) => {
  const { exerciseId, answer } = req.body;

  if (!answer || !exerciseId) {
    return res.status(400).json({ error: "Missing data" });
  }

  try {
    // Fetch correct answer from database
    const { data: exercise, error } = await supabase
      .from('exercises')
      .select('correct_answer')
      .eq('id', exerciseId)
      .single();

    if (error || !exercise) {
      return res.status(400).json({ error: "Exercise not found" });
    }

    const correctAnswer = exercise.correct_answer;

    if (answer === correctAnswer) {
      res.json({ message: 'correct!' });
    } else {
      res.json({ message: 'incorrect!' });
    }
  } catch (err) {
    console.error('Error checking answer:', err);
    res.status(500).json({ error: 'Failed to check answer' });
  }
});

export default router;