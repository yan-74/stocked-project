import express from 'express';
import { randomUUID } from 'node:crypto';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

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
    //insert course into supabase
    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .insert(payload)
      .select('id, title, description, difficulty, lesson_count, source, created_by, created_at')
      .single();
    if (courseError) throw courseError;
    
    return res.status(201).json({ course: courseRow });
  } catch (err) {
      console.error('Failed to create course', err.message || err);
      res.status(500).json({ error: err.message || 'Failed to create course' });
  }
});

//TEMP ROUTER FOR EDITING A COURSE
router.patch('/courses/:courseId', async(req, res) => {
  const courseId = parsePositiveInt(req.params?.courseId);
  if (!courseId) {
    return res.status(400).json({ error: 'Invalid course ID' });
  }
});

//add a lesson to a course
router.post('/courses/:courseId/lessons', async(req, res) => {
  const courseId = parsePositiveInt(req.params?.courseId);
  if (!courseId) {
    return res.status(400).json({ error: 'Invalid course ID' });
  }
  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);

  if(!title) {
    return res.status(400).json({ error: 'Missing lesson title' });
  }

  try{
    const course = await getOwnedCommunityCourse(courseId, req.user.id);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const sortOrder = Number.isInteger(req.body?.sort_order) && req.body.sort_order >= 0 ? req.body.sort_order : null;

    const payload = {
      id: randomUUID(),
      course_id: courseId,
      title,
      description,
      exercise_count: 0,
      created_at: new Date().toISOString(),
      sort_order: sortOrder,
    };

    //insert new lesson into supabase
    const { data: lessonRow, error: lessonError } = await supabase
      .from('lessons')
      .insert(payload)
      .select('id, course_id, title, description, exercise_count, created_at,sort_order')
      .single();
    if (lessonError) throw lessonError;

    //update corresponding course's lesson count and updated_at
    const { error: updateError } = await supabase
      .from('courses')
      .update({ lesson_count: (course.lesson_count ?? 0) + 1, updated_at: new Date().toISOString() })
      .eq('id', courseId)
      .eq('created_by', req.user.id)
      .eq('source', 'community');
    if (updateError) throw updateError;
    
    return res.status(201).json({ lesson: lessonRow });
  } catch (err) {
      console.error('Failed to create lesson', err.message || err);
      res.status(500).json({ error: err.message || 'Failed to create lesson' });
  }
});

router.post('/lessons/:lessonId/sections', async(req, res) => {
  const lessonId = normalizeText(req.params?.lessonId, 128);
  if (!lessonId) {
    return res.status(400).json({ error: 'Invalid lesson ID' });
  }

  try{
    const lesson = await getOwnedLesson(lessonId, req.user.id);
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    
    const heading = normalizeText(req.body?.heading);
    const image = normalizeText(req.body?.image, 1000);
    const paragraphs = normalizeArrayOfStrings(req.body?.paragraphs);
    const list = normalizeArrayOfStrings(req.body?.list);
    const sortOrder = Number.isInteger(req.body?.sort_order) && req.body.sort_order >= 0 ? req.body.sort_order : 0;

    const { data: sectionRow, error: sectionError } = await supabase
      .from('sections')
      .insert({
        lesson_id: lessonId,
        heading,
        image,
        paragraphs,
        list,
        sort_order: sortOrder
      })
      .select('id, lesson_id, heading, image, paragraphs, list, sort_order')
      .single();
    if (sectionError) throw sectionError;

    return res.status(201).json({ section: sectionRow });
  } catch (err) {
    console.error('Failed to create section', err.message || err);
    res.status(500).json({ error: err.message || 'Failed to create section' });
  }
});

router.post('/lessons/:lessonId/exercises', async(req, res) => {
  const lessonId = normalizeText(req.params?.lessonId, 128);
  if (!lessonId) {
    return res.status(400).json({ error: 'Invalid lesson ID' });
  }

  //normalize exercise fields
  const title = normalizeText(req.body?.title);
  const type = normalizeText(req.body?.type, 50);
  const legend = normalizeText(req.body?.legend, 2000);
  const correctAnswer = normalizeText(req.body?.correct_answer);
  const options = Array.isArray(req.body?.options) ? req.body.options: [];
  const dataRows = Array.isArray(req.body?.data) ? req.body.data : [];

  if(!title || !type || !correctAnswer) {
    return res.status(400).json({ error: 'Missing required fields: title, type, or correct_answer' });
  }

  //validate options for multiple-choice exercises
  if(type.toLowerCase() === 'multiple-choice'){
    const normalizedOptions = options
      .map((option) => ({
        value: normalizeText(option?.value, 255),
        label: normalizeText(option?.label, 255),
      }))
      .filter((option) => option.value && option.label);

    if (normalizedOptions.length < 2) {
      return res.status(400).json({ error: 'Multiple-choice exercises require at least 2 valid options' });
    }

    //check if correct answer matches one of the option values for multiple-choice exercises
    const hasCorrectAnswer = normalizedOptions.some((option) => option.value === correctAnswer);
    if (!hasCorrectAnswer) {
      return res.status(400).json({ error: 'Correct answer must match one option value' });
    }
  }

  try{
    const lesson = await getOwnedLesson(lessonId, req.user.id);
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    
    const exerciseId = randomUUID();
    const sortOrder = Number.isInteger(req.body?.sort_order) && req.body.sort_order >= 0 ? req.body.sort_order : (lesson.exercise_count ?? 0);

    //insert new exercise into supabase
    const { data: exerciseRow, error: exerciseError } = await supabase
      .from('exercises')
      .insert({
        id: exerciseId,
        lesson_id: lessonId,
        title,
        type,
        legend,
        correct_answer : correctAnswer,
        sort_order: sortOrder
      })
      .select('id, lesson_id, title, type, legend, sort_order')
      .single();
    if (exerciseError) throw exerciseError;

    //map options to exercise_id
    const normalizedOptions = options
      .map((option) => ({
        exercise_id: exerciseId,
        value: normalizeText(option?.value, 255),
        label: normalizeText(option?.label, 255),
      }))
      .filter((option) => option.value && option.label);

    //insert new options into supabase
    if (normalizedOptions.length > 0) {
      const { error: optionsError } = await supabase
        .from('exercise_options')
        .insert(normalizedOptions);
      if (optionsError) throw optionsError;
    }

    //map data rows to exercise_id
    const normalizedDataRows = dataRows
      .map((candle) => ({
        exercise_id: exerciseId,
        time: normalizeText(candle?.time, 32),
        open: Number(candle?.open),
        close: Number(candle?.close),
        high: Number(candle?.high),
        low: Number(candle?.low)
      }))
      .filter(
        (candle) => 
          candle.time && 
          Number.isFinite(candle.open) && 
          Number.isFinite(candle.close) && 
          Number.isFinite(candle.high) && 
          Number.isFinite(candle.low)
      );

    //insert new data rows into supabase
    if (normalizedDataRows.length > 0) {
      const { error: dataError } = await supabase
        .from('exercise_data')
        .insert(normalizedDataRows);
      if (dataError) throw dataError;
    }

    //update corresponding lesson's exercise count
    const { error: updateError } = await supabase
      .from('lessons')
      .update({ exercise_count: (lesson.exercise_count ?? 0) + 1 })
      .eq('id', lessonId);
    if (updateError) throw updateError;

    return res.status(201).json({ exercise: exerciseRow });
  } catch (err) {
    console.error('Failed to create exercise', err.message || err);
    res.status(500).json({ error: err.message || 'Failed to create exercise' });
  }
});

export default router;
