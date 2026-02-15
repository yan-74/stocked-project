begin;

-- We're gonna add an array of badge keys that user has unlocked
alter table public.profiles
add column if not exists badges text[] not null default array['start']::text[];

-- also give every user a default avatar url (can be null)
-- (we’ll treat null as “use local default avatar” in the UI)
alter table public.profiles
alter column avatar_url set default null;

commit;
