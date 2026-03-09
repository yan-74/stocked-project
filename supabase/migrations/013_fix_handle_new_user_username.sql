-- Migration 013: Fix handle_new_user trigger to populate username from metadata.
--
-- When a user registers via supabase.auth.signUp({ options: { data: { username } } }),
-- the supplied value is stored in raw_user_meta_data.  This migration updates the trigger
-- so that the profiles.username column is populated from that metadata field rather than
-- left empty.
--
-- Falls back to the email prefix if the metadata value is absent or blank.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (
    new.id,
    COALESCE(
      NULLIF(TRIM(new.raw_user_meta_data->>'username'), ''),
      SPLIT_PART(new.email, '@', 1)
    )
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
