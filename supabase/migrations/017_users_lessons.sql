-- Migration: Create users_lessons table to track lesson visits
-- This allows tracking when a user visits a lesson (simpler than exercise completion)

BEGIN;

-- Create users_lessons bridge table
CREATE TABLE IF NOT EXISTS users_lessons (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  visited BOOLEAN NOT NULL DEFAULT TRUE,
  visited_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_lessons_user_id ON users_lessons(user_id);
CREATE INDEX IF NOT EXISTS idx_users_lessons_lesson_id ON users_lessons(lesson_id);

-- Enable RLS
ALTER TABLE users_lessons ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own lesson visits" 
  ON users_lessons FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own lesson visits" 
  ON users_lessons FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own lesson visits" 
  ON users_lessons FOR UPDATE 
  USING (auth.uid() = user_id);

COMMIT;