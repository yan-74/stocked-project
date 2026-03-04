import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

// API accepts lessonId from both query/body and normalizes whitespace-only values.
function normalizeLessonId(input) {
  return typeof input === 'string' ? input.trim() : '';
}

// GET /api/comments?lessonId=... - fetch comments for a single lesson, newest first
router.get('/', async (req, res) => {
  try {
    const lessonId = normalizeLessonId(req.query.lessonId);
    if (!lessonId) {
      return res.status(400).json({ error: 'lessonId query parameter is required' });
    }

    const { data: comments, error } = await supabase
      .from('comments')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Collect unique user_ids to fetch their profiles
    const userIds = [...new Set(comments.map((c) => c.user_id).filter(Boolean))];

    let profileMap = {};
    if (userIds.length > 0) {
      // Profile enrichment is intentionally a second query to keep comments table simple.
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, badges')
        .in('id', userIds);

      if (!profileError && profiles) {
        for (const p of profiles) {
          profileMap[p.id] = p;
        }
      }
    }

    // Merge profile data into each comment
    const enriched = comments.map((c) => ({
      ...c,
      profile: profileMap[c.user_id] || null,
    }));

    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/comments - create a new comment (auth required)
// Username is fetched from the DB using the verified JWT — cannot be spoofed.
router.post('/', ensureAuth, async (req, res) => {
  try {
    const { comment, lessonId } = req.body;
    const normalizedLessonId = normalizeLessonId(lessonId);

    // Validate required fields
    if (!normalizedLessonId) {
      return res.status(400).json({ error: 'lessonId is required' });
    }
    if (!comment || !comment.trim()) {
      return res.status(400).json({ error: 'Comment is required' });
    }

    // Fetch username from the DB rather than trusting supplied input.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', req.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return res.status(400).json({ error: 'User profile not found' });
    }

    const row = {
      username: profile.username,
      comment: comment.trim(),
      // lesson_id is required so each lesson has an isolated thread.
      lesson_id: normalizedLessonId,
      user_id: req.user.id,
    };

    const { data, error } = await supabase
      .from('comments')
      .insert(row)
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
