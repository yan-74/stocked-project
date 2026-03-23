-- Add a JSON `settings` column to profiles for storing user visualization preferences
begin;

alter table public.profiles
  add column if not exists settings jsonb default '{}'::jsonb;

commit;
