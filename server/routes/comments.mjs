import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

// API accepts lessonId from both query/body and normalizes whitespace-only values.
function normalizeLessonId(input) {
  return typeof input === 'string' ? input.trim() : '';
}

// GET /api/comments?lessonId=... - fetch comments for a single lesson, newest first
// Public — no auth required. Anyone can read lesson comments.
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

// POST /api/comments - create a new comment
// Protected — requires a valid JWT. Username is always read from the authenticated
// user's profile so it cannot be spoofed via the request body.
router.post('/', ensureAuth, async (req, res) => {
  try {
    const { comment, lessonId } = req.body;
    const normalizedLessonId = normalizeLessonId(lessonId);

    if (!normalizedLessonId) {
      return res.status(400).json({ error: 'lessonId is required' });
    }
    if (!comment || !comment.trim()) {
      return res.status(400).json({ error: 'Comment is required' });
    }

    // Fetch the username from the verified user's profile.
    // This cannot be spoofed — req.user.id comes from the validated JWT.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', req.user.id)
      .single();

    if (profileError || !profile?.username) {
      return res.status(400).json({ error: 'User profile not found' });
    }

    const { data, error } = await supabase
      .from('comments')
      .insert({
        username: profile.username,
        comment: comment.trim(),
        lesson_id: normalizedLessonId,
        user_id: req.user.id,
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;