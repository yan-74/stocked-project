import express from 'express';
import { randomUUID } from 'node:crypto';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

const ALLOWED_DIFFICULTY = new Set(['beginner', 'intermediate', 'advanced']);
const ALLOWED_EXERCISE_TYPES = new Set(['multiple-choice', 'true-false', 'short-answer']);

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

function isTrimmedLengthOver(input, maxLength) {
  if (typeof input !== 'string') return false;
  return input.trim().length > maxLength;
}

function isValidHttpUrl(input) {
  if (typeof input !== 'string') return false;
  try {
    const url = new URL(input);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function hasValidCandleShape(candle) {
  if (candle.high < candle.low) return false;
  if (candle.open < candle.low || candle.open > candle.high) return false;
  if (candle.close < candle.low || candle.close > candle.high) return false;
  return true;
}

function normalizeArrayOfStrings(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((value) => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);
}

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

async function ensurePartner(req, res, next) {
  try {
    if (userLooksLikePartner(req.user)) {
      return next();
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('account_type, is_partner')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    const profileAccountType = normalizeAccountType(profile?.account_type);
    const profileIsPartner = isTruthyPartnerFlag(profile?.is_partner);

    if (profileAccountType === 'partner' || profileIsPartner) {
      return next();
    }

    return res.status(403).json({ error: 'Partner account required' });
  } catch (err) {
    console.error('Partner authorization check failed', err.message || err);
    return res.status(500).json({ error: 'Failed to authorize partner account' });
  }
}

async function getOwnedCommunityCourse(courseId, userId) {
  const { data, error } = await supabase
    .from('courses')
    .select('id, title, lesson_count, created_by, source')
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
router.use(ensurePartner);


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
  if (typeof req.body?.title !== 'string' || !req.body.title.trim()) {
    return res.status(400).json({ error: 'Missing course title' });
  }
  if (isTrimmedLengthOver(req.body.title, 255)) {
    return res.status(400).json({ error: 'Course title must be at most 255 characters' });
  }
  if (req.body?.description != null && typeof req.body.description !== 'string') {
    return res.status(400).json({ error: 'Course description must be a string' });
  }
  if (isTrimmedLengthOver(req.body?.description, 2000)) {
    return res.status(400).json({ error: 'Course description must be at most 2000 characters' });
  }
  if (typeof req.body?.difficulty !== 'string' || !req.body.difficulty.trim()) {
    return res.status(400).json({ error: 'Select a difficulty' });
  }

  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);
  const difficulty = normalizeDifficulty(req.body?.difficulty);
 
  if (!difficulty) {
    return res.status(400).json({ error: 'Select a valid difficulty' });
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

  if (typeof req.body?.title !== 'string' || !req.body.title.trim()) {
    return res.status(400).json({ error: 'Missing lesson title' });
  }
  if (isTrimmedLengthOver(req.body.title, 255)) {
    return res.status(400).json({ error: 'Lesson title must be at most 255 characters' });
  }
  if (req.body?.description != null && typeof req.body.description !== 'string') {
    return res.status(400).json({ error: 'Lesson description must be a string' });
  }
  if (isTrimmedLengthOver(req.body?.description, 2000)) {
    return res.status(400).json({ error: 'Lesson description must be at most 2000 characters' });
  }
  if (req.body?.sort_order != null && (!Number.isInteger(req.body.sort_order) || req.body.sort_order < 0)) {
    return res.status(400).json({ error: 'sort_order must be a non-negative integer' });
  }

  const title = normalizeText(req.body?.title);
  const description = normalizeText(req.body?.description, 2000);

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

    //update corresponding course's lesson count
    const { error: updateError } = await supabase
      .from('courses')
      .update({ lesson_count: (course.lesson_count ?? 0) + 1 })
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

  if (req.body?.heading != null && typeof req.body.heading !== 'string') {
    return res.status(400).json({ error: 'Section heading must be a string' });
  }
  if (req.body?.image != null && typeof req.body.image !== 'string') {
    return res.status(400).json({ error: 'Section image URL must be a string' });
  }
  if (isTrimmedLengthOver(req.body?.heading, 255)) {
    return res.status(400).json({ error: 'Section heading must be at most 255 characters' });
  }
  if (isTrimmedLengthOver(req.body?.image, 1000)) {
    return res.status(400).json({ error: 'Section image URL must be at most 1000 characters' });
  }
  if (req.body?.sort_order != null && (!Number.isInteger(req.body.sort_order) || req.body.sort_order < 0)) {
    return res.status(400).json({ error: 'sort_order must be a non-negative integer' });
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

    if (image && !isValidHttpUrl(image)) {
      return res.status(400).json({ error: 'Use a valid http:// or https:// image URL' });
    }
    if (!heading && !image && paragraphs.length === 0 && list.length === 0) {
      return res.status(400).json({ error: 'Section must include at least one content field' });
    }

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

  if (typeof req.body?.title !== 'string' || !req.body.title.trim()) {
    return res.status(400).json({ error: 'Missing required field: title' });
  }
  if (typeof req.body?.type !== 'string' || !req.body.type.trim()) {
    return res.status(400).json({ error: 'Missing required field: type' });
  }
  if (typeof req.body?.correct_answer !== 'string' || !req.body.correct_answer.trim()) {
    return res.status(400).json({ error: 'Missing required field: correct_answer' });
  }
  if (req.body?.legend != null && typeof req.body.legend !== 'string') {
    return res.status(400).json({ error: 'Legend must be a string' });
  }
  if (isTrimmedLengthOver(req.body.title, 255)) {
    return res.status(400).json({ error: 'Exercise title must be at most 255 characters' });
  }
  if (isTrimmedLengthOver(req.body.type, 50)) {
    return res.status(400).json({ error: 'Exercise type must be at most 50 characters' });
  }
  if (isTrimmedLengthOver(req.body?.legend, 2000)) {
    return res.status(400).json({ error: 'Exercise legend must be at most 2000 characters' });
  }
  if (isTrimmedLengthOver(req.body.correct_answer, 255)) {
    return res.status(400).json({ error: 'Correct answer must be at most 255 characters' });
  }
  if (req.body?.sort_order != null && (!Number.isInteger(req.body.sort_order) || req.body.sort_order < 0)) {
    return res.status(400).json({ error: 'sort_order must be a non-negative integer' });
  }
  if (req.body?.options != null && !Array.isArray(req.body.options)) {
    return res.status(400).json({ error: 'options must be an array' });
  }
  if (req.body?.data != null && !Array.isArray(req.body.data)) {
    return res.status(400).json({ error: 'data must be an array' });
  }

  //normalize exercise fields
  const title = normalizeText(req.body?.title);
  const type = normalizeText(req.body?.type, 50);
  const normalizedType = type?.toLowerCase();
  const legend = normalizeText(req.body?.legend, 2000);
  let correctAnswer = normalizeText(req.body?.correct_answer);
  const options = Array.isArray(req.body?.options) ? req.body.options: [];
  const dataRows = Array.isArray(req.body?.data) ? req.body.data : [];

  if(!title || !normalizedType || !correctAnswer) {
    return res.status(400).json({ error: 'Missing required fields: title, type, or correct_answer' });
  }
  if (!ALLOWED_EXERCISE_TYPES.has(normalizedType)) {
    return res.status(400).json({ error: 'Exercise type is invalid' });
  }

  const normalizedOptions = options.map((option) => {
    const value = normalizeText(option?.value, 255);
    const label = normalizeText(option?.label, 255);
    if (!value || !label) return null;
    return { value, label };
  });
  if (options.length > 0 && normalizedOptions.some((option) => !option)) {
    return res.status(400).json({ error: 'Options include invalid values' });
  }
  const validatedOptions = normalizedOptions.filter(Boolean);

  const normalizedDataRows = dataRows.map((candle) => ({
    time: normalizeText(candle?.time, 32),
    open: Number(candle?.open),
    close: Number(candle?.close),
    high: Number(candle?.high),
    low: Number(candle?.low)
  }));
  const hasInvalidDataRow = normalizedDataRows.some(
    (candle) =>
      !candle.time ||
      !Number.isFinite(candle.open) ||
      !Number.isFinite(candle.close) ||
      !Number.isFinite(candle.high) ||
      !Number.isFinite(candle.low) ||
      !hasValidCandleShape(candle)
  );
  if (dataRows.length > 0 && hasInvalidDataRow) {
    return res.status(400).json({ error: 'Data rows include invalid candlestick values' });
  }

  //validate options for multiple-choice exercises
  if(normalizedType === 'multiple-choice'){
    if (validatedOptions.length < 2) {
      return res.status(400).json({ error: 'Multiple-choice exercises require at least 2 valid options' });
    }

    const optionValues = validatedOptions.map((option) => option.value);
    if (new Set(optionValues).size !== optionValues.length) {
      return res.status(400).json({ error: 'Option values must be unique' });
    }

    //check if correct answer matches one of the option values for multiple-choice exercises
    const hasCorrectAnswer = validatedOptions.some((option) => option.value === correctAnswer);
    if (!hasCorrectAnswer) {
      return res.status(400).json({ error: 'Correct answer must match one option value' });
    }
  }

  //validate true/false exercises
  if (normalizedType === 'true-false') {
    // true/false exercises should not include arbitrary options
    if (options.length > 0) {
      return res.status(400).json({ error: 'True/false exercises must not include options' });
    }

    const ca = (correctAnswer || '').toLowerCase();
    if (ca !== 'true' && ca !== 'false') {
      return res.status(400).json({ error: 'Correct answer for true-false exercises must be "true" or "false"' });
    }

    // store normalized boolean-string
    correctAnswer = ca;
  }

  //validate short-answer exercises
  if (normalizedType === 'short-answer') {
    // short-answer exercises should not include options
    if (options.length > 0) {
      return res.status(400).json({ error: 'Short-answer exercises must not include options' });
    }

    // correctAnswer is free-form text but must exist (already validated) and was normalized above
    // No additional normalization here; comparison is handled by question-check endpoint.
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
        type: normalizedType,
        legend,
        correct_answer : correctAnswer,
        sort_order: sortOrder
      })
      .select('id, lesson_id, title, type, legend, sort_order')
      .single();
    if (exerciseError) throw exerciseError;

    //map options to exercise_id
    const exerciseOptionsRows = validatedOptions
      .map((option) => ({
        exercise_id: exerciseId,
        value: option.value,
        label: option.label,
      }));

    //insert new options into supabase
    if (exerciseOptionsRows.length > 0) {
      const { error: optionsError } = await supabase
        .from('exercises_options')
        .insert(exerciseOptionsRows);
      if (optionsError) throw optionsError;
    }

    //map data rows to exercise_id
    const exerciseDataRows = normalizedDataRows
      .map((candle) => ({
        exercise_id: exerciseId,
        time: candle.time,
        open: candle.open,
        close: candle.close,
        high: candle.high,
        low: candle.low
      }));

    //insert new data rows into supabase
    if (exerciseDataRows.length > 0) {
      const { error: dataError } = await supabase
        .from('exercises_data')
        .insert(exerciseDataRows);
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
