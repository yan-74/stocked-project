import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

const ALLOWED_DIFFICULTY = new Set(['beginner', 'intermediate', 'advanced']);

function normalizeText(input, maxLength = 255) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (!value) return null;
  return value.slice(0, maxLength);
}

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function normalizeDifficulty(input) {
  const value = normalizeText(input, 50)?.toLowerCase();
  return value && ALLOWED_DIFFICULTY.has(value) ? value : null;
}

function normalizeArrayOfStrings(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((value) => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);
}

async function getOwnedCommunityCourse(courseId, userId) {
  const { data, error } = await supabase
    .from('courses')
    .select('id, title, lesson_count, created_by, source, status, is_public')
    .eq('id', courseId)
    .eq('created_by', userId)
    .eq('source', 'community')
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function getOwnedLesson(lessonId, userId) {
  const { data: lesson, error: lessonError } = await supabase
    .from('lessons')
    .select('id, course_id, exercise_count')
    .eq('id', lessonId)
    .maybeSingle();

  if (lessonError) throw lessonError;
  if (!lesson) return null;

  const course = await getOwnedCommunityCourse(lesson.course_id, userId);
  if (!course) return null;

  return lesson;
}

router.use(ensureAuth);


//get all current user's created courses
router.get('/my-courses', async(req, res) => {
  try {
    const { data, error } = await supabase
        .from('courses')
        .select('id, title, description, difficulty, lesson_count, source, created_at')
        .eq('created_by', req.user.id)
        .eq('source', 'community')
        .order('id', { ascending: true });
    if (error) return res.status(400).json({ error: error.message });

    res.status(200).json({ courses: data ?? [] });
  } catch (err) {
      console.error('Failed to fetch authored courses', err.message || err);
      res.status(500).json({ error: err.message || 'Failed to fetch authored courses' });
  }
});

//create a single course
router.post('/courses', async(req, res) => {
  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);
  const difficulty = normalizeDifficulty(req.body?.difficulty) || 'beginner';
 
  if (!title) {
    return res.status(400).json({ error: 'Missing course title' });
  }

  try {
    const payload = {
      title,
      description,
      difficulty,
      lesson_count: 0,
      source: 'community',
      created_by: req.user.id,
    };

    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .insert(payload)
      .select('id, title, description, difficulty, lesson_count, source, created_by, created_at')
      .single();
    if (courseError) throw courseError;
    
    return res.status(201).json({ course: courseRow });
  } catch (err) {
      console.error('Failed to fetch courses catalog', err.message || err);
      res.status(500).json({ error: err.message || 'Failed to fetch courses' });
  }
});

//add a lesson to a course
router.get('/courses/:courseId/lessons', async(req, res) => {

});

export default router;
