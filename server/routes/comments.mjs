import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();
const COMMENT_MAX_LENGTH = 500;

// API accepts lessonId from both query/body and normalizes whitespace-only values.
function normalizeLessonId(input) {
  return typeof input === 'string' ? input.trim() : '';
}

function normalizeParentId(input) {
  if (input == null) return null;
  if (typeof input === 'string' && input.trim() === '') return Number.NaN;

  const parsed = Number(input);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return Number.NaN;
  }

  return parsed;
}

// GET /api/comments?lessonId=... - fetch comments for a single lesson, oldest first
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
      .order('created_at', { ascending: true });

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
    const { comment, lessonId, parent_id: rawParentId } = req.body;
    const normalizedLessonId = normalizeLessonId(lessonId);
    const normalizedParentId = normalizeParentId(rawParentId);
    const trimmedComment = typeof comment === 'string' ? comment.trim() : '';

    // Validate required fields
    if (!normalizedLessonId) {
      return res.status(400).json({ error: 'lessonId is required' });
    }
    if (!trimmedComment) {
      return res.status(400).json({ error: 'Comment is required' });
    }
    if (trimmedComment.length > COMMENT_MAX_LENGTH) {
      return res.status(400).json({ error: `Comment must be ${COMMENT_MAX_LENGTH} characters or fewer` });
    }
    if (Number.isNaN(normalizedParentId)) {
      return res.status(400).json({ error: 'parent_id must be a positive integer when provided' });
    }

    if (normalizedParentId !== null) {
      const { data: parentComment, error: parentError } = await supabase
        .from('comments')
        .select('id, lesson_id')
        .eq('id', normalizedParentId)
        .maybeSingle();

      if (parentError) throw parentError;
      if (!parentComment) {
        return res.status(400).json({ error: 'Parent comment not found' });
      }
      if (parentComment.lesson_id !== normalizedLessonId) {
        return res.status(400).json({ error: 'Reply must use the same lessonId as the parent comment' });
      }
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
      comment: trimmedComment,
      // lesson_id is required so each lesson has an isolated thread.
      lesson_id: normalizedLessonId,
      user_id: req.user.id,
    };
    if (normalizedParentId !== null) {
      row.parent_id = normalizedParentId;
    }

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
