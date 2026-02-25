import coursesData from '../../client/src/data/course-data.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

    return (course.lessons ?? []).map((lesson) => ({
      id: lesson.id,
      course_id: courseId,
      title: lesson.title,
      description: null,
      exercise_count: lesson.exercises?.length ?? 0,
    }));
  });
}

/**
 * Maps section content into rows for the `sections` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{id: number, lesson_id: string, heading: string | null, image: string | null, paragraphs: string[], list: string[]}>} Section insert payload.
 */
export function buildSectionRows(courses) {
  let nextSectionId = 1;

  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.sections ?? []).map((section) => ({
        id: nextSectionId++,
        lesson_id: lesson.id,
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
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? [])
        .filter((exercise) => exercise.correctAnswer != null) // skip invalid exercises
        .map((exercise) => ({
          id: exercise.id,
          lesson_id: lesson.id,
          title: exercise.title,
          type: exercise.type,
          legend: exercise.legend ?? null,
          correct_answer: String(exercise.correctAnswer),
        }))
    )
  );
}

/**
 * Maps exercise candlestick values into rows for the `exercises_data` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{id: number, exercise_id: string, time: string, open: number, close: number, high: number, low: number}>} Exercise data insert payload.
 */
export function buildExerciseDataRows(courses) {
  let nextExerciseDataId = 1;

  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? []).flatMap((exercise) =>
        (exercise.data ?? []).map((candle) => ({
          id: nextExerciseDataId++,
          exercise_id: exercise.id,
          time: candle.time,
          open: candle.open,
          close: candle.close,
          high: candle.high,
          low: candle.low,
        }))
      )
    )
  );
}

/**
 * Maps exercise options into rows for the `exercises_options` table.
 *
 * @param {Array<{lessons?: Array<object>}>} courses - Source courses.
 * @returns {Array<{id: number, exercise_id: string, value: string, label: string}>} Exercise option insert payload.
 */
export function buildExerciseOptionRows(courses) {
  let nextExerciseOptionId = 1;

  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? []).flatMap((exercise) =>
        (exercise.options ?? []).map((option) => ({
          id: nextExerciseOptionId++,
          exercise_id: exercise.id,
          value: option.value,
          label: option.label,
        }))
      )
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