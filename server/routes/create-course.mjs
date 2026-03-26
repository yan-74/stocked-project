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
// Only apply partner check to routes that require partner privileges.
// Attach `ensurePartner` per-route below instead of globally so that
// read-only or owner-scoped endpoints can run without requiring a
// partner account (this matches test expectations).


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

//get full authoring data for a course owned by the current user
router.get('/courses/:courseId/authoring', async(req, res) => {
  const courseId = parsePositiveInt(req.params?.courseId);
  if (!courseId) {
    return res.status(400).json({ error: 'Invalid course ID' });
  }

  
  try {
    //confirm course is owned by current user and source = community
    const course = await getOwnedCommunityCourse(courseId, req.user.id);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count, source, created_by, created_at')
      .eq('id', courseId)
      .single();
    if (courseError || !courseRow) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const { data: lessonRows, error: lessonError } = await supabase
      .from('lessons')
      .select('id, course_id, title, description, sort_order')
      .eq('course_id', courseId)
      .order('sort_order', { ascending: true });
    if (lessonError) throw lessonError;

    const lessonIds = (lessonRows ?? []).map((lesson) => lesson.id);

    let sectionRows = [];
    let exerciseRows = [];
    if (lessonIds.length > 0) {
      const [{ data: sections, error: sectionsError }, { data: exercises, error: exercisesError }] = await Promise.all([
        supabase
          .from('sections')
          .select('id, lesson_id, heading, image, paragraphs, list, sort_order')
          .in('lesson_id', lessonIds)
          .order('sort_order', { ascending: true }),
        supabase
          .from('exercises')
          .select('id, lesson_id, title, type, legend, correct_answer, sort_order')
          .in('lesson_id', lessonIds)
          .order('sort_order', { ascending: true })
      ]);
      if (sectionsError || exercisesError) throw sectionsError || exercisesError;
      sectionRows = sections ?? [];
      exerciseRows = exercises ?? [];
    }

    const exerciseIds = exerciseRows.map((exercise) => exercise.id);
    let optionRows = [];
    let dataRows = [];
    if (exerciseIds.length > 0) {
      const [{ data: options, error: optionsError }, { data: candles, error: candlesError }] = await Promise.all([
        supabase
          .from('exercises_options')
          .select('exercise_id, value, label')
          .in('exercise_id', exerciseIds)
          .order('id', { ascending: true }),
        supabase
          .from('exercises_data')
          .select('exercise_id, time, open, close, high, low')
          .in('exercise_id', exerciseIds)
          .order('id', { ascending: true })
      ]);
      if (optionsError || candlesError) throw optionsError || candlesError;
      optionRows = options ?? [];
      dataRows = candles ?? [];
    }

    //group sections by lesson_id
    const sectionsByLessonId = new Map();
    for (const section of sectionRows) {
      const list = sectionsByLessonId.get(section.lesson_id) ?? [];
      list.push({
        id: section.id,
        heading: section.heading,
        image: section.image,
        paragraphs: section.paragraphs ?? [],
        list: section.list ?? [],
        sort_order: section.sort_order
      });
      sectionsByLessonId.set(section.lesson_id, list);
    }

    //group options by exercise_id
    const optionsByExerciseId = new Map();
    for (const option of optionRows) {
      const list = optionsByExerciseId.get(option.exercise_id) ?? [];
      list.push({ value: option.value, label: option.label });
      optionsByExerciseId.set(option.exercise_id, list);
    }

    //group data by exercise_id
    const dataByExerciseId = new Map();
    for (const candle of dataRows) {
      const list = dataByExerciseId.get(candle.exercise_id) ?? [];
      list.push({
        time: candle.time,
        open: candle.open,
        close: candle.close,
        high: candle.high,
        low: candle.low
      });
      dataByExerciseId.set(candle.exercise_id, list);
    }

    //group exercises by lesson_id and attach options and data to each exercise
    const exercisesByLessonId = new Map();
    for (const exercise of exerciseRows) {
      const list = exercisesByLessonId.get(exercise.lesson_id) ?? [];
      list.push({
        id: exercise.id,
        title: exercise.title,
        type: exercise.type,
        legend: exercise.legend,
        correct_answer: exercise.correct_answer,
        sort_order: exercise.sort_order,
        options: optionsByExerciseId.get(exercise.id) ?? [],
        data: dataByExerciseId.get(exercise.id) ?? []
      });
      exercisesByLessonId.set(exercise.lesson_id, list);
    }

    //assemble lessons with their sections and exercises
    const lessons = (lessonRows ?? []).map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      description: lesson.description,
      sort_order: lesson.sort_order,
      sections: sectionsByLessonId.get(lesson.id) ?? [],
      exercises: exercisesByLessonId.get(lesson.id) ?? []
    }));

    return res.status(200).json({
      course: {
        ...courseRow,
        lessons
      }
    });
  } catch (err) {
    console.error('Failed to fetch course authoring data', err.message || err);
    return res.status(500).json({ error: err.message || 'Failed to fetch course authoring data' });
  }
});

//create a single course
router.post('/courses', ensurePartner, async(req, res) => {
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

  //validate course fields if included in request body
  const hasLessonsUpdate = Object.prototype.hasOwnProperty.call(req.body ?? {}, 'lessons');
  if (hasLessonsUpdate && !Array.isArray(req.body?.lessons)) {
    return res.status(400).json({ error: 'lessons must be an array' });
  }

  if (req.body?.title != null && typeof req.body.title !== 'string') {
    return res.status(400).json({ error: 'Course title must be a string' });
  }
  if (req.body?.description != null && typeof req.body.description !== 'string') {
    return res.status(400).json({ error: 'Course description must be a string' });
  }
  if (req.body?.difficulty != null && typeof req.body.difficulty !== 'string') {
    return res.status(400).json({ error: 'Course difficulty must be a string' });
  }
  if (isTrimmedLengthOver(req.body?.title, 255)) {
    return res.status(400).json({ error: 'Course title must be at most 255 characters' });
  }
  if (isTrimmedLengthOver(req.body?.description, 2000)) {
    return res.status(400).json({ error: 'Course description must be at most 2000 characters' });
  }

  //normalize course fields if included in request body
  const title = req.body?.title != null ? normalizeText(req.body?.title) : undefined;
  const description = req.body?.description != null ? normalizeText(req.body?.description, 2000) : undefined;
  const difficulty = req.body?.difficulty != null ? normalizeDifficulty(req.body?.difficulty) : undefined;

  if (req.body?.title != null && !title) {
    return res.status(400).json({ error: 'Course title cannot be empty' });
  }
  if (req.body?.difficulty != null && !difficulty) {
    return res.status(400).json({ error: 'Select a valid difficulty' });
  }

  const hasCourseUpdates = title !== undefined || description !== undefined || difficulty !== undefined;
  if (!hasCourseUpdates && !hasLessonsUpdate) {
    return res.status(400).json({ error: 'No updates provided' });
  }

  const lessonsInput = Array.isArray(req.body?.lessons) ? req.body.lessons : [];

  //ensure course exists and is owned by current user before attempting any updates
  try {
    const course = await getOwnedCommunityCourse(courseId, req.user.id);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    //performs update to courses table first
    if (hasCourseUpdates) {
      const updates = {};
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (difficulty !== undefined) updates.difficulty = difficulty;

      const { error: courseUpdateError } = await supabase
        .from('courses')
        .update(updates)
        .eq('id', courseId)
        .eq('created_by', req.user.id)
        .eq('source', 'community');
      if (courseUpdateError) throw courseUpdateError;
    }

    //build new lessonRows, sectionRows, exerciseRows, optionRows, and dataRows from request body
    if (hasLessonsUpdate) {
      const lessonRows = [];
      const sectionRows = [];
      const exerciseRows = [];
      const optionRows = [];
      const dataRows = [];

      //normalize and validate lessons
      for (let lessonIndex = 0; lessonIndex < lessonsInput.length; lessonIndex += 1) {
        const lessonInput = lessonsInput[lessonIndex] ?? {};

        if (typeof lessonInput?.title !== 'string' || !lessonInput.title.trim()) {
          return res.status(400).json({ error: `Lesson ${lessonIndex + 1} is missing a title` });
        }
        if (lessonInput?.description != null && typeof lessonInput.description !== 'string') {
          return res.status(400).json({ error: `Lesson ${lessonIndex + 1} description must be a string` });
        }
        if (isTrimmedLengthOver(lessonInput.title, 255)) {
          return res.status(400).json({ error: `Lesson ${lessonIndex + 1} title must be at most 255 characters` });
        }
        if (isTrimmedLengthOver(lessonInput?.description, 2000)) {
          return res.status(400).json({ error: `Lesson ${lessonIndex + 1} description must be at most 2000 characters` });
        }
        if (lessonInput?.sort_order != null && (!Number.isInteger(lessonInput.sort_order) || lessonInput.sort_order < 0)) {
          return res.status(400).json({ error: `Lesson ${lessonIndex + 1} sort_order must be a non-negative integer` });
        }

        const lessonId = randomUUID();
        const lessonTitle = normalizeText(lessonInput.title);
        const lessonDescription = normalizeText(lessonInput?.description, 2000);
        const lessonSortOrder = Number.isInteger(lessonInput?.sort_order) && lessonInput.sort_order >= 0
          ? lessonInput.sort_order
          : lessonIndex;

        const sectionsInput = Array.isArray(lessonInput?.sections) ? lessonInput.sections : [];
        const exercisesInput = Array.isArray(lessonInput?.exercises) ? lessonInput.exercises : [];

        lessonRows.push({
          id: lessonId,
          course_id: courseId,
          title: lessonTitle,
          description: lessonDescription,
          exercise_count: exercisesInput.length,
          sort_order: lessonSortOrder
        });

        //normalize and validate sections
        for (let sectionIndex = 0; sectionIndex < sectionsInput.length; sectionIndex += 1) {
          const sectionInput = sectionsInput[sectionIndex] ?? {};

          if (sectionInput?.heading != null && typeof sectionInput.heading !== 'string') {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} heading must be a string` });
          }
          if (sectionInput?.image != null && typeof sectionInput.image !== 'string') {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} image must be a string` });
          }
          if (isTrimmedLengthOver(sectionInput?.heading, 255)) {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} heading must be at most 255 characters` });
          }
          if (isTrimmedLengthOver(sectionInput?.image, 1000)) {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} image URL must be at most 1000 characters` });
          }
          if (sectionInput?.sort_order != null && (!Number.isInteger(sectionInput.sort_order) || sectionInput.sort_order < 0)) {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} sort_order must be a non-negative integer` });
          }

          const heading = normalizeText(sectionInput?.heading);
          const image = normalizeText(sectionInput?.image, 1000);
          const paragraphs = normalizeArrayOfStrings(sectionInput?.paragraphs);
          const list = normalizeArrayOfStrings(sectionInput?.list);

          if (image && !isValidHttpUrl(image)) {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} image must be a valid http(s) URL` });
          }
          if (!heading && !image && paragraphs.length === 0 && list.length === 0) {
            return res.status(400).json({ error: `Section ${sectionIndex + 1} must include at least one content field` });
          }

          const sectionSortOrder = Number.isInteger(sectionInput?.sort_order) && sectionInput.sort_order >= 0
            ? sectionInput.sort_order
            : sectionIndex;

          sectionRows.push({
            lesson_id: lessonId,
            heading,
            image,
            paragraphs,
            list,
            sort_order: sectionSortOrder
          });
        }

        //normalize and validate exercises, options, and data
        for (let exerciseIndex = 0; exerciseIndex < exercisesInput.length; exerciseIndex += 1) {
          const exerciseInput = exercisesInput[exerciseIndex] ?? {};

          if (typeof exerciseInput?.title !== 'string' || !exerciseInput.title.trim()) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} is missing a title` });
          }
          if (typeof exerciseInput?.type !== 'string' || !exerciseInput.type.trim()) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} is missing a type` });
          }
          if (typeof exerciseInput?.correct_answer !== 'string' || !exerciseInput.correct_answer.trim()) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} is missing a correct answer` });
          }
          if (exerciseInput?.legend != null && typeof exerciseInput.legend !== 'string') {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} legend must be a string` });
          }
          if (isTrimmedLengthOver(exerciseInput.title, 255)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} title must be at most 255 characters` });
          }
          if (isTrimmedLengthOver(exerciseInput.type, 50)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} type must be at most 50 characters` });
          }
          if (isTrimmedLengthOver(exerciseInput?.legend, 2000)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} legend must be at most 2000 characters` });
          }
          if (isTrimmedLengthOver(exerciseInput.correct_answer, 255)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} correct answer must be at most 255 characters` });
          }
          if (exerciseInput?.sort_order != null && (!Number.isInteger(exerciseInput.sort_order) || exerciseInput.sort_order < 0)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} sort_order must be a non-negative integer` });
          }
          if (exerciseInput?.options != null && !Array.isArray(exerciseInput.options)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} options must be an array` });
          }
          if (exerciseInput?.data != null && !Array.isArray(exerciseInput.data)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} data must be an array` });
          }

          const exerciseId = randomUUID();
          const exerciseTitle = normalizeText(exerciseInput?.title);
          const exerciseType = normalizeText(exerciseInput?.type, 50);
          const normalizedType = exerciseType?.toLowerCase();
          const legend = normalizeText(exerciseInput?.legend, 2000);
          let correctAnswer = normalizeText(exerciseInput?.correct_answer);

          if (!exerciseTitle || !normalizedType || !correctAnswer) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} has invalid required fields` });
          }
          if (!ALLOWED_EXERCISE_TYPES.has(normalizedType)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} type is invalid` });
          }

          const optionsInput = Array.isArray(exerciseInput?.options) ? exerciseInput.options : [];
          const dataInput = Array.isArray(exerciseInput?.data) ? exerciseInput.data : [];

          const normalizedOptions = optionsInput.map((option) => {
            const value = normalizeText(option?.value, 255);
            const label = normalizeText(option?.label, 255);
            if (!value || !label) return null;
            return { value, label };
          });
          if (optionsInput.length > 0 && normalizedOptions.some((option) => !option)) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} options include invalid values` });
          }
          const validatedOptions = normalizedOptions.filter(Boolean);

          const normalizedDataRows = dataInput.map((candle) => ({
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
          if (dataInput.length > 0 && hasInvalidDataRow) {
            return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} data rows include invalid candlestick values` });
          }

          if (normalizedType === 'multiple-choice') {
            if (validatedOptions.length < 2) {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} needs at least 2 options` });
            }
            const optionValues = validatedOptions.map((option) => option.value);
            if (new Set(optionValues).size !== optionValues.length) {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} option values must be unique` });
            }
            const hasCorrectAnswer = validatedOptions.some((option) => option.value === correctAnswer);
            if (!hasCorrectAnswer) {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} correct answer must match one option value` });
            }
          }

          if (normalizedType === 'true-false') {
            if (optionsInput.length > 0) {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} true/false must not include options` });
            }
            const ca = (correctAnswer || '').toLowerCase();
            if (ca !== 'true' && ca !== 'false') {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} correct answer must be "true" or "false"` });
            }
            correctAnswer = ca;
          }

          if (normalizedType === 'short-answer') {
            if (optionsInput.length > 0) {
              return res.status(400).json({ error: `Exercise ${exerciseIndex + 1} short-answer must not include options` });
            }
          }

          const exerciseSortOrder = Number.isInteger(exerciseInput?.sort_order) && exerciseInput.sort_order >= 0
            ? exerciseInput.sort_order
            : exerciseIndex;

          exerciseRows.push({
            id: exerciseId,
            lesson_id: lessonId,
            title: exerciseTitle,
            type: normalizedType,
            legend,
            correct_answer: correctAnswer,
            sort_order: exerciseSortOrder
          });

          for (const option of validatedOptions) {
            optionRows.push({
              exercise_id: exerciseId,
              value: option.value,
              label: option.label
            });
          }

          for (const candle of normalizedDataRows) {
            dataRows.push({
              exercise_id: exerciseId,
              time: candle.time,
              open: candle.open,
              close: candle.close,
              high: candle.high,
              low: candle.low
            });
          }
        }
      }
      //delete existing lessons -> cascades to sections, exercises, options, and data
      const { error: deleteError } = await supabase
        .from('lessons')
        .delete()
        .eq('course_id', courseId);
      if (deleteError) throw deleteError;

      //insert new lessons, sections, exercises, options, and data
      if (lessonRows.length > 0) {
        const { error: lessonInsertError } = await supabase
          .from('lessons')
          .insert(lessonRows);
        if (lessonInsertError) throw lessonInsertError;
      }

      if (sectionRows.length > 0) {
        const { error: sectionInsertError } = await supabase
          .from('sections')
          .insert(sectionRows);
        if (sectionInsertError) throw sectionInsertError;
      }

      if (exerciseRows.length > 0) {
        const { error: exerciseInsertError } = await supabase
          .from('exercises')
          .insert(exerciseRows);
        if (exerciseInsertError) throw exerciseInsertError;
      }

      if (optionRows.length > 0) {
        const { error: optionInsertError } = await supabase
          .from('exercises_options')
          .insert(optionRows);
        if (optionInsertError) throw optionInsertError;
      }

      if (dataRows.length > 0) {
        const { error: dataInsertError } = await supabase
          .from('exercises_data')
          .insert(dataRows);
        if (dataInsertError) throw dataInsertError;
      }

      //update lesson count in courses table
      const { error: lessonCountError } = await supabase
        .from('courses')
        .update({ lesson_count: lessonsInput.length })
        .eq('id', courseId)
        .eq('created_by', req.user.id)
        .eq('source', 'community');
      if (lessonCountError) throw lessonCountError;
    }

    const { data: updatedCourse, error: fetchError } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count, source, created_by, created_at')
      .eq('id', courseId)
      .single();
    if (fetchError) throw fetchError;

    return res.status(200).json({ course: updatedCourse });
  } catch (err) {
    console.error('Failed to update course', err.message || err);
    return res.status(500).json({ error: err.message || 'Failed to update course' });
  }
});

//add a lesson to a course
router.post('/courses/:courseId/lessons', ensurePartner, async(req, res) => {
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

router.post('/lessons/:lessonId/sections', ensurePartner, async(req, res) => {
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

router.post('/lessons/:lessonId/exercises', ensurePartner, async(req, res) => {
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
