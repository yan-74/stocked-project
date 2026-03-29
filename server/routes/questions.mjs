import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

router.post('/check-answer', async (req, res) => {
  const { exerciseId, answer } = req.body;

  if (!answer || !exerciseId) {
    return res.status(400).json({ error: "Missing data" });
  }

  try {
    // Fetch correct answer and type from database
    const { data: exercise, error } = await supabase
      .from('exercises')
      .select('correct_answer, type')
      .eq('id', exerciseId)
      .single();

    if (error || !exercise) {
      return res.status(400).json({ error: "Exercise not found" });
    }

    const correctAnswer = exercise.correct_answer;
    const type = (exercise.type || '').toLowerCase();

    // Short-answer comparisons are case-insensitive and trimmed.
    if (type === 'short-answer') {
      const a = String(answer).trim().toLowerCase();
      const c = String(correctAnswer).trim().toLowerCase();
      if (a === c) {
        return res.json({ message: 'correct!' });
      }
      return res.json({ message: 'incorrect!' });
    }

    // Default: strict equality (multiple-choice, true-false)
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