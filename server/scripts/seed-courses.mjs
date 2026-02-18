import supabase from '../config/supabase.mjs';
import coursesData from '../../client/src/data/course-data.js';

function getDifficultyByIndex(index) {
  if (index === 0) return 'beginner';
  if (index === 1) return 'intermediate';
  return 'advanced';
}

function buildCourseRows(courses) {
  return courses.map((course, index) => ({
    title: course.title,
    description: null,
    difficulty: getDifficultyByIndex(index),
    lesson_count: course.lessons?.length ?? 0,
  }));
}

function buildLessonRows(courses, titleToCourseId) {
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

function buildSectionRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.sections ?? []).map((section) => ({
        lesson_id: lesson.id,
        heading: section.heading ?? null,
        image: section.image ?? null,
        paragraphs: section.paragraphs ?? [],
        list: section.list ?? [],
      }))
    )
  );
}

function buildExerciseRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? []).map((exercise) => ({
        id: exercise.id,
        lesson_id: lesson.id,
        title: exercise.title,
        type: exercise.type,
        legend: exercise.legend ?? null,
        correct_answer: exercise.correctAnswer,
      }))
    )
  );
}

function buildExerciseDataRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? []).flatMap((exercise) =>
        (exercise.data ?? []).map((candle) => ({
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

function buildExerciseOptionRows(courses) {
  return courses.flatMap((course) =>
    (course.lessons ?? []).flatMap((lesson) =>
      (lesson.exercises ?? []).flatMap((exercise) =>
        (exercise.options ?? []).map((option) => ({
          exercise_id: exercise.id,
          value: option.value,
          label: option.label,
        }))
      )
    )
  );
}

async function run() {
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

run()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Course seeding failed:', error.message);
    process.exit(1);
  });