import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

// GET /api/comments - fetch all comments, newest first
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/comments - create a new comment
router.post('/', async (req, res) => {
  try {
    const { username, comment } = req.body;

    // Validate required fields
    if (!username || !username.trim()) {
      return res.status(400).json({ error: 'Username is required' });
    }
    if (!comment || !comment.trim()) {
      return res.status(400).json({ error: 'Comment is required' });
    }

    const { data, error } = await supabase
      .from('comments')
      .insert({ username: username.trim(), comment: comment.trim() })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
