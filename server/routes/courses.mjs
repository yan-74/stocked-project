import express from 'express';
import supabase from '../config/supabase.mjs';
import { isPartnerCourseAccessEnabled } from '../config/feature-flags.mjs';

const router = express.Router();

function toNumber(value) {
  if (value === null || typeof value === 'undefined') return value;
  if (typeof value === 'string' && value.trim() === '') return value;
  const num = Number(value);
  return Number.isFinite(num) ? num : value;
}

function toSortOrder(value, fallback) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 ? num : fallback;
}

function buildSectionContentEntries(sectionRows) {
  const entries = [];

  (sectionRows ?? []).forEach((section, index) => {
    const heading = typeof section.heading === 'string' ? section.heading : null;
    const baseSortOrder = toSortOrder(section.sort_order, index);
    let segmentIndex = 0;

    if (typeof section.image === 'string' && section.image.trim()) {
      entries.push({
        type: 'image',
        heading,
        content: section.image,
        sortOrder: baseSortOrder,
        rowIndex: index,
        segmentIndex,
      });
      segmentIndex += 1;
    }

    const paragraphs = Array.isArray(section.paragraphs) ? section.paragraphs : [];
    paragraphs.forEach((paragraph) => {
      if (typeof paragraph !== 'string' || !paragraph.trim()) return;
      entries.push({
        type: 'paragraph',
        heading,
        content: paragraph,
        sortOrder: baseSortOrder,
        rowIndex: index,
        segmentIndex,
      });
      segmentIndex += 1;
    });

    const list = Array.isArray(section.list) ? section.list.filter((item) => typeof item === 'string' && item.trim()) : [];
    if (list.length > 0) {
      entries.push({
        type: 'list',
        heading,
        content: list,
        sortOrder: baseSortOrder,
        rowIndex: index,
        segmentIndex,
      });
    }
  });

  return entries;
}

function buildExerciseContentEntries(exercises) {
  return (exercises ?? []).map((exercise, index) => ({
    type: 'exercise',
    heading: exercise.title,
    content: exercise,
    sortOrder: toSortOrder(exercise.sort_order, index),
    rowIndex: index,
    segmentIndex: 0,
  }));
}

function buildLessonContent(sectionRows, exercises) {
  const sectionEntries = buildSectionContentEntries(sectionRows).map((entry) => ({ ...entry, entityRank: 0 }));
  const exerciseEntries = buildExerciseContentEntries(exercises).map((entry) => ({ ...entry, entityRank: 1 }));

  return [...sectionEntries, ...exerciseEntries]
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      if (a.entityRank !== b.entityRank) return a.entityRank - b.entityRank;
      if (a.rowIndex !== b.rowIndex) return a.rowIndex - b.rowIndex;
      return a.segmentIndex - b.segmentIndex;
    })
    .map(({ type, heading, content }) => ({ type, heading, content }));
}

function normalizeAccountType(input) {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

function isTruthyPartnerFlag(input) {
  return input === true || (typeof input === 'string' && input.trim().toLowerCase() === 'true');
}

function isPartnerProfile(profile) {
  return normalizeAccountType(profile?.account_type) === 'partner'
    || isTruthyPartnerFlag(profile?.is_partner);
}

// Public preview endpoint used by profile viewer mode for partner accounts.
router.get('/partners/:userId/previews', async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId.trim() : '';
  if (!userId) {
    return res.status(400).json({ error: 'Invalid userId' });
  }

  try {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, username, account_type, is_partner')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) {
      throw profileError;
    }

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const isPartner = normalizeAccountType(profile.account_type) === 'partner' || isTruthyPartnerFlag(profile.is_partner);
    if (!isPartner) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count, source, created_at')
      .eq('created_by', userId)
      .eq('source', 'community')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true });

    if (coursesError) {
      throw coursesError;
    }

    return res.status(200).json({
      partner: {
        id: profile.id,
        username: profile.username,
      },
      courses: courses ?? [],
    });
  } catch (err) {
    console.error('Failed to fetch partner course previews', err.message || err);
    return res.status(500).json({ error: 'Failed to fetch partner course previews' });
  }
});

//get all courses and their lessons
router.get('/', async(req, res) => {
  try {
    //fetch all courses
    const { data: courseRows, error: coursesError } = await supabase
        .from('courses')
        .select('id, title, description, difficulty, lesson_count, source')
        // source is either 'official' or 'community'; descending puts official up front
        .order('source', { ascending: false })
        .order('id', { ascending: true });
    if (coursesError) return res.status(400).json({ error: coursesError.message });

    const courseIds = (courseRows ?? []).map((course) => course.id);

    //if courses exist, retrieve all lessons in the list of course ids
    let lessonRows = [];
    if (courseIds.length > 0){
      const { data, error } = await supabase
        .from('lessons')
        .select('id, course_id, title')
        .order('id', { ascending: true });
      if(error){
        throw error;
      }
      lessonRows = data;
    }

    const lessonsByCourseId = new Map();
    for (const lesson of lessonRows){
      //list contains id and title of lesson
      const list = lessonsByCourseId.get(lesson.course_id) ?? [];
      list.push({ id: lesson.id, title: lesson.title });
      //lessonsByCourseId maps course_id to each list
      lessonsByCourseId.set(lesson.course_id, list);
    }

    //map each course to a list of lessons taken from lessonsByCourseId
    //`course` objects already include `source` from the select above
    const courses = (courseRows ?? []).map((course) => ({
      ...course,
      lessons: lessonsByCourseId.get(course.id) ?? []
    }));

    res.status(200).json({ courses: courses });
  } catch (err) {
      console.error('Failed to fetch courses catalog', err.message || err);
      res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

//get a single course and its lessons
router.get('/:courseId', async(req, res) => {
  const courseId = Number(req.params.courseId)  
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count, source')
      .eq('id', courseId)
      .single();
    if (courseError || !courseRow) return res.status(400).json({ error: 'Course not found' });

    const { data: lessonRows, error: lessonsError } = await supabase
      .from('lessons')
      .select('id, title')
      .eq('course_id', courseId)
      .order('id', { ascending: true });
    if(lessonsError){
      throw lessonsError;
    }
    
    return res.status(200).json({
      course: {
        ...courseRow,
        lessons: lessonRows ?? []
      }
    });
  } catch (err) {
      console.error('Failed to fetch courses catalog', err.message || err);
      res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

//get a single lesson and its exercise data
router.get('/:courseId/lessons/:lessonId', async(req, res) => {
  const courseId = Number(req.params.courseId)  
  const lessonId = req.params.lessonId
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    // Resolve course first so an invalid/missing course reliably returns 400
    // without depending on lesson query behavior.
    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .select('id, title, source, created_by')
      .eq('id', courseId)
      .single();
    if (courseError || !courseRow) return res.status(400).json({ error: 'Course not found' });

    let requesterUserId = null;
    const authHeader = req.headers.authorization;
    if (authHeader) {
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid Authorization header' });
      }

      const token = authHeader.split(' ')[1];
      const { data: authData, error: authError } = await supabase.auth.getUser(token);
      if (authError || !authData?.user) {
        return res.status(401).json({ error: 'Invalid auth token' });
      }

      requesterUserId = authData.user.id;
    }

    const isCommunityCourse = courseRow.source === 'community';
    const courseOwnerId = courseRow.created_by;

    if (isPartnerCourseAccessEnabled() && isCommunityCourse && courseOwnerId) {
      const { data: ownerProfile, error: ownerError } = await supabase
        .from('profiles')
        .select('id, account_type, is_partner')
        .eq('id', courseOwnerId)
        .maybeSingle();

      if (ownerError) {
        throw ownerError;
      }

      const ownerIsPartner = isPartnerProfile(ownerProfile);
      if (ownerIsPartner && requesterUserId !== courseOwnerId) {
        if (!requesterUserId) {
          return res.status(401).json({ error: 'Authentication required for this lesson' });
        }

        const { data: accessRow, error: accessError } = await supabase
          .from('course_access_requests')
          .select('status')
          .eq('course_id', courseId)
          .eq('learner_id', requesterUserId)
          .maybeSingle();

        if (accessError) {
          throw accessError;
        }

        if (accessRow?.status !== 'approved') {
          return res.status(403).json({ error: 'Access request must be approved before viewing this lesson' });
        }
      }
    }

    const { data: lessonRow, error: lessonError } = await supabase
      .from('lessons')
      .select('id, title, course_id')
      .eq('id', lessonId)
      .eq('course_id', courseId)
      .single();
    if (lessonError || !lessonRow) return res.status(400).json({ error: 'Lesson not found' });

    const [{ data: sectionRows, error: sectionsError }, { data: exerciseRows, error: exercisesError }] = await Promise.all([
      supabase
        .from('sections')
        .select('id, heading, image, paragraphs, list, sort_order')
        .eq('lesson_id', lessonId)
        .order('id', { ascending: true }),
      supabase
        .from('exercises')
        .select('id, title, type, legend, sort_order')
        .eq('lesson_id', lessonId)
        .order('id', { ascending: true })
    ]);
    if(sectionsError || exercisesError){
      throw sectionsError || exercisesError;
    }
    
    //get list of exercise ids to retrieve options and data for exercises in the lesson
    const exerciseIds = (exerciseRows ?? []).map((exercise) => exercise.id);

    //if exercises exist, retrieve all options and data in the list of exercise ids
    let optionRows = [];
    let dataRows = [];

    if (exerciseIds.length > 0){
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
      if(optionsError || candlesError){
        throw optionsError || candlesError;
      }
      optionRows = options ?? [];
      dataRows = candles ?? [];
    }

    const optionsByExerciseId = new Map();
    for (const option of optionRows){
      //list contains value and label of option
      const list = optionsByExerciseId.get(option.exercise_id) ?? [];
      list.push({ value: option.value, label: option.label });
      //optionsByExerciseId maps exercise_id to each list
      optionsByExerciseId.set(option.exercise_id, list);
    }

    const dataByExerciseId = new Map();
    for (const data of dataRows){
      //list contains time, open, close, high, low of data
      const list = dataByExerciseId.get(data.exercise_id) ?? [];
      list.push({
        time: data.time,
        open: toNumber(data.open),
        close: toNumber(data.close),
        high: toNumber(data.high),
        low: toNumber(data.low)
      });
      //dataByExerciseId maps exercise_id to each list
      dataByExerciseId.set(data.exercise_id, list);
    }

    //map each exercise to a list of options and data taken from optionsByExerciseId and dataByExerciseId
    const exercises = (exerciseRows ?? []).map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      type: exercise.type,
      legend: exercise.legend,
      sort_order: exercise.sort_order,
      options: optionsByExerciseId.get(exercise.id) ?? [],
      data: dataByExerciseId.get(exercise.id) ?? []
    }));

    const content = buildLessonContent(sectionRows ?? [], exercises);

    //construct lesson object with exercise data and options included
    const lesson = {
      id: lessonRow.id,
      title: lessonRow.title,
      course_id: courseRow.id,
      course_title: courseRow.title,
      sections: sectionRows ?? [],
      exercises,
      content,
    };

    return res.status(200).json({ lesson: lesson });
  } catch (err) {
      console.error('Failed to fetch lesson details', err.message || err);
      res.status(500).json({ error: 'Failed to fetch lesson details' });
  }
});

export default router;
