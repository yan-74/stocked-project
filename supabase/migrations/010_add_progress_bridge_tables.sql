-- Migration: add `progress` column to bridge tables without resetting DB
-- Adds a NOT NULL `progress` column with DEFAULT 0 to existing bridge tables
BEGIN;

-- Add `progress` to users_courses if it does not already exist
ALTER TABLE IF EXISTS users_courses
  ADD COLUMN IF NOT EXISTS progress INT NOT NULL DEFAULT 0;

-- Add `progress` to users_exercises if it does not already exist
ALTER TABLE IF EXISTS users_exercises
  ADD COLUMN IF NOT EXISTS progress INT NOT NULL DEFAULT 0;

COMMIT;

-- Notes:
-- - `ADD COLUMN IF NOT EXISTS` is safe when running against a live DB.
-- - The DEFAULT ensures existing rows get 0 and the column is NOT NULL.
-- - Run using psql or `supabase db query`/`supabase sql` against the production DB.