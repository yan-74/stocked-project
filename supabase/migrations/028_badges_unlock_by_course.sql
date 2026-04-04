begin;

alter table public.profiles
  alter column badges set default array[]::text[];

-- Remove legacy default signup badge for users who only had the auto-awarded badge.
update public.profiles
set badges = array[]::text[]
where badges = array['start']::text[];

commit;
