-- Migration: 013_fix_handle_new_user_username.sql
-- Updates the handle_new_user trigger to populate username
-- from signup metadata (raw_user_meta_data->>'username').
-- Falls back to the email prefix if no username is provided.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (
    new.id,
    COALESCE(
      NULLIF(TRIM(new.raw_user_meta_data->>'username'), ''),
      SPLIT_PART(new.email, '@', 1)
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;