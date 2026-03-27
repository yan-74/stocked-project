import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

async function loadCoursesData() {
  // Try the normal relative import first (works during local runs)
  try {
    const rel = new URL('../../client/src/data/course-data.js', import.meta.url).href;
    const mod = await import(rel);
    return mod.default || mod;
  } catch (err) {
    // Fallback: resolve against the repository root on disk (works when Stryker sandbox omits client files)
    const scriptDir = path.dirname(fileURLToPath(import.meta.url));
    const candidate = path.resolve(scriptDir, '../../client/src/data/course-data.js');
    const fileUrl = pathToFileURL(candidate).href;
    const mod = await import(fileUrl);
    return mod.default || mod;
  }
}

let coursesData;

/**
 * Returns a deterministic difficulty label from the course array index.
 *
 * @param {number} index - Course position in the source dataset.
 * @returns {'beginner' | 'intermediate' | 'advanced'} Difficulty label.
 */
export function getDifficultyByIndex(index) {
  if (index === 0) return 'beginner';
  if (index === 1) return 'intermediate';
  return 'advanced';
}

function toTrimmedStringOrNull(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function getLessonExerciseEntries(lesson) {
  return (lesson.sections ?? [])
    .filter((section) => String(section?.type ?? '').toLowerCase() === 'exercise')
    .map((section) => section?.content)
    .filter((content) => content && typeof content === 'object');
}

function mapTypedSectionToSectionRow(section) {
  const type = String(section?.type ?? '').toLowerCase();
  const heading = toTrimmedStringOrNull(section?.heading);

  if (type === 'exercise') {
    return null;
  }

  if (type === 'image') {
    const image = toTrimmedStringOrNull(section?.content);
    if (!image) return null;

    return {
      heading,
      image,
      paragraphs: [],
      list: [],
    };
  }

  if (type === 'paragraph') {
    const paragraph = toTrimmedStringOrNull(section?.content);
    if (!paragraph) return null;

    return {
      heading,
      image: null,
      paragraphs: [paragraph],
      list: [],
    };
  }

  if (type === 'list') {
    const list = toStringArray(section?.content);
    if (list.length === 0) return null;

    return {
      heading,
      image: null,
      paragraphs: [],
      list,
    };
  }

  return null;
}

/**
 * Maps raw course objects into rows for the `courses` table.
 *
 * @param {Array<{title: string, lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{id: number, title: string, description: string | null, difficulty: string, lesson_count: number}>} Course insert payload.
 */
export function buildCourseRows(courses) {
  return courses.map((course, index) => ({
    id: index + 1,
    title: course.title,
    description: null,
    difficulty: getDifficultyByIndex(index),
    lesson_count: course.lessons?.length ?? 0,
  }));
}

/**
 * Maps lesson data into rows for the `lessons` table.
 *
 * @param {Array<{title: string, lessons?: Array<object>}>} courses - Source courses.
 * @param {Map<string, number>} titleToCourseId - Resolved mapping from course title to inserted DB id.
 * @returns {Array<{id: string, course_id: number, title: string, description: string | null, exercise_count: number}>} Lesson insert payload.
 */
export function buildLessonRows(courses, titleToCourseId) {
  return courses.flatMap((course) => {
    const courseId = titleToCourseId.get(course.title);
    if (!courseId) {
      throw new Error(`Unable to resolve course_id for course: ${course.title}`);
    }

    return (course.lessons ?? []).map((lesson, lessonIndex) => ({
      id: getLessonId(course, lesson, lessonIndex),
      course_id: courseId,
      title: lesson.title,
      description: null,
      exercise_count: getLessonExerciseEntries(lesson).length,
    }));
  });
}

/**
 * Builds a deterministic stable text id.
 *
 * @param {string} prefix - Entity prefix (`lsn`, `ex`).
 * @param {string} seed - Stable input string.
 * @returns {string} Deterministic identifier.
 */
export function buildStableId(prefix, seed) {
  const hash = createHash('sha1').update(seed).digest('hex').slice(0, 16);
  return `${prefix}_${hash}`;
}

/**
 * Returns lesson id from source data, or generates a deterministic one.
 *
 * @param {{ title: string }} course - Parent course.
 * @param {{ id?: string, title: string }} lesson - Lesson data.
 * @param {number} lessonIndex - Lesson index in course.
 * @returns {string} Lesson identifier.
 */
export function getLessonId(course, lesson, lessonIndex) {
  if (typeof lesson.id === 'string' && lesson.id.trim()) {
    return lesson.id;
  }

  return buildStableId('lsn', `${course.title}::${lessonIndex}::${lesson.title}`);
}

/**
 * Returns exercise id from source data, or generates a deterministic one.
 *
 * @param {{ title: string }} course - Parent course.
 * @param {{ id?: string, title: string }} lesson - Parent lesson.
 * @param {{ id?: string, title: string }} exercise - Exercise data.
 * @param {number} exerciseIndex - Exercise index in lesson.
 * @returns {string} Exercise identifier.
 */
export function getExerciseId(course, lesson, exercise, exerciseIndex) {
  if (typeof exercise.id === 'string' && exercise.id.trim()) {
    return exercise.id;
  }

  return buildStableId(
    'ex',
    `${course.title}::${lesson.title}::${exerciseIndex}::${exercise.title}`
  );
}

/**
 * Checks whether an exercise can be seeded to the `exercises` table.
 *
 * @param {{ correctAnswer?: string | number | null }} exercise - Exercise data.
 * @returns {boolean} True when valid for insert.
 */
export function isSeedableExercise(exercise) {
  return exercise?.correctAnswer != null;
}

/**
 * Maps section content into rows for the `sections` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{lesson_id: string, heading: string | null, image: string | null, paragraphs: string[], list: string[]}>} Section insert payload.
 */
export function buildSectionRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson, lessonIndex) =>
      (lesson.sections ?? [])
        .map((section) => mapTypedSectionToSectionRow(section))
        .filter(Boolean)
        .map((section) => ({
        lesson_id: getLessonId(course, lesson, lessonIndex),
        heading: section.heading ?? null,
        image: section.image ?? null,
        paragraphs: section.paragraphs ?? [],
        list: section.list ?? [],
      }))
    )
  );
}

/**
 * Maps exercise metadata into rows for the `exercises` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{id: string, lesson_id: string, title: string, type: string, legend: string | null, correct_answer: string}>} Exercise insert payload.
 */
export function buildExerciseRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson, lessonIndex) =>
      getLessonExerciseEntries(lesson).flatMap((exercise, exerciseIndex) => {
        if (!isSeedableExercise(exercise)) return [];

        return [{
          id: getExerciseId(course, lesson, exercise, exerciseIndex),
          lesson_id: getLessonId(course, lesson, lessonIndex),
          title: exercise.title,
          type: exercise.type,
          legend: exercise.legend ?? null,
          correct_answer: String(exercise.correctAnswer),
        }];
      })
    )
  );
}

/**
 * Maps exercise candlestick values into rows for the `exercises_data` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{exercise_id: string, time: string, open: number, close: number, high: number, low: number}>} Exercise data insert payload.
 */
export function buildExerciseDataRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      getLessonExerciseEntries(lesson).flatMap((exercise, exerciseIndex) => {
        if (!isSeedableExercise(exercise)) return [];

        return (exercise.data ?? []).map((candle) => ({
          exercise_id: getExerciseId(course, lesson, exercise, exerciseIndex),
          time: candle.time,
          open: candle.open,
          close: candle.close,
          high: candle.high,
          low: candle.low,
        }));
      })
    )
  );
}

/**
 * Maps exercise options into rows for the `exercises_options` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{exercise_id: string, value: string, label: string}>} Exercise option insert payload.
 */
export function buildExerciseOptionRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      getLessonExerciseEntries(lesson).flatMap((exercise, exerciseIndex) => {
        if (!isSeedableExercise(exercise)) return [];

        return (exercise.options ?? []).map((option) => ({
          exercise_id: getExerciseId(course, lesson, exercise, exerciseIndex),
          value: option.value,
          label: option.label,
        }));
      })
    )
  );
}

/**
 * Seeds all course-related tables in dependency order.
 *
 * The operation is rerunnable: it clears `courses` first and relies on
 * cascading foreign keys to remove dependent records.
 *
 * @returns {Promise<void>} Resolves when all inserts complete.
 */
export async function run() {
  const { default: supabase } = await import('../config/supabase.mjs');

  console.log('Seeding course tables...');

  // Load course data (supports running inside Stryker sandbox without copying client files)
  coursesData = await loadCoursesData();

  const { error: clearError } = await supabase
    .from('courses')
    .delete()
    .not('id', 'is', null);

  if (clearError) {
    throw new Error(`Failed to clear existing courses: ${clearError.message}`);
  }

  const courseRows = buildCourseRows(coursesData);
  const { data: insertedCourses, error: courseError } = await supabase
    .from('courses')
    .insert(courseRows)
    .select('id, title');

  if (courseError) {
    throw new Error(`Failed to insert courses: ${courseError.message}`);
  }

  const titleToCourseId = new Map(
    (insertedCourses ?? []).map((course) => [course.title, course.id])
  );

  const lessonRows = buildLessonRows(coursesData, titleToCourseId);
  if (lessonRows.length > 0) {
    const { error: lessonError } = await supabase.from('lessons').insert(lessonRows);
    if (lessonError) {
      throw new Error(`Failed to insert lessons: ${lessonError.message}`);
    }
  }

  const sectionRows = buildSectionRows(coursesData);
  if (sectionRows.length > 0) {
    const { error: sectionError } = await supabase.from('sections').insert(sectionRows);
    if (sectionError) {
      throw new Error(`Failed to insert sections: ${sectionError.message}`);
    }
  }

  const exerciseRows = buildExerciseRows(coursesData);
  if (exerciseRows.length > 0) {
    const { error: exerciseError } = await supabase.from('exercises').insert(exerciseRows);
    if (exerciseError) {
      throw new Error(`Failed to insert exercises: ${exerciseError.message}`);
    }
  }

  const exerciseDataRows = buildExerciseDataRows(coursesData);
  if (exerciseDataRows.length > 0) {
    const { error: exerciseDataError } = await supabase
      .from('exercises_data')
      .insert(exerciseDataRows);
    if (exerciseDataError) {
      throw new Error(`Failed to insert exercises_data: ${exerciseDataError.message}`);
    }
  }

  const exerciseOptionRows = buildExerciseOptionRows(coursesData);
  if (exerciseOptionRows.length > 0) {
    const { error: exerciseOptionError } = await supabase
      .from('exercises_options')
      .insert(exerciseOptionRows);
    if (exerciseOptionError) {
      throw new Error(`Failed to insert exercises_options: ${exerciseOptionError.message}`);
    }
  }

  console.log(
    `Seed complete: ${courseRows.length} courses, ${lessonRows.length} lessons, ${sectionRows.length} sections, ${exerciseRows.length} exercises, ${exerciseDataRows.length} candles, ${exerciseOptionRows.length} options.`
  );
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  run()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('Course seeding failed:', error.message);
      process.exit(1);
    });
}