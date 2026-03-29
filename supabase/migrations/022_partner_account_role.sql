begin;

alter table public.profiles
  add column if not exists account_type text,
  add column if not exists is_partner boolean;

update public.profiles
set account_type = coalesce(account_type, 'regular')
where account_type is null;

update public.profiles
set is_partner = coalesce(is_partner, account_type = 'partner')
where is_partner is null;

alter table public.profiles
  alter column account_type set default 'regular',
  alter column account_type set not null,
  alter column is_partner set default false,
  alter column is_partner set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_account_type_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_account_type_check
      check (account_type in ('regular', 'partner'));
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta_account_type text;
  meta_is_partner text;
  normalized_account_type text := 'regular';
begin
  meta_account_type := nullif(lower(trim(coalesce(new.raw_user_meta_data->>'account_type', ''))), '');
  meta_is_partner := nullif(lower(trim(coalesce(new.raw_user_meta_data->>'is_partner', ''))), '');

  if meta_account_type is not null then
    if meta_account_type not in ('regular', 'partner') then
      raise exception 'Unsupported account_type: %', meta_account_type
        using errcode = '22023';
    end if;
    normalized_account_type := meta_account_type;
  elsif meta_is_partner is not null then
    if meta_is_partner not in ('true', 'false') then
      raise exception 'Unsupported is_partner value: %', meta_is_partner
        using errcode = '22023';
    end if;
    normalized_account_type := case when meta_is_partner = 'true' then 'partner' else 'regular' end;
  end if;

  insert into public.profiles (id, username, account_type, is_partner)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'username'), ''),
      split_part(new.email, '@', 1)
    ),
    normalized_account_type,
    normalized_account_type = 'partner'
  )
  on conflict (id) do update set
    username = excluded.username,
    account_type = excluded.account_type,
    is_partner = excluded.is_partner;

  return new;
end;
$$;

commit;