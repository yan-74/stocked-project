/*
  Migration: 004_comments.sql
  Purpose:
  --------
  Creates the `comments` table for the PoC comment system (P0 requirement).
  Users can post comments with a username and text.

  Applied via:
  ------------
  Supabase Dashboard → SQL Editor → Paste & Execute

  Notes:
  ------
  - RLS is enabled: anyone can read, only authenticated users can insert
  - user_id is nullable so comments can exist even if the auth user is deleted
  - This migration is idempotent and safe to re-run
*/

begin;

-- 1) Comments table
create table if not exists public.comments (
  id serial primary key,
  username text not null,
  comment text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2) Enable Row Level Security
alter table public.comments enable row level security;

-- 3) Policies
-- Read: anyone can view comments
drop policy if exists "comments_select_public" on public.comments;
create policy "comments_select_public"
on public.comments
for select
to public
using (true);

-- Insert: only authenticated users can add comments
drop policy if exists "comments_insert_authenticated" on public.comments;
create policy "comments_insert_authenticated"
on public.comments
for insert
to authenticated
with check (true);

commit;
