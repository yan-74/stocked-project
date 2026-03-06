import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

// Apply auth middleware to all badge routes
router.use(ensureAuth);

/**
 * Badge award conditions:
 * - start: awarded on signup (default in migration)
 * - bronze: complete course 1 (Stock Market Fundamentals)
 * - silver: complete course 2 (Liquidity Foundations)
 * - gold, plat, diamond, ruby: not yet implemented
 */

// Check if course is completed (100% progress)
async function isCourseCompleted(userId, courseId) {
  const courseIdInt = Number(courseId);

  // 1) Fetch lessons for course
  const { data: lessons, error: lessonsErr } = await supabase
    .from('lessons')
    .select('id')
    .eq('course_id', courseIdInt);

  if (lessonsErr || !lessons || lessons.length === 0) {
    return false;
  }

  const lessonIds = lessons.map(l => l.id);

  // 2) Fetch all exercises for these lessons
  const { data: exercises, error: exercisesErr } = await supabase
    .from('exercises')
    .select('id')
    .in('lesson_id', lessonIds);

  if (exercisesErr || !exercises || exercises.length === 0) {
    return false;
  }

  const exerciseIds = exercises.map(e => e.id);

  // 3) Check user progress for all exercises
  const { data: progressData, error: progressErr } = await supabase
    .from('users_exercises')
    .select('exercise_id, progress')
    .eq('user_id', userId)
    .in('exercise_id', exerciseIds);

  if (progressErr) return false;

  // Course is complete if all exercises have progress > 0
  const completedCount = (progressData || []).filter(p => Number(p.progress) > 0).length;
  return completedCount === exerciseIds.length;
}

// Check and award badges based on course completion
router.post('/check', async (req, res) => {
  const userId = req.user.id;

  try {
    // Fetch current badges
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('badges')
      .eq('id', userId)
      .single();

    if (profileErr) {
      return res.status(500).json({ error: profileErr.message });
    }

    const currentBadges = new Set(profile.badges || ['start']);
    const newBadges = [];

    // Check bronze: complete course 1
    if (!currentBadges.has('bronze')) {
      const course1Complete = await isCourseCompleted(userId, 1);
      if (course1Complete) {
        currentBadges.add('bronze');
        newBadges.push('bronze');
      }
    }

    // Check silver: complete course 2
    if (!currentBadges.has('silver')) {
      const course2Complete = await isCourseCompleted(userId, 2);
      if (course2Complete) {
        currentBadges.add('silver');
        newBadges.push('silver');
      }
    }

    // Update profile if new badges were earned
    if (newBadges.length > 0) {
      const updatedBadges = Array.from(currentBadges);
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ badges: updatedBadges })
        .eq('id', userId);

      if (updateErr) {
        return res.status(500).json({ error: updateErr.message });
      }
    }

    return res.status(200).json({
      newBadges,
      allBadges: Array.from(currentBadges)
    });
  } catch (error) {
    console.error('Badge check error:', error);
    return res.status(500).json({ error: 'Failed to check badges' });
  }
});

export default router;