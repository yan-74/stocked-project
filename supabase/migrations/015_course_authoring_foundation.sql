BEGIN;

-- Add ownership and lifecycle metadata to courses for user-generated content.
ALTER TABLE IF EXISTS courses
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'official';

-- Add deterministic ordering for nested authoring entities.
ALTER TABLE IF EXISTS lessons
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS sections
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS exercises
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'courses_source_check'
      AND conrelid = 'courses'::regclass
  ) THEN
    ALTER TABLE courses
      ADD CONSTRAINT courses_source_check
      CHECK (source IN ('official', 'community'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_courses_created_by ON courses(created_by);
CREATE INDEX IF NOT EXISTS idx_lessons_course_sort ON lessons(course_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_sections_lesson_sort ON sections(lesson_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_exercises_lesson_sort ON exercises(lesson_id, sort_order);

COMMIT;
