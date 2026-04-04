import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

// Apply auth middleware to all badge routes
router.use(ensureAuth);

/**
 * Badge award conditions:
 * - start: complete official course 1
 * - bronze: complete official course 2
 * - silver: complete official course 3
 * - gold: complete official course 4
 * - plat: complete official course 5
 * - diamond: complete official course 6
 * - ruby: complete official course 7
 * 
 * Note: Partners cannot earn badges (they don't have access to courses)
 */

const COURSE_BADGE_UNLOCKS = [
  { courseId: 1, badgeKey: 'start' },
  { courseId: 2, badgeKey: 'bronze' },
  { courseId: 3, badgeKey: 'silver' },
  { courseId: 4, badgeKey: 'gold' },
  { courseId: 5, badgeKey: 'plat' },
  { courseId: 6, badgeKey: 'diamond' },
  { courseId: 7, badgeKey: 'ruby' },
];

// Helper functions for partner role checking
function normalizeAccountType(input) {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

function isTruthyPartnerFlag(input) {
  return input === true || (typeof input === 'string' && input.trim().toLowerCase() === 'true');
}

function userLooksLikePartner(user) {
  const accountType = normalizeAccountType(
    user?.user_metadata?.account_type ?? user?.app_metadata?.account_type
  );

  if (accountType === 'partner') {
    return true;
  }

  return isTruthyPartnerFlag(
    user?.user_metadata?.is_partner ?? user?.app_metadata?.is_partner
  );
}

async function isUserPartner(userId) {
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('account_type, is_partner')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;

    const profileAccountType = normalizeAccountType(profile?.account_type);
    const profileIsPartner = isTruthyPartnerFlag(profile?.is_partner);

    return profileAccountType === 'partner' || profileIsPartner;
  } catch (error) {
    console.error('Failed to check if user is partner:', error.message || error);
    return false;
  }
}

// Check if course is completed (100% progress) using the progress system
async function isCourseCompleted(userId, courseId) {
  const courseIdInt = Number(courseId);

  // Course 1: visit-based tracking
  if (courseIdInt === 1) {
    const { data: lessons, error: lessonsErr } = await supabase
      .from('lessons')
      .select('id')
      .eq('course_id', courseIdInt);

    if (lessonsErr || !lessons || lessons.length === 0) return false;

    const lessonIds = lessons.map(l => l.id);
    const { data: visitedLessons, error: visitErr } = await supabase
      .from('users_lessons')
      .select('lesson_id')
      .eq('user_id', userId)
      .in('lesson_id', lessonIds);

    if (visitErr) return false;

    // All lessons must be visited
    return (visitedLessons || []).length === lessonIds.length;
  }

  // Course 2: hybrid tracking (1 visit-based + 2 exercise-based)
  if (courseIdInt === 2) {
    const { data: lessons, error: lessonsErr } = await supabase
      .from('lessons')
      .select('id, title')
      .eq('course_id', courseIdInt);

    if (lessonsErr || !lessons || lessons.length === 0) return false;

    // Check Equilibrium lesson is visited
    const equilibriumLesson = lessons.find(l => l.title === 'Equilibrium');
    if (equilibriumLesson) {
      const { data: visited, error: visitErr } = await supabase
        .from('users_lessons')
        .select('lesson_id')
        .eq('user_id', userId)
        .eq('lesson_id', equilibriumLesson.id)
        .single();

      if (visitErr || !visited) return false;
    }

    // Check other lessons (Break of Structure, Liquidity) have exercises completed
    const otherLessons = lessons.filter(l => l.title !== 'Equilibrium');
    const lessonIds = otherLessons.map(l => l.id);

    if (lessonIds.length === 0) return true; // Only Equilibrium exists

    const { data: exercises, error: exercisesErr } = await supabase
      .from('exercises')
      .select('id, lesson_id')
      .in('lesson_id', lessonIds);

    if (exercisesErr || !exercises || exercises.length === 0) return false;

    const exerciseIds = exercises.map(e => e.id);
    const { data: progressData, error: progressErr } = await supabase
      .from('users_exercises')
      .select('exercise_id, progress')
      .eq('user_id', userId)
      .in('exercise_id', exerciseIds);

    if (progressErr) return false;

    // All exercises must be completed
    const completedCount = (progressData || []).filter(p => Number(p.progress) > 0).length;
    return completedCount === exerciseIds.length;
  }

  // Other courses: exercise-based tracking
  const { data: lessons, error: lessonsErr } = await supabase
    .from('lessons')
    .select('id')
    .eq('course_id', courseIdInt);

  if (lessonsErr || !lessons || lessons.length === 0) return false;

  const lessonIds = lessons.map(l => l.id);
  const { data: exercises, error: exercisesErr } = await supabase
    .from('exercises')
    .select('id')
    .in('lesson_id', lessonIds);

  if (exercisesErr || !exercises || exercises.length === 0) return false;

  const exerciseIds = exercises.map(e => e.id);
  const { data: progressData, error: progressErr } = await supabase
    .from('users_exercises')
    .select('exercise_id, progress')
    .eq('user_id', userId)
    .in('exercise_id', exerciseIds);

  if (progressErr) return false;

  const completedCount = (progressData || []).filter(p => Number(p.progress) > 0).length;
  return completedCount === exerciseIds.length;
}

async function isCourseMarkedCompleted(userId, courseId) {
  const { data, error } = await supabase
    .from('users_courses')
    .select('progress')
    .eq('user_id', userId)
    .eq('course_id', Number(courseId))
    .maybeSingle();

  if (error || !data) return false;

  return Number(data.progress) >= 100;
}

// Check and award badges based on course completion
router.post('/check', async (req, res) => {
  const userId = req.user.id;

  try {
    // Skip badge awarding for partners (they don't have access to courses)
    const isPartner = await isUserPartner(userId);
    if (isPartner) {
      return res.status(200).json({
        skipped: true,
        reason: 'Partners cannot earn badges',
        newBadges: [],
        allBadges: []
      });
    }

    // Fetch current badges
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('badges')
      .eq('id', userId)
      .single();

    if (profileErr) {
      return res.status(500).json({ error: profileErr.message });
    }

    const currentBadges = new Set(Array.isArray(profile.badges) ? profile.badges : []);
    const newBadges = [];

    for (const { courseId, badgeKey } of COURSE_BADGE_UNLOCKS) {
      if (currentBadges.has(badgeKey)) {
        continue;
      }

      const isMarkedCompleted = await isCourseMarkedCompleted(userId, courseId);
      if (!isMarkedCompleted) {
        continue;
      }

      const lessonsCompleted = await isCourseCompleted(userId, courseId);
      if (!lessonsCompleted) {
        continue;
      }

      currentBadges.add(badgeKey);
      newBadges.push(badgeKey);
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