/*
  Migration: 011_comments_lesson_scope.sql
  Purpose:
  --------
  Enforce lesson-scoped comments by requiring `lesson_id` on all comments.

  Notes:
  ------
  - Assumes legacy global comments were cleared before applying this migration.
  - Adds a foreign key to `lessons(id)` and an index optimized for lesson feeds.
*/

begin;

-- 1) Add lesson scope column
alter table if exists public.comments
  add column if not exists lesson_id text;

-- 2) Enforce lesson scope for every comment
alter table if exists public.comments
  alter column lesson_id set not null;

-- 3) Add FK to lessons.id (idempotent guard)
do $$
begin
  if to_regclass('public.lessons') is null then
    raise exception 'public.lessons table is required before applying comments lesson scope migration';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'comments_lesson_id_fkey'
      and conrelid = 'public.comments'::regclass
  ) then
    alter table public.comments
      add constraint comments_lesson_id_fkey
      foreign key (lesson_id)
      references public.lessons(id)
      on delete cascade;
  end if;
end
$$;

-- 4) Index for lesson comment queries (newest first)
create index if not exists comments_lesson_id_created_at_idx
  on public.comments (lesson_id, created_at desc);

commit;
