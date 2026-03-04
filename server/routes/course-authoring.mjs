import express from 'express';
import { randomUUID } from 'node:crypto';

import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

const ALLOWED_DIFFICULTY = new Set(['beginner', 'intermediate', 'advanced']);
const ALLOWED_STATUS = new Set(['draft', 'published', 'archived']);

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

function normalizeStatus(input) {
  const value = normalizeText(input, 50)?.toLowerCase();
  return value && ALLOWED_STATUS.has(value) ? value : null;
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

router.get('/my-courses', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count, source, status, is_public, created_at, updated_at')
      .eq('created_by', req.user.id)
      .eq('source', 'community')
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return res.status(200).json({ courses: data ?? [] });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to fetch authored courses' });
  }
});

router.post('/courses', async (req, res) => {
  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);
  const difficulty = normalizeDifficulty(req.body?.difficulty) || 'beginner';

  if (!title) {
    return res.status(400).json({ error: 'Course title is required' });
  }

  try {
    const payload = {
      title,
      description,
      difficulty,
      lesson_count: 0,
      source: 'community',
      status: 'draft',
      is_public: false,
      created_by: req.user.id,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('courses')
      .insert(payload)
      .select('id, title, description, difficulty, lesson_count, source, status, is_public, created_by, created_at, updated_at')
      .single();

    if (error) throw error;
    return res.status(201).json({ course: data });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to create course draft' });
  }
});

router.patch('/courses/:courseId', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  const updates = {};

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'title')) {
    const title = normalizeText(req.body.title);
    if (!title) return res.status(400).json({ error: 'Course title cannot be empty' });
    updates.title = title;
  }

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'description')) {
    updates.description = normalizeText(req.body.description, 2000);
  }

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'difficulty')) {
    const difficulty = normalizeDifficulty(req.body.difficulty);
    if (!difficulty) {
      return res.status(400).json({ error: 'Invalid difficulty. Use beginner, intermediate, or advanced' });
    }
    updates.difficulty = difficulty;
  }

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'isPublic')) {
    if (typeof req.body.isPublic !== 'boolean') {
      return res.status(400).json({ error: 'isPublic must be a boolean' });
    }
    updates.is_public = req.body.isPublic;
  }

  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'status')) {
    const status = normalizeStatus(req.body.status);
    if (!status) {
      return res.status(400).json({ error: 'Invalid status. Use draft, published, or archived' });
    }

    if (status === 'published') {
      const ownedCourse = await getOwnedCommunityCourse(courseId, req.user.id);
      if (!ownedCourse) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if ((ownedCourse.lesson_count ?? 0) < 1) {
        return res.status(400).json({ error: 'A published course must contain at least one lesson' });
      }
    }

    updates.status = status;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  try {
    updates.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('courses')
      .update(updates)
      .eq('id', courseId)
      .eq('created_by', req.user.id)
      .eq('source', 'community')
      .select('id, title, description, difficulty, lesson_count, source, status, is_public, updated_at')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: 'Course not found' });
    }

    return res.status(200).json({ course: data });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to update course' });
  }
});

router.post('/courses/:courseId/lessons', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);

  if (!title) {
    return res.status(400).json({ error: 'Lesson title is required' });
  }

  try {
    const course = await getOwnedCommunityCourse(courseId, req.user.id);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const sortOrder = Number.isInteger(req.body?.sortOrder) && req.body.sortOrder >= 0
      ? req.body.sortOrder
      : (course.lesson_count ?? 0);

    const lessonPayload = {
      id: randomUUID(),
      course_id: course.id,
      title,
      description,
      exercise_count: 0,
      sort_order: sortOrder
    };

    const { data: lesson, error: lessonError } = await supabase
      .from('lessons')
      .insert(lessonPayload)
      .select('id, course_id, title, description, exercise_count, sort_order, created_at')
      .single();

    if (lessonError) throw lessonError;

    const { error: updateError } = await supabase
      .from('courses')
      .update({ lesson_count: (course.lesson_count ?? 0) + 1, updated_at: new Date().toISOString() })
      .eq('id', course.id)
      .eq('created_by', req.user.id)
      .eq('source', 'community');

    if (updateError) throw updateError;

    return res.status(201).json({ lesson });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to create lesson' });
  }
});

router.post('/lessons/:lessonId/sections', async (req, res) => {
  const lessonId = normalizeText(req.params.lessonId, 128);
  if (!lessonId) {
    return res.status(400).json({ error: 'Invalid lessonId' });
  }

  try {
    const lesson = await getOwnedLesson(lessonId, req.user.id);
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const heading = normalizeText(req.body?.heading);
    const image = normalizeText(req.body?.image, 1000);
    const paragraphs = normalizeArrayOfStrings(req.body?.paragraphs);
    const list = normalizeArrayOfStrings(req.body?.list);
    const sortOrder = Number.isInteger(req.body?.sortOrder) && req.body.sortOrder >= 0
      ? req.body.sortOrder
      : 0;

    const { data, error } = await supabase
      .from('sections')
      .insert({
        lesson_id: lesson.id,
        heading,
        image,
        paragraphs,
        list,
        sort_order: sortOrder
      })
      .select('id, lesson_id, heading, image, paragraphs, list, sort_order')
      .single();

    if (error) throw error;
    return res.status(201).json({ section: data });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to create section' });
  }
});

router.post('/lessons/:lessonId/exercises', async (req, res) => {
  const lessonId = normalizeText(req.params.lessonId, 128);
  if (!lessonId) {
    return res.status(400).json({ error: 'Invalid lessonId' });
  }

  const title = normalizeText(req.body?.title);
  const type = normalizeText(req.body?.type, 50);
  const legend = normalizeText(req.body?.legend, 2000);
  const correctAnswer = normalizeText(req.body?.correctAnswer);
  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const dataRows = Array.isArray(req.body?.data) ? req.body.data : [];

  if (!title || !type || !correctAnswer) {
    return res.status(400).json({ error: 'Exercise title, type, and correctAnswer are required' });
  }

  if (type.toLowerCase() === 'multiple-choice') {
    const normalizedOptions = options
      .map((option) => ({
        value: normalizeText(option?.value, 255),
        label: normalizeText(option?.label, 255)
      }))
      .filter((option) => option.value && option.label);

    if (normalizedOptions.length < 2) {
      return res.status(400).json({ error: 'Multiple-choice exercises require at least two options' });
    }

    const hasCorrectAnswer = normalizedOptions.some((option) => option.value === correctAnswer);
    if (!hasCorrectAnswer) {
      return res.status(400).json({ error: 'correctAnswer must match one option value' });
    }
  }

  try {
    const lesson = await getOwnedLesson(lessonId, req.user.id);
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const exerciseId = randomUUID();
    const sortOrder = Number.isInteger(req.body?.sortOrder) && req.body.sortOrder >= 0
      ? req.body.sortOrder
      : (lesson.exercise_count ?? 0);

    const { data: exercise, error: exerciseError } = await supabase
      .from('exercises')
      .insert({
        id: exerciseId,
        lesson_id: lesson.id,
        title,
        type,
        legend,
        correct_answer: correctAnswer,
        sort_order: sortOrder
      })
      .select('id, lesson_id, title, type, legend, sort_order')
      .single();

    if (exerciseError) throw exerciseError;

    const normalizedOptions = options
      .map((option) => ({
        exercise_id: exerciseId,
        value: normalizeText(option?.value, 255),
        label: normalizeText(option?.label, 255)
      }))
      .filter((option) => option.value && option.label);

    if (normalizedOptions.length > 0) {
      const { error: optionsError } = await supabase
        .from('exercises_options')
        .insert(normalizedOptions);
      if (optionsError) throw optionsError;
    }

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

    if (normalizedDataRows.length > 0) {
      const { error: dataError } = await supabase
        .from('exercises_data')
        .insert(normalizedDataRows);
      if (dataError) throw dataError;
    }

    const { error: lessonUpdateError } = await supabase
      .from('lessons')
      .update({ exercise_count: (lesson.exercise_count ?? 0) + 1 })
      .eq('id', lesson.id);

    if (lessonUpdateError) throw lessonUpdateError;

    return res.status(201).json({ exercise });
  } catch (requestError) {
    return res.status(500).json({ error: requestError.message || 'Failed to create exercise' });
  }
});

export default router;
