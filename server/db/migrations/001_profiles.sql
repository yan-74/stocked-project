/*
  Migration: 001_profiles.sql
  (written by Artem)
  Purpose:
  --------
  This creates the `public.profiles` table used to store public user profile data
  (username, avatar, etc.) for authenticated users.

  This table is separate from Supabase Auth on purpose:
  - Supabase Auth manages credentials, sessions, and user identity
  - `public.profiles` stores application-specific user metadata for profile tab etc.

  Applied via:
  ------------
  You can run this manually through the Supabase Dashboard
  using the SQL Editor.

  Steps:
  - Supabase Dashboard → SQL Editor
  - Paste the contents of this file
  - Execute the query
    -> Will give warning about destructive changes, but I think it's mainly
       because of the DROP POLICY statements & triggers. It's safe to proceed.

  Behavior:
  ---------
  - Each profile row is linked 1:1 with a Supabase Auth user (auth.users.id)
  - A trigger automatically creates a profile row when a new user signs up
  - Row Level Security (RLS) is enabled to protect client-side access
  - The policies that we have here ensure that:
      - authenticated users can read profiles (might be useful for later functionality)
      - users can only update their own profile

  Notes:
  ------
  - This migration is idempotent and safe to re-run
  - Do not disable RLS on this table
*/

begin;

-- 1) Profiles table (public user info)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 2) Auto-create a profile row whenever a new auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- 3) Enable Row Level Security
alter table public.profiles enable row level security;

-- 4) Policies
-- Read: any authenticated user can read profiles (this will be good for our potential leaderboards later)
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles
for select
to authenticated
using (true);

-- Update: only the owner can update their profile
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

commit;
