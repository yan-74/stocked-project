/*
  Migration: 015_comments_parent_id.sql
  Purpose:
  --------
  Enable threaded comments by adding an optional self-referencing `parent_id`
  column to `public.comments`.

  Notes:
  ------
  - Existing comments remain top-level because `parent_id` is nullable.
  - Uses `ON DELETE SET NULL` so deleting a parent preserves its replies.
  - Adds an index on `parent_id` for thread lookups.

  Rollback SQL:
  -------------
  begin;
  drop index if exists public.comments_parent_id_idx;
  alter table if exists public.comments
    drop constraint if exists comments_parent_id_fkey;
  alter table if exists public.comments
    drop column if exists parent_id;
  commit;
*/

begin;

-- 1) Add optional parent reference for replies
alter table if exists public.comments
  add column if not exists parent_id integer;

-- 2) Add self-referencing FK (idempotent guard)
do $$
begin
  if to_regclass('public.comments') is null then
    raise exception 'public.comments table is required before applying comments parent migration';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'comments_parent_id_fkey'
      and conrelid = 'public.comments'::regclass
  ) then
    alter table public.comments
      add constraint comments_parent_id_fkey
      foreign key (parent_id)
      references public.comments(id)
      on delete set null;
  end if;
end
$$;

-- 3) Index reply lookups by parent comment id
create index if not exists comments_parent_id_idx
  on public.comments (parent_id);

commit;
