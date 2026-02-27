-- Migration: enforce user_id on comments
-- POST /api/comments now requires authentication, so user_id is always
-- populated by the server from the verified JWT. Make this explicit in the schema.
--
-- NOTE: Only run this if all existing rows in the comments table already
-- have a non-null user_id. If you have old anonymous comments, delete or
-- backfill them first, or skip this migration until you're ready.

ALTER TABLE comments ALTER COLUMN user_id SET NOT NULL;